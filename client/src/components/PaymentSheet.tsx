import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, CreditCard, Loader2, ShieldCheck, X, XCircle } from 'lucide-react';
import { api } from '../api/mindalega';
import type { PaymentCheckout, PaymentStatus } from '../types/mindalega';
import { formatRupiah } from '../utils/logic';
import { SimulatedCheckout } from './SimulatedCheckout';

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks: {
          onSuccess?: (r: unknown) => void;
          onPending?: (r: unknown) => void;
          onError?: (r: unknown) => void;
          onClose?: () => void;
        },
      ) => void;
    };
  }
}

/** Muat snap.js Midtrans sekali saja. */
function loadSnap(url: string, clientKey: string): Promise<void> {
  if (window.snap) return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>('script[data-midtrans-snap]');
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('snap.js gagal dimuat')));
    });
  }
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.dataset.clientKey = clientKey;
    s.dataset.midtransSnap = 'true';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('snap.js gagal dimuat'));
    document.body.appendChild(s);
  });
}

type Phase = 'siap' | 'membuka' | 'memeriksa' | PaymentStatus;

/**
 * Popup pembayaran.
 * - mode "midtrans": membuka popup Snap Midtrans, lalu memeriksa status ke server.
 * - mode "simulasi": tombol bayar simulasi (demo tanpa kunci Midtrans).
 * onDone dipanggil dengan status akhir yang diketahui.
 */
