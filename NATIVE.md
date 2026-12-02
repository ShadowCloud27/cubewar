# CubeWar — Android APK ve Windows sürümü

Oyun web (Three.js + Node/WebSocket) olarak kalır; native kabuklar aynı istemciyi
paketler. Böylece tek kod tabanı, tek oyun mantığı korunur.

## Kısa cevap: reklam ve Play Store olur mu?

**Evet, ikisi de.**

- **Reklam:** Capacitor kabuğunda `@capacitor-community/admob` eklentisi gerçek
  Google Mobile Ads SDK'sını çalıştırır. Banner, geçiş (interstitial), ödüllü
  (rewarded) reklamlar Unity'deki AdMob ile aynı şekilde gösterilir ve aynı
  AdMob hesabından gelir kazanır.
- **Play Store:** WebView tabanlı uygulamalar yasak değil. Kurallar şunlar:
  uygulamanın sahibi olduğun içerik olmalı (öyle), "yalnızca siteyi gösteren boş
  kabuk" sayılmaması için gerçek işlev sunmalı (oyun sunuyor: 3B arena, üretim,
  çok oyunculu), reklam içerdiğini Play Console'da beyan etmelisin, yeni
  uygulamalar Android 16 (API 36) hedeflemeli.

Unity'ye sıfırdan taşımaya gerek yok: aynı sonuç (APK + reklam + mağaza) bu
yolla çok daha az işle alınır ve web sürümü bozulmadan kalır.

## Dosya düzeni

