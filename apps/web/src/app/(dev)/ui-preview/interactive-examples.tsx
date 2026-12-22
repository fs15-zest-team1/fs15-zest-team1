'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';

export function InteractiveExamples() {
  const [pending, setPending] = useState(false);
  const [actions, setActions] = useState(0);
  const [submissions, setSubmissions] = useState(0);
  const [title, setTitle] = useState('');
  const [selected, setSelected] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissions((count) => count + 1);
  }

  return (
    <section className="flex flex-col gap-4 rounded-card border border-line bg-surface-default p-6">
      <h2 className="text-heading-2">입력 및 제출 동작</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormField
          label="경험 제목"
          required
          description="경험을 구분할 수 있는 제목을 입력하세요."
          error={title ? undefined : '경험 제목을 입력하세요.'}
        >
          <Input
            name="experience"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </FormField>
        <Checkbox
          name="selected"
          label="경험 선택"
          checked={selected}
          onChange={(event) => setSelected(event.target.checked)}
        />
        <div className="flex flex-wrap items-center gap-4">
          <Button
            loading={pending}
            loadingLabel="저장 중…"
            onClick={() => {
              setActions((count) => count + 1);
              setPending(true);
            }}
          >
            저장 요청
          </Button>
          <Button variant="secondary" onClick={() => setPending(false)}>
            요청 완료
          </Button>
          <Button type="submit" variant="tertiary">
            폼 제출
          </Button>
        </div>
        <output
          className="text-body-small text-content-secondary"
          aria-live="polite"
        >
          요청 {actions}회 · 제출 {submissions}회 · 선택{' '}
          {selected ? '예' : '아니요'}
        </output>
      </form>
    </section>
  );
}
