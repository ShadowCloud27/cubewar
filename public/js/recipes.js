// Zanaat defteri: oyuncunun yazabileceği hazır tarifler (v1.9.14).
// Maliyetler sunucudaki `generateItem` çıktısından alındı; `test/recipes.test.mjs`
// bu sayıları sunucu koduyla karşılaştırır, böylece denge değişince test uyarır.
//
// `text`  : üretim kutusuna yazılan metin (Türkçe anahtar)
// `cost`  : sunucunun o metin için hesapladığı küp maliyeti
// `kind`  : davranışın oyuncuya dönük kısa karşılığı

export const RECIPE_GROUPS = [
  {
    id: 'weapon',
    name: 'Silah',
    icon: '⚔️',
    items: [
      { text: 'kılıç', label: 'Kılıç', cost: 45, kind: 'Yakın dövüş' },
      { text: 'balta', label: 'Balta', cost: 45, kind: 'Yakın dövüş' },
      { text: 'mızrak', label: 'Mızrak', cost: 45, kind: 'Yakın dövüş' },
      { text: 'lazer kılıcı', label: 'Lazer Kılıcı', cost: 50, kind: 'Yakın dövüş' },
      { text: 'tabanca', label: 'Tabanca', cost: 35, kind: 'Menzilli' },
      { text: 'tüfek', label: 'Tüfek', cost: 35, kind: 'Menzilli' },
      { text: 'pompalı', label: 'Pompalı', cost: 65, kind: 'Menzilli' },
      { text: 'sniper', label: 'Sniper', cost: 75, kind: 'Menzilli' },
      { text: 'minigun', label: 'Minigun', cost: 120, kind: 'Menzilli' },
      { text: 'yay', label: 'Yay', cost: 85, kind: 'Patlama' }
    ]
  },
  {
    id: 'boom',
    name: 'Patlayıcı',
    icon: '💥',
    items: [
      { text: 'bomba', label: 'Bomba', cost: 85, kind: 'Patlama' },
      { text: 'el bombası', label: 'El Bombası', cost: 50, kind: 'Fırlatmalı' },
      { text: 'mayın', label: 'Mayın', cost: 80, kind: 'Menzilli' },
      { text: 'roketatar', label: 'Roketatar', cost: 120, kind: 'Patlama' },
      { text: 'ateş topu', label: 'Ateş Topu', cost: 30, kind: 'Patlama' },
      { text: 'yıldırım', label: 'Yıldırım', cost: 30, kind: 'Hava vuruşu' }
    ]
  },
  {
    id: 'defense',
    name: 'Savunma',
    icon: '🛡️',
    items: [
      { text: 'kalkan', label: 'Kalkan', cost: 25, kind: 'Savunma' },
      { text: 'zırh', label: 'Zırh', cost: 30, kind: 'Savunma' },
      { text: 'jetpack', label: 'Jetpack', cost: 70, kind: 'Savunma' }
    ]
  },
  {
    id: 'pets',
    name: 'Yoldaş',
    icon: '🐾',
    items: [
      { text: 'taret', label: 'Taret', cost: 95, kind: 'Yoldaş' },
      { text: 'drone', label: 'Drone', cost: 85, kind: 'Yoldaş' },
      { text: 'aslan', label: 'Aslan', cost: 180, kind: 'Yoldaş' },
      { text: 'kurt', label: 'Kurt', cost: 180, kind: 'Yoldaş' },
      { text: 'at', label: 'At', cost: 40, kind: 'Yoldaş' }
    ]
  },
  {
    id: 'ride',
    name: 'Araç',
    icon: '🚗',
    items: [
      { text: 'araba', label: 'Araba', cost: 35, kind: 'Menzilli' },
      { text: 'uçak', label: 'Uçak', cost: 35, kind: 'Menzilli' }
    ]
  },
  {
    id: 'utility',
    name: 'Destek',
    icon: '🧪',
    items: [
      { text: 'iksir', label: 'İksir', cost: 30, kind: 'Kullanmalı' },
      { text: 'portal', label: 'Portal', cost: 20, kind: 'Fırlatmalı' },
      { text: 'ışınlanma', label: 'Işınlanma', cost: 30, kind: 'Fırlatmalı' },
      { text: 'zaman yavaşlatıcı', label: 'Zaman Yavaşlatıcı', cost: 20, kind: 'Alan etkisi' }
    ]
  }
];

// Düz liste: arama/filtreleme ve testler için.
export function allRecipes() {
  return RECIPE_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.id, groupName: g.name })));
}
