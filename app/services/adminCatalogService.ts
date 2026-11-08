import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';

export type CatalogPeriodUnit = 'MONTH' | 'YEAR';
export type CatalogPlanType = 'FREE' | 'PRO';

export interface AdminCatalogPlan {
  code: string;
  displayName: string;
  planType: CatalogPlanType;
  amountVnd: number;
  periodUnit: CatalogPeriodUnit;
  periodCount: number;
  creditsPerPeriod: number;
  storageGb: number;
  maxRoadmaps: number;
  active: boolean;
  visible: boolean;
}

export interface AdminCreditPackage {
  code: string;
  displayName: string;
  amountVnd: number;
  creditAmount: number;
  active: boolean;
  visible: boolean;
}

export interface AdminCatalogSnapshot {
  sequence: number;
  publishedAt: string;
  publishedBy: string;
  plans: AdminCatalogPlan[];
  creditPackages: AdminCreditPackage[];
}

export interface AdminCatalogHistory {
  sequence: number;
  publishedAt: string;
  publishedBy: string;
  before: AdminCatalogSnapshot | null;
  after: AdminCatalogSnapshot;
}

interface PaymentApiResponse<T> {
  code: number;
  message?: string;
  data?: T;
}

export class CatalogRequestError extends Error {
  constructor(message: string, readonly status?: number, readonly currentSequence?: number) {
    super(message);
    this.name = 'CatalogRequestError';
  }
}

async function headers(): Promise<HeadersInit> {
  if (!keycloak.authenticated) throw new CatalogRequestError('Your admin session has expired. Please sign in again.');
  try {
    await keycloak.updateToken(30);
  } catch {
    throw new CatalogRequestError('Your admin session has expired. Please sign in again.');
  }
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${keycloak.token}` };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const requestHeaders = await headers();
  let response: Response;
  try {
    response = await fetch(`${API_GATEWAY_BASE_URL}/payment/api/v1/admin/catalog${path}`, {
      ...init,
      headers: { ...requestHeaders, ...init?.headers },
      cache: 'no-store',
    });
  } catch {
    throw new CatalogRequestError('Payment service could not be reached. Check the service and try again.');
  }

  const payload = await response.json().catch(() => null) as PaymentApiResponse<T> | null;
  if (!response.ok || payload?.code !== 1000 || payload.data === undefined) {
    const message = payload?.message || (response.status === 401
      ? 'Your admin session has expired. Please sign in again.'
      : response.status === 403
        ? 'This account does not have permission to manage the catalog.'
        : 'The catalog request could not be completed.');
    const currentSequence = response.status === 409 && typeof payload?.data === 'number'
      ? payload.data
      : undefined;
    throw new CatalogRequestError(message, response.status, currentSequence);
  }
  return payload.data;
}

export const adminCatalogService = {
  getCatalog: () => request<AdminCatalogSnapshot>(''),
  getHistory: () => request<AdminCatalogHistory[]>('/history'),
  publish: (expectedSequence: number, plans: AdminCatalogPlan[], creditPackages: AdminCreditPackage[]) =>
    request<AdminCatalogSnapshot>('/versions', {
      method: 'POST',
      body: JSON.stringify({ expectedSequence, plans, creditPackages }),
    }),
};
