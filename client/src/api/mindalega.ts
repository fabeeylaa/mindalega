import type {
  AppNotification,
  ConsultationRecap,
  ConsultationResult,
  ConsultationResultInput,
  PsychologistSession,
  RiskSignal,
  Booking,
  GardenElement,
  InboxConversation,
  JournalMessage,
  MoodCheckIn,
  MoodType,
  Psychologist,
  ScreeningResult,
  MindaLegaState,
  SessionMode,
  SubscriptionInfo,
} from '../types/mindalega';
import { ApiError, apiRequest, getToken, setToken } from './client';

export interface ApiUser {
  id: string;
  name: string;
  email: string | null;
  isGuest: boolean;
  role?: 'pasien' | 'psikolog' | 'admin';
  psychologistId?: string | null;
}

interface AuthResponse {
  token: string;
  user: ApiUser;
}

interface StateResponse {
  user: ApiUser;
  state: MindaLegaState;
}

export type SettingsPatch = Partial<
  Pick<
    MindaLegaState,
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
      /** true kalau server menemukan tanda krisis di catatan ini. */
      riskDetected?: boolean;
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

  // ---- Hasil konsultasi (pasien) ----
  getResults: () =>
    apiRequest<{ results: ConsultationResult[]; recaps: { weekly: ConsultationRecap; monthly: ConsultationRecap } }>(
      '/results',
    ),
  markResultRead: (id: string) => apiRequest<void>(`/results/${id}/read`, { method: 'POST' }),
  setResultTaskDone: (id: string, index: number, done: boolean) =>
    apiRequest<{ tasks: ConsultationResult['tasks'] }>(`/results/${id}/tasks/${index}`, {
      method: 'PATCH',
      body: { done },
    }),

  // ---- Notifikasi ----
  getNotifications: () => apiRequest<AppNotification[]>('/notifications'),
  markNotificationRead: (id: string) => apiRequest<void>(`/notifications/${id}/read`, { method: 'POST' }),
  markAllNotificationsRead: () => apiRequest<void>('/notifications/read-all', { method: 'POST' }),

  // ---- Portal psikolog ----
  psychologistMe: () => apiRequest<Psychologist>('/psikolog/me'),
  psychologistSessions: () => apiRequest<PsychologistSession[]>('/psikolog/sessions'),
  psychologistSetStatus: (bookingId: string, status: 'selesai' | 'dibatalkan') =>
    apiRequest<{ bookingId: string; status: string }>(`/psikolog/sessions/${bookingId}/status`, {
      method: 'PATCH',
      body: { status },
    }),
  psychologistSaveResult: (bookingId: string, input: ConsultationResultInput) =>
    apiRequest<ConsultationResult>(`/psikolog/sessions/${bookingId}/result`, { method: 'PUT', body: input }),
  psychologistRiskSignals: () => apiRequest<RiskSignal[]>('/psikolog/risk-signals'),
  psychologistSetRiskStatus: (id: string, status: RiskSignal['status']) =>
    apiRequest<{ id: string; status: RiskSignal['status']; handledAt: string | null }>(`/psikolog/risk-signals/${id}`, {
      method: 'PATCH',
      body: { status },
    }),
};

/** Akun psikolog demo dari `npm run db:seed` (raka bisa diganti nadia, sinta, bagas, tania, dimas). */
export const DEMO_PSYCHOLOGIST_ACCOUNT = { email: 'raka@psikolog.mindalega.id', password: 'psikolog123' };

export interface RealtimeResultEvent {
  result: ConsultationResult;
  notification: AppNotification;
  inbox: InboxConversation[];
}

/**
 * Berlangganan notifikasi realtime (Server-Sent Events) dari server.
 * Pakai fetch (bukan EventSource) supaya token JWT tetap dikirim lewat header,
 * tidak ditaruh di URL. Kalau koneksi putus, otomatis menyambung lagi.
 * Mengembalikan fungsi untuk berhenti berlangganan.
 */
export interface RealtimeRiskEvent {
  signal: RiskSignal;
  notification: AppNotification;
}

export function subscribeRealtime(handlers: {
  onResult?: (event: RealtimeResultEvent) => void;
  /** Khusus akun psikolog: sinyal risiko baru dari pasiennya. */
  onRiskSignal?: (event: RealtimeRiskEvent) => void;
  onReconnect?: () => void;
}): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retryTimer: number | undefined;
  let attempt = 0;

  const connect = async () => {
    if (stopped) return;
    controller = new AbortController();
    const token = getToken();
    try {
      const base = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
      const res = await fetch(`${base}/api/notifications/stream`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);
      if (attempt > 0) handlers.onReconnect?.();
      attempt = 0;
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let sep: number;
        while ((sep = buffer.indexOf('\n\n')) >= 0) {
          const chunk = buffer.slice(0, sep);
          buffer = buffer.slice(sep + 2);
          let event = 'message';
          let data = '';
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event:')) event = line.slice(6).trim();
            else if (line.startsWith('data:')) data += line.slice(5).trim();
          }
          if (event === 'hasil_konsultasi' && data && handlers.onResult) {
            try {
              handlers.onResult(JSON.parse(data) as RealtimeResultEvent);
            } catch {
              // abaikan data rusak
            }
          }
          if (event === 'sinyal_risiko' && data && handlers.onRiskSignal) {
            try {
              handlers.onRiskSignal(JSON.parse(data) as RealtimeRiskEvent);
            } catch {
              // abaikan data rusak
            }
          }
        }
      }
    } catch {
      // koneksi gagal / diputus: coba lagi di bawah
    }
    if (stopped) return;
    attempt += 1;
    retryTimer = window.setTimeout(connect, Math.min(30_000, 2_000 * attempt));
  };

  void connect();
  return () => {
    stopped = true;
    window.clearTimeout(retryTimer);
    controller?.abort();
  };
}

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
  state: MindaLegaState;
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
