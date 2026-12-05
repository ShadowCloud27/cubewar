# CubeWar

Mobil öncelikli, gerçek zamanlı çok oyunculu arena oyunu: yerdeki küpleri topla, yazma alanına
ne istediğini yaz (Türkçe/İngilizce), sunucudaki CubeMind motoru küp maliyetini hesaplar,
küpler düşer ve icat zamanla inşa edilir. Sonra onunla savaş.

## Çalıştırma

```bash
npm install
npm start          # http://localhost:3000  (PORT ile değiştirilebilir)
```

Sunucu `0.0.0.0` üzerinde dinler, önizleme için hazırdır. Derleme adımı yoktur.
Three.js istemciye `/vendor/three` üzerinden `node_modules` içinden servis edilir;
import map `public/index.html` içindedir.

## Mimari

- `server/index.js` — HTTP + WebSocket (`/ws`), oda yönetimi, 20 Hz oyun döngüsü.
  Otorite sunucudadır: küp toplama, üretim, mermiler, hasar, ölüm/doğma, tur sonu.
  İstemci hareketi gönderir (fizik istemcide), sunucu konumu sınırlar ve yayınlar.
- `server/ai.js` — mevcut (legacy) CubeMind üretim hattı: serbest metinden `{label, cost,
  duration, category, behavior, stats, palette}` üretir. Anahtar gerektirmez. Eşleştirme kuralı:
  uzun anahtar + cümlede sona yakın eşleşme kazanır (`lazer kılıcı` → kılıç). Yeni kavram
  eklerken anahtarları Türkçe karaktersiz (noktasız) yaz: `norm()` ç/ğ/ö/ş/ü/ı karakterlerini
  sadeleştirir.
- `server/cubemind/` — CubeMind v2: planlayıcı → davranış + görsel ajanları (paralel) → denetçi.
  Tek AI sözleşmesi `aiJson(prompt) -> Promise<JSON>`; API anahtarı içermez, AI çıktısını
  çalıştırmaz. Yerel yedek, 40–80 parçalı modeller, iskelet (`rig`), yeni türler ve
  `toGameSpec` / `toLegacyBlueprint` adaptörleri buradadır. Ayrıntılı ajan sözleşmeleri:
  [`server/cubemind/AGENTS.md`](server/cubemind/AGENTS.md).
- `test/cubemind.test.mjs` — CubeMind v2 örnekleri, fizik/iskelet, onarım, önbellek, iptal ve
  adaptör testleri.
- `server/maps.js` — 3 arena (neon / dune / ice), engeller, yerçekimi, deterministik küp saçılımı.
- `public/js/world.js` — Three.js sahnesi, harita kurulumu, yerel karakter fiziği + çarpışma,
  kamera (engel kaçınmalı), efektler.
- `public/js/character.js` — blok karakter ve yay-sönümleme (spring) tabanlı prosedürel animasyon.
- `public/js/main.js` — ekranlar, HUD, üretim paneli, dokunmatik/kamera girdileri, ağ olayları.
- `public/js/net.js` — WebSocket sarmalayıcı.

## Kurallar

- Yeni mesaj tipleri hem `server/index.js` (`handleMessage` / yayınlar) hem `public/js/main.js`
  (`net.on`) tarafında ele alınmalı.
- Küp üst sınırı 300, oda başına 8 oyuncu, tur 5 dakika (`ROUND_SECONDS`).
- Mobil öncelikli: dokunmatik kontroller ve `env(safe-area-inset-*)` korunmalı.
- Test: `npm test` (CubeMind v2 birim testleri). Oda/küp/üretim/hasar akışı için
  `tmp-smoke.mjs` iki sanal istemciyle çalışır (sunucu açıkken `node tmp-smoke.mjs`).
- CubeMind v2'yi canlı hatta bağlarken `server/ai.js` yerine
  `createCubeMind({ aiJson }).design(text).game` kullanın; ayrıntı ve bilinen eksikler
  `server/cubemind/AGENTS.md` içindedir.

## CUBEWAR Ajan Ekibi

### Süre kuralı

- Süre kullanıcı tarafından verilir; bu oturumda somut süre verilmedi.
- Zaman Bekçisi gerçek saati ölçemiyorsa tur sayar (1 tur ≈ 10 dk).
- Büyük adımlarda ve 20–30 dakikada bir `PROGRESS.md` güncellenir.
- Limit veya süre sonunda `HANDOFF.md` yazılır; test edilmeyen şey
  "çalışıyor" değil, "doğrulanmadı" olarak işaretlenir.

### Katman 1 — geliştirme ajanları

