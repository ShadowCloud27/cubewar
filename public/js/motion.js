// Karakter yönelim matematiği — çizimden bağımsız, test edilebilir.
// Dünya koordinatı: yaw 0 iken karakter +Z'ye bakar. Kamera geriye baktığı
// için "nişan yönü" her zaman camYaw + PI'dir.

const TAU = Math.PI * 2;

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** -PI..PI aralığına sar; kısa yay farkını verir. */
export function angleDelta(from, to) {
  let d = (to - from + Math.PI) % TAU;
  if (d < 0) d += TAU;
  return d - Math.PI;
}

export function lerpAngle(from, to, t) {
  return from + angleDelta(from, to) * clamp(t, 0, 1);
}

/**
 * Gövdenin bakacağı yön.
 * - Dururken: en son gittiği yöne bakar (kamera/ileri yönüne dönmez).
 *   Yalnızca nişan alırken veya ateş ederken hedefe döner.
 * - Hareket ederken: nişan alma veya ateş arttıkça hareket yönünden nişan
 *   yönüne yumuşakça geçer. Böylece yan koşarken silah gövdeyle birlikte
 *   hedefe döner, "kukla" hissi azalır.
 */
export function facingYaw({ moveYaw = 0, aimYaw = 0, aim = 0, firing = false, moving = false, lastYaw = null } = {}) {
  if (!moving) {
    if (firing || aim > 0.5) return aimYaw;
    return lastYaw == null ? aimYaw : lastYaw;
  }
  const weight = clamp(Math.max(aim, firing ? 0.8 : 0), 0, 1);
  const eased = weight * weight * (3 - 2 * weight);
  return moveYaw + angleDelta(moveYaw, aimYaw) * eased;
}

/** Gövdenin sağa/sola yatması: yerel sağ vektöre düşen hız, -1..1. */
export function strafeLean(vx = 0, vz = 0, yaw = 0, maxSpeed = 7) {
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  return clamp((vx * rightX + vz * rightZ) / Math.max(1, maxSpeed), -1, 1);
}

/** Adım aralığı: hız arttıkça kısalır, mobilde ses/dust spam'ini sınırlar. */
export function stepInterval(speed = 0) {
  return clamp(0.58 - speed * 0.032, 0.24, 0.58);
}

/** Dönüş hızından gövde yatışı (rad); ani dönüşlerde abartıya kaçmaz. */
export function turnLean(turnRate = 0) {
  return clamp(-turnRate * 0.018, -0.16, 0.16);
}
