import test from 'node:test';
import assert from 'node:assert/strict';
import { angleDelta, lerpAngle, facingYaw, strafeLean, stepInterval, turnLean } from '../public/js/motion.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

test('angleDelta kısa yayı ve sarımı doğru verir', () => {
  assert.ok(near(angleDelta(0, 0.5), 0.5));
  assert.ok(near(angleDelta(0, -0.5), -0.5));
  assert.ok(near(angleDelta(3.1, -3.1), 0.0831853, 1e-5));
  assert.ok(Math.abs(angleDelta(0, Math.PI * 4 + 0.2) - 0.2) < 1e-6);
});

test('lerpAngle 180 derece sınırında kısa yoldan döner', () => {
  const v = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
  assert.ok(Math.abs(Math.abs(v) - Math.PI) < 0.11, `beklenen ±PI, gelen ${v}`);
});

test('dururken gövde son gidilen yöne bakar', () => {
  assert.equal(facingYaw({ moveYaw: 1.4, aimYaw: 3, aim: 0, moving: false, lastYaw: 1.4 }), 1.4);
});

test('dururken nişan alınırsa hedefe döner', () => {
  assert.equal(facingYaw({ moveYaw: 1.4, aimYaw: 3, aim: 1, moving: false, lastYaw: 1.4 }), 3);
});

test('hareket ederken nişan yoksa hareket yönü korunur', () => {
  assert.ok(near(facingYaw({ moveYaw: 1.2, aimYaw: 3.1, aim: 0, moving: true }), 1.2));
});

test('tam nişan ve ateş gövdeyi hedefe çevirir', () => {
  const aimed = facingYaw({ moveYaw: 0, aimYaw: Math.PI / 2, aim: 1, moving: true });
  assert.ok(near(aimed, Math.PI / 2));
  const fired = facingYaw({ moveYaw: 0, aimYaw: Math.PI / 2, aim: 0, firing: true, moving: true });
  assert.ok(fired > 1.1, `ateş nişanı ${fired}`);
});

test('strafeLean yerel sağa göre işaret verir', () => {
  // yaw 0 iken karakter +Z'ye bakar, sağ taraf +X.
  assert.ok(strafeLean(5, 0, 0) > 0.5);
  assert.ok(strafeLean(-5, 0, 0) < -0.5);
  assert.ok(Math.abs(strafeLean(0, 5, 0)) < 1e-6);
  assert.ok(Math.abs(strafeLean(50, 0, 0)) <= 1);
});

test('turnLean dönüş yönünün tersine yatar ve sınırlıdır', () => {
  assert.ok(turnLean(6) < 0);
  assert.ok(turnLean(-6) > 0);
  assert.ok(Math.abs(turnLean(100)) <= 0.16);
});

test('stepInterval hızla kısalır ve alt sınırı korur', () => {
  assert.ok(stepInterval(0) > stepInterval(5));
  assert.ok(stepInterval(5) > stepInterval(12));
  assert.equal(stepInterval(1000), 0.24);
});
