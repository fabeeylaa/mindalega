import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { SubscriptionInfo } from '../types/mindalega';
import {
  PLUS_PRICE_MONTHLY,
  formatIndonesianDateLabel,
  formatRupiah,
  getRemainingTrialDays,
  hasPlusAccess,
} from '../utils/logic';

interface PremiumViewProps {
  subscription: SubscriptionInfo;
  onStartTrial: () => void;
  onSubscribePlus: (paymentMethod: string) => void;
  onDowngradeToFree: () => void;
  onBack: () => void;
}

const PAYMENT_METHODS = [
  { id: 'QRIS', label: 'QRIS (Semua e-wallet & bank)' },
  { id: 'GoPay', label: 'GoPay' },
  { id: 'ShopeePay', label: 'ShopeePay' },
  { id: 'BCA Virtual Account', label: 'BCA Virtual Account' },
];

const COMPARISON_ROWS = [
  {
    feature: 'Jurnal Mood AI',
    free: '3 pesan/hari',
    plus: 'Tanpa batas harian',
  },
  {
    feature: 'Taman Tenang 3D',
    free: '7 hari terakhir',
    plus: '30 hari penuh',
  },
  {
    feature: 'Sesi konsultasi psikolog',
    free: 'Tarif normal',
    plus: 'Hemat 15% tiap sesi',
  },
  {
    feature: 'Ringkasan untuk psikolog',
    free: 'Ringkas',
    plus: 'Lengkap + pola mingguan',
  },
];

