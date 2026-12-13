import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.GEMINI_API_KEY = 'kunci-tes';
process.env.GEMINI_MODELS = 'tes-flash-lite,tes-flash';
process.env.GEMINI_MODEL = '';
const { __setGeminiCallerForTest, generateJournalReply, initialThinking } = await import('./gemini.js');

const input = { message: 'capek banget', currentMood: null, history: [] };
const ok = JSON.stringify({ reply: 'Aku dengerin kamu.', suggestPsychologist: false, urgentSupport: false, followUpChips: ['a'] });

test('model yang menolak MINIMAL dicoba ulang dengan LOW, lalu levelnya diingat', async () => {
  const calls: string[] = [];
  __setGeminiCallerForTest(async (model, _p, thinking) => {
    calls.push(`${model}:${thinking}`);
    if (model === 'tes-flash-lite') throw new Error('503 UNAVAILABLE overloaded');
    if (thinking === 'minimal') throw new Error('{"error":{"code":400,"message":"Thinking level MINIMAL is not supported for this model."}}');
    return ok;
  });
  // tes-flash bukan flash-lite, jadi mulai dari LOW: langsung berhasil.
  const r1 = await generateJournalReply(input);
  assert.equal(r1.reply, 'Aku dengerin kamu.');
  assert.deepEqual(calls, ['tes-flash-lite:minimal', 'tes-flash:low']);
});

test('model yang menolak semua level thinking akhirnya dipanggil tanpa thinkingConfig', async () => {
  const calls: string[] = [];
  __setGeminiCallerForTest(async (model, _p, thinking) => {
    calls.push(`${model}:${thinking}`);
    if (model === 'tes-flash-lite' && thinking !== 'tanpa') throw new Error('400 INVALID_ARGUMENT: Thinking level is not supported for this model');
    return ok;
  });
  await generateJournalReply(input);
  assert.deepEqual(calls, ['tes-flash-lite:minimal', 'tes-flash-lite:low', 'tes-flash-lite:tanpa']);
  // Pesan berikutnya langsung memakai level yang berhasil (tidak mengulang dari MINIMAL).
  calls.length = 0;
  await generateJournalReply(input);
  assert.deepEqual(calls, ['tes-flash-lite:tanpa']);
  assert.equal(initialThinking('tes-flash-lite'), 'tanpa');
});

test('model penuh diistirahatkan: pesan berikutnya langsung ke model lain', async () => {
  const calls: string[] = [];
  __setGeminiCallerForTest(async (model) => {
    calls.push(model);
    if (model === 'tes-flash-lite') throw new Error('429 RESOURCE_EXHAUSTED');
    return ok;
  });
  await generateJournalReply(input);
  calls.length = 0;
  await generateJournalReply(input);
  assert.deepEqual(calls, ['tes-flash']);
});

test('semua model gagal: balasan cadangan yang ramah', async () => {
  __setGeminiCallerForTest(async () => {
    throw new Error('fetch failed');
  });
  const r = await generateJournalReply(input);
  assert.equal(r.isFallback, true);
  assert.ok(r.reply.length > 20);
  __setGeminiCallerForTest(null);
});
