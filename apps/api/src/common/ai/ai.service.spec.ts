import { z } from 'zod';
import { AiService } from './ai.service.js';

const input = {
  userId: 'test',
  feature: 'JOB_PARSE' as const,
  system: 'system',
  messages: [{ role: 'user' as const, content: 'content' }],
  schema: z.object({ company: z.string().min(1) }),
};

describe('AiService', () => {
  it('테스트 환경에서는 mock을 돌려준다', async () => {
    const mock = { company: '제스트' };
    const result = await new AiService().generate({ ...input, mock });
    expect(result.data).toEqual(mock);
  });

  it('스키마에 맞지 않는 mock은 AI_UPSTREAM_ERROR로 거절한다', async () => {
    await expect(
      new AiService().generate({ ...input, mock: { company: '' } }),
    ).rejects.toMatchObject({ extensions: { code: 'AI_UPSTREAM_ERROR' } });
  });
});
