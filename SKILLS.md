# CUBEWAR — Yeni Tür Ekleme Rehberi

Bu belge CubeMind v2'ye yeni bir tür, kelime, varlık veya birleştirme etiketi
eklemenin tek yolunu anlatır. Temel kural: **tür başına `if/else` yazma; veri
tablosunu genişlet.**

## 1. Hızlı karar tablosu

| Ne ekliyorsun? | Yeri | Zorunlu alanlar |
|---|---|---|
| Yeni silah/araç/bina davranışı | `server/cubemind/data.js` → `BEHAVIORS` | `name`, `kind`, `category`, `behavior`, `baseCost`, `priority`, `template`, `held`, `grounded`, `keywords`, `stats` |
| Yeni isim, karakter veya hayvan | `server/cubemind/data.js` → `ENTITIES` | `id`, `name`, `phrases`, `type`, `template`, `height`, `cost`, `hp`, `damage`, `spd`, `palette` |
| Yeni sıfat/etiket (buz, dev, vampir...) | `server/cubemind/data.js` → `MODIFIERS` | `id`, `prefix`, `order`, `patterns`, `cost`, `scale`, `tags` |
| Yeni 3B görsel şablon | `server/cubemind/visual.js` → `TEMPLATE_BUILDERS` | `buildX(part, addPart, addJoint)` ve `part.push` |
| Yeni AI örneği/prompt kuralı | `server/cubemind/agents.js` | kısa Türkçe/İngilizce örnek; şema değişmiyorsa sadece örnek |
| Yeni test | `test/cubemind.test.mjs` | güvenli şema, 40–80 parça, tür/davranış |

## 2. Yeni tür ekleme — 6 adım

### Adım 1: Kimliği ve türü seç

Örnek: `meteorRain`.

- `behaviorId`: `meteorRain` (benzersiz, küçük harf)
- `kind`: `power`
- `category`: `magic`
- `behavior`: mevcut oyun davranışlarından biri (`ranged`, `melee`, `support`,
  `defense`, `companion`, `throwable`, `explosive`, `vehicle`, `building`,
  `turret`, `trap`, `jetpack`, `prop`)
- `template`: `visual.js` içindeki bir şablon (`staff`, `orb`, `bomb`, ...)

Yeni bir `kind` gerekiyorsa adaptörde (`adapters.js`) eski oyun davranışına
eşlemesini de planla. Mevcut sunucu yalnızca eski davranışları işler.

### Adım 2: `BEHAVIORS` kaydını ekle

```js
meteorRain: {
  name: 'Meteor Yağmuru', kind: 'power', category: 'magic', behavior: 'support',
  baseCost: 320, priority: 38, template: 'staff', held: true, grounded: false,
  keywords: ['meteor yagmuru', 'meteor', 'goktasi', 'meteor shower'],
  stats: S({ damage: 42, cooldown: 7.5, range: 30, radius: 5, blast: 70, count: 12, spread: 16 }),
  effects: [{ type: 'rain', count: 12, spread: 16, radius: 5, blast: 70, speed: 14, color: '#ff6a1a' }]
}
```

Kurallar:

- `keywords` **fold edilmiş** yazılır: `ç → c`, `ğ → g`, `ı → i`, `ö → o`,
  `ş → s`, `ü → u`. `ateş` değil `ates`.
- Tam ifade eşleşmesi kelime sınırıyla yapılır. `zaman yavaslat` kaydı
  `zaman yavaslatici` isteğini yakalamaz; çekimli hâli ayrıca yaz:
  `zaman yavaslatici`.
- Kısa ve genel kelimeler (`ok`, `top`, `dalga`) başka türleri gölgeleyebilir.
  Bunları yalnızca daha uzun bir ifadenin parçası olarak ekle.
- `stats` ve `effects` güvenli aralıklarda olmalı; denetçi sınırları uygular.
- `projectile` yalnızca mermi fırlatan türlerde gerekir.

### Adım 3: Görsel şablonu bağla

Mevcut bir şablon yeterliyse kod değişikliği gerekmez:

```js
template: 'staff' // visual.js'deki buildStaff kullanılır
```

Yeni geometri gerekiyorsa `TEMPLATE_BUILDERS` içine ekle:

```js
function buildMeteorRain(ctx) {
  const rig = { type: 'held', root: 'root', joints: [], limbs: [], animation: {} };
  const core = addPart(ctx, [0.5, 0.5, 0.5, 0, 0, 0, COLORS.fire],
    { joint: 'root', material: 'glow', role: 'core' });
  addJoint(rig, 'root', null, [core], [0, 0, 0]);
  // ... 40–80 parça, simetrik detaylar
  return finishModel(ctx, rig);
}
// TEMPLATE_BUILDERS içine: meteorRain: buildMeteorRain
```

Zorunlu görsel kurallar:

- 40–80 parça.
- Her parça `[w,h,d,x,y,z,renk]` yedi elemanlıdır.
- Bacak/ayak/kol aynı zincirde: `hip -> knee -> ankle`,
  `shoulder -> elbow -> wrist`.
