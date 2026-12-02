// Günlük görevler, gün serisi ve sonsuz ödül kademeleri (v1.9.13).
// Saf fonksiyonlar: depolama/UI yok; `day` anahtarı dışarıdan verilir.
//
// Seri kuralları (TikTok serisi gibi): her gün üç görev biterse seri 1 artar.
// Seri sınırsızdır; her 7 günde bir yeni kademe (rütbe + renk) açılır ve bu
// sonsuza kadar devam eder. Kademe rengi seriden türetilir, sabit liste yok.

export const DAILY_COUNT = 3;
export const TIER_DAYS = 7;

export const QUESTS = [
  { id: 'mine40', kind: 'mine', target: 40, label: '40 küp kaz' },
  { id: 'mine80', kind: 'mine', target: 80, label: '80 küp kaz' },
  { id: 'kills3', kind: 'kill', target: 3, label: '3 rakip devir' },
  { id: 'win1', kind: 'win', target: 1, label: '1 maç kazan' },
  { id: 'crafts2', kind: 'craft', target: 2, label: '2 silah üret' }
];

// İlk günlerin sabit ödülleri (kademelerden ayrı, 1/2/3. gün).
export const UNLOCKS = [
  { streak: 1, color: '#00fff0', name: 'Neon Turkuaz' },
  { streak: 2, color: '#ff00e6', name: 'Neon Magenta' },
  { streak: 3, color: '#faff00', name: 'Asit Sarısı' }
];

// Kademe adları; liste bitince "Efsane Lv.N" olarak sonsuza devam eder.
const TIER_NAMES = [
  'Kıvılcım', 'Alev', 'Kor', 'Meşale', 'Şimşek',
  'Fırtına', 'Kasırga', 'Volkan', 'Güneş', 'Süpernova'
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
// Aynı gün ikinci kez çağrılırsa seri artmaz.
export function completeDaily(state) {
  if (!allDone(state) || state.lastDone === state.day) return { state, completed: false };
  const streak = state.lastDone === prevDayKey(state.day) ? (state.streak || 0) + 1 : 1;
  return {
    completed: true,
    state: { ...state, lastDone: state.day, streak, best: Math.max(state.best || 0, streak) }
  };
}

// ---------------------------------------------------------------- kademeler
function hslToHex(h, s, l) {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (x) => Math.round(255 * x).toString(16).padStart(2, '0');
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

// Kademe numarası: 7 gün = 1. kademe. Sınırsız.
export function tierFor(streak = 0) {
  return Math.floor(Math.max(0, Number(streak) || 0) / TIER_DAYS);
}

export function tierName(tier = 0) {
  const t = Math.max(0, Number(tier) || 0);
  if (t <= 0) return 'Yeni';
  if (t <= TIER_NAMES.length) return TIER_NAMES[t - 1];
  return `Efsane Lv.${t - TIER_NAMES.length}`;
}

// Her kademenin kendine ait rengi: 47° adımlarla dönen ton, 360 kademe
// boyunca tekrar etmez; sonrasında da döngü sürer (sonsuz seri).
export function tierColor(tier = 0) {
  const t = Math.max(1, Number(tier) || 1);
  return hslToHex((t * 47 + 190) % 360, 92, 58);
}

// Prestij: 10. kademeden (70 gün) sonra açılan özel etiket.
export function prestigeFor(streak = 0) {
  const tier = tierFor(streak);
  const prestige = tier >= 10;
  return {
    prestige,
    label: prestige ? `Prestij ${tier - 9}` : null,
    color: prestige ? tierColor(tier) : null
  };
}

// Menü kartı için özet: kademe, sonraki kademeye kalan gün ve doluluk.
export function streakInfo(streak = 0) {
  const s = Math.max(0, Number(streak) || 0);
  const tier = tierFor(s);
  const daysInto = s - tier * TIER_DAYS;
  const remain = s === 0 ? TIER_DAYS : TIER_DAYS - daysInto;
  return {
    streak: s,
    tier,
    name: tierName(tier),
    color: tier === 0 ? null : tierColor(tier),
    daysInto,
    toNext: remain,
    nextTier: tier + 1,
    nextName: tierName(tier + 1),
    nextColor: tierColor(tier + 1),
    progress: s === 0 ? 0 : daysInto / TIER_DAYS
  };
}

// Açılan tüm renkler: 1/2/3. gün sabitleri + kazanılan kademe renkleri.
export function unlockedFor(streak = 0) {
  const s = Math.max(0, Number(streak) || 0);
  const out = UNLOCKS.filter((u) => s >= u.streak).map((u) => u.color);
  const tier = tierFor(s);
  for (let t = 1; t <= tier; t++) out.push(tierColor(t));
  return out;
}

// En yeni `n` kademe rengi (menüde kalabalık yapmamak için).
export function recentTierColors(streak = 0, n = 3) {
  const tier = tierFor(streak);
  const out = [];
  for (let t = tier; t >= 1 && out.length < n; t--) out.unshift(tierColor(t));
  return out;
}

// Ödül paneli: kazanılanlar + önümüzdeki kademeler.
export function rewardTiers(streak = 0, ahead = 6) {
  const s = Math.max(0, Number(streak) || 0);
  const tier = tierFor(s);
  const last = Math.max(tier + ahead, 6);
  const list = [];
  for (let t = 1; t <= last; t++) {
    list.push({
      tier: t,
      name: tierName(t),
      color: tierColor(t),
      days: t * TIER_DAYS,
      unlocked: tier >= t
    });
  }
  return list;
}