| Ajan | Görev | Çıktı |
|---|---|---|
| Orkestratör | Plan, iş dağıtımı, çakışma ve sıra yönetimi | `PROGRESS.md` |
| Zaman Bekçisi | Süre/kontrol noktası/limit duruşu | süre notu, `HANDOFF.md` |
| CubeMind Ajanı | Oyun içi AI hattı | `server/cubemind/`, testler |
| Harita Ajanı | 10 benzersiz harita | harita JSON tanımları |
| Animasyon Ajanı | İskelet, yürüme/koşma/saldırı | animasyon sistemi |
| UI/UX Ajanı | Menü, ayarlar, eğitim, görevler, mobil | ekranlar |
| Ağ Ajanı | Online, senkron, doğrulamalı hasar, yeniden bağlanma | ağ katmanı |
| Fizik/Denge Ajanı | Patlama, çukur, çarpışma, maliyet/hasar/can | fizik ve denge tabloları |
| Performans Ajanı | 30 FPS, nesne havuzu, bellek, parçacık sınırı | ölçüm raporu |
| QA/Test Ajanı | Test yazma/çalıştırma, eski özellikleri koruma | test raporu |

Çalışma sırası: **CubeMind → Harita → Animasyon → Menü → Fizik/Denge →
Online/Unity → cilalama.** Her faz sonunda `npm test` çalışır; geçmeden
sonraki faza geçilmez. Bu oturumda yalnızca CubeMind, test ve belge fazı
tamamlandı; diğer katmanlar başlatılmadı.

### Katman 2 — CubeMind oyun içi ajanları

| Ajan | Girdi | Çıktı |
|---|---|---|
| Planlayıcı | oyuncu isteği | tür, ad, parça sayısı, gerekçe; bilinmeyende en yakın güvenli tür, asla varsayılan silah |
| Kod (davranış) Ajanı | plan | tür, maliyet, istatistik, efekt; veri tablosundan |
| Görsel Ajan | plan + tür | ad, 40–80 parçalı `parts`, `partMeta`, `rig` |
| Denetçi | tasarım | hata listesi: havada/gömülü parça, ölçek, denge, geçersiz JSON |
| Onarıcı | tasarım + hatalar | düzeltilmiş tasarım; en fazla 2 deneme, sonra yerel yedek |

Akış: **istek → etiketleri ayır → Planlayıcı → Kod ∥ Görsel → Denetçi →
Onarıcı (gerekirse) → önbellek → etiketleri uygula → oyuna ekle.**

Ortak kurallar:

- Davranışlar `server/cubemind/data.js` içindeki tek tabloda; yeni tür = bir
  kayıt (+ gerekirse görsel builder).
- Etiketler sıra bağımsız birleşir; `mini`/`giant`, `double`, elementler ve
  etkiler çakışmaz.
- Önbellek, ilerleme, iptal ve zaman aşımı vardır.
- Küp yetmezse kademeli inşa; maliyet 1500'e kadar; hayvan sayısı sınırsız.
- Türkçe/İngilizce, yazım hatası ve argo toleranslıdır.
- AI çıktısı çalıştırılmaz; yalnızca doğrulanmış JSON kullanılır.

Ayrıntılı sözleşmeler: [`server/cubemind/AGENTS.md`](server/cubemind/AGENTS.md).
Yeni tür ekleme: [`SKILLS.md`](SKILLS.md). İlerleme: [`PROGRESS.md`](PROGRESS.md).
Devir: [`HANDOFF.md`](HANDOFF.md).

---

## V2 savaş/güvenlik katmanı (v2.0)

Yeni iki modül oyun mantığının **saf veri + yan etkisiz fonksiyon** kısmını tutar;
`server/index.js` yalnızca çağırır. Unity'ye taşınacak kurallar buradadır.

| Modül | İçerik | Kural |
|---|---|---|
| `server/combat.js` | `ELEMENTS`, `RESIST_TABLE`, `resistMultiplier`, `calcDamage`, `armorOf`, `playerElement`, `elementOf`, `ATTACHMENTS`, `SOCKETS`, `applyAttachments`, `canAttach`, `resolveBlock`, `comboStep`, `COMBAT` | Rastgelelik dışarıdan `rng` ile verilir (test edilebilirlik). Hiçbir fonksiyon oyuncu/oda mutasyona uğratmaz; `applyAttachments` yeni spec döndürür. |
| `server/safety.js` | `maskChat`, `checkPrompt`, `SAFETY_MESSAGES`, `PLAYTIME_REMINDER_MIN` | `checkPrompt` yalnız yerel kural tablosudur; ağ çağrısı yapmaz. AI'a giden her serbest metin buradan geçer. |

### Değişmez kurallar

