import type { Metadata } from 'next';
import './globals.css';
import { QueryProvider } from '@/lib/query-provider';

export const metadata: Metadata = {
  title: 'Zest',
  description: 'IT 직군 특화 AI 취업 준비 통합 플랫폼',
  icons: { icon: { url: '/brand/zest-symbol.svg', type: 'image/svg+xml' } },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
