"use client";

import { adminAuditService, type AdminAuditEvent, type AdminAuditFilters, type AdminAuditPage } from '@/app/services/adminAuditService';
import { Alert, Button, Card, DatePicker, Input, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { AuditOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import PageContent from '../../../components/PageContent';

const PAGE_SIZE = 20;
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const sourceColor: Record<string, string> = { PROFILE: 'blue', PAYMENT: 'purple', ROADMAP: 'cyan' };
function pretty(value: string | null) {
  if (!value) return 'Không có dữ liệu';
  try { return JSON.stringify(JSON.parse(value), null, 2); } catch { return 'Dữ liệu không hợp lệ'; }
}

export default function AdminOperationsAuditPage() {
  const [filters, setFilters] = useState<AdminAuditFilters>({ page: 0, size: PAGE_SIZE });
  const [draft, setDraft] = useState({ actor: '', targetType: '', target: '', action: '', outcome: '', from: '', to: '' });
  const [result, setResult] = useState<AdminAuditPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async (next: AdminAuditFilters) => {
    setLoading(true); setError('');
    try { setResult(await adminAuditService.search(next)); setFilters(next); }
    catch (cause) { setResult(null); setError(cause instanceof Error ? cause.message : 'Không thể tải audit.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void Promise.resolve().then(() => load({ page: 0, size: PAGE_SIZE })); }, [load]);
  const apply = () => void load({ ...draft, page: 0, size: PAGE_SIZE });
  const columns: ColumnsType<AdminAuditEvent> = [
    { title: 'Thời điểm', dataIndex: 'occurredAt', key: 'occurredAt', render: value => dateTime.format(new Date(value)), width: 180 },
    { title: 'Nguồn', dataIndex: 'source', key: 'source', render: value => <Tag color={sourceColor[value] || 'default'}>{value}</Tag>, width: 110 },
    { title: 'Người thao tác', dataIndex: 'actorId', key: 'actorId', ellipsis: true },
    { title: 'Đối tượng', key: 'target', render: (_, row) => <span>{row.targetType} · {row.targetId}</span>, ellipsis: true },
    { title: 'Thao tác', dataIndex: 'action', key: 'action' },
    { title: 'Kết quả', dataIndex: 'outcome', key: 'outcome', render: value => <Tag color={value === 'SUCCESS' ? 'success' : value === 'FAILURE' ? 'error' : 'warning'}>{value}</Tag>, width: 110 },
  ];

  return <main className="admin-audit-page"><PageContent title="Nhật ký thao tác Admin" extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load({ ...filters, page: 0 })}>Làm mới</Button>}>
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Card className="admin-audit-hero" variant="borderless"><Space align="start"><AuditOutlined/><div><Typography.Title level={4}>Lịch sử có thể đối chiếu</Typography.Title><Typography.Text type="secondary">Audit được ghi từ service sở hữu thay đổi. Giá trị trước/sau chỉ hiển thị trường đã cho phép; token, secret và raw payment payload không được lưu.</Typography.Text></div></Space></Card>
      <Card className="admin-audit-filter" variant="borderless">
        <div className="admin-audit-filters">
          <Input aria-label="Lọc người thao tác" placeholder="Actor ID" allowClear value={draft.actor} onChange={e => setDraft({ ...draft, actor: e.target.value })}/>
          <Input aria-label="Lọc loại đối tượng" placeholder="Target type" allowClear value={draft.targetType} onChange={e => setDraft({ ...draft, targetType: e.target.value })}/>
          <Input aria-label="Lọc đối tượng" placeholder="Target ID" allowClear value={draft.target} onChange={e => setDraft({ ...draft, target: e.target.value })}/>
          <Input aria-label="Lọc thao tác" placeholder="Action" allowClear value={draft.action} onChange={e => setDraft({ ...draft, action: e.target.value })}/>
          <Select aria-label="Lọc kết quả" allowClear placeholder="Mọi kết quả" value={draft.outcome || undefined} onChange={outcome => setDraft({ ...draft, outcome: outcome || '' })} options={['SUCCESS','FAILURE','REJECTED'].map(value => ({ value, label: value }))}/>
          <DatePicker showTime aria-label="Từ thời điểm" placeholder="Từ" value={draft.from ? dayjs(draft.from) : null} onChange={value => setDraft({ ...draft, from: value?.toISOString() || '' })}/>
          <DatePicker showTime aria-label="Đến thời điểm" placeholder="Đến" value={draft.to ? dayjs(draft.to) : null} onChange={value => setDraft({ ...draft, to: value?.toISOString() || '' })}/>
          <Button type="primary" icon={<SearchOutlined/>} onClick={apply}>Lọc nhật ký</Button>
        </div>
      </Card>
      {error && <Alert type="error" showIcon title="Không tải được nhật ký" description={error} action={<Button size="small" onClick={() => void load({ ...filters, page: 0 })}>Thử lại</Button>}/>}
      <Card className="admin-audit-results" variant="borderless">
        <div className="admin-audit-results__heading"><div><Typography.Title level={5}>Sự kiện đã ghi nhận</Typography.Title><Typography.Text type="secondary">{result ? `${result.totalElements.toLocaleString('vi-VN')} kết quả` : 'Chưa có kết quả'}</Typography.Text></div>{result && <Tag color="blue">As of {dateTime.format(new Date(result.asOf))}</Tag>}</div>
        <Table<AdminAuditEvent> rowKey="eventId" columns={columns} dataSource={result?.content ?? []} loading={loading} scroll={{ x: 1050 }}
          expandable={{ expandedRowRender: row => <div className="admin-audit-detail">
            <div><Typography.Text strong>Trước</Typography.Text><pre>{pretty(row.beforeJson)}</pre></div>
            <div><Typography.Text strong>Sau</Typography.Text><pre>{pretty(row.afterJson)}</pre></div>
            <div><Typography.Text strong>Correlation ID</Typography.Text><Typography.Paragraph copyable={!!row.correlationId}>{row.correlationId || '—'}</Typography.Paragraph></div>
            <div><Typography.Text strong>Mã lỗi an toàn</Typography.Text><Typography.Paragraph>{row.errorCode || '—'}</Typography.Paragraph></div>
          </div>}}
          locale={{ emptyText: error ? 'Nguồn audit chưa khả dụng.' : 'Chưa có thao tác phù hợp bộ lọc.' }}
          pagination={{ current: filters.page + 1, pageSize: PAGE_SIZE, total: result?.totalElements ?? 0, showSizeChanger: false,
            showTotal: (total, range) => `${range[0]}–${range[1]} / ${total}`, onChange: page => void load({ ...filters, page: page - 1 }) }}/>
      </Card>
    </Space>
  </PageContent></main>;
}
