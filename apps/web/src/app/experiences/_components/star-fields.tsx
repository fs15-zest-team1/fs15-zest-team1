'use client';

import { cn } from '@/lib/cn';
import type { ExperienceDraft, ExperienceFormErrors } from '../_lib/types';

const STAR_FIELDS = [
  { key: 'situation', mark: 'S', label: '상황' },
  { key: 'task', mark: 'T', label: '과제' },
  { key: 'action', mark: 'A', label: '행동' },
  { key: 'result', mark: 'R', label: '결과' },
] as const;

export function StarFields({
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
    <div className="flex flex-col gap-2">
      {STAR_FIELDS.map((field) => {
        const error = errors[field.key];
        const fieldId = `star-${field.key}`;
        return (
          <div key={field.key} className="flex flex-col gap-1">
            <label
              htmlFor={fieldId}
              className={cn(
                'flex flex-col gap-1.5 rounded-control border bg-surface-default px-3 py-2.5',
                'focus-within:outline-solid focus-within:outline-2 focus-within:outline-offset-[-2px]',
                error
                  ? 'border-status-negative-strong focus-within:border-status-negative-strong focus-within:outline-status-negative-strong'
                  : 'border-line focus-within:border-focus focus-within:outline-focus',
              )}
            >
              <span className="flex items-center gap-2">
                <span className="inline-flex h-6 w-7 items-center justify-center rounded-control bg-brand-subtle text-label text-brand-subtle-foreground">
                  {field.mark}
                </span>
                <span className="text-emphasis">
                  {field.label}
                  <span className="ml-1 text-status-negative-strong">*</span>
                </span>
              </span>
              <textarea
                id={fieldId}
                required
                rows={2}
                disabled={disabled}
                value={draft[field.key]}
                aria-invalid={Boolean(error) || undefined}
                onChange={(event) =>
                  onChange({ [field.key]: event.target.value })
                }
                className="min-h-11 w-full resize-y bg-transparent text-body-small text-content-primary outline-none disabled:cursor-not-allowed disabled:text-action-disabled-foreground"
              />
            </label>
            {error && (
              <p
                role="alert"
                className="text-body-small text-status-negative-strong"
              >
                {error}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
