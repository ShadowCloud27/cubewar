import * as THREE from 'three';

// CubeMind görsel kütüphanesi: her model [genişlik, yükseklik, derinlik, x, y, z, renk]
// parçalarından oluşur. Elde tutulan silahlarda namlu +z yönüne bakar; yoldaş
// modelleri ayakları y=0'da duracak şekilde çizilir, sonra ortalanır.

const C = {
  skin: 0xe8b48a, skinDark: 0xc98d63, black: 0x14161c, white: 0xf4f6fb,
  green: 0x4f8f3a, greenDark: 0x2f5f26, greenLight: 0x78c05a,
  red: 0xd62828, redDark: 0x8f1717, blue: 0x2b59c3, blueLight: 0x4f8cff,
  gold: 0xffc94d, goldDark: 0xb8862b, orange: 0xff8c2b, brown: 0x6b4b2a,
  steel: 0x9aa7b8, steelDark: 0x4a5263, grey: 0x6d7788, dark: 0x22262f,
  teal: 0x35d0ff, magenta: 0xff4d8d, purple: 0x9b59b6, sand: 0xd9a441,
  bone: 0xe8dcc0, olive: 0x4b5d3a
};

const M = {
  // ------------------------------------------------------------- yoldaşlar
  trex: [
    [1.05, 1.0, 1.95, 0, 0.95, 0, C.green],
    [0.92, 0.55, 1.05, 0, 0.58, 0.42, C.greenLight],
    [0.58, 0.72, 0.62, 0, 1.4, 0.72, C.green],
    [0.65, 0.62, 0.95, 0, 1.72, 1.2, C.green],
    [0.52, 0.38, 0.58, 0, 1.56, 1.78, C.greenDark],
    [0.56, 0.16, 0.66, 0, 1.33, 1.74, C.greenDark],
    [0.06, 0.16, 0.05, -0.18, 1.37, 2.02, C.white],
    [0.06, 0.16, 0.05, 0.18, 1.37, 2.02, C.white],
    [0.1, 0.1, 0.07, -0.27, 1.84, 1.51, C.gold],
    [0.1, 0.1, 0.07, 0.27, 1.84, 1.51, C.gold],
    [0.2, 0.08, 0.12, -0.25, 1.94, 1.47, C.greenDark],
    [0.2, 0.08, 0.12, 0.25, 1.94, 1.47, C.greenDark],
    [0.16, 0.42, 0.16, -0.56, 0.85, 0.45, C.greenDark],
    [0.16, 0.42, 0.16, 0.56, 0.85, 0.45, C.greenDark],
    [0.18, 0.12, 0.24, -0.56, 0.6, 0.5, C.green],
    [0.18, 0.12, 0.24, 0.56, 0.6, 0.5, C.green],
    [0.38, 0.75, 0.55, -0.46, 0.5, -0.1, C.green],
    [0.38, 0.75, 0.55, 0.46, 0.5, -0.1, C.green],
    [0.28, 0.55, 0.4, -0.46, 0.02, 0.02, C.greenDark],
    [0.28, 0.55, 0.4, 0.46, 0.02, 0.02, C.greenDark],
    [0.36, 0.2, 0.65, -0.46, -0.3, 0.2, C.green],
    [0.36, 0.2, 0.65, 0.46, -0.3, 0.2, C.green],
    [0.55, 0.48, 0.55, 0, 0.92, -1.15, C.green],
    [0.42, 0.34, 0.6, 0, 0.84, -1.62, C.green],
    [0.26, 0.2, 0.6, 0, 0.78, -2.02, C.greenLight],
    [0.1, 0.22, 0.12, 0, 1.32, 0.85, C.greenDark],
    [0.09, 0.18, 0.1, 0, 1.28, 0.25, C.greenDark],
    [0.09, 0.16, 0.1, 0, 1.24, -0.4, C.greenDark],
    [0.08, 0.5, 0.55, 0, 1.02, 0.25, C.goldDark],
    // Sırt dikenleri, pençeler ve diş detayları (daha okunaklı silüet)
    [0.12, 0.28, 0.16, 0, 1.55, -0.2, C.greenLight],
    [0.11, 0.24, 0.14, 0, 1.5, -0.55, C.greenLight],
    [0.1, 0.2, 0.12, 0, 1.44, -0.9, C.greenLight],
    [0.09, 0.16, 0.1, 0, 1.33, -1.2, C.greenLight],
    [0.08, 0.12, 0.12, -0.44, -0.36, 0.42, C.bone],
    [0.08, 0.12, 0.12, 0.44, -0.36, 0.42, C.bone],
    [0.07, 0.14, 0.07, -0.16, 1.2, 2.03, C.bone],
    [0.07, 0.14, 0.07, 0.16, 1.2, 2.03, C.bone]
  ],
  luffy: [
    [0.28, 0.62, 0.3, -0.2, 0.35, 0, C.skin],
    [0.28, 0.62, 0.3, 0.2, 0.35, 0, C.skin],
    [0.34, 0.14, 0.46, -0.2, 0.06, 0.06, C.brown],
    [0.34, 0.14, 0.46, 0.2, 0.06, 0.06, C.brown],
    [0.34, 0.4, 0.34, -0.21, 0.82, 0, C.blue],
    [0.34, 0.4, 0.34, 0.21, 0.82, 0, C.blue],
    [0.66, 0.68, 0.38, 0, 1.3, 0, C.red],
    [0.22, 0.58, 0.06, 0, 1.32, 0.21, C.skin],
    [0.2, 0.56, 0.22, -0.44, 1.32, 0, C.skin],
    [0.2, 0.56, 0.22, 0.44, 1.32, 0, C.skin],
    [0.22, 0.16, 0.24, -0.44, 0.99, 0.02, C.skinDark],
    [0.22, 0.16, 0.24, 0.44, 0.99, 0.02, C.skinDark],
    [0.52, 0.52, 0.5, 0, 1.9, 0, C.skin],
    [0.14, 0.14, 0.05, -0.14, 1.98, 0.255, C.black],
    [0.14, 0.14, 0.05, 0.14, 1.98, 0.255, C.black],
    [0.2, 0.06, 0.05, 0, 1.82, 0.26, C.skinDark],
    [0.56, 0.18, 0.54, 0, 2.2, -0.01, C.black],
    [0.96, 0.08, 0.96, 0, 2.13, 0, C.gold],
    [0.6, 0.3, 0.6, 0, 2.3, 0, C.gold],
    [0.62, 0.1, 0.62, 0, 2.16, 0, C.red],
    [0.08, 0.2, 0.04, -0.18, 1.84, 0.26, C.redDark],
    [0.24, 0.1, 0.1, 0, 1.72, 0.25, C.skinDark]
  ],
  zoro: [
    [0.29, 0.64, 0.3, -0.21, 0.36, 0, C.black],
    [0.29, 0.64, 0.3, 0.21, 0.36, 0, C.black],
    [0.36, 0.14, 0.48, -0.21, 0.06, 0.06, C.dark],
    [0.36, 0.14, 0.48, 0.21, 0.06, 0.06, C.dark],
    [0.7, 0.72, 0.4, 0, 1.32, 0, C.greenDark],
    [0.62, 0.32, 0.38, 0, 0.88, 0, C.black],
    [0.22, 0.58, 0.24, -0.46, 1.33, 0, C.skin],
    [0.22, 0.58, 0.24, 0.46, 1.33, 0, C.skin],
    [0.24, 0.16, 0.26, -0.46, 1.0, 0.02, C.skinDark],
    [0.24, 0.16, 0.26, 0.46, 1.0, 0.02, C.skinDark],
    [0.52, 0.52, 0.48, 0, 1.9, 0, C.skin],
    [0.56, 0.28, 0.5, 0, 2.22, -0.01, C.green],
    [0.14, 0.14, 0.05, -0.14, 1.96, 0.25, C.black],
    [0.14, 0.14, 0.05, 0.14, 1.96, 0.25, C.black],
    [0.1, 0.05, 0.05, 0, 1.78, 0.26, C.skinDark],
    [0.34, 0.06, 0.06, 0, 2.0, 0.25, C.greenDark],
    [0.07, 0.9, 0.07, -0.28, 1.08, 0.3, C.white],
    [0.07, 0.9, 0.07, 0.28, 1.08, 0.3, C.white],
    [0.07, 0.9, 0.07, 0, 1.08, 0.34, C.white],
    [0.16, 0.06, 0.06, -0.28, 0.64, 0.3, C.gold],
    [0.16, 0.06, 0.06, 0.28, 0.64, 0.3, C.gold],
    [0.16, 0.06, 0.06, 0, 0.64, 0.34, C.gold],
    [0.04, 0.14, 0.04, -0.28, 1.82, 0.24, C.gold],
    [0.04, 0.14, 0.04, -0.28, 1.76, 0.24, C.gold]
  ],
  naruto: [
    [0.28, 0.64, 0.3, -0.2, 0.36, 0, C.orange],
    [0.28, 0.64, 0.3, 0.2, 0.36, 0, C.orange],
    [0.34, 0.14, 0.46, -0.2, 0.06, 0.06, C.blue],
    [0.34, 0.14, 0.46, 0.2, 0.06, 0.06, C.blue],
    [0.66, 0.72, 0.38, 0, 1.32, 0, C.orange],
    [0.7, 0.22, 0.4, 0, 1.6, 0, C.orange],
    [0.4, 0.12, 0.06, 0, 1.36, 0.21, C.blue],
    [0.22, 0.58, 0.23, -0.46, 1.3, 0, C.orange],
    [0.22, 0.58, 0.23, 0.46, 1.3, 0, C.orange],
    [0.23, 0.14, 0.25, -0.46, 0.98, 0.02, C.skin],
    [0.23, 0.14, 0.25, 0.46, 0.98, 0.02, C.skin],
    [0.52, 0.52, 0.5, 0, 1.9, 0, C.skin],
    [0.58, 0.2, 0.54, 0, 2.22, -0.02, C.gold],
    [0.14, 0.14, 0.05, -0.14, 1.95, 0.26, C.blueLight],
    [0.14, 0.14, 0.05, 0.14, 1.95, 0.26, C.blueLight],
    [0.42, 0.1, 0.06, 0, 2.05, 0.26, C.steelDark],
    [0.1, 0.14, 0.05, -0.2, 1.76, 0.26, C.skinDark],
    [0.1, 0.14, 0.05, 0.2, 1.76, 0.26, C.skinDark],
    [0.08, 0.2, 0.06, -0.27, 1.72, 0.24, C.skinDark],
    [0.08, 0.2, 0.06, 0.27, 1.72, 0.24, C.skinDark]
  ],
  goku: [
    [0.29, 0.62, 0.3, -0.21, 0.35, 0, C.orange],
    [0.29, 0.62, 0.3, 0.21, 0.35, 0, C.orange],
    [0.37, 0.14, 0.5, -0.21, 0.06, 0.07, C.blue],
    [0.37, 0.14, 0.5, 0.21, 0.06, 0.07, C.blue],
    [0.68, 0.72, 0.4, 0, 1.33, 0, C.orange],
    [0.26, 0.42, 0.06, 0, 1.4, 0.21, C.blue],
    [0.7, 0.14, 0.42, 0, 0.96, 0, C.blue],
    [0.22, 0.56, 0.23, -0.47, 1.32, 0, C.orange],
    [0.22, 0.56, 0.23, 0.47, 1.32, 0, C.orange],
    [0.23, 0.14, 0.25, -0.47, 1.0, 0.02, C.blue],
    [0.23, 0.14, 0.25, 0.47, 1.0, 0.02, C.blue],
    [0.52, 0.52, 0.5, 0, 1.92, 0, C.skin],
    [0.58, 0.3, 0.54, 0, 2.26, -0.03, C.black],
    [0.2, 0.26, 0.12, -0.32, 2.1, -0.04, C.black],
    [0.14, 0.14, 0.05, -0.14, 1.96, 0.26, C.black],
    [0.14, 0.14, 0.05, 0.14, 1.96, 0.26, C.black],
    [0.1, 0.05, 0.05, 0, 1.78, 0.26, C.skinDark]
  ],
  dragon: [
    [0.9, 0.95, 1.9, 0, 1.3, 0, C.green],
    [0.6, 0.7, 0.7, 0, 1.75, 0.95, C.green],
    [0.7, 0.6, 1.0, 0, 1.95, 1.45, C.green],
    [0.55, 0.36, 0.6, 0, 1.84, 2.05, C.greenDark],
    [0.12, 0.12, 0.08, -0.26, 2.1, 1.8, C.gold],
    [0.12, 0.12, 0.08, 0.26, 2.1, 1.8, C.gold],
    [0.14, 0.35, 0.14, -0.28, 2.35, 1.35, C.bone || 0xe8dcc0],
    [0.14, 0.35, 0.14, 0.28, 2.35, 1.35, 0xe8dcc0],
    [1.25, 0.1, 0.9, -0.95, 1.75, -0.15, C.greenDark],
    [1.25, 0.1, 0.9, 0.95, 1.75, -0.15, C.greenDark],
    [1.5, 0.08, 0.7, -1.35, 1.9, -0.4, C.greenLight],
    [1.5, 0.08, 0.7, 1.35, 1.9, -0.4, C.greenLight],
    [0.55, 0.5, 0.6, 0, 1.15, -1.3, C.green],
    [0.4, 0.35, 0.6, 0, 1.05, -1.85, C.green],
    [0.24, 0.2, 0.55, 0, 0.98, -2.3, C.greenLight],
    [0.3, 0.6, 0.35, -0.5, 0.35, -0.35, C.greenDark],
    [0.3, 0.6, 0.35, 0.5, 0.35, -0.35, C.greenDark],
    [0.35, 0.16, 0.55, -0.5, 0.05, -0.1, C.green],
    [0.35, 0.16, 0.55, 0.5, 0.05, -0.1, C.green],
    [0.12, 0.3, 0.12, 0, 2.2, 0.4, C.gold]
  ],
  lion: [
    [0.95, 0.85, 1.7, 0, 0.95, 0, C.sand],
    [0.8, 0.75, 0.8, 0, 1.35, 0.75, C.sand],
    [1.15, 1.1, 0.45, 0, 1.35, 0.38, C.brown],
    [1.0, 0.95, 0.35, 0, 1.35, 0.15, 0x8a5a1c],
    [0.62, 0.5, 0.5, 0, 1.2, 1.12, C.sand],
    [0.4, 0.25, 0.25, 0, 1.08, 1.42, C.goldDark],
    [0.12, 0.12, 0.06, -0.18, 1.38, 1.2, C.black],
    [0.12, 0.12, 0.06, 0.18, 1.38, 1.2, C.black],
    [0.26, 0.3, 0.14, -0.3, 1.55, 0.9, C.sand],
    [0.26, 0.3, 0.14, 0.3, 1.55, 0.9, C.sand],
    [0.28, 0.65, 0.3, -0.36, 0.38, -0.45, C.sand],
    [0.28, 0.65, 0.3, 0.36, 0.38, -0.45, C.sand],
    [0.28, 0.65, 0.3, -0.36, 0.38, 0.55, C.sand],
    [0.28, 0.65, 0.3, 0.36, 0.38, 0.55, C.sand],
    [0.34, 0.16, 0.4, -0.36, 0.06, -0.4, C.goldDark],
    [0.34, 0.16, 0.4, 0.36, 0.06, -0.4, C.goldDark],
    [0.34, 0.16, 0.4, -0.36, 0.06, 0.6, C.goldDark],
    [0.34, 0.16, 0.4, 0.36, 0.06, 0.6, C.goldDark],
    [0.14, 0.14, 0.9, 0, 1.05, -1.2, C.brown],
    [0.22, 0.22, 0.28, 0, 1.0, -1.65, C.goldDark]
  ],
  wolf: [
    [0.8, 0.72, 1.55, 0, 0.85, 0, C.grey],
    [0.62, 0.6, 0.7, 0, 1.18, 0.72, C.grey],
    [0.5, 0.4, 0.5, 0, 1.1, 1.14, C.steelDark],
    [0.12, 0.12, 0.06, -0.16, 1.24, 1.22, C.gold],
    [0.12, 0.12, 0.06, 0.16, 1.24, 1.22, C.gold],
    [0.18, 0.3, 0.16, -0.24, 1.42, 0.76, C.grey],
    [0.18, 0.3, 0.16, 0.24, 1.42, 0.76, C.grey],
    [0.24, 0.62, 0.28, -0.3, 0.34, -0.4, C.grey],
    [0.24, 0.62, 0.28, 0.3, 0.34, -0.4, C.grey],
    [0.24, 0.62, 0.28, -0.3, 0.34, 0.5, C.grey],
    [0.24, 0.62, 0.28, 0.3, 0.34, 0.5, C.grey],
    [0.28, 0.14, 0.4, -0.3, 0.05, -0.35, C.steelDark],
    [0.28, 0.14, 0.4, 0.3, 0.05, -0.35, C.steelDark],
    [0.28, 0.14, 0.4, -0.3, 0.05, 0.55, C.steelDark],
    [0.28, 0.14, 0.4, 0.3, 0.05, 0.55, C.steelDark],
    [0.16, 0.16, 0.8, 0, 0.95, -1.1, C.grey],
    [0.2, 0.24, 0.3, 0, 0.9, -1.55, C.steelDark]
  ],
  robot: [
    [0.85, 0.95, 0.55, 0, 1.35, 0, C.steel],
    [0.45, 0.4, 0.1, 0, 1.45, 0.3, C.teal],
    [0.55, 0.5, 0.5, 0, 2.0, 0, C.steel],
    [0.4, 0.12, 0.06, 0, 2.02, 0.27, C.magenta],
    [0.08, 0.28, 0.08, 0, 2.38, 0, C.steelDark],
    [0.12, 0.12, 0.12, 0, 2.55, 0, C.teal],
    [0.28, 0.55, 0.3, -0.58, 1.3, 0, C.steelDark],
    [0.28, 0.55, 0.3, 0.58, 1.3, 0, C.steelDark],
    [0.3, 0.18, 0.32, -0.58, 1.0, 0, C.steel],
    [0.3, 0.18, 0.32, 0.58, 1.0, 0, C.steel],
    [0.3, 0.65, 0.34, -0.24, 0.55, 0, C.steelDark],
    [0.3, 0.65, 0.34, 0.24, 0.55, 0, C.steelDark],
    [0.36, 0.18, 0.55, -0.24, 0.15, 0.08, C.steel],
    [0.36, 0.18, 0.55, 0.24, 0.15, 0.08, C.steel],
    [0.2, 0.2, 0.2, -0.35, 1.82, 0, C.magenta],
    [0.2, 0.2, 0.2, 0.35, 1.82, 0, C.teal]
  ],
  genie: [
    [0.55, 1.0, 0.45, 0, 1.55, 0, C.gold],
    [0.62, 0.3, 0.5, 0, 1.05, 0, C.goldDark],
    [0.5, 0.5, 0.48, 0, 2.3, 0, C.gold],
    [0.28, 0.3, 0.16, 0, 2.15, -0.28, C.goldDark],
    [0.12, 0.12, 0.05, -0.14, 2.38, 0.24, C.white],
    [0.12, 0.12, 0.05, 0.14, 2.38, 0.24, C.white],
    [0.1, 0.1, 0.08, -0.14, 2.38, 0.27, C.teal],
    [0.1, 0.1, 0.08, 0.14, 2.38, 0.27, C.teal],
    [0.55, 0.16, 0.55, 0, 2.58, 0, C.gold],
    [0.34, 0.28, 0.34, 0, 2.78, 0, C.magenta],
    [0.12, 0.12, 0.12, 0, 2.95, 0, C.gold],
    [0.22, 0.55, 0.22, -0.42, 1.7, 0.05, C.gold],
    [0.22, 0.55, 0.22, 0.42, 1.7, 0.05, C.gold],
    [0.18, 0.18, 0.2, -0.45, 1.4, 0.2, C.goldDark],
    [0.18, 0.18, 0.2, 0.45, 1.4, 0.2, C.goldDark],
    [0.4, 0.55, 0.4, 0, 0.45, 0, C.teal],
    [0.3, 0.55, 0.3, 0.08, -0.02, 0.05, C.teal],
    [0.2, 0.55, 0.2, -0.08, -0.48, -0.05, C.teal],
    [0.55, 0.16, 0.2, 0, 1.95, 0, C.goldDark]
  ],

  // ------------------------------------------------------------- elde silahlar
  sword: [
    [0.09, 0.05, 1.55, 0, 0, 0.85, C.steel],
    [0.05, 0.16, 1.35, 0, 0, 0.9, C.white],
    [0.4, 0.09, 0.12, 0, 0, 0.04, C.gold],
    [0.11, 0.12, 0.4, 0, 0, -0.22, C.brown],
    [0.16, 0.16, 0.1, 0, 0, -0.46, C.gold],
    [0.05, 0.3, 0.3, 0, 0, 0.22, C.teal]
  ],
  axe: [
    [0.1, 0.12, 1.2, 0, 0, 0.45, C.brown],
    [0.08, 0.06, 0.8, 0, 0, 1.2, C.steel],
    [0.55, 0.55, 0.08, 0.28, 0.1, 1.25, C.steel],
    [0.2, 0.35, 0.1, 0.5, 0.1, 1.25, C.white],
    [0.2, 0.1, 0.1, 0, 0, 1.05, C.steelDark]
  ],
  spear: [
    [0.08, 0.08, 2.3, 0, 0, 0.8, C.brown],
    [0.18, 0.18, 0.5, 0, 0, 2.05, C.steel],
    [0.06, 0.3, 0.3, 0, 0, 2.35, C.teal],
    [0.12, 0.12, 0.12, 0, 0, -0.4, C.gold]
  ],
  staff: [
    [0.09, 0.09, 2.1, 0, 0, 0.7, C.brown],
    [0.3, 0.3, 0.3, 0, 0, 1.8, C.teal],
    [0.42, 0.12, 0.12, 0, 0, 1.8, C.gold],
    [0.12, 0.42, 0.12, 0, 0, 1.8, C.gold],
    [0.14, 0.14, 0.14, 0, 0, -0.42, C.goldDark]
  ],
  bow: [
    [0.08, 1.5, 0.12, 0, 0, 0.35, C.brown],
    [0.08, 0.6, 0.12, -0.2, 0.55, 0.35, C.brown],
    [0.08, 0.6, 0.12, -0.2, -0.55, 0.35, C.brown],
    [0.02, 1.5, 0.02, -0.08, 0, 0.35, C.white],
    [0.05, 0.05, 0.9, 0, 0, 0.7, C.steel],
    [0.12, 0.12, 0.12, 0, 0, -0.1, C.gold]
  ],
  pistol: [
    [0.16, 0.18, 0.7, 0, 0.04, 0.25, C.steelDark],
    [0.08, 0.08, 0.45, 0, 0.07, 0.72, C.steel],
    [0.07, 0.32, 0.12, 0, -0.22, 0.12, C.dark],
    [0.04, 0.06, 0.2, 0, 0.16, 0.3, C.teal],
    [0.02, 0.02, 0.02, 0, 0.13, 0.87, C.white]
  ],
  shotgun: [
    [0.18, 0.18, 1.0, 0, 0, 0.3, C.steelDark],
    [0.1, 0.1, 0.8, -0.05, 0.02, 1.05, C.steel],
    [0.1, 0.1, 0.8, 0.05, 0.02, 1.05, C.steel],
    [0.1, 0.28, 0.16, 0, -0.18, 0.22, C.brown],
    [0.1, 0.18, 0.5, 0, 0, -0.4, C.brown],
    [0.02, 0.02, 0.02, -0.05, 0.08, 1.46, C.white],
    [0.02, 0.02, 0.02, 0.05, 0.08, 1.46, C.white]
  ],
  minigun: [
    [0.34, 0.34, 0.9, 0, 0, 0.2, C.steelDark],
    [0.12, 0.12, 1.3, -0.14, 0.14, 0.85, C.steel],
    [0.12, 0.12, 1.3, 0.14, 0.14, 0.85, C.steel],
    [0.12, 0.12, 1.3, -0.14, -0.14, 0.85, C.steel],
    [0.12, 0.12, 1.3, 0.14, -0.14, 0.85, C.steel],
    [0.16, 0.16, 0.3, 0, 0.28, 1.5, C.gold],
    [0.22, 0.28, 0.3, 0, -0.3, 0.25, C.dark],
    [0.3, 0.3, 0.2, 0, 0, -0.3, C.goldDark]
  ],
  bazooka: [
    [0.3, 0.3, 1.5, 0, 0.05, 0.35, C.olive || 0x4b5d3a],
    [0.38, 0.38, 0.2, 0, 0.05, 1.15, C.dark],
    [0.16, 0.3, 0.16, 0, -0.3, 0.35, C.dark],
    [0.12, 0.2, 0.2, 0, 0.28, 0.45, C.gold],
    [0.1, 0.1, 0.3, 0.2, 0.05, 0.9, C.steel],
    [0.06, 0.06, 0.06, 0, 0.05, 1.28, C.magenta]
  ],
  bomb: [
    [0.4, 0.4, 0.4, 0, 0, 0, C.dark],
    [0.18, 0.18, 0.1, 0.1, 0.22, 0.1, C.steel],
    [0.05, 0.3, 0.05, 0, 0.3, 0, C.gold],
    [0.1, 0.1, 0.1, 0, 0.48, 0, C.orange],
    [0.42, 0.12, 0.42, 0, 0, 0, C.redDark],
    [0.12, 0.12, 0.05, 0, 0, 0.2, C.gold]
  ],
  portalgun: [
    [0.24, 0.28, 0.7, 0, 0.02, 0.25, C.white],
    [0.18, 0.18, 0.18, 0, 0.02, 0.65, C.teal],
    [0.26, 0.26, 0.08, 0, 0.02, 0.78, C.purple],
    [0.32, 0.08, 0.5, 0, 0.2, 0.1, C.white],
    [0.1, 0.26, 0.12, 0, -0.2, 0.12, C.dark],
    [0.06, 0.06, 0.06, -0.1, 0.02, 0.9, C.magenta]
  ],
  pickaxe: [
    [0.08, 0.08, 1.2, 0, 0, 0.4, C.brown],
    [0.6, 0.1, 0.14, 0, 0, 1.05, C.steel],
    [0.18, 0.12, 0.18, -0.28, 0, 1.0, C.steelDark],
    [0.12, 0.12, 0.12, 0, 0, -0.2, C.gold]
  ],
  shield: [
    [0.7, 0.85, 0.1, 0, 0.15, 0.2, C.steel],
    [0.5, 0.6, 0.08, 0, 0.15, 0.27, C.teal],
    [0.2, 0.3, 0.08, 0, 0.18, 0.33, C.gold],
    [0.1, 0.1, 0.1, 0, 0.18, 0.4, C.white]
  ],
  jetpack: [
    [0.22, 0.55, 0.24, -0.2, 0, 0, C.steel],
    [0.22, 0.55, 0.24, 0.2, 0, 0, C.steel],
    [0.1, 0.18, 0.1, -0.2, -0.38, 0, C.orange],
    [0.1, 0.18, 0.1, 0.2, -0.38, 0, C.orange],
    [0.6, 0.12, 0.16, 0, 0.2, 0, C.dark],
    [0.16, 0.16, 0.16, 0, 0.32, 0.02, C.teal]
  ],
  tank: [
    [1.5, 0.5, 2.2, 0, 0.35, 0, 0x4b5d3a],
    [0.35, 0.45, 2.35, -0.7, 0.22, 0, C.dark],
    [0.35, 0.45, 2.35, 0.7, 0.22, 0, C.dark],
    [0.8, 0.4, 0.9, 0, 0.75, 0.1, 0x56693f],
    [0.14, 0.14, 1.3, 0, 0.78, 1.0, C.dark],
    [0.2, 0.2, 0.2, 0, 0.95, 0.1, C.gold]
  ],
  hero: [
    [0.42, 0.5, 0.4, 0, 0.85, 0, C.red],
    [0.34, 0.34, 0.34, 0, 1.3, 0, C.skin],
    [0.2, 0.45, 0.2, -0.3, 0.85, 0, C.skin],
    [0.2, 0.45, 0.2, 0.3, 0.85, 0, C.skin],
    [0.18, 0.45, 0.2, -0.14, 0.35, 0, C.dark],
    [0.18, 0.45, 0.2, 0.14, 0.35, 0, C.dark],
    [0.38, 0.1, 0.38, 0, 1.5, 0, C.gold]
  ],
  gun: [
    [0.16, 0.18, 0.8, 0, 0, 0.3, C.steelDark],
    [0.07, 0.07, 0.6, 0, 0.02, 0.9, C.steel],
    [0.08, 0.3, 0.14, 0, -0.2, 0.2, C.dark],
    [0.06, 0.08, 0.3, 0, 0.12, 0.5, C.teal],
    [0.07, 0.14, 0.4, 0, 0, -0.3, C.brown]
  ]
};

