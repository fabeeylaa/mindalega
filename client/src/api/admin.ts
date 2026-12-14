import type {
  AdminCampus,
  AdminCampusInput,
  AdminOverview,
  AdminPsychologist,
  AdminRevenue,
  AdminRisk,
  PsychologistStatus,
} from '../types/admin';
import { ApiError, apiRequest } from './client';

export const adminApi = {
  overview: () => apiRequest<AdminOverview>('/admin/overview'),
  revenue: (months = 6) => apiRequest<AdminRevenue>(`/admin/revenue?months=${months}`),
  psychologists: () => apiRequest<AdminPsychologist[]>('/admin/psychologists'),
  setPsychologistStatus: (id: string, status: PsychologistStatus) =>
    apiRequest<{ id: string; status: PsychologistStatus; verifiedAt: string | null }>(`/admin/psychologists/${id}`, {
      method: 'PATCH',
      body: { status },
    }),
  risk: () => apiRequest<AdminRisk>('/admin/risk'),
  createCampusSamples: (id: string) =>
    apiRequest<{ created: number; campus: AdminCampus }>(`/admin/campus/${id}/contoh`, { method: 'POST' }),
  clearCampusSamples: (id: string) =>
    apiRequest<{ removed: number; campus: AdminCampus }>(`/admin/campus/${id}/contoh`, { method: 'DELETE' }),
  createRiskSamples: () => apiRequest<{ created: number }>('/admin/risk/contoh', { method: 'POST' }),
  clearRiskSamples: () => apiRequest<{ removed: number }>('/admin/risk/contoh', { method: 'DELETE' }),
  campus: () => apiRequest<AdminCampus[]>('/admin/campus'),
  createCampus: (input: AdminCampusInput) => apiRequest<AdminCampus>('/admin/campus', { body: input }),
  updateCampus: (id: string, patch: Partial<AdminCampusInput>) =>
    apiRequest<AdminCampus>(`/admin/campus/${id}`, { method: 'PATCH', body: patch }),
};

export type ExportKind = 'pendapatan' | 'pengguna' | 'kampus';

/**
 * Unduh laporan CSV lewat fetch (cookie sesi ikut terkirim), lalu simpan sebagai file.
 */
export async function downloadAdminCsv(kind: ExportKind, range?: { from?: string; to?: string }) {
  const params = new URLSearchParams();
  if (range?.from) params.set('from', range.from);
  if (range?.to) params.set('to', range.to);
  const base = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
  const res = await fetch(`${base}/api/admin/export/${kind}.csv${params.size ? `?${params}` : ''}`, {
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, (data as { error?: string } | null)?.error ?? `Gagal mengunduh (${res.status}).`, data);
  }
  const disposition = res.headers.get('content-disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `MindaLega_${kind}.csv`;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
