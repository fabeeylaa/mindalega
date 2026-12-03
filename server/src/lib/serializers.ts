import type {
  bookings,
  conversationMessages,
  conversations,
  gardenElements,
  journalMessages,
  moodCheckins,
  psychologists,
  screeningResults,
  subscriptions,
} from '../db/schema.js';

// Mengubah baris database menjadi bentuk yang sama persis dengan tipe di
// src/types/sehatjiwa.ts, supaya komponen React tidak perlu diubah.

export function toPsychologist(p: typeof psychologists.$inferSelect) {
  return {
    id: p.id,
    name: p.name,
    degree: p.degree,
    specialization: p.specialization,
    topics: p.topics,
    feelingIds: p.feelingIds,
    rating: p.rating,
    reviewCount: p.reviewCount,
    experienceYears: p.experienceYears,
    sessionCount: p.sessionCount,
    price: p.price,
    ...(p.originalPrice != null ? { originalPrice: p.originalPrice } : {}),
    ...(p.campusCovered ? { campusCovered: true } : {}),
    ...(p.campusLabel ? { campusLabel: p.campusLabel } : {}),
    online: p.online,
    formats: p.formats as Array<'chat' | 'video'>,
    photo: p.photo,
    bio: p.bio,
    nextSlot: p.nextSlot,
  };
}

export function toBooking(b: typeof bookings.$inferSelect) {
  return {
    id: b.id,
    psychologistId: b.psychologistId,
    date: b.date,
    timeSlot: b.timeSlot,
    period: b.period,
    mode: b.mode,
    status: b.status,
    shareSummary: b.shareSummary,
  };
}

export function toMood(m: typeof moodCheckins.$inferSelect) {
  return { id: m.id, date: m.date, mood: m.mood, ...(m.note ? { note: m.note } : {}) };
}

export function toGarden(g: typeof gardenElements.$inferSelect) {
  return {
    id: g.id,
    date: g.date,
    createdAt: g.createdAt.toISOString(),
    mood: g.mood,
    kind: g.kind,
    x: g.x,
    z: g.z,
    rotation: g.rotation,
    scale: g.scale,
  };
}

export function toJournal(j: typeof journalMessages.$inferSelect) {
  return {
    id: j.id,
    role: j.role,
    text: j.text,
    timestamp: j.timestamp,
    ...(j.suggestPsychologist ? { suggestPsychologist: true } : {}),
    ...(j.urgentSupport ? { urgentSupport: true } : {}),
    ...(j.chips?.length ? { chips: j.chips } : {}),
  };
}

export function toScreening(s: typeof screeningResults.$inferSelect) {
  return {
    completedAt: s.completedAt.toISOString(),
    level: s.level,
    headline: s.headline,
    summary: s.summary,
    recommendation: s.recommendation,
  };
}

export function toConversation(
  c: typeof conversations.$inferSelect,
  messages: Array<typeof conversationMessages.$inferSelect>,
) {
  return {
    id: c.id,
    psychologistId: c.psychologistId,
    unreadCount: c.unreadCount,
    messages: messages.map((m) => ({ id: m.id, sender: m.sender, text: m.text, time: m.time })),
  };
}

export function toSubscription(s: typeof subscriptions.$inferSelect | undefined) {
  if (!s) return { plan: 'free' as const, trialUsed: false, startedAt: null, endsAt: null };
  return {
    plan: s.plan,
    trialUsed: s.trialUsed,
    startedAt: s.startedAt,
    endsAt: s.endsAt,
    ...(s.paymentMethod ? { paymentMethod: s.paymentMethod } : {}),
  };
}
