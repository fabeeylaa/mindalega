import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectJournalRisk, detectScreeningRisk, makeExcerpt, normalizeText } from './risk.js';

test('normalizeText merapatkan huruf berulang dan tanda baca', () => {
  assert.equal(normalizeText('Pengen MATIII aja!!!'), 'pengen mati aja');
});

test('jurnal dengan frasa krisis ditandai krisis', () => {
  for (const text of [
    'aku pengen mati aja rasanya',
    'kepikiran bunuh diri semalam',
    'udah gak kuat hidup lagi',
    'tadi aku nyakitin diri sendiri',
    'mau mengakhiri hidup',
    'Lebih baik aku mati',
  ]) {
    const r = detectJournalRisk(text);
    assert.ok(r, `harus terdeteksi: ${text}`);
    assert.equal(r.level, 'krisis');
    assert.equal(r.source, 'jurnal');
  }
});

test('jurnal biasa tidak ditandai', () => {
  for (const text of [
    'Dark chocolate kayaknya enak',
    'lampunya mati pas presentasi, deg-degan banget',
    'capek banget sama tugas kampus',
    'hidup sehat itu penting',
  ]) {
    assert.equal(detectJournalRisk(text), null, `tidak boleh terdeteksi: ${text}`);
  }
});

test('penilaian AI urgentSupport menjadi risiko tinggi', () => {
  const r = detectJournalRisk('napasku sesak dan aku panik banget', true);
  assert.equal(r?.level, 'tinggi');
});

test('skrining: skor di bawah 15 aman, 15+ tinggi, semua maksimal krisis', () => {
  assert.equal(detectScreeningRisk([2, 2, 2, 2, 2, 2, 2], 14), null);
  assert.equal(detectScreeningRisk([3, 3, 2, 2, 2, 2, 2], 16)?.level, 'tinggi');
  assert.equal(detectScreeningRisk([3, 3, 3, 3, 3, 3, 3], 21)?.level, 'krisis');
});

test('makeExcerpt memotong teks panjang', () => {
  const out = makeExcerpt('a'.repeat(300), 50);
  assert.equal(out.length, 50);
  assert.ok(out.endsWith('…'));
});
