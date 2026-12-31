import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { analysisInputHash } from './gap-analysis.js';

const updatedAt = new Date('2026-12-01T13:20:15.123+09:00');
const input = {
  experiences: [
    {
      id: 'b',
      updatedAt,
      tags: [
        { tag: { id: 't2', axis: 'DOMAIN_DESIGN' } },
        { tag: { id: 't1', axis: 'DATA_IMPACT' } },
      ],
    },
    {
      id: 'a',
      updatedAt,
      tags: [{ tag: { id: 't2', axis: 'DOMAIN_DESIGN' } }],
    },
  ],
  certifications: [
    { id: 'd', updatedAt },
    { id: 'c', updatedAt },
  ],
  job: { updatedAt },
} satisfies Parameters<typeof analysisInputHash>[0];

describe('갭 분석 입력 해시', () => {
  it('계약 순서와 UTC 밀리초를 고정하고 경험별 태그 매핑 수를 보존한다', () => {
    const time = '2026-12-01T04:20:15.123Z';
    const bytes = JSON.stringify({
      experiences: [
        ['a', time],
        ['b', time],
      ],
      expTags: [
        ['t1', 'DATA_IMPACT'],
        ['t2', 'DOMAIN_DESIGN'],
        ['t2', 'DOMAIN_DESIGN'],
      ],
      certifications: [
        ['c', time],
        ['d', time],
      ],
      jobPostingUpdatedAt: time,
    });
    expect(analysisInputHash(input)).toBe(
      createHash('sha256').update(bytes).digest('hex'),
    );
  });

  it('조회 순서와 무관하며 입력 배열을 수정하지 않는다', () => {
    const before = structuredClone(input);
    expect(analysisInputHash(input)).toBe(
      analysisInputHash({
        ...input,
        experiences: [...input.experiences].reverse().map((row) => ({
          ...row,
          tags: [...row.tags].reverse(),
        })),
        certifications: [...input.certifications].reverse(),
      }),
    );
    expect(input).toEqual(before);
  });

  it('스펙, 공고, 경험, 태그 매핑 중 하나만 바뀌어도 결과가 달라진다', () => {
    const changed = new Date(updatedAt.getTime() + 1);
    for (const change of [
      { certifications: [] },
      { job: { updatedAt: changed } },
      {
        experiences: [
          { ...input.experiences[0], updatedAt: changed },
          input.experiences[1],
        ],
      },
      {
        experiences: [
          input.experiences[0],
          { ...input.experiences[1], tags: [] },
        ],
      },
    ]) {
      expect(analysisInputHash({ ...input, ...change })).not.toBe(
        analysisInputHash(input),
      );
    }
  });
});
