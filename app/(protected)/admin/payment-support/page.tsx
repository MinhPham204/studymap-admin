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
const money = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const outcomeOptions: { value: SupportCaseOutcome; label: string }[] = [
  { value: 'CUSTOMER_CONTACTED', label: 'Đã liên hệ người dùng' },
  { value: 'NEEDS_FOLLOW_UP', label: 'Cần theo dõi tiếp' },
  { value: 'ESCALATED_FOR_FINANCIAL_REVIEW', label: 'Chuyển nhóm đối soát tài chính' },
  { value: 'RESOLVED', label: 'Đã xử lý hỗ trợ' },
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
        if (!userId.trim()) throw new Error('Nhập user ID để tra cứu lịch sử credit.');
        data = await adminPaymentSupportService.creditLedger({ userId: userId.trim(),
          orderCode: orderCode.trim() || undefined, type: ledgerType || undefined, page: nextPage, size: PAGE_SIZE });
      }
      setResult(data);
      setPage(nextPage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tải dữ liệu hỗ trợ.');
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
    catch (cause) { message.error(cause instanceof Error ? cause.message : 'Không thể tải case.'); }
    finally { setCaseLoading(false); }
  }, [message]);

  async function mutateCase(action: () => Promise<AdminSupportCase>, success: string) {
    setCaseBusy(true);
    try { setSupportCase(await action()); message.success(success); }
    catch (cause) {
      message.error(cause instanceof PaymentSupportRequestError && cause.status === 409
        ? 'Case vừa được admin khác nhận hoặc cập nhật. Hãy tải lại trạng thái mới.'
        : cause instanceof Error ? cause.message : 'Không thể cập nhật case.');
      if (selectedOrderCode) await loadCase(selectedOrderCode);
    } finally { setCaseBusy(false); }
  }

  function confirmClaim() {
    if (!selectedOrderCode) return;
    modal.confirm({ title: 'Nhận case hỗ trợ?', content: `Bạn sẽ phụ trách order #${selectedOrderCode}.`,
      okText: 'Nhận case', cancelText: 'Để sau', onOk: () => mutateCase(
        () => adminPaymentSupportService.claim(selectedOrderCode), 'Bạn đã nhận case hỗ trợ.'), });
  }

  const columns = useMemo<ColumnsType<SupportRow>>(() => {
    const selectCase = (row: SupportRow) => {
      const code = 'orderCode' in row ? row.orderCode : null;
      if (typeof code === 'number') void loadCase(code);
    };
    const caseAction: ColumnsType<SupportRow>[number] = {
      title: 'Hỗ trợ', key: 'support', width: 125,
      render: (_, row) => {
        const code = 'orderCode' in row ? row.orderCode : null;
        return typeof code === 'number' ? <Button type="link" onClick={() => selectCase(row)}>Mở case</Button> : '—';
      },
    };
    if (tab === 'orders') return [
      { title: 'Order', dataIndex: 'orderCode', width: 118, render: (value: number) => <Text strong>#{value}</Text> },
      { title: 'Người dùng', dataIndex: 'userId', ellipsis: true },
      { title: 'Sản phẩm', dataIndex: 'displayName', render: (value, row) => <Space orientation="vertical" size={0}><Text>{value}</Text><Text type="secondary">{(row as AdminSupportOrder).productCode}</Text></Space> },
      { title: 'Số tiền', dataIndex: 'amountVnd', align: 'right', render: (value: number) => `${money.format(value)} ₫` },
      { title: 'Trạng thái', dataIndex: 'status', render: (value, row) => <Space orientation="vertical" size={3}><Tag color={statusColor(value)}>{value}</Tag>{(row as AdminSupportOrder).reviewReason && <Text type="danger" className="support-reason">{(row as AdminSupportOrder).reviewReason}</Text>}</Space> },
      { title: 'Cập nhật', dataIndex: 'updatedAt', render: date }, caseAction,
    ];
    if (tab === 'payments') return [
      { title: 'Payment', dataIndex: 'id', ellipsis: true }, { title: 'Order', dataIndex: 'orderCode', render: (value) => value ? `#${value}` : '—' },
      { title: 'Người dùng', dataIndex: 'userId', ellipsis: true }, { title: 'Số tiền', dataIndex: 'amountVnd', align: 'right', render: (value: number, row) => `${money.format(value)} ${(row as AdminSupportPayment).currency}` },
      { title: 'Thanh toán', dataIndex: 'status', render: (value) => <Tag color={statusColor(value)}>{value}</Tag> },
      { title: 'Đối soát order', dataIndex: 'relatedOrderStatus', render: (value, row) => <Space orientation="vertical" size={3}><Tag color={statusColor(value)}>{value || 'Không liên kết'}</Tag>{(row as AdminSupportPayment).reviewReason && <Text type="danger" className="support-reason">{(row as AdminSupportPayment).reviewReason}</Text>}</Space> }, caseAction,
    ];
    if (tab === 'subscriptions') return [
      { title: 'Subscription', dataIndex: 'id', ellipsis: true }, { title: 'Người dùng', dataIndex: 'userId', ellipsis: true },
      { title: 'Gói', dataIndex: 'planType', render: (value) => <Tag color="blue">{value}</Tag> },
      { title: 'Trạng thái', dataIndex: 'status', render: (value) => <Tag color={statusColor(value)}>{value}</Tag> },
      { title: 'Kỳ hiện tại đến', dataIndex: 'currentPeriodEnd', render: date },
      { title: 'Cập nhật', dataIndex: 'updatedAt', render: date },
    ];
    return [
      { title: 'Thời điểm', dataIndex: 'createdAt', render: date }, { title: 'Người dùng', dataIndex: 'userId', ellipsis: true },
      { title: 'Loại', dataIndex: 'type', render: (value) => <Tag>{value}</Tag> },
      { title: 'Credit', dataIndex: 'amount', align: 'right', render: (value: number) => <Text strong>{value > 0 ? '+' : ''}{value}</Text> },
      { title: 'Nguồn', dataIndex: 'source', render: (value) => value || '—' },
      { title: 'Order liên quan', dataIndex: 'relatedOrderCode', render: (value) => value ? `#${value}` : '—' },
      { title: 'Hết hạn', dataIndex: 'expiresAt', render: date },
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
          <Title level={2}>Tra cứu giao dịch hỗ trợ</Title>
          <Paragraph>Kiểm tra trạng thái order, payment, subscription và lịch sử credit. Ghi nhận kết quả hỗ trợ mà không thay đổi dữ liệu tài chính.</Paragraph>
          <Space wrap className="support-hero__signals">
            <span><SafetyCertificateOutlined /> Quyền kiểm tra ở backend</span>
            <span><ClockCircleOutlined /> Trạng thái và lý do đối soát</span>
            <span><UserSwitchOutlined /> Case có người phụ trách</span>
          </Space>
        </div>
        <div className="support-hero__stamp"><FileSearchOutlined /></div>
      </section>

      <Card className="support-search-card" variant="borderless">
        <div className="support-section-heading"><div><Text className="support-eyebrow">LOOKUP WORKSPACE</Text><Title level={4}>Tìm dữ liệu theo bộ lọc</Title></div>
          <Button icon={<ReloadOutlined />} onClick={() => void loadRows(0)} loading={loading}>Tải lại</Button></div>
        <Segmented block value={tab} onChange={(value) => { setTab(value as LookupTab); setPage(0); setSelectedOrderCode(null); setSupportCase(null); }} options={[
          { value: 'orders', label: <span><CreditCardOutlined /> Orders</span> },
          { value: 'payments', label: 'Payments' }, { value: 'subscriptions', label: 'Subscriptions' },
          { value: 'credit-ledger', label: 'Credit ledger' },
        ]} />
        <div className="support-filter-grid">
          <Input allowClear value={userId} onChange={(event) => setUserId(event.target.value)} onPressEnter={() => void loadRows(0)} placeholder="User ID" aria-label="User ID" />
          {tab !== 'subscriptions' && <Input allowClear value={orderCode} onChange={(event) => setOrderCode(event.target.value)} onPressEnter={() => void loadRows(0)} placeholder="Order code" aria-label="Order code" inputMode="numeric" />}
          {statusOptions.length > 0 && <Select allowClear value={status || undefined} onChange={(value) => setStatus(value || '')} placeholder="Mọi trạng thái" options={statusOptions.map((value) => ({ value, label: value }))} />}
          {tab === 'credit-ledger' && <Select allowClear value={ledgerType || undefined} onChange={(value) => setLedgerType(value || '')} placeholder="Mọi loại credit" options={['PURCHASE', 'USAGE', 'REFUND', 'BONUS', 'EXPIRATION'].map((value) => ({ value, label: value }))} />}
          <Button type="primary" icon={<FileSearchOutlined />} onClick={() => void loadRows(0)} loading={loading}>Tra cứu</Button>
        </div>
        {tab === 'credit-ledger' && !userId.trim() && <Text type="secondary" className="support-filter-hint">Lịch sử credit yêu cầu user ID.</Text>}
      </Card>

      <section className="support-results-grid">
        <Card className="support-results-card" variant="borderless">
          <div className="support-section-heading"><div><Text className="support-eyebrow">SERVER RESULTS</Text><Title level={4}>Kết quả tra cứu</Title></div>
            <Tag color="geekblue">{result?.totalElements ?? 0} bản ghi</Tag></div>
          {error && <Alert type="error" showIcon title={error} action={<Button size="small" onClick={() => void loadRows(page)}>Thử lại</Button>} className="support-alert" />}
          <Table<SupportRow> rowKey="id" size="middle" columns={columns} dataSource={result?.content ?? []} loading={loading}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={loading ? 'Đang tải dữ liệu…' : 'Nhập điều kiện và bắt đầu tra cứu'} /> }}
            pagination={{ current: page + 1, pageSize: PAGE_SIZE, total: result?.totalElements ?? 0, showSizeChanger: false,
              showTotal: (total, range) => `${range[0]}–${range[1]} / ${total}`,
              onChange: (next) => { void loadRows(next - 1); }, }}
            scroll={{ x: 850 }} />
          <Text type="secondary" className="support-table-footnote">Bộ lọc và tổng số được tính tại service sở hữu dữ liệu.</Text>
        </Card>

        <Card className="support-case-card" variant="borderless">
          <div className="support-section-heading"><div><Text className="support-eyebrow">INVESTIGATION</Text><Title level={4}>Case hỗ trợ</Title></div><AlertOutlined className="support-heading-icon" /></div>
          {!selectedOrderCode ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chọn một order hoặc payment để xem case" /> : caseLoading ? <div className="support-case-loading"><Spin /><Text type="secondary">Đang tải case…</Text></div> : !supportCase ? <div className="support-case-empty">
            <Text type="secondary">Order #{selectedOrderCode} chưa có case hỗ trợ.</Text>
            <Button type="primary" icon={<UserSwitchOutlined />} onClick={confirmClaim} loading={caseBusy}>Nhận xử lý case</Button>
          </div> : <>
            <div className="support-case-summary"><div><Text type="secondary">ORDER</Text><Title level={3}>#{supportCase.orderCode}</Title></div><Tag color={statusColor(supportCase.outcome)}>{supportCase.outcome}</Tag></div>
            <div className="support-owner"><UserSwitchOutlined /><div><Text type="secondary">Người phụ trách</Text><Text strong>{supportCase.assignedTo === actor ? 'Bạn' : supportCase.assignedTo}</Text></div>{!ownedByMe && <Tag>Đang được nhận</Tag>}</div>
            {ownedByMe && <div className="support-case-actions">
              <Input.TextArea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} showCount rows={3} placeholder="Ghi chú điều tra ngắn gọn, không chép token hoặc payload nhạy cảm" />
              <Button disabled={!note.trim()} loading={caseBusy} onClick={() => {
                if (!selectedOrderCode || !note.trim()) return;
                void mutateCase(() => adminPaymentSupportService.addNote(selectedOrderCode, note.trim()), 'Đã lưu ghi chú.').then(() => setNote(''));
              }}>Thêm ghi chú</Button>
              <Select placeholder="Ghi nhận kết quả hỗ trợ" options={outcomeOptions} value={supportCase.outcome === 'OPEN' ? undefined : supportCase.outcome}
                onChange={(value) => selectedOrderCode && void mutateCase(() => adminPaymentSupportService.setOutcome(selectedOrderCode, value), 'Đã cập nhật kết quả hỗ trợ.')} />
              <Text type="secondary">Kết quả này không đổi trạng thái thanh toán hoặc credit.</Text>
            </div>}
            <div className="support-events-heading"><Text strong>Lịch sử xử lý</Text><Tag>{supportCase.events.length}</Tag></div>
            <div className="support-events-list">{supportCase.events.slice().reverse().map((event) => <article className="support-event" key={event.requestId}>
              <span className="support-event__dot">{event.action === 'OUTCOME' ? <CheckCircleOutlined /> : <ClockCircleOutlined />}</span>
              <div><div className="support-event__meta"><Text strong>{event.actor === actor ? 'Bạn' : event.actor}</Text><Text type="secondary">{date(event.occurredAt)}</Text></div>
                <Text>{event.action === 'CLAIM' ? 'Nhận case' : event.action === 'NOTE' ? 'Ghi chú điều tra' : 'Kết quả hỗ trợ'}</Text>
                {event.note && <Paragraph className="support-event__note">{event.note}</Paragraph>}
                {event.outcome && event.action === 'OUTCOME' && <Tag color={statusColor(event.outcome)}>{event.outcome}</Tag>}
              </div></article>)}</div>
          </>}
        </Card>
      </section>
    </main>
  );
}
