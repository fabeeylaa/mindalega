import React, { useEffect, useState } from 'react';
import { MapPin, Navigation, PhoneCall, Wind, X } from 'lucide-react';
import { LOCAL_HOSPITALS } from '../data/seedData';
import type { HospitalItem } from '../types/mindalega';

interface EmergencyViewProps {
  onBack: () => void;
}

export function EmergencyView({ onBack }: EmergencyViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [breathExpand, setBreathExpand] = useState(true);
  const [callingModal, setCallingModal] = useState(false);
  const [routeHospital, setRouteHospital] = useState<HospitalItem | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setBreathExpand((b) => !b);
    }, 4000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="px-5 pt-4 pb-8 space-y-5" data-testid="emergency-view">
      {/* Reassuring Header */}
      <div className="rounded-[16px] bg-white border border-[#E3EAF5] p-4 space-y-1.5">
        <h2 className="text-[20px] lg:text-[24px] font-bold text-[#16213A] leading-snug">
          Kamu nggak sendirian. Kita bantu sekarang.
        </h2>
        <p className="text-[14px] text-[#5F6C85] leading-relaxed">
          Ikuti langkah di bawah ini pelan-pelan ya. Kamu aman di sini.
        </p>
      </div>

      {/* Step Indicator */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 1, label: '1. Tarik napas' },
            { id: 2, label: '2. Bantuan' },
            { id: 3, label: '3. Rumah sakit' },
          ] as const
        ).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(s.id)}
            className={`min-h-[40px] rounded-[12px] text-[12px] font-semibold border transition-colors cursor-pointer ${
              step === s.id
                ? 'bg-[#E6EEFD] border-[#2F6BE0] text-[#2F6BE0]'
                : 'bg-white border-[#E3EAF5] text-[#5F6C85]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
      <div className="space-y-5">
      {/* Langkah 1: Tarik napas dulu */}
      <section className="rounded-[16px] bg-white border border-[#E3EAF5] p-4 space-y-4 shadow-[0_1px_3px_rgba(22,33,58,0.04)]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[12px] font-semibold text-[#2F6BE0]">Langkah 1</p>
            <h3 className="text-[17px] font-bold text-[#16213A]">Tarik napas dulu</h3>
          </div>
          <Wind size={20} className="text-[#2F6BE0]" />
        </div>

        <div className="flex flex-col items-center py-2 space-y-3">
          <div
            className={`w-24 h-24 rounded-full bg-[#E6EEFD] border-4 border-[#2F6BE0]/40 flex items-center justify-center transition-transform duration-[4000ms] ease-in-out ${
              breathExpand ? 'scale-110' : 'scale-90'
            }`}
          >
            <div className="w-12 h-12 rounded-full bg-[#2F6BE0]" />
          </div>
          <p className="text-[14px] font-semibold text-[#16213A]">
            {breathExpand ? 'Tarik napas pelan...' : 'Hembuskan perlahan...'}
          </p>
        </div>

        {step === 1 && (
          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full min-h-[44px] rounded-[12px] bg-[#E6EEFD] hover:bg-[#D6E3FB] text-[#2F6BE0] text-[14px] font-semibold cursor-pointer"
          >
            Lanjut ke langkah 2
          </button>
        )}
      </section>

      {/* Langkah 2: Tombol besar merah Hubungi bantuan darurat */}
      <section className="rounded-[16px] bg-white border border-[#E3EAF5] p-4 space-y-3 shadow-[0_1px_3px_rgba(22,33,58,0.04)]">
        <div>
          <p className="text-[12px] font-semibold text-[#5F6C85]">Langkah 2</p>
          <h3 className="text-[17px] font-bold text-[#16213A]">Butuh bicara dengan petugas sekarang?</h3>
          <p className="text-[13px] text-[#5F6C85] mt-0.5">
            Tersambung langsung ke layanan darurat 119 (SEJIWA) atau 112 bebas pulsa 24 jam.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setStep(2);
            setCallingModal(true);
          }}
          className="w-full min-h-[54px] rounded-[12px] bg-[#D64545] hover:bg-[#BE3939] text-white text-[16px] font-bold inline-flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
        >
          <PhoneCall size={20} />
          <span>Hubungi bantuan darurat</span>
        </button>
      </section>
      </div>

      {/* Langkah 3: Daftar rumah sakit terdekat */}
      <section className="space-y-3 lg:rounded-[16px] lg:bg-white lg:border lg:border-[#E3EAF5] lg:p-4">
        <div>
          <p className="text-[12px] font-semibold text-[#5F6C85]">Langkah 3</p>
          <h3 className="text-[17px] font-bold text-[#16213A]">Rumah sakit terdekat</h3>
        </div>

        <div className="space-y-2.5">
          {LOCAL_HOSPITALS.map((h) => (
            <div
              key={h.id}
              className="rounded-[16px] bg-white border border-[#E3EAF5] p-3.5 shadow-[0_1px_3px_rgba(22,33,58,0.04)] flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-[#16213A] leading-snug">{h.name}</p>
                <p className="text-[12px] text-[#5F6C85] mt-0.5 truncate">{h.emergencyUnit}</p>
                <p className="text-[12px] font-medium text-[#2F6BE0] mt-1 inline-flex items-center gap-1 tabular-nums">
                  <MapPin size={13} />
                  <span>{h.distanceKm.toLocaleString('id-ID')} km · {h.travelMinutes} menit</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStep(3);
                  setRouteHospital(h);
                }}
                className="min-h-[42px] px-3.5 rounded-[12px] bg-[#E6EEFD] hover:bg-[#D6E3FB] text-[#2F6BE0] text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Navigation size={14} />
                <span>Rute</span>
              </button>
            </div>
          ))}
        </div>
      </section>
      </div>

      <button
        type="button"
        onClick={onBack}
        className="w-full lg:w-auto lg:px-8 lg:mx-auto lg:flex lg:items-center min-h-[44px] rounded-[12px] border border-[#E3EAF5] text-[#16213A] text-[14px] font-semibold cursor-pointer"
      >
        Saya sudah merasa lebih tenang
      </button>

      {/* Emergency Hotline Modal */}
      {callingModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end md:items-center justify-center p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pilihan panggilan darurat"
        >
          <div className="w-full md:max-w-[390px] bg-white rounded-t-[24px] md:rounded-[20px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-[#16213A]">Sambungkan ke layanan darurat</h3>
              <button
                type="button"
                onClick={() => setCallingModal(false)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-[#EEF4FC] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2.5">
              <a
                href="tel:119"
                className="w-full min-h-[52px] px-4 rounded-[12px] bg-[#D64545] text-white flex items-center justify-between font-semibold text-[14px]"
              >
                <span>Layanan SEJIWA Kemenkes (119 ext 8)</span>
                <PhoneCall size={18} />
              </a>
              <a
                href="tel:112"
                className="w-full min-h-[48px] px-4 rounded-[12px] bg-white text-[#16213A] flex items-center justify-between font-semibold text-[14px]"
              >
                <span>Darurat Nasional 24 Jam (112)</span>
                <PhoneCall size={18} />
              </a>
              <a
                href="tel:1500567"
                className="w-full min-h-[48px] px-4 rounded-[12px] bg-white text-[#16213A] flex items-center justify-between font-semibold text-[14px]"
              >
                <span>Halo Kemenkes (1500-567)</span>
                <PhoneCall size={18} />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Hospital Route Modal */}
      {routeHospital && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end md:items-center justify-center p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Rute ke ${routeHospital.name}`}
        >
          <div className="w-full md:max-w-[390px] bg-white rounded-t-[24px] md:rounded-[20px] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[16px] font-bold text-[#16213A]">{routeHospital.name}</h3>
                <p className="text-[12px] text-[#5F6C85] mt-0.5">{routeHospital.address}</p>
              </div>
              <button
                type="button"
                onClick={() => setRouteHospital(null)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-[#EEF4FC] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-[12px] bg-white p-3 text-[13px] text-[#16213A] space-y-2">
              <p className="font-semibold text-[#2F6BE0] tabular-nums">
                Estimasi {routeHospital.travelMinutes} menit ({routeHospital.distanceKm.toLocaleString('id-ID')} km)
              </p>
              <ol className="list-decimal list-inside space-y-1.5 text-[13px] text-[#16213A]">
                {routeHospital.directions.map((stepText, idx) => (
                  <li key={idx}>{stepText}</li>
                ))}
              </ol>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={`tel:${routeHospital.phone.replace(/[^0-9]/g, '')}`}
                className="min-h-[44px] rounded-[12px] bg-[#E6EEFD] text-[#2F6BE0] font-semibold text-[13px] flex items-center justify-center gap-1.5"
              >
                <PhoneCall size={15} />
                <span>Telepon IGD</span>
              </a>
              <button
                type="button"
                onClick={() => setRouteHospital(null)}
                className="min-h-[44px] rounded-[12px] bg-[#2F6BE0] text-white font-semibold text-[13px] cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
