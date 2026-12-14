import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { ApiUser } from '../api/mindalega';
import { adminApi, downloadAdminCsv, type ExportKind } from '../api/admin';
import type {
  AdminCampus,
  AdminCampusInput,
  AdminOverview,
  AdminPsychologist,
  AdminRevenue,
  AdminRisk,
  PsychologistStatus,
} from '../types/admin';
import { BrandLogo } from './BrandLogo';

type Tab = 'ringkasan' | 'pendapatan' | 'psikolog' | 'risiko' | 'kampus' | 'ekspor';

const TABS: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
  { id: 'ringkasan', label: 'Ringkasan', icon: <LayoutDashboard size={18} /> },
  { id: 'pendapatan', label: 'Pendapatan & Plus', icon: <Wallet size={18} /> },
  { id: 'psikolog', label: 'Psikolog', icon: <Stethoscope size={18} /> },
  { id: 'risiko', label: 'Sinyal Risiko', icon: <ShieldAlert size={18} /> },
  { id: 'kampus', label: 'Paket Kampus', icon: <GraduationCap size={18} /> },
  { id: 'ekspor', label: 'Ekspor Laporan', icon: <FileSpreadsheet size={18} /> },
];

// ----------------------------------------------------------------- Format

const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
const rupiahShort = (n: number) =>
  n >= 1_000_000 ? `Rp${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt` : n >= 1000 ? `Rp${Math.round(n / 1000)} rb` : `Rp${n}`;
const num = (n: number) => n.toLocaleString('id-ID');
const pct = (n: number) => `${(n * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`;
const dayLabel = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function duration(min: number | null): string {
  if (min === null) return '-';
  if (min < 60) return `${min} mnt`;
  if (min < 60 * 24) return `${Math.floor(min / 60)} j ${min % 60} mnt`;
  return `${Math.floor(min / 1440)} hr ${Math.floor((min % 1440) / 60)} j`;
}
const todayIso = () => new Date().toLocaleDateString('en-CA');
const daysAgoIso = (d: number) => new Date(Date.now() - d * 86400000).toLocaleDateString('en-CA');

const card = 'rounded-[18px] bg-white border border-[#E3EAF5] shadow-[0_6px_20px_rgba(40,72,140,0.05)]';

// ------------------------------------------------------------- Komponen kecil

function StatTile({ label, value, sub, tone }: { label: string; value: string; sub?: React.ReactNode; tone?: 'warn' | 'bad' }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-[12px] font-semibold text-[#5F6C85]">{label}</p>
      <p
        className={`mt-1 text-[24px] font-extrabold tracking-[-0.02em] tabular-nums ${
          tone === 'bad' ? 'text-[#C23B3B]' : tone === 'warn' ? 'text-[#B7701A]' : 'text-[#16213A]'
        }`}
      >
        {value}
      </p>
      {sub && <p className="mt-0.5 text-[12px] text-[#5F6C85]">{sub}</p>}
    </div>
  );
}

