import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_COUNT,
  TIER_DAYS,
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
  doneCount,
  tierFor,
  tierName,
  tierColor,
  streakInfo,
  recentTierColors,
  rewardTiers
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

test('ilk gün ödülleri seriyle sırayla açılır', () => {
  assert.deepEqual(unlockedFor(0), []);
  assert.deepEqual(unlockedFor(1), [UNLOCKS[0].color]);
  assert.deepEqual(unlockedFor(2), UNLOCKS.slice(0, 2).map((u) => u.color));
  assert.ok(unlockedFor(6).includes(UNLOCKS[2].color));
});

test('tamamlanma sayısı ve allDone tutarlı', () => {
  const d = createDay('2026-12-02');
  assert.equal(doneCount(d), 0);
  assert.equal(allDone(d), false);
  const full = { ...d, quests: d.quests.map((q) => ({ ...q, progress: q.target, done: true })) };
  assert.equal(doneCount(full), DAILY_COUNT);
  assert.equal(allDone(full), true);
});

test('kademe her 7 günde bir artar ve sınırsızdır', () => {
  assert.equal(TIER_DAYS, 7);
  assert.equal(tierFor(0), 0);
  assert.equal(tierFor(6), 0);
  assert.equal(tierFor(7), 1);
  assert.equal(tierFor(13), 1);
  assert.equal(tierFor(14), 2);
  assert.equal(tierFor(70), 10);
  assert.equal(tierFor(700), 100);
  assert.equal(tierFor(TIER_DAYS * 1000), 1000);
});

test('kademe adları liste bitince sonsuza devam eder', () => {
  assert.equal(tierName(0), 'Yeni');
  assert.equal(tierName(1), 'Kıvılcım');
  assert.equal(tierName(10), 'Süpernova');
  assert.match(tierName(11), /Efsane/);
  assert.match(tierName(250), /Efsane/);
  assert.notEqual(tierName(11), tierName(12));
});

test('kademe rengi geçerli hex ve kademeler arası farklı', () => {
  const seen = new Set();
  for (let t = 1; t <= 60; t++) {
    const c = tierColor(t);
    assert.match(c, /^#[0-9a-f]{6}$/i);
    seen.add(c.toLowerCase());
  }
  assert.equal(seen.size, 60);
  assert.equal(tierColor(3), tierColor(3));
});

test('streakInfo sonraki kademeye kalanı ve doluluğu verir', () => {
  const zero = streakInfo(0);
  assert.equal(zero.tier, 0);
  assert.equal(zero.toNext, TIER_DAYS);
  assert.equal(zero.progress, 0);
  assert.equal(zero.nextName, 'Kıvılcım');

  const first = streakInfo(7);
  assert.equal(first.tier, 1);
  assert.equal(first.toNext, 7);
  assert.equal(first.progress, 0);
  assert.equal(first.name, 'Kıvılcım');

  const mid = streakInfo(10);
  assert.equal(mid.tier, 1);
  assert.equal(mid.daysInto, 3);
  assert.equal(mid.toNext, 4);
  assert.ok(mid.progress > 0.4 && mid.progress < 0.5);
});

test('açılan renkler kademeyle birlikte büyür', () => {
  assert.ok(unlockedFor(7).includes(tierColor(1)));
  assert.equal(unlockedFor(6).includes(tierColor(1)), false);
  assert.equal(unlockedFor(14).includes(tierColor(2)), true);
  assert.ok(unlockedFor(700).length >= 100);
});

test('son kademe renkleri en fazla istenen sayıda döner', () => {
  assert.deepEqual(recentTierColors(0), []);
  assert.deepEqual(recentTierColors(7), [tierColor(1)]);
  assert.deepEqual(recentTierColors(21), [tierColor(1), tierColor(2), tierColor(3)]);
  assert.deepEqual(recentTierColors(700, 2), [tierColor(99), tierColor(100)]);
});

test('ödül listesi kazanılanları ve önümüzdekileri işaretler', () => {
  const list = rewardTiers(14, 3);
  // En az ilk 6 kademe her zaman listelenir (yeni oyuncuda da ödüller görünsün).
  assert.equal(list.length, 6);
  assert.deepEqual(list.map((r) => r.unlocked), [true, true, false, false, false, false]);
  assert.equal(list[0].days, 7);
  assert.equal(list[5].tier, 6);

  const far = rewardTiers(70, 2);
  assert.equal(far.length, 12);
  assert.equal(far.filter((r) => r.unlocked).length, 10);
});
