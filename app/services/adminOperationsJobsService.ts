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
  if (!keycloak.authenticated) throw new Error('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.');
  try { await keycloak.updateToken(30); } catch { throw new Error('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.'); }
  const response = await fetch(`${API_GATEWAY_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${keycloak.token}` }, cache: 'no-store' });
  const body = await response.json().catch(() => null) as Envelope<AdminJobPage> | null;
  if (!response.ok || ![1000, 2000].includes(body?.code ?? -1) || !body?.result)
    throw new Error(response.status === 403 ? 'Tài khoản không có quyền xem lịch sử tác vụ.' : body?.message || 'Không thể tải tác vụ lỗi.');
  return body.result;
}
export const adminOperationsJobsService = {
  profile: (page: number, size: number) => request(`/profile/admin/operations/metrics/failed-email-deliveries?page=${page}&size=${size}`),
  roadmap: (page: number, size: number) => request(`/roadmap/api/admin/operations/metrics/failed-jobs?page=${page}&size=${size}`),
};
