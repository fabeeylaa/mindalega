import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Lightbulb,
  Lock,
  MessageSquare,
  Minus,
  NotebookPen,
  TrendingDown,
  TrendingUp,
  Video,
} from 'lucide-react';
import type {
  ConsultationRecap,
  ConsultationResult,
  FollowUpPlan,
  MoodType,
  Psychologist,
} from '../types/mindalega';
import { api } from '../api/mindalega';
import { MOOD_OPTIONS } from '../data/seedData';
import { formatIndonesianDateLabel } from '../utils/logic';
import { PsychologistAvatar } from './MoodVisuals';
import { MOOD_COLORS } from './MoodAnalysisView';

type Tab = 'sesi' | 'mingguan' | 'bulanan';

interface ConsultationResultsViewProps {
  results: ConsultationResult[];
  psychologists: Psychologist[];
  /** Hasil yang langsung dibuka (mis. dari notifikasi). */
  focusResultId: string | null;
  onMarkRead: (resultId: string) => void;
  onToggleTask: (resultId: string, index: number, done: boolean) => void;
  onFindPsychologist: () => void;
}

const cardShadow = 'shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)]';

export const FOLLOW_UP_LABEL: Record<FollowUpPlan, string> = {
  tidak_perlu: 'Belum perlu sesi lanjutan',
  '1_minggu': 'Sesi lanjutan 1 minggu lagi',
  '2_minggu': 'Sesi lanjutan 2 minggu lagi',
  '1_bulan': 'Sesi lanjutan 1 bulan lagi',
};

