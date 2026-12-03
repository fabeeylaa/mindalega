import { env } from '../env.js';

/** Tanggal YYYY-MM-DD di zona waktu aplikasi (default Asia/Jakarta), bisa digeser N hari. */
export function isoDate(offsetDays = 0, base: Date = new Date()): string {
  const shifted = new Date(base.getTime() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: env.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(shifted);
}

/** Jam HH:MM di zona waktu aplikasi. */
export function clockTime(base: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: env.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(base);
}

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}
