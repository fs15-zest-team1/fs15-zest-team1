import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import { QueryProvider } from '@/lib/query-provider';
import { SessionGuard } from '@/lib/session-guard';

export const metadata: Metadata = {
  title: 'Zest',
  description: 'IT 직군 특화 AI 취업 준비 통합 플랫폼',
  icons: { icon: { url: '/brand/zest-symbol.svg', type: 'image/svg+xml' } },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Suspense>
          <SessionGuard />
        </Suspense>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