- Hayvanlarda kafa, kuyruk ve dört bacak otomatik iskelete bağlanır.
- Ön yön `+z`, yukarı `+y`, sağ `+x`; yere basan modelin tabanı `y=0`.
- `partMeta` her parça için `joint`, `material`, `role` taşır.

### Adım 4: İsim/karakter ekle (gerekiyorsa)

`ENTITIES` kaydı:

```js
{ id: 'yeni_kahraman', name: 'Yeni Kahraman', phrases: ['yeni kahraman'],
  type: 'humanoid', template: 'hero', height: 2.1, cost: 200,
  hp: 300, damage: 45, spd: 5, ranged: true,
  palette: { primary: COLORS.blue, secondary: COLORS.gold, accent: COLORS.white, skin: COLORS.skin } }
```

`type` insansı/yaratık/araç ayrımını, `template` ise görsel modeli belirler.
Bilinmeyen isim **asla varsayılan silaha** düşmemelidir; yerel plan `prop`
olur.

### Adım 5: Etiket ekle (gerekiyorsa)

`MODIFIERS` kaydı:

```js
{
  id: 'radioactive', prefix: 'Radyoaktif', order: 150,
  patterns: [/\b(radyoaktif|radioactive|radyasyon)\w*/],
  cost: 1.5, scale: 1,
  mult: { damage: 1.2 },
  add: { poison: 1 },
  effects: [{ type: 'poison', dps: 8, duration: 5, color: '#7ddc3a' }],
  tags: ['radioactive']
}
```

Etiketler `order` ile sıralanır; aynı istek farklı kelime sırasıyla aynı
sonucu vermelidir. Aynı grubu paylaşan etiketlerde `exclusive` kullan
(örneğin `giant` / `mini`).

### Adım 6: Test et

`test/cubemind.test.mjs` içine en az bir örnek ekle:

```js
const meteor = await local.design('meteor yağmuru', { forceLocal: true });
assert.equal(meteor.behaviorId, 'meteorRain');
assert.equal(meteor.kind, 'power');
assertPartShape(meteor);
```

Çalıştır:

```bash
npm test
node --check server/cubemind/data.js
```

## 3. Prompt ve AI kuralları

- AI yalnızca JSON doldurur; çıktı **çalıştırılmaz**.
- Tek sözleşme: `async function aiJson(prompt) → Promise<object>`.
- Planlayıcı türü seçer; davranış ajanı türü değiştiremez.
- Bilinmeyen istekte varsayılan silah verilmez.
- JSON onarımı en fazla 2 denemedir; sonra yerel yedek çalışır.
- Prompt'lar kısa, örnekli ve Türkçe/İngilizce terimleri birlikte tanır.
- API anahtarı, sağlayıcı adı veya model adı kodda bulunmaz.

## 4. Kontrol listesi

- [ ] `BEHAVIORS` kaydı eklendi, `kind` ve `behavior` mevcut şemaya uyuyor.
- [ ] `keywords` fold edilmiş ve çekimli hâller yazıldı.
- [ ] `template` `visual.js` içinde var veya yeni builder eklendi.
- [ ] Model 40–80 parça, parçalar 7 elemanlı, iskelet geçerli.
- [ ] `partMeta.length === parts.length`.
- [ ] Yere basan modelde taban `y=0`; havada asılı parça yok.
- [ ] `toGameSpec` ve `toLegacyBlueprint` çıktısı bozulmadı.
- [ ] En az bir yeni test eklendi; `npm test` geçti.
- [ ] Yeni tür canlı oyunda kullanılacaksa `server/index.js` runtime desteği
      ayrıca eklendi (şu an yeni türler tam oynanabilir değildir).

## 5. Bilinen tuzaklar

- `hasPhrase` tam kelime arar; `yavaslat` yazıp `yavaslatici` beklemek yanlış.
- `minigun` içindeki `mini` etiket değildir; `\b` sınırı kullan.
- `atom bombası` gibi iki kelimelik adları tek kelimeye indirme.
- `roketatar` ile `roket` aynı davranışa gidebilir; ama `bomba` ile
  `atom bombası` farklı davranışlardır.
- Yeni `kind` eklemek oyunu otomatik oynanabilir yapmaz; adaptör ve runtime
  ayrı işlerdir.
- AI'ın döndürdüğü `parts` dizisini doğrudan çizme; denetçiden geçir.

---

## 6. V2: yeni ek parça, element ve özellik anahtarı ekleme

### Ek parça (silah modülü)

1. `server/combat.js` → `ATTACHMENTS` içine kayıt ekle:
   `id: { name, socket, cost, apply(stats) }`. `socket` `SOCKETS` içinde olmalı.
2. Görsel parça istiyorsan `public/js/models.js` içindeki silah modeline küçük
   bir kutu ekle (ayrı model gerekmez).
3. İstemci paneli `renderAttachPanel` parçaları sunucudan gelen
   `welcome.parts` listesinden okur; ek kod gerekmez.
