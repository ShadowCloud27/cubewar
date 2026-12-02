// Günlük görevler ve gün serisi (v1.9.12).
// Saf fonksiyonlar: depolama/UI yok. Sadece verilen `day` anahtarına göre
// hesaplar; böylece test edilebilir. Kalıcılık çağıran taraftadır (localStorage).
//
// Kural: her gün havuzdan 3 görev seçilir (güne göre deterministik). Hepsi
// bitince o gün "tamamlanmış" sayılır; dün de tamamlandıysa seri artar, arada
// gün atlandıysa seri 1'e döner. Seri eşikleri yeni renkleri açar.

export const DAILY_COUNT = 3;

export const QUESTS = [
  { id: 'mine40', kind: 'mine', target: 40, label: '40 küp kaz' },
  { id: 'mine80', kind: 'mine', target: 80, label: '80 küp kaz' },
  { id: 'kills3', kind: 'kill', target: 3, label: '3 rakip devir' },
  { id: 'win1', kind: 'win', target: 1, label: '1 maç kazan' },
  { id: 'crafts2', kind: 'craft', target: 2, label: '2 silah üret' }
];

// Seri eşikleri: kilitli renkler. Renkler COLOR_CHOICES'da yok, ayrı gelir.
export const UNLOCKS = [
  { streak: 1, color: '#00fff0', name: 'Neon Turkuaz' },
  { streak: 3, color: '#ff00e6', name: 'Neon Magenta' },
  { streak: 7, color: '#faff00', name: 'Asit Sarısı' }
];

const pad = (n) => String(n).padStart(2, '0');

// Yerel gün anahtarı: YYYY-MM-DD (kullanıcının saat diliminde).
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Bir gün öncesinin anahtarı (ay/yıl sınırları dahil).
export function prevDayKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - 1);
  return dayKey(dt);
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Aynı gün herkeste aynı 3 görev: tarihten tohumlanan deterministik seçim.
export function pickQuestIds(key) {
  const pool = QUESTS.map((q) => q.id);
  let seed = hash(String(key));
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, DAILY_COUNT);
}

export function createDay(key) {
  const quests = pickQuestIds(key).map((id) => {
    const def = QUESTS.find((q) => q.id === id);
    return { id: def.id, kind: def.kind, label: def.label, target: def.target, progress: 0, done: false };
  });
  return { day: key, streak: 0, best: 0, lastDone: '', quests };
}

// Kayıtlı durumu bugüne uyarlar: gün değiştiyse görevler sıfırlanır,
// seri yalnız dün tamamlandıysa korunur.
export function normalize(saved, key) {
  const fresh = createDay(key);
  if (!saved || saved.day !== key) {
    const keepStreak = saved && saved.lastDone === prevDayKey(key);
    return { ...fresh, streak: keepStreak ? saved.streak || 0 : 0, best: saved?.best || 0, lastDone: saved?.lastDone || '' };
  }
  const quests = fresh.quests.map((q) => {
    const old = (saved.quests || []).find((o) => o.id === q.id);
    if (!old) return q;
    const progress = Math.max(0, Math.min(q.target, Number(old.progress) || 0));
    return { ...q, progress, done: progress >= q.target };
  });
  return {
    day: key,
    streak: Math.max(0, Number(saved.streak) || 0),
    best: Math.max(0, Number(saved.best) || 0),
    lastDone: saved.lastDone || '',
    quests
  };
}

// İlerleme ekler. Girdi mutasyona uğramaz; yeni durum döner.
export function addProgress(state, kind, amount = 1) {
  if (!state || !Array.isArray(state.quests) || !(amount > 0)) return { state, changed: false };
  let changed = false;
  const quests = state.quests.map((q) => {
    if (q.kind !== kind || q.done) return q;
    const progress = Math.min(q.target, q.progress + amount);
    if (progress === q.progress) return q;
    changed = true;
    return { ...q, progress, done: progress >= q.target };
  });
  return { state: changed ? { ...state, quests } : state, changed };
}

export function doneCount(state) {
  return (state?.quests || []).filter((q) => q.done).length;
}

export function allDone(state) {
  const quests = state?.quests || [];
  return quests.length > 0 && quests.every((q) => q.done);
}

// Günü tamamlar: seri dünkü tamamlamanın üstüne biner.
export function completeDaily(state) {
  if (!allDone(state) || state.lastDone === state.day) return { state, completed: false };
  const streak = state.lastDone === prevDayKey(state.day) ? (state.streak || 0) + 1 : 1;
  return {
    completed: true,
    state: { ...state, lastDone: state.day, streak, best: Math.max(state.best || 0, streak) }
  };
}

export function unlockedFor(streak = 0) {
  return UNLOCKS.filter((u) => streak >= u.streak).map((u) => u.color);
}

export function questsLeft(state) {
  return DAILY_COUNT - doneCount(state);
}
