"use client";

import { Typography } from 'antd';

/**
 * Shows post or reply content. The backend already sanitizes HTML; it is still rendered inside a sandboxed frame
 * with no scripts so nothing a user wrote can run in the admin origin.
 */
export default function CommunityContent({ body, format, height = 180 }: { body?: string | null; format?: 'PLAIN' | 'HTML'; height?: number }) {
  if (!body) return <Typography.Text type="secondary">Không có nội dung.</Typography.Text>;
  if (format !== 'HTML') return <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{body}</Typography.Paragraph>;
  const document = `<base target="_blank"><style>body{font:14px/1.5 system-ui,sans-serif;margin:8px;color:#1f2937}pre{background:#f3f4f6;padding:8px;overflow:auto}img{max-width:100%}</style>${body}`;
  return <iframe title="Nội dung bài viết" sandbox="" srcDoc={document} style={{ width: '100%', height, border: '1px solid #e3edf4', borderRadius: 8 }} />;
}
