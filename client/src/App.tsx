import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { formatIsoDateOffset } from './data/seedData';
import type {
  AppNotification,
  ConsultationResult,
  GardenElement,
  JournalMessage,
  MoodType,
  Psychologist,
  ScreeningResult,
  ScreenId,
  MindaLegaState,
  PaymentCheckout,
  PaymentStatus,
  SessionMode,
} from './types/mindalega';
import { PaymentSheet } from './components/PaymentSheet';
import {
  computeGardenPlacement,
  getRemainingFreeJournalMessages,
  hasPlusAccess,
  moodToGardenInfo,
} from './utils/logic';
import { api, bootstrapSession, DEMO_ACCOUNT, subscribeRealtime, type ApiUser } from './api/mindalega';
import { AuthView, type AuthNotice } from './components/AuthView';
import { PhoneShell } from './components/PhoneShell';
import { OnboardingView } from './components/OnboardingView';
import { HomeView } from './components/HomeView';
import { FeelingsView } from './components/FeelingsView';
import { PsychologistListView } from './components/PsychologistListView';
import { PsychologistDetailView } from './components/PsychologistDetailView';
import { ScheduleView } from './components/ScheduleView';
import { ConsultationRoomView } from './components/ConsultationRoomView';
import { ScreeningView } from './components/ScreeningView';
import { JournalChatView } from './components/JournalChatView';
import { InboxView } from './components/InboxView';
import { ProfileView } from './components/ProfileView';
import { EmergencyView } from './components/EmergencyView';
import { TamanTenangView } from './components/TamanTenangView';
import { PremiumView } from './components/PremiumView';
import { MoodAnalysisView } from './components/MoodAnalysisView';
import { ConsultationResultsView } from './components/ConsultationResultsView';
import { NotificationsView } from './components/NotificationsView';
import { PsychologistPortalView } from './components/PsychologistPortalView';
import { AdminPortalView } from './components/AdminPortalView';
import { AdminLoginView } from './components/AdminLoginView';

/** Halaman /admin = pintu masuk Portal Admin. */
const isAdminPath = () => typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/admin';

const SCREEN_TITLES: Record<ScreenId, string> = {
  onboarding: 'MindaLega',
  beranda: 'Beranda',
  jadwal: 'Jadwal saya',
  pesan: 'Pesan',
  profil: 'Profil saya',
  'taman-tenang': 'Taman Tenang',
  perasaan: 'Cari lewat perasaan',
  'daftar-psikolog': 'Pilih Psikolog',
  'detail-psikolog': 'Profil Psikolog',
  'ruang-konsultasi': 'Ruang Konsultasi',
  skrining: 'Cek Perasaan',
  jurnal: 'Jurnal Mood',
  darurat: 'Bantuan Darurat',
  premium: 'MindaLega Plus',
  'analisis-mood': 'Analisis Mood',
  'hasil-konsultasi': 'Hasil Konsultasi',
  notifikasi: 'Notifikasi',
};

const ROOT_TABS: ScreenId[] = ['beranda', 'jadwal', 'pesan', 'profil', 'taman-tenang'];

/** Baca hasil klik link verifikasi dari URL (?verify=success|expired|invalid), lalu bersihkan URL-nya. */
function readVerifyNotice(): AuthNotice | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const status = params.get('verify');
  if (!status) return null;
  params.delete('verify');
  const query = params.toString();
  window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));
  if (status === 'success') return { type: 'success', text: 'Email kamu berhasil diverifikasi. Silakan masuk ya!' };
  if (status === 'expired') return { type: 'error', text: 'Link verifikasi sudah kedaluwarsa. Coba masuk, lalu kirim ulang link-nya.' };
  return { type: 'error', text: 'Link verifikasi tidak valid atau sudah pernah dipakai.' };
}

/**
 * Pembungkus: cek dulu apakah user sudah login (punya token JWT).
 * - Belum login  -> tampilkan halaman Masuk/Daftar (AuthView).
 * - Sudah login  -> ambil data dari backend (Express + PostgreSQL), lalu buka aplikasi.
 */
