/** Ubah satu nilai jadi sel CSV yang aman (tanda kutip, koma, baris baru, dan rumus Excel). */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);
  // Cegah "CSV injection": teks yang diawali = + - @ dibaca Excel sebagai rumus.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Susun file CSV. Diawali BOM supaya Excel membaca huruf dengan benar,
 * dan memakai pemisah koma + baris CRLF.
 */
export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((r) => r.map(csvCell).join(','));
  return `﻿${lines.join('\r\n')}\r\n`;
}
