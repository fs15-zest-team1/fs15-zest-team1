'use client';

import { ChevronRight } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { getAccessToken, useSessionStatus } from '@/lib/session';
import { safeReturnTo } from '../_lib/return-to';

const PROVIDERS = [
  { id: 'google', label: 'Google로 로그인' },
  { id: 'github', label: 'GitHub로 로그인' },
];

function errorMessage(code: string) {
  return code === 'EMAIL_IN_USE'
    ? {
        title: '이미 다른 계정으로 가입한 이메일이에요',
        description: '처음 가입할 때 사용한 소셜 계정으로 로그인해 주세요.',
      }
    : {
        title: '로그인하지 못했어요',
        description: '다시 시도하거나 다른 계정으로 로그인해 주세요.',
      };
}

export function LoginPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const status = useSessionStatus();
  const error = searchParams.get('error');
  const returnTo = safeReturnTo(searchParams.get('returnTo'));

  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (status === 'unknown') getAccessToken().catch(() => setFailed(true));
    if (status === 'member') router.replace(returnTo ?? '/applications');
  }, [returnTo, router, status]);

  async function retry() {
    setRetrying(true);
    await getAccessToken().catch(() => {});
    setRetrying(false);
  }

  const query = returnTo ? `?${new URLSearchParams({ returnTo })}` : '';

  return (
    <>
      {error && (
        <InlineFeedback
          variant="error"
          className="mt-[18px]"
          {...errorMessage(error)}
        />
      )}
      {failed && status === 'unknown' && (
        <InlineFeedback
          variant="error"
          className="mt-[18px]"
          title="로그인 상태를 확인하지 못했어요"
          description="이미 로그인했다면 다시 시도해 주세요."
          actions={
            <Button
              variant="secondary"
              loading={retrying}
              loadingLabel="확인 중…"
              onClick={() => void retry()}
            >
              다시 시도
            </Button>
          }
        />
      )}
      <ul className="mt-[18px] space-y-[18px] border-b border-line pb-[18px]">
        {PROVIDERS.map(({ id, label }) => (
          <li key={id}>
            <a
              href={`${process.env.NEXT_PUBLIC_API_URL}/auth/${id}${query}`}
              className="flex h-[54px] items-center justify-between rounded-control border border-control-boundary px-4 text-emphasis hover:bg-surface-muted"
            >
              {label}
              <ChevronRight aria-hidden="true" className="size-[18px]" />
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-[18px] text-body-small text-content-secondary">
        {returnTo
          ? '로그인하면 보던 화면으로 돌아가요.'
          : '로그인하면 내 지원함을 열어요.'}
      </p>
    </>
  );
}