export function PaymentSheet({
  checkout,
  onDone,
}: {
  checkout: PaymentCheckout;
  onDone: (status: PaymentStatus, checkout: PaymentCheckout) => void;
}) {
  const [phase, setPhase] = useState<Phase>(checkout.status === 'menunggu' ? 'siap' : checkout.status);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState(checkout);
  const opened = useRef(false);

  /** Tanyakan status ke server beberapa kali (webhook kadang butuh beberapa detik). */
  const checkStatus = useCallback(async () => {
    setPhase('memeriksa');
    for (let i = 0; i < 6; i++) {
      try {
        const res = await api.getPayment(checkout.orderId, true);
        setLatest(res);
        if (res.status !== 'menunggu') {
          setPhase(res.status);
          return;
        }
      } catch {
        // coba lagi
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    setPhase('menunggu');
  }, [checkout.orderId]);

  const openSnap = useCallback(async () => {
    if (!checkout.snapToken || !checkout.snapJsUrl || !checkout.clientKey) {
      setError('Data pembayaran Midtrans belum lengkap. Cek MIDTRANS_CLIENT_KEY di server.');
      return;
    }
    setError(null);
    setPhase('membuka');
    try {
      await loadSnap(checkout.snapJsUrl, checkout.clientKey);
      window.snap!.pay(checkout.snapToken, {
        onSuccess: () => void checkStatus(),
        onPending: () => void checkStatus(),
        onError: () => void checkStatus(),
        onClose: () => void checkStatus(),
      });
    } catch {
      setPhase('siap');
      setError('Popup pembayaran gagal dibuka. Periksa koneksi lalu coba lagi.');
    }
  }, [checkout, checkStatus]);

  useEffect(() => {
    if (checkout.mode === 'midtrans' && checkout.status === 'menunggu' && !opened.current) {
      opened.current = true;
      void openSnap();
    }
  }, [checkout, openSnap]);

  const simulate = async (result: 'berhasil' | 'gagal', method?: string) => {
    setError(null);
    setPhase('memeriksa');
    try {
      // Jeda singkat supaya terasa seperti memeriksa pembayaran sungguhan.
      await new Promise((r) => setTimeout(r, 900));
      const res = await api.simulatePayment(checkout.orderId, result, method);
      setLatest(res);
      setPhase(res.status);
    } catch (err) {
      setPhase('siap');
      setError(err instanceof Error ? err.message : 'Gagal memproses simulasi.');
    }
  };

  const close = () => onDone(latest.status, latest);
  const done = phase === 'berhasil' || phase === 'gagal' || phase === 'kedaluwarsa' || phase === 'refund';

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-end md:items-center justify-center md:p-4" role="dialog" aria-modal="true" aria-label="Pembayaran">
      <div className="w-full md:max-w-[420px] max-h-[94dvh] overflow-y-auto bg-white rounded-t-[24px] md:rounded-[20px] p-5 space-y-4" data-testid="payment-sheet">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-[12px] bg-[#E6EEFD] text-[#2F6BE0] flex items-center justify-center">
              <CreditCard size={20} />
            </span>
            <div>
              <h2 className="text-[16px] font-bold text-[#16213A]">Pembayaran</h2>
              <p className="text-[12px] text-[#5F6C85]">No. pesanan {checkout.orderId}</p>
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Tutup" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#EEF4FC] cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="rounded-[14px] bg-[#F5F8FC] p-4 flex items-center justify-between gap-3">
          <p className="text-[13.5px] font-semibold text-[#16213A]">{checkout.title}</p>
          <p className="text-[17px] font-bold text-[#2F6BE0] tabular-nums whitespace-nowrap">{formatRupiah(checkout.amount)}</p>
        </div>

        {phase === 'berhasil' && (
          <StatusLine tone="green" icon={<CheckCircle2 size={20} />} text="Pembayaran berhasil. Terima kasih!" />
        )}
        {phase === 'gagal' && <StatusLine tone="red" icon={<XCircle size={20} />} text="Pembayaran gagal atau dibatalkan." />}
        {phase === 'kedaluwarsa' && <StatusLine tone="red" icon={<Clock size={20} />} text="Batas waktu pembayaran sudah lewat." />}
        {phase === 'menunggu' && (
          <StatusLine
            tone="amber"
            icon={<Clock size={20} />}
            text="Menunggu pembayaran. Selesaikan dalam 24 jam; kamu bisa melanjutkannya dari Profil > Riwayat pembayaran."
          />
        )}
        {(phase === 'membuka' || (phase === 'memeriksa' && checkout.mode === 'midtrans')) && (
          <StatusLine tone="blue" icon={<Loader2 size={20} className="animate-spin" />} text={phase === 'membuka' ? 'Membuka halaman pembayaran...' : 'Memeriksa status pembayaran...'} />
        )}
        {error && <p role="alert" className="rounded-[10px] bg-[#FDECE4] text-[#9A4A2A] px-3.5 py-2.5 text-[13px] font-medium">{error}</p>}

        {!done && checkout.mode === 'simulasi' && (
          <SimulatedCheckout
            checkout={checkout}
            busy={phase === 'memeriksa'}
            onPay={(m) => void simulate('berhasil', m)}
            onFail={(m) => void simulate('gagal', m)}
          />
        )}

        {!done && checkout.mode === 'midtrans' && phase !== 'membuka' && phase !== 'memeriksa' && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => void openSnap()}
              className="w-full min-h-[46px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[14px] font-semibold cursor-pointer"
            >
              {phase === 'menunggu' ? 'Lanjutkan pembayaran' : 'Pilih metode & bayar'}
            </button>
            {phase === 'menunggu' && (
              <button type="button" onClick={() => void checkStatus()} className="w-full min-h-[42px] rounded-[12px] border border-[#E3EAF5] text-[#2F6BE0] text-[13px] font-semibold cursor-pointer">
                Saya sudah bayar, cek status
              </button>
            )}
          </div>
        )}

        {done && (
          <button
            type="button"
            onClick={close}
            className="w-full min-h-[46px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[14px] font-semibold cursor-pointer"
            data-testid="payment-done"
          >
            {phase === 'berhasil' ? 'Lanjut' : 'Tutup'}
          </button>
        )}

        <p className="flex items-center justify-center gap-1.5 text-[11.5px] text-[#97A2B8]">
          <ShieldCheck size={13} /> {checkout.mode === 'midtrans' ? 'Diproses aman oleh Midtrans' : 'Mode demo · tidak ada uang yang ditarik'}
        </p>
      </div>
    </div>
  );
}

function StatusLine({ tone, icon, text }: { tone: 'green' | 'red' | 'amber' | 'blue'; icon: React.ReactNode; text: string }) {
  const cls = {
    green: 'bg-[#E6F6EE] text-[#1F7A4D]',
    red: 'bg-[#FDECE4] text-[#9A4A2A]',
    amber: 'bg-[#FFF4DE] text-[#8A5A00]',
    blue: 'bg-[#E6EEFD] text-[#2457BD]',
  }[tone];
  return (
    <div className={`rounded-[12px] px-3.5 py-3 flex items-start gap-2.5 text-[13px] font-medium ${cls}`} role="status">
      <span className="shrink-0">{icon}</span>
      <span>{text}</span>
    </div>
  );
}
