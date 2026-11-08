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
const number = new Intl.NumberFormat('vi-VN');
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const bytes = (value: number) => {
  if (value < 1024) return number.format(value) + ' B';
  const units = ['KB', 'MB', 'GB', 'TB']; let size = value / 1024; let index = 0;
  while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; }
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(size) + ' ' + units[index];
};

function MetricCard<T extends { asOf: string; status: string }>({ title, source, icon, state, values, retry, go }:
  { title: string; source: string; icon: React.ReactNode; state: SourceState<T>;
    values: Array<{ label: string; value: number | string; href?: string }>;
    retry: () => void; go: (href: string) => void }) {
  return <Card className="admin-operations-card" variant="borderless">
    <div className="admin-operations-card__head"><Space size={10}><span className="admin-operations-card__icon">{icon}</span><div><Text strong>{title}</Text><br/><Text type="secondary">{source}</Text></div></Space>
      {state.data && <Tag color={state.data.status === 'AVAILABLE' ? 'success' : 'warning'}>{state.data.status}</Tag>}
    </div>
    {state.loading ? <div className="admin-operations-card__state">Đang tải số liệu…</div>
      : state.error ? <Alert type="error" showIcon title="Nguồn dữ liệu chưa phản hồi" description={state.error} action={<Button size="small" icon={<ReloadOutlined />} onClick={retry}>Thử lại</Button>} />
        : state.data?.status === 'UNAVAILABLE' ? <Alert type="warning" showIcon title="Nguồn chưa sẵn sàng" description="Không có số liệu đáng tin cậy để hiển thị." />
        : <div className="admin-operations-card__metrics">{values.map(item => <button key={item.label} className="admin-operations-metric" disabled={!item.href} onClick={() => item.href && go(item.href)}>
          <span>{item.label}</span><strong>{typeof item.value === 'number' ? number.format(item.value) : item.value}</strong>
        </button>)}</div>}
    {state.data && <Text className="admin-operations-card__updated" type="secondary">Cập nhật lúc {dateTime.format(new Date(state.data.asOf))}</Text>}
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
    catch (error) { setter({ data: null, error: error instanceof Error ? error.message : 'Không thể tải chỉ số.', loading: false }); }
  }, []);
  const refreshProfile = useCallback(() => void load(adminOperationsMetricsService.profile, setProfile), [load]);
  const refreshRoadmap = useCallback(() => void load(adminOperationsMetricsService.roadmap, setRoadmap), [load]);
  const refreshStorage = useCallback(() => void load(adminOperationsMetricsService.storage, setStorage), [load]);
  const refreshPayment = useCallback(() => void load(adminOperationsMetricsService.payment, setPayment), [load]);
  const refreshAll = useCallback(() => { refreshProfile(); refreshRoadmap(); refreshStorage(); refreshPayment(); }, [refreshProfile, refreshRoadmap, refreshStorage, refreshPayment]);
  useEffect(() => { refreshAll(); }, [refreshAll]);

  const jobsReady = profile.data?.status === 'AVAILABLE' && roadmap.data?.status === 'AVAILABLE';
  const jobs = (profile.data?.backgroundJobErrors ?? 0) + (roadmap.data?.failedBackgroundJobs ?? 0);
  return <PageContent title="Tổng quan vận hành" extra={<Button icon={<ReloadOutlined />} onClick={refreshAll}>Làm mới tất cả</Button>}>
    <Space orientation="vertical" size={18} style={{ width: '100%' }}>
      <div className="admin-operations-intro"><div><Text className="admin-operations-eyebrow">ADMIN OPERATIONS</Text><Typography.Title level={3}>Tình trạng nền tảng</Typography.Title><Text type="secondary">Số liệu lấy từ service sở hữu dữ liệu. Mỗi nguồn tải và báo lỗi độc lập.</Text></div><Tag color="blue">4 nguồn dữ liệu</Tag></div>
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={12}><MetricCard title="Tài khoản & lời mời" source="Profile service" icon={<TeamOutlined/>} state={profile} retry={refreshProfile} go={router.push.bind(router)} values={profile.data ? [
          { label: 'Đang hoạt động', value: profile.data.activeUsers, href: '/admin/users?status=ACTIVE' },
          { label: 'Đã vô hiệu hóa', value: profile.data.removedUsers, href: '/admin/users?status=REMOVED' },
          { label: 'Mời đang chờ', value: profile.data.pendingInvitations, href: '/admin/invitations?status=PENDING' },
          { label: 'Mời hết hạn', value: profile.data.expiredInvitations, href: '/admin/invitations?status=EXPIRED' },
        ] : []}/></Col>
        <Col xs={24} xl={12}><MetricCard title="Roadmap" source="Roadmap service" icon={<UserOutlined/>} state={roadmap} retry={refreshRoadmap} go={router.push.bind(router)} values={roadmap.data ? [
          { label: 'Công khai', value: roadmap.data.publicRoadmaps, href: '/admin/roadmap-storage?tab=roadmaps&visibility=PUBLIC' },
          { label: 'Riêng tư / nhóm', value: roadmap.data.privateRoadmaps, href: '/admin/roadmap-storage?tab=roadmaps&visibility=PRIVATE' },
          { label: 'Lỗi tác vụ nền', value: roadmap.data.failedBackgroundJobs, href: '/admin/roadmap-storage?tab=jobs&status=FAILED' },
        ] : []}/></Col>
        <Col xs={24} xl={12}><MetricCard title="Lưu trữ" source="Storage service" icon={<CloudServerOutlined/>} state={storage} retry={refreshStorage} go={router.push.bind(router)} values={storage.data ? [
          { label: 'Đã sử dụng', value: bytes(storage.data.usedBytes), href: '/admin/roadmap-storage?tab=storage' },
          { label: 'Quota khai báo', value: bytes(storage.data.quotaBytes), href: '/admin/roadmap-storage?tab=storage' },
          { label: 'File đang quản lý', value: storage.data.fileCount, href: '/admin/roadmap-storage?tab=storage' },
          { label: 'Quota chưa xác định', value: storage.data.quotaUnknownRoadmaps, href: '/admin/roadmap-storage?tab=storage' },
        ] : []}/></Col>
        <Col xs={24} xl={12}><MetricCard title="Thanh toán" source="Payment service" icon={<CreditCardOutlined/>} state={payment} retry={refreshPayment} go={router.push.bind(router)} values={payment.data ? [
          { label: 'Đang chờ', value: payment.data.pendingOrders, href: '/admin/payment-support?tab=orders&status=PENDING' },
          { label: 'Cần đối soát', value: payment.data.reviewRequiredOrders, href: '/admin/payment-support?tab=orders&status=REVIEW_REQUIRED' },
          { label: 'Lỗi tác vụ nền', value: payment.data.backgroundJobsStatus === 'AVAILABLE' ? payment.data.failedBackgroundJobs ?? 0 : 'Chưa có nguồn bền vững' },
        ] : []}/></Col>
      </Row>
      <Card className="admin-operations-jobs" variant="borderless"><Space><AlertOutlined/><Text strong>Lỗi tác vụ nền đã ghi nhận</Text><Tag color={jobsReady ? 'volcano' : 'default'}>{jobsReady ? number.format(jobs) : 'Đang tổng hợp'}</Tag></Space>
        <div><Text type="secondary">Profile lưu lỗi gửi email; Roadmap lưu lỗi import. Payment và Storage chưa có job ledger bền vững, nên không tính là 0.</Text></div>
        <Button type="link" onClick={() => router.push('/admin/operations-jobs')}>Mở tác vụ lỗi</Button>
      </Card>
    </Space>
  </PageContent>;
}
