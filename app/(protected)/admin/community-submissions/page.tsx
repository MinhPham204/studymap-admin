"use client";

import { adminCommunityModerationService, CommunityModerationError, type CommunityPage, type CommunitySubmission } from '@/app/services/adminCommunityModerationService';
import { Alert, App, Button, Card, Empty, Input, Modal, Pagination, Popconfirm, Skeleton, Space, Tag, Typography } from 'antd';
import { CheckOutlined, CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import { useCallback, useEffect, useState } from 'react';
import CommunityContent from '../../../components/CommunityContent';
import PageContent from '../../../components/PageContent';

const PAGE_SIZE = 10;
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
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

  const load = useCallback(async (next = 1) => {
    setLoading(true); setError('');
    try { setResult(await adminCommunityModerationService.submissions(next, PAGE_SIZE)); setPage(next); }
    catch (cause) { setResult(null); setError(cause instanceof Error ? cause.message : 'Không thể tải hàng chờ duyệt.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void Promise.resolve().then(() => load(1)); }, [load]);

  const fail = (item: CommunitySubmission, cause: unknown) => {
    const text = cause instanceof Error ? cause.message : 'Thao tác thất bại.';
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
    try { await adminCommunityModerationService.approve(item.postId, item.submittedAt); await afterDecision('Đã duyệt bài.'); }
    catch (cause) { fail(item, cause); } finally { setBusyId(null); }
  };
  const confirmReject = async () => {
    const item = rejecting; const why = reason.trim();
    if (!item || !why) return;
    setBusyId(item.postId); setRowError(current => ({ ...current, [item.postId]: '' }));
    try { await adminCommunityModerationService.reject(item.postId, item.submittedAt, why); setRejecting(null); setReason(''); await afterDecision('Đã từ chối bài.'); }
    catch (cause) { setRejecting(null); setReason(''); fail(item, cause); } finally { setBusyId(null); }
  };

  const total = result?.totalElements ?? 0;
  return <main><PageContent title="Duyệt bài Community" extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load(page)}>Làm mới</Button>}>
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Typography.Text type="secondary">Bài mới và bản sửa của bài đã duyệt đang chờ, cũ nhất trước. Bản đang hiển thị cho người học không đổi cho tới khi bạn duyệt. Đang chờ: <b>{total.toLocaleString('vi-VN')}</b></Typography.Text>
      {error && <Alert type="error" showIcon title="Không tải được hàng chờ" description={error} action={<Button size="small" onClick={() => void load(page)}>Thử lại</Button>} />}
      {loading && !result && <Skeleton active paragraph={{ rows: 6 }} />}
      {!loading && !error && result && result.data.length === 0 && <Empty description="Không có bài nào đang chờ duyệt." />}
      {result?.data.map(item => <Card key={`${item.postId}-${item.submittedAt}`} variant="borderless" loading={loading && busyId === null}
        style={{ border: '1px solid #e3edf4', borderRadius: 14 }}
        title={<Space wrap><Tag color={item.kind === 'NEW' ? 'blue' : 'gold'}>{item.kind === 'NEW' ? 'Bài mới' : 'Bản sửa'}</Tag>
          <Tag>{item.postType === 'QUESTION' ? 'Câu hỏi' : 'Bài viết'}</Tag>
          {item.authorRole === 'TEACHER' && <Tag color="green">Giáo viên</Tag>}
          <Typography.Text strong>{item.title}</Typography.Text></Space>}
        extra={<Space wrap>
          <Popconfirm title="Duyệt nội dung này?" description={item.kind === 'REVISION' ? 'Bản sửa sẽ thay bản đang hiển thị.' : 'Bài sẽ hiện với mọi người.'} okText="Duyệt" cancelText="Hủy" onConfirm={() => approve(item)}>
            <Button type="primary" icon={<CheckOutlined />} loading={busyId === item.postId}>Duyệt</Button></Popconfirm>
          <Button danger icon={<CloseOutlined />} disabled={busyId === item.postId} onClick={() => { setRejecting(item); setReason(''); }}>Từ chối</Button></Space>}>
        <Space orientation="vertical" size={10} style={{ width: '100%' }}>
          <Typography.Text type="secondary">{item.authorName || item.authorId || 'Ẩn danh'} · {item.topicName || 'Không rõ topic'} · gửi lúc {date(item.submittedAt)}</Typography.Text>
          {item.kind === 'REVISION' && item.current
            ? <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
              <div><Typography.Text type="secondary">Đang hiển thị</Typography.Text><Typography.Title level={5}>{item.current.title}</Typography.Title><CommunityContent body={item.current.body} format={item.current.bodyFormat} /></div>
              <div><Typography.Text type="secondary">Bản sửa đề xuất</Typography.Text><Typography.Title level={5}>{item.title}</Typography.Title><CommunityContent body={item.body} format={item.bodyFormat} /></div></div>
            : <CommunityContent body={item.body} format={item.bodyFormat} height={220} />}
          {rowError[item.postId] && <Alert type="error" showIcon title={rowError[item.postId]} />}
        </Space>
      </Card>)}
      {result && result.totalElements > PAGE_SIZE && <Pagination current={page} pageSize={PAGE_SIZE} total={result.totalElements} showSizeChanger={false} onChange={next => void load(next)} />}
    </Space>
    <Modal open={!!rejecting} title="Từ chối bài" okText="Từ chối" okButtonProps={{ danger: true, disabled: !reason.trim() }} cancelText="Hủy"
      confirmLoading={busyId !== null && busyId === rejecting?.postId} onOk={() => void confirmReject()} onCancel={() => setRejecting(null)}>
      <Typography.Paragraph type="secondary">Tác giả sẽ thấy lý do này và có thể sửa rồi gửi lại.</Typography.Paragraph>
      <Input.TextArea value={reason} onChange={event => setReason(event.target.value)} maxLength={500} showCount rows={4} placeholder="Lý do từ chối (bắt buộc)" />
    </Modal>
  </PageContent></main>;
}
