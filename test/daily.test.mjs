import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_COUNT,
  UNLOCKS,
  dayKey,
  prevDayKey,
  pickQuestIds,
  createDay,
  normalize,
  addProgress,
  allDone,
  completeDaily,
  unlockedFor,
  doneCount
} from '../public/js/daily.js';

test('dayKey yerel tarihi YYYY-MM-DD yazar', () => {
  assert.equal(dayKey(new Date(2026, 11, 2)), '2026-12-02');
  assert.equal(dayKey(new Date(2026, 0, 9)), '2026-01-09');
});

test('prevDayKey ay ve yıl sınırını doğru geçer', () => {
  assert.equal(prevDayKey('2026-12-01'), '2026-11-30');
  assert.equal(prevDayKey('2026-01-01'), '2025-12-31');
  assert.equal(prevDayKey('2026-03-01'), '2026-02-28');
});

test('aynı gün aynı 3 görev seçilir, farklı gün farklı dağılım verir', () => {
  const a = pickQuestIds('2026-12-02');
  const b = pickQuestIds('2026-12-02');
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, DAILY_COUNT);
  const days = new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((k) => pickQuestIds(k).join(',')));
  assert.ok(days.size > 1);
});

test('yeni gün 3 görev ve sıfır ilerleme üretir', () => {
  const d = createDay('2026-12-02');
  assert.equal(d.quests.length, DAILY_COUNT);
  assert.ok(d.quests.every((q) => q.progress === 0 && q.done === false));
  assert.equal(d.streak, 0);
});

test('ilerleme hedefte durur, görev tamamlanır', () => {
  let d = createDay('2026-12-02');
  const mine = d.quests.find((q) => q.kind === 'mine');
  if (!mine) return; // bugünkü seçimde madencilik görevi yoksa atla
  const r1 = addProgress(d, 'mine', 10);
  assert.equal(r1.changed, true);
  const r2 = addProgress(r1.state, 'mine', 9999);
  const q = r2.state.quests.find((x) => x.id === mine.id);
  assert.equal(q.progress, mine.target);
  assert.equal(q.done, true);
  assert.equal(addProgress(r2.state, 'mine', 5).changed, false);
});

test('gün değişince görevler sıfırlanır, dün bitmişse seri korunur', () => {
  let d = createDay('2026-12-01');
  d.quests = d.quests.map((q) => ({ ...q, progress: q.target, done: true }));
  const done = completeDaily(d);
  assert.equal(done.completed, true);
  assert.equal(done.state.streak, 1);

  const nextDay = normalize(done.state, '2026-12-02');
  assert.equal(nextDay.streak, 1);
  assert.equal(nextDay.quests.every((q) => q.progress === 0), true);
});

test('arada gün atlanırsa seri sıfırlanır', () => {
  let d = createDay('2026-12-01');
  d.quests = d.quests.map((q) => ({ ...q, progress: q.target, done: true }));
  const done = completeDaily(d);
  const later = normalize(done.state, '2026-12-05');
  assert.equal(later.streak, 0);
  assert.equal(later.best, 1);
});

test('günü iki kez tamamlamak seriyi iki kez artırmaz', () => {
  let d = createDay('2026-12-02');
  d.quests = d.quests.map((q) => ({ ...q, progress: q.target, done: true }));
  const first = completeDaily(d);
  assert.equal(first.completed, true);
  assert.equal(first.state.streak, 1);
  const second = completeDaily(first.state);
  assert.equal(second.completed, false);
  assert.equal(second.state.streak, 1);
});

test('seri eşikleri renkleri sırayla açar', () => {
  assert.deepEqual(unlockedFor(0), []);
  assert.deepEqual(unlockedFor(1), [UNLOCKS[0].color]);
  assert.deepEqual(unlockedFor(3), UNLOCKS.slice(0, 2).map((u) => u.color));
  assert.equal(unlockedFor(30).length, UNLOCKS.length);
});

test('tamamlanma sayısı ve allDone tutarlı', () => {
  const d = createDay('2026-12-02');
  assert.equal(doneCount(d), 0);
  assert.equal(allDone(d), false);
  const full = { ...d, quests: d.quests.map((q) => ({ ...q, progress: q.target, done: true })) };
  assert.equal(doneCount(full), DAILY_COUNT);
  assert.equal(allDone(full), true);
});
