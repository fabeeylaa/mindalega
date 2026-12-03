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
  async register(name: string, email: string, password: string) {
    const res = await apiRequest<AuthResponse>('/auth/register', {
      body: { name, email, password },
      auth: false,
    });
    setToken(res.token);
    return res.user;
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

/**
 * Dipanggil sekali saat aplikasi dibuka: pastikan ada sesi (token JWT),
 * lalu ambil state user + daftar psikolog dari server.
 * Kalau belum pernah login, otomatis dibuatkan akun tamu berisi data contoh.
 */
export async function bootstrapSession(): Promise<{
  user: ApiUser;
  state: SehatJiwaState;
  psychologists: Psychologist[];
}> {
  if (!getToken()) await api.loginAsGuest();
  let stateRes: StateResponse;
  try {
    stateRes = await api.getState();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      await api.loginAsGuest();
      stateRes = await api.getState();
    } else {
      throw err;
    }
  }
  const psychologists = await api.getPsychologists();
  return { ...stateRes, psychologists };
}