- **Hasar tek kapıdan:** tüm hasar `damage()` → `calcDamage()` yolundan geçer.
  Yeni bir silah/patlama eklerken hasarı elle düşürmeyin; `base`, `element`,
  `headshot` verin.
- **Element kaynağı:** silahın `spec.attachments`/etiketinden `elementOf()`,
  savunmada oyuncunun `defense` eşyasından `playerElement()` okunur. Yeni bir
  element eklemek için `ELEMENTS` + `RESIST_TABLE` satırı + istemci rengi.
- **Ek parça:** `ATTACHMENTS` kaydı `{name, socket, cost, apply}`; soketler
  `SOCKETS` içinde. Aynı sokete ikinci parça `socket_full` ile reddedilir;
  istemci `attachResult` mesajını bekler.
- **Blok/parry:** blok açıkken ilk `COMBAT.blockWindow` (200 ms) içindeki vuruş
  savuşturulur (hasar 0), sonrası `blockMultiplier` ile azalır; her blok
  stamina harcar, stamina bitince blok düşer.
- **Kombo:** `comboStep` üçüncü vuruşta `heavy` döner; pencere `COMBAT.comboWindow`.
- **Özellik anahtarları:** `room.features` içinde tutulur, yalnız host
  `setFeature` ile değiştirir; istemci `app.settings` + `syncRoomFeature` ile
  uygular. Yeni özellik eklerken hem `DEFAULT_SETTINGS` hem `room.features`
  varsayılanı eklenmeli, düşük kalite profilinde otomatik kapanmalı.
- **Güvenlik:** sohbet `maskChat`'ten, üretim metni `checkPrompt`'tan geçmeden
  işlenmez. `checkPrompt` reddederse `craftResult { ok:false, reason:'unsafe' }`
  döner; AI çağrılmaz. API anahtarı hiçbir dosyaya yazılmaz.

### Test sözleşmesi

