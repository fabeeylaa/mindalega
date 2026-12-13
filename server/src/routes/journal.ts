import { Router } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { journalMessages, users } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { clockTime, isoDate } from '../lib/dates.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { FREE_JOURNAL_DAILY_LIMIT, getSubscription, hasPlusAccess } from '../lib/state.js';
import { toJournal } from '../lib/serializers.js';
import { GeminiUnavailableError, generateJournalReply } from '../services/gemini.js';
import { moodSchema } from './moods.js';
import { detectJournalRisk, makeExcerpt } from '../lib/risk.js';
import { recordRiskSignal } from '../lib/riskSignals.js';

export const journalRouter = Router();

const DEFAULT_CHIPS = ['Lagi kepikiran kerjaan', 'Susah tidur semalam', 'Presentasi bikin deg-degan'];

journalRouter.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const rows = await db
      .select()
      .from(journalMessages)
      .where(eq(journalMessages.userId, uid(req)))
      .orderBy(asc(journalMessages.createdAt));
    res.json(rows.map(toJournal));
  }),
);

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Pesan jurnal tidak boleh kosong.').max(1200),
  currentMood: moodSchema.nullish(),
  timestamp: z.string().max(10).optional(),
});

/**
 * Kirim catatan jurnal → simpan ke database → minta balasan Gemini → simpan balasan.
 * Kuota gratis (3 pesan/hari) dicek di server, bukan cuma di frontend.
 */
journalRouter.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const body = chatSchema.parse(req.body);
    const userId = uid(req);
    const today = isoDate(0);
    const timestamp = body.timestamp ?? clockTime();

    const plus = hasPlusAccess(await getSubscription(userId));
    if (!plus) {
      // Update atomik: reset hitungan kalau sudah ganti hari, tolak kalau sudah habis.
      const updated = await db
        .update(users)
        .set({
          dailyJournalCount: sql`CASE WHEN ${users.dailyJournalDate} = ${today} THEN ${users.dailyJournalCount} + 1 ELSE 1 END`,
          dailyJournalDate: today,
        })
        .where(
          and(
            eq(users.id, userId),
            sql`(${users.dailyJournalDate} IS DISTINCT FROM ${today} OR ${users.dailyJournalCount} < ${FREE_JOURNAL_DAILY_LIMIT})`,
          ),
        )
        .returning({ count: users.dailyJournalCount });
      if (updated.length === 0) {
        throw new HttpError(
          429,
          `Kuota ${FREE_JOURNAL_DAILY_LIMIT} pesan gratis hari ini sudah habis. Coba MindaLega Plus untuk curhat tanpa batas.`,
        );
      }
    }

    const history = (
      await db
        .select()
        .from(journalMessages)
        .where(eq(journalMessages.userId, userId))
        .orderBy(desc(journalMessages.createdAt))
        .limit(6)
    ).reverse();

    // Catatan user disimpan dulu, jadi tetap aman walaupun AI gagal merespons.
    const [userMessage] = await db
      .insert(journalMessages)
      .values({ userId, role: 'user', text: body.message, timestamp })
      .returning();

    // Sinyal risiko dari kata kunci dicek dulu (tanpa menunggu AI), jadi tetap
    // jalan walaupun Gemini sedang tidak bisa dihubungi.
    const keywordRisk = detectJournalRisk(body.message);
    const flagRisk = (detection: NonNullable<ReturnType<typeof detectJournalRisk>>) =>
      recordRiskSignal({
        userId,
        detection,
        excerpt: makeExcerpt(body.message),
        journalMessageId: userMessage.id,
      });

    try {
      const ai = await generateJournalReply({
        message: body.message,
        currentMood: body.currentMood,
        history: history.map((h) => ({ role: h.role, text: h.text })),
      });
      const risk = keywordRisk ?? detectJournalRisk(body.message, ai.urgentSupport);
      // Kalau ada tanda krisis, tombol "Buka bantuan darurat" selalu ditampilkan ke pasien.
      const urgentSupport = ai.urgentSupport || Boolean(risk);
      if (risk) await flagRisk(risk);
      const [assistantMessage] = await db
        .insert(journalMessages)
        .values({
          userId,
          role: 'assistant',
          text: ai.reply,
          timestamp,
          suggestPsychologist: ai.suggestPsychologist,
          urgentSupport,
          chips: ai.followUpChips.length > 0 ? ai.followUpChips : DEFAULT_CHIPS,
        })
        .returning();
      res.json({
        // Field lama (kompatibel dengan versi AI Studio)
        reply: ai.reply,
        suggestPsychologist: ai.suggestPsychologist,
        urgentSupport,
        followUpChips: ai.followUpChips,
        riskDetected: Boolean(risk),
        // Field baru: pesan yang sudah tersimpan di database
        userMessage: toJournal(userMessage),
        assistantMessage: toJournal(assistantMessage),
      });
    } catch (error) {
      if (keywordRisk) await flagRisk(keywordRisk);
      const riskDetected = Boolean(keywordRisk);
      if (error instanceof GeminiUnavailableError) {
        res.status(503).json({ error: error.message, userMessage: toJournal(userMessage), riskDetected });
        return;
      }
      const message = error instanceof Error ? error.message : 'Gagal menghubungi layanan jurnal.';
      console.error('[gemini]', message);
      res.status(502).json({
        error:
          'Maaf, asisten jurnal lagi kesulitan merespons. Catatanmu sudah tersimpan, dan kamu tetap bisa ngobrol langsung dengan psikolog.',
        userMessage: toJournal(userMessage),
        riskDetected,
      });
    }
  }),
);
