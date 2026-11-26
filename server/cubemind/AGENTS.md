# CubeMind v2 — Ajan Belgesi

Bu klasör CUBEWAR'ın yeni CubeMind hattıdır. Amaç, oyuncunun serbest metnini
(Türkçe/İngilizce) **güvenli bir JSON davranışına** ve **40–80 parçalı küp
modeline** çevirmek; yapay zekâ yoksa da oyunu bozmadan çalışmaktır.

> Tek dış sözleşme: `async function aiJson(prompt) -> Promise<object>`.
> API anahtarı, model adı veya sağlayıcı bu kodda **yoktur**. `aiJson`'u çağıran
> uygulama kendi API'sine bağlar. Dönen metin asla çalıştırılmaz; `eval` ve
> `new Function` kullanılmaz.

## 1. Akış

```text
istek
  │
  ├─ yerel plan (her zaman, hızlı ve deterministik)
  │
  ├─ PLANLAYICI ajanı (AI varsa)
  │     └─ behaviorId / entity / modifiers / confidence
  │
  ├─ yerel iskelet + yerel model (her zaman)
  │
  ├─ Promise.all:
  │     ├─ DAVRANIŞ ajanı: stats + effects + projectile
  │     └─ GÖRSEL ajan: parts + partMeta + rig
  │
  ├─ DENETÇİ: JSON onarımı, 40'a tamamlama, yere oturtma,
  │            kopuk parça bağlama, iskelet ve denge kontrolü
  │
  └─ sonuç: engine modeli + oyun/legacy adaptörleri
```

Yapay zekâ yoksa, hata verirse veya 2 onarım denemesi de başarısız olursa
`localPlan` + `buildLocalModel` + `audit` çalışır. Sonuç yine geçerli bir
modeldir; oyun AI olmadan da oynanabilir.

## 2. Dosyalar ve görevleri

| Dosya | Görev |
|---|---|
| `text.js` | Türkçe sadeleştirme (`fold`), tam/ yakın kelime eşleşmesi, başlık, hash, clamp |
| `data.js` | Davranış tablosu (`BEHAVIORS`), tanınmış varlıklar (`ENTITIES`), birleştirme kelimeleri (`MODIFIERS`), renk ve malzemeler |
| `planner.js` | Yerel planlayıcı, varlık/fırlatıcı/modifier bulma, plan normalizasyonu |
| `agents.js` | Prompt'lar, `aiJson` çağrısı, JSON ayrıştırma, iptal, en fazla 2 onarım |
| `visual.js` | Şablon model üreticileri, 40–80 parça, `partMeta`, `rig`, yürüme örnekleyici |
| `audit.js` | Denetçi: parça/ölçü/fizik/iskelet/istatistik/maliyet onarımı |
| `index.js` | `createCubeMind`, paralel ajanlar, önbellek, iptal, ilerleme, yerel yedek |
| `adapters.js` | Mevcut `generateItem` oyun şeması ve eski CubeMind blueprint'i |

## 3. Planlayıcı ajanı

**Görev:** İsteğin ne olduğunu, türünü, tanınmış varlığını ve birleştirme
kelimelerini belirlemek. Türü **planlayıcı** seçer; davranış ajanı türü
değiştiremez.

**Girdi:** `PLANNER_PROMPT({ text })` içinde istek metni. AI'a giden prompt
kısa, Türkçe/İngilizce ve few-shot örneklidir.

**Çıktı şeması:**

```json
{
  "kind": "launcher",
  "behaviorId": "launcher",
  "entityId": "lion",
  "modifiers": ["ice"],
  "confidence": 0.92
}
```

- `kind`: `guard`, `rocket`, `bomb`, `melee`, `jetpack`, `pet`, `prop`,
  `power`, `turret`, `trap`, `shield`, `pearl`, `launcher`, `vehicle`,
  `building` gibi davranış tablosundaki türlerden biri.
- `behaviorId`: `BEHAVIORS` anahtarı (`minigun`, `sword`, `tank`, `wall`,
  `healAura`, `chainLightning`, ...).
- `entityId`: `ENTITIES` kimliği veya `null`.
- `modifiers`: `ice`, `fire`, `poison`, `electric`, `sticky`, `explosive`,
  `vampire`, `teleporting`, `giant`, `mini`, `double`, `fast`, `armored`,
  `flying` gibi kimlikler.
- `confidence`: `0..1`.

