// Text normalisation and light stemming for Arabic + English job text.
// Everything here is pure: same input, same output, no state.

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;
const INVISIBLES = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

// Arabic letters are written several ways. Collapse them so "إدارة" and "اداره"
// are the same term.
// Strip marks that never change meaning but do change the bytes.
export function stripMarks(text) {
  return text.replace(ARABIC_DIACRITICS, '').replace(TATWEEL, '').replace(INVISIBLES, ' ');
}

export function normalizeArabic(text) {
  return stripMarks(text)
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627') // آ أ إ ٱ -> ا
    .replace(/\u0649/g, '\u064A') // ى -> ي
    .replace(/\u0629/g, '\u0647') // ة -> ه
    .replace(/\u0624/g, '\u0648') // ؤ -> و
    .replace(/\u0626/g, '\u064A'); // ئ -> ي
}

export function normalizeText(text) {
  if (typeof text !== 'string') return '';
  return normalizeArabic(text).replace(INVISIBLES, ' ').toLowerCase();
}

const PREFIXES = ['وال', 'بال', 'كال', 'فال', 'لل', 'ال'];
const SUFFIXES = ['اتها', 'اتهم', 'يتها', 'ونها', 'انها', 'ات', 'ون', 'ين', 'ان', 'ها', 'هم', 'هن', 'كم', 'نا', 'يه', 'ية', 'ه', 'ي'];

function isArabic(word) {
  return /[\u0600-\u06FF]/.test(word);
}

// Deliberately light: strip one common prefix and one common suffix, and never
// leave a stem shorter than 3 letters. Over-stemming would create fake matches,
// which is worse than missing one.
export function stem(word) {
  if (!isArabic(word)) {
    if (word.length > 4 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
    return word;
  }
  let stemmed = word;
  for (const prefix of PREFIXES) {
    if (stemmed.startsWith(prefix) && stemmed.length - prefix.length >= 3) {
      stemmed = stemmed.slice(prefix.length);
      break;
    }
  }
  for (const suffix of SUFFIXES) {
    if (stemmed.endsWith(suffix) && stemmed.length - suffix.length >= 3) {
      stemmed = stemmed.slice(0, -suffix.length);
      break;
    }
  }
  return stemmed;
}

// The words as the writer typed them, before any normalisation. Marks are
// stripped first: a combining diacritic would otherwise split a word in two.
export function rawTokens(text) {
  if (typeof text !== 'string') return [];
  return stripMarks(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

export function tokenize(text) {
  return rawTokens(text).map(normalizeText).filter(Boolean);
}

// What the interface shows: the word as typed, minus diacritics and tatweel.
export function displayForm(raw) {
  return raw.trim();
}