// Renk kısaltmalarında güvenli olmayan anahtarlar (C.olive / C.bone) için yedek.
const SAFE = (v) => (typeof v === 'number' ? v : 0x6d7788);

// Yerden toplanan küplerin (5/6 m) boyutunun 1/4'ü kadar voxel küplerden inşa edilir:
// her kenara 4 küp sığar, modeller daha detaylı ve oranlı görünür.
const VOXEL = 5 / 24;

// Parça kutularının sınırları: [x0,x1,y0,y1,z0,z1]
function partBox(p) {
  return [p[3] - p[0] / 2, p[3] + p[0] / 2, p[4] - p[1] / 2, p[4] + p[1] / 2, p[5] - p[2] / 2, p[5] + p[2] / 2];
}

// İki kutu birbirine değiyor mu (toleranslı)?
function boxesTouch(a, b, eps = 1e-4) {
  return a[0] <= b[1] + eps && b[0] <= a[1] + eps
    && a[2] <= b[3] + eps && b[2] <= a[3] + eps
    && a[4] <= b[5] + eps && b[4] <= a[5] + eps;
}

// Havada duran süs parçalarını (diken, boynuz, pençe, el gibi) en yakın gövdeye
// kaynat: parçayı temas edene kadar uzatır. Böylece hiçbir modelde kopuk/
// havada duran küp kalmaz.
export function weldFloatingParts(parts) {
  const out = parts.map((p) => p.slice(0, 7));
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    const boxes = out.map(partBox);
    for (let i = 0; i < out.length; i++) {
      let connected = false;
      for (let j = 0; j < out.length; j++) {
        if (i !== j && boxesTouch(boxes[i], boxes[j])) { connected = true; break; }
      }
      if (connected) continue;
      // En yakın parçayı bul; temas için gereken en kısa eksen uzamasını seç.
      let best = -1, bestGap = Infinity, bestAxis = -1;
      for (let j = 0; j < out.length; j++) {
        if (j === i) continue;
        const a = boxes[i], b = boxes[j];
        for (let axis = 0; axis < 3; axis++) {
          const o1 = axis === 0 ? 2 : 0;
          const o2 = axis === 1 ? 4 : axis === 0 ? 4 : 2;
          // Diğer iki eksende örtüşme yoksa bu eksen boyunca uzatmak bağlamaz.
          if (a[o1] > b[o1 + 1] || b[o1] > a[o1 + 1]) continue;
          if (a[o2] > b[o2 + 1] || b[o2] > a[o2 + 1]) continue;
          const gap = Math.max(0, Math.max(b[axis * 2] - a[axis * 2 + 1], a[axis * 2] - b[axis * 2 + 1]));
          if (gap < bestGap) { bestGap = gap; best = j; bestAxis = axis; }
        }
      }
      if (best < 0 || !Number.isFinite(bestGap)) continue;
      const axis = bestAxis;
      const grow = bestGap + 0.004;
      const dir = Math.sign(out[best][3 + axis] - out[i][3 + axis]) || 1;
      out[i][axis] += grow;
      out[i][3 + axis] += dir * grow / 2;
      changed = true;
      boxes[i] = partBox(out[i]);
    }
    if (!changed) break;
  }
  return out;
}