**Doğrulama:** Bilinmeyen `behaviorId` reddedilir. Yerel plan yüksek güvenliyse
(`>= 0.6`) AI farklı bir `kind` seçemez. Bilinmeyen istekte AI `gun` dese bile
yerel güvenli `prop` korunur. Bilinmeyen istek **asla varsayılan silah olmaz**.

**Örnekler:**

| İstek | Beklenen |
|---|---|
| `aslan atan silah` | `behaviorId=launcher`, `entityId=lion` |
| `zoro` | `behaviorId=humanoid`, `entityId=zoro`, `kind=pet` |
| `godzilla` | `behaviorId=giantBeast`, `entityId=godzilla`, `kind=pet` |
| `zımbırtı makinesi` | `behaviorId=prop`, `kind=prop` |
| `ender pearl` | `behaviorId=enderPearl`, `kind=pearl` |

## 4. Davranış (kod) ajanı

**Görev:** Planlayıcının seçtiği türü koruyarak oyun istatistiklerini,
yan etkileri ve mermi tipini üretmek.

**Girdi:** `BEHAVIOR_PROMPT({ plan })`; planda istek, tür, davranış kimliği,
varlık, modifier'lar ve taban istatistikler bulunur.

**Çıktı şeması:**

```json
{
  "behaviorId": "minigun",
  "name": "Minigun",
  "stats": {
    "damage": 7,
    "cooldown": 0.065,
    "speed": 75,
    "range": 55,
    "splash": 0,
    "hp": 0,
    "spd": 0,
    "shoot": 0,
    "ranged": 0,
    "chain": 0,
    "teleport": 0,
    "shield": 0
  },
  "effects": [{ "type": "beam", "color": "#35d0ff", "width": 0.12 }],
  "projectile": { "kind": "bullet", "speed": 75, "gravity": -1, "spread": 0.12, "count": 1 }
}
```

- `behaviorId` plandaki kimlikle aynı olmalıdır; farklıysa çıktı reddedilir.
- Sayısal olmayan istatistikler atılır; denetçi sınırları uygular.
- `effects` yoksa plandaki güvenli etkiler kullanılır.
- `projectile` yoksa `null` olur; eski oyun için adaptörde varsayılan üretilir.

**Onarım:** Geçersiz JSON, eksik `behaviorId`, yanlış sayı veya bilinmeyen tür
durumunda aynı ajan en fazla **2 kez** yeniden çağrılır. Prompt'a önceki hata
eklenir. Üçüncü başarısızlıkta yerel davranış kullanılır.

## 5. Görsel ajanı

**Görev:** İsteği 40–80 küp parçasına, eklem etiketlerine ve iskelete çevirmek.

**Girdi:** `VISUAL_PROMPT({ plan })`; plan türü, şablon, yükseklik ve istek.

**Çıktı şeması:**

```json
{
  "name": "Zoro",
  "parts": [[0.42, 1.2, 0.42, -0.3, 0.6, 0, "#1b3a1b"]],
  "partMeta": [{ "joint": "hipL", "material": "cloth", "role": "thigh" }],
  "rig": {
    "type": "biped",
    "root": "root",
    "joints": [
      { "id": "root", "parent": null, "parts": [0], "pivot": [0, 0, 0] },
      { "id": "hipL", "parent": "pelvis", "parts": [1], "pivot": [-0.23, 0.94, 0] }
    ],
    "limbs": [
      { "id": "legL", "chain": ["hipL", "kneeL", "ankleL"], "phase": 0 }
    ],
    "animation": { "walk": { "style": "biped", "stride": 0.55, "cadence": 1.8 } }
  }
}
```

**Koordinatlar:** ön `+z`, yukarı `+y`, sağ `+x`; yere basan modellerde taban
`y=0`. Eski CubeMind `-z` kullanıyorsa adaptör yönü çevirir; motorun kendi
modeli `+z`'dir.

**Kurallar:**

- `parts` her biri `[w,h,d,x,y,z,renk]` olan 7 elemanlı dizilerdir.
- 40'tan az parça denetçi tarafından tamamlanır; 80'den fazlası kesilir.
- Bacak/ayak/kol **aynı zincirde** olmalıdır: `hip -> knee -> ankle`,
  `shoulder -> elbow -> wrist`.
