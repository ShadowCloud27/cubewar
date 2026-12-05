# CUBEWAR — CHANGELOG

Tüm önemli değişiklikler burada. Biçim: [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/),
sürümleme: [SemVer](https://semver.org/lang/tr/).

## [1.9.74] — 2026-12-05

### Düzeltme
- **Büyük parçalar tek dev blok olarak çizilmiyor:** 1024 küp sınırını aşan gövde,
  kuyruk gibi parçalar düz bir blok olarak çizildiği için modeller küçük küp yığını
  + kocaman düz bloklar gibi bozuk görünüyordu. Hücre boyu kademeli büyütülerek her
  parça en fazla ~900 küpe bölünüyor; dış sınırlar hiç değişmiyor.
- **Küp araları kapatıldı:** alt küpler %0.5 küçültülmüyor, tam boyutta çiziliyor;
  materyal her küp için kopyalanmıyor. Model tek parça, sağlam görünüyor ve
  binlerce materyal yerine renk başına tek materyal kullanılıyor.
- **T-Rex pençeleri gövdeye bağlandı:** statik modelde önde havada duran pençeler
  ayağa temas edecek şekilde taşındı.
- **Service worker güncellemesi:** JS/CSS artık önce ağdan alınıyor (eskiden
  cache-first idi, tarayıcı eski `models.js`'i önbellekten çalıştırıp düzeltmeyi
  hiç yüklemiyordu). Yeni SW devralınca sayfa bir kez otomatik yenileniyor.

## [1.9.73] — 2026-12-03

### Düzeltme
- **Voxel modellerde parçalanma giderildi:** parça boyutları voxel ızgarasına
  yuvarlanırken pozisyonları sabit kaldığı için gövde, bacak, kafa ve kuyruk
  birbirinden ayrılıyordu. Alt küpler artık parçanın kendi sınırları içinde
  bölünüyor; modelin dış ölçüleri hiç değişmiyor.
- **T-Rex ve tüm yerde duran yoldaşlar:** yere oturtma, tahmini yükseklik yerine
  gerçek model sınır kutusuna göre yapılıyor; ayaklar y=0'ın altına girmiyor.

## [1.9.72] — 2026-12-03

### Değişiklik
- **Ses sistemi yenilendi:** Web Audio API ile prosedürel ses motoru genişletildi;
  zıplama, yere inme, adım, dash, çömelme, kazma, küp toplama, üretim
  (başlangıç/tamamlama/hata), atış, isabet, kritik, kafadan vuruş, öldürme,
  ölüm, yeniden doğma, patlama, portal, hazine, sıvı, ateş, destek paketi,
  yönetmen dalgası, nefes, NPC/görev, tur başlangıç/bitiş, zafer/mağlubiyet,
  bildirim ve daha fazlası için ses eklendi.

## [1.9.71] — 2026-12-03

### Değişiklik
- **Voxel küp boyutu inceltildi:** modeller artık yerden toplanan küpün (5/6 m)
  kenarına 4 küp sığacak kadar küçük voxel küplerden (5/24 m) inşa ediliyor.
  Car/bazuka gibi modeller daha detaylı ve oranlı; istemci voxel üst sınırı
  96→1024'e çıkarıldı.

## [1.9.70] — 2026-12-03

### Değişiklik
- **Küp toplama hızlandı:** kazma temposu istemcide 190→120 ms, sunucuda
  170→100 ms'ye indi; toplanan küplerin oyuncuya uçuşu da hızlandı (daha güçlü
  çekim, kısa gecikme, 2.0→1.4 s ömür). Tek tek toplama hissi korunuyor.

## [1.9.69] — 2026-12-03

### Değişiklik
- **Zemin tek tek küplerle kazılıyor:** karo görsel olarak 6×6 küp kalıyor ama
  her kazış tüm katmanı söküp götürmüyor; bir vuruş karonun bir alt küpünü alıyor
  ve o küp için 1-10 küp kazanılıyor. 36 küp bitince katman çöküyor, sıradaki
  katmana geçiliyor. Kazma vurgusu da tek küp boyutunda.

## [1.9.19] — 2026-12-02

### Değişiklik
- **Küp kazma ödülü** her kazmada 1-10 küp; kazılan küpler yavaşça ve tek tek
  bize uçar (animasyon). Kendi kazmamızda ödül küpleri bize uçar, uzak
  oyuncuların kazması moloz olarak dağılır.

