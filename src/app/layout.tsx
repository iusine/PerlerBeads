import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '拼豆 · 图片转拼豆图纸',
  description: '上传图片生成拼豆图纸，参考图描摹、调色统计、一键导出，还能把作品分享到社区。',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