export function PremiumView({
  subscription,
  onStartTrial,
  onSubscribePlus,
  onDowngradeToFree,
  onBack,
}: PremiumViewProps) {
  const [showCheckout, setShowCheckout] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState('QRIS');

  const plusActive = hasPlusAccess(subscription);
  const remainingDays = getRemainingTrialDays(subscription);

  return (
    <div className="px-5 pt-4 pb-10 space-y-5" data-testid="premium-view">
      {/* Status / Hero Card (clean unboxed eyebrow, no pill/sparkles) */}
      <section className="rounded-[16px] bg-[#2F6BE0] text-white p-5 space-y-2">
        <p className="text-[12px] font-semibold text-white/80">
          {subscription.plan === 'plus'
            ? 'Langganan aktif'
            : subscription.plan === 'trial' && plusActive
              ? `Uji Coba Gratis · Sisa ${remainingDays} hari`
              : 'Gratis 7 hari pertama · Batalkan kapan saja'}
        </p>

        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[22px] font-bold leading-snug">MindaLega Plus</h2>
          <div className="tabular-nums text-right shrink-0">
            <span className="text-[20px] font-bold">{formatRupiah(PLUS_PRICE_MONTHLY)}</span>
            <span className="text-[12px] text-white/80">/bln</span>
          </div>
        </div>

        <p className="text-[14px] text-white/90 leading-relaxed">
          Ruang tenang yang lebih lega untuk curhat tanpa batas, pantau taman 30 hari, dan potongan biaya sesi psikolog.
        </p>
      </section>

      {/* Active Plan Info when Trial or Plus */}
      {plusActive && (
        <div
          className="rounded-[14px] bg-[#E6EEFD] px-4 py-3 space-y-1"
          data-testid="premium-active-banner"
        >
          <p className="text-[14px] font-bold text-[#16213A]">
            {subscription.plan === 'trial'
              ? `Uji coba gratis 7 harimu sedang berjalan (${remainingDays} hari lagi)`
              : 'Langganan MindaLega Plus kamu aktif'}
          </p>
          <p className="text-[13px] text-[#2457BD]">
            {subscription.endsAt
              ? `Berlaku sampai ${formatIndonesianDateLabel(subscription.endsAt)}`
              : 'Semua akses Plus sudah terbuka di akunmu.'}
            {subscription.paymentMethod ? ` · Metode: ${subscription.paymentMethod}` : ''}
          </p>
        </div>
      )}

      <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-5 lg:items-start">
      {/* Clean Comparison List (avoids cramped 3-col text wrapping & scattered checkmarks) */}
      <section className="rounded-[16px] bg-white border border-[#E3EAF5] overflow-hidden">
        <div className="flex items-center justify-between bg-white px-4 py-2.5 text-[12px] font-bold text-[#16213A] border-b border-[#E3EAF5]">
          <span>Perbandingan Akses</span>
          <span className="text-[#2F6BE0]">Gratis vs Plus</span>
        </div>
        <div className="divide-y divide-[#E3EAF5]">
          {COMPARISON_ROWS.map((row) => (
            <div key={row.feature} className="px-4 py-3 space-y-1">
              <p className="text-[13px] font-semibold text-[#16213A]">{row.feature}</p>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-[#5F6C85]">Gratis: {row.free}</span>
                <span className="font-semibold text-[#2F6BE0] text-right">
                  Plus: {row.plus}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="space-y-5 lg:sticky lg:top-4 lg:bg-white lg:border lg:border-[#E3EAF5] lg:rounded-[16px] lg:p-4 lg:space-y-4">
      {/* Reassurance note */}
      <p className="text-[12px] text-[#5F6C85] leading-relaxed">
        Layanan Darurat 24 jam, check-in harian, skrining singkat, dan psikolog program kampus tetap gratis selamanya.
      </p>

      {/* Primary Action Buttons */}
      <div className="space-y-2.5">
        {subscription.plan === 'free' && !subscription.trialUsed && (
          <button
            type="button"
            onClick={onStartTrial}
            className="w-full min-h-[48px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] active:scale-[0.99] text-white text-[15px] font-semibold cursor-pointer transition-all"
          >
            Mulai Uji Coba Gratis 7 Hari
          </button>
        )}

        {subscription.plan !== 'plus' && (
          <button
            type="button"
            onClick={() => setShowCheckout(true)}
            className={`w-full min-h-[46px] rounded-[12px] text-[14px] font-semibold cursor-pointer transition-colors ${
              subscription.plan === 'free' && !subscription.trialUsed
                ? 'bg-[#E6EEFD] hover:bg-[#D6E3FB] text-[#2F6BE0]'
                : 'bg-[#2F6BE0] hover:bg-[#2457BD] text-white'
            }`}
          >
            Aktifkan MindaLega Plus · Rp29.000/bln
          </button>
        )}

        {plusActive && (
          <button
            type="button"
            onClick={onDowngradeToFree}
            className="w-full min-h-[44px] rounded-[12px] border border-[#E3EAF5] text-[#5F6C85] hover:text-[#16213A] text-[13px] font-semibold cursor-pointer"
          >
            Kembali ke Paket Gratis
          </button>
        )}

        <button
          type="button"
          onClick={onBack}
          className="w-full min-h-[42px] rounded-[12px] text-[#5F6C85] hover:text-[#16213A] text-[13px] font-medium cursor-pointer"
        >
          Nanti saja
        </button>
      </div>

      </div>
      </div>

      {/* Checkout Sheet */}
      {showCheckout && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end md:items-center justify-center p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi langganan MindaLega Plus"
        >
          <div className="w-full md:max-w-[390px] bg-white rounded-t-[24px] md:rounded-[20px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-[#16213A]">Aktifkan MindaLega Plus</h3>
              <button
                type="button"
                onClick={() => setShowCheckout(false)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-[#EEF4FC] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-[12px] bg-white p-3.5 flex items-center justify-between tabular-nums">
              <span className="text-[13px] font-medium text-[#16213A]">Paket bulanan</span>
              <span className="text-[16px] font-bold text-[#2F6BE0]">
                {formatRupiah(PLUS_PRICE_MONTHLY)}/bln
              </span>
            </div>

            <div className="space-y-2">
              <p className="text-[13px] font-semibold text-[#16213A]">Pilih metode pembayaran</p>
              {PAYMENT_METHODS.map((pm) => {
                const active = selectedPayment === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setSelectedPayment(pm.id)}
                    className={`w-full min-h-[44px] px-3.5 rounded-[12px] border text-left text-[13px] font-medium flex items-center justify-between cursor-pointer ${
                      active
                        ? 'bg-[#E6EEFD] border-[#2F6BE0] text-[#16213A] font-semibold'
                        : 'bg-white border-[#E3EAF5] text-[#16213A]'
                    }`}
                  >
                    <span>{pm.label}</span>
                    {active && <Check size={16} className="text-[#2F6BE0]" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                onSubscribePlus(selectedPayment);
                setShowCheckout(false);
              }}
              className="w-full min-h-[48px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[14px] font-semibold cursor-pointer"
            >
              Lanjut bayar Rp29.000
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