export const PROGRESS_LABEL: Record<number, string> = {
  1: 'Sedang berat',
  2: 'Butuh dukungan',
  3: 'Cukup stabil',
  4: 'Membaik',
  5: 'Jauh membaik',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function ConsultationResultsView({
  results,
  psychologists,
  focusResultId,
  onMarkRead,
  onToggleTask,
  onFindPsychologist,
}: ConsultationResultsViewProps) {
  const [tab, setTab] = useState<Tab>('sesi');
  const [openId, setOpenId] = useState<string | null>(focusResultId ?? results[0]?.id ?? null);
  const [recaps, setRecaps] = useState<{ weekly: ConsultationRecap; monthly: ConsultationRecap } | null>(null);
  const [recapError, setRecapError] = useState<string | null>(null);

  useEffect(() => {
    if (focusResultId) {
      setOpenId(focusResultId);
      setTab('sesi');
    }
  }, [focusResultId]);

  // Rekap dihitung di server. Diambil ulang setiap kali daftar hasil / centang tugas berubah.
  const resultsKey = results.map((r) => `${r.id}:${r.updatedAt}:${r.tasks.map((t) => (t.done ? 1 : 0)).join('')}`).join('|');
  useEffect(() => {
    let cancelled = false;
    api
      .getResults()
      .then((res) => !cancelled && setRecaps(res.recaps))
      .catch((err: unknown) => !cancelled && setRecapError(err instanceof Error ? err.message : 'Gagal memuat rekap.'));
    return () => {
      cancelled = true;
    };
  }, [resultsKey]);

  // Hasil yang dibuka otomatis ditandai sudah dibaca.
  useEffect(() => {
    const r = results.find((x) => x.id === openId);
    if (r && !r.readAt) onMarkRead(r.id);
  }, [openId, results, onMarkRead]);

  const psychOf = (id: string) => psychologists.find((p) => p.id === id);

  return (
    <div className="px-5 pt-4 pb-6 space-y-4 lg:px-10 lg:max-w-[860px]" data-testid="results-view">
      <div className="rounded-[16px] bg-[#E6EEFD] px-4 py-3 flex items-start gap-2.5 text-[12px] text-[#2457BD]">
        <Lock size={15} className="shrink-0 mt-0.5" />
        <p className="leading-snug">
          Hasil konsultasi bersifat rahasia. Hanya kamu dan psikolog yang menanganimu yang bisa membacanya.
        </p>
      </div>

      <div
        className="grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-white border border-[#E3EAF5]"
        role="tablist"
        aria-label="Jenis hasil"
      >
        {(
          [
            { id: 'sesi', label: 'Per sesi' },
            { id: 'mingguan', label: 'Rekap 7 hari' },
            { id: 'bulanan', label: '30 hari' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-[38px] rounded-[10px] text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id ? 'bg-[#2F6BE0] text-white' : 'text-[#5F6C85] hover:text-[#16213A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'sesi' &&
        (results.length === 0 ? (
          <div className="rounded-[16px] bg-white border border-[#E3EAF5] p-6 text-center space-y-3">
            <ClipboardCheck size={28} className="mx-auto text-[#5F6C85]" strokeWidth={1.6} />
            <div>
              <p className="text-[15px] font-semibold text-[#16213A]">Belum ada hasil konsultasi</p>
              <p className="text-[13px] text-[#5F6C85] mt-0.5">
                Setelah sesi selesai, psikolog akan menulis ringkasan, saran, dan latihan untukmu di sini.
              </p>
            </div>
            <button
              type="button"
              onClick={onFindPsychologist}
              className="min-h-[44px] px-5 rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[14px] font-semibold cursor-pointer"
            >
              Cari Psikolog
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {results.map((r) => {
              const psych = psychOf(r.psychologistId);
              const open = openId === r.id;
              const done = r.tasks.filter((t) => t.done).length;
              return (
                <article key={r.id} className={`rounded-[18px] bg-white ${cardShadow} overflow-hidden`}>
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : r.id)}
                    aria-expanded={open}
                    className="w-full text-left p-4 flex items-center gap-3 cursor-pointer"
                  >
                    <PsychologistAvatar
                      src={psych?.photo ?? ''}
                      name={psych?.name ?? 'Psikolog'}
                      className="w-12 h-12 rounded-full"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[14px] font-bold text-[#16213A] truncate">{psych?.name ?? 'Psikolog'}</p>
                        {!r.readAt && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#2F6BE0] text-white shrink-0">
                            Baru
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#5F6C85] flex items-center gap-1.5 mt-0.5">
                        {r.sessionMode === 'video' ? <Video size={12} /> : <MessageSquare size={12} />}
                        {formatIndonesianDateLabel(r.sessionDate)} · {r.sessionTime} WIB
                      </p>
                      {r.tasks.length > 0 && (
                        <p className="text-[11.5px] text-[#1F9D6B] font-semibold mt-0.5">
                          {done}/{r.tasks.length} latihan selesai
                        </p>
                      )}
                    </div>
                  </button>

                  {open && (
                    <div className="px-4 pb-4 space-y-3.5 border-t border-[#EEF2F8] pt-3.5">
                      <Section icon={<NotebookPen size={15} />} title="Ringkasan sesi">
                        <p className="text-[13px] text-[#16213A] leading-relaxed whitespace-pre-line">{r.summary}</p>
                      </Section>

                      <Section icon={<Lightbulb size={15} />} title="Saran dari psikolog">
                        <p className="text-[13px] text-[#16213A] leading-relaxed whitespace-pre-line">{r.advice}</p>
                      </Section>

                      {r.tasks.length > 0 && (
                        <Section icon={<ClipboardCheck size={15} />} title="Tugas & latihan">
                          <ul className="space-y-1.5">
                            {r.tasks.map((t, i) => (
                              <li key={`${r.id}-${i}`}>
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={t.done}
                                  onClick={() => onToggleTask(r.id, i, !t.done)}
                                  className={`w-full text-left flex items-start gap-2.5 rounded-[12px] border px-3 py-2.5 text-[13px] cursor-pointer transition-colors ${
                                    t.done
                                      ? 'bg-[#E3F5EC] border-[#BFE6D3] text-[#1F6E4E]'
                                      : 'bg-white border-[#E3EAF5] text-[#16213A] hover:bg-[#F6F9FE]'
                                  }`}
                                >
                                  {t.done ? (
                                    <CheckCircle2 size={17} className="shrink-0 text-[#1F9D6B]" />
                                  ) : (
                                    <Circle size={17} className="shrink-0 text-[#97A2B8]" />
                                  )}
                                  <span className={t.done ? 'line-through decoration-[#1F9D6B]/50' : ''}>{t.text}</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </Section>
                      )}

                      <Section icon={<CalendarClock size={15} />} title="Tindak lanjut">
                        <p className="text-[13px] font-semibold text-[#16213A]">{FOLLOW_UP_LABEL[r.followUp]}</p>
                        {r.followUpNote && <p className="text-[12.5px] text-[#5F6C85] mt-0.5">{r.followUpNote}</p>}
                        {r.followUp !== 'tidak_perlu' && (
                          <button
                            type="button"
                            onClick={onFindPsychologist}
                            className="mt-2 min-h-[38px] px-3.5 rounded-[10px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[12.5px] font-semibold cursor-pointer"
                          >
                            Jadwalkan sesi lanjutan
                          </button>
                        )}
                      </Section>

                      {r.progressScore && (
                        <p className="text-[12px] text-[#5F6C85]">
                          Catatan kemajuan dari psikolog:{' '}
                          <span className="font-semibold text-[#16213A]">
                            {PROGRESS_LABEL[r.progressScore]} ({r.progressScore}/5)
                          </span>
                        </p>
                      )}
                      <p className="text-[11px] text-[#97A2B8]">
                        Dikirim {new Date(r.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                        {r.updatedAt !== r.createdAt &&
                          ` · diperbarui ${new Date(r.updatedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ))}

      {tab !== 'sesi' &&
        (recaps ? (
          <RecapCard recap={tab === 'mingguan' ? recaps.weekly : recaps.monthly} onOpenResult={(id) => { setTab('sesi'); setOpenId(id); }} />
        ) : (
          <p className="text-[13px] text-[#5F6C85] text-center py-6">{recapError ?? 'Menyusun rekap...'}</p>
        ))}
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-[#2F6BE0] mb-1.5">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function RecapCard({ recap, onOpenResult }: { recap: ConsultationRecap; onOpenResult: (id: string) => void }) {
  const moods = useMemo(
    () =>
      (Object.keys(recap.moods.distribution) as MoodType[])
        .map((m) => ({ mood: m, count: recap.moods.distribution[m] }))
        .filter((x) => x.count > 0),
    [recap],
  );
  const totalMood = moods.reduce((a, b) => a + b.count, 0);
  const trendIcon =
    recap.progress?.trend === 'membaik' ? (
      <TrendingUp size={15} />
    ) : recap.progress?.trend === 'menurun' ? (
      <TrendingDown size={15} />
    ) : (
      <Minus size={15} />
    );

  return (
    <div className="space-y-3">
      <section className={`rounded-[18px] bg-white p-4 ${cardShadow}`}>
        <p className="text-[11.5px] font-semibold text-[#5F6C85]">
          {shortDate(recap.from)} – {shortDate(recap.to)} · dibuat otomatis
        </p>
        <h2 className="text-[16px] font-extrabold text-[#16213A] mt-0.5">
          {recap.rangeDays <= 7 ? 'Rekap mingguan' : 'Ringkasan 30 hari'}
        </h2>
        <p className="text-[13px] text-[#16213A] leading-relaxed mt-2">{recap.narrative}</p>
      </section>

      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="Sesi" value={String(recap.sessionCount)} />
        <Stat label="Latihan selesai" value={recap.tasks.total ? `${recap.tasks.percent}%` : '–'} />
        <Stat
          label="Kemajuan"
          value={recap.progress ? `${String(recap.progress.average).replace('.', ',')}/5` : '–'}
          extra={
            recap.progress && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2F6BE0] capitalize">
                {trendIcon}
                {recap.progress.trend}
              </span>
            )
          }
        />
      </div>

      {recap.tasks.total > 0 && (
        <section className={`rounded-[18px] bg-white p-4 ${cardShadow}`}>
          <p className="text-[13px] font-bold text-[#16213A]">
            {recap.tasks.done} dari {recap.tasks.total} latihan sudah dikerjakan
          </p>
          <div className="mt-2 h-2.5 rounded-full bg-[#EEF2F8] overflow-hidden">
            <div className="h-full rounded-full bg-[#1F9D6B]" style={{ width: `${recap.tasks.percent}%` }} />
          </div>
        </section>
      )}

      {totalMood > 0 && (
        <section className={`rounded-[18px] bg-white p-4 ${cardShadow}`}>
          <p className="text-[13px] font-bold text-[#16213A]">Mood yang kamu catat ({totalMood} hari)</p>
          <div className="mt-2 flex h-3 rounded-full overflow-hidden">
            {moods.map((m) => (
              <div
                key={m.mood}
                style={{ width: `${(m.count / totalMood) * 100}%`, backgroundColor: MOOD_COLORS[m.mood] }}
                title={`${m.mood}: ${m.count}`}
              />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-[#5F6C85]">
            {moods.map((m) => (
              <span key={m.mood} className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: MOOD_COLORS[m.mood] }} />
                {MOOD_OPTIONS.find((o) => o.id === m.mood)?.label ?? m.mood} · {m.count}
              </span>
            ))}
          </div>
        </section>
      )}

      {recap.advices.length > 0 && (
        <section className={`rounded-[18px] bg-white p-4 space-y-2.5 ${cardShadow}`}>
          <p className="text-[13px] font-bold text-[#16213A]">Saran dari psikolog di periode ini</p>
          {recap.advices.map((a) => (
            <button
              key={a.resultId}
              type="button"
              onClick={() => onOpenResult(a.resultId)}
              className="w-full text-left rounded-[12px] border border-[#E3EAF5] p-3 hover:bg-[#F6F9FE] cursor-pointer"
            >
              <p className="text-[11.5px] font-semibold text-[#2F6BE0]">
                {a.psychologistName} · {shortDate(a.sessionDate)}
              </p>
              <p className="text-[12.5px] text-[#16213A] mt-0.5 line-clamp-3">{a.advice}</p>
            </button>
          ))}
        </section>
      )}

      {recap.nextFollowUp && (
        <section className="rounded-[18px] bg-[#FDF1DD] p-4">
          <p className="text-[13px] font-bold text-[#16213A]">Sesi lanjutan berikutnya</p>
          <p className="text-[12.5px] text-[#5F6C85] mt-0.5">
            {FOLLOW_UP_LABEL[recap.nextFollowUp.plan]} dengan {recap.nextFollowUp.psychologistName}, sekitar{' '}
            {shortDate(recap.nextFollowUp.dueDate)}.
          </p>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, extra }: { label: string; value: string; extra?: React.ReactNode }) {
  return (
    <div className={`rounded-[16px] bg-white p-3 ${cardShadow}`}>
      <p className="text-[11px] font-semibold text-[#5F6C85]">{label}</p>
      <p className="text-[18px] font-extrabold text-[#16213A] tabular-nums">{value}</p>
      {extra}
    </div>
  );
}
