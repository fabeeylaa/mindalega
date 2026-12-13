import { eq } from 'drizzle-orm';
import type { Tx } from './client.js';
import {
  bookings,
  consultationResults,
  conversationMessages,
  conversations,
  gardenElements,
  journalMessages,
  moodCheckins,
  notifications,
  payments,
  riskSignals,
  screeningResults,
  subscriptions,
  users,
} from './schema.js';
import { clockTime, isoDate } from '../lib/dates.js';

type Mood = 'tenang' | 'biasa' | 'cemas' | 'sedih' | 'kewalahan';
type Kind = 'bunga_mint' | 'daun_teal' | 'batu_peach' | 'embun_lilac' | 'kelopak_peach';

const GARDEN_PRESETS: Array<{ offset: number; mood: Mood; kind: Kind; x: number; z: number; rot: number; scale: number }> = [
  { offset: -24, mood: 'tenang', kind: 'bunga_mint', x: -1.15, z: -0.65, rot: 0.4, scale: 0.92 },
  { offset: -20, mood: 'biasa', kind: 'daun_teal', x: 1.05, z: -0.82, rot: 1.1, scale: 0.96 },
  { offset: -17, mood: 'cemas', kind: 'batu_peach', x: -1.35, z: 0.35, rot: 2.0, scale: 0.9 },
  { offset: -14, mood: 'sedih', kind: 'embun_lilac', x: 1.28, z: 0.42, rot: 0.8, scale: 0.95 },
  { offset: -10, mood: 'kewalahan', kind: 'kelopak_peach', x: -0.55, z: 1.25, rot: 1.5, scale: 0.88 },
  { offset: -6, mood: 'tenang', kind: 'bunga_mint', x: 0.72, z: 1.15, rot: 2.5, scale: 1.04 },
  { offset: -5, mood: 'biasa', kind: 'daun_teal', x: -0.92, z: 0.92, rot: 0.2, scale: 0.98 },
  { offset: -4, mood: 'cemas', kind: 'batu_peach', x: 0.15, z: -1.32, rot: 1.9, scale: 0.95 },
  { offset: -3, mood: 'tenang', kind: 'bunga_mint', x: 1.38, z: -0.18, rot: 2.9, scale: 1.0 },
  { offset: -2, mood: 'sedih', kind: 'embun_lilac', x: -1.02, z: -1.08, rot: 0.6, scale: 0.92 },
  { offset: -1, mood: 'cemas', kind: 'batu_peach', x: 0.56, z: -1.02, rot: 1.4, scale: 1.02 },
];

const MOOD_PRESETS: Array<{ offset: number; mood: Mood }> = [
  { offset: -6, mood: 'tenang' },
  { offset: -5, mood: 'biasa' },
  { offset: -4, mood: 'cemas' },
  { offset: -3, mood: 'tenang' },
  { offset: -2, mood: 'sedih' },
  { offset: -1, mood: 'cemas' },
];

/** Menghapus semua data milik user (dipakai untuk "Kembalikan data contoh"). */
export async function clearUserData(tx: Tx, userId: string) {
  await tx.delete(riskSignals).where(eq(riskSignals.userId, userId));
  await tx.delete(payments).where(eq(payments.userId, userId)); // notifikasi psikolog terkait ikut terhapus (cascade)
  await tx.delete(notifications).where(eq(notifications.userId, userId));
  await tx.delete(consultationResults).where(eq(consultationResults.userId, userId));
  await tx.delete(bookings).where(eq(bookings.userId, userId));
  await tx.delete(moodCheckins).where(eq(moodCheckins.userId, userId));
  await tx.delete(gardenElements).where(eq(gardenElements.userId, userId));
  await tx.delete(journalMessages).where(eq(journalMessages.userId, userId));
  await tx.delete(screeningResults).where(eq(screeningResults.userId, userId));
  await tx.delete(conversations).where(eq(conversations.userId, userId)); // pesan ikut terhapus (cascade)
  await tx.delete(subscriptions).where(eq(subscriptions.userId, userId));
}

/**
 * Mengisi data contoh untuk satu user (sama persis dengan buildInitialState()
 * di versi AI Studio), supaya tampilan aplikasi langsung terisi.
 */
