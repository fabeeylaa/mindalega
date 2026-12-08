import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, buildRecap, type RecapResultInput } from './recap.js';

const base = (over: Partial<RecapResultInput>): RecapResultInput => ({
  id: 'r',
  psychologistId: 'raka',
  psychologistName: 'Raka Pratama',
  sessionDate: '2026-12-07',
  createdAt: '2026-12-07T14:00:00.000Z',
  advice: 'Napas 4-4-6',
  tasks: [],
  followUp: 'tidak_perlu',
  progressScore: null,
  ...over,
});

test('addDays melewati batas bulan', () => {
  assert.equal(addDays('2026-11-28', 7), '2026-12-05');
  assert.equal(addDays('2026-12-08', -29), '2026-11-09');
});

test('rekap 7 hari hanya menghitung sesi dalam rentang', () => {
  const results = [
    base({ id: 'a', sessionDate: '2026-12-07', tasks: [{ text: 'x', done: true }, { text: 'y', done: false }], progressScore: 2 }),
    base({ id: 'b', sessionDate: '2026-12-03', tasks: [{ text: 'z', done: true }], progressScore: 4, createdAt: '2026-12-03T10:00:00.000Z' }),
    base({ id: 'c', sessionDate: '2026-11-20', progressScore: 1, createdAt: '2026-11-20T10:00:00.000Z' }),
  ];
  const weekly = buildRecap(results, [], 7, '2026-12-08');
  assert.equal(weekly.sessionCount, 2);
  assert.deepEqual(weekly.tasks, { total: 3, done: 2, percent: 67 });
  assert.equal(weekly.progress?.trend, 'menurun'); // 4 (3 Des) -> 2 (7 Des)

  const monthly = buildRecap(results, [], 30, '2026-12-08');
  assert.equal(monthly.sessionCount, 3);
  assert.equal(monthly.progress?.first, 1);
  assert.equal(monthly.progress?.trend, 'membaik'); // 1 -> 2
});

test('tindak lanjut diambil dari hasil terbaru', () => {
  const recap = buildRecap(
    [base({ id: 'a', followUp: '2_minggu', sessionDate: '2026-12-07' })],
    [],
    7,
    '2026-12-08',
  );
  assert.deepEqual(recap.nextFollowUp, { psychologistName: 'Raka Pratama', plan: '2_minggu', dueDate: '2026-12-21' });
});

test('mood dominan dan pesan kosong', () => {
  const recap = buildRecap(
    [],
    [
      { date: '2026-12-06', mood: 'cemas' },
      { date: '2026-12-07', mood: 'cemas' },
      { date: '2026-12-08', mood: 'tenang' },
      { date: '2026-11-01', mood: 'sedih' },
    ],
    7,
    '2026-12-08',
  );
  assert.equal(recap.sessionCount, 0);
  assert.equal(recap.moods.dominant, 'cemas');
  assert.equal(recap.moods.count, 3);
  assert.match(recap.narrative, /Belum ada sesi konsultasi/);
});
