import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminRoadmapStorageService, type AdminRoadmapMetadata } from './adminRoadmapStorageService';

vi.mock('@/lib/keycloak', () => ({
  default: {
    authenticated: true,
    token: 'test-admin-token',
    updateToken: vi.fn().mockResolvedValue(true),
  },
}));

vi.mock('@/constant/api-config', () => ({ API_GATEWAY_BASE_URL: 'https://gateway.test' }));

describe('adminRoadmapStorageService publication state contract', () => {
  const fetchMock = vi.fn<[RequestInfo | URL, RequestInit?], Promise<Response>>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it.each([
    ['PUBLISHED', 'PUBLISHED'],
    ['UNPUBLISHED', 'UNPUBLISHED'],
    ['UNDETERMINED', 'LEGACY_UNDETERMINED'],
  ] as const)('sends the %s filter and preserves the API publicationState', async (filterState, publicationState) => {
    const row: AdminRoadmapMetadata = {
      roadmapId: 'roadmap-1',
      ownerId: 'teacher-1',
      name: 'Roadmap',
      visibility: 'ALL',
      hasDraft: true,
      hasPublished: false,
      publicationState,
      updatedAt: null,
      draftResourceCount: 0,
      publishedResourceCount: 2,
    };
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ code: 1000, result: {
        content: [row], totalElements: 1, page: 0, size: 20, totalPages: 1,
      } }),
    } as unknown as Response);

    const result = await adminRoadmapStorageService.roadmaps({ state: filterState, page: 0, size: 20 });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://gateway.test/roadmap/api/admin/operations/roadmaps?state=${filterState}&page=0&size=20`);
    expect(options).toMatchObject({
      cache: 'no-store',
      headers: { Authorization: 'Bearer test-admin-token' },
    });
    expect(result.content[0].publicationState).toBe(publicationState);
  });
});
