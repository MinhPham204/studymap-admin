"use client";

import { adminOperationsMetricsService, type PaymentMetrics, type ProfileMetrics, type RoadmapMetrics, type StorageMetrics } from '@/app/services/adminOperationsMetricsService';
import { AlertOutlined, CloudServerOutlined, CreditCardOutlined, ReloadOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Col, Row, Space, Tag, Typography } from 'antd';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import PageContent from '../../components/PageContent';

const { Text } = Typography;
type SourceState<T> = { data: T | null; error: string; loading: boolean };
const initial = <T,>(): SourceState<T> => ({ data: null, error: '', loading: true });
const number = new Intl.NumberFormat('en-GB');
const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const bytes = (value: number) => {
  if (value < 1024) return number.format(value) + ' B';
  const units = ['KB', 'MB', 'GB', 'TB']; let size = value / 1024; let index = 0;
  while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; }
  return new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 }).format(size) + ' ' + units[index];
};

function MetricCard<T extends { asOf: string; status: string }>({ title, source, icon, state, values, retry, go }:
  { title: string; source: string; icon: React.ReactNode; state: SourceState<T>;
    values: Array<{ label: string; value: number | string; href?: string }>;
    retry: () => void; go: (href: string) => void }) {
  return <Card className="admin-operations-card" variant="borderless">
    <div className="admin-operations-card__head"><Space size={10}><span className="admin-operations-card__icon">{icon}</span><div><Text strong>{title}</Text><br/><Text type="secondary">{source}</Text></div></Space>
      {state.data && <Tag color={state.data.status === 'AVAILABLE' ? 'success' : 'warning'}>{state.data.status}</Tag>}
    </div>
    {state.loading ? <div className="admin-operations-card__state">Loading metrics…</div>
      : state.error ? <Alert type="error" showIcon title="Data Source Is Not Responding" description={state.error} action={<Button size="small" icon={<ReloadOutlined />} onClick={retry}>Retry</Button>} />
        : state.data?.status === 'UNAVAILABLE' ? <Alert type="warning" showIcon title="Data Source Unavailable" description="No verified metrics are available." />
        : <div className="admin-operations-card__metrics">{values.map(item => <button key={item.label} className="admin-operations-metric" disabled={!item.href} onClick={() => item.href && go(item.href)}>
          <span>{item.label}</span><strong>{typeof item.value === 'number' ? number.format(item.value) : item.value}</strong>
        </button>)}</div>}
    {state.data && <Text className="admin-operations-card__updated" type="secondary">Updated at {dateTime.format(new Date(state.data.asOf))}</Text>}
  </Card>;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<SourceState<ProfileMetrics>>(initial);
  const [roadmap, setRoadmap] = useState<SourceState<RoadmapMetrics>>(initial);
  const [storage, setStorage] = useState<SourceState<StorageMetrics>>(initial);
  const [payment, setPayment] = useState<SourceState<PaymentMetrics>>(initial);
  const load = useCallback(async <T,>(loadSource: () => Promise<T>, setter: (state: SourceState<T>) => void) => {
    setter({ data: null, error: '', loading: true });
    try { setter({ data: await loadSource(), error: '', loading: false }); }
    catch (error) { setter({ data: null, error: error instanceof Error ? error.message : 'Could not load metrics.', loading: false }); }
  }, []);
  const refreshProfile = useCallback(() => void load(adminOperationsMetricsService.profile, setProfile), [load]);
  const refreshRoadmap = useCallback(() => void load(adminOperationsMetricsService.roadmap, setRoadmap), [load]);
  const refreshStorage = useCallback(() => void load(adminOperationsMetricsService.storage, setStorage), [load]);
  const refreshPayment = useCallback(() => void load(adminOperationsMetricsService.payment, setPayment), [load]);
  const refreshAll = useCallback(() => { refreshProfile(); refreshRoadmap(); refreshStorage(); refreshPayment(); }, [refreshProfile, refreshRoadmap, refreshStorage, refreshPayment]);
  useEffect(() => { refreshAll(); }, [refreshAll]);

  const jobsReady = profile.data?.status === 'AVAILABLE' && roadmap.data?.status === 'AVAILABLE';
  const jobs = (profile.data?.backgroundJobErrors ?? 0) + (roadmap.data?.failedBackgroundJobs ?? 0);
  return <PageContent title="Operations Overview" extra={<Button icon={<ReloadOutlined />} onClick={refreshAll}>Refresh All</Button>}>
    <Space orientation="vertical" size={18} style={{ width: '100%' }}>
      <div className="admin-operations-intro"><div><Text className="admin-operations-eyebrow">ADMIN OPERATIONS</Text><Typography.Title level={3}>Platform Status</Typography.Title><Text type="secondary">Each service loads its own metrics and reports errors independently.</Text></div><Tag color="blue">4 data sources</Tag></div>
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={12}><MetricCard title="Accounts & Invitations" source="Profile service" icon={<TeamOutlined/>} state={profile} retry={refreshProfile} go={router.push.bind(router)} values={profile.data ? [
          { label: 'Active', value: profile.data.activeUsers, href: '/admin/users?status=ACTIVE' },
          { label: 'Deactivated', value: profile.data.removedUsers, href: '/admin/users?status=REMOVED' },
          { label: 'Pending invitations', value: profile.data.pendingInvitations, href: '/admin/invitations?status=PENDING' },
          { label: 'Expired invitations', value: profile.data.expiredInvitations, href: '/admin/invitations?status=EXPIRED' },
        ] : []}/></Col>
        <Col xs={24} xl={12}><MetricCard title="Roadmap" source="Roadmap service" icon={<UserOutlined/>} state={roadmap} retry={refreshRoadmap} go={router.push.bind(router)} values={roadmap.data ? [
          { label: 'Public', value: roadmap.data.publicRoadmaps, href: '/admin/roadmap-storage?tab=roadmaps&visibility=PUBLIC' },
          { label: 'Private / Group', value: roadmap.data.privateRoadmaps, href: '/admin/roadmap-storage?tab=roadmaps&visibility=PRIVATE' },
          { label: 'Failed background jobs', value: roadmap.data.failedBackgroundJobs, href: '/admin/roadmap-storage?tab=jobs&status=FAILED' },
        ] : []}/></Col>
        <Col xs={24} xl={12}><MetricCard title="Storage" source="Storage service" icon={<CloudServerOutlined/>} state={storage} retry={refreshStorage} go={router.push.bind(router)} values={storage.data ? [
          { label: 'Used', value: bytes(storage.data.usedBytes), href: '/admin/roadmap-storage?tab=storage' },
          { label: 'Configured quota', value: bytes(storage.data.quotaBytes), href: '/admin/roadmap-storage?tab=storage' },
          { label: 'Managed files', value: storage.data.fileCount, href: '/admin/roadmap-storage?tab=storage' },
          { label: 'Unknown quotas', value: storage.data.quotaUnknownRoadmaps, href: '/admin/roadmap-storage?tab=storage' },
        ] : []}/></Col>
        <Col xs={24} xl={12}><MetricCard title="Payments" source="Payment service" icon={<CreditCardOutlined/>} state={payment} retry={refreshPayment} go={router.push.bind(router)} values={payment.data ? [
          { label: 'Pending', value: payment.data.pendingOrders, href: '/admin/payment-support?tab=orders&status=PENDING' },
          { label: 'Requires reconciliation', value: payment.data.reviewRequiredOrders, href: '/admin/payment-support?tab=orders&status=REVIEW_REQUIRED' },
          { label: 'Failed background jobs', value: payment.data.backgroundJobsStatus === 'AVAILABLE' ? payment.data.failedBackgroundJobs ?? 0 : 'No persistent job records' },
        ] : []}/></Col>
      </Row>
      <Card className="admin-operations-jobs" variant="borderless"><Space><AlertOutlined/><Text strong>Recorded Failed Background Jobs</Text><Tag color={jobsReady ? 'volcano' : 'default'}>{jobsReady ? number.format(jobs) : 'Calculating'}</Tag></Space>
        <div><Text type="secondary">Profile records email delivery failures. Roadmap records import failures. Payment and Storage do not yet track job failures in a persistent ledger, so their counts are unavailable.</Text></div>
        <Button type="link" onClick={() => router.push('/admin/operations-jobs')}>View Failed Jobs</Button>
      </Card>
    </Space>
  </PageContent>;
}