- Hayvanlarda kafa, kuyruk ve dört bacak otomatik iskelete bağlanır.
- `partMeta[i].joint`, o parçanın bağlı olduğu eklem kimliğidir.
- Malzeme: `metal`, `wood`, `stone`, `organic`, `cloth`, `glass`, `glow`.
- Havada asılı, yere gömülü veya kopuk parça denetçi tarafından onarılır.
- İnsansı karakterlerde 2 bacak; dört bacaklılarda 4 bacak; araçlarda teker/
  palet eklemleri; binalarda statik taban kullanılır.

**Örnekler:**

| İstek | İskelet |
|---|---|
| `zoro` | `biped`, `hipL/R`, `kneeL/R`, kılıç aksesuarları |
| `aslan` | `quadruped`, `hipFL/FR/BL/BR`, kuyruk zinciri |
| `godzilla` | `biped`/dev yaratık, kuyruk, büyük gövde |
| `tank` | `vehicle`, palet/teker ve taret eklemleri |
| `duvar` | `static`, yere oturan bloklar |
| `minigun` | `held`, çok namlulu silindir ve mermi kutusu |

## 6. Denetçi ajanı

Denetçi AI değildir; deterministik ve güvenlidir. Sırasıyla:

1. Parçaları temizler, sayısal olmayanları atar, ölçüleri `0.04..14` aralığına
   çeker, renkleri normalize eder.
2. 40 parçadan azsa aynı eklemden küçük detay parçaları ekler; 80'den fazlaysa
   keser.
3. Kopuk parça gruplarını en büyük gövdeye taşıyarak bağlar.
4. Yere basan modelde en alt parçayı `y=0`'a oturtur; gömülü parçaları kaldırır.
5. İskeleti onarır: `root` yoksa ekler, geçersiz eklem indekslerini temizler,
   `partMeta` etiketlerini geçerli eklemlere bağlar. `pet`, `vehicle` ve
   `turret` için en az 2 eklem; insansı/dört bacaklı için en az 2 uzuv zinciri
   ister. Onarılamazsa `severe: true` döner.
6. İstatistikleri davranış tablosuyla birleştirir, sınırlar (hasar, can, hız,
   menzil, maliyet) ve maliyeti hasar/can/etkiye göre dengeler.
7. Geçerli `effects` ve `projectile` alanlarını korur; bilinmeyen etkileri atar.

`severe` sonucunda `index.js` güvenli yerel modele döner. Böylece AI'ın bozuk
JSON'u veya fiziksel olarak imkânsız modeli oyuna girmez.

## 7. Orkestrasyon, performans ve iptal

`createCubeMind({ aiJson, cacheSize = 96, fallbackEnabled = true })` döndürür:

```js
const cubemind = createCubeMind({ aiJson });
const result = await cubemind.design('buz çift dev tank', {
  signal: abortController.signal,
  onProgress: ({ phase, pct, message }) => console.log(phase, pct, message)
});
```

- **Önbellek:** Aynı normalize edilmiş istek LRU'da tutulur; ikinci çağrı
  `cacheHit: true` döner ve AI çağrılmaz. `forceLocal` önbelleği atlar.
- **Uçuştaki istek:** Aynı istek eşzamanlı gelirse tek Promise paylaşılır.
- **Paralellik:** Davranış ve görsel ajanları `Promise.all` ile paralel çalışır;
  planlayıcı ikisinden önce biter.
- **İlerleme:** `onProgress` olayları `plan`, `planner-fallback`, `local-model`,
  `behavior`, `visual`, `audit`, `done` aşamalarını ve yüzdeyi bildirir.
- **İptal:** `AbortSignal` her ajan çağrısında ve aşama arasında kontrol edilir;
  `AbortError` yukarı fırlatılır.
- **AI yok:** `aiJson` verilmezse hiçbir ağ çağrısı yapılmaz; yerel hat çalışır.
- **Hata:** AI hatası yerel yedeğe düşer; `warnings` içinde kısa hata metni
  bulunur. `fallbackEnabled: false` ise hata fırlatılır.

`cubemind.stats()` sayaçları: `hits`, `misses`, `calls`, `fallbacks`, `errors`.

## 8. Birleştirme kelimeleri (modifier)

`MODIFIERS` veri tablosundadır; motor tür başına `if/else` yığını içermez.
Aktif modifier'lar `order` alanına göre sıralanır, böylece **sıra önemsizdir**:

```text
buz çift dev tank == dev buz çift tank
```

Mevcut modifier'lar:

