"use client";

import { adminCommunityModerationService, type CommunityPage, type CommunityReportGroup, type ReportReason } from '@/app/services/adminCommunityModerationService';
import { Alert, App, Button, Card, Empty, Input, Modal, Pagination, Popconfirm, Segmented, Skeleton, Space, Tag, Typography } from 'antd';
import { EyeInvisibleOutlined, ReloadOutlined, RollbackOutlined, SafetyOutlined } from '@ant-design/icons';
import { useCallback, useEffect, useState } from 'react';
import PageContent from '../../../components/PageContent';

type Tab = 'OPEN' | 'RESOLVED';
const PAGE_SIZE = 10;
const REASONS: Record<ReportReason, string> = {
  SPAM: 'Spam', HARASSMENT: 'Quấy rối', INAPPROPRIATE: 'Nội dung không phù hợp',
  ACADEMIC_DISHONESTY: 'Gian lận học tập', MISINFORMATION: 'Thông tin sai', OTHER: 'Khác',
};
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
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
    catch (cause) { setResult(null); setError(cause instanceof Error ? cause.message : 'Không thể tải báo cáo.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void Promise.resolve().then(() => load(tab, 1)); }, [tab, load]);

  const run = async (group: CommunityReportGroup, action: () => Promise<void>, done: string) => {
    const key = keyOf(group);
    setBusyKey(key); setRowError(current => ({ ...current, [key]: '' }));
    try {
      await action(); message.success(done);
      await load(tab, result && result.data.length === 1 && page > 1 ? page - 1 : page);
    } catch (cause) { setRowError(current => ({ ...current, [key]: cause instanceof Error ? cause.message : 'Thao tác thất bại.' })); }
    finally { setBusyKey(null); }
  };
  const confirmHide = async () => {
    const group = hiding; if (!group) return;
    setHiding(null);
    await run(group, () => adminCommunityModerationService.resolve(group.targetType, group.targetId, 'HIDE', note.trim()), 'Đã ẩn nội dung và đóng báo cáo.');
    setNote('');
  };

  return <main><PageContent title="Báo cáo Community" extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load(tab, page)}>Làm mới</Button>}>
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Segmented value={tab} onChange={value => { setTab(value as Tab); setPage(1); }} options={[{ value: 'OPEN', label: 'Đang mở' }, { value: 'RESOLVED', label: 'Đã xử lý' }]} />
      {error && <Alert type="error" showIcon title="Không tải được báo cáo" description={error} action={<Button size="small" onClick={() => void load(tab, page)}>Thử lại</Button>} />}
      {loading && !result && <Skeleton active paragraph={{ rows: 6 }} />}
      {!loading && !error && result && result.data.length === 0 && <Empty description={tab === 'OPEN' ? 'Không có báo cáo nào đang mở.' : 'Chưa có báo cáo nào được xử lý.'} />}
      {result?.data.map(group => {
        const key = keyOf(group), busy = busyKey === key;
        return <Card key={key} variant="borderless" style={{ border: '1px solid #e3edf4', borderRadius: 14 }}
          title={<Space wrap><Tag color={group.targetType === 'POST' ? 'blue' : 'purple'}>{group.targetType === 'POST' ? 'Bài viết' : 'Trả lời'}</Tag>
            <Tag color="volcano">{group.reportCount} báo cáo</Tag>
            {group.hidden && <Tag color="red">Đã ẩn</Tag>}{group.deleted && <Tag>Tác giả đã xóa</Tag>}
            <Typography.Text strong>{group.title || '(không rõ bài)'}</Typography.Text></Space>}
          extra={<Space wrap>
            {group.open && <>
              <Popconfirm title="Giữ nội dung này?" description="Các báo cáo đang mở sẽ được đóng, nội dung vẫn hiển thị." okText="Giữ" cancelText="Hủy"
                onConfirm={() => run(group, () => adminCommunityModerationService.resolve(group.targetType, group.targetId, 'KEEP'), 'Đã giữ nội dung và đóng báo cáo.')}>
                <Button icon={<SafetyOutlined />} loading={busy}>Giữ</Button></Popconfirm>
              <Button danger icon={<EyeInvisibleOutlined />} disabled={busy} onClick={() => { setHiding(group); setNote(''); }}>Ẩn</Button></>}
            {group.hidden && !group.deleted && <Popconfirm title="Khôi phục nội dung này?" description="Nội dung sẽ hiển thị lại với mọi người." okText="Khôi phục" cancelText="Hủy"
              onConfirm={() => run(group, () => adminCommunityModerationService.restore(group.targetType, group.targetId), 'Đã khôi phục nội dung.')}>
              <Button icon={<RollbackOutlined />} loading={busy}>Khôi phục</Button></Popconfirm>}
          </Space>}>
          <Space orientation="vertical" size={8} style={{ width: '100%' }}>
            <Typography.Text type="secondary">{group.authorName || group.authorId || 'Không rõ tác giả'} · báo cáo gần nhất {date(group.lastReportedAt)}</Typography.Text>
            <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{group.excerpt || 'Nội dung không còn.'}</Typography.Paragraph>
            <Space orientation="vertical" size={4}>
              {group.reports.map((item, index) => <Typography.Text key={index}><Tag>{REASONS[item.reason] ?? item.reason}</Tag>{item.note}</Typography.Text>)}
            </Space>
            {rowError[key] && <Alert type="error" showIcon title={rowError[key]} />}
          </Space>
        </Card>;
      })}
      {result && result.totalElements > PAGE_SIZE && <Pagination current={page} pageSize={PAGE_SIZE} total={result.totalElements} showSizeChanger={false} onChange={next => void load(tab, next)} />}
    </Space>
    <Modal open={!!hiding} title="Ẩn nội dung" okText="Ẩn" okButtonProps={{ danger: true }} cancelText="Hủy" onOk={() => void confirmHide()} onCancel={() => setHiding(null)}>
      <Typography.Paragraph type="secondary">Nội dung sẽ biến mất với người khác; tác giả vẫn thấy kèm thông báo. Mọi báo cáo đang mở được đóng.</Typography.Paragraph>
      <Input.TextArea value={note} onChange={event => setNote(event.target.value)} maxLength={500} showCount rows={3} placeholder="Ghi chú (tùy chọn)" />
    </Modal>
  </PageContent></main>;
}
