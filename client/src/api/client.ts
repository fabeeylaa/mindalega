// Pembungkus fetch untuk semua panggilan ke backend Express (/api/...).
// Sesi login disimpan server di cookie httpOnly (tidak bisa dibaca JavaScript), jadi
// frontend tidak lagi menyimpan token di localStorage.

const TOKEN_KEY = 'sehatjiwa_token';
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data?: unknown,
  ) {
    super(message);
  }
}

/** @deprecated Sesi sekarang memakai cookie httpOnly. Selalu null. */
export function getToken(): string | null {
  return null;
}

/** @deprecated Hanya membersihkan token lama di localStorage dari versi sebelumnya. */
export function setToken(_token: string | null): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // abaikan (mis. mode privat)
  }
}

/** Header wajib untuk permintaan yang mengubah data (perlindungan CSRF, lihat server/src/lib/auth.ts). */
export const CSRF_HEADER = { 'X-MindaLega': '1' } as const;

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { ...CSRF_HEADER };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${API_BASE}/api${path}`, {
    method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 204) return undefined as T;

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // respons bukan JSON
  }

  if (!response.ok) {
    const message =
      (data as { error?: string } | null)?.error ?? `Permintaan gagal (${response.status}).`;
    throw new ApiError(response.status, message, data);
  }
  return data as T;
}
