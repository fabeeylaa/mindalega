import type {
  AppNotification,
  CampusInfo,
  PaymentCheckout,
  PaymentHistoryItem,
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
import { ApiError, apiRequest, setToken } from './client';

export interface ApiUser {
  id: string;
  name: string;
  email: string | null;
  isGuest: boolean;
  role?: 'pasien' | 'psikolog' | 'admin';
  psychologistId?: string | null;
}

interface AuthResponse {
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
    setToken(null); // bersihkan token lama (versi sebelum cookie)
    return res.user;
  },
  /** Daftar akun: langsung aktif dan langsung masuk (sesi disimpan di cookie httpOnly). */
  async register(name: string, email: string, password: string, agreePrivacy: boolean) {
    const res = await apiRequest<AuthResponse>('/auth/register', {
      body: { name, email, password, agreePrivacy },
      auth: false,
    });
    setToken(null);
    return res.user;
  },
  async loginAsGuest() {
    const res = await apiRequest<AuthResponse>('/auth/guest', { method: 'POST', auth: false });
    setToken(null);
    return res.user;
  },
  /** Keluar: server menghapus cookie sesi. */
  logout() {
    setToken(null);
    void apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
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
  }) =>
    // Sesi gratis (kuota kampus) langsung jadi booking; sesi berbayar mengembalikan data pembayaran dulu.
    apiRequest<
      | { booking: Booking; inbox: InboxConversation[]; campus: CampusInfo | null; payment?: undefined }
      | { payment: PaymentCheckout; booking?: undefined }
    >('/bookings', { body: payload }),
  getCampus: () => apiRequest<{ campus: CampusInfo | null }>('/me/campus'),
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
  /** Mulai pembayaran Plus. Plus aktif setelah pembayaran berhasil. */
  subscribePlus: (paymentMethod: string) =>
    apiRequest<{ payment: PaymentCheckout }>('/subscription/subscribe', { body: { paymentMethod } }),

  // ---- Pembayaran ----
  getPayments: () => apiRequest<PaymentHistoryItem[]>('/payments'),
  getPayment: (orderId: string, refresh = false) =>
    apiRequest<PaymentCheckout>(`/payments/${orderId}${refresh ? '?refresh=1' : ''}`),
  simulatePayment: (orderId: string, result: 'berhasil' | 'gagal', method?: string) =>
    apiRequest<PaymentCheckout>(`/payments/${orderId}/simulate`, { body: { result, method } }),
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
 * Cookie sesi ikut terkirim otomatis. Kalau koneksi putus, otomatis menyambung lagi.
 * Di hosting serverless (Vercel) server menjawab 204, lalu browser beralih ke polling
 * ringan GET /api/notifications/events tiap beberapa detik.
 * Mengembalikan fungsi untuk berhenti berlangganan.
 */
export interface RealtimeRiskEvent {
  signal: RiskSignal;
  notification: AppNotification;
}

const apiBase = () => (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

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

  const dispatch = (event: string, data: unknown) => {
    if (event === 'hasil_konsultasi') handlers.onResult?.(data as RealtimeResultEvent);
    if (event === 'sinyal_risiko') handlers.onRiskSignal?.(data as RealtimeRiskEvent);
  };

  // Mode polling (Vercel): cek event baru tiap 10 detik saat tab terlihat, 60 detik saat di latar.
  let cursor: number | null = null;
  const startPolling = () => {
    const poll = async () => {
      if (stopped) return;
      try {
        const q = cursor === null ? '' : `?after=${cursor}`;
        const res = await apiRequest<{ cursor: number; events: Array<{ event: string; data: unknown }> }>(
          `/notifications/events${q}`,
        );
        cursor = res.cursor;
        for (const e of res.events) dispatch(e.event, e.data);
      } catch {
        // gagal sementara: coba lagi di putaran berikutnya
      }
      if (stopped) return;
      const delay = document.visibilityState === 'visible' ? 10_000 : 60_000;
      retryTimer = window.setTimeout(poll, delay);
    };
    void poll();
  };

  const connect = async () => {
    if (stopped) return;
    controller = new AbortController();
    try {
      const res = await fetch(`${apiBase()}/api/notifications/stream`, {
        credentials: 'include',
        signal: controller.signal,
      });
      if (res.status === 204) {
        startPolling();
        return;
      }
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
          if (data) {
            try {
              dispatch(event, JSON.parse(data));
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

/**
 * Tombol isi-otomatis akun demo hanya muncul saat development atau kalau VITE_DEMO_MODE=true.
 * Untuk situs publik biarkan mati supaya password contoh tidak terpampang.
 */
export const DEMO_MODE = import.meta.env.DEV || import.meta.env.VITE_DEMO_MODE === 'true';

/** Akun demo yang dibuat oleh `npm run db:seed` (dipakai link "Pakai akun demo"). */
export const DEMO_ACCOUNT = { email: 'dina@sehatjiwa.id', password: 'sehatjiwa123' };

/**
 * Dipanggil saat aplikasi dibuka dan setelah login/daftar berhasil.
 * - Belum masuk / sesi kedaluwarsa (401) -> kembalikan null, App menampilkan halaman Masuk/Daftar.
 * - Sesi valid -> ambil state user + daftar psikolog dari server.
 */
export async function bootstrapSession(): Promise<{
  user: ApiUser;
  state: MindaLegaState;
  psychologists: Psychologist[];
} | null> {
  // Cek sesi dulu (selalu 200) supaya console browser tidak penuh error 401 saat belum masuk.
  const session = await apiRequest<{ user: ApiUser | null }>('/auth/session', { auth: false });
  if (!session.user) return null;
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
