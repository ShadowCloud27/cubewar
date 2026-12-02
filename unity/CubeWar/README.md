# CubeWar — Unity Kopyası

Bu klasör, CubeWar oyununun Unity 6.3 LTS kopyasıdır.
Oyun mantığı (hasar, element, direnç, yönetmen, güvenlik) C# olarak port edilmiştir.

## Gereksinimler
- **Unity 6.3 LTS** (veya 2022.3 LTS+)
- **Android Build Support** (APK için)
- **Windows Build Support** (EXE için)
- **.NET 8+** (C# derleme)

## Kurulum
1. Unity Hub → "Add" → bu klasörü seç (`unity/CubeWar/`)
2. Unity Editor'da aç
3. Project Settings → Player:
   - Company Name: CubeWar
   - Product Name: CubeWar
   - Package Name: com.cubewar.game
   - Version: 1.9.4
   - Bundle Version Code: 4

## Android APK Build
1. File → Build Settings → Android → Switch Platform
2. Player Settings:
   - Target API Level: 34+
   - Minimum API Level: 24
   - Scripting Backend: IL2CPP
   - Target Architectures: ARM64 + ARMv7
   - Orientation: Portrait
3. Build → `CubeWar-1.9.4.apk`

## Windows Build
1. File → Build Settings → PC, Mac & Linux Standalone → Windows → Switch Platform
2. Player Settings:
   - Scripting Backend: Mono (veya IL2CPP)
   - Architecture: x86_64
3. Build → `CubeWar-1.9.4.exe` (veya zip)

## Scripts (Assets/Scripts/)
| Dosya | Kaynak | İçerik |
|---|---|---|
| Combat.cs | server/combat.js | Element, direnç, hasar, zırh, oyuncu elementi |
| Director.cs | server/director.js | Dalga, destek paketi, nefes |
| Safety.cs | server/safety.js | Sohbet maskesi, prompt kontrolü |

## Port Edilmesi Gereken Ek Modüller
Aşağıdaki JavaScript modülleri Unity'ye henüz port edilmemiş:
- `server/worldsim.js` → WorldSim.cs (sıvı, ateş, portal, hazine)
- `server/maps.js` → Maps.cs (arena tanımları)
- `server/ai.js` → CubeMind.cs (AI üretim hattı)
- `public/js/character.js` → CharacterController.cs (blok karakter animasyonu)
- `public/js/world.js` → WorldRenderer.cs (Three.js → Unity render)
- `public/js/motion.js` → Motion.cs (hareket, kamera)

## Not
Bu ortamda Unity Editor bulunmadığından APK/Windows build yapılamamıştır.
Build işlemi Unity Editor kurulu bir makinede yapılmalıdır.
Oyun mantığı (hasar, element, direnç, yönetmen, güvenlik) saf fonksiyonlar olarak
port edilmiş ve test edilebilir durumdadır.
