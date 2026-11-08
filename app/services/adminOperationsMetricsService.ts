import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';

export interface ProfileMetrics {
  activeUsers: number; removedUsers: number; bannedUsers: number;
  pendingInvitations: number; expiredInvitations: number; backgroundJobErrors: number;
  asOf: string; status: 'AVAILABLE' | 'UNAVAILABLE';
}
export interface RoadmapMetrics {
  publicRoadmaps: number; privateRoadmaps: number; failedBackgroundJobs: number;
  asOf: string; status: 'AVAILABLE' | 'UNAVAILABLE';
}
export interface StorageMetrics {
  usedBytes: number; quotaBytes: number; fileCount: number; quotaUnknownRoadmaps: number;
  asOf: string; status: 'AVAILABLE' | 'UNAVAILABLE';
  failedBackgroundJobs: number | null; backgroundJobsStatus: 'AVAILABLE' | 'UNAVAILABLE';
}
export interface PaymentMetrics {
  pendingOrders: number; reviewRequiredOrders: number; asOf: string;
  status: 'AVAILABLE' | 'UNAVAILABLE'; failedBackgroundJobs: number | null;
  backgroundJobsStatus: 'AVAILABLE' | 'UNAVAILABLE';
}
interface Envelope<T> { code: number; result?: T; data?: T; message?: string; }

async function get<T>(service: 'profile' | 'roadmap' | 'storage' | 'payment', path: string): Promise<T> {
  if (!keycloak.authenticated) throw new Error('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.');
  try { await keycloak.updateToken(30); } catch { throw new Error('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.'); }
  const response = await fetch(`${API_GATEWAY_BASE_URL}/${service}${path}`, {
    headers: { Authorization: `Bearer ${keycloak.token}` }, cache: 'no-store',
  });
  const body = await response.json().catch(() => null) as Envelope<T> | null;
  const value = body?.result ?? body?.data;
  if (!response.ok || ![1000, 2000].includes(body?.code ?? -1) || value === undefined) {
    throw new Error(response.status === 403 ? 'Tài khoản hiện tại không có quyền xem chỉ số này.'
      : response.status === 401 ? 'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.'
        : body?.message || `${service} service không phản hồi.`);
  }
  return value;
}

export const adminOperationsMetricsService = {
  profile: () => get<ProfileMetrics>('profile', '/admin/operations/metrics'),
  roadmap: () => get<RoadmapMetrics>('roadmap', '/api/admin/operations/metrics'),
  storage: () => get<StorageMetrics>('storage', '/file/admin/operations/metrics'),
  payment: () => get<PaymentMetrics>('payment', '/api/v1/admin/operations/metrics'),
};
