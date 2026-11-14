import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';

export type SubmissionKind = 'NEW' | 'REVISION';
export type TargetType = 'POST' | 'REPLY';
export type ReportReason = 'SPAM' | 'HARASSMENT' | 'INAPPROPRIATE' | 'ACADEMIC_DISHONESTY' | 'MISINFORMATION' | 'OTHER';
export type BodyFormat = 'PLAIN' | 'HTML';

export interface CurrentContent { title: string; body: string; bodyFormat: BodyFormat; sourceRoadmapId?: string | null; }
export interface CommunitySubmission {
  postId: string; kind: SubmissionKind; submittedAt: string; topicId?: string | null; topicName?: string | null;
  authorId?: string | null; authorName?: string | null; authorRole?: 'TEACHER' | 'STUDENT' | null;
  postType: 'POST' | 'QUESTION'; title: string; body: string; bodyFormat: BodyFormat;
  sourceRoadmapId?: string | null; current?: CurrentContent | null;
}
export interface ReportItem { reason: ReportReason; note?: string | null; }
export interface CommunityReportGroup {
  targetType: TargetType; targetId: string; postId?: string | null; reportCount: number; reports: ReportItem[];
  lastReportedAt?: string | null; excerpt?: string | null; title?: string | null; authorId?: string | null;
  authorName?: string | null; hidden: boolean; deleted: boolean; open: boolean;
}
export interface CommunityPage<T> { currentPage: number; pageSize: number; totalElements: number; totalPages: number; data: T[]; }

/** Error carrying the HTTP status so screens can react to 409 (stale submission). */
export class CommunityModerationError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
interface Envelope<T> { code?: number; result?: T; message?: string; }

const SESSION_EXPIRED = 'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.';
const FAILURES: Record<number, string> = {
  401: SESSION_EXPIRED,
  403: 'Tài khoản không có quyền kiểm duyệt Community.',
  404: 'Nội dung không còn tồn tại hoặc đã được xử lý.',
  409: 'Tác giả vừa gửi bản mới hoặc nội dung đã được xử lý. Hãy tải lại danh sách.',
};

async function request<T>(path: string, init?: { method: 'POST'; body?: unknown }): Promise<T | undefined> {
  if (!keycloak.authenticated) throw new CommunityModerationError(SESSION_EXPIRED, 401);
  try { await keycloak.updateToken(30); } catch { throw new CommunityModerationError(SESSION_EXPIRED, 401); }
  const headers: Record<string, string> = { Authorization: `Bearer ${keycloak.token}` };
  if (init?.body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${API_GATEWAY_BASE_URL}/roadmap/api/admin/community${path}`, {
    method: init?.method ?? 'GET', headers, cache: 'no-store',
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const body = await response.json().catch(() => null) as Envelope<T> | null;
  if (!response.ok) {
    throw new CommunityModerationError(FAILURES[response.status] || body?.message || 'Không thể xử lý yêu cầu Community.', response.status);
  }
  return body?.result;
}

async function page<T>(path: string): Promise<CommunityPage<T>> {
  const result = await request<CommunityPage<T>>(path);
  if (!result) throw new CommunityModerationError('Phản hồi không hợp lệ từ máy chủ.', 502);
  return result;
}

export const adminCommunityModerationService = {
  submissions: (pageNumber: number, size: number) => page<CommunitySubmission>(`/submissions?page=${pageNumber}&size=${size}`),
  approve: async (postId: string, submittedAt: string) => {
    await request(`/posts/${encodeURIComponent(postId)}/approve`, { method: 'POST', body: { submittedAt } });
  },
  reject: async (postId: string, submittedAt: string, reason: string) => {
    await request(`/posts/${encodeURIComponent(postId)}/reject`, { method: 'POST', body: { submittedAt, reason } });
  },
  reports: (status: 'OPEN' | 'RESOLVED', pageNumber: number, size: number) =>
    page<CommunityReportGroup>(`/reports?status=${status}&page=${pageNumber}&size=${size}`),
  resolve: async (type: TargetType, id: string, action: 'HIDE' | 'KEEP', note?: string) => {
    await request(`/reports/${type}/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: { action, note: note || undefined } });
  },
  restore: async (type: TargetType, id: string) => {
    await request(`/content/${type}/${encodeURIComponent(id)}/restore`, { method: 'POST' });
  },
};
