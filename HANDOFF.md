# CUBEWAR — HANDOFF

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
