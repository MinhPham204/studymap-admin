import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';
import { ApiResponse, PageResponse } from './profileUserService';

export type InvitationRole = 'TEACHER' | 'STUDENT';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
export type InvitationEmailStatus = 'UNKNOWN' | 'QUEUED' | 'SENT' | 'FAILED';

export interface Invitation {
  id: string;
  email: string;
  role: InvitationRole;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  emailDeliveryStatus?: InvitationEmailStatus | null;
  emailDeliveryErrorCode?: string | null;
}

export interface InvititaionPageResult {
  data: Invitation[];
  total: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
}
export interface InvitationResponse {
  id: string;
  email: string;
  role: InvitationRole;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  emailDeliveryStatus?: InvitationEmailStatus | null;
  emailDeliveryErrorCode?: string | null;
}

export interface CreateInvitationPayload {
  email: string;
  role: InvitationRole;
}

export interface BulkInvitationValidationRow {
  rowNumber: number;
  email: string;
  role: string;
}

export interface BulkInvitationValidationResult {
  rows: Array<{
    rowNumber: number;
    email: string;
    role: string;
    outcome: 'ELIGIBLE' | 'SKIPPED' | 'INVALID' | 'CONFLICT';
    errorCode: string | null;
    message: string;
  }>;
}

export interface BulkInvitationDeliveryStatusResult {
  rows: Array<{
    invitationId: string;
    status: InvitationStatus;
    emailDeliveryStatus: InvitationEmailStatus;
    emailDeliveryErrorCode: string | null;
    expiresAt: string;
  }>;
}

export const invitationRoleOptions: Array<{
  label: string;
  value: InvitationRole;
}> = [
  { label: 'Teacher', value: 'TEACHER' },
  { label: 'Student', value: 'STUDENT' },
];

export const invitationStatusColors: Record<InvitationStatus, string> = {
  PENDING: 'gold',
  ACCEPTED: 'green',
  EXPIRED: 'red',
  REVOKED: 'default',
};

async function invitationError(response: Response, fallback: string): Promise<Error> {
  const body = await response.json().catch(() => null) as { message?: unknown } | null;
  const serverMessage = typeof body?.message === 'string' ? body.message.trim() : '';
  return new Error(response.status < 500 && serverMessage ? serverMessage : fallback);
}

export const invitationService = {
  async getInvitations(options: {
    page?: number;
    pageSize?: number;
    status?: InvitationStatus;
    email?: string;
  }): Promise<InvititaionPageResult> {
    const page = options.page ?? 0;
    const pageSize = options.pageSize ?? 10;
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
    const url = new URL(`${API_GATEWAY_BASE_URL}/profile/invitations`);
    url.searchParams.set('page', String(page));
    url.searchParams.set('size', String(pageSize));
    if (options.status) {
      url.searchParams.set('status', options.status);
    }
    if (options.email) {
      url.searchParams.set('email', options.email);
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

    const responseData = (await response.json()) as ApiResponse<
      PageResponse<InvitationResponse>
    >;
    const result = responseData.result;

    return {
      data: result?.data || [],
      total: result?.totalElements || 0,
      currentPage: result?.currentPage || page,
      totalPages: result?.totalPages || 0,
      pageSize: result?.pageSize || pageSize,
    };
  },

  async inviteMember(
    payload: CreateInvitationPayload,
  ): Promise<InvitationResponse> {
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

    const response = await fetch(
      `${API_GATEWAY_BASE_URL}/profile/invitations`,
      {
        method: 'POST',
        headers: header,
        body: JSON.stringify(payload),
        cache: 'no-store',
      },
    );

    if (
      response.status === 400 ||
      response.status === 404 ||
      response.status === 401
    ) {
      const errorData = await response.json();

      throw new Error(
        errorData?.message ||
          'Failed to create invitation. Please check the input and try again.',
      );
    } else if (!response.ok) {
      throw new Error('Failed to create invitation.');
    }

    const result = (await response.json()) as ApiResponse<InvitationResponse>;

    return result.result;
  },

  async validateBulk(rows: BulkInvitationValidationRow[]): Promise<BulkInvitationValidationResult> {
    const header: HeadersInit = { 'Content-Type': 'application/json' };
    if (!keycloak.authenticated) throw new Error('Authentication error. Please login again.');
    try {
      await keycloak.updateToken(30);
      header.Authorization = `Bearer ${keycloak.token}`;
    } catch {
      throw new Error('Authentication error. Please login again.');
    }
    const response = await fetch(`${API_GATEWAY_BASE_URL}/profile/invitations/bulk/validate`, {
      method: 'POST', headers: header, body: JSON.stringify({ rows }), cache: 'no-store',
    });
    const body = await response.json().catch(() => null) as ApiResponse<BulkInvitationValidationResult> | null;
    if (!response.ok || !body?.result) throw new Error(body?.message || 'Could not validate this invitation list.');
    return body.result;
  },

  async getBulkDeliveryStatus(invitationIds: string[]): Promise<BulkInvitationDeliveryStatusResult> {
    const header: HeadersInit = { 'Content-Type': 'application/json' };
    if (!keycloak.authenticated) throw new Error('Authentication error. Please login again.');
    try {
      await keycloak.updateToken(30);
      header.Authorization = `Bearer ${keycloak.token}`;
    } catch {
      throw new Error('Authentication error. Please login again.');
    }
    const response = await fetch(`${API_GATEWAY_BASE_URL}/profile/invitations/bulk/delivery-status`, {
      method: 'POST', headers: header, body: JSON.stringify({ invitationIds }), cache: 'no-store',
    });
    const body = await response.json().catch(() => null) as ApiResponse<BulkInvitationDeliveryStatusResult> | null;
    if (!response.ok || !body?.result) throw new Error(body?.message || 'Could not refresh invitation delivery status.');
    return body.result;
  },

  async retryEmail(id: string): Promise<InvitationResponse> {
    const header: HeadersInit = { 'Content-Type': 'application/json' };
    if (!keycloak.authenticated) throw new Error('Authentication error. Please login again.');
    try {
      await keycloak.updateToken(30);
      header.Authorization = `Bearer ${keycloak.token}`;
    } catch {
      throw new Error('Authentication error. Please login again.');
    }
    const response = await fetch(`${API_GATEWAY_BASE_URL}/profile/invitations/${id}/retry-email`, {
      method: 'POST', headers: header, cache: 'no-store',
    });
    if (!response.ok) throw await invitationError(response, 'Could not retry invitation email.');
    const body = await response.json() as ApiResponse<InvitationResponse>;
    return body.result;
  },

  async resendInvitation(id: string): Promise<InvitationResponse> {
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
    const response = await fetch(
      `${API_GATEWAY_BASE_URL}/profile/invitations/${id}/resend`,
      {
        method: 'POST',
        headers: header,
        cache: 'no-store',
      },
    );
    if (!response.ok) throw await invitationError(response, 'Could not resend invitation. Try again shortly.');

    const result = (await response.json()) as ApiResponse<InvitationResponse>;

    return result.result;
  },

  async cancelInvitation(id: string): Promise<void> {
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
    const response = await fetch(
      `${API_GATEWAY_BASE_URL}/profile/invitations/${id}/revoke`,
      {
        method: 'PATCH',
        headers: header,
        cache: 'no-store',
      },
    );
    if (!response.ok) throw await invitationError(response, 'Could not revoke invitation. Try again shortly.');
  },
};
