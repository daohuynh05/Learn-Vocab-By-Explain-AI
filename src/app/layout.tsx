import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, JetBrains_Mono } from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ExplainVocab — Học từ vựng bằng giải thích với AI và FSRS',
  description:
    'Lưu từ 1 chạm từ iPhone Shortcut và Extension, ôn tập đúng Thời điểm vàng FSRS, giải thích lại cho AI và luyện viết/nói 5 từ mỗi ngày.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#eef0f3',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      data-type="software"
      data-radius="soft"
      data-buttons="solid"
      data-motion="on"
      className={`${beVietnamPro.variable} ${jetBrainsMono.variable}`}
    >
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
