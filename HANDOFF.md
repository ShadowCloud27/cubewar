# CUBEWAR — HANDOFF

## Durum (2026-11-27, v2.3)

- Yerel çalışma hazır; **yayın yok** (git remote / token yok).
- Doğrulanan: `npm test` **84/84**, `node test/smoke.mjs` **53/53**,
  `node test/v21.smoke.mjs` **15/15**, `node test/v22.smoke.mjs` **12/12**,
  tüm istemci JS + `server/index.js` + `server/maps.js` `node --check` temiz.
- V2.3: harita başına **8 güvenli doğma pad'i** (`map.spawns`), en uzak noktaya
  yeniden doğma (`respawnPoint`), görünür pad halkası/oku, mini haritada siper +
  platform + doğma, daha açık fog/ışık. Karakterde `public/js/motion.js` ile
  nişan yönüne dönüş, yan koşu/dönüş yatışı, kafa takibi, ateş tepmesi + kamera
  kick'i, dust yönü. PWA kabuğu `v2-3` ve `motion.js` önbellekte.
- Yeni testler: `test/maps.test.mjs` (7), `test/motion.test.mjs` (8).
- Cloud tarayıcıda NEON ARENA: 8 pad, mini haritada 39 engel, başlık doğru,
  konsol hatası yok. Gerçek telefonda FPS/ısı ölçülmedi.
- Ayrıntı ve kanıt: `PROGRESS.md` V2.3 bölümü.

## Sıradaki iş (13–16, 18–20, 22–25, 27–29)

1. **13** devre: `server/circuits.js` saf güç ağı + basınç plakası/kapı/taret;
   14 parkur + hayalet; 16 zanaat/tarif defteri (en küçük kapsam).
2. 7–12 eksiklerini kapat: gerçek yüzme, duman/ışık, tank izi, çiftlik,
   boyut kuralları, kazı mini oyunu, nişan hız eğrisini `setLook`'a bağla.
3. Gerçek telefonda FPS/ısı ölçümü ve haritaların tek tek görsel turu yapılmadı;
   özellikle `valorant2` ve `lav` için pad yerleşimi gözle kontrol edilmeli.

## Önceki durum (2026-11-27, v2.1)

- `npm test` 45/45, smoke 53/53, v21 smoke 15/15; maç + NPC paneli + görev
  kabulü cloud tarayıcıda doğrulandı.

## Önceki durum (2026-11-26, v1.5.0)

## Durum (2026-11-26, v1.5.0)

- **Son canlı sürüm: YOK.** Bu çalışma ortamında git remote, GitHub tokeni ve
  Render erişimi bulunmadığı için yayın yapılmadı. Depo yerel olarak hazır.
- **Yerel olarak çalışıyor ve test edildi:**
  - `npm test` → 16/16
  - `PORT=3000 node server/index.js` + `CW_WS_URL=ws://127.0.0.1:3000/ws node test/smoke.mjs` → 28/28
  - Cloud browser'da gerçek sayfa: oda oluşturma, maç başlatma, kazma, kısmi
    üretim (%30 → %45), HUD, konsolda hata yok.

## Bu sürümde ne değişti

Ayrıntı `CHANGELOG.md` (v1.5.0) ve `PROGRESS.md` son bölümünde. Özet:
kısmi/parçalı üretim + % göstergesi, CubeMind kategori patlaması, hayvan atan
silahlar, devasa yaratık ölçekleri, istemcinin sıfırdan yazılması (oyun artık
açılıyor), ses efektleri, doğma koruması, killstreak, sesli sohbet aktarımı.

## Bekleyen işler

1. **GitHub + Render yayını** (aşağıdaki adımlar).
2. WebRTC sesli sohbet arayüzü — sunucuda `voice-sdp`/`voice-ice` aktarımı hazır,
   istemcide mikrofon akışı ve arayüz yok.
3. Karakter kişiselleştirme: renk dışında stil/kostüm/aksesuar slotları.
4. Yoldaş AI'ı: yoldaşlar şu an sadece takip ediyor; hedef seçimi yok.
5. Mobil FPS ölçümü: gerçek telefonda FPS/ısı testi yapılmadı.

## Çözülmemiş / bilinen sorunlar

- GitHub/Render erişimi yok (yayın engeli).
- Sesli sohbet arayüzü yok.
- `*.wav` dosyaları sentetik; profesyonel ses tasarımı değil.
- Tarayıcı otomasyonunda tek istemci ile oda kuruldu; iki gerçek tarayıcı
  penceresiyle mobil dokunmatik testi yapılmadı (çok istemci akışı WebSocket
  duman testinde iki istemciyle doğrulandı).

## Devam komutları

