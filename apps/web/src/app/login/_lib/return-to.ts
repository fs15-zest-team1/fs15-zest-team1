export function safeReturnTo(value: string | null) {
  if (!value?.startsWith('/')) return undefined;
  // 주소 해석 뒤에도 같은 사이트인지 봐야 '//evil.com', '/\evil.com'을 막는다.
  const base = 'http://zest.invalid';
  if (!URL.canParse(value, base)) return undefined;
  const url = new URL(value, base);
  const path = url.pathname + url.search + url.hash;
  if (url.origin !== base || path.startsWith('//')) return undefined;
  return url.pathname === '/login' ? undefined : path;
}
