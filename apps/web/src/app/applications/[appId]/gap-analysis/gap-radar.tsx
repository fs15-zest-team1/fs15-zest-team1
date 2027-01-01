import { CompetencyAxisSchema } from '@zest/shared';
import type { JobGapFieldsFragment } from '@/gql/graphql';

type Scores = JobGapFieldsFragment['radarScores'];
const names = {
  PROBLEM_ANALYSIS: ['문제 정의·분석력', '문제 분석'],
  DOMAIN_DESIGN: ['직무 설계·전문성', '직무 전문성'],
  EXECUTION_QUALITY: ['실행력·품질 최적화', '실행·품질'],
  DATA_IMPACT: ['데이터·성과 검증', '성과 검증'],
  COLLAB_COMM: ['협업·커뮤니케이션', '협업·소통'],
  OWNERSHIP_GROWTH: ['주도성·학습 및 성장', '주도·성장'],
} satisfies Record<Scores[number]['axis'], [string, string]>;

function point(index: number, value: number) {
  const angle = (index * Math.PI) / 3;
  return {
    x: 180 + Math.round(Math.sin(angle) * value * 10) / 10,
    y: 130 - Math.round(Math.cos(angle) * value * 10) / 10,
  };
}

function polygon(values: number[]) {
  return values
    .map((value, i) => {
      const { x, y } = point(i, value);
      return `${x},${y}`;
    })
    .join(' ');
}

export function GapRadar({ scores }: { scores: Scores }) {
  const ordered = CompetencyAxisSchema.options.flatMap((axis) =>
    scores.filter((s) => s.axis === axis),
  );
  return (
    <section
      aria-label="역량 비교"
      className="grid items-center gap-5 lg:grid-cols-2 lg:gap-10"
    >
      <figure aria-hidden="true">
        <svg
          viewBox="0 0 360 260"
          className="mx-auto w-full max-w-96"
          fill="none"
        >
          {[25, 50, 75, 100].map((n) => (
            <polygon
              key={n}
              points={polygon(ordered.map(() => n))}
              className="stroke-line-primary"
            />
          ))}
          {ordered.map(({ axis }, i) => {
            const outer = point(i, 100);
            const label = point(i, 119);
            return (
              <g key={axis}>
                <line
                  x1="180"
                  y1="130"
                  x2={outer.x}
                  y2={outer.y}
                  className="stroke-line"
                />
                <text
                  x={label.x}
                  y={label.y + 4}
                  className="fill-content-secondary text-label"
                  textAnchor={i % 3 === 0 ? 'middle' : i < 3 ? 'start' : 'end'}
                >
                  {names[axis][1]}
                </text>
              </g>
            );
          })}
          <polygon
            points={polygon(ordered.map((s) => s.requiredScore))}
            className="fill-brand-accent/5 stroke-brand-accent"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          <polygon
            points={polygon(ordered.map((s) => s.myScore))}
            className="fill-action-primary/15 stroke-action-primary"
            strokeWidth="2.5"
          />
          {ordered.map(({ axis, myScore }, i) => {
            const { x, y } = point(i, myScore);
            return (
              <circle
                key={axis}
                cx={x}
                cy={y}
                r="4"
                className="fill-action-primary stroke-surface-default"
                strokeWidth="1.5"
              />
            );
          })}
        </svg>
      </figure>
      <table className="w-full text-right text-body-small tabular-nums">
        <caption className="sr-only">
          공고와 내 역량 점수 비교, 각 100점 만점
        </caption>
        <thead className="text-label text-content-secondary">
          <tr className="border-b border-line-primary">
            <th scope="col" className="pb-3 text-left">
              6대 역량
            </th>
            <th scope="col" className="pb-3">
              <span className="mr-1 inline-block w-3 align-middle border-t-2 border-dashed border-brand-accent" />
              공고
            </th>
            <th scope="col" className="pb-3">
              <span className="mr-1 inline-block w-3 align-middle border-t-2 border-action-primary" />
              내 점수
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line-subtle">
          {ordered.map(({ axis, requiredScore, myScore }) => (
            <tr key={axis}>
              <th scope="row" className="py-2 text-left font-medium">
                {names[axis][0]}
              </th>
              {requiredScore === 0 ? (
                <td colSpan={2} className="text-content-secondary">
                  해당 없음
                </td>
              ) : (
                <>
                  <td className="text-content-secondary">{requiredScore}</td>
                  <td className="font-bold text-action-primary">
                    {myScore}
                    {myScore === 0 && (
                      <span className="block text-caption text-content-secondary">
                        근거 부족
                      </span>
                    )}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
