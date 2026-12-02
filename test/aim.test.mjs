import test from 'node:test';
import assert from 'node:assert/strict';
import { aimAssistDir, sensitivityCurve, profileFor, AIM_PROFILES } from '../public/js/aim.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const len = (v) => Math.hypot(v.x, v.y, v.z);

test('aim yardımı hedefe doğru büker ve birim kalır', () => {
  const d = aimAssistDir({ x: 0, y: 0, z: -1 }, [{ x: 0.2, y: 0, z: -1 }], { strength: 1, angleDeg: 12 });
  assert.ok(d.z < -0.9);
  assert.ok(d.x > 0);
  assert.ok(near(len(d), 1, 1e-6));
});

test('koni dışındaki hedef yönü değiştirmez', () => {
  const d = aimAssistDir({ x: 0, y: 0, z: -1 }, [{ x: 1, y: 0, z: 0 }], { strength: 1, angleDeg: 5 });
  assert.ok(near(d.x, 0));
  assert.ok(near(d.z, -1));
});

test('güç 0 ise yön aynen döner (normalize)', () => {
  const d = aimAssistDir({ x: 0, y: 0, z: -3 }, [{ x: 0, y: 0, z: -1 }], { strength: 0 });
  assert.ok(near(d.z, -1));
});

test('ölü hedef yok sayılır', () => {
  const d = aimAssistDir({ x: 0, y: 0, z: -1 }, [{ x: 0.3, y: 0, z: -1, alive: false }], { strength: 1 });
  assert.ok(near(d.x, 0));
});

test('duyarlılık eğrisi işareti korur ve merkezde küçüktür', () => {
  assert.ok(sensitivityCurve(10, 0.0055, 1.35, 1) > 0);
  assert.ok(sensitivityCurve(-10, 0.0055, 1.35, 1) < 0);
  assert.ok(Math.abs(sensitivityCurve(10)) < Math.abs(sensitivityCurve(40)));
  assert.equal(sensitivityCurve(0), 0);
});

test('profiller kayıtlı ve değerleri makul', () => {
  for (const id of ['starter', 'pro', 'onehand']) {
    const p = profileFor(id);
    assert.equal(p, AIM_PROFILES[id]);
    assert.ok(p.sens > 0);
    assert.ok(p.assist >= 0 && p.assist <= 1);
    assert.ok(p.angle > 0 && p.angle <= 30);
  }
  assert.equal(profileFor('yok').name, 'Başlangıç');
});