- Element: `ice`, `fire`, `poison`, `electric`
- Boyut: `giant`, `mini` (aynı `exclusive: size` grubunda; biri kazanır)
- Adet: `double`
- Hız: `fast`
- Savunma: `armored`
- Hareket: `flying`
- Yeni etkiler: `sticky`, `explosive`, `vampire`, `teleporting`

Her modifier'ın `patterns`, `mult`, `add`, `effects`, `cost`, `scale`, `tags`
alanları vardır. Yeni kelime eklemek için `data.js`'e kayıt ekleyin; regex'i
normalize edilmiş ASCII metne göre yazın (`ateş -> ates`, `ışın -> isin`).
`mini` gibi kısa kelimelerde `\b` sınırı kullanın; `minigun` yanlışlıkla
`mini` sayılmamalıdır.

## 9. Sonuç şeması

`design()` şu ana alanları döndürür:

```json
{
  "id": "cm_...",
  "version": "2.0.0",
  "input": "buz çift dev tank",
  "name": "Dev Çift Buzlu Tank",
  "kind": "vehicle",
  "behaviorId": "tank",
  "cost": 710,
  "stats": { "damage": 94.4, "hp": 990, "spd": 3.5, "ranged": 1 },
  "effects": [{ "type": "drive", "maxSpeed": 3.5, "armor": 450 }],
  "modifiers": ["giant", "double", "ice"],
  "model": {
    "parts": [[5.24, 1.54, 8.74, 0, 1.48, 0, 127365494]],
    "partMeta": [{ "joint": "body", "material": "metal", "role": "hull" }],
    "rig": { "type": "vehicle", "root": "root", "joints": [], "limbs": [] },
    "bounds": { "min": [0, 0, 0], "max": [0, 0, 0] },
    "grounded": true,
    "scale": 1.8
  },
  "game": { "label": "Dev Çift Buzlu Tank", "model": "tank", "behavior": "companion" },
  "aiUsed": false,
  "warnings": [],
  "cacheHit": false
}
```

`model.parts` her zaman 7 elemanlıdır; `partMeta.length === parts.length`.
`rig.joints[].parts` geçerli parça indeksleridir. `game`, mevcut `generateItem`
tüketicisi için hazır adaptördür; `toLegacyBlueprint` eski CubeMind şemasını
döndürür.

## 10. Oyun ve Unity adaptörü

- `toGameSpec(result)` mevcut sunucunun beklediği `label`, `model`, `cost`,
  `behavior`, `stats`, `palette` alanlarını üretir. Yeni `parts`, `partMeta`,
  `rig`, `effects` alanlarını da taşır; eski istemci bunları yok sayabilir.
- `model` alanı eski istemcinin bildiği bir anahtardır (`tank`, `minigun`,
  `portalgun`, ...). Yeni parça listesini çizmek için `parts` kullanılmalıdır.
- `toLegacyBlueprint(result)` eski CubeMind `bp` şemasını döndürür. Araç
  `pet`, bina `prop` gibi eski türlere eşlenir; bu kayıp bilinçlidir.
- Unity'ye taşırken `parts`, `partMeta`, `rig.joints` ve `rig.limbs` aynen
  kullanılabilir. `sampleWalkPose(rig, phase)` aynı eklem adlarıyla çalışır.

## 11. Testler

```bash
npm test
# veya
node --test test/cubemind.test.mjs
```

`test/cubemind.test.mjs` şunları kapsar:

- **49 zorunlu örnek** tek veri tabanlı testte: `minigun`, `aslan atan silah`,
  `zoro`, `luffy`, `ender pearl`, `buz çift dev tank`, `godzilla`,
  `uçan zırhlı ejderha`, `mayın`, `kalkan`, `taret`, `meteor yağmuru`,
  `tsunami`, `jetpack`, `mızrak`, `pompalı`, `tabanca`, `tüfek`,
  `keskin nişancı`, `lazer tüfeği`, `roketatar`, `bomba`, `atom bombası`,
  `kılıç`, `balta`, `bumerang`, `ok`, `yay`, `zincirleme yıldırım`,
  `zaman yavaşlatıcı`, `çekim kuyusu`, `iyileştirici aura`, `ışınlanma asası`,
  `araba`, `duvar`, `kule`, `robot`, `drone`, `aslan`, `kurt`, `t-rex`,
  `ejderha`, `titan`, `keloğlan`, `naruto`, `goku`,
  `patlayıcı vampir ışınlayan kılıç`, `hızlı mini zırhlı tabanca`,
  `bilinmeyen şey`.
