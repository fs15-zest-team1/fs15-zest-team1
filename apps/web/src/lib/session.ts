import { useSyncExternalStore } from 'react';

// undefined는 아직 확인 전, null은 로그인하지 않은 상태다.
let accessToken: string | null | undefined;
let loggedOut = false;
let refreshing: Promise<string | null> | undefined;
const listeners = new Set<() => void>();

async function requestRefresh() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    // 화면을 떠나도 교체된 쿠키는 받아야 한다. 놓치면 옛 토큰을 다시 써서 로그인이 끊긴다.
    keepalive: true,
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`로그인 갱신 실패: ${res.status}`);
  const body: { accessToken: string } = await res.json();
  return body.accessToken;
}

const accountOf = (token: string): string => {
  const payload = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(payload)).sub;
};

function refresh() {
  // 같은 Refresh Token을 두 번 보내면 서버가 로그인을 끊으므로 탭끼리도 차례로 보낸다.
  refreshing ??= navigator.locks
    .request('zest-refresh', requestRefresh)
    .then((token) => {
      // 로그아웃을 기다린 갱신은 그사이 다른 탭에서 로그인한 계정의 토큰일 수 있다.
      if (loggedOut) return null;
      if (accessToken && token && accountOf(accessToken) !== accountOf(token)) {
        // 다른 탭에서 계정을 바꿨다. 화면의 내용과 입력은 이전 계정의 것이므로
        // 새 계정으로 보내지 않고 화면을 새로 연다.
        window.location.reload();
        throw new Error('다른 계정으로 로그인되어 있습니다.');
      }
      accessToken = token;
      listeners.forEach((notify) => notify());
      return token;
    })
    .finally(() => {
      refreshing = undefined;
    });
  return refreshing;
}

export async function getAccessToken() {
  return accessToken === undefined ? refresh() : accessToken;
}

export async function renewAccessToken(rejected: string) {
  return accessToken === rejected ? refresh() : getAccessToken();
}

export async function logout() {
  // 갱신 중에 로그아웃하면 새 쿠키가 다시 심어지므로 갱신과 차례를 맞춘다.
  await navigator.locks.request('zest-refresh', async () => {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`로그아웃 실패: ${res.status}`);
    // 기다리던 갱신이 이어서 실행되기 전에 정리하도록 잠금 안에서 바꾼다.
    accessToken = null;
    loggedOut = true;
    listeners.forEach((notify) => notify());
  });
}

/** 직접 로그아웃했는지. 로그인이 끊긴 때와 달리 보던 화면으로 돌아가지 않는다. */
export const hasLoggedOut = () => loggedOut;

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

function getStatus() {
  if (accessToken === undefined) return 'unknown';
  return accessToken === null ? 'guest' : 'member';
}

export function useSessionStatus() {
  return useSyncExternalStore(subscribe, getStatus, () => 'unknown' as const);
}
