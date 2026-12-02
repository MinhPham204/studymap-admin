import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';

export interface AdminJobRow {
  jobId: string; roadmapId?: string; requestedBy?: string; status: string;
  failureCount?: number; attempts?: number; errorCode?: string | null;
  createdAt?: string | null; completedAt?: string | null; nextAttemptAt?: string | null;
}
export interface AdminJobPage {
  content: AdminJobRow[]; totalElements: number; page: number; size: number; totalPages: number; asOf: string;
}
interface Envelope<T> { code: number; result?: T; message?: string; }

async function request(path: string): Promise<AdminJobPage> {
  if (!keycloak.authenticated) throw new Error('Your admin session has expired. Please sign in again.');
  try { await keycloak.updateToken(30); } catch { throw new Error('Your admin session has expired. Please sign in again.'); }
  const response = await fetch(`${API_GATEWAY_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${keycloak.token}` }, cache: 'no-store' });
  const body = await response.json().catch(() => null) as Envelope<AdminJobPage> | null;
  if (!response.ok || ![1000, 2000].includes(body?.code ?? -1) || !body?.result)
    throw new Error(response.status === 403 ? 'You do not have permission to view job history.' : body?.message || 'Could not load failed jobs.');
  return body.result;
}
export const adminOperationsJobsService = {
  profile: (page: number, size: number) => request(`/profile/admin/operations/metrics/failed-email-deliveries?page=${page}&size=${size}`),
  roadmap: (page: number, size: number) => request(`/roadmap/api/admin/operations/metrics/failed-jobs?page=${page}&size=${size}`),
};
