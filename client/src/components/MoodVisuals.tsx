import React, { useState } from 'react';
import { BookOpen, Coffee, Compass, Mic, Moon, Users } from 'lucide-react';
import type { FeelingTopic, MoodType } from '../types/mindalega';

export function OrganicMoodShape({
  mood,
  size = 44,
  active = false,
}: {
  mood: MoodType;
  size?: number;
  active?: boolean;
}) {
  const strokeColor = active ? '#2F6BE0' : '#16213A';

  switch (mood) {
    case 'tenang':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M24 5C34.2 5 42 12.6 42 23.2C42 34.4 34.1 43 23.8 43C13.5 43 6 35.1 6 24.4C6 13.7 13.8 5 24 5Z"
            fill="#C9DAFA"
            stroke={active ? '#2F6BE0' : '#9AD4C2'}
            strokeWidth={active ? 2.4 : 1.5}
          />
          <path
            d="M16 25C17.8 27.6 20.6 29 24 29C27.4 29 30.2 27.6 32 25"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="18.5" cy="19.5" r="1.6" fill={strokeColor} />
          <circle cx="29.5" cy="19.5" r="1.6" fill={strokeColor} />
        </svg>
      );
    case 'biasa':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            d="M25.5 6C35.8 6.5 42.5 14.2 41.8 24.8C41.1 35.4 33.4 42.2 22.8 41.8C12.2 41.4 6 33.5 6.4 23.1C6.8 12.7 15.2 5.5 25.5 6Z"
            fill="#D9E5FB"
            stroke={active ? '#2F6BE0' : '#A9C3F0'}
            strokeWidth={active ? 2.4 : 1.5}
          />
          <line
            x1="17"
            y1="27"
            x2="31"
            y2="27"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="18.5" cy="19.5" r="1.6" fill={strokeColor} />
          <circle cx="29.5" cy="19.5" r="1.6" fill={strokeColor} />
        </svg>
      );
    case 'cemas':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            d="M24 5.5C29.5 5.2 35.5 8.5 39.2 13.8C42.9 19.1 43 26.8 39.4 32.6C35.8 38.4 29.8 42.4 23.2 42.1C16.6 41.8 9.8 37.5 7.2 31.2C4.6 24.9 6.3 17.2 10.6 12C14.9 6.8 18.5 5.8 24 5.5Z"
            fill="#FADFD1"
            stroke={active ? '#2F6BE0' : '#E8B69B'}
            strokeWidth={active ? 2.4 : 1.5}
          />
          <path
            d="M15.5 27.5C17.5 25.5 19.8 25.5 21.8 27.5C23.8 29.5 26.2 29.5 28.2 27.5C30.2 25.5 31.8 25.8 33 27"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="18.5" cy="19.5" r="1.6" fill={strokeColor} />
          <circle cx="29.5" cy="19.5" r="1.6" fill={strokeColor} />
        </svg>
      );
    case 'sedih':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            d="M24 6C32.5 6 40.5 14.8 41 25.2C41.5 35.6 33.8 42.5 24 42.5C14.2 42.5 6.8 35.5 7 25.2C7.2 14.9 15.5 6 24 6Z"
            fill="#E3DCF4"
            stroke={active ? '#2F6BE0' : '#BFB2DE'}
            strokeWidth={active ? 2.4 : 1.5}
          />
          <path
            d="M16.5 29C18.5 26 21.2 24.8 24 24.8C26.8 24.8 29.5 26 31.5 29"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="18.5" cy="19.5" r="1.6" fill={strokeColor} />
          <circle cx="29.5" cy="19.5" r="1.6" fill={strokeColor} />
        </svg>
      );
    case 'kewalahan':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            d="M23.8 5.8C30.2 5.4 37.8 8.9 40.6 15.2C43.4 21.5 41.2 29.5 36.8 35.2C32.4 40.9 25.4 43.2 18.8 41.5C12.2 39.8 6.8 34.4 6.2 27.4C5.6 20.4 9.6 12.8 14.8 8.8C18.2 6.2 20.6 6 23.8 5.8Z"
            fill="#F7DCE3"
            stroke={active ? '#2F6BE0' : '#DEB0BD'}
            strokeWidth={active ? 2.4 : 1.5}
          />
          <path
            d="M17.5 29.2C19.6 26.8 28.4 26.8 30.5 29.2"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M16.5 18.5L20.5 20.5M31.5 18.5L27.5 20.5"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export function FeelingCircleIcon({
  iconName,
  pastelBg,
  iconColor,
  size = 44,
}: {
  iconName: FeelingTopic['iconName'];
  pastelBg: string;
  iconColor: string;
  size?: number;
}) {
  const iconProps = {
    size: Math.round(size * 0.45),
    strokeWidth: 1.75,
    style: { color: iconColor },
  };

  let icon = <Compass {...iconProps} />;
  if (iconName === 'moon') icon = <Moon {...iconProps} />;
  else if (iconName === 'mic') icon = <Mic {...iconProps} />;
  else if (iconName === 'coffee') icon = <Coffee {...iconProps} />;
  else if (iconName === 'book') icon = <BookOpen {...iconProps} />;
  else if (iconName === 'users') icon = <Users {...iconProps} />;

  return (
    <div
      className="rounded-full flex items-center justify-center shrink-0"
      style={{
        width: size,
        height: size,
        backgroundColor: pastelBg,
      }}
      aria-hidden="true"
    >
      {icon}
    </div>
  );
}

const AVATAR_TINTS = [
  { bg: '#E6EEFD', fg: '#2457BD' },
  { bg: '#E3F5EC', fg: '#1A7F57' },
  { bg: '#EEE9FA', fg: '#5B47A6' },
  { bg: '#FDF1DD', fg: '#9A6514' },
  { bg: '#FCE8EC', fg: '#A33B57' },
];

/**
 * Avatar psikolog berupa inisial nama (tanpa foto).
 * Foto hanya dipakai kalau `src` diisi URL foto berlisensi / sudah dapat izin.
 */
export function PsychologistAvatar({
  src,
  name,
  className = 'w-14 h-14 rounded-full',
  online = false,
}: {
  src?: string;
  name: string;
  className?: string;
  online?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  const tint = AVATAR_TINTS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_TINTS.length];
  const showPhoto = Boolean(src) && !src!.includes('/assets/images/psych_') && !failed;

  return (
    <div className={`relative shrink-0 ${className}`} style={{ containerType: 'inline-size' }}>
      {showPhoto ? (
        <img
          src={src}
          alt={`Foto ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover rounded-[inherit]"
        />
      ) : (
        <div
          className="w-full h-full rounded-[inherit] font-bold flex items-center justify-center tracking-wide"
          style={{ backgroundColor: tint.bg, color: tint.fg, fontSize: '34cqw' }}
          aria-label={name}
        >
          {initials}
        </div>
      )}
      {online && (
        <span
          className="absolute bottom-0 right-0 w-[26%] h-[26%] min-w-3 min-h-3 rounded-full bg-[#1F9D6B] border-2 border-white"
          title="Online sekarang"
        />
      )}
    </div>
  );
}
