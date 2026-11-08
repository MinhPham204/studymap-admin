import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';

export interface AdminRoadmapMetadata {
  roadmapId: string;
  ownerId: string;
  name: string;
  visibility: 'PUBLIC' | 'GROUP' | 'ALL';
  hasDraft: boolean;
  hasPublished: boolean;
  updatedAt: string | null;
  draftResourceCount: number;
  publishedResourceCount: number;
}
export interface AdminRoadmapMetadataPage {
  content: AdminRoadmapMetadata[];
  totalElements: number;
  page: number;
  size: number;
  totalPages: number;
}
export interface AdminStorageUsageRow {
  ownerId: string;
  roadmapId: string;
  usedBytes: number;
  quotaBytes: number | null;
  fileCount: number;
  quotaKnown: boolean;
  updatedAt: string | null;
}
export interface AdminStorageUsagePage {
  content: AdminStorageUsageRow[];
  totalElements: number;
  totalUsedBytes: number;
  totalQuotaBytes: number;
  totalFileCount: number;
  quotaUnknownRows: number;
  page: number;
  size: number;
  totalPages: number;
  asOf: string;
}
export interface AdminFileHealth {
  fileId: string;
  ownerId: string;
  roadmapId: string | null;
  sizeBytes: number;
  createdAt: string | null;
  objectStatus: 'PRESENT' | 'MISSING' | 'UNKNOWN';
  referenceStatus: 'REFERENCED' | 'ORPHAN_CANDIDATE' | 'UNKNOWN';
  orphanCandidate: boolean;
}
export interface AdminFileHealthPage {
  content: AdminFileHealth[];
  nextCursor: string | null;
  hasMore: boolean;
  scannedCount: number;
  scannedAt: string;
}
interface ApiResponse<T> { code: number; message?: string; result?: T; }
export class RoadmapStorageAdminError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'RoadmapStorageAdminError'; }
}

async function request<T>(service: 'roadmap' | 'storage', path: string): Promise<T> {
  if (!keycloak.authenticated) throw new RoadmapStorageAdminError('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.');
  try { await keycloak.updateToken(30); }
  catch { throw new RoadmapStorageAdminError('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.'); }
  let response: Response;
  try {
    response = await fetch(`${API_GATEWAY_BASE_URL}/${service}${path}`, {
      headers: { Authorization: `Bearer ${keycloak.token}` }, cache: 'no-store',
    });
  } catch { throw new RoadmapStorageAdminError(`${service} service không phản hồi. Vui lòng thử lại.`); }
  const payload = await response.json().catch(() => null) as ApiResponse<T> | null;
  if (!response.ok || payload?.code !== 1000 || payload.result === undefined) {
    throw new RoadmapStorageAdminError(response.status === 403
      ? 'Tài khoản hiện tại không có quyền xem dữ liệu vận hành này.'
      : response.status === 401 ? 'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.'
        : payload?.message || 'Không thể tải dữ liệu vận hành.', response.status);
  }
  return payload.result;
}

function query(values: Record<string, string | number | null | undefined>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && String(value).trim() !== '') params.set(key, String(value));
  });
  return `?${params.toString()}`;
}

export const adminRoadmapStorageService = {
  roadmaps: (filters: { ownerId?: string; search?: string; visibility?: string; state?: string;
    updatedFrom?: string; updatedTo?: string; page: number; size: number }) =>
    request<AdminRoadmapMetadataPage>('roadmap', `/api/admin/operations/roadmaps${query(filters)}`),
  usage: (filters: { ownerId?: string; roadmapId?: string; page: number; size: number }) =>
    request<AdminStorageUsagePage>('storage', `/file/admin/operations/storage/usage${query(filters)}`),
  scanFiles: (filters: { cursor?: string | null; ownerId?: string; roadmapId?: string; limit: number }) =>
    request<AdminFileHealthPage>('storage', `/file/admin/operations/storage/files${query(filters)}`),
};
