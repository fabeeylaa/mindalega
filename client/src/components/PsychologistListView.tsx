import React, { useMemo, useState } from 'react';
import { Search, Star, X } from 'lucide-react';
import type { Psychologist, PsychologistFilter } from '../types/sehatjiwa';
import { FEELING_TOPICS } from '../data/seedData';
import { computeSessionPrice, filterPsychologists, formatRupiah } from '../utils/logic';
import { PsychologistAvatar } from './MoodVisuals';

interface PsychologistListViewProps {
  psychologists: Psychologist[];
  selectedFeelingId: string | null;
  plusActive: boolean;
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
    <div className="px-5 pt-4 pb-8 space-y-4 bg-white" data-testid="psychologist-list-view">
      {/* Search Bar */}
      <div className="relative">
        <Search
          size={17}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6F7F7A]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama psikolog atau topik..."
          aria-label="Cari psikolog"
          className="w-full min-h-[44px] pl-10 pr-4 rounded-[12px] bg-[#EEF4F2] border border-[#E4ECE9] text-[14px] text-[#1F2A27] placeholder:text-[#6F7F7A] focus:outline-none focus:border-[#2E7D6E]"
        />
      </div>

      {/* Active Feeling Context */}
      {activeFeeling && (
        <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[#E3F0EC] px-3.5 py-2">
          <p className="text-[13px] font-medium text-[#1F2A27] truncate">
            Topik: <span className="font-semibold text-[#2E7D6E]">{activeFeeling.title}</span>
          </p>
          <button
            type="button"
            onClick={onClearFeeling}
            aria-label="Hapus filter perasaan"
            className="min-w-[32px] min-h-[32px] rounded-full flex items-center justify-center text-[#2E7D6E] hover:bg-white/60 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="Filter psikolog">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={active}
              className={`min-h-[36px] px-3 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2E7D6E] border-[#2E7D6E] text-white font-semibold'
                  : 'bg-white border-[#E4ECE9] text-[#1F2A27] hover:bg-[#EEF4F2]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Plus Discount Strip */}
      <div className="rounded-[12px] bg-[#E3F0EC] px-3.5 py-2.5 flex items-center justify-between gap-2">
        <p className="text-[12px] font-medium text-[#1F2A27] truncate">
          {plusActive
            ? 'Diskon 15% SehatJiwa Plus otomatis aktif'
            : 'Hemat 15% tiap sesi dengan SehatJiwa Plus'}
        </p>
        {!plusActive && (
          <button
            type="button"
            onClick={onOpenPremium}
            className="text-[12px] font-semibold text-[#2E7D6E] hover:text-[#256A5D] whitespace-nowrap shrink-0 cursor-pointer min-h-[32px]"
          >
            Coba gratis
          </button>
        )}
      </div>

      {/* Results List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-[16px] bg-[#EEF4F2] p-6 text-center space-y-2">
            <p className="text-[15px] font-semibold text-[#1F2A27]">Belum ketemu yang pas</p>
            <p className="text-[13px] text-[#6F7F7A]">
              Coba ganti filter atau hapus kata kunci pencarianmu ya.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('semua');
                setSearchQuery('');
                onClearFeeling();
              }}
              className="min-h-[40px] px-4 rounded-[12px] bg-[#2E7D6E] text-white text-[13px] font-semibold cursor-pointer"
            >
              Reset filter
            </button>
          </div>
        ) : (
          filtered.map((p) => {
            const pricing = computeSessionPrice(p.price, p.originalPrice, plusActive);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPsychologist(p.id)}
                className="w-full text-left rounded-[16px] bg-white border border-[#E4ECE9] hover:border-[#2E7D6E] p-4 transition-colors cursor-pointer space-y-3"
                data-testid={`psychologist-card-${p.id}`}
              >
                {(p.campusCovered || pricing.isPlusDiscount) && (
                  <p className="text-[11px] font-semibold text-[#2E7D6E]">
                    {[
                      p.campusCovered ? p.campusLabel || 'Ditanggung kampus kamu' : null,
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
                    className="w-16 h-16 rounded-[14px]"
                    online={p.online}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-bold text-[#1F2A27] truncate">{p.name}</h3>
                        <p className="text-[12px] text-[#6F7F7A]">{p.degree}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1F2A27] tabular-nums shrink-0">
                        <Star size={14} className="fill-[#F2B84B] text-[#F2B84B]" />
                        {p.rating.toFixed(1)}
                      </span>
                    </div>

                    <p className="text-[13px] font-medium text-[#2E7D6E] mt-1">{p.specialization}</p>

                    <p className="text-[12px] text-[#6F7F7A] mt-1 truncate">
                      {p.formats.map((fmt) => (fmt === 'video' ? 'Video' : 'Chat')).join(' · ')} ·{' '}
                      {p.experienceYears} thn pengalaman · {p.nextSlot}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#E4ECE9] flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2 tabular-nums">
                    {pricing.crossedPrice ? (
                      <span className="text-[12px] text-[#6F7F7A] line-through">
                        {formatRupiah(pricing.crossedPrice)}
                      </span>
                    ) : null}
                    <span className="text-[15px] font-bold text-[#1F2A27]">
                      {pricing.finalPrice === 0 ? 'Gratis / Rp0' : `${formatRupiah(pricing.finalPrice)}/sesi`}
                    </span>
                  </div>
                  <span className="text-[13px] font-semibold text-[#2E7D6E]">
                    Pilih jadwal →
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
