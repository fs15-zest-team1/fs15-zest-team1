import { Logger } from '@nestjs/common';
import { z } from 'zod';
import type { UserRepository, UserRow } from '@/user/user.repository.js';
import { AiQuotaService } from './ai-quota.service.js';
import { AiService } from './ai.service.js';
import { AiUsageRepository } from './ai-usage.repository.js';
import type { AiStreamEvent } from './ai.types.js';

const input = {
  userId: 'test',
  feature: 'JOB_PARSE' as const,
  system: 'system',
  messages: [{ role: 'user' as const, content: 'content' }],
  schema: z.object({ company: z.string().min(1) }),
};

beforeEach(() => {
  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
});

function setup() {
  const consume = vi.fn(async () => ({ date: '2026-12-29', remaining: 29 }));
  const restore = vi.fn(async () => {});
  const create = vi.fn(async () => {});
  const findActiveById = vi.fn(
    async (_id: string): Promise<Partial<UserRow> | undefined> => ({
      aiConsentAt: new Date(),
      aiConsentVersion: 'v1',
    }),
  );
  const service = new AiService(
    { consume, restore } as unknown as AiQuotaService,
    { create } as unknown as AiUsageRepository,
    { findActiveById } as unknown as UserRepository,
  );
  return { service, findActiveById, consume, restore, create };
}

describe('AiService', () => {
  it('성공하면 1회 차감하고 남은 횟수를 돌려준다', async () => {
    const { service, consume, restore } = setup();
    const mock = { company: '제스트' };
    const result = await service.generate({ ...input, mock });
    expect(result).toEqual({ data: mock, remainingAiQuota: 29 });
    expect(consume).toHaveBeenCalledTimes(1);
    expect(restore).not.toHaveBeenCalled();
  });

  it('실패하면 AI_UPSTREAM_ERROR를 내고 1회 돌려준다', async () => {
    const { service, restore } = setup();
    await expect(
      service.generate({ ...input, mock: { company: '' } }),
    ).rejects.toMatchObject({ extensions: { code: 'AI_UPSTREAM_ERROR' } });
    expect(restore).toHaveBeenCalledWith('test', '2026-12-29');
  });
});

const streamInput = {
  userId: 'test',
  feature: 'DRAFT' as const,
  system: 'system',
  messages: [{ role: 'user' as const, content: 'content' }],
  mock: '가짜 초안',
};

function connect(service: AiService, events: () => AsyncGenerator<unknown>) {
  const create = vi.fn(async () => events());
  Object.assign(service, { client: { messages: { create } } });
}

const messageStart = {
  type: 'message_start',
  message: { usage: { input_tokens: 10, output_tokens: 1 } },
};
const textDelta = (text: string) => ({
  type: 'content_block_delta',
  delta: { type: 'text_delta', text },
});

describe('AiService.stream', () => {
  it('조각을 차례로 내보내고 전체 글과 남은 횟수로 끝낸다', async () => {
    const { service, consume, restore, create } = setup();
    connect(service, async function* () {
      yield messageStart;
      yield textDelta('저는');
      yield textDelta(' 협업을');
      yield {
        type: 'message_delta',
        delta: { stop_reason: 'end_turn' },
        usage: { output_tokens: 5 },
      };
    });
    const start = await service.stream(streamInput);
    const events: AiStreamEvent[] = [];
    for await (const event of start(new AbortController().signal))
      events.push(event);
    expect(events).toEqual([
      { type: 'delta', text: '저는' },
      { type: 'delta', text: ' 협업을' },
      { type: 'done', text: '저는 협업을', remainingAiQuota: 29 },
    ]);
    expect(consume).toHaveBeenCalledTimes(1);
    expect(restore).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'SUCCESS',
        tokensIn: 10,
        tokensOut: 5,
      }),
    );
  });

  it('중간에 실패하면 AI_UPSTREAM_ERROR를 내고 1회 돌려준다', async () => {
    const { service, restore, create } = setup();
    connect(service, async function* () {
      yield messageStart;
      yield textDelta('저는');
      throw new Error('연결 끊김');
    });
    const start = await service.stream(streamInput);
    const events = start(new AbortController().signal);
    await events.next();
    await expect(events.next()).rejects.toMatchObject({
      extensions: { code: 'AI_UPSTREAM_ERROR' },
    });
    expect(restore).toHaveBeenCalledWith('test', '2026-12-29');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ERROR', errorMessage: 'Error' }),
    );
  });

  it('사용자가 중단하면 횟수를 돌려주지 않고 완료도 알리지 않는다', async () => {
    const { service, restore, create } = setup();
    const controller = new AbortController();
    connect(service, async function* () {
      yield messageStart;
      yield textDelta('저는');
      controller.signal.throwIfAborted();
    });
    const start = await service.stream(streamInput);
    const events = start(controller.signal);
    await events.next();
    controller.abort();
    expect(await events.next()).toEqual({ value: undefined, done: true });
    expect(restore).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ERROR', errorMessage: '사용자 중단' }),
    );
  });
});

describe('AI 이용 동의', () => {
  const cases: { name: string; user: Partial<UserRow> | null }[] = [
    {
      name: '동의한 적이 없으면',
      user: { aiConsentAt: null, aiConsentVersion: null },
    },
    {
      name: '예전 내용에만 동의했으면',
      user: { aiConsentAt: new Date(), aiConsentVersion: 'v0' },
    },
    { name: '회원을 찾을 수 없으면', user: null },
  ];

  it.each(cases)(
    '$name 횟수를 깎지 않고 AI도 부르지 않는다',
    async ({ user }) => {
      const { service, findActiveById, consume, create } = setup();
      findActiveById.mockResolvedValue(user ?? undefined);
      const callClaude = vi.fn();
      Object.assign(service, { client: { messages: { create: callClaude } } });
      const refusal = {
        extensions: { code: 'AI_CONSENT_REQUIRED', requiredVersion: 'v1' },
      };

      await expect(
        service.generate({ ...input, mock: { company: '제스트' } }),
      ).rejects.toMatchObject(refusal);
      await expect(service.stream(streamInput)).rejects.toMatchObject(refusal);
      expect(findActiveById).toHaveBeenCalledWith('test');
      expect(consume).not.toHaveBeenCalled();
      expect(callClaude).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
    },
  );
});
