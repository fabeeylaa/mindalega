import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLUS_PRICE_MONTHLY,
  buildPsychologistSummary,
  calculateBreathingPhase,
  computeGardenPlacement,
  computeSessionPrice,
  filterGardenByRange,
  filterPsychologists,
  formatRupiah,
  getRemainingFreeJournalMessages,
  getRemainingTrialDays,
  hasPlusAccess,
  moodToGardenInfo,
  summarizeScreening,
} from './logic';
import { PSYCHOLOGISTS, buildSeedGardenElements } from '../data/seedData';

test('calculateBreathingPhase follows 4-4-6 rhythm accurately', () => {
  const inhaleStart = calculateBreathingPhase(0);
  assert.equal(inhaleStart.phase, 'inhale');
  assert.equal(inhaleStart.label, 'Tarik napas...');
  assert.equal(inhaleStart.cycleNumber, 1);

  const holdMid = calculateBreathingPhase(5.5);
  assert.equal(holdMid.phase, 'hold');
  assert.equal(holdMid.label, 'Tahan...');
  assert.equal(holdMid.scaleFactor, 1.28);

  const exhaleMid = calculateBreathingPhase(11);
  assert.equal(exhaleMid.phase, 'exhale');
  assert.equal(exhaleMid.label, 'Hembuskan...');
  assert.ok(exhaleMid.scaleFactor < 1.28 && exhaleMid.scaleFactor > 0.85);

  const secondCycle = calculateBreathingPhase(14.5);
  assert.equal(secondCycle.cycleNumber, 2);
  assert.equal(secondCycle.phase, 'inhale');
});

test('filterPsychologists filters online, chat, video, cheapest, rating, and feelingId', () => {
  const onlineList = filterPsychologists(PSYCHOLOGISTS, 'online');
  assert.ok(onlineList.every((p) => p.online));
  assert.equal(onlineList.length, 3);

  const cheapest = filterPsychologists(PSYCHOLOGISTS, 'termurah');
  assert.equal(cheapest[0].id, 'sinta'); // campus covered Rp0
  assert.equal(cheapest[1].id, 'bagas'); // Rp65.000

  const topRated = filterPsychologists(PSYCHOLOGISTS, 'rating');
  assert.equal(topRated[0].id, 'tania'); // rating 5.0

  const skripsi = filterPsychologists(PSYCHOLOGISTS, 'semua', '', 'takut-skripsi');
  assert.ok(skripsi.some((p) => p.id === 'bagas'));
  assert.ok(skripsi.some((p) => p.id === 'sinta'));
});

test('moodToGardenInfo maps moods to distinct Indonesian garden elements', () => {
  assert.equal(moodToGardenInfo('tenang').kind, 'bunga_mint');
  assert.equal(moodToGardenInfo('cemas').kind, 'batu_peach');
  assert.equal(moodToGardenInfo('sedih').kind, 'embun_lilac');
  assert.equal(moodToGardenInfo('biasa').kind, 'daun_teal');
  assert.equal(moodToGardenInfo('kewalahan').kind, 'kelopak_peach');
});

test('filterGardenByRange returns 7-day subset vs full 30-day history', () => {
  const ref = new Date('2026-12-02T12:00:00Z');
  const seeded = buildSeedGardenElements(ref);
  const last7 = filterGardenByRange(seeded, 7, ref);
  const last30 = filterGardenByRange(seeded, 30, ref);
  assert.ok(last7.length < last30.length);
  assert.equal(last30.length, seeded.length);
});

test('summarizeScreening returns calm non-clinical summary without numbers or clinical jargon', () => {
  const mild = summarizeScreening([0, 1, 0, 1, 0, 1, 0]);
  assert.equal(mild.level, 'ringan');
  assert.ok(!/GAD|skor|diagnosis/i.test(mild.headline));

  const heavy = summarizeScreening([3, 3, 2, 3, 2, 3, 2]);
  assert.equal(heavy.level, 'butuh_ruang');
  assert.ok(heavy.recommendation.includes('psikolog'));
});

test('buildPsychologistSummary combines mood, journal, and screening cleanly', () => {
  const summary = buildPsychologistSummary(
    [
      { id: '1', date: '2026-12-01', mood: 'cemas' },
      { id: '2', date: '2026-12-02', mood: 'cemas' },
    ],
    [{ id: 'j1', role: 'user', text: 'Susah tidur karena presentasi besok', timestamp: '21:00' }],
    summarizeScreening([2, 2, 2, 1, 1, 1, 1]),
  );
  assert.ok(summary.includes('cemas'));
  assert.ok(summary.includes('Susah tidur'));
});

test('computeGardenPlacement keeps elements within island radius bounds and formats Rupiah', () => {
  for (let i = 0; i < 20; i++) {
    const pos = computeGardenPlacement(i);
    const dist = Math.hypot(pos.x, pos.z);
    assert.ok(dist >= 0.65 && dist <= 1.65);
  }
  assert.equal(formatRupiah(75000), 'Rp75.000');
  assert.equal(formatRupiah(0), 'Gratis');
});

test('subscription helpers handle free, 7-day trial, and Rp29.000 Plus access correctly', () => {
  assert.equal(PLUS_PRICE_MONTHLY, 29000);
  const ref = new Date('2026-12-02T10:00:00');

  assert.equal(hasPlusAccess({ plan: 'free', trialUsed: false, startedAt: null, endsAt: null }, ref), false);
  assert.equal(
    hasPlusAccess({ plan: 'trial', trialUsed: true, startedAt: '2026-12-02', endsAt: '2026-12-09' }, ref),
    true,
  );
  assert.equal(
    getRemainingTrialDays({ plan: 'trial', trialUsed: true, startedAt: '2026-12-02', endsAt: '2026-12-09' }, ref),
    7,
  );
  assert.equal(
    hasPlusAccess({ plan: 'trial', trialUsed: true, startedAt: '2026-11-20', endsAt: '2026-11-27' }, ref),
    false,
  );
  assert.equal(
    hasPlusAccess({ plan: 'plus', trialUsed: true, startedAt: '2026-12-02', endsAt: '2027-01-01' }, ref),
    true,
  );

  // Discount calculation: 15% off paid sessions, Rp0 campus sessions remain free
  const freePrice = computeSessionPrice(75000, undefined, false);
  assert.equal(freePrice.finalPrice, 75000);
  assert.equal(freePrice.isPlusDiscount, false);

  const plusPrice = computeSessionPrice(75000, undefined, true);
  assert.equal(plusPrice.finalPrice, 63750);
  assert.equal(plusPrice.crossedPrice, 75000);
  assert.equal(plusPrice.isPlusDiscount, true);

  const campusPrice = computeSessionPrice(0, 80000, true);
  assert.equal(campusPrice.finalPrice, 0);
  assert.equal(campusPrice.isPlusDiscount, false);

  // Free daily journal quota
  assert.equal(getRemainingFreeJournalMessages(0, false), 3);
  assert.equal(getRemainingFreeJournalMessages(2, false), 1);
  assert.equal(getRemainingFreeJournalMessages(4, false), 0);
  assert.equal(getRemainingFreeJournalMessages(10, true), Number.POSITIVE_INFINITY);
});
