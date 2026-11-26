# CUBEWAR — CHANGELOG

Tüm önemli değişiklikler burada. Biçim: [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/),
sürümleme: [SemVer](https://semver.org/lang/tr/).

## [1.5.0] — 2026-11-26

### Eklenenler
- **Kısmi üretim (parça parça inşa):** Küp yetmediğinde üretim reddedilmiyor;
  elindeki küple başlıyor. Örnek: 200 küplük T-Rex için 60 küpün varsa
  "İNŞA · T-Rex %30 yapıldı · 140 küp daha lazım" yazar, ilerleme çubuğu %30'da
  durur ve küp geldikçe inşa kendiliğinden tamamlanır. ÜRET'e tekrar basmak
  bekleyen inşaya küp ekler.
- **Kısmi inşa durumu ağ üzerinden yayınlanıyor:** `state.players[].building`
  alanı `{label, progress, paid, cost, need, percent, waiting}` içeriyor;
  istemci yüzdeyi ve "şu kadar küp daha lazım" metnini buradan çiziyor.
- **CubeMind kategori patlaması:** `rideable` (binilebilir), `wearable`
  (giyilebilir), `drivable` (sürülebilir), `placeable` (koyulabilir),
  `pressable` (basılabilir), `deployable`, `consumable`, `summon`, `structure`,
  `gadget`, `trap`, `mobility`, `hurl` — yüzlerce Türkçe anahtar kelimeyle.
- **Hayvan atan silahlar:** "aslan atan silah", "aslan atan minigun" artık
  `ranged` silah üretir ve mermi olarak gerçekten aslan (voxel model) fırlatır;
  `stats.ammoModel` + top-level `ammoModel` alanı ağ üzerinden taşınıyor.
  "Ateş eden aslan" ise yoldaş olarak kalır.
- **Devasa yaratık ölçekleri:** T-Rex, ejderha, tank, aslan, kurt artık oyuncudan
  küçük görünmüyor (yoldaş ölçekleri büyütüldü).
- **Ses efektleri:** `shoot.wav`, `hurt.wav`, `footstep.wav`, `reload.wav`
  sentezlenip `public/` altına eklendi; ses dosyası yüklenemezse oyun sessiz
  devam ediyor (konsol hatası yok).
- **Doğma koruması:** Ölümden sonra 1.5 sn dokunulmazlık (`state.players[].invuln`).
- **Killstreak:** 3/5/7/10 seri için `streak` olayı ve ekran bandı.
- **Sesli sohbet altyapısı:** Sunucuda `voice-sdp` / `voice-ice` aktarımı.

### Düzeltilenler
- **Oyun hiç açılmıyordu:** `public/js/main.js` ve `public/js/net.js` sözdizimi
  bozuktu (geçersiz sınıf gövdesi, tekrarlanan fonksiyonlar). İki dosya da
  temiz yeniden yazıldı; menü, lobi, HUD, kazma, üretim, ateş yeniden çalışıyor.
- **"trex yazdım hemen oluştu":** Artık yazmak üretmez; yalnızca ÜRET/YAP
  butonu (veya Enter) üretimi başlatır.
- **"minyatür rex çıktı":** `COST_FLOOR` + `HUGE_WORDS`/`HUGE_MODEL` ile büyük
  varlıklar 200–400 küp bandına çekildi ve görsel ölçek büyütüldü.
- **Eksik küpte sessiz kalma:** Artık "hiç küpün yok, önce kaz" veya kısmi inşa
  yüzdesi gösteriliyor.
- Ölüm olayı (`death`) yanlış zamanda yayınlanıyordu; sadece gerçek ölümde gidiyor.
- Mermilerin görsel temizliği: grup tabanlı mermi modelleri doğru dispose ediliyor.

### Bilinen sorunlar
- Tarayıcıda sesli sohbet (WebRTC) arayüzü henüz yok; sunucu aktarımı hazır.
- Karakter kişiselleştirme şimdilik 12 renk + isim ile sınırlı.
- GitHub/Render yayını bu çalışma ortamından yapılamadı (depo uzak adresi ve
  erişim anahtarı yok) — elle adımlar `HANDOFF.md` içinde.

## [1.4.0] — önceki sürüm
- CubeMind v2 hattı (`server/cubemind/`), 10 harita, zorunlu örnek testleri.
