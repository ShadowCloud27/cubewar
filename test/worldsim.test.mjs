import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../server/maps.js';
import {
  stepLiquids, liquidAtPoint,
  PORTAL, placePortal, portalAt, portalTarget
} from '../server/worldsim.js';

const neon = MAPS[0];
const dune = MAPS.find((m) => m.id === 'dune');

function player(over = {}) {
  return {
    id: 1, alive: true, cubes: 100, hp: 100, pos: { x: 0, y: 0, z: 0 },
    ...over
  };
}

test('sıvı kaynağı kazılınca hücre 8 seviye ile dolar', () => {
  const state = { sources: [{ i: 0, j: 0, kind: 'water' }], cells: new Map(), budget: 18, tick: 0 };
  const r = stepLiquids(state, () => 2);
  assert.equal(state.cells.get('0,0').level, 8);
  assert.ok(r.changed.length >= 1);
});

test('sıvı komşu kazılmış çukura akar, dolu karoya akmaz', () => {
  const state = { sources: [{ i: 0, j: 0, kind: 'water' }], cells: new Map(), budget: 18, tick: 0 };
  const depth = (i, j) => (i === 0 && j === 0 ? 2 : i === 1 && j === 0 ? 1 : 3);
  stepLiquids(state, depth);
  stepLiquids(state, depth);
  const n = state.cells.get('1,0');
  assert.ok(n && n.level > 0, 'komşu hücreye su geçmeli');
  assert.equal(state.cells.has('0,1'), false, 'dolu karoya su geçmemeli');
});

test('geri örülen karo sıvıyı temizler', () => {
  const state = { sources: [{ i: 0, j: 0, kind: 'water' }], cells: new Map(), budget: 18, tick: 0 };
  stepLiquids(state, () => 1);
  assert.ok(state.cells.size > 0);
  const r = stepLiquids(state, () => 3);
  assert.equal(state.cells.size, 0);
  assert.ok(r.removed.length > 0);
});

test('su ile lav temas edince taşlaşır', () => {
  const state = {
    sources: [],
    cells: new Map([
      ['0,0', { i: 0, j: 0, kind: 'water', level: 8 }],
      ['1,0', { i: 1, j: 0, kind: 'lava', level: 6 }]
    ]),
    budget: 18, tick: 0
  };
  const r = stepLiquids(state, () => 1);
  assert.ok(r.stone.length >= 2);
  assert.equal(state.cells.get('0,0').kind, 'stone');
  assert.equal(state.cells.get('1,0').kind, 'stone');
});

test('su yavaşlatır, lav hasar verir', () => {
  const state = { sources: [], cells: new Map([['0,0', { i: 0, j: 0, kind: 'lava', level: 8 }]]), budget: 18, tick: 0 };
  const hit = liquidAtPoint(state, 0, 0);
  assert.equal(hit.kind, 'lava');
  assert.ok(hit.def.dps > 0);
  assert.ok(hit.def.slow > 0);
});

test('portal 25 küple kurulur, ikincisi bağlanır', () => {
  const spots = [neon.spawns[1], neon.spawns[3]];
  const p = player({ pos: { x: spots[0].x, y: 0, z: spots[0].z }, cubes: 60 });
  const list = [];
  const a = placePortal(list, p, neon);
  assert.equal(a.ok, true);
  assert.equal(a.linked, false);
  assert.equal(p.cubes, 35);
  p.pos = { x: spots[1].x, y: 0, z: spots[1].z };
  const b = placePortal(list, p, neon);
  assert.equal(b.ok, true);
  assert.equal(b.linked, true);
  assert.equal(portalTarget(list, a.portal).id, b.portal.id);
  const found = portalAt(list, b.portal.x, b.portal.z, p.id);
  assert.equal(found.id, b.portal.id);
});

test('küpü olmayan portal kuramaz', () => {
  const p = player({ cubes: PORTAL.cost - 1 });
  assert.equal(placePortal([], p, neon).reason, 'cubes');
});

test('engel kenarında duran oyuncu portalı en yakın geçerli karoya kurar', () => {
  const p = player({ cubes: 60, pos: { x: 0, z: 0 } });
  const res = placePortal([], p, neon);
  assert.equal(res.ok, true);
  assert.ok(Math.hypot(res.portal.x, res.portal.z) > 0, 'portal engelin içine kurulmamalı');
});
