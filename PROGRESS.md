# CUBEWAR — PROGRESS

## V1.9.12 — yeniden bağlanma + günlük görevler (2026-12-02)

| İş | Durum | Kanıt |
|---|---|---|
| Kopmada 30 sn geri dönüş | **Tamam** | `server/index.js` `reconnectSlots`; yerel prob 8/8, canlı WS probu geçti |
| İstemci otomatik yeniden bağlanma | **Tamam** | `public/js/main.js` `startReconnect` (6 deneme, aynı jeton) |
| Günlük görev + seri | **Tamam** | `public/js/daily.js` saf fonksiyonlar, `test/daily.test.mjs` 10 test |
| Seri ile açılan renkler | **Tamam** | `UNLOCKS` 1/3/7 gün; kilitli renk tıklaması uyarı veriyor |
| AdMob üretim kimlikleri | **Tamam** | Uygulama `ca-app-pub-5439721523018782~5672652476`, birimler `ads.js` |
| Android AAB iş akışı | **Yazıldı, çalıştırılmadı** | `.github/workflows/android-release.yml` (imza secret'ları gerekli) |

**Doğrulama:** `npm test` **62/62**; `node --check` tüm değişen istemci dosyaları temiz;
canlı `cubewar-vjez.onrender.com` `reconnected=true`, kimlik ve küp korunuyor.
**Doğrulanmayan:** günlük görev paneli/renkler tarayıcıda gözle görülmedi; AAB bu makinede
üretilemedi (java/Android SDK yok).


## V2.3 — harita okunurluğu + karakter hissiyatı (2026-11-27)

| İş | Durum | Kanıt |
|---|---|---|
| Güvenli doğma noktaları | **Tamam** | `server/maps.js`: harita başına 8 deterministik pad, engelden ≥0.8 m, aralarında ≥10 m; `buildSpawns`/`spawnPoint` |
| Adil yeniden doğma | **Tamam** | `respawnPoint` canlı rakiplerden en uzak pad'i seçer; `server/index.js` ölüm sonrası kullanır |
| Görünür doğma pad'i | **Tamam** | `world.buildMap`: halka + dolgu + merkeze bakan ok; istemciye `map.spawns` gider |
| Mini harita | **Tamam** | Alçak siperler mavi, yüksek platformlar sarı, doğmalar beyaz halka; başlık harita adı |
| Harita görünürlüğü | **Tamam** | Fog `0.012 → 0.0088`, hemi `1.25 → 1.45`, güneş `2.0 → 2.3`, grid/kenar kontrastı arttı |
| Karakter yönelimi | **Tamam** | `public/js/motion.js`: dururken kameraya, koşarken harekete, nişanda hedefe dönüş |
| Ağırlık hissi | **Tamam** | Yan koşuda gövde yatışı, dönüşte ters yatış, kafa hedefe bakışı, ateş tepmesi + kamera kick'i |
| Toz/dust | **Tamam** | Yön `sin/cos` düzeltildi; ayak arkasına, hız eşiği 3.6, en fazla 4 parçacık |
| PWA önbelleği | **Tamam** | `sw.js` `v2-3`, `motion.js` kabuğa eklendi |

**Doğrulama:** `npm test` **84/84** (yeni `maps.test.mjs` 7 + `motion.test.mjs` 8);
`node test/smoke.mjs` **53/53**; `node test/v22.smoke.mjs` **12/12**; tüm istemci JS,
`server/index.js`, `server/maps.js` `node --check` temiz. Cloud tarayıcıda NEON ARENA:
8 pad, pad halkası görünür, mini haritada 39 engel + 8 doğma, başlık `NEON ARENA`,
konsol hatası yok. Gerçek telefonda FPS/ısı ölçülmedi.

## Süre durumu

- Kullanıcı bu oturumda somut bir süre vermedi (`[BURAYA YAZ]` boş kaldı).
- Gerçek saat ölçülmedi; uydurma süre yazılmadı.
- Bu nedenle Zaman Bekçisi yerine **büyük adım kontrol noktaları** kullanıldı.
- Kullanıcı süre verirse sıradaki oturumda 20–30 dakikalık kontrol noktaları
  eklenmeli ve süre dolmadan "bitti" denmemelidir.

## Kontrol noktaları

| # | Büyük adım | Yapılan | Doğrulanan | Sıradaki |
|---|---|---|---|---|
| 1 | CubeMind v2 hattı | Planlayıcı, davranış/görsel ajanları, denetçi, adaptörler, önbellek/iptal | `npm test` 15/15; `node test_ai.mjs` geçti | Zorunlu örnekleri genişlet |
| 2 | Zorunlu örnekler | `meteor yağmuru`, `tsunami`, `roketatar`, `atom bombası`, `zaman yavaşlatıcı` düzeltildi; 49 örnekli test eklendi; 10 harita eklendi | `npm test` 16/16 | Belgeler ve devir notu |
| 3 | Ajan ekibi belgeleri | `SKILLS.md`, `PROGRESS.md`, `HANDOFF.md`, AGENTS.md ekip bölümü | Dosya ve bağlantı kontrolü | Faz A-B tamam, Faz C hazır |

## Tamamlanan

- `server/cubemind/` altında güvenli AI hattı:
  - `text.js`, `data.js`, `planner.js`, `agents.js`, `visual.js`, `audit.js`,
    `index.js`, `adapters.js`.
- Veri tabanlı davranışlar: silahlar, araç, bina, taret, tuzak, kalkan,
  launcher, ışınlanma, zaman yavaşlatma, çekim, iyileştirme, zincirleme
  yıldırım, meteor yağmuru, tsunami, atom bombası.
- 40–80 parçalı modeller, `partMeta`, `rig`, yürüme pozu ve denetçi onarımı.
- Etiketler: `ice`, `fire`, `poison`, `electric`, `giant`, `mini`, `double`,
  `fast`, `armored`, `flying`, `sticky`, `explosive`, `vampire`,
  `teleporting`.
- Bilinmeyen istek `prop`; AI `gun` dese bile varsayılan silah verilmiyor.
- En fazla 2 JSON onarım denemesi, sonra yerel yedek.
- Önbellek, uçuştaki istek paylaşımı, `AbortSignal`, `onProgress`.
- `toGameSpec` ve `toLegacyBlueprint`; launcher `spawn` bilgisi korunuyor.
- 40+ zorunlu örnek testi dahil **16 test**.
- Kök ve CubeMind `AGENTS.md` belgeleri; yeni `SKILLS.md`.

## Doğrulanan

- `npm test`: **16/16 pass**.
- `node test_ai.mjs`: geçti.
- `node --check` (yeni `.js` dosyaları, test, `server/ai.js`): geçti.
- Sunucu smoke: `PORT=3199` ile HTTP **200**.
- 60 davranış/varlık/örnek smoke: **60 kontrol, 0 hata** (önceki adım).

## Sıradaki işler

1. `server/index.js` canlı hattını `createCubeMind({ aiJson }).design(text).game`
   ile bağlamak; eski `generateItem` yolunu kontrollü geçişle değiştirmek.
2. `vehicle`, `building`, `power`, `turret` türleri için gerçek runtime
   davranışları (hareket, inşa, otomatik ateş, alan etkisi) eklemek.
3. `public/js/world.js` içinde `parts` / `partMeta` / `rig` çizim yolunu açmak;
   eski `model` anahtarıyla geriye dönük uyumluluğu korumak.
4. Harita, animasyon, UI/UX, ağ/Unity, fizik-denge ve performans ajanlarının
   ayrı fazlarını başlatmak; her faz sonunda `npm test` çalıştırmak.
5. Gerçek `aiJson` sağlayıcısını kullanıcı tarafında bağlamak; anahtarı kodda
   tutmamak.

## Kalan / açık riskler

- Yeni türler motorda hazır, fakat `server/index.js` onları tam işlemiyor.
- Yeni küp modelleri tarayıcıda çizilmiyor; görsel test yapılmadı.
- Gerçek LLM bağlantısı test edilmedi; sahte `aiJson` ile doğrulandı.
- 10 harita/animasyon/UI/ağ/performans katmanları bu oturumda başlatılmadı.
- Süre verilmediği için zaman hedefi doğrulanamadı.

---

## 2026-11-26 · v1.5.0 — FPS güncellemesi + kısmi üretim

**Yayın durumu:** Yerel olarak hazır ve test edildi. GitHub/Render yayını
YAPILMADI — bu çalışma ortamında depo uzak adresi (git remote), GitHub tokeni ve
Render erişimi yok. Elle yayın adımları `HANDOFF.md` sonunda.

**Yapılanlar**
- `public/js/main.js` + `public/js/net.js` sıfırdan yazıldı (oyun artık açılıyor;
  menü → lobi → maç → HUD → kazma → üretim → ateş zinciri çalışıyor).
- Kısmi üretim: eksik küpte reddetme yerine elindekiyle inşa + % göstergesi +
  "X küp daha lazım"; küp geldikçe otomatik tamamlanma (`buildResume`).
- CubeMind: 13 yeni kategori (binilebilir/giyilebilir/sürülebilir/koyulabilir/
  basılabilir…), devasa varlık maliyet tabanları, hayvan atan silahlar (aslan
  mermisi), minigun alt sınırı 120 küp.
- Sunucu: doğma koruması, killstreak, sesli sohbet SDP/ICE aktarımı, mermi
  `ammo` alanı.
- İstemci: 12 renk, ayarlar (kalite/renk körü/hareket/titreşim/buton boyutu/el),
  skorboard, hitmarker, hasar sayıları, killstreak bandı, düşük can vinyeti,
  Türkçe sesli komut, dokunmatik joystick + bakış.
- Ses: `shoot/hurt/footstep/reload.wav` sentezlendi, yükleme hataya dayanıklı.
- Yoldaş ölçekleri büyütüldü; aslan mermisi artık voxel model olarak uçuyor.

**Doğrulanan**
- `npm test` → 16/16.
- `PORT=3000 node server/index.js` + `CW_WS_URL=ws://127.0.0.1:3000/ws node test/smoke.mjs`
  → **28/28** (oda kodu, katılma, harita, maç, kazma, kısmi üretim, otomatik
  tamamlanma, kılıç hasarı, mermi, hasar).
- Tarayıcı (Cloud browser, gerçek sayfa): oda oluştur → maç başladı → HUD ve
  süre sayacı → KAZ ile 60 küp → "trex" yazmak üretmiyor → ÜRET → "%30 yapıldı ·
  140 küp daha lazım" → tekrar kazınca %45'e otomatik yükseldi.
- Konsolda hata yok (yalnızca WebGL performans uyarısı).

**Sıradaki iş**
1. GitHub'a push + Render deploy (elle, HANDOFF).
2. WebRTC sesli sohbet arayüzü (sunucu hazır).
3. Karakter kişiselleştirme: stil/kostüm/aksesuar slotları.

## 2026-11-26 · v1.6.0 — Mod kuralları, ganimet, sohbet

**Yapılanlar**
- Mod sunucu tarafı: `GAME_MODES` içine `respawn/teams/scoreLimit/zone/minPlayers`;
  takım ataması (A/B), dost ateşi kapalı, takım skoru, tur sonu `winner`.
- Battle Royale: daralan güvenli alan (`zone.r`, 45 sn sonra daralma, min yarıçap),
  alan dışında 9 hasar/sn, kazanma koşulu.
- Survival/BR'de yeniden doğma kapalı (`respawnAt = Infinity`), istemcide
  "ELENDİN · izliyorsun" ekranı.
- Ganimet: ölen oyuncunun küpleri yere dökülür (`cubeDrop`, en fazla 6 parça /
  60 küp); istemci üzerinden geçince `collect` gönderir, düşen küpler respawn olmaz.
- İstemci: mod/takım HUD etiketleri, alan dışı uyarısı, haritada kırmızı halka,
  lobide mod seçici (host), skor tablosunda takım.
- Sohbet: 💬 butonu + Enter/T, mobil giriş alanı, GG/👋/✔ hızlı emot.
- Ping: gerçek RTT (2 sn'de bir `ping`).

**Doğrulanan**
- `npm test` → 16/16.
- `test/smoke.mjs` → **40/40** (mod seçimi, host yetkisi, takım A/B, takım skoru,
  respawn kuralları, BR alanı, alan dışı hasar ve ölüm, ganimet dökülmesi,
  düşen küpün toplanması).
- `node --check` → sunucu + istemci dosyaları.

**Doğrulanmayan**
- Tarayıcıda görsel/etkileşim testi yapılmadı (HUD, sohbet balonu, alan halkası).

## 2026-11-26 · v1.7.0 — Karakter, fizik, doku, yapı, harita

**Yapılanlar**
- `public/js/textures.js`: tema başına prosedürel canvas dokuları (zemin, blok,
  sandık, parlama) + anizotropi ayarı; önbellek paylaşımlı, harita değişiminde
  imha edilmiyor.
- `public/js/structures.js`: kule (platform + 3 basamak + köprü), sandık yığını,
  sütun + halka, tehlike şeritli bariyer mesh'leri; her yapı kendi `kind`'ına
  göre üretiliyor ve çarpışma kutuları sunucudan geliyor.
- `server/maps.js`: 10 haritanın hepsine 2 kule + 6 basamak + 2 köprü, 2–4
  sandık, 2 sütun, 4 bariyer eklendi. Yerleşim aday konum/ölçek taramasıyla
  yapılıyor (haritadaki mevcut engellerle çakışmayan yer seçilir); basamaklar
  0.55 → 1.65 m yükseliyor, platform üstü 2.1 m. Havadaki yapılar `groundCell`
  ve `genCubes` tarafından zemin bloklamıyor, altları kazılabiliyor.
- `public/js/world.js`: dokulu zemin/blok/sandık, instanced karo renkleri,
  yapı çarpışmaları, basamak tırmanan yatay çarpışma, coyote time + zıplama
  tamponu + değişken zıplama, çömelme/kayma/jetpack/dash, kamera bob-dip-FOV,
  karaktere nişan/çömelme durumu aktarımı, küp parlaması düzeltmesi.
- `public/js/character.js`: yeni iskelet (dirsek/diz, zırh, sırt çantası,
  jetpack alevi, kask/vizör) ve tamamen yenilenen animasyon durumu.
- `public/js/main.js` + `public/index.html` + `public/css/style.css`: çömel (⬇)
  ve atıl (⚡) dokunmatik butonlar, çift Shift dash, havada jetpack.

**Doğrulanan**
- `npm test` → 16/16; sunucu health 200; `test/smoke.mjs` → **40/40**.
- `node --check` → sunucu ve istemci dosyaları (main.js ESM kopyasıyla).
- Harita yapı sayımı: 10 haritanın hepsinde `platform: 2, step: 6, catwalk: 2`,
  ayrıca `crate`/`pillar`/`barrier` mevcut.
- Cloud browser'da tek maç: konsolda hata yok (yalnız WebGL ReadPixels uyarısı),
  `world.obstacles` içinde tüm kind'lar, 74 dokulu mesh, 294 zemin karosu.
- Fizik ölçümü (sabit dt, 60 Hz): yürüme 6.1 m/s, koşu 8.9, çömelme 3.0,
  kayma 10.6 (aktif), zıplama tepe 1.84 m, 0.55 m basamaktan 2.1 m platforma
  tırmanma, jetpack 1 sn'de yakıtı 1.00 → 0.58.

**Doğrulanmayan**
- Görsel kalite (dokuların/animasyonların nasıl göründüğü) ekran görüntüsüyle
  incelenmedi; yalnız nesnelerin oluştuğu ve çalıştığı doğrulandı.
- Gerçek telefonda dokunmatik his ve FPS ölçülmedi.

---

# V2 · 30 EK KALİTELİ ÖZELLİK — DURUM (v2.1, 2026-11-27)

30 özelliğin orijinal numaralı listesi kayboldu. Aşağıdaki tablo **yalnızca
gerçekten yazılan ve test edilen** işi gösterir; uydurma eşleme yapılmadı.

## Kullanıcının öncelik sırası (3, 4, 1, 2, 17, 21, 26, 30)

| # | Özellik | Durum | Kanıt |
|---|---|---|---|
| 3 | Hasar: direnç, kritik, sayılar | **Tamam** | `server/combat.js`; `test/combat.test.mjs` 11 test; element renkli hasar sayısı |
| 4 | Sürü komutları (pet tekerleği) | **Tamam** | 5 komut + çember/hat, uzun basış tekerleği; LOD: 90 m gizle, 24 m ötesi 8 Hz |
| 1 | Modüler silah (ek parçalar) | **Tamam** | 6 parça / 5 soket, `attach`/`detach`, panel; smoke testi |
| 2 | Blok, savuşturma, kombo | **Tamam** | 200 ms parry, stamina, 3'lü kombo + ağır vuruş; smoke testi |
| 17 | CubeMind NPC'leri | **Tamam** | 3 NPC (Nova tüccar, Orin görev, Mira bilge); konuşma, ticaret, görev; `test/v21.test.mjs` + `test/v21.smoke.mjs` |
| 21 | Yapay zeka yönetmen | **Tamam** | 4 dalga (0/25/50/75), dalga küp verimi, destek paketi, nefes paketi, duyuru; host `setFeature` ile kapatır |
| 26 | PWA / çevrimdışı | **Tamam** | `manifest.json`, `sw.js` v2-2, çevrimdışı kabuk, güncelleme, bildirim izni + tıklama, 22:00–08:00 sessiz saat |
| 30 | Çocuk güvenliği / gizlilik | **Tamam (mağaza kontrol listesi hariç)** | 13+ yaş kapısı, `privacy.html`, sohbet maskesi, AI istek süzgeci, oyun süresi hatırlatıcı, ebeveyn modu, sessiz saat |
| 5 | Nişan yardımı + kontrol profilleri | **Yarım** | 3 profil (Başlangıç/Pro/Tek el), yumuşak hedef çekimi, otomatik zıplama, hassasiyet ölçekleme; hız eğrisi fonksiyonu test edildi ama `setLook`'a bağlanmadı, test sahnesi yok |
| 6 | Zamanı geri sarma | **Tamam (basit efekt)** | 5 sn / 4 Hz tampon, tur başına 1 hak, 30 sn bekleme, ölüm sonrası can+konum+küp geri gelir; sunucu doğrular |
| 7 | Su ve lav akışı | **Yarım** | Kaynak, 0–8 seviye yayılma, kazınca dolma, su/lav→taş, su %45 / lav %65 yavaşlatma, lav hasarı, 4 Hz senkron; gerçek yüzme animasyonu yok |
| 8 | Ateş yayılımı | **Yarım** | Yanıcılık, hücresel yayılma, 900 ms hasar, yağmurla sönme, ateş elementli mermi tutuşturma, 3B alev; duman/ışık ve bot paniği yok |
| 9 | Ayak izi | **Yarım** | Kar/çöl/çamur rengi, 8 sn ömür, 60 iz sınırı, düşük kalitede kapalı; tank/patlama kalıntısı yok |
| 10 | Vahşi yaşam + evcilleştirme | **Yarım** | Geyik/kurt/domuz otlama-kaçma-saldırma, 5 m'den 3 küple yem, güven barı, evcil takip; çiftlik/üretim yok |
| 11 | Portallar | **Yarım** | 25 küpe portal, 2 portal çifti, bağlantı ve karşıya ışınlanma, 4 Hz yayın; boyut kuralları (düşük yerçekimi/ters dünya) yok |
| 12 | Hazine + dedektör | **Yarım** | Tohumlu 4 sandık, 40 m dedektör mesafe/açı, kazıyla açma, 35–80 küp ödül, tek açılış; kazı mini oyunu yok |

## Ek olarak teslim edilenler

- **Zemin küpü:** karo istemcide 3×3 alt küpe (`SUB=3`, ≈1.67 m); sunucu
  sözleşmesi `tile:5`, `layers:3` korundu. Kazı kazancı `[20,14,9]` → tek
  kazışta 9–20 küp.
- **Küp örme düzeltmesi:** `place` artık `Math.round(x / GROUND.tile)` ile karo
  buluyor; `placeCube` eski adı da kabul ediliyor; kazılan katman 1 küple geri
  örülüyor, dolu karo reddediliyor.
- **Minimap**, görev paneli, tur sonu istatistik satırı (kazılan küp, isabet,
  görev), ses mikseri (müzik/SFX ayrı), NPC yakınlık ipucu ve F/R/M kısayolları.
- Tüm yeni özellikler ayarlardan kapatılabilir; düşük kalite profilinde otomatik
  kapalı.

## Uygulanmayanlar

Bu turda 5–12 kapsamı alındı. Henüz başlanmayanlar: **13–16** (devre, parkur,
kooperatif bulmaca, zanaat), **18–20** (sesle üret zaten v1'de var; fotoğraftan
model ve koç yok), **22–25** (klan, lig, takas, klip), **27–29** (hesap/bulut,
mod API, canlı etkinlik). Bunlar "tamam" sayılmadı.

> Not: 18 sesle üret (`micBtn`, `startVoice`, tr-TR) v1'den beri çalışıyor;
onay satırı ve gürültü iptali yok.

## Doğrulama (2026-11-27, gerçek çıktı)

- `npm test` → **69/69** (16 CubeMind + 11 savaş + 18 V2.1 + 18 worldsim + 6 aim).
- `node test/smoke.mjs` (sunucu açık) → **53/53**.
- `node test/v21.smoke.mjs` (sunucu açık) → **15/15**: NPC diyaloğu, 5 ticaret
  fiyatı, tamir alımı, görev kabul/tamamlama/ödül (+30), küp örme (2→3 katman),
  dolu karo reddi, yönetmen dalgası ve kapatma, gizlilik sayfası 200.
- `node test/v22.smoke.mjs` (sunucu açık) → **12/12**: 5 hayvan, tür çeşitliliği,
  dedektör, 3 yemle evcilleştirme, 2 portal + bağlantı, portaldan geçiş (spawn),
  geri sarma. Portal için 72 küp kazıldı.
- V2.2 tarayıcı görsel kontrolü yapılmadı; yalnız JS sözdizimi ve canlı WS
doğrulandı.
- Tüm istemci JS + `server/index.js` + `sw.js` → `node --check` SYNTAX_OK.
- Cloud tarayıcı: yaş kapısı → oda → maç; `phase: playing`, 3 NPC, minimap/görev/
  NPC panelleri DOM'da; F ile Nova paneli açıldı (5 ticaret), Orin'den görev
  kabul edildi (`Zemin ustası 0/25`), görev paneli göründü. Konsolda uygulama
  hatası yok; yalnız önizleme tünelinin `manifest.json` 403'ü (sunucudan 200).
- Gerçek telefonda FPS/ısı ölçülmedi.
