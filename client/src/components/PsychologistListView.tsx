import React, { useMemo, useState } from 'react';
import { Search, Star, X } from 'lucide-react';
import type { CampusInfo, Psychologist, PsychologistFilter } from '../types/mindalega';
import { FEELING_TOPICS } from '../data/seedData';
import { computeSessionPrice, filterPsychologists, formatRupiah } from '../utils/logic';
import { PsychologistAvatar } from './MoodVisuals';

interface PsychologistListViewProps {
  psychologists: Psychologist[];
  selectedFeelingId: string | null;
  plusActive: boolean;
  campus?: CampusInfo | null;
  onClearFeeling: () => void;
  onSelectPsychologist: (id: string) => void;
  onOpenPremium: () => void;
}

const FILTERS: Array<{ id: PsychologistFilter; label: string }> = [
  { id: 'semua', label: 'Semua' },
  { id: 'online', label: 'Online' },
  { id: 'chat', label: 'Chat' },
  { id: 'video', label: 'Video' },
  { id: 'termurah', label: 'Termurah' },
  { id: 'rating', label: 'Rating tertinggi' },
];

export function PsychologistListView({
  psychologists,
  selectedFeelingId,
  plusActive,
  campus = null,
  onClearFeeling,
  onSelectPsychologist,
  onOpenPremium,
}: PsychologistListViewProps) {
  const [filter, setFilter] = useState<PsychologistFilter>('semua');
  const [searchQuery, setSearchQuery] = useState('');

  const activeFeeling = useMemo(
    () => FEELING_TOPICS.find((f) => f.id === selectedFeelingId) ?? null,
    [selectedFeelingId],
  );

  const filtered = useMemo(
    () => filterPsychologists(psychologists, filter, searchQuery, selectedFeelingId),
    [psychologists, filter, searchQuery, selectedFeelingId],
  );

  return (
    <div className="px-5 pt-2 pb-8 space-y-4" data-testid="psychologist-list-view">
      {/* Search Bar */}
      <div className="relative">
        <Search
          size={17}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-[#5F6C85]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama psikolog atau topik..."
          aria-label="Cari psikolog"
          className="w-full h-12 pl-11 pr-4 rounded-[16px] bg-white shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)] text-[14px] text-[#16213A] placeholder:text-[#97A2B8] focus:outline-none focus:ring-2 focus:ring-[#2F6BE0]/30"
        />
      </div>

      {/* Active Feeling Context */}
      {activeFeeling && (
        <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[#E6EEFD] px-3.5 py-2">
          <p className="text-[13px] font-medium text-[#16213A] truncate">
            Topik: <span className="font-semibold text-[#2F6BE0]">{activeFeeling.title}</span>
          </p>
          <button
            type="button"
            onClick={onClearFeeling}
            aria-label="Hapus filter perasaan"
            className="min-w-[32px] min-h-[32px] rounded-full flex items-center justify-center text-[#2F6BE0] hover:bg-white/60 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 pt-0.5 pb-2" role="group" aria-label="Filter psikolog">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={active}
              className={`h-[34px] px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#16213A] text-white'
                  : 'bg-white text-[#16213A] hover:text-[#2F6BE0] shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Plus Discount Strip */}
      <div className="rounded-[14px] bg-[#E6EEFD] px-3.5 py-2.5 flex items-center justify-between gap-2">
        <p className="text-[12px] font-medium text-[#16213A] truncate">
          {plusActive
            ? 'Diskon 15% MindaLega Plus otomatis aktif'
            : 'Hemat 15% tiap sesi dengan MindaLega Plus'}
        </p>
        {!plusActive && (
          <button
            type="button"
            onClick={onOpenPremium}
            className="text-[12px] font-semibold text-[#2F6BE0] hover:text-[#2457BD] whitespace-nowrap shrink-0 cursor-pointer min-h-[32px]"
          >
            Coba gratis
          </button>
        )}
      </div>

      {/* Results List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-[20px] bg-white shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)] p-6 text-center space-y-2">
            <p className="text-[15px] font-semibold text-[#16213A]">Belum ketemu yang pas</p>
            <p className="text-[13px] text-[#5F6C85]">
              Coba ganti filter atau hapus kata kunci pencarianmu ya.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('semua');
                setSearchQuery('');
                onClearFeeling();
              }}
              className="min-h-[40px] px-4 rounded-[12px] bg-[#2F6BE0] text-white text-[13px] font-semibold cursor-pointer"
            >
              Reset filter
            </button>
          </div>
        ) : (
          filtered.map((p) => {
            const pricing = computeSessionPrice(p.price, p.originalPrice, plusActive, (campus?.remaining ?? 0) > 0);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPsychologist(p.id)}
                className="w-full text-left rounded-[20px] bg-white shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)] p-3.5 transition-transform hover:-translate-y-0.5 cursor-pointer space-y-3"
                data-testid={`psychologist-card-${p.id}`}
              >
                {(p.campusCovered || pricing.isPlusDiscount || pricing.isCampus) && (
                  <p className="text-[11px] font-semibold text-[#2F6BE0]">
                    {[
                      pricing.isCampus && campus ? `Gratis · kuota ${campus.name}` : null,
                      !pricing.isCampus && p.campusCovered ? p.campusLabel || 'Ditanggung kampus kamu' : null,
                      pricing.isPlusDiscount ? 'Hemat 15% Plus' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}

                <div className="flex items-start gap-3.5">
                  <PsychologistAvatar
                    src={p.photo}
                    name={p.name}
                    className="w-14 h-14 rounded-full"
                    online={p.online}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-bold text-[#16213A] truncate">{p.name}</h3>
                        <p className="text-[11.5px] text-[#5F6C85]">{p.degree} · {p.experienceYears} thn</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#16213A] tabular-nums shrink-0">
                        <Star size={14} className="fill-[#F2B84B] text-[#F2B84B]" />
                        {p.rating.toFixed(1)}
                      </span>
                    </div>

                    <p className="text-[12.5px] font-semibold text-[#16213A] mt-1.5">{p.specialization}</p>

                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {p.topics.slice(0, 2).map((t) => (
                        <span key={t} className="text-[10.5px] font-semibold px-2 py-1 rounded-[8px] bg-[#F3F7FE] text-[#5F6C85]">
                          {t}
                        </span>
                      ))}
                      <span className="text-[10.5px] font-semibold px-2 py-1 rounded-[8px] bg-[#F3F7FE] text-[#5F6C85]">
                        {p.formats.map((fmt) => (fmt === 'video' ? 'Video' : 'Chat')).join(' · ')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-dashed border-[#E3EAF5] flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    {pricing.crossedPrice ? (
                      <span className="text-[12px] text-[#5F6C85] line-through">
                        {formatRupiah(pricing.crossedPrice)}
                      </span>
                    ) : null}
                    <span className="text-[14px] font-extrabold text-[#16213A]">
                      {pricing.finalPrice === 0 ? 'Gratis' : formatRupiah(pricing.finalPrice)}
                      {pricing.finalPrice !== 0 && <span className="text-[11px] font-medium text-[#97A2B8]">/sesi</span>}
                    </span>
                  </div>
                  <span className="h-9 px-3.5 rounded-[12px] bg-[#2F6BE0] text-white text-[12.5px] font-bold flex items-center">
                    Lihat Jadwal
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
