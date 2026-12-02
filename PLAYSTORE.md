# CubeWar — Play Store Kayıt Rehberi

## 1. Geliştirici Hesabı
- **Google Play Developer Console**: https://play.google.com/console
- **Ücret**: $25 (tek seferlik, kredi kartı ile)
- **Kimlik doğrulama**: Google'dan onay e-postası gelir (1-2 gün sürebilir)
- **Hesap türü**: Bireysel (kişisel) veya Kurumsal (şirket)

## 2. Uygulama Oluşturma
- Console → "Uygulama oluştur" → "Oyun" kategorisi
- **Uygulama adı**: CubeWar
- **Varsayılan dil**: Türkçe (tr-TR)
- **Ücretli/Ücretsiz**: Ücretsiz (reklam geliri ile)
- **Hedef kitle**: 13+ (ESRB: T for Teen)

## 3. Mağaza Kaydı (Store Listing)

### Kısa Açıklama (80 karakter max)
```
Topla, yaz, dönüştür! Küp topla, yaz, icat et, savaş. Mobil arena oyunu.
```

### Tam Açıklama (4000 karakter max)
```
CUBEWAR — Topla, Yaz, Dönüştür!

Yerdeki küpleri topla, yazma alanına ne istediğini yaz (Türkçe/İngilizce), 
CubeMind motoru küp maliyetini hesaplar, küpler düşer ve icat zamanla inşa edilir. 
Sonra onunla savaş!

🎮 ÖZELLİKLER
• 3 benzersiz arena (Neon, Kum, Buz)
• 8 oyuncuya kadar gerçek zamanlı çok oyunculu
• CubeMind AI: serbest metinden silah/araç/yaratık üret
• Element sistemi: ateş, su, toprak, hava, elektrik
• Ek parça sistemi: silahına modül tak
• Blok/parry, kombo sistemi
• NPC'ler, görevler, yönetmen (dalga) sistemi
• Sesli sohbet (WebRTC)
• PWA: çevrimdışı oynanabilir

⚔️ NASIL OYNANIR
1. Küpleri topla (yerdeki renkli küpler)
2. Yazma alanına ne istediğini yaz ("lazer kılıcı", "ateş topu", "tank")
3. CubeMind küp maliyetini hesaplar
4. Küpler düşer, icat inşa edilir
5. Rakiplerine karşı savaş!

🏆 OYUN MODLARI
• Klasik (5 dakika, 300 küp hedef)
• Takım (2v2, 3v3)
• Serbest (süresiz)

📱 TEKNİK
• Mobil öncelikli (dokunmatik kontroller)
• 30 FPS hedef, düşük kalite profili
• Güvenli sohbet (küfür filtresi)
• Oyun süresi hatırlatıcısı (30 dk)

🔒 GİZLİLİK
• Kişisel veri toplanmaz
• Sohbet mesajları sunucuda maskelenir
• Gizlilik politikası: [URL]

Reklamlar Google AdMob tarafından gösterilir. Reklam kimlikleri anonim olarak kullanılır.
```

### İngilizce Açıklama (isteğe bağlı, ikinci dil olarak)
```
CUBEWAR — Collect, Type, Transform!

Collect cubes from the ground, type what you want (Turkish/English), 
CubeMind engine calculates cube cost, cubes drop and invention builds over time. 
Then fight with it!

🎮 FEATURES
• 3 unique arenas (Neon, Dune, Ice)
• Up to 8 players real-time multiplayer
• CubeMind AI: generate weapons/vehicles/creatures from free text
• Element system: fire, water, earth, air, electric
• Attachment system: mod your weapons
• Block/parry, combo system
• NPCs, quests, director (wave) system
• Voice chat (WebRTC)
• PWA: playable offline

⚔️ HOW TO PLAY
1. Collect cubes (colored cubes on ground)
2. Type what you want ("laser sword", "fireball", "tank")
3. CubeMind calculates cube cost
4. Cubes drop, invention builds
5. Fight your opponents!

📱 TECHNICAL
• Mobile-first (touch controls)
• 30 FPS target, low quality profile
• Safe chat (profanity filter)
• Playtime reminder (30 min)

🔒 PRIVACY
• No personal data collected
• Chat messages masked on server
• Privacy policy: [URL]

Ads served by Google AdMob. Ad identifiers used anonymously.
```

## 4. Görsel Varlıklar (Assets)

### Uygulama İkonu
- **512×512 px** (PNG, şeffaf arka plan yok, 32-bit)
- Mevcut: `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png`
- Play Store için 512×512 versiyonu gerekli

### Feature Graphic (Öne Çıkan Grafik)
- **1024×500 px** (JPG veya PNG, şeffaf olamaz)
- Oyun logosu + "Topla, Yaz, Dönüştür!" sloganı

### Ekran Görüntüleri (Screenshots)
- **Telefon**: min 2, max 8 adet
- **Boyutlar**: 16:9 veya 9:16 oran, min 320px, max 3840px
- Önerilen: 1080×1920 (portrait) veya 1920×1080 (landscape)
- **Tablet**: isteğe bağlı (7" ve 10")

