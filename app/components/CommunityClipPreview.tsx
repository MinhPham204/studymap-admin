"use client";

import { adminCommunityModerationService, type CommunityVideo } from '@/app/services/adminCommunityModerationService';
import { Alert, Button, Tag, Typography } from 'antd';
import { PlayCircleOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';

function duration(millis: number) {
  const seconds = Math.max(0, Math.round(millis / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * A post's clip in the review queue. The clip is loaded only when the moderator asks for it (it can be 50 MB) and
 * with their token, because pending content is not public.
 */
export default function CommunityClipPreview({ video, changed, emptyText }: { video?: { fileId: string; durationMillis: number } | null; changed?: boolean; emptyText?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  if (!video) {
    return emptyText ? <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8 }}>{emptyText}</Typography.Text> : null;
  }
  const load = async () => {
    setLoading(true); setError('');
    try { setUrl(await adminCommunityModerationService.clipObjectUrl((video as CommunityVideo).fileId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load the clip.'); }
    finally { setLoading(false); }
  };
  return <div style={{ marginTop: 8 }}>
    <Tag color={changed ? 'gold' : 'blue'}>Clip · {duration(video.durationMillis)}{changed ? ' · changed' : ''}</Tag>
    {url
      ? <video controls preload="metadata" playsInline src={url} style={{ display: 'block', width: '100%', maxHeight: 320, marginTop: 8, borderRadius: 8, background: '#000' }} />
      : <Button size="small" icon={<PlayCircleOutlined />} loading={loading} onClick={() => void load()}>View clip</Button>}
    {error && <Alert type="error" showIcon title={error} style={{ marginTop: 8 }} />}
  </div>;
}
