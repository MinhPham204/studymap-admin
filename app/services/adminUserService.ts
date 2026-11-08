import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';
import type { ApiResponse, PageResponse } from './profileUserService';

export type AdminRole = 'STUDENT' | 'TEACHER' | 'ADMIN';
export type AdminUserStatus = 'ACTIVE' | 'REMOVED' | 'BANED';

export interface AdminUser {
  userId: string;
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  avatar?: string;
  role: AdminRole;
  status: AdminUserStatus;
  joinAt?: string;
}

export interface AccountAudit {
  actorUserId: string;
  targetUserId: string;
  action: string;
  previousStatus?: string;
  resultingStatus?: string;
  outcome: string;
  failureCode?: string;
  createdAt: string;
}

async function headers(): Promise<HeadersInit> {
  if (!keycloak.authenticated) throw new Error('Authentication required. Please login again.');
  try {
    await keycloak.updateToken(30);
  } catch {
    throw new Error('Authentication expired. Please login again.');
  }
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${keycloak.token}` };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_GATEWAY_BASE_URL}/profile${path}`, {
    ...init,
    headers: { ...(await headers()), ...init?.headers },
    cache: 'no-store',
  });
  const payload = await response.json().catch(() => null) as ApiResponse<T> | null;
  if (!response.ok || !payload?.result) {
    throw new Error(payload?.message || 'Admin request could not be completed.');
  }
  return payload.result;
}

export const adminUserService = {
  list(options: { page: number; size: number; email?: string; role?: AdminRole; status?: AdminUserStatus }) {
    const query = new URLSearchParams({ page: String(options.page), size: String(options.size) });
    if (options.email?.trim()) query.set('email', options.email.trim());
    if (options.role) query.set('role', options.role);
    if (options.status) query.set('status', options.status);
    return request<PageResponse<AdminUser>>(`/admin/users?${query}`);
  },
  detail(userId: string) {
    return request<AdminUser>(`/admin/users/${encodeURIComponent(userId)}`);
  },
  audit(userId: string, page = 0, size = 10) {
    return request<PageResponse<AccountAudit>>(`/admin/users/${encodeURIComponent(userId)}/audit?page=${page}&size=${size}`);
  },
  deactivate(userId: string) {
    return request<AdminUser>(`/admin/users/${encodeURIComponent(userId)}/deactivate`, { method: 'PATCH' });
  },
};
