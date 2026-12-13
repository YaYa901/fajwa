import { rawTokens, tokenize, stem, normalizeText, displayForm } from './normalize.js';
import { STOPWORDS } from './stopwords.js';

/**
 * Count meaningful terms in a piece of text, keyed by their stem.
 *
 * Each entry keeps the most frequent surface form so the UI can show the word
 * the reader actually wrote ("البيانات") instead of the internal stem ("بيان").
 * Numbers and one-letter fragments are dropped: they are noise here.
 */
export function extractTerms(text) {
  const byStem = new Map();

  for (const raw of rawTokens(text)) {
    const token = normalizeText(raw);
    if (token.length < 2) continue;
    if (/^\d+$/.test(token)) continue;
    if (STOPWORDS.has(token)) continue;

    const key = stem(token);
    if (key.length < 2 || STOPWORDS.has(key)) continue;

    const shown = displayForm(raw);
    const forms = byStem.get(key) ?? new Map();
    forms.set(shown, (forms.get(shown) ?? 0) + 1);
    byStem.set(key, forms);
  }

  const stats = new Map();
  for (const [key, forms] of byStem) {
    let count = 0;
    let display = '';
    let best = 0;
    for (const [token, seen] of forms) {
      count += seen;
      if (seen > best) {
        best = seen;
        display = token;
      }
    }
    stats.set(key, { count, display });
  }
  return stats;
}

function sortByWeight(entries) {
  return entries.sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));
}

function toEntry(key, info) {
  return { term: info.display, key, count: info.count };
}

/**
 * Compare a CV against a job post.
 *
 * The score is weighted by how often the job post repeats a term: a word used
 * three times in the ad is worth more than a word used once. It measures
 * keyword overlap only - it is not an ATS score and it does not judge the CV.
 */
export function analyze(cvText, jobText) {
  const jobTerms = extractTerms(jobText);
  const cvTerms = extractTerms(cvText);

  const matched = [];
  const missing = [];
  const cvOnly = [];
  let jobWeight = 0;
  let matchedWeight = 0;

  for (const [key, info] of jobTerms) {
    jobWeight += info.count;
    if (cvTerms.has(key)) {
      matchedWeight += info.count;
      matched.push({ ...toEntry(key, info), cvCount: cvTerms.get(key).count });
    } else {
      missing.push(toEntry(key, info));
    }
  }

  for (const [key, info] of cvTerms) {
    if (!jobTerms.has(key)) cvOnly.push(toEntry(key, info));
  }

  return {
    score: jobWeight === 0 ? 0 : Math.round((matchedWeight / jobWeight) * 100),
    matched: sortByWeight(matched),
    missing: sortByWeight(missing),
    cvOnly: sortByWeight(cvOnly),
    stats: {
      jobWords: tokenize(jobText).length,
      cvWords: tokenize(cvText).length,
      jobTerms: jobTerms.size,
      cvTerms: cvTerms.size,
    },
  };
}
