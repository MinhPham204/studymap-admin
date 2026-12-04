import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';
import { ApiResponse } from './profileUserService';

export interface RoadmapCategory {
  id: string;
  name: string;
  description: string;
  groupId?: string | null;
  groupName?: string | null;
}

export interface RoadmapCategoryGroup {
  id: string;
  name: string;
  categoryCount: number;
}

export interface CreateRoadmapCategoryPayload {
  name: string;
  description: string;
  groupId: string;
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
      throw new Error('Authentication error. Please login again.');
    }
  }

  return headers;
};

const BASE = `${API_GATEWAY_BASE_URL}/roadmap/api/roadmap-category`;
const GROUPS = `${BASE}/groups`;
export const UNGROUPED_CATEGORY_ID = '__ungrouped__';

export const roadmapCategoryService = {
  async getGroups(): Promise<RoadmapCategoryGroup[]> {
    const response = await fetch(GROUPS, {
      headers: await buildHeaders(),
      cache: 'no-store',
    });
    const data: ApiResponse<RoadmapCategoryGroup[]> | null = await response.json().catch(() => null);
    if (!response.ok || !Array.isArray(data?.result)) {
      throw new Error(data?.message || 'Failed to load category groups.');
    }
    return data.result;
  },

  async createGroup(name: string): Promise<RoadmapCategoryGroup> {
    const response = await fetch(GROUPS, {
      method: 'POST',
      headers: await buildHeaders(),
      body: JSON.stringify({ name }),
    });
    const data: ApiResponse<RoadmapCategoryGroup> | null = await response.json().catch(() => null);
    if (!response.ok || !data?.result?.id) {
      throw new Error(data?.message || 'Failed to create category group.');
    }
    return data.result;
  },

  async getAll(search?: string): Promise<RoadmapCategory[]> {
    const headers = await buildHeaders();
    const url = new URL(BASE);
    if (search?.trim()) {
      url.searchParams.set('categoryName', search.trim());
    }

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        (errorData as ApiResponse<unknown>)?.message ||
          'Failed to load roadmap categories.',
      );
    }

    const data: ApiResponse<RoadmapCategory[]> = await response.json();
    return data.result;
  },

  async create(payload: CreateRoadmapCategoryPayload): Promise<void> {
    const headers = await buildHeaders();
    const response = await fetch(BASE, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    const data: ApiResponse<boolean> = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data?.message || 'Failed to create roadmap category.');
    }

    if (!data.result) {
      throw new Error('Failed to create roadmap category.');
    }
  },

  async update(
    id: string,
    payload: CreateRoadmapCategoryPayload,
  ): Promise<RoadmapCategory> {
    const headers = await buildHeaders();
    const response = await fetch(`${BASE}/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        (errorData as ApiResponse<unknown>)?.message ||
          'Failed to update roadmap category.',
      );
    }

    const data: ApiResponse<RoadmapCategory> = await response.json();
    return data.result;
  },

  async remove(id: string): Promise<void> {
    const headers = await buildHeaders();
    const response = await fetch(`${BASE}/${id}`, {
      method: 'DELETE',
      headers,
    });

    const data: ApiResponse<boolean> = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data?.message || 'Failed to delete roadmap category.');
    }

    if (!data.result) {
      throw new Error('Failed to delete roadmap category.');
    }
  },
};
