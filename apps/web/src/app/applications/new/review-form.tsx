import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Check, FileText, ListChecks } from 'lucide-react';
import {
  roles,
  sections,
  sectionKeys,
  validate,
  type Draft,
} from './job-draft';

type Props = {
  draft: Draft;
  editing?: boolean;
  saving: boolean;
  duplicate?: boolean;
  serverErrors?: Partial<Record<keyof Draft, string>>;
  onChange: (draft: Draft) => void;
  onSave: () => void;
  onBack: () => void;
};
const options = Object.entries(roles).map(([value, label]) => ({
  value,
  label,
}));
const panel =
  'min-w-0 space-y-5 rounded-panel border border-line bg-surface-default p-5 md:p-6';

export function ReviewForm({
  draft,
  onChange,
  onSave,
  onBack,
  editing = false,
  duplicate = false,
  saving,
  serverErrors,
}: Props) {
  const [submitted, setSubmitted] = useState(false);
  const deadlineInput = useRef<HTMLInputElement>(null);
  const [partialDeadline, setPartialDeadline] = useState(false);
  const errors = { ...(submitted ? validate(draft) : {}), ...serverErrors };
  if (submitted && partialDeadline)
    errors.deadline = '날짜와 시간을 모두 입력하거나 마감 일시를 비워 주세요.';
  function update(field: keyof Draft, value: string) {
    onChange({ ...draft, [field]: value });
  }
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (saving) return;
        setSubmitted(true);
        // datetime-local exposes an empty value for both partial and blank inputs.
        const incomplete = deadlineInput.current?.validity.badInput ?? false;
        setPartialDeadline(incomplete);
        if (incomplete || Object.keys(validate(draft)).length) {
          const form = event.currentTarget;
          requestAnimationFrame(() =>
            form.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(),
          );
          return;
        }
        onSave();
      }}
    >
      <fieldset className="min-w-0 space-y-5" disabled={saving}>
        {Object.keys(errors).length > 0 && (
          <InlineFeedback
            variant="error"
            title="필수 항목과 입력 형식을 확인해 주세요."
          />
        )}
        <div className="grid items-start gap-5 xl:grid-cols-[2fr_3fr]">
          <section className={panel}>
            <h2 className="flex items-center gap-2 text-heading-3">
              <FileText size={20} />
              공고 원문
            </h2>
            <FormField label="원문 URL (선택)" error={errors.sourceUrl}>
              <Input
                type="url"
                value={draft.sourceUrl}
                placeholder="https://"
                onChange={(e) => update('sourceUrl', e.target.value)}
              />
            </FormField>
            <FormField
              label="공고 본문"
              required
              error={errors.rawContent}
              description="원문을 수정해도 검수 중인 공고 정보는 유지됩니다."
            >
              <Textarea
                rows={16}
                value={draft.rawContent}
                onChange={(e) => update('rawContent', e.target.value)}
              />
            </FormField>
          </section>
          <section className={panel}>
            <h2 className="flex items-center gap-2 text-heading-3">
              <ListChecks size={20} />
              공고 정보
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="기업명" required error={errors.companyName}>
                <Input
                  value={draft.companyName}
                  onChange={(e) => update('companyName', e.target.value)}
                />
              </FormField>
              <FormField label="포지션" required error={errors.positionTitle}>
                <Input
                  value={draft.positionTitle}
                  onChange={(e) => update('positionTitle', e.target.value)}
                />
              </FormField>
              <FormField label="직군" required error={errors.roleCategory}>
                <Select
                  size="default"
                  value={draft.roleCategory}
                  options={options}
                  onValueChange={(v) => update('roleCategory', v)}
                />
              </FormField>
              <FormField
                label="마감 일시 (선택)"
                description="현재 기기의 시간대를 사용합니다."
                error={errors.deadline}
              >
                <Input
                  ref={deadlineInput}
                  type="datetime-local"
                  value={draft.deadline}
                  onInput={(e) =>
                    setPartialDeadline(e.currentTarget.validity.badInput)
                  }
                  onChange={(e) => update('deadline', e.target.value)}
                />
              </FormField>
            </div>
            <div className="border-t border-line pt-5">
              <h3 className="text-emphasis">업무와 지원 요건</h3>
              <p className="mt-1 text-body-small text-content-secondary">
                한 줄에 한 항목씩 입력해 주세요. 공고에 없는 내용은 비워두세요.
              </p>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {sectionKeys.map((key) => (
                <FormField key={key} label={sections[key]}>
                  <Textarea
                    rows={4}
                    value={draft[key]}
                    onChange={(e) => update(key, e.target.value)}
                  />
                </FormField>
              ))}
            </div>
          </section>
        </div>
        <div className="flex flex-wrap justify-between gap-3">
          <Button type="button" variant="secondary" onClick={onBack}>
            {editing ? '수정 취소' : '입력으로 돌아가기'}
          </Button>
          <Button
            type="submit"
            loading={saving}
            loadingLabel="저장 중…"
            leadingIcon={<Check />}
          >
            {editing
              ? '수정 내용 저장'
              : duplicate
                ? '기존 건 유지하고 새로 등록'
                : '검수 완료 및 저장'}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
