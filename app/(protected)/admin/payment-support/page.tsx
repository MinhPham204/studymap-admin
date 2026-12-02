'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { App, Alert, Button, Card, Empty, Input, Select, Segmented, Space, Spin, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AlertOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CreditCardOutlined,
  FileSearchOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  UserSwitchOutlined,
} from '@ant-design/icons';
import keycloak from '@/lib/keycloak';
import {
  adminPaymentSupportService,
  PaymentSupportRequestError,
} from '@/app/services/adminPaymentSupportService';
import type {
  AdminPage,
  AdminSupportCase,
  AdminSupportCreditLedger,
  AdminSupportOrder,
  AdminSupportPayment,
  AdminSupportSubscription,
  SupportCaseOutcome,
} from '@/app/services/adminPaymentSupportService';

const { Text, Title, Paragraph } = Typography;
type LookupTab = 'orders' | 'payments' | 'subscriptions' | 'credit-ledger';
type SupportRow = AdminSupportOrder | AdminSupportPayment | AdminSupportSubscription | AdminSupportCreditLedger;
const PAGE_SIZE = 20;
const money = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const outcomeOptions: { value: SupportCaseOutcome; label: string }[] = [
  { value: 'CUSTOMER_CONTACTED', label: 'Contacted the user' },
  { value: 'NEEDS_FOLLOW_UP', label: 'Follow-up needed' },
  { value: 'ESCALATED_FOR_FINANCIAL_REVIEW', label: 'Escalated to financial reconciliation' },
  { value: 'RESOLVED', label: 'Resolved' },
];

function date(value?: string | null) { return value ? dateTime.format(new Date(value)) : '—'; }
function statusColor(status?: string | null) {
  if (status === 'REVIEW_REQUIRED') return 'volcano';
  if (status === 'PENDING' || status === 'INCOMPLETE' || status === 'NEEDS_FOLLOW_UP') return 'gold';
  if (status === 'PAID' || status === 'FULFILLED' || status === 'ACTIVE' || status === 'RESOLVED') return 'green';
  return 'default';
}