```bash
npm ci                      # bağımlılıklar
npm test                    # birim testleri (16)
npm start                   # http://localhost:3000 (PORT ile değiştirilir)
# ikinci terminalde, sunucu ayaktayken:
CW_WS_URL=ws://127.0.0.1:3000/ws node test/smoke.mjs   # 28 kontrollük çok istemcili test
```

## Yayın: elle yapılacaklar

Ortamda `git remote -v` boş, `gh` yok, `GITHUB_TOKEN`/`RENDER_API_KEY` tanımlı
değil. Bu yüzden push/deploy yapılamadı. Sırasıyla:

1. GitHub'da boş bir depo aç (ör. `cubewar`).
2. Yerelde:
   ```bash
   git remote add origin https://github.com/<kullanici>/cubewar.git
   git push -u origin HEAD:main
   ```
   (Depo zaten varsa `git remote -v` ile adresi doğrula.)
3. Render → **New + → Web Service** → GitHub deposunu bağla.
   `render.yaml` depoda hazır: Node 24, `npm ci`, `npm start`, health check
   `/healthz`, ücretsiz plan, frankfurt.
4. **Auto-Deploy: On** bırak. Bundan sonra `main`'e gelen her push yeni sürümü
   yayınlar.
5. İlk deploy bitince canlı adreste doğrula: sayfa açılıyor mu, OYNA → oda kodu
   oluşuyor mu, KAZ küp veriyor mu, ÜRET kısmi inşa yüzdesi gösteriyor mu.
6. Sorun olursa Render → Events → önceki başarılı deploy → **Rollback**.

Not: Render ücretsiz planda servis 15 dakika trafik almazsa uykuya geçer; ilk
açılış 30–60 sn sürebilir. Bu bir hata değildir.

## v1.6.0 (2026-11-26) — yayına hazır

- Sürüm `1.6.0`; `CHANGELOG.md` ve `PROGRESS.md` güncel.
- Testler: `npm test` 16/16, `test/smoke.mjs` 40/40 (sunucu `PORT=3000` çalışırken).
- Yeni mesaj tipleri: sunucu→istemci `cubeDrop`; istemci→sunucu `selectMode`,
  `ping`, `say`, `emote`, `collect`. AGENTS.md kuralı gereği ikisi de
  `server/index.js` + `public/js/main.js` (`net.on`) tarafında ele alınıyor.
- Yayın: GitHub remote/token yok, `gh` yok → push ve Render deploy hâlâ elle.
  1) `git remote add origin <repo>` 2) `git push -u origin <dal> --tags`
  3) Render → New Web Service → repo → `render.yaml` otomatik.

## v1.7.0 (2026-11-26) — karakter, fizik, doku, yapı

