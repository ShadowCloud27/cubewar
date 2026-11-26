# CUBEWAR — PROGRESS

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