4. Test: `test/combat.test.mjs`'e istatistik değişimi, `test/smoke.mjs`'e
   tak/sök/çakışma adımı ekle.

### Element ve direnç

1. `ELEMENTS`'e adı ekle, `RESIST_TABLE`'a satır ve sütun yaz (1.6 = zayıf,
   0.3–0.4 = dirençli).
2. İstemci hasar sayısı rengi: `public/css/style.css` içindeki
   `.dmg-num.<element>` sınıfı.
3. Silahın elementini `elementOf()` etiketten bulur; yeni bir etiket
   `server/cubemind/data.js` içinde tanımlanmalı.

### Özellik anahtarı (ayardan kapatma)

1. `public/js/main.js` → `DEFAULT_SETTINGS`'e anahtar ekle (varsayılan açık).
2. `server/index.js` → oda oluştururken `room.features`'a aynı anahtarı ekle.
3. `syncRoomFeature` + `applySettings` içinde istemci davranışını bağla;
   `low` kalite profilinde kapat.
4. `public/index.html` ayarlar bölümüne toggle satırı, `main.js` döngüsüne
   `data-feature` bağlantısı ekle.
5. Smoke testinde host olmayanın değiştiremediğini ve host'un yayınladığını
   doğrula.

### Sık yapılan hatalar

- `applyAttachments` girdi spec'ini mutasyona uğratmaz; sonucu kullan.
- `calcDamage` varsayılan `rng` kullanır; testte sabit `rng` ver.
- `checkPrompt` yalnız AI metni içindir; sohbet için `maskChat`.
- Yeni `case` eklerken istemci `net.on` tarafını da yaz (AGENTS.md kuralı).

### V2.1 desenleri

- **NPC:** dünya mesh'i `world.setNpcs(list)` ile kurulur; sunucu listesi
  `startRound` içinde `npcLayout(map)`'tan gelir. Yakınlık istemcide 3.6 m
  ipucu, etkileşim sunucuda 8 m doğrulama.
- **Ticaret:** fiyat `tradePrice(item, player.rep)` ile itibara göre düşer;
  satın alma `npcTrade` içinde küp ve stok kontrolünden sonra uygulanır.
- **Görev:** `makeQuest(rng, kind)` + `bumpQuests(player, kind, amount)`;
  ödül yalnız `npcQuest {action:'claim'}` ile ve görev tamamsa verilir.
- **Yönetmen:** `ratio = 1 - kalan/toplam`; dalga eşikleri 0/.25/.5/.75.
  Destek paketi `nextSupplyIn`, nefes paketi düşük HP'de `breatheReady`.
- **PWA bildirimi:** yalnız kullanıcı ayarı açıkken izin iste; sessiz saat
  22:00–08:00 arasında `notify()` erken döner.

### V2.2 desenleri

- **Sıvı:** `liquidTouch` kaynağa komşu kazıyı işaretler; `stepLiquids` bütçesi 18
  hücre/tick. Kaynak hücresi kazılmadan dolmaz. Testte `depthAt` sahte fonksiyonla verilir.
- **Yangın:** `isFuel(map,i,j)` harita temasına bakar; `chance` tohumsuz `hash2` ile.
  Yağmur `startRain(state, now, seconds)`; `announcedRain` bir kez duyuru.
- **Hayvan:** `feedWildlife` 5.5 m ve 3 küp ister; güven 0.34 artar, 3. yemde evcil.
  `stepWildlife` evcil hayvanı sahibine 4.5 m'ye kadar takip ettirir.
- **Portal:** `placePortal` `groundCell` ile hizalıdır; `PORTAL.max=2`. `portalAt`
  yalnız bağlı ve aynı sahipteki portalı döndürür.
- **Hazine:** `createTreasures(map,rng,count)` aynı tohumla aynı yerleri verir;
  `detectorFor` en yakın açılmamış sandığı `{dist,angle}` olarak döndürür.
- **Hazine:** `openTreasure` tek seferlik ödül verir; `detectorFor`
  `{ok:false,reason:'empty'|'cooldown'}` dönebilir. İstemci `notice` gösterir.
- **Nişan:** `aimAssistDir(dir, targets, {strength, angleDeg})` hedef koordinatlarını
  kamera konumuna göre (`ox/oy/oz`) bekler; dönen vektör normalize edilir.
- **Harita doğma:** `buildSpawns` engel testi `spawnBlocked` ile; `GROUND` const'ına
  kurulum sırasında erişme (TDZ). `groundCell` yalnız `GROUND` tanımından sonra çağrılabilir.
- **Yönelim:** `facingYaw` ağırlığı `aim` 1 iken tam 1 olmalı; aksi hâlde gövde hedefe
  tam dönmez. Kamera yönü `camYaw + PI`.
- **Test:** `test/maps.test.mjs` her haritada 8 pad, ayrım, engel temizliği ve en uzak
  respawn'ı; `test/motion.test.mjs` sarım/yön/strafe sınırlarını doğrular.