export async function seedDemoDataForUser(tx: Tx, userId: string, name = 'Dina') {
  const now = Date.now();
  const at = (ms: number) => new Date(now + ms);

  await tx
    .update(users)
    .set({ dailyJournalCount: 0, dailyJournalDate: isoDate(0) })
    .where(eq(users.id, userId));

  await tx.insert(subscriptions).values({ userId, plan: 'free', trialUsed: false });

  await tx.insert(moodCheckins).values(
    MOOD_PRESETS.map((m) => ({ userId, date: isoDate(m.offset), mood: m.mood })),
  );

  await tx.insert(gardenElements).values(
    GARDEN_PRESETS.map((p) => ({
      userId,
      date: isoDate(p.offset),
      createdAt: new Date(`${isoDate(p.offset)}T13:00:00.000Z`),
      mood: p.mood,
      kind: p.kind,
      x: p.x,
      z: p.z,
      rotation: p.rot,
      scale: p.scale,
    })),
  );

  // Urutan createdAt menentukan urutan tampil (terbaru di atas).
  const [rakaSession] = await tx.insert(bookings).values([
    { userId, psychologistId: 'raka', date: isoDate(-1), timeSlot: '20:00', period: 'malam', mode: 'video', status: 'selesai', createdAt: at(-3000) },
    { userId, psychologistId: 'sinta', date: isoDate(1), timeSlot: '10:00', period: 'pagi', mode: 'chat', status: 'akan_datang', createdAt: at(-2000) },
    { userId, psychologistId: 'nadia', date: isoDate(0), timeSlot: '19:30', period: 'malam', mode: 'video', status: 'akan_datang', createdAt: at(-1000) },
  ]).returning();

  // Contoh hasil konsultasi dari sesi kemarin dengan Raka (sudah diisi psikolog, belum dibaca).
  const [demoResult] = await tx
    .insert(consultationResults)
    .values({
      bookingId: rakaSession.id,
      userId,
      psychologistId: 'raka',
      summary: `${name} cerita sulit tidur 3 malam terakhir karena pikiran soal tugas dan presentasi terus berputar. Kecemasan paling terasa menjelang tidur. ${name} sudah bisa mengenali pemicunya dengan baik.`,
      advice: 'Batasi layar HP 30 menit sebelum tidur, lalu tulis 3 hal yang mengganjal di kertas supaya pikiran punya "tempat parkir". Kalau tetap terjaga lebih dari 20 menit, bangun sebentar dan lakukan napas 4-4-6.',
      tasks: [
        { text: 'Latihan napas 4-4-6 selama 5 menit sebelum tidur', done: true },
        { text: 'Tulis 3 pikiran yang mengganjal setiap malam', done: false },
        { text: 'Catat jam tidur dan bangun selama 7 hari', done: false },
      ],
      followUp: '1_minggu',
      followUpNote: 'Kita bahas catatan tidurmu dan cara menghadapi presentasi minggu depan.',
      progressScore: 3,
      createdAt: at(-2500),
      updatedAt: at(-2500),
    })
    .returning();

  await tx.insert(notifications).values({
    userId,
    type: 'hasil_konsultasi',
    title: 'Hasil konsultasi dari Raka Pratama sudah keluar',
    body: `Ringkasan, saran, dan 3 latihan untuk sesi ${isoDate(-1)} pukul 20:00 WIB sudah bisa kamu lihat.`,
    resultId: demoResult.id,
    createdAt: at(-2500),
  });

  await tx.insert(journalMessages).values({
    userId,
    role: 'assistant',
    text: `Hai ${name}, selamat malam. Hari ini ada hal yang lagi memenuhi pikiranmu? Nggak harus rapi kok, tulis aja pelan-pelan.`,
    timestamp: '20:10',
    chips: ['Lagi kepikiran kerjaan', 'Susah tidur semalam', 'Presentasi bikin deg-degan'],
    createdAt: at(-5000),
  });

  const [convRaka] = await tx
    .insert(conversations)
    .values({ userId, psychologistId: 'raka', unreadCount: 0, updatedAt: at(-2000) })
    .returning();
  const [convNadia] = await tx
    .insert(conversations)
    .values({ userId, psychologistId: 'nadia', unreadCount: 1, updatedAt: at(-1000) })
    .returning();

  await tx.insert(conversationMessages).values([
    {
      conversationId: convNadia.id,
      sender: 'psychologist',
      text: `Halo ${name}, aku Nadia. Sesi kita malam ini jam 19:30 sudah terjadwal ya. Kalau mau cerita singkat duluan di sini, silakan banget.`,
      time: '18:45',
    },
    {
      conversationId: convRaka.id,
      sender: 'psychologist',
      text: `Terima kasih untuk sesi kemarin malam, ${name}. Jangan lupa latihan napas 4-4-6 sebelum tidur kalau pikiran mulai ramai ya.`,
      time: 'Kemarin',
    },
  ]);
}

/**
 * Data awal untuk akun yang BARU DAFTAR lewat halaman Register.
 * Beda dengan seedDemoDataForUser(): di sini tidak ada jadwal, mood, atau
 * pesan palsu. User mulai dari nol, cuma dapat paket gratis + sapaan pembuka
 * di Jurnal Mood supaya layarnya tidak kosong melompong.
 */
export async function seedStarterDataForUser(tx: Tx, userId: string, name: string) {
  await tx
    .update(users)
    .set({ dailyJournalCount: 0, dailyJournalDate: isoDate(0) })
    .where(eq(users.id, userId));

  await tx.insert(subscriptions).values({ userId, plan: 'free', trialUsed: false });

  await tx.insert(journalMessages).values({
    userId,
    role: 'assistant',
    text: `Hai ${name}, selamat datang di MindaLega. Ini ruang aman buat kamu cerita apa aja. Lagi ngerasain apa hari ini?`,
    timestamp: clockTime(),
    chips: ['Lagi banyak pikiran', 'Susah tidur', 'Cuma pengen cerita'],
  });
}
