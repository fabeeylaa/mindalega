import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type {
  ConsultationResultInput,
  FollowUpPlan,
  Psychologist,
  PsychologistSession,
  RiskSignal,
} from '../types/mindalega';
import { api, subscribeRealtime, type ApiUser } from '../api/mindalega';
import { formatIndonesianDateLabel } from '../utils/logic';
import { PsychologistAvatar } from './MoodVisuals';
import { BrandMark } from './BrandLogo';
import { MOOD_COLORS } from './MoodAnalysisView';
import { FOLLOW_UP_LABEL, PROGRESS_LABEL } from './ConsultationResultsView';

type Group = 'perlu' | 'mendatang' | 'terkirim';

const cardShadow = 'shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)]';

function groupOf(s: PsychologistSession): Group | null {
  if (s.status === 'dibatalkan') return null;
  if (s.result) return 'terkirim';
  return s.status === 'selesai' ? 'perlu' : 'mendatang';
}

/**
 * Portal Psikolog: tampil kalau yang login adalah akun psikolog.
 * Berisi daftar sesi miliknya dan form untuk mengisi hasil konsultasi.
 */
export function PsychologistPortalView({ user, onLogout }: { user: ApiUser; onLogout: () => void }) {
  const [profile, setProfile] = useState<Psychologist | null>(null);
  const [sessions, setSessions] = useState<PsychologistSession[] | null>(null);
  const [group, setGroup] = useState<Group>('perlu');
  const [editing, setEditing] = useState<PsychologistSession | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [risks, setRisks] = useState<RiskSignal[]>([]);
  const [showHandled, setShowHandled] = useState(false);

  const load = useCallback(() => {
    setError(null);
    Promise.all([api.psychologistMe(), api.psychologistSessions(), api.psychologistRiskSignals()])
      .then(([p, s, r]) => {
        setProfile(p);
        setSessions(s);
        setRisks(r);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Gagal memuat data.'));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Realtime: sinyal risiko baru langsung muncul tanpa refresh.
  useEffect(
    () =>
      subscribeRealtime({
        onRiskSignal: ({ signal }) => {
          setRisks((prev) => [signal, ...prev.filter((x) => x.id !== signal.id)]);
          setToast(`Sinyal risiko baru dari ${signal.patient.displayName}. Cek bagian Sinyal risiko.`);
          api.psychologistSessions().then(setSessions).catch(() => undefined);
        },
        onReconnect: load,
      }),
    [load],
  );

  const openRisks = risks.filter((x) => x.status === 'baru');
  const handledRisks = risks.filter((x) => x.status === 'ditangani');

  const setRiskStatus = async (signal: RiskSignal, status: RiskSignal['status']) => {
    try {
      const updated = await api.psychologistSetRiskStatus(signal.id, status);
      setRisks((prev) => prev.map((x) => (x.id === signal.id ? { ...x, ...updated } : x)));
      api.psychologistSessions().then(setSessions).catch(() => undefined);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Gagal mengubah status sinyal.');
    }
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const counts = useMemo(() => {
    const c: Record<Group, number> = { perlu: 0, mendatang: 0, terkirim: 0 };
    for (const s of sessions ?? []) {
      const g = groupOf(s);
      if (g) c[g] += 1;
    }
    return c;
  }, [sessions]);

  const visible = (sessions ?? []).filter((s) => groupOf(s) === group);

  const markDone = async (s: PsychologistSession) => {
    try {
      await api.psychologistSetStatus(s.bookingId, 'selesai');
      setSessions((prev) => prev?.map((x) => (x.bookingId === s.bookingId ? { ...x, status: 'selesai' } : x)) ?? null);
      setEditing({ ...s, status: 'selesai' });
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Gagal mengubah status sesi.');
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF4FC]">
      <header className="bg-white border-b border-[#E3EAF5]">
        <div className="max-w-[1160px] mx-auto px-5 py-4 flex items-center gap-3">
          <BrandMark size={40} className="shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[16px] font-extrabold text-[#16213A] leading-tight">MindaLega · Portal Psikolog</p>
            <p className="text-[12px] text-[#5F6C85] truncate">{profile ? `${profile.name}, ${profile.degree}` : user.name}</p>
          </div>
          <a
            href="#sinyal-risiko"
            aria-label={openRisks.length > 0 ? `Sinyal risiko, ${openRisks.length} belum ditangani` : 'Sinyal risiko'}
            className={`relative w-10 h-10 rounded-[12px] flex items-center justify-center cursor-pointer ${
              openRisks.length > 0 ? 'bg-[#FCEBEB] text-[#D64545]' : 'text-[#5F6C85] hover:bg-[#EEF4FC]'
            }`}
          >
            <ShieldAlert size={18} />
            {openRisks.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D64545] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white box-content">
                {openRisks.length}
              </span>
            )}
          </a>
          <button
            type="button"
            onClick={load}
            aria-label="Muat ulang"
            className="w-10 h-10 rounded-[12px] flex items-center justify-center text-[#5F6C85] hover:bg-[#EEF4FC] cursor-pointer"
          >
            <RefreshCw size={17} />
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="h-10 px-3 rounded-[12px] border border-[#E3EAF5] text-[13px] font-semibold text-[#16213A] hover:bg-[#EEF4FC] flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut size={15} /> Keluar
          </button>
        </div>
      </header>

      <main className="max-w-[1160px] mx-auto px-5 py-5 space-y-4">
        {toast && (
          <div role="status" className="rounded-[12px] bg-[#2457BD] text-white px-3.5 py-2.5 text-[13px] font-medium">
            {toast}
          </div>
        )}
        {error && <p className="text-[13px] text-[#D64545]">{error}</p>}

        {risks.length > 0 && (
          <section
            id="sinyal-risiko"
            className={`rounded-[18px] bg-white p-4 space-y-3 scroll-mt-4 ${cardShadow} ${
              openRisks.length > 0 ? 'border border-[#F3C9C9]' : ''
            }`}
            aria-label="Sinyal risiko pasien"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="w-9 h-9 rounded-full bg-[#FCEBEB] text-[#D64545] flex items-center justify-center shrink-0">
                  <ShieldAlert size={18} />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-[#16213A]">
                    Sinyal risiko
                    {openRisks.length > 0 && (
                      <span className="ml-2 align-middle text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#D64545] text-white">
                        {openRisks.length} baru
                      </span>
                    )}
                  </h2>
                  <p className="text-[12px] text-[#5F6C85]">
                    Dari jurnal atau skrining pasien yang mengizinkan berbagi ringkasan. Ini penanda awal, bukan diagnosis.
                  </p>
                </div>
              </div>
              {handledRisks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHandled((v) => !v)}
                  className="text-[12px] font-semibold text-[#2F6BE0] whitespace-nowrap cursor-pointer"
                >
                  {showHandled ? 'Sembunyikan yang ditangani' : `Sudah ditangani (${handledRisks.length})`}
                </button>
              )}
            </div>

            {openRisks.length === 0 && !showHandled && (
              <p className="text-[13px] text-[#5F6C85]">Tidak ada sinyal baru. Semua sudah ditangani.</p>
            )}

            <div className="grid gap-2.5 lg:grid-cols-2">
              {[...openRisks, ...(showHandled ? handledRisks : [])].map((sig) => (
                <RiskCard key={sig.id} signal={sig} onSetStatus={setRiskStatus} />
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-white border border-[#E3EAF5] max-w-[560px]" role="tablist">
          {(
            [
              { id: 'perlu', label: 'Perlu diisi' },
              { id: 'mendatang', label: 'Akan datang' },
              { id: 'terkirim', label: 'Sudah dikirim' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={group === t.id}
              onClick={() => setGroup(t.id)}
              className={`min-h-[38px] rounded-[10px] text-[12.5px] font-semibold cursor-pointer whitespace-nowrap ${
                group === t.id ? 'bg-[#2F6BE0] text-white' : 'text-[#5F6C85] hover:text-[#16213A]'
              }`}
            >
              {t.label} ({counts[t.id]})
            </button>
          ))}
        </div>

        {sessions === null && !error && <p className="text-[13px] text-[#5F6C85]">Memuat sesi...</p>}
        {sessions && visible.length === 0 && (
          <div className="rounded-[16px] bg-white border border-[#E3EAF5] p-6 text-center">
            <ClipboardList size={26} className="mx-auto text-[#5F6C85]" strokeWidth={1.6} />
            <p className="text-[14px] font-semibold text-[#16213A] mt-2">Tidak ada sesi di sini</p>
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((s) => (
            <article key={s.bookingId} className={`rounded-[18px] bg-white p-4 space-y-3 ${cardShadow}`}>
              <div className="flex items-center gap-3">
                <PsychologistAvatar src="" name={s.patient.displayName} className="w-11 h-11 rounded-full" />
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-bold text-[#16213A] truncate">
                    {s.patient.displayName}
                    {s.patient.anonymous && <span className="ml-1.5 text-[11px] font-semibold text-[#6B54B8]">(anonim)</span>}
                    {s.riskOpen && (
                      <a
                        href="#sinyal-risiko"
                        className="ml-1.5 inline-flex items-center gap-1 align-middle text-[10.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#FCEBEB] text-[#D64545]"
                      >
                        <ShieldAlert size={11} /> Sinyal risiko
                      </a>
                    )}
                  </p>
                  <p className="text-[12px] text-[#5F6C85] flex items-center gap-1.5">
                    {s.mode === 'video' ? <Video size={12} /> : <MessageSquare size={12} />}
                    {formatIndonesianDateLabel(s.date)} · {s.timeSlot} WIB
                  </p>
                </div>
              </div>

              {s.sharedMoods && s.sharedMoods.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold text-[#5F6C85] mb-1">Mood 7 hari (dibagikan pasien)</p>
                  <div className="flex gap-1">
                    {s.sharedMoods.map((m) => (
                      <span
                        key={m.date}
                        title={`${m.date}: ${m.mood}`}
                        className="h-2.5 flex-1 rounded-full"
                        style={{ backgroundColor: MOOD_COLORS[m.mood] }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {s.result && (
                <div className="rounded-[12px] bg-[#F6F9FE] p-3 text-[12.5px] text-[#16213A] space-y-1">
                  <p className="line-clamp-2">{s.result.summary}</p>
                  <p className="text-[#5F6C85]">
                    Latihan dikerjakan pasien: {s.result.tasks.filter((t) => t.done).length}/{s.result.tasks.length} ·{' '}
                    {s.result.readAt ? 'Sudah dibaca pasien' : 'Belum dibaca'}
                  </p>
                </div>
              )}

              <div className="flex gap-2">
                {s.status === 'akan_datang' ? (
                  <button
                    type="button"
                    onClick={() => markDone(s)}
                    className="flex-1 min-h-[40px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[13px] font-semibold cursor-pointer"
                  >
                    Tandai selesai & isi hasil
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(s)}
                    className={`flex-1 min-h-[40px] rounded-[12px] text-[13px] font-semibold cursor-pointer ${
                      s.result
                        ? 'border border-[#E3EAF5] text-[#16213A] hover:bg-[#EEF4FC]'
                        : 'bg-[#2F6BE0] hover:bg-[#2457BD] text-white'
                    }`}
                  >
                    {s.result ? 'Lihat / ubah hasil' : 'Isi hasil konsultasi'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </main>

      {editing && (
        <ResultForm
          session={editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setSessions(
              (prev) =>
                prev?.map((x) => (x.bookingId === editing.bookingId ? { ...x, status: 'selesai', result: saved } : x)) ??
                null,
            );
            setEditing(null);
            setGroup('terkirim');
            setToast(`Hasil konsultasi terkirim ke ${editing.patient.displayName}. Pasien langsung mendapat notifikasi.`);
          }}
        />
      )}
    </div>
  );
}

function formatSignalTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function RiskCard({
  signal,
  onSetStatus,
}: {
  signal: RiskSignal;
  onSetStatus: (signal: RiskSignal, status: RiskSignal['status']) => void;
}) {
  const crisis = signal.level === 'krisis';
  const handled = signal.status === 'ditangani';
  return (
    <article
      className={`rounded-[14px] border p-3.5 space-y-2 ${
        handled ? 'border-[#E3EAF5] bg-[#F8FAFE] opacity-80' : crisis ? 'border-[#F3C9C9] bg-[#FFF7F7]' : 'border-[#F5DDB8] bg-[#FFFAF2]'
      }`}
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className={`text-[10.5px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
            crisis ? 'bg-[#D64545] text-white' : 'bg-[#F2A93B] text-white'
          }`}
        >
          {crisis ? 'Krisis' : 'Risiko tinggi'}
        </span>
        <p className="text-[14px] font-bold text-[#16213A] truncate">
          {signal.patient.displayName}
          {signal.patient.anonymous && <span className="ml-1 text-[11px] font-semibold text-[#6B54B8]">(anonim)</span>}
        </p>
        <span className="ml-auto text-[11px] text-[#5F6C85] tabular-nums">
          {signal.source === 'jurnal' ? 'Jurnal' : 'Skrining'} · {formatSignalTime(signal.createdAt)}
        </span>
      </div>
      <p className="text-[12.5px] font-semibold text-[#16213A]">{signal.reason}</p>
      {signal.excerpt && (
        <p className="text-[12.5px] text-[#5F6C85] italic border-l-2 border-[#E3EAF5] pl-2.5 line-clamp-3">
          “{signal.excerpt}”
        </p>
      )}
      <div className="flex justify-end">
        {handled ? (
          <button
            type="button"
            onClick={() => onSetStatus(signal, 'baru')}
            className="min-h-[34px] px-3 rounded-[10px] text-[12px] font-semibold text-[#5F6C85] hover:text-[#16213A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} /> Buka lagi
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSetStatus(signal, 'ditangani')}
            className="min-h-[34px] px-3 rounded-[10px] bg-white border border-[#E3EAF5] hover:bg-[#EEF4FC] text-[12px] font-semibold text-[#16213A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 size={14} /> Tandai sudah ditangani
          </button>
        )}
      </div>
    </article>
  );
}

function ResultForm({
  session,
  onClose,
  onSaved,
}: {
  session: PsychologistSession;
  onClose: () => void;
  onSaved: (r: NonNullable<PsychologistSession['result']>) => void;
}) {
  const r = session.result;
  const [summary, setSummary] = useState(r?.summary ?? '');
  const [advice, setAdvice] = useState(r?.advice ?? '');
  const [tasks, setTasks] = useState<string[]>(r?.tasks.map((t) => t.text) ?? ['']);
  const [followUp, setFollowUp] = useState<FollowUpPlan>(r?.followUp ?? '1_minggu');
  const [followUpNote, setFollowUpNote] = useState(r?.followUpNote ?? '');
  const [progressScore, setProgressScore] = useState<number | null>(r?.progressScore ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    if (summary.trim().length < 10) return setError('Ringkasan sesi minimal 10 karakter.');
    if (advice.trim().length < 5) return setError('Saran minimal 5 karakter.');
    const input: ConsultationResultInput = {
      summary,
      advice,
      tasks: tasks.map((t) => t.trim()).filter(Boolean),
      followUp,
      followUpNote: followUpNote.trim() || null,
      progressScore,
    };
    setSaving(true);
    try {
      onSaved(await api.psychologistSaveResult(session.bookingId, input));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.');
      setSaving(false);
    }
  };

  const label = 'block text-[13px] font-semibold text-[#16213A] mb-1.5';
  const field =
    'w-full rounded-[12px] border border-[#DCE6F4] bg-white px-3.5 py-2.5 text-[14px] text-[#16213A] outline-none focus:border-[#2F6BE0] focus:ring-2 focus:ring-[#2F6BE0]/15';

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center md:p-4" role="dialog" aria-modal="true" aria-label="Form hasil konsultasi">
      <form onSubmit={submit} className="w-full max-w-[620px] max-h-[94dvh] overflow-y-auto bg-white rounded-t-[24px] md:rounded-[20px] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-[#16213A]">Hasil konsultasi</h2>
            <p className="text-[12.5px] text-[#5F6C85]">
              {session.patient.displayName} · {formatIndonesianDateLabel(session.date)} · {session.timeSlot} WIB
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#EEF4FC] cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div>
          <label className={label} htmlFor="hk-summary">Ringkasan sesi</label>
          <textarea id="hk-summary" rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} className={field} placeholder="Apa yang dibahas, kondisi pasien, dan hal penting dari sesi ini." />
        </div>

        <div>
          <label className={label} htmlFor="hk-advice">Saran</label>
          <textarea id="hk-advice" rows={3} value={advice} onChange={(e) => setAdvice(e.target.value)} className={field} placeholder="Saran praktis yang bisa dicoba pasien sehari-hari." />
        </div>

        <div>
          <p className={label}>Tugas / latihan</p>
          <div className="space-y-2">
            {tasks.map((t, i) => (
              <div key={i} className="flex gap-2">
                <input
                  value={t}
                  onChange={(e) => setTasks((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                  className={field}
                  placeholder={`Latihan ${i + 1}, mis. napas 4-4-6 sebelum tidur`}
                  aria-label={`Latihan ${i + 1}`}
                />
                <button
                  type="button"
                  onClick={() => setTasks((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : ['']))}
                  aria-label="Hapus latihan"
                  className="w-11 shrink-0 rounded-[12px] border border-[#E3EAF5] text-[#5F6C85] hover:text-[#D64545] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          {tasks.length < 10 && (
            <button type="button" onClick={() => setTasks((prev) => [...prev, ''])} className="mt-2 text-[13px] font-semibold text-[#2F6BE0] flex items-center gap-1 cursor-pointer">
              <Plus size={15} /> Tambah latihan
            </button>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className={label} htmlFor="hk-follow">Tindak lanjut</label>
            <select id="hk-follow" value={followUp} onChange={(e) => setFollowUp(e.target.value as FollowUpPlan)} className={field}>
              {(Object.keys(FOLLOW_UP_LABEL) as FollowUpPlan[]).map((k) => (
                <option key={k} value={k}>
                  {FOLLOW_UP_LABEL[k]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="hk-note">Catatan tindak lanjut (opsional)</label>
            <input id="hk-note" value={followUpNote} onChange={(e) => setFollowUpNote(e.target.value)} className={field} placeholder="Mis. bahas catatan tidur" />
          </div>
        </div>

        <div>
          <p className={label}>Kemajuan pasien (opsional)</p>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setProgressScore(progressScore === n ? null : n)}
                aria-pressed={progressScore === n}
                className={`min-h-[52px] rounded-[12px] border text-[11px] font-semibold leading-tight px-1 cursor-pointer ${
                  progressScore === n ? 'bg-[#E6EEFD] border-[#2F6BE0] text-[#2F6BE0]' : 'bg-white border-[#E3EAF5] text-[#5F6C85]'
                }`}
              >
                <span className="block text-[15px] font-extrabold">{n}</span>
                {PROGRESS_LABEL[n]}
              </button>
            ))}
          </div>
          <p className="text-[11.5px] text-[#97A2B8] mt-1">Dipakai untuk grafik kemajuan di rekap 7 dan 30 hari pasien.</p>
        </div>

        {error && <p className="text-[13px] text-[#D64545]">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[46px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] disabled:opacity-60 text-white text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
        >
          <CheckCircle2 size={17} />
          {saving ? 'Mengirim...' : r ? 'Simpan perubahan & kabari pasien' : 'Simpan & kirim ke pasien'}
        </button>
        <p className="text-[11.5px] text-center text-[#97A2B8]">Hasil langsung tampil di aplikasi pasien dan hanya bisa dilihat oleh pasien ini dan kamu.</p>
      </form>
    </div>
  );
}
