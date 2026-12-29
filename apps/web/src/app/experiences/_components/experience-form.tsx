'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import type { ExperienceDraft, ExperienceFormErrors } from '../_lib/types';
import { DateField } from './date-field';
import { StarFields } from './star-fields';

export function ExperienceForm({
  draft,
  errors,
  disabled = false,
  onChange,
}: {
  draft: ExperienceDraft;
  errors: ExperienceFormErrors;
  disabled?: boolean;
  onChange: (patch: Partial<ExperienceDraft>) => void;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <FormField label="경험 제목" required error={errors.title}>
        <Input
          value={draft.title}
          disabled={disabled}
          invalid={Boolean(errors.title)}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </FormField>
      <div className="grid gap-2.5 md:grid-cols-[238px_238px_auto] md:items-end">
        <FormField label="시작일 (선택)" className="w-[238px] max-w-full">
          <DateField
            value={draft.periodStart}
            disabled={disabled}
            onChange={(periodStart) => onChange({ periodStart })}
          />
        </FormField>
        <FormField
          label="종료일 (선택)"
          error={errors.periodEnd}
          className="w-[238px] max-w-full"
        >
          <DateField
            value={draft.isOngoing ? null : draft.periodEnd}
            disabled={disabled || draft.isOngoing}
            invalid={Boolean(errors.periodEnd)}
            onChange={(periodEnd) => onChange({ periodEnd })}
          />
        </FormField>
        <Checkbox
          className="mb-2"
          checked={draft.isOngoing}
          disabled={disabled}
          label="현재 진행 중"
          onChange={(event) =>
            onChange({
              isOngoing: event.target.checked,
              periodEnd: event.target.checked ? null : draft.periodEnd,
            })
          }
        />
      </div>
      <div className="grid gap-2.5 md:grid-cols-2">
        <FormField label="맡은 역할 (선택)">
          <Input
            value={draft.roleTitle}
            disabled={disabled}
            onChange={(event) => onChange({ roleTitle: event.target.value })}
          />
        </FormField>
        <FormField label="활용 기술 (선택)">
          <Input
            value={draft.toolsAndSkillsText}
            disabled={disabled}
            onChange={(event) =>
              onChange({ toolsAndSkillsText: event.target.value })
            }
          />
        </FormField>
      </div>
      <StarFields
        draft={draft}
        errors={errors}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  );
}
