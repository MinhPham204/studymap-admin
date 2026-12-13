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
const bytes = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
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
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load roadmaps.'); setRoadmapRows([]); }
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
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load quotas.'); setUsageRows([]); }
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
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not scan file health.'); }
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
      } catch (cause) { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not load operations data.'); }
      finally { if (!cancelled) setLoading(false); }
    };
    void Promise.resolve().then(loadInitial);
    return () => { cancelled = true; };
  }, [tab, searchParams]);

  const roadmapColumns = useMemo<ColumnsType<AdminRoadmapMetadata>>(() => [
    { title: 'Roadmap', dataIndex: 'name', render: (name: string, row) => <Space orientation="vertical" size={1}><Text strong>{name || 'Untitled'}</Text><Text type="secondary" className="ops-id">{row.roadmapId}</Text></Space>, width: 230 },
    { title: 'Owner', dataIndex: 'ownerId', ellipsis: true },
    { title: 'Visibility', dataIndex: 'visibility', render: (value: string) => <Tag color={value === 'PUBLIC' ? 'green' : 'blue'}>{value}</Tag>, width: 105 },
    { title: 'Version', key: 'versions', render: (_, row) => <Space wrap>{row.hasDraft && <Tag color="gold">Draft</Tag>}{row.publicationState === 'PUBLISHED' && <Tag color="green">Published</Tag>}{row.publicationState === 'UNPUBLISHED' && <Tag>Unpublished</Tag>}{row.publicationState === 'LEGACY_UNDETERMINED' && <Tag color="orange">Legacy status unknown</Tag>}</Space>, width: 185 },
    { title: 'Draft Resources', dataIndex: 'draftResourceCount', align: 'right', width: 125 },
    { title: 'Published Resources', dataIndex: 'publishedResourceCount', align: 'right', width: 145 },
    { title: 'Updated', dataIndex: 'updatedAt', render: formatDate, width: 155 },
  ], []);

  const usageColumns = useMemo<ColumnsType<AdminStorageUsageRow>>(() => [
    { title: 'Roadmap', dataIndex: 'roadmapId', render: (value: string, row) => <Space orientation="vertical" size={1}><Text strong>{value}</Text><Text type="secondary" className="ops-id">{row.ownerId}</Text></Space>, width: 210 },
    { title: 'Used', dataIndex: 'usedBytes', render: (value: number, row) => <Space orientation="vertical" size={3} className="ops-usage-value"><Text strong>{formatBytes(value)}</Text><Progress percent={row.quotaKnown && row.quotaBytes ? Math.min(100, Math.round(value / row.quotaBytes * 100)) : 0} showInfo={false} size="small" strokeColor={value >= (row.quotaBytes ?? Infinity) ? '#ef4444' : '#0ea5e9'} /></Space>, width: 150 },
    { title: 'Quota', dataIndex: 'quotaBytes', render: (value: number | null, row) => row.quotaKnown ? formatBytes(value ?? 0) : <Tag color="gold">Unknown</Tag>, width: 125 },
    { title: 'File', dataIndex: 'fileCount', align: 'right', width: 85 },
    { title: 'Updated', dataIndex: 'updatedAt', render: formatDate, width: 155 },
  ], []);

  const fileColumns = useMemo<ColumnsType<AdminFileHealth>>(() => [
    { title: 'File ID', dataIndex: 'fileId', ellipsis: true, render: (value: string) => <Text code>{value}</Text> },
    { title: 'Owner', dataIndex: 'ownerId', ellipsis: true },
    { title: 'Roadmap', dataIndex: 'roadmapId', render: (value: string | null) => value || '—', ellipsis: true },
    { title: 'Size', dataIndex: 'sizeBytes', align: 'right', render: formatBytes, width: 115 },
    { title: 'Object', dataIndex: 'objectStatus', render: (value: string) => <Tag color={value === 'PRESENT' ? 'green' : value === 'MISSING' ? 'red' : 'gold'}>{value}</Tag>, width: 110 },
    { title: 'Reference Status', dataIndex: 'referenceStatus', render: (value: string) => <Tag color={value === 'REFERENCED' ? 'blue' : value === 'ORPHAN_CANDIDATE' ? 'volcano' : 'gold'}>{value}</Tag>, width: 150 },
    { title: 'Created At', dataIndex: 'createdAt', render: formatDate, width: 150 },
  ], []);

  return (
    <main className="admin-ops-page">
      <section className="ops-hero">
        <div className="ops-hero__copy">
          <Space><Tag color="blue">PLATFORM OPERATIONS</Tag><Text type="secondary">Metadata · Quota · Health</Text></Space>
          <Title level={2}>Roadmaps & Storage</Title>
          <Paragraph>Review roadmap visibility, versions, and storage usage. This page provides metadata and usage figures only.</Paragraph>
          <Space wrap className="ops-hero__signals"><span><SafetyCertificateOutlined /> Limited metadata</span><span><DatabaseOutlined /> Service-owned data sources</span><span><GlobalOutlined /> Read-only scan</span></Space>
        </div><div className="ops-hero__stamp"><CloudServerOutlined /></div>
      </section>

      <Card className="ops-workspace" variant="borderless">
        <div className="ops-heading"><div><Text className="ops-eyebrow">ADMIN OVERSIGHT</Text><Title level={4}>Operations Workspace</Title></div>
          <Button icon={<ReloadOutlined />} loading={loading} onClick={() => tab === 'roadmaps' ? void loadRoadmaps(page) : void loadUsage(page)}>Reload</Button></div>
        <Segmented block value={tab} onChange={(value) => { setTab(value as ViewTab); setPage(0); }} options={[
          { value: 'roadmaps', label: <span><GlobalOutlined /> Roadmap metadata</span> },
          { value: 'storage', label: <span><DatabaseOutlined /> Storage & quota</span> },
        ]} />
        <div className="ops-filter-row">
          <Input allowClear value={ownerId} onChange={(event) => setOwnerId(event.target.value)} onPressEnter={() => tab === 'roadmaps' ? void loadRoadmaps(0) : void loadUsage(0)} placeholder="Owner ID" aria-label="Owner ID" />
          {tab === 'storage' && <Input allowClear value={storageRoadmapId} onChange={(event) => setStorageRoadmapId(event.target.value)} onPressEnter={() => void loadUsage(0)} placeholder="Roadmap ID" aria-label="Roadmap ID" />}
          {tab === 'roadmaps' ? <>
            <Input allowClear value={search} onChange={(event) => setSearch(event.target.value)} onPressEnter={() => void loadRoadmaps(0)} placeholder="Roadmap name or owner" aria-label="Search roadmaps" />
            <Select allowClear value={visibility || undefined} onChange={(value) => setVisibility(value || '')} placeholder="All visibility levels" options={[{ value: 'PUBLIC', label: 'Public' }, { value: 'PRIVATE', label: 'Private / Group' }, { value: 'GROUP', label: 'Group' }, { value: 'ALL', label: 'All users' }]} />
            <Select allowClear value={state || undefined} onChange={(value) => setState(value || '')} placeholder="Publication status" options={[{ value: 'DRAFT', label: 'Has Draft' }, { value: 'PUBLISHED', label: 'Published' }, { value: 'UNPUBLISHED', label: 'Unpublished' }, { value: 'UNDETERMINED', label: 'Legacy status unknown' }]} />
            <Input type="datetime-local" value={updatedFrom} onChange={(event) => setUpdatedFrom(event.target.value)} aria-label="Updated from" />
            <Input type="datetime-local" value={updatedTo} onChange={(event) => setUpdatedTo(event.target.value)} aria-label="Updated through" />
          </> : null}
          <Button type="primary" icon={<FileSearchOutlined />} loading={loading} onClick={() => tab === 'roadmaps' ? void loadRoadmaps(0) : void loadUsage(0)}>Search</Button>
        </div>

        {error && <Alert type="error" showIcon title={error} action={<Button size="small" onClick={() => tab === 'roadmaps' ? void loadRoadmaps(page) : void loadUsage(page)}>Retry</Button>} className="ops-alert" />}

        {tab === 'roadmaps' ? <>
          <div className="ops-result-heading"><div><Text className="ops-eyebrow">ROADMAP INDEX</Text><Title level={5}>Roadmap Overview</Title></div><Tag color="geekblue">Roadmaps: {roadmapTotal}</Tag></div>
          <Table<AdminRoadmapMetadata> rowKey="roadmapId" size="middle" columns={roadmapColumns} dataSource={roadmapRows} loading={loading} scroll={{ x: 980 }}
            locale={{ emptyText: 'No results. Reload to fetch roadmap metadata.' }}
            pagination={{ current: page + 1, pageSize: PAGE_SIZE, total: roadmapTotal, showSizeChanger: false,
              showTotal: (total, range) => `${range[0]}–${range[1]} / ${total}`, onChange: (next) => void loadRoadmaps(next - 1) }} />
          <Text type="secondary" className="ops-footnote">The list shows the owner, visibility, version status, last update, and resource counts.</Text>
        </> : <>
          <Row gutter={[12, 12]} className="ops-stats-row">
            <Col xs={24} sm={12} xl={6}><Card className="ops-stat-card"><Statistic title="Recorded Storage Usage" value={formatBytes(usageSummary.used)} prefix={<DatabaseOutlined />} /></Card></Col>
            <Col xs={24} sm={12} xl={6}><Card className="ops-stat-card"><Statistic title="Total Known Quota" value={formatBytes(usageSummary.quota)} /></Card></Col>
            <Col xs={24} sm={12} xl={6}><Card className="ops-stat-card"><Statistic title="Roadmaps with Quotas" value={usageSummary.total} /></Card></Col>
            <Col xs={24} sm={12} xl={6}><Card className="ops-stat-card"><Statistic title="Unknown Quotas" value={usageSummary.unknown} /></Card></Col>
          </Row>
          <div className="ops-result-heading"><div><Text className="ops-eyebrow">QUOTA LEDGER</Text><Title level={5}>Storage by Roadmap</Title></div><Tag>Tracked files: {bytes.format(usageSummary.fileCount)}</Tag></div>
          <Table<AdminStorageUsageRow> rowKey="roadmapId" size="middle" columns={usageColumns} dataSource={usageRows} loading={loading} scroll={{ x: 760 }}
            locale={{ emptyText: 'No quota data.' }}
            pagination={{ current: page + 1, pageSize: PAGE_SIZE, total: usageSummary.total, showSizeChanger: false,
              showTotal: (total, range) => `${range[0]}–${range[1]} / ${total}`, onChange: (next) => void loadUsage(next - 1) }} />
          <div className="ops-scan-heading"><div><Text className="ops-eyebrow">REFERENCE HEALTH</Text><Title level={5}>File Health Scan</Title><Text type="secondary">Scan results flag files for investigation. The scan leaves objects and metadata intact.</Text></div>
            <Button icon={<FileSearchOutlined />} loading={scanning} onClick={() => void scanFiles(null, false)}>Scan First Batch</Button></div>
          <Table<AdminFileHealth> rowKey="fileId" size="small" columns={fileColumns} dataSource={fileRows} loading={scanning} scroll={{ x: 850 }} pagination={false}
            locale={{ emptyText: 'No files scanned yet.' }} />
          {hasMoreFiles && <div className="ops-scan-more"><Text type="secondary">Scanned {fileRows.length} items · use the cursor to continue</Text>
            <Button loading={scanning} onClick={() => void scanFiles(cursor, true)}>Scan Next Batch</Button></div>}
          {fileRows.length > 0 && !hasMoreFiles && <Text type="secondary" className="ops-footnote">End of the current scan.</Text>}
          {usageSummary.unknown > 0 && <Alert type="warning" showIcon title="Some roadmaps have no recorded quota" description="Those quotas remain unknown and are excluded from the known quota total." className="ops-alert" />}
        </>}
      </Card>
    </main>
  );
}
