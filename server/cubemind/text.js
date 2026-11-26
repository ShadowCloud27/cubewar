// CubeMind metin normalizasyonu.
// Amaç: Türkçe/İngilizce, yazım hatası ve argo toleransı; hiçbir zaman
// kullanıcı metnini kod olarak yorumlamamak.

const TR_FOLD = {
  ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', İ: 'i', ö: 'o', Ö: 'o',
  ş: 's', Ş: 's', ü: 'u', Ü: 'u', â: 'a', Â: 'a', î: 'i', Î: 'i',
  û: 'u', Û: 'u'
};

export function fold(input) {
  return String(input ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[çÇğĞıİöÖşŞüÜâÂîÎûÛ]/g, (ch) => TR_FOLD[ch] || ch)
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokens(input) {
  const text = fold(input);
  return text ? text.split(' ') : [];
}

export function hasPhrase(text, phrase) {
  const needle = fold(phrase);
  if (!needle) return false;
  return (` ${fold(text)} `).includes(` ${needle} `);
}

export function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function matchedPhrase(text, phrase) {
  const needle = fold(phrase);
  if (!needle) return false;
  return new RegExp(`(^| )${escapeRegExp(needle)}($| )`).test(fold(text));
}

// Kısa Levenshtein: yazım hatalarını (minigunn, lazerr, tufeek) tolere eder.
export function levenshtein(a, b, max = 2) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = row;
  }
  return prev[b.length];
}

export function fuzzyHasToken(text, word) {
  const needle = fold(word);
  // Kısa kelimelerde yazım toleransı yok: "ender" -> "ejder" gibi yanlış
  // eşleşmeleri önler. En az 5 harfli anahtar + 6 harfli yazılmış kelimede
  // 1-2 harflik hata tolere edilir (lazerr, tufeek, minigunn).
  if (needle.length < 5) return matchedPhrase(text, needle);
  return text.split(' ').some((token) => {
    if (token === needle) return true;
    if (token.length < 6) return false;
    const max = needle.length >= 7 ? 2 : 1;
    return levenshtein(token, needle, max) <= max;
  });
}

export function titleize(input, max = 30) {
  const words = String(input ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, 7);
  const title = words
    .map((word) => word.charAt(0).toLocaleUpperCase('tr') + word.slice(1).toLocaleLowerCase('tr'))
    .join(' ');
  return (title || 'Gizemli Küp').slice(0, max);
}

export function stableHash(input) {
  let h = 2166136261;
  const text = String(input ?? '');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function clamp(value, min, max) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
}

export function roundTo(value, step = 1) {
  const n = Number(value);
  return Math.round(n / step) * step;
}

export function jsonClone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}
