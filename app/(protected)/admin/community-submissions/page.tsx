"use client";

import { adminCommunityModerationService, CommunityModerationError, type CommunityPage, type CommunitySubmission } from '@/app/services/adminCommunityModerationService';
import { Alert, App, Button, Card, Empty, Input, Modal, Pagination, Popconfirm, Skeleton, Space, Tag, Typography } from 'antd';
import { CheckOutlined, CloseOutlined, DatabaseOutlined, ReloadOutlined } from '@ant-design/icons';
import { useCallback, useEffect, useState } from 'react';
import CommunityClipPreview from '../../../components/CommunityClipPreview';
import CommunityContent from '../../../components/CommunityContent';
import PageContent from '../../../components/PageContent';

const PAGE_SIZE = 10;
const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
function date(value?: string | null) { return value ? dateTime.format(new Date(value)) : '—'; }

export default function CommunitySubmissionsPage() {
  const { message } = App.useApp();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<CommunityPage<CommunitySubmission> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [rejecting, setRejecting] = useState<CommunitySubmission | null>(null);
  const [reason, setReason] = useState('');
  const [indexing, setIndexing] = useState(false);
  const [indexError, setIndexError] = useState('');

  const load = useCallback(async (next = 1) => {
    setLoading(true); setError('');
    try { setResult(await adminCommunityModerationService.submissions(next, PAGE_SIZE)); setPage(next); }
    catch (cause) { setResult(null); setError(cause instanceof Error ? cause.message : 'Could not load the review queue.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void Promise.resolve().then(() => load(1)); }, [load]);

  const fail = (item: CommunitySubmission, cause: unknown) => {
    const text = cause instanceof Error ? cause.message : 'The action failed.';
    setRowError(current => ({ ...current, [item.postId]: text }));
    if (cause instanceof CommunityModerationError && cause.status === 409) void load(page);
  };
  const afterDecision = async (text: string) => {
    message.success(text);
    // Step back when the last row of a later page was just decided.
    await load(result && result.data.length === 1 && page > 1 ? page - 1 : page);
  };
  const approve = async (item: CommunitySubmission) => {
    setBusyId(item.postId); setRowError(current => ({ ...current, [item.postId]: '' }));
    try { await adminCommunityModerationService.approve(item.postId, item.submittedAt); await afterDecision('Post approved.'); }
    catch (cause) { fail(item, cause); } finally { setBusyId(null); }
  };
  const confirmReject = async () => {
    const item = rejecting; const why = reason.trim();
    if (!item || !why) return;
    setBusyId(item.postId); setRowError(current => ({ ...current, [item.postId]: '' }));
    try { await adminCommunityModerationService.reject(item.postId, item.submittedAt, why); setRejecting(null); setReason(''); await afterDecision('Post rejected.'); }
    catch (cause) { setRejecting(null); setReason(''); fail(item, cause); } finally { setBusyId(null); }
  };

  const reindex = async () => {
    setIndexing(true); setIndexError('');
    try {
      const updated = await adminCommunityModerationService.reindexSearch();
      message.success(updated === 0 ? 'No posts needed indexing.' : `Indexed ${updated.toLocaleString('en-US')} posts.`);
    } catch (cause) { setIndexError(cause instanceof Error ? cause.message : 'Could not rebuild the search index.'); }
    finally { setIndexing(false); }
  };

  const total = result?.totalElements ?? 0;
  return <main><PageContent title="Community Review" extra={<Space wrap>
    <Popconfirm title="Rebuild the search index?" description="Index older posts that cannot be found by search yet." placement="bottomRight" okText="Run" cancelText="Cancel" onConfirm={() => void reindex()}>
      <Button icon={<DatabaseOutlined />} loading={indexing}>Rebuild search index</Button></Popconfirm>
    <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load(page)}>Refresh</Button></Space>}>
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Typography.Text type="secondary">New posts and edits to approved posts are waiting, oldest first. What learners see does not change until you approve. Waiting: <b>{total.toLocaleString('en-US')}</b></Typography.Text>
      {indexError && <Alert type="error" showIcon closable title="Could not rebuild the index" description={indexError} onClose={() => setIndexError('')} />}
      {error && <Alert type="error" showIcon title="Could not load the queue" description={error} action={<Button size="small" onClick={() => void load(page)}>Retry</Button>} />}
      {loading && !result && <Skeleton active paragraph={{ rows: 6 }} />}
      {!loading && !error && result && result.data.length === 0 && <Empty description="No posts are waiting for review." />}
      {result?.data.map(item => <Card key={`${item.postId}-${item.submittedAt}`} variant="borderless" loading={loading && busyId === null}
        style={{ border: '1px solid #e3edf4', borderRadius: 14 }}
        title={<Space wrap><Tag color={item.kind === 'NEW' ? 'blue' : 'gold'}>{item.kind === 'NEW' ? 'New post' : 'Edit'}</Tag>
          <Tag>{item.postType === 'QUESTION' ? 'Question' : 'Post'}</Tag>
          {item.authorRole === 'TEACHER' && <Tag color="green">Teacher</Tag>}
          <Typography.Text strong>{item.title}</Typography.Text></Space>}
        extra={<Space wrap>
          <Popconfirm title="Approve this content?" description={item.kind === 'REVISION' ? 'The edit will replace the version that is shown.' : 'The post will be visible to everyone.'} okText="Approve" cancelText="Cancel" onConfirm={() => approve(item)}>
            <Button type="primary" icon={<CheckOutlined />} loading={busyId === item.postId}>Approve</Button></Popconfirm>
          <Button danger icon={<CloseOutlined />} disabled={busyId === item.postId} onClick={() => { setRejecting(item); setReason(''); }}>Reject</Button></Space>}>
        <Space orientation="vertical" size={10} style={{ width: '100%' }}>
          <Typography.Text type="secondary">{item.authorName || item.authorId || 'Anonymous'} · {item.topicName || 'Unknown topic'} · submitted {date(item.submittedAt)}</Typography.Text>
          {item.kind === 'REVISION' && item.current
            ? <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
              <div><Typography.Text type="secondary">Currently shown</Typography.Text><Typography.Title level={5}>{item.current.title}</Typography.Title><CommunityContent body={item.current.body} format={item.current.bodyFormat} /><CommunityClipPreview video={item.current.video} emptyText='No clip' /></div>
              <div><Typography.Text type="secondary">Proposed edit</Typography.Text><Typography.Title level={5}>{item.title}</Typography.Title><CommunityContent body={item.body} format={item.bodyFormat} /><CommunityClipPreview video={item.video} changed={(item.video?.fileId ?? null) !== (item.current.video?.fileId ?? null)} emptyText='No clip' /></div></div>
            : <><CommunityContent body={item.body} format={item.bodyFormat} height={220} /><CommunityClipPreview video={item.video} /></>}
          {rowError[item.postId] && <Alert type="error" showIcon title={rowError[item.postId]} />}
        </Space>
      </Card>)}
      {result && result.totalElements > PAGE_SIZE && <Pagination current={page} pageSize={PAGE_SIZE} total={result.totalElements} showSizeChanger={false} onChange={next => void load(next)} />}
    </Space>
    <Modal open={!!rejecting} title="Reject post" okText="Reject" okButtonProps={{ danger: true, disabled: !reason.trim() }} cancelText="Cancel"
      confirmLoading={busyId !== null && busyId === rejecting?.postId} onOk={() => void confirmReject()} onCancel={() => setRejecting(null)}>
      <Typography.Paragraph type="secondary">The author will see this reason and can edit and resubmit.</Typography.Paragraph>
      <Input.TextArea value={reason} onChange={event => setReason(event.target.value)} maxLength={500} showCount rows={4} placeholder="Reason for rejection (required)" />
    </Modal>
  </PageContent></main>;
}
