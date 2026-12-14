import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Building2, Check, Copy, QrCode, Smartphone } from 'lucide-react';
import type { PaymentCheckout } from '../types/mindalega';
import { formatRupiah } from '../utils/logic';

/**
 * Tampilan checkout SIMULASI (tanpa Midtrans) yang menyerupai halaman pembayaran sungguhan:
 * pilih metode -> QR / nomor Virtual Account contoh + hitung mundur -> "Saya sudah bayar".
 * Semua kode di sini hanya contoh dan tidak bisa dipakai membayar.
 */

type MethodId = 'QRIS' | 'GoPay' | 'ShopeePay' | 'BCA VA' | 'Mandiri VA' | 'BRI VA';

const METHODS: Array<{ id: MethodId; label: string; group: 'qr' | 'ewallet' | 'va'; color: string }> = [
  { id: 'QRIS', label: 'QRIS', group: 'qr', color: '#E5262A' },
  { id: 'GoPay', label: 'GoPay', group: 'ewallet', color: '#00AED6' },
  { id: 'ShopeePay', label: 'ShopeePay', group: 'ewallet', color: '#EE4D2D' },
  { id: 'BCA VA', label: 'BCA Virtual Account', group: 'va', color: '#0060AF' },
  { id: 'Mandiri VA', label: 'Mandiri Virtual Account', group: 'va', color: '#003D79' },
  { id: 'BRI VA', label: 'BRI Virtual Account', group: 'va', color: '#00529C' },
];

/** Angka acak yang selalu sama untuk satu nomor pesanan. */
function seeded(orderId: string) {
  let h = 2166136261;
  for (const ch of orderId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** QR CONTOH (pola acak dengan penanda sudut). Tidak berisi data pembayaran apa pun. */
function FakeQr({ orderId }: { orderId: string }) {
  const size = 29;
  const cells = useMemo(() => {
    const rand = seeded(orderId);
    const inFinder = (x: number, y: number) =>
      (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
    const out: Array<[number, number]> = [];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!inFinder(x, y) && rand() < 0.48) out.push([x, y]);
    return out;
  }, [orderId]);
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} fill="#16213A" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#16213A" />
    </g>
  );
  return (
    <svg viewBox={`-1 -1 ${size + 2} ${size + 2}`} className="w-[184px] h-[184px]" role="img" aria-label="QR contoh untuk simulasi">
      <rect x={-1} y={-1} width={size + 2} height={size + 2} fill="#fff" />
      {cells.map(([x, y]) => (
        <rect key={`${x}.${y}`} x={x} y={y} width={1.02} height={1.02} fill="#16213A" />
      ))}
      {finder(0, 0)}
      {finder(size - 7, 0)}
      {finder(0, size - 7)}
    </svg>
  );
}

