export class SseError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
    readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = 'SseError';
  }
}

export type SseEvent = { event: string; data: unknown };

// Reads a POST SSE stream (03_API_CONTRACT 4.2·4.3). Aborting `signal` or
// leaving the loop early closes the connection, which stops the AI call.
export async function* streamSse(
  path: string,
  body: unknown,
  { token, signal }: { token: string; signal?: AbortSignal },
): AsyncGenerator<SseEvent> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const error: {
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string>;
    } = await res.json().catch(() => ({}));
    throw new SseError(
      error.code ?? 'INTERNAL_SERVER_ERROR',
      error.message ?? '요청을 처리하지 못했습니다.',
      res.status,
      error.fieldErrors,
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split('\n\n');
      buffer = frames.pop() ?? '';
      for (const frame of frames) {
        const parsed = parseFrame(frame);
        if (!parsed) continue;
        if (parsed.event === 'error') {
          const { code, message } = parsed.data as {
            code: string;
            message: string;
          };
          throw new SseError(code, message);
        }
        yield parsed;
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

// Lines starting with ':' (comments) match neither prefix and are skipped.
function parseFrame(frame: string): SseEvent | null {
  let event = 'message';
  const data: string[] = [];
  for (const line of frame.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
  }
  return data.length ? { event, data: JSON.parse(data.join('\n')) } : null;
}
