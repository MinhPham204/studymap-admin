import keycloak from '@/lib/keycloak';
import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import { ApiResponse, PageResponse } from './profileUserService';

export interface FileInfoResponse {
  fileId: string;
  name: string;
  originalName: string;
  contentType: string;
  size: number;
  md5Checksum: string;
  downloadUrl: string;
  createdAt: string | null;
}

export interface FileInfoDetailResponse extends FileInfoResponse {
  // Future extension fields if needed
}

export const storageService = {
  async getFilesByRoadmapId(
    roadmapId: string,
    search: string,
    page: number,
    size: number,
  ): Promise<PageResponse<FileInfoResponse>> {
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
      `${API_GATEWAY_BASE_URL}/storage/file/roadmap/${roadmapId}`,
    );
    url.searchParams.set('search', search);
    url.searchParams.set('page', String(page));
    url.searchParams.set('size', String(size));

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

    const result = await response.json();

    return {
      currentPage: result.result.number,
      totalPages: result.result.totalPages,
      pageSize: result.result.size,
      totalElements: result.result.totalElements,
      data: result.result.content,
    };
  },

  getAccessUrl: (fileId: string): string => {
    return `${API_GATEWAY_BASE_URL}/storage/file/${fileId}/access`;
  },

  downloadFromUrl: async (
    downloadUrl: string,
    fileName = 'download',
  ): Promise<void> => {
    const headers: HeadersInit = {
      Accept: '*/*',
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

    const response = await fetch(downloadUrl, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error('Failed to download file.');
    }

    const blob = await response.blob();
    triggerBrowserDownload(blob, fileName);
  },
};

const triggerBrowserDownload = (blob: Blob, fileName: string): void => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