function useCountdown(expiresAt: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const end = expiresAt ? new Date(expiresAt).getTime() : now + 24 * 3600_000;
  const left = Math.max(0, Math.floor((end - now) / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(left / 3600))}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`;
}

export function SimulatedCheckout({
  checkout,
  busy,
  onPay,
  onFail,
}: {
  checkout: PaymentCheckout;
  busy: boolean;
  onPay: (method: string) => void;
  onFail: (method: string) => void;
}) {
  const [method, setMethod] = useState<MethodId | null>(null);
  const [copied, setCopied] = useState(false);
  const countdown = useCountdown(checkout.expiresAt);
  const chosen = METHODS.find((m) => m.id === method) ?? null;

  const vaNumber = useMemo(() => {
    const rand = seeded(`${checkout.orderId}-${method}`);
    const prefix = method === 'BCA VA' ? '70012' : method === 'Mandiri VA' ? '89608' : '88810';
    return prefix + Array.from({ length: 11 }, () => Math.floor(rand() * 10)).join('');
  }, [checkout.orderId, method]);

  if (!chosen) {
    return (
      <div className="space-y-3" data-testid="sim-methods">
        <p className="text-[13px] font-semibold text-[#16213A]">Pilih metode pembayaran</p>
        {(['qr', 'ewallet', 'va'] as const).map((group) => (
          <div key={group} className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#97A2B8]">
              {group === 'qr' ? 'Scan QR' : group === 'ewallet' ? 'E-wallet' : 'Transfer bank (Virtual Account)'}
            </p>
            {METHODS.filter((m) => m.group === group).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                className="w-full min-h-[46px] px-3.5 rounded-[12px] border border-[#E3EAF5] hover:border-[#2F6BE0] hover:bg-[#F5F8FC] flex items-center gap-3 text-left cursor-pointer"
              >
                <span className="w-8 h-8 rounded-[8px] flex items-center justify-center text-white shrink-0" style={{ background: m.color }}>
                  {m.group === 'qr' ? <QrCode size={16} /> : m.group === 'ewallet' ? <Smartphone size={16} /> : <Building2 size={16} />}
                </span>
                <span className="flex-1 text-[13.5px] font-semibold text-[#16213A]">{m.label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(vaNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // abaikan
    }
  };

  return (
    <div className="space-y-3" data-testid="sim-detail">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => setMethod(null)} className="flex items-center gap-1 text-[12.5px] font-semibold text-[#2F6BE0] cursor-pointer">
          <ArrowLeft size={14} /> Ganti metode
        </button>
        <span className="text-[12px] text-[#5F6C85]">
          Bayar dalam <b className="text-[#C2553A] tabular-nums" data-testid="sim-countdown">{countdown}</b>
        </span>
      </div>

      <div className="rounded-[14px] border border-[#E3EAF5] p-4 flex flex-col items-center text-center gap-2">
        <span className="rounded-full px-2.5 py-1 text-[11px] font-bold text-white" style={{ background: chosen.color }}>
          {chosen.label}
        </span>
        {chosen.group === 'va' ? (
          <>
            <p className="text-[12px] text-[#5F6C85] mt-1">Nomor Virtual Account</p>
            <div className="flex items-center gap-2">
              <p className="text-[20px] font-bold tracking-wider text-[#16213A] tabular-nums">{vaNumber.replace(/(\d{4})(?=\d)/g, '$1 ')}</p>
              <button type="button" onClick={copy} aria-label="Salin nomor" className="w-8 h-8 rounded-full hover:bg-[#EEF4FC] flex items-center justify-center text-[#2F6BE0] cursor-pointer">
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <ol className="text-left text-[12px] text-[#5F6C85] list-decimal pl-5 space-y-0.5 self-stretch">
              <li>Buka m-banking atau ATM {chosen.id.replace(' VA', '')}.</li>
              <li>Pilih Transfer &gt; Virtual Account, masukkan nomor di atas.</li>
              <li>Pastikan nominal {formatRupiah(checkout.amount)}, lalu konfirmasi.</li>
            </ol>
          </>
        ) : (
          <>
            <FakeQr orderId={checkout.orderId} />
            <p className="text-[12px] text-[#5F6C85]">
              {chosen.group === 'qr'
                ? 'Scan dengan aplikasi bank atau e-wallet apa pun.'
                : `Scan dengan aplikasi ${chosen.label}, atau buka aplikasinya di HP.`}
            </p>
          </>
        )}
        <p className="text-[10.5px] font-semibold text-[#C2553A]">Contoh untuk simulasi, tidak bisa dipakai membayar.</p>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => onPay(chosen.id)}
        className="w-full min-h-[46px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] disabled:opacity-60 text-white text-[14px] font-semibold cursor-pointer"
        data-testid="payment-simulate-success"
      >
        {busy ? 'Memeriksa pembayaran...' : 'Saya sudah bayar'}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onFail(chosen.id)}
        className="w-full text-[12px] font-semibold text-[#97A2B8] hover:text-[#5F6C85] cursor-pointer"
      >
        Simulasikan pembayaran gagal
      </button>
    </div>
  );
}
