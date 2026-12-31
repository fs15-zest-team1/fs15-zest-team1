import { PassThrough, Readable } from 'node:stream';
import { brotliCompressSync, deflateSync, gzipSync } from 'node:zlib';
import { JobInputService } from './job-input.service.js';
import { describe, expect, it, vi } from 'vitest';
import { fetchJobPage } from './job-url.js';

const get = vi.hoisted(() => vi.fn());
const lookup = vi.hoisted(() => vi.fn(async () => [{ address: '1.1.1.1' }]));
vi.mock('node:https', () => ({ get }));
vi.mock('node:dns/promises', () => ({ lookup }));

function mockResponse(
  statusCode: number,
  headers: Record<string, string>,
  body: string | Buffer,
) {
  const stream = Object.assign(Readable.from([Buffer.from(body)]), {
    statusCode,
    headers,
  });
  get.mockImplementationOnce((_url, _options, respond) => {
    respond(stream);
    return stream;
  });
  return stream;
}

const fetch = () =>
  fetchJobPage(
    new URL('https://jobs.example/'),
    new AbortController().signal,
    8,
  );
describe('공고 응답 처리', () => {
  const maxBytes = 2 * 1024 * 1024;
  const service = new JobInputService(
    { maxBytes, maxCharacters: 15000, timeoutMs: 5000, maxRedirects: 3 },
    String,
    { findLatestApplicationId: async () => null },
  );
  const source = 'https://jobs.example/test';
  it('중단 후 DNS가 늦게 완료되어도 HTTP 연결을 시작하지 않는다', async () => {
    const controller = new AbortController();
    lookup.mockClear();
    get.mockClear();
    const page = fetchJobPage(new URL(source), controller.signal, maxBytes);
    expect(lookup).toHaveBeenCalledTimes(1);
    controller.abort();
    await expect(page).rejects.toMatchObject({ name: 'AbortError' });
    expect(get).not.toHaveBeenCalled();
  });
  it.each([
    ['gzip', gzipSync] as const,
    ['br', brotliCompressSync] as const,
    ['deflate', deflateSync] as const,
  ])('%s를 해제한 뒤 바이트 한도를 적용한다', async (encoding, compress) => {
    const headers = {
      'content-type': 'text/plain',
      'content-encoding': encoding,
    };
    const content = '가'.repeat(699050) + 'ab';
    expect(Buffer.byteLength(content)).toBe(maxBytes);
    mockResponse(200, headers, compress(content));
    expect((await service.extract('owner', source)).extractedText.length).toBe(
      content.length,
    );
    mockResponse(200, headers, compress(content + 'x'));
    await expect(service.extract('owner', source)).rejects.toMatchObject({
      extensions: { code: 'URL_EXTRACTION_FAILED' },
    });
  });
  it('수신이 끝나기 전에 초과하는 즉시 연결을 닫는다', async () => {
    const stream = Object.assign(new PassThrough(), {
      statusCode: 200,
      headers: { 'content-type': 'text/plain', 'content-encoding': 'gzip' },
    });
    get.mockImplementationOnce((_url, _options, respond) => {
      respond(stream);
      stream.write(gzipSync('a'.repeat(maxBytes + 1)));
      return stream;
    });
    await expect(service.extract('owner', source)).rejects.toMatchObject({
      extensions: { code: 'URL_EXTRACTION_FAILED' },
    });
    expect(stream.destroyed).toBe(true);
  }, 3000);
  it('연결 시 검증한 IP만 사용하고 HTML을 본문 변환기로 전달한다', async () => {
    mockResponse(
      200,
      { 'content-type': 'text/html; charset=utf-8' },
      '<p>x</p>',
    );
    expect(await fetch()).toEqual({ content: '<p>x</p>', html: true });
    const options = get.mock.lastCall?.[1];
    const done = vi.fn();
    options.lookup('jobs.example', {}, done);
    expect(done).toHaveBeenCalledWith(null, '1.1.1.1', 4);
    expect(options.agent).toBe(false);
    expect(options.headers['User-Agent']).toBe(
      'Mozilla/5.0 (compatible; Zest/1.0)',
    );
  });
  it('리다이렉트 응답을 직접 따라가지 않는다', async () => {
    const stream = mockResponse(302, { location: '/next' }, '');
    expect(await fetch()).toEqual({ redirect: '/next' });
    expect(stream.destroyed).toBe(true);
  });
  it.each([
    [403, 'text/plain', 'denied'],
    [200, 'image/png', 'bytes'],
    [200, 'text/plain', '가나다'],
  ] as const)(
    '응답 실패, 지원하지 않는 형식, 크기 초과를 거부한다 %#',
    async (status, mime, body) => {
      const stream = mockResponse(status, { 'content-type': mime }, body);
      await expect(fetch()).rejects.toMatchObject({
        extensions: { code: 'URL_EXTRACTION_FAILED' },
      });
      expect(stream.destroyed).toBe(true);
    },
  );
  it('지원하지 않는 압축 형식도 본문 붙여넣기로 안내한다', async () => {
    mockResponse(
      200,
      { 'content-type': 'text/plain', 'content-encoding': 'unsupported' },
      'text',
    );
    await expect(fetch()).rejects.toMatchObject({
      extensions: { code: 'URL_EXTRACTION_FAILED' },
    });
  });
});
