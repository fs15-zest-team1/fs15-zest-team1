'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getAccessToken, hasLoggedOut, useSessionStatus } from './session';

// 로그인이 필요한 경로 (docs/06_UI_FLOW.md 1장)
const PRIVATE_PATHS = [
  '/applications',
  '/experiences',
  '/calendar',
  '/interviews',
  '/admin',
];

export function SessionGuard() {
  const router = useRouter();
  const pathname = usePathname();
  const status = useSessionStatus();
  const isPrivate = PRIVATE_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  useEffect(() => {
    if (!isPrivate) return;
    if (status === 'unknown') {
      // 서버 오류는 로그아웃이 아니므로 이동하지 않고, 각 화면의 다시 시도에 맡긴다.
      getAccessToken().catch(() => {});
    }
    if (status === 'guest') {
      const returnTo = pathname + window.location.search;
      router.replace(
        hasLoggedOut()
          ? '/login'
          : `/login?${new URLSearchParams({ returnTo })}`,
      );
    }
  }, [isPrivate, pathname, router, status]);

  return null;
}
