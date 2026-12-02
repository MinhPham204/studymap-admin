import { API_GATEWAY_BASE_URL } from '@/constant/api-config';
import keycloak from '@/lib/keycloak';

export type PaymentOrderStatus = 'PENDING' | 'PAID' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED' | 'REVIEW_REQUIRED';
export type SupportCaseOutcome = 'OPEN' | 'CUSTOMER_CONTACTED' | 'NEEDS_FOLLOW_UP' | 'ESCALATED_FOR_FINANCIAL_REVIEW' | 'RESOLVED';

export interface AdminSupportOrder {
  id: string;
  orderCode: number;
  userId: string;
  orderType: string;
  productCode: string;
  displayName: string;
  amountVnd: number;
  status: PaymentOrderStatus;
  provider: string;
  reviewReason: string | null;
  paymentId: string | null;
  paymentStatus: string | null;
  paidAt: string | null;
  fulfilledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSupportPayment {
  id: string;
  orderId: string;
  orderCode: number | null;
  userId: string;
  status: string;
  amountVnd: number;
  currency: string;
  provider: string;
  relatedOrderStatus: PaymentOrderStatus | null;
  reviewReason: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface AdminSupportSubscription {
  id: string;
  userId: string;
  planType: string;
  status: string;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface AdminSupportCreditLedger {
  id: string;
  userId: string;
  type: string;
  amount: number;
  featureType: string | null;
  source: string | null;
  expiresAt: string | null;
  relatedOrderCode: number | null;
  relatedOrderStatus: PaymentOrderStatus | null;
  createdAt: string;
}

export interface AdminSupportCaseEvent {
  requestId: string;
  action: string;
  actor: string;
  note: string | null;
  outcome: SupportCaseOutcome | null;
  occurredAt: string;
}

export interface AdminSupportCase {
  orderCode: number;
  assignedTo: string;
  outcome: SupportCaseOutcome;
  events: AdminSupportCaseEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

interface ApiResponse<T> { code: number; message?: string; data?: T; }
export class PaymentSupportRequestError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'PaymentSupportRequestError'; }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!keycloak.authenticated) throw new PaymentSupportRequestError('Your admin session has expired. Please sign in again.');
  try { await keycloak.updateToken(30); }
  catch { throw new PaymentSupportRequestError('Your admin session has expired. Please sign in again.'); }
  let response: Response;
  try {
    response = await fetch(`${API_GATEWAY_BASE_URL}/payment/api/v1/admin/payment-support${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${keycloak.token}`, 'Content-Type': 'application/json', ...init?.headers },
      cache: 'no-store',
    });
  } catch { throw new PaymentSupportRequestError('The payment service is not responding. Please try again.'); }
  const payload = await response.json().catch(() => null) as ApiResponse<T> | null;
  if (!response.ok || payload?.code !== 1000 || payload.data === undefined) {
    const message = response.status === 401 ? 'Your admin session has expired. Please sign in again.'
      : response.status === 403 ? 'You do not have permission to access payment support.'
        : payload?.message || 'Could not complete the payment support request.';
    throw new PaymentSupportRequestError(message, response.status);
  }
  return payload.data;
}

function query(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && String(value).trim() !== '') params.set(key, String(value));
  });
  return `?${params.toString()}`;
}

export const adminPaymentSupportService = {
  orders: (filters: { userId?: string; orderCode?: string; status?: string; page: number; size: number }) =>
    request<AdminPage<AdminSupportOrder>>(`/orders${query(filters)}`),
  payments: (filters: { userId?: string; orderCode?: string; status?: string; page: number; size: number }) =>
    request<AdminPage<AdminSupportPayment>>(`/payments${query(filters)}`),
  subscriptions: (filters: { userId?: string; status?: string; page: number; size: number }) =>
    request<AdminPage<AdminSupportSubscription>>(`/subscriptions${query(filters)}`),
  creditLedger: (filters: { userId: string; orderCode?: string; type?: string; page: number; size: number }) =>
    request<AdminPage<AdminSupportCreditLedger>>(`/credit-ledger${query(filters)}`),
  supportCase: async (orderCode: number) => {
    try { return await request<AdminSupportCase>(`/cases/${orderCode}`); }
    catch (error) { if (error instanceof PaymentSupportRequestError && error.status === 404) return null; throw error; }
  },
  claim: (orderCode: number) => request<AdminSupportCase>(`/cases/${orderCode}/claim`, {
    method: 'POST', body: JSON.stringify({ requestId: crypto.randomUUID() }),
  }),
  addNote: (orderCode: number, note: string) => request<AdminSupportCase>(`/cases/${orderCode}/notes`, {
    method: 'POST', body: JSON.stringify({ requestId: crypto.randomUUID(), note }),
  }),
  setOutcome: (orderCode: number, outcome: SupportCaseOutcome) => request<AdminSupportCase>(`/cases/${orderCode}/outcome`, {
    method: 'PATCH', body: JSON.stringify({ requestId: crypto.randomUUID(), outcome }),
  }),
};
