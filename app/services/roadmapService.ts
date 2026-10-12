import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import { ApiResponse, PageResponse } from './profileUserService';
import keycloak from '@/lib/keycloak';

export interface RoadmapResponse {
  id: string;
  name: string;
  description?: string;
  scope: string;
  nodes?: any;
  edges?: any;
  category: RoadmapCategory;
  ownerId: string;
  permission: string;
  imageUrl?: string;
  totalStar: number;
  starred: boolean;
}

export type RoadmapCategory = {
  id: string;
  name: string;
  description: string;
};

export const roadmapService = {
  async getRoadmapsByTeacherId(
    teacherId: string,
    search?: string,
  ): Promise<PageResponse<RoadmapResponse>> {
    const header: HeadersInit = {
      'Content-Type': 'application/json',
    };
    if (keycloak.authenticated) {
      try {
        await keycloak.updateToken(30);
        header.Authorization = `Bearer ${keycloak.token}`;
      } catch (error) {
        console.error('Failed to refresh Keycloak token', error);
        throw new Error('Authentication error. Please login again.');
      }
    }
    const url = new URL(
      `${API_GATEWAY_BASE_URL}/roadmap/api/roadmap/${teacherId}/roadmaps`,
    );
    if (search?.trim()) {
      url.searchParams.set('search', search.trim());
    }

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: header,
      cache: 'no-store',
    });

    if (
      response.status === 400 ||
      response.status === 404 ||
      response.status === 401
    ) {
      const errorData = await response.json();

      throw new Error(
        errorData?.message || 'Failed to load invitations. Please try again.',
      );
    } else if (!response.ok) {
      throw new Error('Failed to load invitation.');
    }

    const data = (await response.json()) as ApiResponse<
      PageResponse<RoadmapResponse>
    >;
    return data.result;
  },
};
