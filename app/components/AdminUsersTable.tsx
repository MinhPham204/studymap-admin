"use client";

import { adminUserService, type AccountAudit, type AdminRole, type AdminUser, type AdminUserStatus } from '@/app/services/adminUserService';
import { EyeOutlined, ReloadOutlined, StopOutlined } from '@ant-design/icons';
import { Alert, App, Avatar, Button, Input, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

const roleLabels: Record<AdminRole, string> = { ADMIN: 'Administrator', TEACHER: 'Teacher', STUDENT: 'Student' };
const statusColors: Record<AdminUserStatus, string> = { ACTIVE: 'success', REMOVED: 'default', BANED: 'error' };
const dateLabel = (value?: string) => value ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(value)) : '—';

export default function AdminUsersTable({ role, title }: { role?: AdminRole; title: string }) {
  const { message, modal } = App.useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [rows, setRows] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [status, setStatus] = useState<AdminUserStatus | undefined>(() => {
    const value = searchParams.get('status');
    return value === 'ACTIVE' || value === 'REMOVED' || value === 'BANED' ? value : undefined;
  });
  const [roleFilter, setRoleFilter] = useState<AdminRole | undefined>(role);
  const [search, setSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [detail, setDetail] = useState<AdminUser | null>(null);
  const [detailError, setDetailError] = useState('');
  const [audit, setAudit] = useState<AccountAudit[]>([]);
  const [selfId, setSelfId] = useState('');
  const [lastActiveAdmin, setLastActiveAdmin] = useState(false);
  const [activeAdminCount, setActiveAdminCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [result, admins] = await Promise.all([
        adminUserService.list({ page, size: pageSize, email: searchQuery, role: role ?? roleFilter, status }),
        adminUserService.list({ page: 0, size: 1, role: 'ADMIN', status: 'ACTIVE' }),
      ]);
      setRows(result.data);
      setTotal(result.totalElements);
      setActiveAdminCount(admins.totalElements);
      setLoadError('');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load accounts.');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, role, roleFilter, searchQuery, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const openDetails = useCallback(async (user: AdminUser) => {
    setSelected(user);
    setDetail(null);
    setDetailError('');
    setAudit([]);
    try {
      const [account, history, activeAdmins] = await Promise.all([
        adminUserService.detail(user.userId),
        adminUserService.audit(user.userId),
        adminUserService.list({ page: 0, size: 1, role: 'ADMIN', status: 'ACTIVE' }),
      ]);
      setDetail(account);
      setAudit(history.data);
      setLastActiveAdmin(account.role === 'ADMIN' && account.status === 'ACTIVE' && activeAdmins.totalElements <= 1);
    } catch (error) {
      setDetailError(error instanceof Error ? error.message : 'Could not load account details.');
    }
  }, []);

  const deactivate = useCallback((user: AdminUser) => {
    if (user.userId === selfId) {
      message.warning('You cannot deactivate your own account.');
      return;
    }
    if (user.role === 'ADMIN' && user.status === 'ACTIVE' && lastActiveAdmin) {
      message.warning('The last active administrator cannot be deactivated.');
      return;
    }
    modal.confirm({
      title: 'Deactivate this account?',
      content: <>Account <strong>{user.email}</strong> will lose access immediately, including existing sessions. Learning data will be preserved.</>,
      okText: 'Deactivate', cancelText: 'Keep account', okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await adminUserService.deactivate(user.userId);
          message.success('Account deactivated.');
          await load();
          if (selected?.userId === user.userId) await openDetails({ ...user, status: 'REMOVED' });
        } catch (error) {
          message.error(error instanceof Error ? error.message : 'Could not deactivate this account.');
        }
      },
    });
  }, [selfId, lastActiveAdmin, modal, message, load, selected, openDetails]);

  useEffect(() => {
    import('@/lib/keycloak').then(({ default: keycloak }) => {
      setSelfId((keycloak.tokenParsed as { sub?: string } | undefined)?.sub ?? '');
    });
  }, []);

  const columns = useMemo<ColumnsType<AdminUser>>(() => [
    { title: 'Account', key: 'account', render: (_, user) => <Space size={12}><Avatar src={user.avatar}>{(user.firstName || user.email || '?').slice(0, 1).toUpperCase()}</Avatar><span><Typography.Text strong>{[user.firstName, user.lastName].filter(Boolean).join(' ') || user.username}</Typography.Text><br/><Typography.Text type="secondary">{user.email}</Typography.Text></span></Space> },
    { title: 'Role', dataIndex: 'role', width: 145, render: (value: AdminRole) => <Tag color={value === 'ADMIN' ? 'purple' : value === 'TEACHER' ? 'blue' : 'cyan'}>{roleLabels[value]}</Tag> },
    { title: 'Status', dataIndex: 'status', width: 140, render: (value: AdminUserStatus) => <Tag color={statusColors[value]}>{value === 'ACTIVE' ? 'Active' : value === 'REMOVED' ? 'Deactivated' : 'Banned'}</Tag> },
    { title: 'Joined', dataIndex: 'joinAt', width: 155, render: dateLabel },
    { title: 'Actions', key: 'actions', width: role === 'TEACHER' ? 260 : 180, render: (_, user) => { const protectedAdmin = user.role === 'ADMIN' && user.status === 'ACTIVE' && activeAdminCount <= 1; const self = user.userId === selfId; return <Space><Button type="default" icon={<EyeOutlined />} onClick={() => void openDetails(user)}>Details</Button>{role === 'TEACHER' && <Button type="link" onClick={() => router.push(`/admin/teachers/${user.userId}/roadmaps`)}>Roadmaps</Button>}{user.status === 'ACTIVE' && <Button aria-label={`Deactivate ${user.email}`} title={self ? 'You cannot deactivate your own account' : protectedAdmin ? 'The last active administrator cannot be deactivated' : 'Deactivate'} disabled={self || protectedAdmin} danger type="text" icon={<StopOutlined />} onClick={() => deactivate(user)} />}</Space>; } },
  ], [selfId, activeAdminCount, role, router, openDetails, deactivate]);

  const changePage = (pagination: TablePaginationConfig) => {
    if (pagination.current) setPage(pagination.current - 1);
    if (pagination.pageSize) { setPageSize(pagination.pageSize); setPage(0); }
  };

  return <section className="admin-users-panel" aria-labelledby="admin-users-title">
    <div className="admin-users-heading"><div><Typography.Title level={3} id="admin-users-title">{title}</Typography.Title><Typography.Text type="secondary">Search by email, role, and account status.</Typography.Text></div><Button icon={<ReloadOutlined />} onClick={() => void load()}>Refresh</Button></div>
    {loadError && <Alert type="error" showIcon title="Could not load accounts" description={loadError} action={<Button size="small" onClick={() => void load()}>Try again</Button>} />}
    <div className="admin-users-filters"><Input.Search aria-label="Search accounts by email" placeholder="Search name or email..." allowClear value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} />{!role && <Select aria-label="Filter role" allowClear placeholder="All roles" value={roleFilter} onChange={value => { setRoleFilter(value); setPage(0); }} options={Object.entries(roleLabels).map(([value, label]) => ({ value, label }))} />}<Select aria-label="Filter status" allowClear placeholder="All statuses" value={status} onChange={value => { setStatus(value); setPage(0); }} options={[{value:'ACTIVE',label:'Active'},{value:'REMOVED',label:'Deactivated'},{value:'BANED',label:'Banned'}]} /></div>
    <Typography.Text className="admin-users-total" type="secondary">{total.toLocaleString('en-GB')} accounts match filters</Typography.Text>
    <Table rowKey="userId" columns={columns} dataSource={rows} loading={loading} onChange={changePage} pagination={{ current: page + 1, pageSize, total, showSizeChanger: true, pageSizeOptions: [10, 20, 50, 100], showTotal: (count, range) => `${range[0]}–${range[1]} / ${count}` }} scroll={{ x: 800 }} locale={{ emptyText: search || status ? 'No accounts match these filters.' : 'No accounts yet.' }} />
    <Modal title="Account details" open={!!selected} onCancel={() => { setSelected(null); setDetail(null); }} footer={null} width={680} destroyOnHidden>
      {selected && <div className="admin-user-detail">{detail ? <><div className="admin-user-detail__identity"><Avatar size={56} src={detail.avatar}>{(detail.firstName || detail.email).slice(0,1).toUpperCase()}</Avatar><div><Typography.Title level={4}>{[detail.firstName, detail.lastName].filter(Boolean).join(' ') || detail.username}</Typography.Title><Typography.Text type="secondary">{detail.email}</Typography.Text></div></div><dl><dt>Role</dt><dd>{roleLabels[detail.role]}</dd><dt>Status</dt><dd><Tag color={statusColors[detail.status]}>{detail.status}</Tag></dd><dt>Joined</dt><dd>{dateLabel(detail.joinAt)}</dd><dt>User ID</dt><dd>{detail.userId}</dd></dl><Typography.Title level={5}>Activity history</Typography.Title>{audit.length ? audit.map((entry, index) => <div className="admin-audit-row" key={`${entry.createdAt}-${index}`}><Tag color={entry.outcome === 'SUCCESS' ? 'success' : 'error'}>{entry.outcome}</Tag><span>{entry.action} · {dateLabel(entry.createdAt)} · {entry.actorUserId}</span></div>) : <Typography.Text type="secondary">No actions recorded yet.</Typography.Text>}{detail.status === 'ACTIVE' && <Button className="admin-user-detail__deactivate" danger icon={<StopOutlined />} onClick={() => deactivate(detail)}>Deactivate account</Button>}</> : detailError ? <Alert type="error" showIcon title="Could not load account details" description={detailError} action={<Button size="small" onClick={() => void openDetails(selected)}>Try again</Button>} /> : <Typography.Text type="secondary">Loading account details and audit history…</Typography.Text>}</div>}
    </Modal>
  </section>;
}
