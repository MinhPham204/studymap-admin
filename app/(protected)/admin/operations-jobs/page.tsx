"use client";

import { adminOperationsJobsService, type AdminJobPage, type AdminJobRow } from '@/app/services/adminOperationsJobsService';
import { Alert, Button, Card, Segmented, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ReloadOutlined, WarningOutlined } from '@ant-design/icons';
import { useCallback, useEffect, useState } from 'react';
import PageContent from '../../../components/PageContent';

type Source = 'profile' | 'roadmap';
const PAGE_SIZE = 20;
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
function date(value?: string | null) { return value ? dateTime.format(new Date(value)) : '—'; }

export default function AdminOperationsJobsPage() {
  const [source, setSource] = useState<Source>('roadmap');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<AdminJobPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async (nextPage = 0, nextSource = source) => {
    setLoading(true); setError('');
    try {
      const data = nextSource === 'profile' ? await adminOperationsJobsService.profile(nextPage, PAGE_SIZE)
        : await adminOperationsJobsService.roadmap(nextPage, PAGE_SIZE);
      setResult(data); setPage(nextPage);
    } catch (cause) { setResult(null); setError(cause instanceof Error ? cause.message : 'Không thể tải tác vụ lỗi.'); }
    finally { setLoading(false); }
  }, [source]);
  useEffect(() => { void Promise.resolve().then(() => load(0, source)); }, [source, load]);

  const columns: ColumnsType<AdminJobRow> = source === 'profile' ? [
    { title: 'Event ID', dataIndex: 'jobId', key: 'jobId', ellipsis: true },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status', render: value => <Tag color="volcano">{value}</Tag>, width: 130 },
    { title: 'Lần thử', dataIndex: 'attempts', key: 'attempts', width: 100 },
    { title: 'Mã lỗi', dataIndex: 'errorCode', key: 'errorCode', render: value => value || '—', width: 180 },
    { title: 'Thử lại vào', dataIndex: 'nextAttemptAt', key: 'nextAttemptAt', render: date, width: 180 },
  ] : [
    { title: 'Job ID', dataIndex: 'jobId', key: 'jobId', ellipsis: true },
    { title: 'Roadmap ID', dataIndex: 'roadmapId', key: 'roadmapId', ellipsis: true },
    { title: 'Người yêu cầu', dataIndex: 'requestedBy', key: 'requestedBy', ellipsis: true },
    { title: 'Lỗi', dataIndex: 'failureCount', key: 'failureCount', width: 90 },
    { title: 'Tạo lúc', dataIndex: 'createdAt', key: 'createdAt', render: date, width: 180 },
    { title: 'Kết thúc', dataIndex: 'completedAt', key: 'completedAt', render: date, width: 180 },
  ];

  return <main className="admin-jobs-page"><PageContent title="Tác vụ nền" extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load(page)}>Làm mới</Button>}>
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Card variant="borderless" className="admin-jobs-hero"><Space align="start"><WarningOutlined/><div><Typography.Title level={4}>Tác vụ cần điều tra</Typography.Title><Typography.Text type="secondary">Chỉ hiển thị metadata lỗi đã lưu bền vững. Nội dung lỗi chi tiết và dữ liệu người dùng không được đưa vào dashboard.</Typography.Text></div></Space></Card>
      <Segmented value={source} onChange={value => { setSource(value as Source); setPage(0); }} options={[{ value: 'roadmap', label: 'Roadmap import' }, { value: 'profile', label: 'Email delivery' }]} />
      {error && <Alert type="error" showIcon title="Không tải được nguồn tác vụ" description={error} action={<Button size="small" onClick={() => void load(page)}>Thử lại</Button>} />}
      <Card variant="borderless" className="admin-jobs-table"><Space className="admin-jobs-table__heading"><Typography.Title level={5}>Lỗi đã ghi nhận</Typography.Title><Tag color="volcano">{result?.totalElements.toLocaleString('vi-VN') ?? '—'}</Tag></Space>
        <Table<AdminJobRow> rowKey="jobId" columns={columns} dataSource={result?.content ?? []} loading={loading} scroll={{ x: 840 }}
          locale={{ emptyText: error ? 'Nguồn chưa khả dụng.' : 'Không có tác vụ lỗi.' }}
          pagination={{ current: page + 1, pageSize: PAGE_SIZE, total: result?.totalElements ?? 0, showSizeChanger: false,
            showTotal: (total, range) => `${range[0]}–${range[1]} / ${total}`, onChange: next => void load(next - 1) }} />
        {result && <Typography.Text type="secondary">Nguồn được đọc lúc {date(result.asOf)}.</Typography.Text>}
      </Card>
      {source === 'profile' && <Alert type="info" showIcon title="Profile source" description="Mã lỗi gửi email là mã an toàn có giới hạn độ dài, không phải raw exception." />}
    </Space>
  </PageContent></main>;
}
