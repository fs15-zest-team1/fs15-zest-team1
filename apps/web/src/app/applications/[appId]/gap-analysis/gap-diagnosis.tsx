'use client';

import type { JobGapFieldsFragment } from '@/gql/graphql';
import { ChevronDown, CircleCheck, Lightbulb } from 'lucide-react';
import { useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Drawer, DrawerClose } from '@/components/ui/drawer';
import { cn } from '@/lib/cn';

const filters = { ALL: '전체', REQUIRED: '필수', PREFERRED: '우대' };

export function Diagnosis({
  checks,
  titles,
}: {
  titles: ReadonlyMap<string, string>;
  checks: JobGapFieldsFragment['requirementChecks'];
}) {
  const [filter, setFilter] = useState('ALL');
  const visible = checks.filter(
    (item) => filter === 'ALL' || item.requirementType === filter,
  );
  return (
    <section className="min-w-0 rounded-panel border border-line bg-surface-default p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-heading-2">요건별 진단</h2>
        <div
          role="group"
          aria-label="요건 구분"
          className="flex gap-1 rounded-control bg-surface-page p-1"
        >
          {Object.entries(filters).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                'rounded-tight px-3 py-1.5 text-label',
                filter === value
                  ? 'bg-surface-default text-action-primary shadow-sm'
                  : 'text-content-secondary hover:text-content-primary',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {!visible.length && (
        <p
          role="status"
          className="pt-6 text-body-small text-content-secondary"
        >
          해당하는 요건이 없습니다.
        </p>
      )}
      <div className="mt-3 divide-y divide-line">
        {visible.map(
          (
            {
              requirementType,
              requirementText,
              isMet,
              evidenceSummary,
              relatedExperienceId,
              defenseGuide,
            },
            i,
          ) => (
            <article
              key={`${requirementType}-${requirementText}-${i}`}
              className="space-y-2 py-4 last:pb-0"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge size="small">{filters[requirementType]}</Badge>
                <h3 className="min-w-0 flex-1 text-emphasis">
                  {requirementText}
                </h3>
                <Badge
                  size="small"
                  variant={isMet ? 'growth' : 'accent'}
                  icon={isMet ? <CircleCheck /> : undefined}
                >
                  {isMet ? '충족' : '보완 필요'}
                </Badge>
              </div>
              <p className="text-body-small text-content-secondary">
                {evidenceSummary}
              </p>
              {relatedExperienceId && titles.has(relatedExperienceId) && (
                <p className="text-label text-content-secondary">
                  근거 경험 · {titles.get(relatedExperienceId)}
                </p>
              )}
              {defenseGuide && (
                <details className="group rounded-control bg-surface-page">
                  <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-label">
                    <Lightbulb
                      aria-hidden="true"
                      className="size-4 text-brand-accent"
                    />
                    답변 가이드
                    <ChevronDown
                      aria-hidden="true"
                      className="ml-auto size-4 group-open:rotate-180"
                    />
                  </summary>
                  <p className="px-3 pb-3 text-body-small">{defenseGuide}</p>
                </details>
              )}
            </article>
          ),
        )}
      </div>
    </section>
  );
}

export function ExperiencePicker({
  titles,
  onChoose,
}: {
  titles: ReadonlyMap<string, string>;
  onChoose: (ids: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const confirmed = useRef<string[] | null>(null);
  const chosen = selected.filter((id) => titles.has(id));
  return (
    <Drawer
      title="경험 직접 선택"
      description="공고와 관련된 경험을 골라 자소서 작성에 활용하세요. AI 사용 횟수는 차감되지 않습니다."
      trigger={<Button variant="secondary">경험 직접 선택</Button>}
      onOpenChange={(open) => {
        if (!open) setSelected([]);
      }}
      onCloseAutoFocus={(event) => {
        if (!confirmed.current) return;
        event.preventDefault();
        onChoose(confirmed.current);
        confirmed.current = null;
      }}
      actions={
        <>
          <DrawerClose asChild>
            <Button variant="secondary">취소</Button>
          </DrawerClose>
          <DrawerClose asChild>
            <Button
              disabled={!chosen.length}
              onClick={() => {
                confirmed.current = chosen;
              }}
            >
              {chosen.length
                ? `경험 ${chosen.length}개 확인`
                : '경험을 선택하세요'}
            </Button>
          </DrawerClose>
        </>
      }
    >
      <div className="grid gap-4">
        {Array.from(titles, ([id, title]) => (
          <Checkbox
            key={id}
            checked={chosen.includes(id)}
            label={title}
            onChange={(event) =>
              setSelected(
                event.currentTarget.checked
                  ? [...chosen, id]
                  : chosen.filter((item) => item !== id),
              )
            }
          />
        ))}
      </div>
    </Drawer>
  );
}

export function Recommendations({
  items,
  titles,
  onChoose,
}: {
  items: JobGapFieldsFragment['recommendedExperiences'];
  titles: ReadonlyMap<string, string>;
  onChoose?: (ids: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const available = items.filter((item) => titles.has(item.experienceId));
  const chosen = selected.filter((id) =>
    available.some((item) => item.experienceId === id),
  );
  return (
    <section className="min-w-0 rounded-panel border border-line bg-surface-default p-5 md:p-6">
      <h2 className="text-heading-2">추천 경험</h2>
      {!available.length && (
        <p className="pt-4 text-body-small text-content-secondary">
          현재 연결할 수 있는 추천 경험이 없습니다.
        </p>
      )}
      <div className="mt-3 divide-y divide-line">
        {available.map(({ experienceId, matchScore, reason }) => (
          <article key={experienceId} className="space-y-2 py-4">
            <div className="flex items-start justify-between gap-2">
              {onChoose ? (
                <Checkbox
                  checked={chosen.includes(experienceId)}
                  onChange={(e) =>
                    setSelected(
                      e.currentTarget.checked
                        ? [...chosen, experienceId]
                        : chosen.filter((id) => id !== experienceId),
                    )
                  }
                  label={
                    <span className="text-emphasis">
                      {titles.get(experienceId)}
                    </span>
                  }
                />
              ) : (
                <h3 className="text-emphasis">{titles.get(experienceId)}</h3>
              )}
              <Badge variant="growth" className="shrink-0" size="small">
                <span className="sr-only">적합도</span>
                {matchScore}점
              </Badge>
            </div>
            <p className="text-body-small text-content-secondary">{reason}</p>
          </article>
        ))}
      </div>
      {onChoose && available.length > 0 && (
        <Button
          className="mt-2 w-full"
          disabled={!chosen.length}
          onClick={() => onChoose(chosen)}
        >
          {chosen.length
            ? `선택한 경험 ${chosen.length}개 확인`
            : '자소서에 쓸 경험을 선택하세요'}
        </Button>
      )}
    </section>
  );
}