export default function App() {
  const [verifyNotice] = useState<AuthNotice | null>(readVerifyNotice);
  const [boot, setBoot] = useState<{
    user: ApiUser;
    state: MindaLegaState;
    psychologists: Psychologist[];
  } | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);

  const load = useCallback(() => {
    setBootError(null);
    setNeedsAuth(false);
    bootstrapSession()
      .then((result) => {
        if (result) setBoot(result);
        else setNeedsAuth(true);
      })
      .catch((err: unknown) =>
        setBootError(err instanceof Error ? err.message : 'Gagal terhubung ke server.'),
      );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Halaman login admin: dibuka lewat /admin atau tautan "Masuk sebagai admin".
  const [adminLogin, setAdminLogin] = useState(isAdminPath);
  const goAdminLogin = useCallback((on: boolean) => {
    window.history.pushState(null, '', on ? '/admin' : '/');
    setAdminLogin(on);
  }, []);
  useEffect(() => {
    const onPop = () => setAdminLogin(isAdminPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleLogout = useCallback(() => {
    api.logout();
    setBoot(null);
    setAdminLogin(isAdminPath());
    setNeedsAuth(true);
  }, []);

  if (needsAuth && adminLogin) {
    return <AdminLoginView onAuthenticated={() => load()} onBack={() => goAdminLogin(false)} />;
  }

  if (needsAuth) {
    return <AuthView notice={verifyNotice} onAuthenticated={() => load()} onAdminLogin={() => goAdminLogin(true)} />;
  }

  if (!boot) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#EEF4FC] px-6">
        <div className="text-center">
          <p className="text-[15px] font-semibold text-[#2F6BE0]">MindaLega</p>
          {bootError ? (
            <>
              <p className="mt-2 text-[13px] text-[#5F6C85]">
                Belum bisa terhubung ke server. ({bootError})
              </p>
              <button
                type="button"
                onClick={load}
                className="mt-3 min-h-[38px] px-4 rounded-[10px] bg-[#2F6BE0] text-white text-[13px] font-semibold cursor-pointer"
              >
                Coba lagi
              </button>
            </>
          ) : (
            <p className="mt-2 text-[13px] text-[#5F6C85]">Menyiapkan ruang tenangmu...</p>
          )}
        </div>
      </div>
    );
  }

  // Akun admin membuka Portal Admin (dari halaman mana pun).
  if (boot.user.role === 'admin') {
    if (!isAdminPath()) window.history.replaceState(null, '', '/admin');
    return <AdminPortalView key={boot.user.id} user={boot.user} onLogout={handleLogout} />;
  }

  // Akun psikolog membuka Portal Psikolog (form hasil konsultasi), bukan aplikasi pasien.
  if (boot.user.role === 'psikolog') {
    return <PsychologistPortalView key={boot.user.id} user={boot.user} onLogout={handleLogout} />;
  }

  // key={user.id}: kalau ganti akun, seluruh state aplikasi di-reset bersih.
  return (
    <MindaLegaApp
      key={boot.user.id}
      user={boot.user}
      initialState={boot.state}
      psychologists={boot.psychologists}
      onLogout={handleLogout}
    />
  );
}

function MindaLegaApp({
  user,
  initialState,
  psychologists,
  onLogout,
}: {
  user: ApiUser;
  initialState: MindaLegaState;
  psychologists: Psychologist[];
  onLogout: () => void;
}) {
  // Nama yang tampil di aplikasi = nama saat daftar (bukan lagi "Dina" tetap).
  const userName = user.name.trim().split(/\s+/)[0] || 'Kamu';
  const canResetDemo = user.isGuest || user.email === DEMO_ACCOUNT.email;
  const [appState, setAppState] = useState<MindaLegaState>(initialState);

  const initialScreen = useMemo<ScreenId>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'beranda';
      }
    }
    return appState.onboardingDone ? 'beranda' : 'onboarding';
  }, [appState.onboardingDone]);

  const [historyStack, setHistoryStack] = useState<ScreenId[]>([initialScreen]);
  const [selectedFeelingId, setSelectedFeelingId] = useState<string | null>(null);
  const [selectedPsychologistId, setSelectedPsychologistId] = useState<string>('nadia');
  const [activeBookingId, setActiveBookingId] = useState<string | null>(
    () => initialState.bookings.find((b) => b.status === 'akan_datang')?.id ?? null,
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  // Popup pembayaran yang sedang terbuka (konsultasi berbayar / langganan Plus).
  const [checkout, setCheckout] = useState<{ checkout: PaymentCheckout; purpose: 'konsultasi' | 'langganan' | 'lanjut' } | null>(null);
  const [focusResultId, setFocusResultId] = useState<string | null>(null);

  const currentScreen = historyStack[historyStack.length - 1];

  // Simpan perubahan ke server. Tampilan sudah diperbarui duluan (optimistic),
  // kalau server gagal, user diberi tahu lewat toast.
  const sync = useCallback(<T,>(request: Promise<T>, onSuccess?: (data: T) => void) => {
    request.then(onSuccess).catch((err: unknown) => {
      setToastMessage(
        err instanceof Error ? `Gagal menyimpan ke server: ${err.message}` : 'Gagal menyimpan ke server.',
      );
    });
  }, []);

  const updateSettings = useCallback(
    (patch: Parameters<typeof api.updateSettings>[0]) => {
      setAppState((prev) => ({ ...prev, ...patch }));
      sync(api.updateSettings(patch));
    },
    [sync],
  );

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const navigate = useCallback((next: ScreenId) => {
    setHistoryStack((prev) => {
      if (prev[prev.length - 1] === next) return prev;
      if (ROOT_TABS.includes(next)) {
        return [next];
      }
      return [...prev, next];
    });
  }, []);

  const goBack = useCallback(() => {
    setHistoryStack((prev) => {
      if (prev.length <= 1) return ['beranda'];
      return prev.slice(0, -1);
    });
  }, []);

  // ---- Hasil konsultasi & notifikasi ----

  // Realtime: begitu psikolog menyimpan hasil, server mengirim event ke sini.
  useEffect(() => {
    return subscribeRealtime({
      onResult: ({ result, notification, inbox }) => {
        setAppState((prev) => ({
          ...prev,
          consultationResults: [result, ...prev.consultationResults.filter((r) => r.id !== result.id)],
          notifications: [notification, ...prev.notifications],
          bookings: prev.bookings.map((b) => (b.id === result.bookingId ? { ...b, status: 'selesai' } : b)),
          inbox,
        }));
        setToastMessage(notification.title);
      },
      // Setelah koneksi sempat putus, ambil ulang supaya tidak ada notifikasi yang terlewat.
      onReconnect: () => {
        api
          .getState()
          .then(({ state }) =>
            setAppState((prev) => ({
              ...prev,
              consultationResults: state.consultationResults,
              notifications: state.notifications,
              inbox: state.inbox,
            })),
          )
          .catch(() => undefined);
      },
    });
  }, []);

  const openResult = useCallback(
    (resultId: string | null) => {
      setFocusResultId(resultId);
      navigate('hasil-konsultasi');
    },
    [navigate],
  );

  const handleMarkResultRead = useCallback(
    (resultId: string) => {
      const now = new Date().toISOString();
      setAppState((prev) => ({
        ...prev,
        consultationResults: prev.consultationResults.map((r) => (r.id === resultId && !r.readAt ? { ...r, readAt: now } : r)),
        notifications: prev.notifications.map((n) => (n.resultId === resultId && !n.readAt ? { ...n, readAt: now } : n)),
      }));
      sync(api.markResultRead(resultId));
    },
    [sync],
  );

  const handleToggleResultTask = (resultId: string, index: number, done: boolean) => {
    setAppState((prev) => ({
      ...prev,
      consultationResults: prev.consultationResults.map((r) =>
        r.id === resultId ? { ...r, tasks: r.tasks.map((t, i) => (i === index ? { ...t, done } : t)) } : r,
      ),
    }));
    sync(api.setResultTaskDone(resultId, index, done));
  };

  const handleOpenNotification = (n: AppNotification) => {
    if (!n.readAt) {
      const now = new Date().toISOString();
      setAppState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((x) => (x.id === n.id ? { ...x, readAt: now } : x)),
      }));
      sync(api.markNotificationRead(n.id));
    }
    openResult(n.resultId);
  };

  const handleMarkAllNotificationsRead = () => {
    const now = new Date().toISOString();
    setAppState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((x) => (x.readAt ? x : { ...x, readAt: now })),
    }));
    sync(api.markAllNotificationsRead());
  };

  const handleCompleteOnboarding = () => {
    updateSettings({ onboardingDone: true });
    setHistoryStack(['beranda']);
  };

  const handleSelectMood = (mood: MoodType) => {
    const today = formatIsoDateOffset(0);
    setAppState((prev) => {
      const filtered = prev.moodHistory.filter((m) => m.date !== today);
      return {
        ...prev,
        todayMood: mood,
        moodHistory: [...filtered, { id: `mood-${today}`, date: today, mood }],
      };
    });
    sync(api.checkInMood(mood, today));
  };

  // Jumlah elemen taman disimpan di ref supaya posisi elemen baru bisa dihitung
  // langsung (tanpa bergantung pada kapan React menjalankan updater setState).
  const gardenCountRef = useRef(appState.gardenElements.length);
  useEffect(() => {
    gardenCountRef.current = appState.gardenElements.length;
  }, [appState.gardenElements.length]);

  const handleGrowGardenElement = useCallback((mood: MoodType): GardenElement => {
    const today = formatIsoDateOffset(0);
    const info = moodToGardenInfo(mood);
    const pos = computeGardenPlacement(gardenCountRef.current);
    gardenCountRef.current += 1;
    const created: GardenElement = {
      id: crypto.randomUUID(),
      date: today,
      createdAt: new Date().toISOString(),
      mood,
      kind: info.kind,
      x: pos.x,
      z: pos.z,
      rotation: pos.rotation,
      scale: pos.scale,
    };
    setAppState((prev) => ({
      ...prev,
      gardenElements: [...prev.gardenElements, created],
    }));
    sync(api.growGardenElement(created));
    return created;
  }, [sync]);

  const handleBookSession = async (payload: {
    psychologistId: string;
    date: string;
    timeSlot: string;
    period: 'pagi' | 'siang' | 'malam';
    mode: SessionMode;
  }) => {
    const psych = psychologists.find((p) => p.id === payload.psychologistId);
    try {
      // Booking dibuat di server; server juga mengirim pesan konfirmasi ke kotak masuk.
      const res = await api.createBooking(payload);
      if (res.payment) {
        // Sesi berbayar: buka popup pembayaran. Jadwal dibuat setelah pembayaran berhasil.
        setCheckout({ checkout: res.payment, purpose: 'konsultasi' });
        return;
      }
      const { booking, inbox, campus } = res;
      setAppState((prev) => ({
        ...prev,
        bookings: [booking, ...prev.bookings],
        inbox,
        campus,
      }));
      setActiveBookingId(booking.id);
      setToastMessage(`Sesi dengan ${psych?.name ?? 'psikolog'} berhasil dipesan.`);
      navigate('jadwal');
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Gagal memesan sesi. Coba lagi ya.');
    }
  };

  const handleJoinSession = (bookingId: string) => {
    const bk = appState.bookings.find((b) => b.id === bookingId);
    if (bk) {
      setSelectedPsychologistId(bk.psychologistId);
      setActiveBookingId(bk.id);
    }
    navigate('ruang-konsultasi');
  };

  const handleEndCall = (bookingId?: string) => {
    if (bookingId) {
      setAppState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId ? { ...b, status: 'selesai' } : b,
        ),
      }));
      sync(api.updateBooking(bookingId, { status: 'selesai' }));
    }
    setToastMessage('Sesi konsultasi telah selesai.');
    navigate('jadwal');
  };

  const handleRescheduleBooking = (bookingId: string, newDate: string, newSlot: string) => {
    setAppState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, date: newDate, timeSlot: newSlot } : b,
      ),
    }));
    sync(api.updateBooking(bookingId, { date: newDate, timeSlot: newSlot }));
    setToastMessage('Jadwal sesi berhasil diperbarui.');
  };

  const handleCancelBooking = (bookingId: string) => {
    setAppState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, status: 'dibatalkan' } : b,
      ),
    }));
    sync(
      api.updateBooking(bookingId, { status: 'dibatalkan' }).then(() => api.getCampus()),
      ({ campus }) => setAppState((prev) => ({ ...prev, campus })),
    );
    setToastMessage('Jadwal sesi dibatalkan.');
  };

  // Pesan jurnal sudah disimpan oleh server di endpoint /api/journal/chat,
  // di sini cukup memperbarui tampilan.
  const handleAddJournalMessages = (newMsgs: JournalMessage[]) => {
    setAppState((prev) => ({
      ...prev,
      journalMessages: [...prev.journalMessages, ...newMsgs],
    }));
  };

  const handleCompleteScreening = (result: ScreeningResult, answers: number[]) => {
    setAppState((prev) => ({ ...prev, screeningResult: result }));
    sync(api.submitScreening(answers), (saved) =>
      setAppState((prev) => ({ ...prev, screeningResult: saved })),
    );
  };

  const handleSendInboxMessage = (conversationId: string, text: string) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setAppState((prev) => ({
      ...prev,
      inbox: prev.inbox.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              messages: [
                ...c.messages,
                { id: `u-${Date.now()}`, sender: 'user', text, time },
              ],
            }
          : c,
      ),
    }));
    sync(api.sendInboxMessage(conversationId, text));
  };

  const handleMarkInboxRead = (conversationId: string) => {
    setAppState((prev) => ({
      ...prev,
      inbox: prev.inbox.map((c) =>
        c.id === conversationId ? { ...c, unreadCount: 0 } : c,
      ),
    }));
    sync(api.markInboxRead(conversationId));
  };

  const handleStartTrial = () => {
    sync(api.startTrial(), (subscription) => {
      setAppState((prev) => ({ ...prev, subscription }));
      setToastMessage('Uji coba gratis 7 hari MindaLega Plus aktif!');
    });
  };

  const handleSubscribePlus = (paymentMethod: string) => {
    sync(api.subscribePlus(paymentMethod), ({ payment }) => setCheckout({ checkout: payment, purpose: 'langganan' }));
  };

  /** Popup pembayaran ditutup: muat ulang data kalau berhasil (Plus aktif / jadwal baru). */
  const handlePaymentDone = async (status: PaymentStatus) => {
    const purpose = checkout?.purpose;
    setCheckout(null);
    if (status === 'berhasil') {
      try {
        const fresh = await api.getState();
        setAppState(fresh.state);
      } catch {
        // abaikan, data akan termuat ulang berikutnya
      }
      if (purpose === 'konsultasi') {
        setToastMessage('Pembayaran berhasil. Jadwal konsultasimu sudah dibuat.');
        navigate('jadwal');
      } else if (purpose === 'langganan') {
        setToastMessage('Pembayaran berhasil. MindaLega Plus aktif!');
      } else {
        setToastMessage('Pembayaran berhasil.');
      }
    } else if (status === 'menunggu') {
      setToastMessage('Pembayaran menunggu. Lanjutkan kapan saja dari Profil > Riwayat pembayaran.');
    } else if (status === 'gagal' || status === 'kedaluwarsa') {
      setToastMessage('Pembayaran tidak berhasil. Kamu bisa mencoba lagi.');
    }
  };

  const handleDowngradeToFree = () => {
    sync(api.downgradeToFree(), (subscription) => {
      setAppState((prev) => ({ ...prev, subscription }));
      setToastMessage('Paket kembali ke Paket Gratis.');
    });
  };

  const handleConsumeJournalQuota = () => {
    const today = formatIsoDateOffset(0);
    setAppState((prev) => {
      const currentCount = prev.dailyJournalDate === today ? prev.dailyJournalCount : 0;
      return {
        ...prev,
        dailyJournalDate: today,
        dailyJournalCount: currentCount + 1,
      };
    });
  };

  const todayIso = formatIsoDateOffset(0);
  const plusActive = hasPlusAccess(appState.subscription);
  const usedJournalToday =
    appState.dailyJournalDate === todayIso ? appState.dailyJournalCount : 0;
  const remainingFreeJournalMessages = getRemainingFreeJournalMessages(
    usedJournalToday,
    plusActive,
  );

  const unreadCount = appState.inbox.reduce((sum, c) => sum + c.unreadCount, 0);
  const unreadNotifications = appState.notifications.filter((n) => !n.readAt).length;
  const newResults: ConsultationResult[] = appState.consultationResults.filter((r) => !r.readAt);
  const activePsychologist =
    psychologists.find((p) => p.id === selectedPsychologistId) ?? psychologists[0];
  const activeBooking =
    appState.bookings.find((b) => b.id === activeBookingId) ?? null;

  const isOnboarding = currentScreen === 'onboarding';
  const isConsultation = currentScreen === 'ruang-konsultasi';
  const showBack = !ROOT_TABS.includes(currentScreen) && !isOnboarding;

  return (
    <PhoneShell
      currentScreen={currentScreen}
      title={SCREEN_TITLES[currentScreen]}
      userName={userName}
      showBack={showBack}
      onBack={goBack}
      onNavigate={navigate}
      onOpenSearch={() => {
        setSelectedFeelingId(null);
        navigate('daftar-psikolog');
      }}
      unreadCount={unreadCount}
      notificationCount={unreadNotifications}
      newResultCount={newResults.length}
      hideTopBar={isOnboarding}
      hideBottomNav={isOnboarding || isConsultation}
    >
      {checkout && (
        <PaymentSheet key={checkout.checkout.orderId} checkout={checkout.checkout} onDone={(status) => void handlePaymentDone(status)} />
      )}

      {toastMessage && (
        <div
          role="status"
          className="mx-5 mt-3 rounded-[12px] bg-[#2457BD] text-white px-3.5 py-2.5 text-[13px] font-medium"
        >
          {toastMessage}
        </div>
      )}

      {currentScreen === 'onboarding' && (
        <OnboardingView onComplete={handleCompleteOnboarding} />
      )}

      {currentScreen === 'beranda' && newResults.length > 0 && (
        <div className="px-5 pt-3 lg:px-10">
          <button
            type="button"
            onClick={() => openResult(newResults[0].id)}
            className="w-full text-left rounded-[18px] bg-[#2F6BE0] text-white p-4 flex items-center gap-3 cursor-pointer hover:bg-[#2457BD] transition-colors"
          >
            <span className="w-10 h-10 rounded-[12px] bg-white/15 flex items-center justify-center shrink-0" aria-hidden="true">
              <ClipboardCheck size={20} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[14px] font-bold">
                {newResults.length === 1 ? 'Hasil konsultasi baru sudah keluar' : `${newResults.length} hasil konsultasi baru`}
              </span>
              <span className="block text-[12px] text-white/85">
                Dari {psychologists.find((p) => p.id === newResults[0].psychologistId)?.name ?? 'psikolog'} · ketuk untuk membaca
              </span>
            </span>
          </button>
        </div>
      )}

      {currentScreen === 'beranda' && (
        <HomeView
          userName={userName}
          todayMood={appState.todayMood}
          moodHistory={appState.moodHistory}
          psychologists={psychologists}
          bookings={appState.bookings}
          subscription={appState.subscription}
          campus={appState.campus ?? null}
          onSelectMood={handleSelectMood}
          onNavigate={navigate}
          onSelectFeeling={(feelingId) => {
            setSelectedFeelingId(feelingId);
            navigate('daftar-psikolog');
          }}
          onSelectPsychologist={(id) => {
            setSelectedPsychologistId(id);
            navigate('detail-psikolog');
          }}
        />
      )}

      {currentScreen === 'perasaan' && (
        <FeelingsView
          onSelectFeeling={(feelingId) => {
            setSelectedFeelingId(feelingId);
            navigate('daftar-psikolog');
          }}
          onNavigate={navigate}
        />
      )}

      {currentScreen === 'daftar-psikolog' && (
        <PsychologistListView
          psychologists={psychologists}
          selectedFeelingId={selectedFeelingId}
          plusActive={plusActive}
          campus={appState.campus ?? null}
          onClearFeeling={() => setSelectedFeelingId(null)}
          onSelectPsychologist={(id) => {
            setSelectedPsychologistId(id);
            navigate('detail-psikolog');
          }}
          onOpenPremium={() => navigate('premium')}
        />
      )}

      {currentScreen === 'detail-psikolog' && (
        <PsychologistDetailView
          psychologist={activePsychologist}
          plusActive={plusActive}
          campus={appState.campus ?? null}
          onOpenPremium={() => navigate('premium')}
          onBookSession={handleBookSession}
        />
      )}

      {currentScreen === 'jadwal' && (
        <ScheduleView
          bookings={appState.bookings}
          psychologists={psychologists}
          moodHistory={appState.moodHistory}
          journalMessages={appState.journalMessages}
          screeningResult={appState.screeningResult}
          shareSummary={appState.shareSummaryToPsychologist}
          results={appState.consultationResults}
          onOpenResult={(id) => openResult(id)}
          onToggleShareSummary={(val) => updateSettings({ shareSummaryToPsychologist: val })}
          onJoinSession={handleJoinSession}
          onRescheduleBooking={handleRescheduleBooking}
          onCancelBooking={handleCancelBooking}
          onFindPsychologist={() => navigate('daftar-psikolog')}
        />
      )}

      {currentScreen === 'ruang-konsultasi' && (
        <ConsultationRoomView
          userName={userName}
          booking={activeBooking}
          psychologist={activePsychologist}
          anonymousMode={appState.anonymousMode}
          aliasName={appState.aliasName}
          onToggleAnonymous={(val) => updateSettings({ anonymousMode: val })}
          onEndCall={handleEndCall}
          onNavigate={navigate}
        />
      )}

      {currentScreen === 'skrining' && (
        <ScreeningView
          existingResult={appState.screeningResult}
          onComplete={handleCompleteScreening}
          onNavigate={navigate}
        />
      )}

      {currentScreen === 'jurnal' && (
        <JournalChatView
          messages={appState.journalMessages}
          currentMood={appState.todayMood}
          moodHistory={appState.moodHistory}
          plusActive={plusActive}
          remainingFreeMessages={remainingFreeJournalMessages}
          onConsumeFreeQuota={handleConsumeJournalQuota}
          onAddMessages={handleAddJournalMessages}
          onNavigate={navigate}
          onOpenPremium={() => navigate('premium')}
        />
      )}

      {currentScreen === 'pesan' && (
        <InboxView
          conversations={appState.inbox}
          psychologists={psychologists}
          onSendMessage={handleSendInboxMessage}
          onMarkRead={handleMarkInboxRead}
        />
      )}

      {currentScreen === 'profil' && (
        <ProfileView
          userName={user.name}
          userEmail={user.email}
          isGuest={user.isGuest}
          canResetDemo={canResetDemo}
          onLogout={onLogout}
          completedSessions={appState.bookings.filter((b) => b.status === 'selesai').length}
          checkInDays={appState.moodHistory.length}
          gardenCount={appState.gardenElements.length}
          anonymousMode={appState.anonymousMode}
          aliasName={appState.aliasName}
          reduceMotion={appState.reduceMotionPref}
          reminderEnabled={appState.reminderEnabled}
          subscription={appState.subscription}
          campus={appState.campus ?? null}
          onResumePayment={(c) => setCheckout({ checkout: c, purpose: 'lanjut' })}
          onToggleAnonymous={(val) => updateSettings({ anonymousMode: val })}
          onToggleReduceMotion={(val) => updateSettings({ reduceMotionPref: val })}
          onToggleReminder={(val) => updateSettings({ reminderEnabled: val })}
          onResetDemo={() => {
            sync(api.resetDemo(), ({ state }) => {
              setAppState(state);
              setActiveBookingId(
                state.bookings.find((b) => b.status === 'akan_datang')?.id ?? null,
              );
              setToastMessage('Data contoh berhasil dikembalikan.');
            });
          }}
          onNavigate={navigate}
          onOpenPremium={() => navigate('premium')}
        />
      )}

      {currentScreen === 'darurat' && (
        <EmergencyView onBack={() => navigate('beranda')} />
      )}

      {currentScreen === 'taman-tenang' && (
        <TamanTenangView
          gardenElements={appState.gardenElements}
          currentMood={appState.todayMood ?? 'tenang'}
          reduceMotion={appState.reduceMotionPref}
          plusActive={plusActive}
          onGrowElement={handleGrowGardenElement}
          onDone={() => navigate('beranda')}
          onNavigate={navigate}
          onOpenPremium={() => navigate('premium')}
        />
      )}

      {currentScreen === 'analisis-mood' && (
        <MoodAnalysisView
          moodHistory={appState.moodHistory}
          todayMood={appState.todayMood}
          onNavigate={navigate}
        />
      )}

      {currentScreen === 'hasil-konsultasi' && (
        <ConsultationResultsView
          results={appState.consultationResults}
          psychologists={psychologists}
          focusResultId={focusResultId}
          onMarkRead={handleMarkResultRead}
          onToggleTask={handleToggleResultTask}
          onFindPsychologist={() => navigate('daftar-psikolog')}
        />
      )}

      {currentScreen === 'notifikasi' && (
        <NotificationsView
          notifications={appState.notifications}
          onOpen={handleOpenNotification}
          onMarkAllRead={handleMarkAllNotificationsRead}
        />
      )}

      {currentScreen === 'premium' && (
        <PremiumView
          subscription={appState.subscription}
          onStartTrial={handleStartTrial}
          onSubscribePlus={handleSubscribePlus}
          onDowngradeToFree={handleDowngradeToFree}
          onBack={goBack}
        />
      )}
    </PhoneShell>
  );
}
