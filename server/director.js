// Yapay zeka yönetmen (özellik 21) — dalga tablosu + nefes alma paketi.
// Saf tablolar ve yardımcılar; oyun durumunu server/index.js uygular.
// Yönetmen hiçbir zaman oyuncuya "hile" vermez: yalnızca tempo, küp verimi,
// destek paketi ve mola anlarını ayarlar. Her parça `features.director` ile
// kapatılabilir.

export const DIRECTOR = {
  // Turun yüzdesine göre dalgalar. yieldMul küp kazancına uygulanır.
  waves: [
    { at: 0.0, id: 0, name: 'ISINMA', note: 'Zemin cömert, baskı yok', yieldMul: 1.15, supplyEvery: 55, breath: 2.0 },
    { at: 0.25, id: 1, name: 'BASKI', note: 'Gökyüzü hareketleniyor', yieldMul: 1.0, supplyEvery: 70, breath: 1.6 },
    { at: 0.5, id: 2, name: 'YOĞUN', note: 'Arena ısınıyor', yieldMul: 0.92, supplyEvery: 60, breath: 1.2 },
    { at: 0.75, id: 3, name: 'FİNAL', note: 'Son çeyrek — her küp değerli', yieldMul: 0.85, supplyEvery: 45, breath: 0.9 }
  ],
  breath: { tension: 0.7, belowHp: 40, cooldown: 45000, heal: 18, stamina: 60, cubes: 10 },
  supply: { cubes: 12, radiusFactor: 0.62 }
};

export function waveAt(ratio) {
  const r = Math.max(0, Math.min(1, Number(ratio) || 0));
  let out = DIRECTOR.waves[0];
  for (const w of DIRECTOR.waves) if (r >= w.at) out = w;
  return out;
}

export function createDirector() {
  return { wave: -1, nextSupplyAt: 0, breathAt: new Map() };
}

// Destek paketi noktaları: arenanın iç halkasında, merkeze çok yakın olmayan
// noktalar. `rand` test için dışarıdan verilebilir.
export function supplySpots(map, count = 1, rand = Math.random) {
  const radius = Math.max(10, Number(map?.radius) || 30);
  const points = [];
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = radius * (0.25 + rand() * (DIRECTOR.supply.radiusFactor - 0.25));
    points.push({
      x: Math.round(Math.cos(a) * r * 10) / 10,
      z: Math.round(Math.sin(a) * r * 10) / 10
    });
  }
  return points;
}

// Nefes alma hazır mı? Oyuncu gerçekten zorlanıyorsa ve bekleme süresi geçtiyse.
export function breatheReady(player, now) {
  if (!player || !player.alive) return false;
  const b = DIRECTOR.breath;
  if ((player.tension || 0) < b.tension) return false;
  if ((player.hp || 0) > b.belowHp) return false;
  return now >= (player.lastBreath || 0) + b.cooldown;
}

// Nefes paketinin etkisi (saf): uygulanacak değerleri döndürür.
export function breathEffect(player, wave) {
  const b = DIRECTOR.breath;
  const mul = Number(wave?.breath) || 1;
  return {
    heal: Math.round(b.heal * mul),
    stamina: Math.round(b.stamina * mul),
    cubes: Math.round(b.cubes * mul)
  };
}

// Dalga geçişinde istemciye gösterilecek kısa duyuru.
export function waveAnnouncement(wave) {
  return {
    kind: 'directorWave',
    id: wave.id,
    name: wave.name,
    note: wave.note,
    text: `YÖNETMEN · ${wave.name} — ${wave.note}`
  };
}