| Yol | Görev |
|---|---|
| `capacitor.config.json` | Android kabuk ayarları (`appId: com.cubewar.game`) |
| `android/` | Üretilen native Android projesi (Gradle, manifest, ikon) |
| `scripts/build-native.mjs` | `public/` → `dist-native/` paketi + three.js + sunucu adresi |
| `public/js/ads.js` | AdMob katmanı (web'de tamamen sessiz) |
| `public/js/net.js` | `window.CUBEWAR_SERVER` / `cw.server` sunucu adresi desteği |
| `electron/main.cjs` | Windows kabuğu (yerel HTTP + pencere) |
| `native-server.txt` | APK/EXE'nin bağlanacağı çevrimiçi sunucu adresi |

## Sunucu adresi (zorunlu)

Oyun çok oyunculu ve yetki sunucuda; APK'nın bağlanacağı **herkese açık** bir
sunucu olmalı. `native-server.txt` içine yaz:

```
https://cubewar-vjez.onrender.com
```

`server.js` yerelde çalışırken telefon aynı ağdaysa bilgisayarın LAN adresini
yaz (ör. `http://192.168.1.20:3000`). Adres yazılmazsa APK açılır ama bağlantı
kurulamaz.

## Android komutları

```bash
npm ci                       # bağımlılıklar
npm run prepare:native       # dist-native paketi
npx cap sync android         # web paketini + eklentileri Android'e kopyala
npm run android:apk          # hata ayıklama APK: android/app/build/outputs/apk/debug/
npm run android:release      # Play için AAB: android/app/build/outputs/bundle/release/
npm run android:open         # Android Studio ile aç
```

Gereken araçlar: **JDK 21** ve **Android SDK (platform 36 + build-tools 36)**.
Android Studio kuruluysa hepsi gelir; `android/local.properties` içine
`sdk.dir=/yol/Android/Sdk` yazılır.

## Reklamı açma

1. [AdMob](https://admob.google.com) panelinde uygulamayı ekle → **App ID**
   (`ca-app-pub-XXXX~YYYY`).
2. Geçiş reklamı birimi oluştur → **Ad unit ID** (`ca-app-pub-XXXX/ZZZZ`).
3. `android/app/src/main/AndroidManifest.xml` içindeki
   `com.google.android.gms.ads.APPLICATION_ID` değerini kendi App ID'nle değiştir.
4. `public/js/ads.js` içindeki `PROD.interstitial` alanına kendi Ad unit ID'ni yaz.
5. `npm run android:sync` + yeniden derle.

Şu an kodda Google'ın **test** kimlikleri var: reklamlar hemen görünür, gelir
getirmez, hesap banı riski yok. Play'e yüklemeden önce 3–4. adımları yap.

Yerleşim: tur biterken en fazla 3 dakikada bir geçiş reklamı, ilk 90 saniyede
reklam yok (`public/js/ads.js`). Oyun içi zorunlu reklam yok.

## Play Store yayını

1. Google Play Developer hesabı (tek seferlik 25 USD).
2. İmzalama anahtarı üret (bir kez, kaybetme):
   ```bash
   keytool -genkeypair -v -keystore cubewar-release.jks -alias cubewar \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
   `android/keystore.properties` dosyasına yolu/şifreleri yaz ve
   `android/app/build.gradle` içinde `signingConfigs` olarak bağla.
3. `npm run android:release` → `.aab` dosyasını Play Console'a yükle.
4. Mağaza girişinde **"Uygulama reklam içeriyor"** işaretini koy (zorunlu).
5. Veri güvenliği formu: oyuncu adı, sohbet metni, cihaz kimliği; reklam için
   Google Mobile Ads SDK veri toplar (Play Console'da AdMob beyanı).
6. Gizlilik politikası URL'si: sitede `/privacy.html` var, yayındaki adresi ver.
7. `app-ads.txt`: alan adının köküne AdMob'un verdiği satırı koy
   (`https://alanadin.com/app-ads.txt`).
8. Ekran görüntüleri (yatay), ikon 512×512, özellik grafiği 1024×500.

## Windows (PC sürümü)

```bash
npm run prepare:native
npm run win:zip    # release/CubeWar-<sürüm>-win.zip (Linux'ta da üretilir)
npm run win        # Windows'ta: NSIS kurulum + taşınabilir exe
```

Hazır çıktı: `release/CubeWar-1.8.0-win.zip` → aç, `CubeWar.exe` çalıştır.
Zip'in içinde `resources/dist-native` (istemci) ve `resources/app.asar` var.

Kurulum paketi (NSIS) yalnız Windows'ta üretilir; zip/Dizin hedefi Linux'ta da
çıkar. İmza sertifikası olmadığı için exe imzasız ve varsayılan Electron
ikonuyla gelir.

**Sunucu adresi:** exe'nin yanına `native-server.txt` koy (ör.
`https://cubewar.onrender.com`). Yazmazsan uygulama açılır ama maç başlatamaz.
Kendi bilgisayarında tek başına oynamak için: `npm start` ve dosyaya
`http://localhost:3000` yaz.

## Sunucu adresi (1.9.4)

Native paket, oyun sunucusunun adresini `native-server.txt` / `CUBEWAR_SERVER`
ikiyle `dist-native/index.html` içine gömer. Adres kalıcı değildir (geçici tünel
ölür), bu yüzden **Ayarlar → Sunucu adresi** alanı eklendi: yalnız uygulama
sürümünde görünür, değeri `localStorage['cw.server']` içine yazar ve oyunu
yeniden yükler. Boş bırakılırsa gömülü adres kullanılır.

## Doğrulanan / doğrulanmayan

- **APK derlendi:** `release/CubeWar-1.7.0-debug.apk` (15 MB, JDK 21 + Android
  SDK 36, `BUILD SUCCESSFUL`, `android-build.log`).
- APK içeriği denetlendi: `assets/public/js/ads.js` yeni reklam katmanını
  içeriyor; manifestte AdMob App ID ve `sensorLandscape` var; `cap sync`
  `@capacitor-community/admob@8.5.1` eklentisini buldu.
- `npm test` → 84/84 geçti; web sunucusu `/`, `/js/ads.js`, `/js/net.js` için 200.
- **Doğrulanmayan:** reklamın gerçek telefonda görünmesi (cihaz/emülatör yok,
  AdMob hesabı yok), Play Store incelemesi (Google'ın kararı), Windows kurulum
  paketi (Windows makine gerekir).
