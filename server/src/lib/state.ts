import { getCampusInfo } from './campus.js';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import {
  bookings,
  conversationMessages,
  conversations,
  gardenElements,
  journalMessages,
  moodCheckins,
  screeningResults,
  subscriptions,
  users,
} from '../db/schema.js';
import { daysBetween, isoDate } from './dates.js';
import { ensurePeriodicRecaps, getNotificationsForUser, getResultsForUser } from './results.js';
import { HttpError } from './http.js';
import {
  toBooking,
  toConversation,
  toGarden,
  toJournal,
  toMood,
  toScreening,
  toSubscription,
} from './serializers.js';

export const FREE_JOURNAL_DAILY_LIMIT = 3;

export async function getUserOrThrow(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw new HttpError(401, 'Akun tidak ditemukan. Silakan masuk lagi.');
  return user;
}

export async function getSubscription(userId: string) {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId));
  return toSubscription(sub);
}

/** Sama dengan hasPlusAccess() di frontend: plus aktif, atau trial yang belum habis. */
export function hasPlusAccess(sub: ReturnType<typeof toSubscription>): boolean {
  if (sub.plan === 'plus') return true;
  if (sub.plan === 'trial' && sub.endsAt) return daysBetween(isoDate(0), sub.endsAt) > 0;
  return false;
}

export async function getInbox(userId: string) {
  const convs = await db
    .select()
    .from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.updatedAt));
  if (convs.length === 0) return [];
  const msgs = await db
    .select()
    .from(conversationMessages)
    .where(inArray(conversationMessages.conversationId, convs.map((c) => c.id)))
    .orderBy(asc(conversationMessages.createdAt));
  return convs.map((c) =>
    toConversation(
      c,
      msgs.filter((m) => m.conversationId === c.id),
    ),
  );
}

/**
 * Mengembalikan seluruh state aplikasi untuk satu user, dengan bentuk yang sama
 * seperti MindaLegaState di frontend (dulu disimpan di localStorage).
 */
export async function buildAppState(userId: string) {
  const user = await getUserOrThrow(userId);
  await ensurePeriodicRecaps(userId);
  const [moods, garden, bks, journal, screening, inbox, subscription, results, notifs] = await Promise.all([
    db.select().from(moodCheckins).where(eq(moodCheckins.userId, userId)).orderBy(asc(moodCheckins.date)),
    db.select().from(gardenElements).where(eq(gardenElements.userId, userId)).orderBy(asc(gardenElements.createdAt)),
    db.select().from(bookings).where(eq(bookings.userId, userId)).orderBy(desc(bookings.createdAt)),
    db.select().from(journalMessages).where(eq(journalMessages.userId, userId)).orderBy(asc(journalMessages.createdAt)),
    db
      .select()
      .from(screeningResults)
      .where(eq(screeningResults.userId, userId))
      .orderBy(desc(screeningResults.completedAt))
      .limit(1),
    getInbox(userId),
    getSubscription(userId),
    getResultsForUser(userId),
    getNotificationsForUser(userId),
  ]);

  const today = isoDate(0);
  const todayMood = moods.find((m) => m.date === today)?.mood ?? null;

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      isGuest: user.isGuest,
      role: user.role,
      psychologistId: user.psychologistId,
    },
    state: {
      onboardingDone: user.onboardingDone,
      todayMood,
      moodHistory: moods.map(toMood),
      gardenElements: garden.map(toGarden),
      bookings: bks.map(toBooking),
      shareSummaryToPsychologist: user.shareSummaryToPsychologist,
      screeningResult: screening[0] ? toScreening(screening[0]) : null,
      journalMessages: journal.map(toJournal),
      inbox,
      anonymousMode: user.anonymousMode,
      aliasName: user.aliasName,
      reduceMotionPref: user.reduceMotionPref,
      reminderEnabled: user.reminderEnabled,
      subscription,
      dailyJournalCount: user.dailyJournalDate === today ? user.dailyJournalCount : 0,
      dailyJournalDate: today,
      consultationResults: results,
      notifications: notifs,
      campus: await getCampusInfo(user.campusId, userId),
    },
  };
}
