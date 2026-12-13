import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, extractTerms } from '../src/analyze.js';

const job = 'مطلوب مطور واجهات أمامية. المتطلبات: JavaScript و React و Git.';

test('full overlap scores 100', () => {
  const cv = 'JavaScript React Git';
  assert.equal(analyze(cv, 'JavaScript React Git').score, 100);
});

test('no overlap scores 0 and lists the job terms as missing', () => {
  const result = analyze('أحب الطبخ والسفر', job);
  assert.equal(result.score, 0);
  const missing = result.missing.map((entry) => entry.term.toLowerCase());
  assert.ok(missing.includes('react'));
  assert.ok(missing.includes('git'));
});

test('partial overlap is scored between 0 and 100', () => {
  const result = analyze('أعمل بـ JavaScript فقط', job);
  assert.ok(result.score > 0 && result.score < 100, `score was ${result.score}`);
});

test('diacritics, case and alef forms do not affect matching', () => {
  const result = analyze('أَحْمَد يعمل بـ React', 'مطلوب احمد خبير في react');
  const matched = result.matched.map((entry) => entry.term);
  assert.ok(matched.includes('احمد'));
  assert.ok(matched.includes('react'));
  assert.ok(result.missing.map((entry) => entry.term).includes('خبير'));
});

test('stopwords and numbers are ignored', () => {
  const terms = extractTerms('من في على 2026 و JavaScript');
  assert.deepEqual([...terms.keys()], ['javascript']);
});

test('each term keeps the surface form the writer used', () => {
  const terms = extractTerms('البيانات بيانات بيانات');
  const entry = [...terms.values()][0];
  assert.equal(entry.count, 3);
  assert.equal(entry.display, 'بيانات');
});

test('terms repeated in the job post weigh more', () => {
  const heavy = 'API API API تصميم';
  const withApi = analyze('خبرة في API', heavy).score;
  const withDesign = analyze('خبرة في تصميم', heavy).score;
  assert.ok(withApi > withDesign, `${withApi} should beat ${withDesign}`);
});

test('an empty job post scores 0 instead of dividing by zero', () => {
  const result = analyze('أي كلام', '');
  assert.equal(result.score, 0);
  assert.deepEqual(result.missing, []);
});

test('reports word and term counts', () => {
  const result = analyze('JavaScript React Git', 'JavaScript React Git');
  assert.equal(result.stats.jobTerms, 3);
  assert.equal(result.stats.cvTerms, 3);
  assert.equal(result.stats.jobWords, 3);
});