- `test/combat.test.mjs` saf fonksiyonları doğrular (27 toplam testin 11'i).
- `test/smoke.mjs` gerçek WebSocket üzerinden oda açar; v2 testleri `attach`,
  `detach`, `block`, `petCommand`, `setFeature`, güvenlik ve PWA'yı kapsar.
- Yeni özellik eklerken: birim testi + smoke testi + `PROGRESS.md` satırı.

### V2.1 — NPC, görev, yönetmen (2026-11-27)

- NPC'ler `server/npcs.js` içinde saf veri + fonksiyon: `npcLayout(map)`,
  `npcReply(npc, text, player)`, `tradesFor`, `questsFor`. Sunucu `npcTalk`,
  `npcTrade`, `npcQuest` mesajlarını **8 m mesafe** ve NPC rolüyle doğrular.
- Konuşma metni `maskChat`'ten geçer ama niyet tespiti **ham metinden** yapılır;
  aksi halde küfür maskelenince "kaba" niyeti kaybolur. Kısa anahtarlar (`al`,
  `sat`, `is`) TOPICS'e eklenmez (`salak`, `bisiklet` yanlış eşleşir).
- Görev alanı istemcide `q.amount ?? q.target` okunur; sunucu `amount` yollar.
- `server/director.js` saf dalga fonksiyonları: `waveAt(ratio)`, `supplySpots`,
  `breatheReady`, `breathEffect`. `room.features.director === false` iken ne
  dalga verimi ne destek paketi uygulanır; state'te `director: null` gider.
- `place` karo merkezini `Math.round(x / GROUND.tile)` ile bulur. `placeCube`
  eski istemciler için takma ad. Kazılan katman başına 1 küp geri örülür.
- Zemin görseli 6×6 alt küp (`SUB=6`, düşük kalitede 3×3); sunucu `tile:5`
  sözleşmesi değişmez. Kazı katman katman değil **küp küp** ilerler:
  `room.groundPieces` karonun kalan alt küpünü tutar (`GROUND.subs = 36`),
  her kazış 1-10 küp verir, 36 küp bitince `room.ground` derinliği artar.
  Kazma temposu: istemci 120 ms, sunucu 100 ms (v1.9.70); küp uçuşu hızlı.
  İstemci `groundMined` mesajındaki `left/total` ile alt küpleri tek tek gizler.
  Voxel küp boyutu: yerden toplanan küpün (5/6 m) 1/4'ü (5/24 m); modeller her
  kenara 4 küp sığacak kadar detaylı (v1.9.71). Parçalar alt küplere bölünürken
  orijinal sınırlar korunur (v1.9.73). Çok küp üreten parçalar tek blok yerine
  daha büyük hücrelere bölünür, alt küpler tam boyutta (boşluksuz) çizilir (v1.9.74).
  Service worker JS/CSS'i önce ağdan alır; yeni SW devralınca sayfa yenilenir.
  Ses: prosedürel Web Audio motoru (sfx) genişletildi; hareket, kazma, savaş,
  dünya ve UI için çok sayıda ses (v1.9.72).
- İstemci: `npcSay`, `npcTradeResult`, `questUpdate/questDone/questClaimed`,
  `director`, `supplyDrop`, `breath` handler'ları `main.js` içinde. Yeni mesaj
  eklerken `net.on` tarafını da yaz.

### V2.2 — Canlı dünya (5–12, 2026-11-27)

- Simülasyonun tamamı `server/worldsim.js` içinde **saf** fonksiyonlardır:
  `createLiquids/stepLiquids`, `createFires/ignite/stepFires`, `createWildlife/feedWildlife/stepWildlife`,
  `placePortal/portalAt/portalTarget`, `createTreasures/openTreasure/detectorFor`,
  `openTreasure/detectorFor`. Sunucu yalnız çağırır; çizim yok.
- Oda alanları `liquids/fires/wildlife/portals/treasures`; `startRound` her turda
  yeniden kurar. Yeni turda eski sıvı/yangın taşınmaz.
- Yayın: `worldsim` 4 Hz. Sıvı/yangın listeleri yalnız `simDirty/fireDirty` iken
  gönderilir; hayvan/portal her pakette. İstemci `world.setSim(msg)` ile mesh kurar,
  eksikleri temizler.
- Sıvı kaynağı yalnız **kazılmış** hücreye akar (`depthAt >= GROUND.layers` ise akmaz).
  Su-lav teması iki hücreyi taşa çevirir.
- Ateş yalnız `isFuel(map,i,j)` hücresinde başlar; `fireDirty` her değişimde true.
  Ateş hasarı `damage(room,p,FIRE.dps*0.9,null,{element:'ateş'})` üzerinden gider.
- Portal 25 küp; ikinci portal birincisine bağlanır. Işınlanma `p.pos` + `spawn`
  mesajı ile yapılır; `p.portalCd` geri dönüşü engeller. Hedef portalın 2.2 m
  ilerisine bırakılır.
- Hazine tohumlu (`seedRng`) ve herkeste aynı; `openTreasure` yalnız bir kez ödül verir.
- İstemci ayarları: `liquids/fire/wildlife/portals/treasure/footprints/aimAssist`.
  Düşük kalitede `footprints` ve `aimAssist` otomatik kapanır.
- Nişan: `public/js/aim.js` saf `aimAssistDir` + `AIM_PROFILES`; `sendFire` yalnız
  görünür oyuncuları hedefler, ölü/`alive:false` hedefi atlar.

### V2.3 — harita ve karakter (2026-11-27)

- `server/maps.js` harita kurulurken `buildSpawns(map)` ile **8 deterministik pad**
  üretir (`map.spawns = [{x,z,yaw}]`). Pad'ler engelden en az 0.8 m uzak, aralarında
  en az 10 m. `spawnPoint(map, index, count)` index'i `count`/8 ile sarar.
- `respawnPoint(map, players, selfId)` canlı (`alive !== false`) oyunculara en uzak
  pad'i seçer. `server/index.js` ölüm sonrası bunu kullanır; `publicMap` `spawns`
  alanını istemciye gönderir.
- `world.buildMap` her pad için halka + dolgu + merkeze bakan koni çizer. Mini harita
  `app.mapInfo.obstacles` ve `.spawns` ile siper/platform/doğma gösterir; başlık
  harita adıdır.
- Karakter yönelimi `public/js/motion.js` içinde saf fonksiyonlardır:
  `facingYaw` (dururken son gidilen yön, koşarken hareket, nişanda hedef), `strafeLean`,
  FPV/TPP geçişi `world.toggleView()` ve HUD'daki `#viewBtn` / `V` tuşu; nişangah `#crosshair`.
  `turnLean`, `stepInterval`, `angleDelta`, `lerpAngle`. `world.updateLocal` bunları
  `character.update`'e `aimOffset/strafe/turnRate` olarak geçirir.
- `character.update` gövde yatışını `leanSide` yayıyla yumuşatır; kafa `aimOffset`
  ile hedefe bakar. `world.firePulse` ateş tepmesi + kamera kick'i verir; `sendFire`
  doğrudan `fireTimer` yazmaz, `world.firePulse()` çağırır.
- `sw.js` kabuk sürümü `v4-68`; `motion.js` önbelleğe eklendi. Yeni istemci modülü
  eklendiğinde kabuk listesini ve sürümü güncelle.
