import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { get as getHttp } from 'node:http';
import { get as getHttps } from 'node:https';
import { Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import { AppError, ErrorCode } from '@/common/app-error.js';

const excluded = new BlockList();
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  excluded.addSubnet(address, prefix, 'ipv4');

const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
excluded.addSubnet('2001::', 23, 'ipv6');
excluded.addSubnet('2001:db8::', 32, 'ipv6');
excluded.addSubnet('2002::', 16, 'ipv6');
excluded.addSubnet('3fff::', 20, 'ipv6');

function isPublic(address: string) {
  if (isIP(address) === 4) return !excluded.check(address, 'ipv4');
  return (
    isIP(address) === 6 &&
    globalV6.check(address, 'ipv6') &&
    !excluded.check(address, 'ipv6')
  );
}

function blocked(): never {
  throw new AppError(
    ErrorCode.SSRF_BLOCKED,
    '이 주소에서는 공고를 가져올 수 없습니다.',
  );
}

export async function resolveJobHost(url: URL) {
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  )
    blocked();
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(hostname)
    ? [hostname]
    : (await lookup(hostname, { all: true })).map((row) => row.address);
  if (!addresses.length || !addresses.every(isPublic)) blocked();
  return addresses[0];
}

export type JobPage = { redirect: string } | { content: string; html: boolean };

export function extractionFailed() {
  return new AppError(
    ErrorCode.URL_EXTRACTION_FAILED,
    '공고를 불러오지 못했습니다. 본문을 직접 붙여넣어 주세요.',
  );
}

function decoderFor(encoding: string | undefined) {
  switch (encoding?.trim().toLowerCase()) {
    case undefined:
    case 'identity':
      return [];
    case 'gzip':
      return [createGunzip()];
    case 'deflate':
      return [createInflate()];
    case 'br':
      return [createBrotliDecompress()];
    default:
      throw extractionFailed();
  }
}

export async function fetchJobPage(
  url: URL,
  signal: AbortSignal,
  maxBytes: number,
): Promise<JobPage> {
  const address = await resolveJobHost(url);
  signal.throwIfAborted();
  const get = url.protocol === 'https:' ? getHttps : getHttp;
  const response = await new Promise<import('node:http').IncomingMessage>(
    (resolve, reject) => {
      // Host와 TLS 인증서 검증은 원래 호스트를 사용하고 연결 IP만 고정한다.
      get(
        url,
        {
          signal,
          agent: false,
          family: isIP(address),
          lookup: (_host, _options, callback) =>
            callback(null, address, isIP(address)),
          headers: {
            // User-Agent가 없으면 500으로 거절하는 채용 사이트가 있다.
            'User-Agent': 'Mozilla/5.0 (compatible; Zest/1.0)',
            Accept: 'text/html, text/plain',
            'Accept-Encoding': 'gzip, deflate, br',
          },
        },
        resolve,
      ).on('error', reject);
    },
  );
  try {
    const status = response.statusCode ?? 0;
    if ([301, 302, 303, 307, 308].includes(status) && response.headers.location)
      return { redirect: response.headers.location };
    const mime = response.headers['content-type']
      ?.split(';')[0]
      .trim()
      .toLowerCase();
    if (status !== 200 || (mime !== 'text/html' && mime !== 'text/plain'))
      throw extractionFailed();
    // Content-Length can describe compressed bytes. Stop all streams as
    // soon as the decoded body exceeds the limit, even without an EOF.
    const chunks: Buffer[] = [];
    let length = 0;
    const sink = new Writable({
      write(chunk: Buffer, _encoding, done) {
        length += chunk.length;
        if (length > maxBytes) return done(extractionFailed());
        chunks.push(chunk);
        done();
      },
    });
    await pipeline(
      [response, ...decoderFor(response.headers['content-encoding']), sink],
      { signal },
    );
    return {
      content: new TextDecoder('utf-8', { fatal: true }).decode(
        Buffer.concat(chunks),
      ),
      html: mime === 'text/html',
    };
  } finally {
    response.destroy();
  }
}
