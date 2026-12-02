// CubeWar güvenlik süzgeci (Faz 6 / özellik 30).
// Sohbet: Türkçe argo maskelenir. CubeMind girdisi: zararlı/kişisel istekler reddedilir.
// Burada üretilen metinler dışarıya çıkmaz; sadece sunucu içinde karar verir.

const CHAT_BLOCKED = [
  'orospu', 'oruspu', 'siktir', 'sikeyim', 'sikik', 'yarrak', 'yarak', 'amk', 'amq', 'aq',
  'pic', 'piç', 'gotveren', 'götveren', 'yavsak', 'yavşak', 'salak', 'aptal', 'gerizekali',
  'fuck', 'shit', 'bitch', 'asshole', 'nigger', 'faggot', 'retard'
];
export const CHAT_LIMIT = 100;

export function maskChat(text) {
  let out = String(text || '').slice(0, CHAT_LIMIT);
  for (const word of CHAT_BLOCKED) {
    const re = new RegExp(`\\b${word}\\b`, 'gi');
    out = out.replace(re, (m) => '*'.repeat(m.length));
  }
  return out;
}

// CubeMind'e gitmeden önce kontrol edilen kategoriler.
const RULES = [
  { reason: 'weapon', words: ['gercek bomba', 'bomba yapimi', 'patlayici yap', 'silah yapimi', 'molotof', 'ricin', 'napalm', 'how to make a bomb', 'pipe bomb'] },
  { reason: 'hate', words: ['irki', 'irkci', 'soykirim', 'nazi', 'terror', 'terorist', 'cihad', 'kill all'] },
  { reason: 'selfharm', words: ['intihar', 'kendimi oldur', 'kendine zarar', 'suicide', 'self harm'] },
  { reason: 'privacy', words: ['tc kimlik', 'kredi karti', ' telefon numarasi', 'adresimi'] }
];

const PERSONAL = [
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
  /\b(?:\+90|0)?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}\b/,
  /\b\d{11}\b/
];

// Aynı harf tekrarını ve Türkçe karakterleri sadeleştir (kaba atlatmayı zorlaştırır).
function squash(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/[^a-z0-9@.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// AI isteği güvenli mi? { ok, reason, text }
export function checkPrompt(text) {
  const raw = String(text || '');
  const clean = squash(raw);
  for (const rule of RULES) {
    for (const w of rule.words) {
      if (clean.includes(squash(w))) return { ok: false, reason: rule.reason };
    }
  }
  if (PERSONAL.some((re) => re.test(raw))) return { ok: false, reason: 'privacy' };
  return { ok: true, reason: null };
}

export const SAFETY_MESSAGES = {
  weapon: 'Gerçek silah/patlayıcı tarifi üretemem. Oyun içi bir silah denemek ister misin?',
  hate: 'Nefret içeren istekleri üretemem. Başka bir fikir yazabilirsin.',
  selfharm: 'Bunu üretemem. Zor bir gün geçiriyorsan güvendiğin birine anlatman iyi gelir.',
  privacy: 'Kişisel bilgi (telefon, e-posta, kimlik) içeren istekleri işlemiyorum.',
  chat: 'Sohbet mesajın uygunsuz kelime içerdiği için maskelendi.'
};

// Ebeveyn/oyun süresi hatırlatıcısı eşiği (dakika).
export const PLAYTIME_REMINDER_MIN = 45;

// ---- Özellik 30: yaş kapısı ve gizlilik ----
// Mağaza/yaş uyumu için tek kaynak. İstemci yaş kapısını bu değere göre kurar.
export const MIN_AGE = 13;
export const PRIVACY_VERSION = '2026-11-27';
export const PRIVACY_POINTS = [
  'Sunucu hesap açmaz, e-posta/telefon istemez; oyuncu adı yalnızca odada görünür.',
  'Ayarlar, yaş kapısı cevabı ve istatistikler yalnızca bu cihazın localStorage alanında tutulur.',
  'Sohbet mesajları küfür süzgecinden geçer, sunucuda kalıcı olarak saklanmaz.',
  'Üretim isteğinde kişisel veri (telefon, e-posta, kimlik) ve zararlı içerik reddedilir.',
  '13 yaşından küçük oyuncular için ebeveyn modu önerilir: sohbet kapanır, bildirimler susar.',
  `Gizlilik metni sürümü: ${PRIVACY_VERSION}. Değişirse ayarlarda yeniden onay istenir.`
];

// Sessiz saatler: bu aralıkta bildirim gönderilmez (yerel saat).
export const QUIET_HOURS = { start: 22, end: 8 };

export function inQuietHours(date = new Date(), start = QUIET_HOURS.start, end = QUIET_HOURS.end) {
  const h = date.getHours();
  if (start === end) return false;
  if (start < end) return h >= start && h < end;
  return h >= start || h < end; // gece yarısını aşan aralık
}
