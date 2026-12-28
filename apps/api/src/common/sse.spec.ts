import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ArgumentsHost } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError, ErrorCode } from './app-error.js';
import { runSse, SseExceptionFilter, type SseSend } from './sse.js';

describe('runSse', () => {
  let server: Server | undefined;

  afterEach(() => {
    server?.closeAllConnections();
    server?.close();
  });

  async function serve(
    run: (send: SseSend, signal: AbortSignal) => Promise<void>,
  ): Promise<string> {
    const started = createServer((_req, res) => void runSse(res, run));
    server = started;
    await new Promise<void>((resolve) => started.listen(0, resolve));
    return `http://127.0.0.1:${(started.address() as AddressInfo).port}`;
  }

  it('writes event frames and ends the response', async () => {
    const url = await serve(async (send) => {
      send('chunk', { delta: '안녕' });
      send('done', { ok: true });
    });

    const res = await fetch(url, { method: 'POST' });

    expect(res.headers.get('content-type')).toBe(
      'text/event-stream; charset=utf-8',
    );
    expect(await res.text()).toBe(
      'event: chunk\ndata: {"delta":"안녕"}\n\n' +
        'event: done\ndata: {"ok":true}\n\n',
    );
  });

  it('turns a mid-stream failure into an error event', async () => {
    const url = await serve(async (send) => {
      send('chunk', { delta: '안' });
      throw new AppError(ErrorCode.AI_UPSTREAM_ERROR, '중단되었습니다.');
    });

    const res = await fetch(url, { method: 'POST' });

    expect(await res.text()).toBe(
      'event: chunk\ndata: {"delta":"안"}\n\n' +
        'event: error\ndata: {"code":"AI_UPSTREAM_ERROR","message":"중단되었습니다."}\n\n',
    );
  });

  it('aborts the signal when the client disconnects', async () => {
    let signal: AbortSignal | undefined;
    const url = await serve(async (send, s) => {
      signal = s;
      send('chunk', { delta: '안' });
      await new Promise((resolve) => s.addEventListener('abort', resolve));
    });
    const client = new AbortController();

    const res = await fetch(url, { method: 'POST', signal: client.signal });
    await res.body?.getReader().read();
    client.abort();

    await vi.waitFor(() => expect(signal?.aborted).toBe(true));
  });

  it('starts aborted when the client left before the stream opened', async () => {
    const client = new AbortController();
    const aborted = new Promise<boolean>((resolve) => {
      server = createServer((_req, res) => {
        res.on('close', () => {
          void runSse(res, async (_send, signal) => resolve(signal.aborted));
        });
        client.abort();
      });
    });
    await new Promise<void>((resolve) => server?.listen(0, resolve));
    const { port } = server?.address() as AddressInfo;

    await fetch(`http://127.0.0.1:${port}`, { signal: client.signal }).catch(
      () => undefined,
    );

    expect(await aborted).toBe(true);
  });
});

describe('SseExceptionFilter', () => {
  it.each([
    { code: ErrorCode.APPLICATION_CLOSED, status: 403 },
    { code: ErrorCode.AI_QUOTA_EXCEEDED, status: 429 },
    { code: ErrorCode.INTERNAL, status: 500 },
  ])('maps $code to HTTP $status', ({ code, status }) => {
    const res = {
      headersSent: false,
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    const host = {
      switchToHttp: () => ({ getResponse: () => res }),
    } as unknown as ArgumentsHost;

    new SseExceptionFilter().catch(new AppError(code, '메시지'), host);

    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({ code, message: '메시지' });
  });
});
