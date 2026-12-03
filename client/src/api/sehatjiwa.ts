import type {
  Booking,
  GardenElement,
  InboxConversation,
  JournalMessage,
  MoodCheckIn,
  MoodType,
  Psychologist,
  ScreeningResult,
  SehatJiwaState,
  SessionMode,
  SubscriptionInfo,
} from '../types/sehatjiwa';
import { ApiError, apiRequest, getToken, setToken } from './client';

export interface ApiUser {
  id: string;
  name: string;
  email: string | null;
  isGuest: boolean;
}

interface AuthResponse {
  token: string;
  user: ApiUser;
}

interface StateResponse {
  user: ApiUser;
  state: SehatJiwaState;
}

export type SettingsPatch = Partial<
  Pick<
    SehatJiwaState,
    | 'onboardingDone'
    | 'anonymousMode'
    | 'reduceMotionPref'
    | 'reminderEnabled'
    | 'shareSummaryToPsychologist'
    | 'aliasName'
  >
>;

export const api = {
  // ---- Auth ----
  async login(email: string, password: string) {
    const res = await apiRequest<AuthResponse>('/auth/login', { body: { email, password }, auth: false });
    setToken(res.token);
    return res.user;
  },
  /** Daftar akun. Server TIDAK mengirim token: user harus klik link verifikasi di email dulu. */
  register(name: string, email: string, password: string) {
    return apiRequest<{ needsVerification: true; email: string }>('/auth/register', {
      body: { name, email, password },
      auth: false,
    });
  },
  /** Minta server mengirim ulang link verifikasi ke email. */
  resendVerification(email: string) {
    return apiRequest<{ ok: true; message: string }>('/auth/resend-verification', {
      body: { email },
      auth: false,
    });
  },
  async loginAsGuest() {
    const res = await apiRequest<AuthResponse>('/auth/guest', { method: 'POST', auth: false });
    setToken(res.token);
    return res.user;
  },
  logout() {
    setToken(null);
  },

  // ---- Data ----
  getPsychologists: () => apiRequest<Psychologist[]>('/psychologists'),
  getState: () => apiRequest<StateResponse>('/me/state'),
  updateSettings: (patch: SettingsPatch) =>
    apiRequest<SettingsPatch>('/me/settings', { method: 'PATCH', body: patch }),
  resetDemo: () => apiRequest<StateResponse>('/me/reset', { method: 'POST' }),

  checkInMood: (mood: MoodType, date: string) =>
    apiRequest<MoodCheckIn>('/moods', { body: { mood, date } }),

  growGardenElement: (el: GardenElement) =>
    apiRequest<GardenElement | null>('/garden', {
      body: { id: el.id, mood: el.mood, date: el.date, x: el.x, z: el.z, rotation: el.rotation, scale: el.scale },
    }),

  createBooking: (payload: {
    psychologistId: string;
    date: string;
    timeSlot: string;
    period: 'pagi' | 'siang' | 'malam';
    mode: SessionMode;
  }) => apiRequest<{ booking: Booking; inbox: InboxConversation[] }>('/bookings', { body: payload }),
  updateBooking: (id: string, patch: Partial<Pick<Booking, 'date' | 'timeSlot' | 'status'>>) =>
    apiRequest<Booking>(`/bookings/${id}`, { method: 'PATCH', body: patch }),

  submitScreening: (answers: number[]) =>
    apiRequest<ScreeningResult>('/screening', { body: { answers } }),

  sendJournalMessage: (body: { message: string; currentMood?: MoodType; timestamp: string }) =>
    apiRequest<{
      reply: string;
      suggestPsychologist: boolean;
      urgentSupport: boolean;
      followUpChips: string[];
      userMessage: JournalMessage;
      assistantMessage: JournalMessage;
    }>('/journal/chat', { body }),

  sendInboxMessage: (conversationId: string, text: string) =>
    apiRequest<InboxConversation['messages'][number]>(`/inbox/${conversationId}/messages`, {
      body: { text },
    }),
  markInboxRead: (conversationId: string) =>
    apiRequest<void>(`/inbox/${conversationId}/read`, { method: 'POST' }),

  startTrial: () => apiRequest<SubscriptionInfo>('/subscription/trial', { method: 'POST' }),
  subscribePlus: (paymentMethod: string) =>
    apiRequest<SubscriptionInfo>('/subscription/subscribe', { body: { paymentMethod } }),
  downgradeToFree: () => apiRequest<SubscriptionInfo>('/subscription/downgrade', { method: 'POST' }),
};

/** Akun demo yang dibuat oleh `npm run db:seed` (dipakai link "Pakai akun demo"). */
export const DEMO_ACCOUNT = { email: 'dina@sehatjiwa.id', password: 'sehatjiwa123' };

/**
 * Dipanggil saat aplikasi dibuka dan setelah login/daftar berhasil.
 * - Belum ada token JWT  -> kembalikan null, App menampilkan halaman Masuk/Daftar.
 * - Token kedaluwarsa / akun tidak ada (401) -> token dihapus, juga kembali null.
 * - Token valid -> ambil state user + daftar psikolog dari server.
 */
export async function bootstrapSession(): Promise<{
  user: ApiUser;
  state: SehatJiwaState;
  psychologists: Psychologist[];
} | null> {
  if (!getToken()) return null;
  let stateRes: StateResponse;
  try {
    stateRes = await api.getState();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      setToken(null);
      return null;
    }
    throw err;
  }
  const psychologists = await api.getPsychologists();
  return { ...stateRes, psychologists };
}