## [1.9.18] — 2026-12-02

### Yenilik
- **Maç içi görev çipi**: HUD'un üstünde `🎯 2/3` çipi. Dokununca günlük görev
  paneli açılır; görev tamamlanınca çip zıplar ve “✔ Görev tamam: …” bildirimi
  çıkar. Üçü bitince ekranın ortasında “🔥 GÜNLÜK TAMAM · seri · kademe” kartı
  kısa süre görünür. Çip menüdeki kart ile aynı veriyi gösterir.

## [1.9.17] — 2026-12-02

### Değişiklik
- **Reklamlar şimdilik kapatıldı** (`ads.js` içinde `ADS_ENABLED = false`).
  Ödeme/vergi bilgisi olmadığı için AdMob yayına alınmıyor. Kapalıyken hiçbir
  reklam isteği atılmaz, menüdeki ve HUD'daki “reklam izle” düğmeleri görünmez;
  oyunun kalanı aynen çalışır. Yayına açmak için tek satır: `ADS_ENABLED = true`.

## [1.9.16] — 2026-12-02

### Düzeltmeler
- **“Sunucuya bağlanılamadı”**: uyuyan Render servisi 9 sn'lik zaman aşımına
  takılıyordu. Bağlantı artık 20 sn (sonraki denemeler 40 sn) bekliyor, toplam
  3 kez deneniyor, sayfa açılışında sunucu dürtülüyor ve soket arka planda önden
  kuruluyor. Başarısızsa “TEKRAR DENE” düğmesi çıkıyor.
- **Tek kol silah tutuyor**: silah varken sol kol da namluyu destekliyordu
  (iki kol birden kalkıyordu); sol kol artık doğal pozunda kalıyor.

## [1.9.15] — 2026-12-02

### Düzeltmeler
- **Üretim kartı kapatılabiliyor**: kısmi inşada kart her durum paketinde
  yeniden açılıyordu. “✕” artık sağ üstte, büyük ve kırmızı; kapatınca aynı
  inşa için bir daha açılmıyor.
- **Yazı kutusu temizleniyor**: başarılı üretimden sonra eski metin (ör. “trex”)
  silinmiyordu; artık temizleniyor, sıradaki icat hemen yazılabiliyor.
- **Doğma koruması**: botlar doğar doğmaz saldırıyordu. Tur başında 8 sn,
  yeniden doğmada 5 sn botlar oyuncuyu hedef almıyor (istemci “🛡️ doğma
  koruması” bildirimi gösteriyor).
- **Küpler küçüldü**: zemin küpü ≈1.67 m → ≈0.83 m (her karonun kenarına 2 küp
  sığıyor, SUB=6). Düşük kalite profilinde 3×3 kalır.

## [1.9.14] — 2026-12-02

### Eklenenler
- **Zanaat defteri (📖)**: üretim çubuğundaki kitap düğmesi hazır tarifleri
  açar — Silah, Patlayıcı, Savunma, Yoldaş, Araç, Destek sekmeleri. Her tarif
  adı, davranışı ve sunucunun hesapladığı **gerçek küp maliyetini** gösterir;
  dokununca yazı kutusuna gelir, ÜRET'e basmak yeter.
- 31 tarifin maliyeti `server/ai.js` çıktısından alındı; `test/recipes.test.mjs`
  bu sayıları sunucu koduyla karşılaştırır, denge değişince test uyarır.

## [1.9.13] — 2026-12-02

### Eklenenler
- **Sonsuz seri ve ödül kademeleri**: ana menüye seri kartı geldi (gün sayısı,
  rütbe, sonraki kademeye kalan gün, doluluk çubuğu, rozet). Her 7 günde yeni
  kademe: Kıvılcım → Alev → Kor → Meşale → Şimşek → Fırtına → Kasırga → Volkan →
  Güneş → Süpernova, sonrası “Efsane Lv.N” olarak **sınırsız** devam eder.
- **Kademe renkleri**: her kademe kendi rengini açar (ton 47° adımla döner,
  360 kademede tekrar etmez). Menüde son üç kademe rengi + seçili renk görünür.
