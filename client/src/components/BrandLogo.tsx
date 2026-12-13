import React, { useId } from 'react';

interface BrandMarkProps {
  /** Lebar & tinggi ikon dalam piksel. */
  size?: number;
  /** 'warna' = kotak biru gradasi + huruf M putih (untuk latar terang).
   *  'putih' = kotak putih + huruf M biru (untuk latar biru, mis. kartu login). */
  variant?: 'warna' | 'putih';
  className?: string;
}

/**
 * Ikon logo MindaLega (alternatif D, Monogram M).
 * Sama dengan file /favicon.svg, tapi ditulis inline supaya tajam di semua ukuran
 * dan warnanya bisa diganti tanpa file terpisah.
 */
export function BrandMark({ size = 40, variant = 'warna', className }: BrandMarkProps) {
  const gradientId = `ml-grad-${useId().replace(/:/g, '')}`;
  const isWhite = variant === 'putih';
  const stroke = isWhite ? '#2F6BE0' : '#FFFFFF';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {!isWhite && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#4C8BF5" />
            <stop offset="1" stopColor="#2F6BE0" />
          </linearGradient>
        </defs>
      )}
      <rect width="48" height="48" rx="13" fill={isWhite ? '#FFFFFF' : `url(#${gradientId})`} />
      <path
        d="M12 35V23.5q0-6.5 6-6.5t6 7q0-7 6-7t6 6.5V35"
        fill="none"
        stroke={stroke}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="10.5" r="2.6" fill={stroke} />
    </svg>
  );
}

interface BrandLogoProps {
  /** Ukuran ikon (px). Teks mengikuti: ikon 40 -> teks 20. */
  size?: number;
  variant?: 'warna' | 'putih';
  className?: string;
  textClassName?: string;
}

/** Logo lengkap: ikon + tulisan "MindaLega" di sampingnya. */
export function BrandLogo({ size = 40, variant = 'warna', className = '', textClassName }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandMark size={size} variant={variant} />
      <span
        className={
          textClassName ??
          `font-extrabold tracking-[-0.01em] ${variant === 'putih' ? 'text-white' : 'text-[#16213A]'}`
        }
        style={textClassName ? undefined : { fontSize: Math.round(size / 2) }}
      >
        MindaLega
      </span>
    </span>
  );
}
