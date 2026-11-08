'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Alert, Button, Card, Col, Input, Progress, Row, Segmented, Select, Space, Statistic, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CloudServerOutlined, DatabaseOutlined, FileSearchOutlined, GlobalOutlined, ReloadOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { adminRoadmapStorageService } from '@/app/services/adminRoadmapStorageService';
import type { AdminFileHealth, AdminRoadmapMetadata, AdminStorageUsageRow } from '@/app/services/adminRoadmapStorageService';

const { Text, Title, Paragraph } = Typography;
type ViewTab = 'roadmaps' | 'storage';
const PAGE_SIZE = 20;
const bytes = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
function formatBytes(value: number) {
  if (value >= 1_073_741_824) return `${bytes.format(value / 1_073_741_824)} GB`;
  if (value >= 1_048_576) return `${bytes.format(value / 1_048_576)} MB`;
  if (value >= 1024) return `${bytes.format(value / 1024)} KB`;
  return `${bytes.format(value)} B`;
}
function formatDate(value?: string | null) { return value ? dateTime.format(new Date(value)) : '—'; }

export default function AdminRoadmapStoragePage() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<ViewTab>(searchParams.get('tab') === 'storage' ? 'storage' : 'roadmaps');
  const [ownerId, setOwnerId] = useState('');
  const [search, setSearch] = useState('');
  const [storageRoadmapId, setStorageRoadmapId] = useState('');
  const [visibility, setVisibility] = useState(searchParams.get('visibility') || '');
  const [state, setState] = useState('');
  const [updatedFrom, setUpdatedFrom] = useState('');
  const [updatedTo, setUpdatedTo] = useState('');
  const [roadmapRows, setRoadmapRows] = useState<AdminRoadmapMetadata[]>([]);
  const [roadmapTotal, setRoadmapTotal] = useState(0);
  const [usageRows, setUsageRows] = useState<AdminStorageUsageRow[]>([]);
  const [usageSummary, setUsageSummary] = useState({ used: 0, quota: 0, fileCount: 0, unknown: 0, total: 0 });
  const [fileRows, setFileRows] = useState<AdminFileHealth[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMoreFiles, setHasMoreFiles] = useState(false);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');

  async function loadRoadmaps(nextPage = 0) {
    setLoading(true); setError('');
    try {
      const result = await adminRoadmapStorageService.roadmaps({ ownerId: ownerId.trim() || undefined,
        search: search.trim() || undefined, visibility: visibility || undefined, state: state || undefined,
        updatedFrom: updatedFrom ? new Date(updatedFrom).toISOString() : undefined,
        updatedTo: updatedTo ? new Date(updatedTo).toISOString() : undefined, page: nextPage, size: PAGE_SIZE });
      setRoadmapRows(result.content); setRoadmapTotal(result.totalElements); setPage(nextPage);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể tải roadmap.'); setRoadmapRows([]); }
    finally { setLoading(false); }
  }

  async function loadUsage(nextPage = 0) {
    setLoading(true); setError('');
    try {
      const result = await adminRoadmapStorageService.usage({ ownerId: ownerId.trim() || undefined,
        roadmapId: storageRoadmapId.trim() || undefined,
        page: nextPage, size: PAGE_SIZE });
      setUsageRows(result.content); setUsageSummary({ used: result.totalUsedBytes, quota: result.totalQuotaBytes,
        fileCount: result.totalFileCount, unknown: result.quotaUnknownRows, total: result.totalElements }); setPage(nextPage);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể tải hạn mức.'); setUsageRows([]); }
    finally { setLoading(false); }
  }

  async function scanFiles(nextCursor?: string | null, append = false) {
    setScanning(true); setError('');
    try {
      const result = await adminRoadmapStorageService.scanFiles({ cursor: nextCursor,
        ownerId: ownerId.trim() || undefined,
        roadmapId: storageRoadmapId.trim() || undefined, limit: 50 });
      setFileRows((current) => append ? [...current, ...result.content] : result.content);
      setCursor(result.nextCursor); setHasMoreFiles(result.hasMore);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể quét tình trạng file.'); }
    finally { setScanning(false); }
  }

  useEffect(() => {
    let cancelled = false;
    const loadInitial = async () => {
      setLoading(true);
      try {
        if (tab === 'roadmaps') {
          const result = await adminRoadmapStorageService.roadmaps({ page: 0, size: PAGE_SIZE,
            visibility: searchParams.get('visibility') || undefined });
          if (!cancelled) { setRoadmapRows(result.content); setRoadmapTotal(result.totalElements); setPage(0); }
        } else {
          const result = await adminRoadmapStorageService.usage({ page: 0, size: PAGE_SIZE });
          if (!cancelled) { setUsageRows(result.content); setUsageSummary({ used: result.totalUsedBytes,
            quota: result.totalQuotaBytes, fileCount: result.totalFileCount,
            unknown: result.quotaUnknownRows, total: result.totalElements }); setPage(0); }
        }
        if (!cancelled) setError('');
      } catch (cause) { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Không thể tải dữ liệu vận hành.'); }
      finally { if (!cancelled) setLoading(false); }
    };
    void Promise.resolve().then(loadInitial);
    return () => { cancelled = true; };
  }, [tab, searchParams]);

  const roadmapColumns = useMemo<ColumnsType<AdminRoadmapMetadata>>(() => [
    { title: 'Roadmap', dataIndex: 'name', render: (name: string, row) => <Space orientation="vertical" size={1}><Text strong>{name || 'Chưa đặt tên'}</Text><Text type="secondary" className="ops-id">{row.roadmapId}</Text></Space>, width: 230 },
    { title: 'Chủ sở hữu', dataIndex: 'ownerId', ellipsis: true },
    { title: 'Phạm vi', dataIndex: 'visibility', render: (value: string) => <Tag color={value === 'PUBLIC' ? 'green' : 'blue'}>{value}</Tag>, width: 105 },
    { title: 'Phiên bản', key: 'versions', render: (_, row) => <Space wrap>{row.hasDraft && <Tag color="gold">Draft</Tag>}{row.hasPublished && <Tag color="green">Published</Tag>}{!row.hasDraft && !row.hasPublished && <Tag>Chưa xuất bản</Tag>}</Space>, width: 150 },
    { title: 'Tài nguyên Draft', dataIndex: 'draftResourceCount', align: 'right', width: 125 },
    { title: 'Tài nguyên Published', dataIndex: 'publishedResourceCount', align: 'right', width: 145 },
    { title: 'Cập nhật', dataIndex: 'updatedAt', render: formatDate, width: 155 },
  ], []);

  const usageColumns = useMemo<ColumnsType<AdminStorageUsageRow>>(() => [
    { title: 'Roadmap', dataIndex: 'roadmapId', render: (value: string, row) => <Space orientation="vertical" size={1}><Text strong>{value}</Text><Text type="secondary" className="ops-id">{row.ownerId}</Text></Space>, width: 210 },
    { title: 'Đã dùng', dataIndex: 'usedBytes', render: (value: number, row) => <Space orientation="vertical" size={3} className="ops-usage-value"><Text strong>{formatBytes(value)}</Text><Progress percent={row.quotaKnown && row.quotaBytes ? Math.min(100, Math.round(value / row.quotaBytes * 100)) : 0} showInfo={false} size="small" strokeColor={value >= (row.quotaBytes ?? Infinity) ? '#ef4444' : '#0ea5e9'} /></Space>, width: 150 },
    { title: 'Hạn mức', dataIndex: 'quotaBytes', render: (value: number | null, row) => row.quotaKnown ? formatBytes(value ?? 0) : <Tag color="gold">Chưa xác định</Tag>, width: 125 },
    { title: 'File', dataIndex: 'fileCount', align: 'right', width: 85 },
    { title: 'Cập nhật', dataIndex: 'updatedAt', render: formatDate, width: 155 },
  ], []);

  const fileColumns = useMemo<ColumnsType<AdminFileHealth>>(() => [
    { title: 'File ID', dataIndex: 'fileId', ellipsis: true, render: (value: string) => <Text code>{value}</Text> },
    { title: 'Owner', dataIndex: 'ownerId', ellipsis: true },
    { title: 'Roadmap', dataIndex: 'roadmapId', render: (value: string | null) => value || '—', ellipsis: true },
    { title: 'Dung lượng', dataIndex: 'sizeBytes', align: 'right', render: formatBytes, width: 115 },
    { title: 'Object', dataIndex: 'objectStatus', render: (value: string) => <Tag color={value === 'PRESENT' ? 'green' : value === 'MISSING' ? 'red' : 'gold'}>{value}</Tag>, width: 110 },
    { title: 'Tham chiếu', dataIndex: 'referenceStatus', render: (value: string) => <Tag color={value === 'REFERENCED' ? 'blue' : value === 'ORPHAN_CANDIDATE' ? 'volcano' : 'gold'}>{value}</Tag>, width: 150 },
    { title: 'Tạo lúc', dataIndex: 'createdAt', render: formatDate, width: 150 },
  ], []);

  return (
    <main className="admin-ops-page">
      <section className="ops-hero">
        <div className="ops-hero__copy">
          <Space><Tag color="blue">PLATFORM OPERATIONS</Tag><Text type="secondary">Metadata · Quota · Health</Text></Space>
          <Title level={2}>Roadmap & lưu trữ</Title>
          <Paragraph>Tra cứu phạm vi và phiên bản roadmap cùng tình trạng dung lượng. Nội dung riêng tư, file và node không được mở từ màn hình này.</Paragraph>
          <Space wrap className="ops-hero__signals"><span><SafetyCertificateOutlined /> Metadata được giới hạn</span><span><DatabaseOutlined /> Nguồn dữ liệu theo service</span><span><GlobalOutlined /> Quét chỉ đọc</span></Space>
        </div><div className="ops-hero__stamp"><CloudServerOutlined /></div>
      </section>

      <Card className="ops-workspace" variant="borderless">
        <div className="ops-heading"><div><Text className="ops-eyebrow">ADMIN OVERSIGHT</Text><Title level={4}>Không gian vận hành</Title></div>
          <Button icon={<ReloadOutlined />} loading={loading} onClick={() => tab === 'roadmaps' ? void loadRoadmaps(page) : void loadUsage(page)}>Tải lại</Button></div>
        <Segmented block value={tab} onChange={(value) => { setTab(value as ViewTab); setPage(0); }} options={[
          { value: 'roadmaps', label: <span><GlobalOutlined /> Roadmap metadata</span> },
          { value: 'storage', label: <span><DatabaseOutlined /> Storage & quota</span> },
        ]} />
        <div className="ops-filter-row">
          <Input allowClear value={ownerId} onChange={(event) => setOwnerId(event.target.value)} onPressEnter={() => tab === 'roadmaps' ? void loadRoadmaps(0) : void loadUsage(0)} placeholder="Owner ID" aria-label="Owner ID" />
          {tab === 'storage' && <Input allowClear value={storageRoadmapId} onChange={(event) => setStorageRoadmapId(event.target.value)} onPressEnter={() => void loadUsage(0)} placeholder="Roadmap ID" aria-label="Roadmap ID" />}
          {tab === 'roadmaps' ? <>
            <Input allowClear value={search} onChange={(event) => setSearch(event.target.value)} onPressEnter={() => void loadRoadmaps(0)} placeholder="Tên roadmap hoặc owner" aria-label="Tìm roadmap" />
            <Select allowClear value={visibility || undefined} onChange={(value) => setVisibility(value || '')} placeholder="Mọi phạm vi" options={[{ value: 'PUBLIC', label: 'Công khai' }, { value: 'PRIVATE', label: 'Riêng tư / nhóm' }, { value: 'GROUP', label: 'Nhóm' }, { value: 'ALL', label: 'Mọi người dùng' }]} />
            <Select allowClear value={state || undefined} onChange={(value) => setState(value || '')} placeholder="Draft hoặc Published" options={[{ value: 'DRAFT', label: 'Có Draft' }, { value: 'PUBLISHED', label: 'Có Published' }]} />
            <Input type="datetime-local" value={updatedFrom} onChange={(event) => setUpdatedFrom(event.target.value)} aria-label="Cập nhật từ" />
            <Input type="datetime-local" value={updatedTo} onChange={(event) => setUpdatedTo(event.target.value)} aria-label="Cập nhật đến" />
          </> : null}
          <Button type="primary" icon={<FileSearchOutlined />} loading={loading} onClick={() => tab === 'roadmaps' ? void loadRoadmaps(0) : void loadUsage(0)}>Tra cứu</Button>
        </div>

        {error && <Alert type="error" showIcon title={error} action={<Button size="small" onClick={() => tab === 'roadmaps' ? void loadRoadmaps(page) : void loadUsage(page)}>Thử lại</Button>} className="ops-alert" />}

        {tab === 'roadmaps' ? <>
          <div className="ops-result-heading"><div><Text className="ops-eyebrow">ROADMAP INDEX</Text><Title level={5}>Thông tin tổng quan</Title></div><Tag color="geekblue">{roadmapTotal} roadmap</Tag></div>
          <Table<AdminRoadmapMetadata> rowKey="roadmapId" size="middle" columns={roadmapColumns} dataSource={roadmapRows} loading={loading} scroll={{ x: 980 }}
            locale={{ emptyText: 'Chưa có kết quả. Tải lại để đọc danh sách metadata.' }}
            pagination={{ current: page + 1, pageSize: PAGE_SIZE, total: roadmapTotal, showSizeChanger: false,
              showTotal: (total, range) => `${range[0]}–${range[1]} / ${total}`, onChange: (next) => void loadRoadmaps(next - 1) }} />
          <Text type="secondary" className="ops-footnote">Danh sách chỉ có owner, phạm vi, trạng thái phiên bản, mốc cập nhật và số lượng tài nguyên. Không có thao tác mở node, file hoặc nội dung private.</Text>
        </> : <>
          <Row gutter={[12, 12]} className="ops-stats-row">
            <Col xs={24} sm={12} xl={6}><Card className="ops-stat-card"><Statistic title="Dung lượng ghi nhận" value={formatBytes(usageSummary.used)} prefix={<DatabaseOutlined />} /></Card></Col>
            <Col xs={24} sm={12} xl={6}><Card className="ops-stat-card"><Statistic title="Tổng hạn mức đã biết" value={formatBytes(usageSummary.quota)} /></Card></Col>
            <Col xs={24} sm={12} xl={6}><Card className="ops-stat-card"><Statistic title="Roadmap có quota" value={usageSummary.total} /></Card></Col>
            <Col xs={24} sm={12} xl={6}><Card className="ops-stat-card"><Statistic title="Quota chưa xác định" value={usageSummary.unknown} /></Card></Col>
          </Row>
          <div className="ops-result-heading"><div><Text className="ops-eyebrow">QUOTA LEDGER</Text><Title level={5}>Dung lượng theo roadmap</Title></div><Tag>{bytes.format(usageSummary.fileCount)} file theo counter</Tag></div>
          <Table<AdminStorageUsageRow> rowKey="roadmapId" size="middle" columns={usageColumns} dataSource={usageRows} loading={loading} scroll={{ x: 760 }}
            locale={{ emptyText: 'Chưa có dữ liệu hạn mức.' }}
            pagination={{ current: page + 1, pageSize: PAGE_SIZE, total: usageSummary.total, showSizeChanger: false,
              showTotal: (total, range) => `${range[0]}–${range[1]} / ${total}`, onChange: (next) => void loadUsage(next - 1) }} />
          <div className="ops-scan-heading"><div><Text className="ops-eyebrow">REFERENCE HEALTH</Text><Title level={5}>Quét tình trạng file</Title><Text type="secondary">Các trạng thái là gợi ý điều tra; hệ thống không xóa object hoặc metadata.</Text></div>
            <Button icon={<FileSearchOutlined />} loading={scanning} onClick={() => void scanFiles(null, false)}>Quét lô đầu</Button></div>
          <Table<AdminFileHealth> rowKey="fileId" size="small" columns={fileColumns} dataSource={fileRows} loading={scanning} scroll={{ x: 850 }} pagination={false}
            locale={{ emptyText: 'Chưa quét file.' }} />
          {hasMoreFiles && <div className="ops-scan-more"><Text type="secondary">Đã kiểm tra {fileRows.length} mục · dùng cursor để tiếp tục</Text>
            <Button loading={scanning} onClick={() => void scanFiles(cursor, true)}>Quét lô tiếp theo</Button></div>}
          {fileRows.length > 0 && !hasMoreFiles && <Text type="secondary" className="ops-footnote">Đã đến cuối phạm vi quét hiện tại.</Text>}
          {usageSummary.unknown > 0 && <Alert type="warning" showIcon title="Một số roadmap chưa có quota đã lưu" description="Các hàng này được giữ trạng thái chưa xác định; tổng hạn mức không suy diễn thành 0 cho từng roadmap." className="ops-alert" />}
        </>}
      </Card>
    </main>
  );
}