- **Ödül paneli** (“🎁 Ödüller”): kazanılan ve sıradaki kademeleri, gün
  eşiklerini ve durumlarını listeler; seri bitmediği sürece liste ilerledikçe uzar.

### Değişenler
- 1/2/3. gün sabit renkleri kademelerden ayrıldı; ilk kademe 7. günde başlar.

## [1.9.12] — 2026-12-02

### Eklenenler
- **Günlük görevler + gün serisi**: menüdeki “📅 Günlük” düğmesi üç görevi
  gösterir (kaz / devir / kazan / üret havuzundan güne göre deterministik üçü).
  Hepsi bitince seri artar; 1, 3 ve 7 günlük seride üç yeni renk açılır.
  İlerleme `localStorage` (`cw.daily`), hesap gerekmez.
- **Kopmada maç kaybolmuyor**: sunucu kopan oyuncuyu 30 sn odada tutar, aynı
  jetonla dönen oyuncu aynı kimlik/küp/silah/canla devam eder; istemci 6
  denemeye kadar otomatik yeniden bağlanır.
- **AdMob üretim kimlikleri**: CubeWar Android uygulaması AdMob'a eklendi;
  geçiş ve ödüllü reklam birimleri `ads.js` ile manifestte tanımlı.
- **Android AAB iş akışı**: `.github/workflows/android-release.yml` elle
  çalıştırılıp imzalı Play paketi üretir (imza GitHub Secrets'ta).

### Düzeltmeler
- Silah tutuşu ve savurma animasyonu (v1.9.9'dan devam).

## [1.8.0] — 2026-11-30

### Eklenenler
- **Açık oda listesi ve hızlı eşleşme**: menüde “⚡ HIZLI OYNA” en kalabalık
  lobi odasına girer (yoksa oda açar), “🌐 ODALAR” ekranı açık odaları kod,
  mod, harita, doluluk ve durumla listeler; 4 sn'de bir tazelenir. Herkes kendi
  odasında oynar, isteyen koda tıklayıp arkadaşına katılır.
- **Maç ortası katılma**: maç sürerken koda/odaya giren oyuncu beklemeden
  doğar (`enterLiveRound`), harita + doğma noktası gönderilir, takım modunda
  takımı dengelenir.
- **Ödüllü reklam düğmesi** (`#adBtn`): yalnız native (APK) kabukta görünür,
  ödüllü video izlenince sunucudan +20 küp (`adReward`, 5 dk bekleme).

### Düzeltmeler
- Boşalmış ama turu süren oda listeleniyordu; katılan oyuncu kimsenin
  başlatamayacağı bir tura düşüyordu. Oda artık lobiye dönüyor (`backToLobby`).
- Oda doluluk sınırı sabit 8 yerine modun `maxPlayers` değeri (Survival 6,
  Battle Royale 10).
- Lobi “oyuncular” sayacı modun gerçek üst sınırını gösteriyor.
- Aynı bağlantıdan ikinci `join` sessizce yutulmuyor, hata mesajı dönüyor.

## [1.7.0] — 2026-11-26

### Eklenenler
- **Prosedürel doku motoru** (`public/js/textures.js`): zemin, duvar/blok,
  sandık ve parlama dokuları canvas ile üretilip tema başına önbelleğe alınır.
  Her tema kendi detayını taşır (neon panel derzleri + cıvata, kum dalgaları,
  buz çatlakları, lav çatlakları, orman toprağı/çim, şeker şeritleri). Harita
  değişiminde paylaşılan dokular imha edilmez.
- **Katmanlı arena yapıları** (`public/js/structures.js` + `server/maps.js`):
  her haritaya 2 kule (3 basamak + 2.1 m platform + köprü), sandık siperleri,
  sütunlar ve bariyerler eklendi. Yapılar `obstacles` listesine girer; sunucu
  kazma/küp yerleşimi ile istemci çarpışması aynı veriyi kullanır. Havada
  duran platform/köprülerin altından geçilir, üstüne çıkılır; altları kazılabilir.

### Geliştirilenler
- **Fizik:** ivme/sürtünme ayrımı, hava kontrolü, coyote time (0.12 s), zıplama
  tamponu (0.13 s), değişken zıplama yüksekliği (tuşu bırakınca kesilir),
  0.56 m'ye kadar basamak tırmanma, çömelme (3.0 m/s) ve koşarken kayma
  (10.6 m/s, 0.55 s), yakıtlı jetpack (2.4 s itki, yerde dolar), dash artık
  basılı tutmakla değil tetiklemeyle ve 0.95 s bekleme süresiyle çalışır.
- **Kamera:** çömelme/kayma yüksekliği, iniş sarsıntısı ve dip, yürüyüş
  salınımı, koşu/dash FOV artışı.
- **Karakter** (`public/js/character.js`): dirsek ve diz eklemli iskelet,
  omuz/kalça zırhları, sırt çantası + jetpack alevleri, kask/vizör/kulaklık.
  Yürüme döngüsünde diz kırılması, karşı kol salınımı, nişan pozisyonu (kamera
  eğimini takip eder), kazma savurma, ateş tepmesi, iniş squash'ı, ölümde
  devrilme, yüksekliğe göre küçülen gölge, vizör nabzı, gerçek zamanlı adım sesi.
- Dokunmatik HUD: çömel (⬇) ve atıl (⚡) butonları; Shift çift basış = dash,
  havada zıpla tuşunu tutmak = jetpack.

### Düzeltilenler
- Toplanan değerli küplerin parlama kutusu sahnede kalıyordu (hayalet küp).
  Parlama artık küpün çocuğu; küp gizlenince birlikte kayboluyor.
- Zemin karoları instanced renk + doku çakışması olmadan yeniden renklendirildi.

## [1.6.0] — 2026-11-26

### Eklenenler
- **Modlar artık gerçek kurallarla çalışıyor.** Lobi seçici (K/S/T/B) sunucuya
  bağlandı; host modu değiştirince oda herkese yayınlanıyor, host olmayan
  değiştiremiyor.
  - **Klasik:** yeniden doğma açık, 5 dk.
  - **Survival:** yeniden doğma yok; ölen tur boyunca izler, son kalan kazanır.
  - **Takım (A/B):** oyuncular sırayla A/B'ye dağıtılır, dost ateşi kapalı
    (aynı takıma hasar 0), takım skoru `teamScore` ile tutulur, 30 kill'de tur
    biter, skor tablosunda takım rozeti + A—B skoru.
  - **Battle Royale:** yeniden doğma yok + **daralan güvenli alan**. Alan
    dışında saniyede 9 hasar; HUD'da "ALAN DIŞINDA — HASAR!" uyarısı ve
    haritada kırmızı halka.
- **Ganimet düşürme:** Ölen oyuncunun çantasındaki küpler (en fazla 60) ölüm
  yerine saçılır (`cubeDrop`). Yerdeki küplerin üzerinden geçen oyuncu otomatik
  toplar — istemci `collect` mesajını gönderir, sunucu 4 birim içinde kabul eder.
  Düşen küpler yeniden doğmaz (sınırsız kaynak olmaz).
- **Sohbet ve hızlı emot:** HUD'da 💬 butonu + Enter/T kısayolu; mobilde açılır
  giriş alanı ve GG / 👋 / ✔ hızlı emot butonları (`say` / `emote`).
- **Ping göstergesi gerçek:** istemci 2 saniyede bir `ping` atar, sunucu t0'ı
  geri yollar; FPS çipinde gerçek RTT görünür.
- **HUD mod/takım etiketleri** (`modeChip`, `teamChip`) ve skor tablosunda
  takım kolonu.
- `endRound` artık `winner` (takım harfi veya oyuncu adı), `mode` ve
  `teamScore` yayınlıyor; tur sonu ekranı takım skorunu ve kazananı gösteriyor.

### Doğrulanan
- `npm test` → **16/16**.
- `CW_WS_URL=ws://127.0.0.1:3000/ws node test/smoke.mjs` → **40/40**
  (mod seçimi, host yetkisi, takım ataması A/B, takım skoru, respawn kuralları,
  BR alanı + alan dışı hasar + alan dışı ölüm, ganimet dökülmesi ve toplanması
  dahil).
- `node --check` → `server/index.js`, `public/js/main.js`, `public/js/world.js`.

### Notlar
- Tarayıcıda görsel doğrulama bu sürümde yapılmadı; HUD/sohbet/alan halkası
  DOM + WebGL katmanında kod incelemesiyle bırakıldı.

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
