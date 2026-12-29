import { z } from 'zod';
import { AiQuotaService } from './ai-quota.service.js';
import { AiService } from './ai.service.js';
import { AiUsageRepository } from './ai-usage.repository.js';

const input = {
  userId: 'test',
  feature: 'JOB_PARSE' as const,
  system: 'system',
  messages: [{ role: 'user' as const, content: 'content' }],
  schema: z.object({ company: z.string().min(1) }),
};

function setup() {
  const consume = vi.fn(async () => ({ date: '2026-12-29', remaining: 29 }));
  const restore = vi.fn(async () => {});
  const create = vi.fn(async () => {});
  const service = new AiService(
    { consume, restore } as unknown as AiQuotaService,
    { create } as unknown as AiUsageRepository,
  );
  return { service, consume, restore };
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