- 40–80 parça, 7 elemanlı parça, geçerli eklem indeksi, yere oturma.
- Bilinmeyen isteğin `prop` olması (varsayılan silah yok); AI `gun` dese bile korunur.
- Yeni türlerin (araç, bina, taret, tuzak, güç, mermi) çökmeden üretilmesi.
- Yazım hataları: `lazerr tufegi`, `tufeek`, `minigunn`.
- Modifier sırasının önemsizliği ve çakışmaması.
- AI yokken/hata verirken yerel yedek.
- Geçersiz JSON'da en fazla 2 onarım denemesi.
- Geçerli AI planı + görsel model + önbellek.
- Planlayıcının bilinmeyen isteği geçerli bir yeni türe (ör. `wall`) yönlendirmesi.
- `AbortSignal` ile iptal.
- `toGameSpec` / `toLegacyBlueprint` adaptörleri.

Testler `node:test` kullanır; ek bağımlılık gerekmez.

## 12. Bilinen eksikler / sınırlar

- **Canlı sunucu entegrasyonu:** Canlı akış hâlâ `server/ai.js`
  (`generateItem`) üzerinden yürür; bu dosyada yalnızca tanınmayan isteklerde
  `primary` boşken etiketin çökmemesi için güvenli bir `primary?.key` düzeltmesi
  yapıldı. `server/index.js` değiştirilmedi. Yeni motor `server/cubemind`
  altında hazırdır; canlı üretim hattına bağlamak için
  `createCubeMind({ aiJson }).design(text).game` sonucunu `generateItem`
  yerine kullanmak gerekir.
- **Yeni türlerin runtime desteği:** `vehicle`, `building`, `power`, `turret`
  gibi türler yeni motorda ve adaptörde vardır; mevcut `server/index.js`
  yalnızca `support`, `defense`, `melee`, `companion`, `ranged` davranışlarını
  işler. Bu yüzden yeni türler oyunda tam oynanabilir değildir; adaptör onları
  en yakın eski davranışa eşler.
- **Görsel istemci:** `public/js/world.js` hâlâ eski `model` anahtarını
  kullanır. `parts`/`rig` ile özel küp modeli çizmek için istemci tarafında
  ikinci bir çizim yolu gerekir. Bu nedenle yeni modeller şu anda yalnızca
  motor/adaptör çıktısıdır; oyun ekranında eski model anahtarı görünür.
- **AI maliyeti:** `aiJson` sağlayıcıya bağlıdır; bu kodda anahtar, model
  seçimi veya yeniden deneme bütçesi dışında sağlayıcı bilgisi yoktur.
- **Eski `test_ai.mjs`:** Mevcut `server/ai.js` hattındaki bilinmeyen/tanınmayan
  isteklerde boş `primary` etiketi artık güvenli biçimde istek metnine düşer;
  `test_ai.mjs` bu düzeltmeyle geçer. Yeni hat `node --test test/cubemind.test.mjs`
  ile doğrulanır.

## 13. Yeni tür/kelime ekleme

1. `data.js` içindeki `BEHAVIORS`'a kayıt ekleyin: `name`, `kind`, `category`,
   `behavior`, `baseCost`, `priority`, `template`, `held`, `grounded`,
   `keywords`, `stats`, `effects`, `projectile`.
2. Görsel şablon gerekiyorsa `visual.js` içindeki `TEMPLATE_BUILDERS`'a
   `build...` ekleyin; parçaları `addPart`, eklemleri `addJoint` ile bağlayın.
3. Yeni bir birleştirme kelimesi için `MODIFIERS`'a `patterns`, `order`,
   `mult/add/effects`, `cost`, `scale` ekleyin.
4. Yeni bir isim/karakter için `ENTITIES`'ye `id`, `phrases`, `type`,
   `template`, `height`, `cost`, `hp`, `damage`, `spd`, `palette` ekleyin.
5. `test/cubemind.test.mjs` içine en az bir örnek ekleyin; `npm test`
   çalıştırın. 40–80 parça ve iskelet kuralları testte doğrulanır.

Kodda tür başına `if/else` eklemek yerine tabloyu genişletin; bu, Unity'ye
taşımayı ve dengeyi kolaylaştırır. Ayrıntılı, kopyalanabilir rehber:
[`../../SKILLS.md`](../../SKILLS.md).
