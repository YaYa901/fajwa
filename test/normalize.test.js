import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeArabic, normalizeText, stem, tokenize } from '../src/normalize.js';

test('removes Arabic diacritics', () => {
  assert.equal(normalizeArabic('مُحَمَّد'), 'محمد');
});

test('unifies alef, alef maqsura, ta marbuta and hamza carriers', () => {
  assert.equal(normalizeArabic('إدارة'), 'اداره');
  assert.equal(normalizeArabic('أحمد'), 'احمد');
  assert.equal(normalizeArabic('مصطفى'), 'مصطفي');
  assert.equal(normalizeArabic('مسؤول'), 'مسوول');
});

test('removes tatweel', () => {
  assert.equal(normalizeArabic('مـشـروع'), 'مشروع');
});

test('lowercases Latin text', () => {
  assert.equal(normalizeText('Frontend DEVELOPER'), 'frontend developer');
});

test('tokenize splits on punctuation and keeps mixed scripts', () => {
  assert.deepEqual(tokenize('HTML, CSS و JavaScript!'), ['html', 'css', 'و', 'javascript']);
  assert.deepEqual(tokenize('React.js + API'), ['react', 'js', 'api']);
});

test('tokenize tolerates non-string input', () => {
  assert.deepEqual(tokenize(undefined), []);
  assert.deepEqual(tokenize(null), []);
});

test('light stemming strips one prefix and one suffix', () => {
  assert.equal(stem('البيانات'), 'بيان');
  assert.equal(stem('والمشاريع'), 'مشاريع');
});

test('stemming leaves short and non-Arabic words alone', () => {
  assert.equal(stem('تطوير'), 'تطوير');
  assert.equal(stem('git'), 'git');
  assert.equal(stem('developers'), 'developer');
});