- Sürüm `1.7.0`; `package.json`, HUD rozeti, `CHANGELOG.md`, `PROGRESS.md` güncel.
- Yeni dosyalar: `public/js/textures.js` (prosedürel tema dokuları),
  `public/js/structures.js` (kule/sandık/sütun/bariyer mesh'leri).
- Her haritada 2 kule + 6 basamak + 2 köprü + sandık/sütun/bariyer var;
  yapılar sunucudaki `obstacles` listesine `kind`/`y` ile girer, yani kazma
  hücreleri ve istemci çarpışması aynı veriyi kullanır. Haritaya yapı eklemek
  için `server/maps.js` içindeki `addStructures` yeterli; istemci tarafında ek
  kod gerekmez, `structures.js` bilinmeyen `kind`'ı kutu olarak çizer.
- Yeni istemci mesajı yok; AGENTS.md'deki çift taraf kuralı bu sürümde
  uygulanacak yeni bir mesaj tipi doğurmadı. (`selectMode`, `collect`, `ping`,
  `say`, `emote`, `cubeDrop` v1.6'dan geliyor.)
- Fizik/kamera/karakter değişiklikleri istemci tarafında; sunucu otoritesi
  değişmedi (hız/pozisyon doğrulaması aynı).
- Testler: `npm test` 16/16, `test/smoke.mjs` 40/40. Cloud browser'da tek maç
  yüklendi, konsol hatası yok; fizik sabit dt ile ölçüldü.
- **Doğrulanmayan:** dokuların ve animasyonların görsel kalitesi (ekran
  görüntüsü alınmadı), gerçek telefonda dokunmatik his/FPS, iki insan oyunculu
  maç hissi. Yayın hâlâ elle (remote/token yok).
- Sonraki adım önerisi: görsel geçiş (ekran görüntüsüyle doku/animasyon ayarı),
  ardından WebRTC sesli sohbet arayüzü ve karakter kişiselleştirme slotları.

---

# V2 DEVRİ (v2.0 · 2026-11-27)

## Durum

- **Yayın yok.** `git remote -v` boş; GitHub/Render tokeni yok. Değişiklikler
  çalışma ağacında, commit edilmedi.
- **Yerel çalışıyor ve doğrulandı:** `npm test` 27/27 · `test/smoke.mjs` 53/53 ·
  sunucu health 200 · cloud tarayıcıda menü + maç, HUD yeni butonlarla görünür,
  service worker kayıtlı, uygulama konsol hatası yok.

## Bu turda değişen dosyalar

| Dosya | Ne |
|---|---|
| `server/combat.js` (yeni) | Element tablosu, direnç matrisi, `calcDamage`, zırh/element okuma, 6 ek parça + 5 soket, `applyAttachments`, `canAttach`, `resolveBlock`, `comboStep`, `COMBAT` sabitleri. Saf fonksiyonlar; Unity'ye taşınabilir. |
| `server/safety.js` (yeni) | `maskChat` (Türkçe argo), `checkPrompt` (silah/nefret/kendine zarar/kişisel veri), `SAFETY_MESSAGES`, oyun süresi sabiti. |
| `server/index.js` | Yeni alanlar (stamina, blocking, blockAt, stunUntil, combo, element, petOrder, tension, attachments); hasar yolu yeniden yazıldı (blok/parry, direnç, zırh, kritik, kafa, yönetmen yumuşatması); blok/sendeleme; 3'lü kombo; mermide element + kafa tespiti; `attach`/`detach`/`petCommand`/`block`/`setFeature`; sürü komutları; `tension`; craft'ta güvenlik süzgeci; `say` maskesi; welcome/state/roomInfo yeni alanlar; state item'larında `attachments` + `silent`. |
| `server/maps.js` | `GROUND.yields = [20, 14, 9]` (kazış başına 9–20 küp). |
| `public/js/world.js` | Karo başına 3×3 alt küp (SUB/SUB_SIZE/slots), kazı görseli ve hedefleme uyumu. |
| `public/js/models.js` | **Sözdizimi hatası düzeltildi** (satır 297'deki sahipsiz `C.iron` satırı tüm istemciyi kırıyordu). |
| `public/js/main.js` | Ayar anahtarları, stamina/blok/pet/mod HUD, pet tekerleği, ek parça paneli, element/krit/blok hasar sayıları, yeni ağ olayları, G/P kısayolları, oyun süresi hatırlatıcı, SW kaydı. |
| `public/index.html`, `public/css/style.css` | Yeni butonlar, paneller, ayar anahtarları, PWA linkleri, stiller. |
| `public/manifest.json`, `public/sw.js`, `public/icon.svg`, `public/icon-maskable.svg` (yeni) | PWA. |
| `test/combat.test.mjs` (yeni) | 11 test: direnç, kritik/zırh, ek parçalar, blok/parry, kombo, sohbet/AI süzgeci. |
| `test/smoke.mjs` | 13 v2 testi: ek parça tak/sök/çakışma, blok hasarı, pet komutu, zararlı istek, sohbet maskesi, PWA dosyaları, özellik anahtarı yetkisi. |
| `package.json` | `npm test` artık iki test dosyasını çalıştırır. |

## Bilinen hatalar / eksikler

1. **30 özellikten 22'si yok** (liste `PROGRESS.md`'de). Bu turda yalnız
   öncelikli 3, 4, 1, 2 ve kısmen 21, 26, 30 yapıldı; 17 (NPC) başlatılmadı.
2. **Manifest 403 (yalnız önizleme tüneli):** `curl` ile sunucudan `200`, cloud
   önizleme proxy'sinde manifest isteği 403 dönüyor. Gerçek yayında yeniden
   kontrol edilmeli; oyun yüklenmesini etkilemiyor.
3. **`placeCube` uyumsuzluğu (v2 öncesinden):** istemci `placeCube` yolluyor,
   sunucu `place` işliyor ve hücreyi 5 m'lik karo yerine 2 m varsayımıyla
   hesaplıyor. Küp koyma v2 kapsamı dışında bırakıldı; düzeltilmedi.
4. **Sürü LOD'u yok:** 10+ hayvanda mesafe bazlı çizim kısıtlaması eklenmedi.
5. **Bildirim izni / sessiz saatler** ve **yaş kapısı / gizlilik politikası**
   yok.
6. Görsel kalite yalnız tek ekran görüntüsüyle bakıldı; gerçek telefonda
   dokunmatik his ve FPS ölçülmedi.

## Sıradaki adım

1. 17 (CubeMind NPC + tüccar/pazarlık) — öncelik listesinde kalan tek büyük iş.
2. 21'i tamamla: dalga zorluk tablosu + nefes alma paketi.
3. 26/30 eksiklerini kapat (bildirim akışı, yaş kapısı, gizlilik metni).
4. `placeCube` sözleşmesini düzelt (karo 5 m).
5. Yayın: remote + token eklendiğinde `render.yaml` ile deploy.