export function buildVoxelModel(nameOrParts, { glow = 0x35d0ff, scale = 1, center = false, voxelSize = null } = {}) {
  // Dinamik voxel boyutu: kalite profiline göre çözünürlük ayarlanır.
  let qualityFactor = 1;
  try {
    const s = JSON.parse(localStorage.getItem('cw.settings') || '{}');
    if (s.quality === 'low') qualityFactor = 1.3;
    else if (s.quality === 'high') qualityFactor = 0.85;
  } catch {}
  const V = voxelSize || (VOXEL * qualityFactor);
  const rawParts = Array.isArray(nameOrParts) ? nameOrParts : (M[nameOrParts] || M.gun);
  // Kopuk/havada duran parçalar gövdeye kaynatılır (hem sunucu hem statik modeller).
  const parts = weldFloatingParts(rawParts);
  const group = new THREE.Group();
  const mats = new Map();
  const getMat = (color) => {
    // Material cache anahtarı renk + yüzey parametrelerini içerir.
    const safeColor = SAFE(color);
    const key = safeColor + ':r0.62:m0.18';
    if (!mats.has(key)) {
      const mat = new THREE.MeshStandardMaterial({
        color: safeColor,
        roughness: 0.62,
        metalness: 0.18,
        flatShading: true,
        emissive: new THREE.Color(safeColor).multiplyScalar(0.07)
      });
      mats.set(key, mat);
    }
    return mats.get(key);
  };
  const MAX_CELLS = 900;
  for (const [w, h, d, x, y, z, color] of parts) {
    const mat = getMat(color);
    // Küçük parçalar tek küp kalır; büyük parçalar voxel benzeri alt küplere
    // bölünür. Önemli olan: alt küpler parçanın ORİJİNAL sınırlarını korur.
    // Böylece gövde/bacak/kafa/kuyruk arasında boşluk veya kayma oluşmaz.
    // Hücre boyu, tek parça çok fazla küp üretiyorsa kademeli büyütülür; böylece
    // parça asla tek dev blok olarak çizilmez (eski 1024 sınırı gövde/kuyruk gibi
    // büyük parçaları düz blok yapıp modeli bozuk gösteriyordu).
    let cell = V;
    let nw = Math.max(1, Math.round(w / cell));
    let nh = Math.max(1, Math.round(h / cell));
    let nd = Math.max(1, Math.round(d / cell));
    let guard = 0;
    while (nw * nh * nd > MAX_CELLS && guard++ < 12) {
      cell *= 1.25;
      nw = Math.max(1, Math.round(w / cell));
      nh = Math.max(1, Math.round(h / cell));
      nd = Math.max(1, Math.round(d / cell));
    }
    if (nw * nh * nd <= 1) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      continue;
    }
    // Parçayı tam boyutunda nw×nh×nd alt kutuya böl; her kutu kendi
    // ölçüsünü alır, böylece dış sınırlar hiç değişmez. Küpler tam boyutta
    // olduğu için aralarında boşluk kalmaz; model tek parça görünür.
    const cw = w / nw;
    const ch = h / nh;
    const cd = d / nd;
    const geo = new THREE.BoxGeometry(cw, ch, cd);
    const x0 = x - w / 2;
    const y0 = y - h / 2;
    const z0 = z - d / 2;
    for (let ix = 0; ix < nw; ix++) {
      for (let iy = 0; iy < nh; iy++) {
        for (let iz = 0; iz < nd; iz++) {
          // Aynı renk + aynı geometri paylaşılır: binlerce materyal/kopya
          // yerine tek materyal kullanılır (mobilde parçalanma/performans).
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(x0 + (ix + 0.5) * cw, y0 + (iy + 0.5) * ch, z0 + (iz + 0.5) * cd);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          group.add(mesh);
        }
      }
    }
  }
  group.scale.setScalar(scale);

  if (center) {
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    const c = box.getCenter(new THREE.Vector3());
    group.position.set(-c.x, -c.y, -c.z);
  }

  const light = new THREE.PointLight(glow, scale > 0.7 ? 4 : 2.5, 4.5);
  light.position.set(0, 0.25, 0.2);
  group.add(light);
  return group;
}

export function disposeModel(group) {
  if (!group) return;
  group.traverse((o) => {
    o.geometry?.dispose?.();
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
      else o.material.dispose?.();
    }
  });
}
