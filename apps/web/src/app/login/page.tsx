import type { Metadata } from 'next';
import Image from 'next/image';
import { Suspense } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { PublicHeader } from '@/components/layout/public-header';
import { LoginPanel } from './_components/login-panel';

export const metadata: Metadata = { title: '로그인 · Zest' };

export default function Page() {
  return (
    <AppShell
      variant="public"
      header={
        <PublicHeader
          brandHref="/"
          items={[{ id: 'jobs', label: '채용 공고', href: '/jobs' }]}
          auth={{ status: 'guest', action: null }}
        />
      }
    >
      <div className="mx-auto grid max-w-[1112px] items-start gap-8 md:grid-cols-2 lg:pt-9 xl:grid-cols-[560px_468px] xl:justify-between">
        <section className="hidden min-h-[420px] rounded-panel bg-surface-page px-10 pt-[46px] pb-10 md:block">
          <Image src="/brand/zest-symbol.svg" alt="" width={40} height={40} />
          <h2 className="mt-5 text-page-title">취업 준비를 이어가세요</h2>
          <p className="mt-5 text-body text-content-secondary">
            지원함에서 공고와 전형 일정을 정리하고,
            <br />내 경험을 바탕으로 자기소개서와 면접을 준비하세요.
          </p>
        </section>
        <section className="md:pt-[42px]">
          <h1 className="text-page-title">로그인</h1>
          <p className="mt-[18px] text-body text-content-secondary">
            Google 또는 GitHub 계정으로 계속하세요.
            <br />
            처음이라면 소셜 인증을 마치면 계정이 만들어져요.
          </p>
          <Suspense>
            <LoginPanel />
          </Suspense>
        </section>
      </div>
    </AppShell>
  );
}
