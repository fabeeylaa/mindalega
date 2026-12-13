import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { screeningResults } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { asyncHandler } from '../lib/http.js';
import { toScreening } from '../lib/serializers.js';
import { detectScreeningRisk } from '../lib/risk.js';
import { recordRiskSignal } from '../lib/riskSignals.js';

export const screeningRouter = Router();

/** Sama dengan summarizeScreening() di frontend. Dihitung ulang di server supaya hasilnya bisa dipercaya. */
function summarizeScreening(total: number) {
  if (total <= 6) {
    return {
      level: 'ringan' as const,
      headline: 'Pikiranmu lagi cukup terjaga',
      summary:
        'Belakangan ini kamu tampak masih bisa menjaga ritme harian meski sesekali ada hal yang kepikiran. Terus rawat waktu istirahatmu ya.',
      recommendation:
        'Kalau suatu malam pikiran mulai ramai lagi, kamu bisa mampir ke Taman Tenang atau menulis jurnal singkat.',
    };
  }
  if (total <= 13) {
    return {
      level: 'sedang' as const,
      headline: 'Pikiranmu lagi lumayan penuh belakangan ini',
      summary:
        'Ada beberapa hal yang bikin tubuh dan pikiranmu agak tegang beberapa hari terakhir. Wajar banget kalau kamu butuh jeda dan teman cerita.',
      recommendation:
        'Ngobrol 1 sesi santai dengan psikolog bisa bantu mengurai beban pikiranmu sebelum makin menumpuk.',
    };
  }
  return {
    level: 'butuh_ruang' as const,
    headline: 'Kamu lagi memikul beban yang cukup berat',
    summary:
      'Beberapa hari terakhir rasa gelisah dan lelah terlihat cukup sering hadir. Kamu nggak harus melewati semua ini sendirian.',
    recommendation:
      'Kami menyarankan kamu menjadwalkan sesi konsultasi dengan psikolog agar ada ruang aman untuk bercerita dan mencari napas lega.',
  };
}

screeningRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await db
      .select()
      .from(screeningResults)
      .where(eq(screeningResults.userId, uid(req)))
      .orderBy(desc(screeningResults.completedAt));
    res.json(rows.map((r) => ({ ...toScreening(r), totalScore: r.totalScore, answers: r.answers })));
  }),
);

const submitSchema = z.object({
  answers: z.array(z.number().int().min(0).max(3)).length(7, 'Skrining berisi 7 pertanyaan.'),
});

screeningRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const { answers } = submitSchema.parse(req.body);
    const totalScore = answers.reduce((a, b) => a + b, 0);
    const [row] = await db
      .insert(screeningResults)
      .values({ userId: uid(req), answers, totalScore, ...summarizeScreening(totalScore) })
      .returning();

    // Skor tinggi -> sinyal risiko ke psikolog pasien (kalau pasien mengizinkan berbagi).
    const risk = detectScreeningRisk(answers, totalScore);
    if (risk) {
      await recordRiskSignal({
        userId: uid(req),
        detection: risk,
        excerpt: `Skor ${totalScore}/21 · ${row.headline}`,
        screeningId: row.id,
      });
    }
    res.status(201).json({ ...toScreening(row), riskDetected: Boolean(risk) });
  }),
);
