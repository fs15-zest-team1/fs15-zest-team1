import { GraphQLClient } from 'graphql-request';
import { getAccessToken, renewAccessToken } from './session';

async function isUnauthenticated(res: Response) {
  const body = await res
    .clone()
    .json()
    .catch(() => null);
  return body?.errors?.[0]?.extensions?.code === 'UNAUTHENTICATED';
}

const fetchWithSession: typeof fetch = async (input, init) => {
  const send = (token: string | null) => {
    const headers = new Headers(init?.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return fetch(input, { ...init, headers });
  };

  // 로그인을 확인하지 못해도 로그인이 필요 없는 조회는 되도록 토큰 없이 보낸다.
  const token = await getAccessToken().catch(() => null);
  const res = await send(token);
  if (!token || !(await isUnauthenticated(res))) return res;
  const renewed = await renewAccessToken(token);
  return renewed ? send(renewed) : res;
};

export const graphqlClient = new GraphQLClient(
  `${process.env.NEXT_PUBLIC_API_URL}/graphql`,
  { fetch: fetchWithSession },
);
