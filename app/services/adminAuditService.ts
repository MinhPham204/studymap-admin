import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';

export interface AdminAuditEvent {
  eventId: string; source: string; actorId: string; targetType: string; targetId: string;
  action: string; beforeJson: string | null; afterJson: string | null; outcome: string;
  errorCode: string | null; correlationId: string | null; occurredAt: string;
}
export interface AdminAuditPage {
  content: AdminAuditEvent[]; totalElements: number; page: number; size: number; totalPages: number; asOf: string;
}
interface Envelope<T> { code: number; result?: T; message?: string; }
export interface AdminAuditFilters {
  actor?: string; targetType?: string; target?: string; action?: string; outcome?: string;
  from?: string; to?: string; page: number; size: number;
}

export const adminAuditService = {
  async search(filters: AdminAuditFilters): Promise<AdminAuditPage> {
    if (!keycloak.authenticated) throw new Error('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.');
    try { await keycloak.updateToken(30); } catch { throw new Error('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.'); }
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== '') query.set(key, String(value)); });
    const response = await fetch(`${API_GATEWAY_BASE_URL}/profile/admin/operations/audit?${query}`, {
      headers: { Authorization: `Bearer ${keycloak.token}` }, cache: 'no-store',
    });
    const body = await response.json().catch(() => null) as Envelope<AdminAuditPage> | null;
    if (!response.ok || ![1000, 2000].includes(body?.code ?? -1) || !body?.result) {
      throw new Error(response.status === 403 ? 'Tài khoản hiện tại không có quyền xem audit.' : body?.message || 'Không thể tải audit.');
    }
    return body.result;
  },
};
