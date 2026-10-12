import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';

export type ProfileRole = 'STUDENT' | 'TEACHER';

export interface ProfileUser {
  email: string;
  userId: string;
  name: string;
  avatar?: string;
}

export interface PageResponse<T> {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalElements: number;
  data: T[];
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  result: T;
}

export interface ProfileUserPageResult {
  data: ProfileUser[];
  total: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
}

const buildHeaders = async (): Promise<HeadersInit> => {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (keycloak.authenticated) {
    try {
      await keycloak.updateToken(30);
      headers.Authorization = `Bearer ${keycloak.token}`;
    } catch (error) {
      console.error('Failed to refresh Keycloak token', error);
    }
  }

  return headers;
};

export const fetchUsersPageByRole = async (
  role: ProfileRole,
  page = 0,
  size = 10,
  email?: string,
): Promise<ProfileUserPageResult> => {
  const url = new URL(`${API_GATEWAY_BASE_URL}/profile/users`);
  url.searchParams.set('page', String(page));
  url.searchParams.set('size', String(size));
  url.searchParams.set('role', role);
  if (email?.trim()) {
    url.searchParams.set('email', email.trim());
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: await buildHeaders(),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Unable to load ${role.toLowerCase()} list.`);
  }

  const payload = (await response.json()) as ApiResponse<
    PageResponse<ProfileUser>
  >;
  const result = payload.result;

  return {
    data: result?.data ?? [],
    total: result?.totalElements ?? 0,
    currentPage: result?.currentPage ?? page,
    totalPages: result?.totalPages ?? 0,
    pageSize: result?.pageSize ?? size,
  };
};

export const fetchUsersByRole = async (
  role: ProfileRole,
  page = 0,
  size = 10,
  email?: string,
): Promise<ProfileUser[]> => {
  const result = await fetchUsersPageByRole(role, page, size, email);
  return result.data;
};

export const fetchUserCountByRole = async (
  role: ProfileRole,
): Promise<number> => {
  const result = await fetchUsersPageByRole(role, 0, 1);
  return result.total;
};
