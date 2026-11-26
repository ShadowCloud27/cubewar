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
