// 5 · mobil nişan yardımı ve kontrol profilleri.
// Saf fonksiyonlar: üç nokta/vektör hesabı, DOM/three bağımlılığı yok.

export const AIM_PROFILES = {
  starter: { name: 'Başlangıç', assist: 0.55, angle: 7.5, sens: 1.0, autoJump: true },
  pro: { name: 'Pro', assist: 0.18, angle: 4.0, sens: 1.25, autoJump: false },
  onehand: { name: 'Tek el', assist: 0.72, angle: 10.0, sens: 0.8, autoJump: true }
};

export function cardano(v) {
  return Math.hypot(v.x, v.y, v.z) || 1;
}

// Kamera yönünü en yakın hedefe doğru `strength` (0..1) kadar büker.
// angleDeg: hedefin kabul edildiği koni. Dönen vektör birim uzunluktadır.
export function aimAssistDir(dir, targets, { strength = 0.55, angleDeg = 7.5 } = {}) {
  const out = { x: dir.x, y: dir.y, z: dir.z };
  const len = cardano(out);
  out.x /= len; out.y /= len; out.z /= len;
  if (!Array.isArray(targets) || !targets.length || strength <= 0) return out;
  const cosLimit = Math.cos((Math.max(0, Math.min(30, angleDeg)) * Math.PI) / 180);
  let best = null;
  let bestDot = cosLimit;
  for (const t of targets) {
    if (!t || t.alive === false) continue;
    const tx = t.x - (t.ox || 0);
    const ty = t.y - (t.oy || 0);
    const tz = t.z - (t.oz || 0);
    const tl = Math.hypot(tx, ty, tz) || 1;
    const dot = (out.x * tx + out.y * ty + out.z * tz) / tl;
    if (dot > bestDot) { bestDot = dot; best = { x: tx / tl, y: ty / tl, z: tz / tl }; }
  }
  if (!best) return out;
  const s = Math.max(0, Math.min(1, strength));
  const mixed = { x: out.x + (best.x - out.x) * s, y: out.y + (best.y - out.y) * s, z: out.z + (best.z - out.z) * s };
  const ml = cardano(mixed);
  return { x: mixed.x / ml, y: mixed.y / ml, z: mixed.z / ml };
}

// Dokunma duyarlılık eğrisi: ham piksel → yaw/pitch radyanı.
// curve 1 = doğrusal, >1 = hassas merkez (ince nişan), <1 = hızlı çevirme.
export function sensitivityCurve(px, base = 0.0055, curve = 1.35, scale = 1) {
  const norm = Math.max(-1, Math.min(1, px / 60));
  return Math.sign(norm) * Math.pow(Math.abs(norm), curve) * 60 * base * scale;
}

export function profileFor(id) {
  return AIM_PROFILES[id] || AIM_PROFILES.starter;
}