export default function AdminPaymentSupportPage() {
  const { message, modal } = App.useApp();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [tab, setTab] = useState<LookupTab>(initialTab === 'payments' || initialTab === 'subscriptions' || initialTab === 'credit-ledger' ? initialTab : 'orders');
  const [userId, setUserId] = useState('');
  const [orderCode, setOrderCode] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [ledgerType, setLedgerType] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<AdminPage<SupportRow> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedOrderCode, setSelectedOrderCode] = useState<number | null>(null);
  const [supportCase, setSupportCase] = useState<AdminSupportCase | null>(null);
  const [caseLoading, setCaseLoading] = useState(false);
  const [caseBusy, setCaseBusy] = useState(false);
  const [note, setNote] = useState('');
  const deepLinkApplied = useRef(false);
  const actor = (keycloak.tokenParsed as { sub?: string } | undefined)?.sub;

  const loadRows = useCallback(async (nextPage = page) => {
    setLoading(true);
    setError('');
    try {
      const common = { userId: userId.trim() || undefined, orderCode: orderCode.trim() || undefined,
        status: status || undefined, page: nextPage, size: PAGE_SIZE };
      let data: AdminPage<SupportRow>;
      if (tab === 'orders') data = await adminPaymentSupportService.orders(common);
      else if (tab === 'payments') data = await adminPaymentSupportService.payments(common);
      else if (tab === 'subscriptions') data = await adminPaymentSupportService.subscriptions({
        userId: userId.trim() || undefined, status: status || undefined, page: nextPage, size: PAGE_SIZE,
      });
      else {
        if (!userId.trim()) throw new Error('Enter a user ID to view credit history.');
        data = await adminPaymentSupportService.creditLedger({ userId: userId.trim(),
          orderCode: orderCode.trim() || undefined, type: ledgerType || undefined, page: nextPage, size: PAGE_SIZE });
      }
      setResult(data);
      setPage(nextPage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load support data.');
      setResult(null);
    } finally { setLoading(false); }
  }, [ledgerType, orderCode, page, status, tab, userId]);

  useEffect(() => {
    if (searchParams.has('status') && !deepLinkApplied.current) {
      deepLinkApplied.current = true;
      void Promise.resolve().then(() => loadRows(0));
    }
  }, [searchParams, loadRows]);

  const loadCase = useCallback(async (code: number) => {
    setSelectedOrderCode(code);
    setCaseLoading(true);
    try { setSupportCase(await adminPaymentSupportService.supportCase(code)); }
    catch (cause) { message.error(cause instanceof Error ? cause.message : 'Could not load the support case.'); }
    finally { setCaseLoading(false); }
  }, [message]);

  async function mutateCase(action: () => Promise<AdminSupportCase>, success: string) {
    setCaseBusy(true);
    try { setSupportCase(await action()); message.success(success); }
    catch (cause) {
      message.error(cause instanceof PaymentSupportRequestError && cause.status === 409
        ? 'Another admin claimed or updated this case. Reload to see the latest status.'
        : cause instanceof Error ? cause.message : 'Could not update the support case.');
      if (selectedOrderCode) await loadCase(selectedOrderCode);
    } finally { setCaseBusy(false); }
  }

  function confirmClaim() {
    if (!selectedOrderCode) return;
    modal.confirm({ title: 'Claim this support case?', content: `You will be assigned to order #${selectedOrderCode}.`,
      okText: 'Claim Case', cancelText: 'Later', onOk: () => mutateCase(
        () => adminPaymentSupportService.claim(selectedOrderCode), 'You claimed the support case.'), });
  }

  const columns = useMemo<ColumnsType<SupportRow>>(() => {
    const selectCase = (row: SupportRow) => {
      const code = 'orderCode' in row ? row.orderCode : null;
      if (typeof code === 'number') void loadCase(code);
    };
    const caseAction: ColumnsType<SupportRow>[number] = {
      title: 'Support', key: 'support', width: 125,
      render: (_, row) => {
        const code = 'orderCode' in row ? row.orderCode : null;
        return typeof code === 'number' ? <Button type="link" onClick={() => selectCase(row)}>Open Case</Button> : '—';
      },
    };
    if (tab === 'orders') return [
      { title: 'Order', dataIndex: 'orderCode', width: 118, render: (value: number) => <Text strong>#{value}</Text> },
      { title: 'User', dataIndex: 'userId', ellipsis: true },
      { title: 'Product', dataIndex: 'displayName', render: (value, row) => <Space orientation="vertical" size={0}><Text>{value}</Text><Text type="secondary">{(row as AdminSupportOrder).productCode}</Text></Space> },
      { title: 'Amount', dataIndex: 'amountVnd', align: 'right', render: (value: number) => `${money.format(value)} ₫` },
      { title: 'Status', dataIndex: 'status', render: (value, row) => <Space orientation="vertical" size={3}><Tag color={statusColor(value)}>{value}</Tag>{(row as AdminSupportOrder).reviewReason && <Text type="danger" className="support-reason">{(row as AdminSupportOrder).reviewReason}</Text>}</Space> },
      { title: 'Updated', dataIndex: 'updatedAt', render: date }, caseAction,
    ];
    if (tab === 'payments') return [
      { title: 'Payment', dataIndex: 'id', ellipsis: true }, { title: 'Order', dataIndex: 'orderCode', render: (value) => value ? `#${value}` : '—' },
      { title: 'User', dataIndex: 'userId', ellipsis: true }, { title: 'Amount', dataIndex: 'amountVnd', align: 'right', render: (value: number, row) => `${money.format(value)} ${(row as AdminSupportPayment).currency}` },
      { title: 'Payment', dataIndex: 'status', render: (value) => <Tag color={statusColor(value)}>{value}</Tag> },
      { title: 'Order Reconciliation', dataIndex: 'relatedOrderStatus', render: (value, row) => <Space orientation="vertical" size={3}><Tag color={statusColor(value)}>{value || 'Unlinked'}</Tag>{(row as AdminSupportPayment).reviewReason && <Text type="danger" className="support-reason">{(row as AdminSupportPayment).reviewReason}</Text>}</Space> }, caseAction,
    ];
    if (tab === 'subscriptions') return [
      { title: 'Subscription', dataIndex: 'id', ellipsis: true }, { title: 'User', dataIndex: 'userId', ellipsis: true },
      { title: 'Plan', dataIndex: 'planType', render: (value) => <Tag color="blue">{value}</Tag> },
      { title: 'Status', dataIndex: 'status', render: (value) => <Tag color={statusColor(value)}>{value}</Tag> },
      { title: 'Current Period Ends', dataIndex: 'currentPeriodEnd', render: date },
      { title: 'Updated', dataIndex: 'updatedAt', render: date },
    ];
    return [
      { title: 'Timestamp', dataIndex: 'createdAt', render: date }, { title: 'User', dataIndex: 'userId', ellipsis: true },
      { title: 'Type', dataIndex: 'type', render: (value) => <Tag>{value}</Tag> },
      { title: 'Credit', dataIndex: 'amount', align: 'right', render: (value: number) => <Text strong>{value > 0 ? '+' : ''}{value}</Text> },
      { title: 'Source', dataIndex: 'source', render: (value) => value || '—' },
      { title: 'Related Order', dataIndex: 'relatedOrderCode', render: (value) => value ? `#${value}` : '—' },
      { title: 'Expires', dataIndex: 'expiresAt', render: date },
    ];
  }, [loadCase, tab]);

  const statusOptions = tab === 'orders' || tab === 'payments'
    ? ['PENDING', 'REVIEW_REQUIRED', 'PAID', 'FULFILLED', 'CANCELLED', 'EXPIRED']
    : tab === 'subscriptions' ? ['ACTIVE', 'PAST_DUE', 'CANCELLED', 'INCOMPLETE'] : [];
  const ownedByMe = !!supportCase && supportCase.assignedTo === actor;

  return (
    <main className="admin-support-page">
      <section className="support-hero">
        <div className="support-hero__copy">
          <Space size={8}><Tag color="blue">ADMIN OPERATIONS</Tag><Text type="secondary">Payment · Credit · Case</Text></Space>
          <Title level={2}>Payment Support</Title>
          <Paragraph>Look up orders, payments, subscriptions, and credit history. Record support outcomes independently of financial records.</Paragraph>
          <Space wrap className="support-hero__signals">
            <span><SafetyCertificateOutlined /> Server-side access checks</span>
            <span><ClockCircleOutlined /> Reconciliation status and reasons</span>
            <span><UserSwitchOutlined /> Assigned support cases</span>
          </Space>
        </div>
        <div className="support-hero__stamp"><FileSearchOutlined /></div>
      </section>

      <Card className="support-search-card" variant="borderless">
        <div className="support-section-heading"><div><Text className="support-eyebrow">LOOKUP WORKSPACE</Text><Title level={4}>Search with Filters</Title></div>
          <Button icon={<ReloadOutlined />} onClick={() => void loadRows(0)} loading={loading}>Reload</Button></div>
        <Segmented block value={tab} onChange={(value) => { setTab(value as LookupTab); setPage(0); setSelectedOrderCode(null); setSupportCase(null); }} options={[
          { value: 'orders', label: <span><CreditCardOutlined /> Orders</span> },
          { value: 'payments', label: 'Payments' }, { value: 'subscriptions', label: 'Subscriptions' },
          { value: 'credit-ledger', label: 'Credit ledger' },
        ]} />
        <div className="support-filter-grid">
          <Input allowClear value={userId} onChange={(event) => setUserId(event.target.value)} onPressEnter={() => void loadRows(0)} placeholder="User ID" aria-label="User ID" />
          {tab !== 'subscriptions' && <Input allowClear value={orderCode} onChange={(event) => setOrderCode(event.target.value)} onPressEnter={() => void loadRows(0)} placeholder="Order code" aria-label="Order code" inputMode="numeric" />}
          {statusOptions.length > 0 && <Select allowClear value={status || undefined} onChange={(value) => setStatus(value || '')} placeholder="All statuses" options={statusOptions.map((value) => ({ value, label: value }))} />}
          {tab === 'credit-ledger' && <Select allowClear value={ledgerType || undefined} onChange={(value) => setLedgerType(value || '')} placeholder="All credit types" options={['PURCHASE', 'USAGE', 'REFUND', 'BONUS', 'EXPIRATION'].map((value) => ({ value, label: value }))} />}
          <Button type="primary" icon={<FileSearchOutlined />} onClick={() => void loadRows(0)} loading={loading}>Search</Button>
        </div>
        {tab === 'credit-ledger' && !userId.trim() && <Text type="secondary" className="support-filter-hint">A user ID is required to view credit history.</Text>}
      </Card>

      <section className="support-results-grid">
        <Card className="support-results-card" variant="borderless">
          <div className="support-section-heading"><div><Text className="support-eyebrow">SERVER RESULTS</Text><Title level={4}>Search Results</Title></div>
            <Tag color="geekblue">{result?.totalElements ?? 0} records</Tag></div>
          {error && <Alert type="error" showIcon title={error} action={<Button size="small" onClick={() => void loadRows(page)}>Retry</Button>} className="support-alert" />}
          <Table<SupportRow> rowKey="id" size="middle" columns={columns} dataSource={result?.content ?? []} loading={loading}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={loading ? 'Loading…' : 'Set filters and run a search'} /> }}
            pagination={{ current: page + 1, pageSize: PAGE_SIZE, total: result?.totalElements ?? 0, showSizeChanger: false,
              showTotal: (total, range) => `${range[0]}–${range[1]} / ${total}`,
              onChange: (next) => { void loadRows(next - 1); }, }}
            scroll={{ x: 850 }} />
          <Text type="secondary" className="support-table-footnote">The service applies the filters and calculates the total.</Text>
        </Card>

        <Card className="support-case-card" variant="borderless">
          <div className="support-section-heading"><div><Text className="support-eyebrow">INVESTIGATION</Text><Title level={4}>Support Case</Title></div><AlertOutlined className="support-heading-icon" /></div>
          {!selectedOrderCode ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Select an order or payment to view its case" /> : caseLoading ? <div className="support-case-loading"><Spin /><Text type="secondary">Loading case…</Text></div> : !supportCase ? <div className="support-case-empty">
            <Text type="secondary">Order #{selectedOrderCode} has no support case yet.</Text>
            <Button type="primary" icon={<UserSwitchOutlined />} onClick={confirmClaim} loading={caseBusy}>Claim Support Case</Button>
          </div> : <>
            <div className="support-case-summary"><div><Text type="secondary">ORDER</Text><Title level={3}>#{supportCase.orderCode}</Title></div><Tag color={statusColor(supportCase.outcome)}>{supportCase.outcome}</Tag></div>
            <div className="support-owner"><UserSwitchOutlined /><div><Text type="secondary">Assigned To</Text><Text strong>{supportCase.assignedTo === actor ? 'You' : supportCase.assignedTo}</Text></div>{!ownedByMe && <Tag>Assigned</Tag>}</div>
            {ownedByMe && <div className="support-case-actions">
              <Input.TextArea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} showCount rows={3} placeholder="Enter a short investigation note. Omit tokens and sensitive payloads." />
              <Button disabled={!note.trim()} loading={caseBusy} onClick={() => {
                if (!selectedOrderCode || !note.trim()) return;
                void mutateCase(() => adminPaymentSupportService.addNote(selectedOrderCode, note.trim()), 'Note saved.').then(() => setNote(''));
              }}>Add Note</Button>
              <Select placeholder="Record Support Outcome" options={outcomeOptions} value={supportCase.outcome === 'OPEN' ? undefined : supportCase.outcome}
                onChange={(value) => selectedOrderCode && void mutateCase(() => adminPaymentSupportService.setOutcome(selectedOrderCode, value), 'Support outcome updated.')} />
              <Text type="secondary">The payment status and credit balance stay the same.</Text>
            </div>}
            <div className="support-events-heading"><Text strong>Case History</Text><Tag>{supportCase.events.length}</Tag></div>
            <div className="support-events-list">{supportCase.events.slice().reverse().map((event) => <article className="support-event" key={event.requestId}>
              <span className="support-event__dot">{event.action === 'OUTCOME' ? <CheckCircleOutlined /> : <ClockCircleOutlined />}</span>
              <div><div className="support-event__meta"><Text strong>{event.actor === actor ? 'You' : event.actor}</Text><Text type="secondary">{date(event.occurredAt)}</Text></div>
                <Text>{event.action === 'CLAIM' ? 'Claim Case' : event.action === 'NOTE' ? 'Investigation Note' : 'Support Outcome'}</Text>
                {event.note && <Paragraph className="support-event__note">{event.note}</Paragraph>}
                {event.outcome && event.action === 'OUTCOME' && <Tag color={statusColor(event.outcome)}>{event.outcome}</Tag>}
              </div></article>)}</div>
          </>}
        </Card>
      </section>
    </main>
  );
}