### Önerilen Ekran Görüntüleri
1. Ana menü (3D karakter + menü butonları)
2. Oyun içi arena (3D görünüm, HUD)
3. Küp toplama anı
4. Yazma paneli (Türkçe/İngilizce giriş)
5. İcat inşası (küpler düşerken)
6. Savaş anı (ateş, hasar efektleri)
7. Sonuç ekranı (skor tablosu)
8. Ayarlar ekranı

## 5. İçerik Derecelendirmesi (Content Rating)
Play Console → "İçerik derecelendirmesi" anketi:
- **Kategori**: Oyun → Aksiyon
- **Şiddet**: Kurgusal şiddet (blok karakterler, küp patlamaları)
- **Küfür**: Filtrelenmiş (sohbet maskelenir)
- **Kullanıcı etkileşimi**: Çok oyunculu, kullanıcı tarafından oluşturulan içerik
- **Reklamlar**: Evet (AdMob)
- **Beklenen derece**: PEGI 12 / ESRB T (Teen) / USK 12

## 6. Hedef Kitle (Target Audience)
- **Yaş grubu**: 13-17 ve 18+
- **Aile politikası**: Aileler için uygun DEĞİL (şiddet + sohbet)
- **Reklam politikası**: Aileler için tasarlanmış reklamlar GEREKMEZ

## 7. Gizlilik Politikası
- **URL**: https://[sunucu-adresi]/privacy.html
- Mevcut dosya: `public/privacy.html`
- Play Store için HTTPS URL zorunlu
- Gizlilik politikası içeriği:
  - Toplanan veri: anonim oyun verileri, reklam kimlikleri
  - Sohbet mesajları sunucuda maskelenir
  - Kişisel veri (ad, e-posta) toplanmaz
  - Üçüncü taraf: Google AdMob

## 8. Uygulama Erişimi (App Access)
- **Giriş gerekli mi?**: Hayır (misafir olarak oynanabilir)
- **Tüm özellikler erişilebilir**: Evet

## 9. Reklamlar (Ads)
- **Reklam içeriyor mu?**: Evet
- **Reklam ağı**: Google AdMob
- **Reklam türleri**: Geçiş (interstitial) + Ödüllü (rewarded)
- **AdMob App ID**: `ca-app-pub-XXXXXXXX~YYYYYYYY` (AdMob panelinden)
- **Not**: AdMob hesabında uygulama kayıtlı olmalı

## 10. Veri Güvenliği (Data Safety)
Play Console → "Veri güvenliği" formu:
- **Toplanan veri**: 
  - Cihaz/kimlik bilgileri: Reklam kimliği (anonim)
  - Uygulama etkinliği: Oyun istatistikleri (anonim)
- **Veri paylaşımı**: Evet (Google AdMob ile)
- **Veri silme**: Kullanıcı verisi silme talebi için e-posta
- **Şifreleme**: Evet (HTTPS/WebSocket Secure)

## 11. Teknik Gereksinimler
- **AAB formatı**: ✅ `release/CubeWar-1.9.4-release.aab` (10.6 MB)
- **İmza**: ✅ Release keystore ile imzalandı
- **Target SDK**: ✅ 36 (Android 15)
- **Min SDK**: 24 (Android 7.0)
- **Ekran yönü**: Portrait (dikey)
- **64-bit**: ✅ (arm64-v8a dahil)
- **App Bundle**: ✅ AAB formatında

## 12. Play Store'a Yükleme Adımları
1. Console → "Sürüm oluşturma" → "Üretim" (Production)
2. AAB dosyasını yükle: `release/CubeWar-1.9.4-release.aab`
3. Sürüm notları yaz (Türkçe + İngilizce)
4. "İncelemeye gönder" tıkla
5. Google incelemesi: 1-7 gün (genellikle 1-3 gün)
6. Onaylanınca mağazada görünür

## 13. Sürüm Notları (Release Notes)
### v1.9.4 (Türkçe)
```
İlk sürüm! CubeWar arena oyunu:
• 3 benzersiz arena
• Çok oyunculu (8 kişiye kadar)
• CubeMind AI ile icat üretimi
• Element ve ek parça sistemi
• Sesli sohbet
• Reklam desteği
```

### v1.9.4 (English)
```
First release! CubeWar arena game:
• 3 unique arenas
• Multiplayer (up to 8 players)
• CubeMind AI invention generation
• Element and attachment system
• Voice chat
• Ad support
```

## 14. Eksik / Yapılması Gereken
- [ ] Google Play Developer hesabı ($25)
- [ ] 512×512 uygulama ikonu (Play Store için)
- [ ] 1024×500 feature graphic
- [ ] En az 2 ekran görüntüsü (telefon)
- [ ] Gizlilik politikası URL'si (HTTPS, erişilebilir)
- [ ] AdMob App ID (AdMob panelinden)
- [ ] İçerik derecelendirmesi anketi doldurulacak
- [ ] Hedef kitle seçimi
- [ ] Veri güvenliği formu doldurulacak

## 15. Keystore Yedekleme (KRİTİK!)
- **Dosya**: `android/keystore/cubewar-release.jks`
- **Parola**: `android/keystore.properties` içinde
- **Yedekle**: USB, bulut, e-posta (güvenli yer)
- **Kaybedilirse**: Uygulama güncellenemez, yeni uygulama olarak yüklenmesi gerekir
- **Git'e EKLEME**: `.gitignore`'da zaten var
