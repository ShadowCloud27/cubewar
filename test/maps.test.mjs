import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, mapById, spawnPoint, respawnPoint, SPAWN_COUNT, groundCell } from '../server/maps.js';

const lowObstacles = (m) => (m.obstacles || []).filter((o) => (o.y || 0) <= 0.5);
const clearOf = (p, m) => {
  let best = Infinity;
  for (const o of lowObstacles(m)) {
    const dx = Math.abs(p.x - o.x) - o.w / 2;
    const dz = Math.abs(p.z - o.z) - o.d / 2;
    best = Math.min(best, Math.max(dx, dz));
  }
  return best;
};

test('tüm haritalar 8 güvenli ve eşit dağılmış doğma noktası üretir', () => {
  for (const m of MAPS) {
    assert.equal(m.spawns.length, SPAWN_COUNT, `${m.id}: doğma sayısı`);
    for (const s of m.spawns) {
      assert.ok(Math.hypot(s.x, s.z) < m.radius - 1.5, `${m.id}: sınır içinde`);
      assert.ok(clearOf(s, m) > 0.5, `${m.id}: engelden uzak`);
    }
    for (let i = 0; i < m.spawns.length; i++) {
      for (let j = i + 1; j < m.spawns.length; j++) {
        const d = Math.hypot(m.spawns[i].x - m.spawns[j].x, m.spawns[i].z - m.spawns[j].z);
        assert.ok(d > 10, `${m.id}: doğmalar ayrık (${d.toFixed(1)} m)`);
      }
    }
  }
});

test('spawnPoint deterministiktir ve aynı noktayı döndürür', () => {
  for (const m of MAPS) {
    assert.deepEqual(spawnPoint(m, 3, 8), spawnPoint(m, 3, 8));
    assert.deepEqual(spawnPoint(m, 0, 2), m.spawns[0]);
    assert.deepEqual(spawnPoint(m, 1, 2), m.spawns[1]);
    assert.deepEqual(spawnPoint(m, 9, 8), m.spawns[1], 'mod ile taşar');
  }
});

test('doğma noktaları merkeze bakar', () => {
  for (const m of MAPS) {
    for (const s of m.spawns) {
      const wanted = Math.atan2(-s.x, -s.z);
      const diff = Math.abs(Math.atan2(Math.sin(s.yaw - wanted), Math.cos(s.yaw - wanted)));
      assert.ok(diff < 0.001, `${m.id}: yaw merkeze`);
    }
  }
});

test('her haritada tırmanılabilir platform ve yeterli siper var', () => {
  for (const m of MAPS) {
    const platforms = (m.obstacles || []).filter((o) => o.kind === 'platform' && (o.y || 0) > 0.5);
    const cover = lowObstacles(m).filter((o) => o.h >= 0.8);
    assert.ok(platforms.length >= 2, `${m.id}: en az 2 platform`);
    assert.ok(cover.length >= 12, `${m.id}: yeterli siper`);
  }
});

test('harita zemini kazılabilir hücreler içerir', () => {
  for (const m of MAPS) {
    let cells = 0;
    for (let i = -14; i <= 14; i++) {
      for (let j = -14; j <= 14; j++) if (groundCell(m, i, j)) cells++;
    }
    assert.ok(cells > 120, `${m.id}: ${cells} kazılabilir hücre`);
  }
});

test('yeniden doğma canlı rakipten en uzak noktayı seçer', () => {
  const m = MAPS.find((x) => x.id === 'neon');
  const near = { id: 'a', alive: true, pos: { x: m.spawns[0].x, z: m.spawns[0].z } };
  const p = respawnPoint(m, [near, { id: 'me', alive: false, pos: { x: m.spawns[0].x, z: m.spawns[0].z } }], 'me');
  const d = Math.hypot(p.x - near.pos.x, p.z - near.pos.z);
  assert.ok(d > 20, `uzak doğma (${d.toFixed(1)} m)`);
  assert.notDeepEqual(p, m.spawns[0]);
});

test('harita kimlikleri benzersiz ve mapById doğru çalışır', () => {
  const ids = MAPS.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(mapById('forest').id, 'forest');
  assert.equal(mapById('yok').id, MAPS[0].id);
});

test('her doğma noktası geçerli bir zemin karosuna denk gelir', () => {
  for (const m of MAPS) {
    for (const [i, sp] of m.spawns.entries()) {
      const cell = groundCell(m, Math.round(sp.x / 5), Math.round(sp.z / 5));
      assert.ok(cell, `${m.id} doğma ${i}: (${sp.x}, ${sp.z}) zemin dışında — kazma/portal çalışmaz`);
    }
  }
});