function Section({ title, desc, action, children }: { title: string; desc?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={`${card} p-5 space-y-4 break-inside-avoid`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-[#16213A]">{title}</h2>
          {desc && <p className="text-[12.5px] text-[#5F6C85] mt-0.5">{desc}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Grafik batang satu seri. Satu warna (biru brand), angka di tooltip saat disorot,
 * dan tabel tersembunyi untuk pembaca layar.
 */
function BarChart({
  data,
  format,
  height = 180,
  caption,
}: {
  data: Array<{ label: string; value: number; detail?: string }>;
  format: (n: number) => string;
  height?: number;
  caption: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = [0, 0.5, 1].map((t) => Math.round(max * t));
  return (
    <figure className="m-0">
      <div className="flex gap-2">
        <div className="flex flex-col justify-between text-[10.5px] text-[#97A2B8] tabular-nums text-right w-12 shrink-0" style={{ height }} aria-hidden="true">
          {[...ticks].reverse().map((t, i) => (
            <span key={i}>{format(t)}</span>
          ))}
        </div>
        <div className="relative flex-1 min-w-0" style={{ height }} onMouseLeave={() => setHover(null)}>
          {[0, 0.5, 1].map((t) => (
            <div key={t} className="absolute left-0 right-0 border-t border-[#EEF2F8]" style={{ bottom: `${t * 100}%` }} aria-hidden="true" />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => (
              <div
                key={d.label}
                className="relative flex-1 h-full flex items-end justify-center"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                tabIndex={0}
                aria-label={`${d.label}: ${format(d.value)}`}
              >
                <div
                  className={`w-full max-w-[44px] rounded-t-[4px] transition-colors ${hover === i ? 'bg-[#2457BD]' : 'bg-[#2F6BE0]'}`}
                  style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}
                />
                {hover === i && (
                  <div className="absolute bottom-full mb-1 z-10 whitespace-nowrap rounded-[10px] bg-[#16213A] text-white text-[11.5px] px-2.5 py-1.5 shadow-lg pointer-events-none">
                    <p className="font-semibold">{d.label}</p>
                    <p className="tabular-nums">{format(d.value)}</p>
                    {d.detail && <p className="text-white/75">{d.detail}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex gap-[2px] pl-14 mt-1.5" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.label} className="flex-1 text-center text-[10.5px] text-[#5F6C85] truncate">
            {data.length > 10 && i % 2 === 1 ? '' : d.label}
          </span>
        ))}
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <table className="sr-only">
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th>{d.label}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function Pill({ children, tone }: { children: React.ReactNode; tone: 'green' | 'amber' | 'red' | 'gray' | 'blue' }) {
  const map = {
    green: 'bg-[#E3F5EC] text-[#1F7A55]',
    amber: 'bg-[#FFF1DC] text-[#9A5B0B]',
    red: 'bg-[#FCEBEB] text-[#B83434]',
    gray: 'bg-[#EEF2F8] text-[#5F6C85]',
    blue: 'bg-[#E6EEFD] text-[#2457BD]',
  } as const;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${map[tone]}`}>{children}</span>;
}

const th = 'text-left text-[11.5px] font-semibold text-[#5F6C85] px-3 py-2 whitespace-nowrap';
const td = 'px-3 py-2.5 text-[13px] text-[#16213A] border-t border-[#EEF2F8] align-top';

// ------------------------------------------------------------------ Portal

export function AdminPortalView({ user, onLogout }: { user: ApiUser; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('ringkasan');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [revenue, setRevenue] = useState<AdminRevenue | null>(null);
  const [psychs, setPsychs] = useState<AdminPsychologist[] | null>(null);
  const [risk, setRisk] = useState<AdminRisk | null>(null);
  const [campus, setCampus] = useState<AdminCampus[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setError(null);
    setLoading(true);
    Promise.all([adminApi.overview(), adminApi.revenue(6), adminApi.psychologists(), adminApi.risk(), adminApi.campus()])
      .then(([o, r, p, k, c]) => {
        setOverview(o);
        setRevenue(r);
        setPsychs(p);
        setRisk(k);
        setCampus(c);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Gagal memuat data admin.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const badges: Partial<Record<Tab, number>> = {
    psikolog: overview?.psychologists.pending ?? 0,
    risiko: overview?.risk.open ?? 0,
  };
  const current = TABS.find((t) => t.id === tab)!;

  return (
    <div className="min-h-screen bg-[#EEF4FC] lg:flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden lg:flex print:hidden w-[256px] shrink-0 flex-col bg-white border-r border-[#E3EAF5] px-4 py-6 sticky top-0 h-screen">
        <div className="px-3 flex items-center gap-2">
          <BrandLogo size={36} />
          <span className="text-[10.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-[#16213A] text-white">Admin</span>
        </div>
        <nav className="mt-8 space-y-1" aria-label="Menu admin">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`w-full h-11 px-3 rounded-[12px] flex items-center gap-3 text-[14px] cursor-pointer transition-colors ${
                tab === t.id ? 'bg-[#E6EEFD] text-[#2F6BE0] font-bold' : 'text-[#5F6C85] font-semibold hover:bg-[#F3F7FE] hover:text-[#16213A]'
              }`}
            >
              {t.icon}
              <span className="flex-1 text-left">{t.label}</span>
              {(badges[t.id] ?? 0) > 0 && (
                <span className={`min-w-[20px] h-5 px-1.5 rounded-full text-white text-[11px] font-bold flex items-center justify-center ${t.id === 'risiko' ? 'bg-[#D64545]' : 'bg-[#F2A93B]'}`}>
                  {badges[t.id]}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-[14px] bg-[#F6F9FE] p-3">
          <p className="text-[13px] font-bold text-[#16213A] truncate">{user.name}</p>
          <p className="text-[11.5px] text-[#5F6C85] truncate">{user.email}</p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-2.5 w-full h-9 rounded-[10px] border border-[#E3EAF5] bg-white text-[13px] font-semibold text-[#16213A] hover:bg-[#EEF4FC] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut size={14} /> Keluar
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        {/* Header */}
        <header className="print:hidden sticky top-0 z-20 bg-[#EEF4FC]/95 backdrop-blur border-b border-[#E3EAF5] lg:border-0">
          <div className="max-w-[1240px] mx-auto px-5 lg:px-8 pt-4 pb-3 flex items-center gap-3">
            <div className="lg:hidden">
              <BrandLogo size={30} />
            </div>
            <h1 className="hidden lg:block flex-1 text-[24px] font-extrabold tracking-[-0.02em] text-[#16213A]">{current.label}</h1>
            <div className="flex-1 lg:hidden" />
            <button
              type="button"
              onClick={load}
              aria-label="Muat ulang data"
              className="w-10 h-10 rounded-[12px] bg-white border border-[#E3EAF5] text-[#5F6C85] hover:text-[#16213A] flex items-center justify-center cursor-pointer"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-3 rounded-[12px] bg-white border border-[#E3EAF5] text-[13px] font-semibold text-[#16213A] hover:bg-[#F6F9FE] flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={15} /> <span className="hidden sm:inline">Cetak / PDF</span>
            </button>
            <button type="button" onClick={onLogout} className="lg:hidden h-10 px-3 rounded-[12px] bg-white border border-[#E3EAF5] text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer">
              <LogOut size={14} />
            </button>
          </div>
          {/* Tab (HP & tablet) */}
          <div className="lg:hidden flex gap-1.5 overflow-x-auto no-scrollbar px-5 pb-3">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 h-9 px-3 rounded-full text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer ${
                  tab === t.id ? 'bg-[#2F6BE0] text-white' : 'bg-white border border-[#E3EAF5] text-[#5F6C85]'
                }`}
              >
                {t.label}
                {(badges[t.id] ?? 0) > 0 && <span className="text-[10.5px] font-bold">({badges[t.id]})</span>}
              </button>
            ))}
          </div>
        </header>

        <main className="max-w-[1240px] mx-auto px-5 lg:px-8 pb-10 pt-2 space-y-5">
          <h1 className="hidden print:block text-[20px] font-extrabold text-[#16213A]">
            Laporan MindaLega · {current.label} · {new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}
          </h1>
          {toast && (
            <div role="status" className="print:hidden fixed bottom-5 right-5 z-50 rounded-[12px] bg-[#16213A] text-white px-4 py-3 text-[13px] font-medium shadow-lg">
              {toast}
            </div>
          )}
          {error && (
            <div role="alert" className="rounded-[12px] bg-[#FCEBEB] text-[#B83434] px-4 py-3 text-[13px] font-medium">
              {error}
            </div>
          )}

          {tab === 'ringkasan' && overview && <OverviewTab o={overview} onGo={setTab} />}
          {tab === 'pendapatan' && revenue && <RevenueTab r={revenue} />}
          {tab === 'psikolog' && psychs && (
            <PsychologistsTab
              list={psychs}
              onChange={async (p, status) => {
                try {
                  const res = await adminApi.setPsychologistStatus(p.id, status);
                  setPsychs((prev) => prev?.map((x) => (x.id === p.id ? { ...x, ...res } : x)) ?? null);
                  adminApi.overview().then(setOverview).catch(() => undefined);
                  setToast(
                    status === 'aktif'
                      ? `${p.name} aktif dan tampil di daftar psikolog pasien.`
                      : status === 'nonaktif'
                        ? `${p.name} dinonaktifkan dan disembunyikan dari pasien.`
                        : `${p.name} dikembalikan ke status menunggu.`,
                  );
                } catch (err) {
                  setToast(err instanceof Error ? err.message : 'Gagal mengubah status.');
                }
              }}
            />
          )}
          {tab === 'risiko' && risk && (
            <RiskTab
              r={risk}
              onSamples={async (action) => {
                try {
                  if (action === 'buat') {
                    const { created } = await adminApi.createRiskSamples();
                    setToast(`${created} sinyal risiko contoh dibuat.`);
                  } else {
                    const { removed } = await adminApi.clearRiskSamples();
                    setToast(removed > 0 ? `${removed} sinyal risiko contoh dihapus.` : 'Tidak ada sinyal contoh untuk dihapus.');
                  }
                  load();
                } catch (err) {
                  setToast(err instanceof Error ? err.message : 'Gagal memproses data contoh.');
                }
              }}
            />
          )}
          {tab === 'kampus' && campus && (
            <CampusTab
              list={campus}
              onToast={setToast}
              onSaved={(c, isNew) => {
                setCampus((prev) => (isNew ? [...(prev ?? []), c] : prev?.map((x) => (x.id === c.id ? c : x)) ?? null));
                setToast(isNew ? `${c.name} ditambahkan.` : `Perubahan ${c.name} disimpan.`);
              }}
            />
          )}
          {tab === 'ekspor' && <ExportTab onToast={setToast} />}
          {!error && !overview && <p className="text-[13px] text-[#5F6C85]">Memuat data...</p>}
        </main>
      </div>
    </div>
  );
}

// --------------------------------------------------------------- Ringkasan

function OverviewTab({ o, onGo }: { o: AdminOverview; onGo: (t: Tab) => void }) {
  const growth = o.revenue.prevMonth > 0 ? (o.revenue.month - o.revenue.prevMonth) / o.revenue.prevMonth : null;
  return (
    <div className="space-y-5">
      {(o.psychologists.pending > 0 || o.risk.open > 0) && (
        <div className="grid gap-3 md:grid-cols-2 print:hidden">
          {o.risk.open > 0 && (
            <button type="button" onClick={() => onGo('risiko')} className="text-left rounded-[16px] bg-[#FCEBEB] border border-[#F3C9C9] p-4 flex items-center gap-3 cursor-pointer">
              <ShieldAlert className="text-[#D64545] shrink-0" size={22} />
              <span className="text-[13.5px] text-[#16213A]">
                <b>{o.risk.open} sinyal risiko</b> belum ditangani psikolog. Lihat waktu responsnya.
              </span>
            </button>
          )}
          {o.psychologists.pending > 0 && (
            <button type="button" onClick={() => onGo('psikolog')} className="text-left rounded-[16px] bg-[#FFF6E8] border border-[#F5DDB8] p-4 flex items-center gap-3 cursor-pointer">
              <Stethoscope className="text-[#B7701A] shrink-0" size={22} />
              <span className="text-[13.5px] text-[#16213A]">
                <b>{o.psychologists.pending} psikolog</b> menunggu verifikasi.
              </span>
            </button>
          )}
        </div>
      )}

      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <StatTile label="Total pengguna" value={num(o.users.total)} sub={`+${num(o.users.newMonth)} bulan ini · +${num(o.users.newToday)} hari ini`} />
        <StatTile label="Pengguna aktif" value={num(o.users.active7d)} sub={`7 hari terakhir · ${num(o.users.active30d)} dalam 30 hari`} />
        <StatTile label="Pendapatan hari ini" value={rupiah(o.revenue.today)} />
        <StatTile
          label="Pendapatan bulan ini"
          value={rupiah(o.revenue.month)}
          sub={growth === null ? 'Belum ada data bulan lalu' : `${growth >= 0 ? '+' : ''}${pct(growth)} dibanding bulan lalu (${rupiahShort(o.revenue.prevMonth)})`}
        />
        <StatTile label="Sesi konsultasi hari ini" value={num(o.sessions.today)} />
        <StatTile
          label="Sesi bulan ini"
          value={num(o.sessions.month)}
          sub={`${num(o.sessions.completedMonth)} selesai · ${num(o.sessions.upcomingMonth)} akan datang · ${num(o.sessions.canceledMonth)} batal`}
        />
        <StatTile label="Pelanggan Plus aktif" value={num(o.plus.active)} sub={`MRR ${rupiah(o.plus.mrr)}`} />
        <StatTile label="Psikolog aktif" value={num(o.psychologists.active)} sub={`${o.psychologists.pending} menunggu verifikasi`} />
      </div>

      <Section title="Pendaftar baru" desc={`14 hari terakhir · ${num(o.users.new7d)} orang dalam 7 hari terakhir`}>
        <BarChart
          data={o.signups.map((s) => ({ label: dayLabel(s.day), value: s.count }))}
          format={(n) => `${num(n)} orang`}
          height={160}
          caption="Jumlah pendaftar baru per hari selama 14 hari terakhir"
        />
      </Section>
    </div>
  );
}

// ------------------------------------------------------ Pendapatan & Plus

function RevenueTab({ r }: { r: AdminRevenue }) {
  const p = r.plus;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <StatTile label="MRR (pendapatan berulang)" value={rupiah(p.mrr)} sub={`${num(p.activePlus)} pelanggan × ${rupiah(p.price)}`} />
        <StatTile label="Pelanggan Plus aktif" value={num(p.activePlus)} sub={`${num(p.activeTrial)} sedang uji coba gratis`} />
        <StatTile label="Pelanggan baru bulan ini" value={`+${num(p.newThisMonth)}`} />
        <StatTile
          label="Berhenti bulan ini"
          value={num(p.churnedThisMonth)}
          sub={`Churn ${pct(p.churnRate)}`}
          tone={p.churnRate > 0.15 ? 'bad' : p.churnRate > 0.08 ? 'warn' : undefined}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Pendapatan per bulan" desc={`Bulan ini ${rupiah(r.month.total)}: langganan ${rupiahShort(r.month.langganan)}, konsultasi ${rupiahShort(r.month.konsultasi)}`}>
          <BarChart
            data={r.trend.map((t) => ({
              label: monthLabel(t.month),
              value: t.total,
              detail: `Langganan ${rupiahShort(t.langganan)} · Konsultasi ${rupiahShort(t.konsultasi)}`,
            }))}
            format={rupiahShort}
            caption="Total pendapatan per bulan, enam bulan terakhir"
          />
        </Section>
        <Section title="Pelanggan Plus yang membayar" desc="Jumlah pelanggan yang membayar langganan di tiap bulan">
          <BarChart
            data={r.trend.map((t) => ({ label: monthLabel(t.month), value: t.plusSubscribers }))}
            format={(n) => `${num(n)} orang`}
            caption="Jumlah pelanggan Plus yang membayar per bulan"
          />
        </Section>
      </div>

      <Section title="Rincian per bulan">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={th}>Bulan</th>
                <th className={`${th} text-right`}>Langganan Plus</th>
                <th className={`${th} text-right`}>Konsultasi</th>
                <th className={`${th} text-right`}>Total</th>
                <th className={`${th} text-right`}>Pelanggan membayar</th>
              </tr>
            </thead>
            <tbody>
              {[...r.trend].reverse().map((t) => (
                <tr key={t.month}>
                  <td className={td}>{monthLabel(t.month)}</td>
                  <td className={`${td} text-right tabular-nums`}>{rupiah(t.langganan)}</td>
                  <td className={`${td} text-right tabular-nums`}>{rupiah(t.konsultasi)}</td>
                  <td className={`${td} text-right tabular-nums font-semibold`}>{rupiah(t.total)}</td>
                  <td className={`${td} text-right tabular-nums`}>{num(t.plusSubscribers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Transaksi terbaru" desc="50 transaksi terakhir. Unduh semua lewat menu Ekspor Laporan.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr>
                <th className={th}>Waktu</th>
                <th className={th}>Kode</th>
                <th className={th}>Keterangan</th>
                <th className={th}>Pelanggan</th>
                <th className={th}>Metode</th>
                <th className={`${th} text-right`}>Jumlah</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {r.transactions.map((t) => (
                <tr key={t.id}>
                  <td className={`${td} whitespace-nowrap text-[#5F6C85]`}>{dateTime(t.createdAt)}</td>
                  <td className={`${td} font-mono text-[12px]`}>{t.code}</td>
                  <td className={td}>
                    <Pill tone={t.type === 'langganan' ? 'blue' : 'gray'}>{t.type === 'langganan' ? 'Plus' : 'Konsultasi'}</Pill>{' '}
                    <span className="ml-1">{t.description}</span>
                  </td>
                  <td className={td}>{t.customer}</td>
                  <td className={`${td} text-[#5F6C85]`}>{t.method ?? '-'}</td>
                  <td className={`${td} text-right tabular-nums font-semibold`}>{rupiah(t.amount)}</td>
                  <td className={td}>
                    <Pill tone={t.status === 'berhasil' ? 'green' : t.status === 'refund' || t.status === 'menunggu' ? 'amber' : 'red'}>
                      {{ berhasil: 'Berhasil', refund: 'Refund', menunggu: 'Menunggu', kedaluwarsa: 'Kedaluwarsa', gagal: 'Gagal' }[t.status]}
                    </Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

// -------------------------------------------------------------- Psikolog

const STATUS_LABEL: Record<PsychologistStatus, string> = { menunggu: 'Menunggu verifikasi', aktif: 'Aktif', nonaktif: 'Nonaktif' };

function PsychologistsTab({
  list,
  onChange,
}: {
  list: AdminPsychologist[];
  onChange: (p: AdminPsychologist, status: PsychologistStatus) => void;
}) {
  const [filter, setFilter] = useState<'semua' | PsychologistStatus>('semua');
  const counts = useMemo(
    () => ({
      semua: list.length,
      menunggu: list.filter((p) => p.status === 'menunggu').length,
      aktif: list.filter((p) => p.status === 'aktif').length,
      nonaktif: list.filter((p) => p.status === 'nonaktif').length,
    }),
    [list],
  );
  const visible = list.filter((p) => filter === 'semua' || p.status === filter);
  const btn = 'h-8 px-3 rounded-[10px] text-[12px] font-semibold cursor-pointer whitespace-nowrap';

  return (
    <Section
      title="Kelola psikolog"
      desc="Hanya psikolog berstatus Aktif yang tampil di aplikasi pasien. Cek nomor STR/SIPP sebelum menyetujui."
    >
      <div className="flex flex-wrap gap-1.5 print:hidden" role="tablist">
        {(['semua', 'menunggu', 'aktif', 'nonaktif'] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`h-8 px-3 rounded-full text-[12.5px] font-semibold cursor-pointer ${
              filter === f ? 'bg-[#2F6BE0] text-white' : 'bg-[#F3F7FE] text-[#5F6C85] hover:text-[#16213A]'
            }`}
          >
            {f === 'semua' ? 'Semua' : STATUS_LABEL[f]} ({counts[f]})
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px]">
          <thead>
            <tr>
              <th className={th}>Psikolog</th>
              <th className={th}>Status</th>
              <th className={th}>STR / SIPP</th>
              <th className={`${th} text-right`}>Rating</th>
              <th className={`${th} text-right`}>Sesi bulan ini</th>
              <th className={`${th} text-right`}>Total sesi</th>
              <th className={`${th} text-right`}>Pendapatan bulan ini</th>
              <th className={`${th} text-right`}>Sinyal terbuka</th>
              <th className={`${th} print:hidden`}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <td className={td}>
                  <p className="font-bold">{p.name}</p>
                  <p className="text-[12px] text-[#5F6C85]">
                    {p.specialization}
                    {p.campusCovered && ' · Mitra kampus'}
                  </p>
                </td>
                <td className={td}>
                  <Pill tone={p.status === 'aktif' ? 'green' : p.status === 'menunggu' ? 'amber' : 'gray'}>{STATUS_LABEL[p.status]}</Pill>
                  {p.status === 'menunggu' && <p className="text-[11px] text-[#5F6C85] mt-1">Daftar {dateTime(p.registeredAt)}</p>}
                </td>
                <td className={`${td} text-[12.5px] whitespace-nowrap`}>{p.licenseNumber ?? <span className="text-[#C23B3B]">Belum ada</span>}</td>
                <td className={`${td} text-right tabular-nums`}>
                  {p.reviewCount > 0 ? (
                    <>
                      {p.rating.toLocaleString('id-ID', { minimumFractionDigits: 1 })}
                      <span className="text-[11.5px] text-[#5F6C85]"> ({num(p.reviewCount)})</span>
                    </>
                  ) : (
                    '-'
                  )}
                </td>
                <td className={`${td} text-right tabular-nums`}>{num(p.sessionsMonth)}</td>
                <td className={`${td} text-right tabular-nums`}>{num(p.sessionsTotal)}</td>
                <td className={`${td} text-right tabular-nums`}>{rupiah(p.revenueMonth)}</td>
                <td className={`${td} text-right tabular-nums`}>{p.openRisks > 0 ? <Pill tone="red">{p.openRisks}</Pill> : '0'}</td>
                <td className={`${td} print:hidden`}>
                  <div className="flex gap-1.5">
                    {p.status === 'menunggu' && (
                      <>
                        <button type="button" onClick={() => onChange(p, 'aktif')} className={`${btn} bg-[#2F6BE0] hover:bg-[#2457BD] text-white`}>
                          Setujui
                        </button>
                        <button type="button" onClick={() => onChange(p, 'nonaktif')} className={`${btn} border border-[#E3EAF5] text-[#B83434] hover:bg-[#FCEBEB]`}>
                          Tolak
                        </button>
                      </>
                    )}
                    {p.status === 'aktif' && (
                      <button type="button" onClick={() => onChange(p, 'nonaktif')} className={`${btn} border border-[#E3EAF5] text-[#16213A] hover:bg-[#F3F7FE]`}>
                        Nonaktifkan
                      </button>
                    )}
                    {p.status === 'nonaktif' && (
                      <button type="button" onClick={() => onChange(p, 'aktif')} className={`${btn} border border-[#E3EAF5] text-[#2F6BE0] hover:bg-[#E6EEFD]`}>
                        Aktifkan
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <p className="text-[13px] text-[#5F6C85] py-6 text-center">Tidak ada psikolog di sini.</p>}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------- Sinyal risiko

function RiskTab({ r, onSamples }: { r: AdminRisk; onSamples: (action: 'buat' | 'hapus') => Promise<void> }) {
  const s = r.summary;
  const handledPct = s.total > 0 ? s.handled / s.total : 0;
  const [busy, setBusy] = useState<'buat' | 'hapus' | null>(null);
  const run = async (action: 'buat' | 'hapus') => {
    if (busy) return;
    setBusy(action);
    await onSamples(action);
    setBusy(null);
  };
  const sampleBtn = 'h-9 px-3 rounded-[10px] text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60';

  const explainer = (
    <div className="rounded-[16px] bg-white border border-[#E3EAF5] p-5 space-y-3" data-testid="risk-explainer">
      <div className="flex items-start gap-3">
        <span className="h-9 w-9 shrink-0 rounded-[10px] bg-[#EAF1FD] text-[#2F6BE0] flex items-center justify-center">
          <ShieldAlert size={18} />
        </span>
        <div className="space-y-1.5">
          <h2 className="text-[15px] font-bold text-[#16213A]">Apa itu Sinyal Risiko?</h2>
          <p className="text-[13px] text-[#5F6C85] leading-relaxed">
            Sistem peringatan dini. Kalau tulisan jurnal pasien mengandung tanda krisis (misalnya ingin menyakiti diri) atau
            skor skriningnya sangat tinggi, MindaLega otomatis mengirim sinyal ke psikolog pasien itu supaya cepat
            ditindaklanjuti. Pasien juga langsung diarahkan ke Bantuan Darurat.
          </p>
          <p className="text-[13px] text-[#5F6C85] leading-relaxed">
            Di sini admin memantau <b className="text-[#16213A]">berapa kasus yang masuk dan seberapa cepat psikolog merespons</b>.
            Nama pasien, isi jurnal, dan jawaban skrining tidak ditampilkan; hanya psikolog pasien yang bisa melihatnya, dan hanya
            kalau pasien mengizinkan.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-12 print:hidden">
        <button
          type="button"
          onClick={() => run('buat')}
          disabled={busy !== null}
          className={`${sampleBtn} bg-[#2F6BE0] hover:bg-[#2457BD] text-white`}
          data-testid="risk-sample-create"
        >
          <Sparkles size={15} /> {busy === 'buat' ? 'Membuat...' : s.total > 0 ? 'Buat ulang sinyal contoh' : 'Buat sinyal contoh'}
        </button>
        {s.total > 0 && (
          <button
            type="button"
            onClick={() => run('hapus')}
            disabled={busy !== null}
            className={`${sampleBtn} border border-[#E3EAF5] text-[#5F6C85] hover:text-[#16213A] hover:bg-[#F5F8FC]`}
            data-testid="risk-sample-clear"
          >
            <Trash2 size={15} /> {busy === 'hapus' ? 'Menghapus...' : 'Hapus sinyal contoh'}
          </button>
        )}
        <span className="text-[12px] text-[#5F6C85]">Data contoh memakai pasien @demo.mindalega.id, data pasien asli tidak disentuh.</span>
      </div>
    </div>
  );

  if (s.total === 0) {
    return (
      <div className="space-y-5">
        {explainer}
        <div className="rounded-[16px] border border-dashed border-[#D6DEEB] bg-white/60 px-6 py-10 text-center" data-testid="risk-empty">
          <p className="text-[15px] font-semibold text-[#16213A]">Belum ada sinyal risiko</p>
          <p className="mt-1 text-[13px] text-[#5F6C85] max-w-[460px] mx-auto">
            Kabar baik: belum ada pasien yang terdeteksi dalam kondisi krisis. Sinyal akan muncul di sini otomatis begitu ada.
            Untuk melihat contoh tampilannya, klik <b>Buat sinyal contoh</b> di atas.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {explainer}
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <StatTile label="Total kasus" value={num(s.total)} sub={`${num(s.last30d)} dalam 30 hari terakhir`} />
        <StatTile label="Belum ditangani" value={num(s.open)} tone={s.open > 0 ? 'bad' : undefined} sub={s.oldestOpenMin !== null ? `Terlama ${duration(s.oldestOpenMin)}` : 'Semua sudah ditangani'} />
        <StatTile label="Sudah ditangani" value={num(s.handled)} sub={`${pct(handledPct)} dari semua kasus`} />
        <StatTile
          label="Waktu respons psikolog"
          value={duration(s.medianResponseMin)}
          sub={`Median · rata-rata ${duration(s.avgResponseMin)}`}
          tone={s.medianResponseMin !== null && s.medianResponseMin > 24 * 60 ? 'bad' : s.medianResponseMin !== null && s.medianResponseMin > 4 * 60 ? 'warn' : undefined}
        />
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Section title="Kasus per minggu" desc="8 minggu terakhir">
          <BarChart
            data={r.weekly.map((w) => ({ label: dayLabel(w.week), value: w.n }))}
            format={(n) => `${num(n)} kasus`}
            height={160}
            caption="Jumlah sinyal risiko baru per minggu"
          />
        </Section>
        <Section title="Komposisi">
          <dl className="space-y-2.5 text-[13px]">
            {[
              ['Level krisis', s.krisis],
              ['Level risiko tinggi', s.tinggi],
              ['Dari jurnal', s.fromJournal],
              ['Dari skrining', s.fromScreening],
            ].map(([label, value]) => (
              <div key={label as string}>
                <div className="flex justify-between">
                  <dt className="text-[#5F6C85]">{label}</dt>
                  <dd className="font-semibold tabular-nums">{num(value as number)}</dd>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-[#EEF2F8] overflow-hidden" aria-hidden="true">
                  <div className="h-full rounded-full bg-[#2F6BE0]" style={{ width: `${s.total ? ((value as number) / s.total) * 100 : 0}%` }} />
                </div>
              </div>
            ))}
          </dl>
        </Section>
      </div>
      <Section title="Daftar kasus" desc="Kode kasus acak, tanpa identitas pasien">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr>
                <th className={th}>Kode</th>
                <th className={th}>Dibuat</th>
                <th className={th}>Level</th>
                <th className={th}>Sumber</th>
                <th className={th}>Psikolog</th>
                <th className={th}>Status</th>
                <th className={`${th} text-right`}>Waktu respons</th>
              </tr>
            </thead>
            <tbody>
              {r.cases.map((c) => (
                <tr key={c.code + c.createdAt}>
                  <td className={`${td} font-mono text-[12px]`}>{c.code}</td>
                  <td className={`${td} whitespace-nowrap text-[#5F6C85]`}>{dateTime(c.createdAt)}</td>
                  <td className={td}>
                    <Pill tone={c.level === 'krisis' ? 'red' : 'amber'}>{c.level === 'krisis' ? 'Krisis' : 'Risiko tinggi'}</Pill>
                  </td>
                  <td className={td}>{c.source === 'jurnal' ? 'Jurnal' : 'Skrining'}</td>
                  <td className={td}>{c.psychologist}</td>
                  <td className={td}>
                    <Pill tone={c.status === 'ditangani' ? 'green' : 'red'}>{c.status === 'ditangani' ? 'Ditangani' : 'Belum ditangani'}</Pill>
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{c.responseMin !== null ? duration(c.responseMin) : <span className="text-[#C23B3B]">Menunggu</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.cases.length === 0 && <p className="text-[13px] text-[#5F6C85] py-6 text-center">Belum ada sinyal risiko.</p>}
        </div>
      </Section>
    </div>
  );
}

// ------------------------------------------------------------ Paket kampus

const EMPTY_CAMPUS: AdminCampusInput = { name: '', emailDomain: '', monthlyQuota: 50, sessionsPerStudent: 2, contractValue: 0, active: true };

function CampusTab({
  list,
  onSaved,
  onToast,
}: {
  list: AdminCampus[];
  onSaved: (c: AdminCampus, isNew: boolean) => void;
  onToast: (text: string) => void;
}) {
  const [editing, setEditing] = useState<AdminCampus | 'baru' | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const runSamples = async (c: AdminCampus, action: 'buat' | 'hapus') => {
    setBusyId(c.id);
    try {
      if (action === 'buat') {
        const res = await adminApi.createCampusSamples(c.id);
        onSaved(res.campus, false);
        onToast(`${res.created} mahasiswa contoh ${c.name} dibuat.`);
      } else {
        const res = await adminApi.clearCampusSamples(c.id);
        onSaved(res.campus, false);
        onToast(`${res.removed} mahasiswa contoh ${c.name} dihapus.`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memproses data contoh.');
    }
    setBusyId(null);
  };
  const active = list.filter((c) => c.active);
  const quota = active.reduce((a, c) => a + c.monthlyQuota, 0);
  const used = active.reduce((a, c) => a + c.usedThisMonth, 0);
  const contract = active.reduce((a, c) => a + c.contractValue, 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <StatTile label="Kampus mitra aktif" value={num(active.length)} sub={`${list.length - active.length} nonaktif`} />
        <StatTile label="Kuota sesi bulan ini" value={num(quota)} sub="Total semua kampus aktif" />
        <StatTile label="Sesi terpakai" value={num(used)} sub={quota > 0 ? `${pct(used / quota)} dari kuota` : undefined} />
        <StatTile label="Nilai kontrak per bulan" value={rupiah(contract)} />
      </div>

      <Section
        title="Kuota per universitas"
        desc="Mahasiswa otomatis masuk paket kampus kalau mendaftar dengan email domain kampusnya."
        action={
          <button
            type="button"
            onClick={() => setEditing('baru')}
            className="print:hidden h-9 px-3 rounded-[10px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} /> Tambah kampus
          </button>
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((c) => {
            const over = c.usedThisMonth > c.monthlyQuota;
            const near = !over && c.usagePct >= 0.8;
            return (
              <article key={c.id} className={`rounded-[14px] border p-4 space-y-3 ${c.active ? 'border-[#E3EAF5]' : 'border-dashed border-[#D6DEEB] opacity-70'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-bold text-[#16213A] truncate">{c.name}</p>
                    <p className="text-[12px] text-[#5F6C85]">@{c.emailDomain} · {c.sessionsPerStudent} sesi/mahasiswa/bulan</p>
                  </div>
                  {!c.active ? <Pill tone="gray">Nonaktif</Pill> : over ? <Pill tone="red">Melebihi kuota</Pill> : near ? <Pill tone="amber">Hampir habis</Pill> : <Pill tone="green">Aktif</Pill>}
                </div>
                <div>
                  <div className="flex justify-between text-[12.5px]">
                    <span className="text-[#5F6C85]">Terpakai bulan ini</span>
                    <span className="font-semibold tabular-nums">
                      {num(c.usedThisMonth)} / {num(c.monthlyQuota)} sesi
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-[#EEF2F8] overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={c.monthlyQuota} aria-valuenow={c.usedThisMonth} aria-label={`Pemakaian kuota ${c.name}`}>
                    <div
                      className={`h-full rounded-full ${over ? 'bg-[#D64545]' : near ? 'bg-[#F2A93B]' : 'bg-[#2F6BE0]'}`}
                      style={{ width: `${Math.min(100, c.usagePct * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    ['Mahasiswa terdaftar', num(c.studentsRegistered)],
                    ['Memakai bulan ini', num(c.studentsUsingThisMonth)],
                    ['Kontrak/bulan', rupiahShort(c.contractValue)],
                  ].map(([l, v]) => (
                    <div key={l} className="rounded-[10px] bg-[#F6F9FE] py-2">
                      <p className="text-[14px] font-bold tabular-nums">{v}</p>
                      <p className="text-[10.5px] text-[#5F6C85]">{l}</p>
                    </div>
                  ))}
                </div>
                <div className="print:hidden flex flex-wrap items-center gap-x-4 gap-y-1">
                  <button type="button" onClick={() => setEditing(c)} className="text-[12.5px] font-semibold text-[#2F6BE0] cursor-pointer">
                    Ubah kuota & kontrak
                  </button>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => runSamples(c, 'buat')}
                    className="text-[12.5px] font-semibold text-[#2F6BE0] cursor-pointer disabled:opacity-50"
                    data-testid={`campus-sample-${c.emailDomain}`}
                  >
                    {busyId === c.id ? 'Memproses...' : c.demoStudents > 0 ? 'Buat ulang mahasiswa contoh' : 'Isi mahasiswa contoh'}
                  </button>
                  {c.demoStudents > 0 && (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => runSamples(c, 'hapus')}
                      className="text-[12.5px] font-semibold text-[#5F6C85] hover:text-[#16213A] cursor-pointer disabled:opacity-50"
                    >
                      Hapus contoh
                    </button>
                  )}
                </div>
                {c.demoStudents > 0 && (
                  <p className="text-[11px] text-[#97A2B8]">Termasuk {c.demoStudents} mahasiswa contoh (data demo).</p>
                )}
              </article>
            );
          })}
        </div>
      </Section>

      {editing && (
        <CampusForm
          initial={editing === 'baru' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(c, isNew) => {
            onSaved(c, isNew);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function CampusForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: AdminCampus | null;
  onClose: () => void;
  onSaved: (c: AdminCampus, isNew: boolean) => void;
}) {
  const [form, setForm] = useState<AdminCampusInput>(
    initial
      ? {
          name: initial.name,
          emailDomain: initial.emailDomain,
          monthlyQuota: initial.monthlyQuota,
          sessionsPerStudent: initial.sessionsPerStudent,
          contractValue: initial.contractValue,
          active: initial.active,
        }
      : EMPTY_CAMPUS,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof AdminCampusInput>(k: K, v: AdminCampusInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const field =
    'w-full rounded-[12px] border border-[#DCE6F4] bg-white px-3.5 py-2.5 text-[14px] text-[#16213A] outline-none focus:border-[#2F6BE0] focus:ring-2 focus:ring-[#2F6BE0]/15';
  const label = 'block text-[12.5px] font-semibold text-[#16213A] mb-1.5';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const saved = initial ? await adminApi.updateCampus(initial.id, form) : await adminApi.createCampus(form);
      onSaved(saved, !initial);
    } catch (err) {
      const data = (err as { data?: { details?: Array<{ message: string }> } }).data;
      setError(data?.details?.[0]?.message ?? (err instanceof Error ? err.message : 'Gagal menyimpan.'));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center md:p-4" role="dialog" aria-modal="true" aria-label="Form paket kampus">
      <form onSubmit={submit} className="w-full max-w-[520px] bg-white rounded-t-[24px] md:rounded-[20px] p-5 space-y-4">
        <div className="flex items-start justify-between">
          <h2 className="text-[17px] font-bold text-[#16213A]">{initial ? `Ubah ${initial.name}` : 'Tambah kampus mitra'}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#EEF4FC] cursor-pointer">
            <X size={18} />
          </button>
        </div>
        <div>
          <label className={label} htmlFor="c-name">Nama universitas</label>
          <input id="c-name" className={field} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Universitas ..." required />
        </div>
        <div>
          <label className={label} htmlFor="c-domain">Domain email mahasiswa</label>
          <input id="c-domain" className={field} value={form.emailDomain} onChange={(e) => set('emailDomain', e.target.value)} placeholder="contoh: ui.ac.id" required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="c-quota">Kuota sesi / bulan</label>
            <input id="c-quota" type="number" min={0} className={field} value={form.monthlyQuota} onChange={(e) => set('monthlyQuota', Number(e.target.value))} />
          </div>
          <div>
            <label className={label} htmlFor="c-per">Sesi / mahasiswa</label>
            <input id="c-per" type="number" min={0} className={field} value={form.sessionsPerStudent} onChange={(e) => set('sessionsPerStudent', Number(e.target.value))} />
          </div>
        </div>
        <div>
          <label className={label} htmlFor="c-contract">Nilai kontrak per bulan (Rp)</label>
          <input id="c-contract" type="number" min={0} step={100000} className={field} value={form.contractValue} onChange={(e) => set('contractValue', Number(e.target.value))} />
        </div>
        <label className="flex items-center gap-2 text-[13.5px] text-[#16213A] cursor-pointer">
          <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} className="w-4 h-4 accent-[#2F6BE0]" />
          Paket aktif (mahasiswa bisa memakai sesi gratis)
        </label>
        {error && <p className="text-[13px] text-[#D64545]">{error}</p>}
        <button type="submit" disabled={saving} className="w-full min-h-[46px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] disabled:opacity-60 text-white text-[14px] font-semibold cursor-pointer">
          {saving ? 'Menyimpan...' : 'Simpan'}
        </button>
      </form>
    </div>
  );
}

// ------------------------------------------------------------ Ekspor

function ExportTab({ onToast }: { onToast: (t: string) => void }) {
  const [range, setRange] = useState({ from: daysAgoIso(29), to: todayIso() });
  const [busy, setBusy] = useState<ExportKind | null>(null);

  const run = async (kind: ExportKind, withRange: boolean) => {
    setBusy(kind);
    try {
      const name = await downloadAdminCsv(kind, withRange ? range : undefined);
      onToast(`${name} diunduh.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunduh laporan.');
    } finally {
      setBusy(null);
    }
  };

  const field = 'rounded-[10px] border border-[#DCE6F4] bg-white px-3 py-2 text-[13.5px] text-[#16213A] outline-none focus:border-[#2F6BE0]';
  const items: Array<{ kind: ExportKind; title: string; desc: string; withRange: boolean }> = [
    { kind: 'pendapatan', title: 'Laporan pendapatan', desc: 'Semua transaksi langganan Plus dan konsultasi: tanggal, kode, jenis, jumlah, metode, dan status.', withRange: true },
    { kind: 'pengguna', title: 'Laporan pengguna', desc: 'Pasien yang mendaftar pada rentang tanggal: paket, kampus, status verifikasi email, dan jumlah sesi.', withRange: true },
    { kind: 'kampus', title: 'Laporan paket kampus', desc: 'Kuota, pemakaian, sisa, jumlah mahasiswa, dan nilai kontrak tiap kampus untuk bulan berjalan.', withRange: false },
  ];

  return (
    <div className="space-y-5">
      <Section title="Rentang tanggal" desc="Dipakai untuk laporan pendapatan dan pengguna.">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-[12.5px] font-semibold text-[#16213A]">
            Dari
            <input type="date" className={`${field} block mt-1`} value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
          </label>
          <label className="text-[12.5px] font-semibold text-[#16213A]">
            Sampai
            <input type="date" className={`${field} block mt-1`} value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
          </label>
          <div className="flex gap-1.5">
            {[
              ['7 hari', 6],
              ['30 hari', 29],
              ['90 hari', 89],
            ].map(([l, d]) => (
              <button key={l} type="button" onClick={() => setRange({ from: daysAgoIso(d as number), to: todayIso() })} className="h-9 px-3 rounded-full bg-[#F3F7FE] text-[12.5px] font-semibold text-[#5F6C85] hover:text-[#16213A] cursor-pointer">
                {l}
              </button>
            ))}
          </div>
        </div>
      </Section>

      <div className="grid gap-4 md:grid-cols-3">
        {items.map((it) => (
          <article key={it.kind} className={`${card} p-5 flex flex-col gap-3`}>
            <FileSpreadsheet className="text-[#2F6BE0]" size={22} />
            <div className="flex-1">
              <h3 className="text-[15px] font-bold text-[#16213A]">{it.title}</h3>
              <p className="text-[12.5px] text-[#5F6C85] mt-1">{it.desc}</p>
              {it.withRange && (
                <p className="text-[12px] text-[#2457BD] mt-2 font-medium">
                  {dayLabel(range.from)} {range.from.slice(0, 4)} s/d {dayLabel(range.to)} {range.to.slice(0, 4)}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => run(it.kind, it.withRange)}
              className="h-10 rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] disabled:opacity-60 text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download size={15} /> {busy === it.kind ? 'Menyiapkan...' : 'Unduh CSV'}
            </button>
          </article>
        ))}
      </div>

      <Section title="Simpan sebagai PDF" desc="Buka menu yang ingin dilaporkan (mis. Ringkasan atau Pendapatan & Plus), lalu klik Cetak / PDF di kanan atas dan pilih Simpan sebagai PDF.">
        <div className="flex items-center gap-2 text-[12.5px] text-[#5F6C85]">
          <BarChart3 size={16} className="text-[#2F6BE0]" />
          File CSV bisa dibuka langsung di Excel atau Google Sheets.
        </div>
      </Section>
    </div>
  );
}
