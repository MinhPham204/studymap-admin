"use client";

import { adminCommunityModerationService, type CommunityPage, type CommunityReportGroup, type ReportReason } from '@/app/services/adminCommunityModerationService';
import { Alert, App, Button, Card, Empty, Input, Modal, Pagination, Popconfirm, Segmented, Skeleton, Space, Tag, Typography } from 'antd';
import { EyeInvisibleOutlined, ReloadOutlined, RollbackOutlined, SafetyOutlined } from '@ant-design/icons';
import { useCallback, useEffect, useState } from 'react';
import PageContent from '../../../components/PageContent';

type Tab = 'OPEN' | 'RESOLVED';
const PAGE_SIZE = 10;
const REASONS: Record<ReportReason, string> = {
  SPAM: 'Spam', HARASSMENT: 'Harassment', INAPPROPRIATE: 'Inappropriate content',
  ACADEMIC_DISHONESTY: 'Academic dishonesty', MISINFORMATION: 'Misinformation', OTHER: 'Other',
};
const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
function date(value?: string | null) { return value ? dateTime.format(new Date(value)) : '—'; }
const keyOf = (group: CommunityReportGroup) => `${group.targetType}:${group.targetId}`;

export default function CommunityReportsPage() {
  const { message } = App.useApp();
  const [tab, setTab] = useState<Tab>('OPEN');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<CommunityPage<CommunityReportGroup> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [hiding, setHiding] = useState<CommunityReportGroup | null>(null);
  const [note, setNote] = useState('');

  const load = useCallback(async (nextTab: Tab, next = 1) => {
    setLoading(true); setError('');
    try { setResult(await adminCommunityModerationService.reports(nextTab, next, PAGE_SIZE)); setPage(next); }
    catch (cause) { setResult(null); setError(cause instanceof Error ? cause.message : 'Could not load the reports.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void Promise.resolve().then(() => load(tab, 1)); }, [tab, load]);

  const run = async (group: CommunityReportGroup, action: () => Promise<void>, done: string) => {
    const key = keyOf(group);
    setBusyKey(key); setRowError(current => ({ ...current, [key]: '' }));
    try {
      await action(); message.success(done);
      await load(tab, result && result.data.length === 1 && page > 1 ? page - 1 : page);
    } catch (cause) { setRowError(current => ({ ...current, [key]: cause instanceof Error ? cause.message : 'The action failed.' })); }
    finally { setBusyKey(null); }
  };
  const confirmHide = async () => {
    const group = hiding; if (!group) return;
    setHiding(null);
    await run(group, () => adminCommunityModerationService.resolve(group.targetType, group.targetId, 'HIDE', note.trim()), 'Content hidden and reports closed.');
    setNote('');
  };

  return <main><PageContent title="Community Reports" extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load(tab, page)}>Refresh</Button>}>
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Segmented value={tab} onChange={value => { setTab(value as Tab); setPage(1); }} options={[{ value: 'OPEN', label: 'Open' }, { value: 'RESOLVED', label: 'Resolved' }]} />
      {error && <Alert type="error" showIcon title="Could not load the reports" description={error} action={<Button size="small" onClick={() => void load(tab, page)}>Retry</Button>} />}
      {loading && !result && <Skeleton active paragraph={{ rows: 6 }} />}
      {!loading && !error && result && result.data.length === 0 && <Empty description={tab === 'OPEN' ? 'There are no open reports.' : 'No reports have been resolved yet.'} />}
      {result?.data.map(group => {
        const key = keyOf(group), busy = busyKey === key;
        return <Card key={key} variant="borderless" style={{ border: '1px solid #e3edf4', borderRadius: 14 }}
          title={<Space wrap><Tag color={group.targetType === 'POST' ? 'blue' : 'purple'}>{group.targetType === 'POST' ? 'Post' : 'Reply'}</Tag>
            <Tag color="volcano">{group.reportCount} {group.reportCount === 1 ? 'report' : 'reports'}</Tag>
            {group.hidden && <Tag color="red">Hidden</Tag>}{group.deleted && <Tag>Deleted by author</Tag>}
            <Typography.Text strong>{group.title || '(unknown post)'}</Typography.Text></Space>}
          extra={<Space wrap>
            {group.open && <>
              <Popconfirm title="Keep this content?" description="Closes the open reports; the content stays visible." placement="bottomRight" okText="Keep" cancelText="Cancel"
                onConfirm={() => run(group, () => adminCommunityModerationService.resolve(group.targetType, group.targetId, 'KEEP'), 'Content kept and reports closed.')}>
                <Button icon={<SafetyOutlined />} loading={busy}>Keep</Button></Popconfirm>
              <Button danger icon={<EyeInvisibleOutlined />} disabled={busy} onClick={() => { setHiding(group); setNote(''); }}>Hide</Button></>}
            {group.hidden && !group.deleted && <Popconfirm title="Restore this content?" description="The content becomes visible to everyone again." placement="bottomRight" okText="Restore" cancelText="Cancel"
              onConfirm={() => run(group, () => adminCommunityModerationService.restore(group.targetType, group.targetId), 'Content restored.')}>
              <Button icon={<RollbackOutlined />} loading={busy}>Restore</Button></Popconfirm>}
          </Space>}>
          <Space orientation="vertical" size={8} style={{ width: '100%' }}>
            <Typography.Text type="secondary">{group.authorName || group.authorId || 'Unknown author'} · last reported {date(group.lastReportedAt)}</Typography.Text>
            <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{group.excerpt || 'The content no longer exists.'}</Typography.Paragraph>
            <Space orientation="vertical" size={4}>
              {group.reports.map((item, index) => <Typography.Text key={index}><Tag>{REASONS[item.reason] ?? item.reason}</Tag>{item.note}</Typography.Text>)}
            </Space>
            {rowError[key] && <Alert type="error" showIcon title={rowError[key]} />}
          </Space>
        </Card>;
      })}
      {result && result.totalElements > PAGE_SIZE && <Pagination current={page} pageSize={PAGE_SIZE} total={result.totalElements} showSizeChanger={false} onChange={next => void load(tab, next)} />}
    </Space>
    <Modal open={!!hiding} title="Hide content" okText="Hide" okButtonProps={{ danger: true }} cancelText="Cancel" onOk={() => void confirmHide()} onCancel={() => setHiding(null)}>
      <Typography.Paragraph type="secondary">The content disappears for other people; the author still sees it with a notice. All open reports are closed.</Typography.Paragraph>
      <Input.TextArea value={note} onChange={event => setNote(event.target.value)} maxLength={500} showCount rows={3} placeholder="Note (optional)" />
    </Modal>
  </PageContent></main>;
}
