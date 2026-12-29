'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { JobContentInput } from './job-content-input';
import { ReviewForm } from './review-form';
import {
  emptyDraft,
  reviewedJob,
  roles,
  toDraft,
  type Draft,
} from './job-draft';
import { CreateJob, ExtractJobUrl, ParseJob } from './job-operations';
import { useReviewExit } from './use-review-exit';
import { jobError } from './job-errors';

export function JobRegistration() {
  const cache = useQueryClient();
  const [draft, setDraft] = useState<Draft>();
  const [notice, setNotice] = useState('');
  const [hint, setHint] = useState<{ url: string; id: string }>();
  const [saved, setSaved] = useState<{
    job: ReturnType<typeof reviewedJob>;
    id: string;
  }>();
  const [version, setVersion] = useState(0);
  const initialRequestId = useRef('');
  const requestIds = useRef(new Map<string, string>());
  const [consentRequest, setConsentRequest] = useState<{
    text: string;
    url?: string;
  }>();
  const started = useRef(false);
  const heading = useRef<HTMLDivElement>(null);
  function top() {
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.closest('main')?.scrollTo(0, 0);
    });
  }
  function begin(value: Draft, message = '') {
    initialRequestId.current = crypto.randomUUID();
    requestIds.current.clear();
    setDraft(value);
    setNotice(message);
    top();
  }
  const parsing = useMutation({
    retry: false,
    mutationFn: ({ text, url }: { text: string; url?: string }) =>
      graphqlClient.request(ParseJob, { rawContent: text, sourceUrl: url }),
    onSuccess: ({ parseJobPosting: result }, { text, url }) => {
      setHint(
        result.existingApplicationId && url
          ? { id: result.existingApplicationId, url }
          : undefined,
      );
      const fields = toDraft(result.draft, text, url);
      begin(
        fields,
        !fields.companyName || !fields.positionTitle
          ? '원문과 비교해 기업명과 포지션을 직접 확인해 주세요.'
          : '',
      );
    },
    onError: (error, { text, url }) => {
      const { code, message } = jobError(
        error,
        '분석하지 못했어요. 직접 입력하거나 원문으로 돌아가 다시 시도해 주세요.',
      );
      if (code === 'AI_CONSENT_REQUIRED') {
        setConsentRequest({ text, url });
        return;
      }
      begin(emptyDraft(text, url), message);
    },
  });
  const saving = useMutation({
    retry: false,
    mutationFn: async (value: Draft) => {
      const job = reviewedJob(value);
      // An interrupted response may have committed. Retry the same normalized
      // payload with the same key, even after an edit and undo.
      const payload = JSON.stringify(job);
      const requestId =
        requestIds.current.get(payload) ??
        (requestIds.current.size === 0
          ? initialRequestId.current
          : crypto.randomUUID());
      requestIds.current.set(payload, requestId);
      const { createJobPosting } = await graphqlClient.request(CreateJob, {
        input: { ...job, clientRequestId: requestId },
      });
      return { job, id: createJobPosting.id };
    },
    onSuccess: (result) => {
      requestIds.current.clear();
      setSaved(result);
      setDraft(undefined);
      setNotice('');
      setHint(undefined);
      void cache.invalidateQueries({ queryKey: queryKeys.applications });
    },
    onSettled: () => {
      started.current = false;
      top();
    },
  });
  const exit = useReviewExit(
    !!draft,
    () => {
      requestIds.current.clear();
      setDraft(undefined);
      saving.reset();
      setNotice('');
      top();
    },
    saving.isPending,
  );
  const failure = saving.error
    ? jobError(
        saving.error,
        '저장 결과를 확인하지 못했어요. 내용은 그대로 두고 다시 저장해 주세요.',
      )
    : undefined;
  const duplicate =
    hint && hint.url === draft?.sourceUrl.trim() ? hint.id : undefined;
  const existingId = failure?.existingId ?? duplicate;
  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-6">
      <div ref={heading} tabIndex={-1} className="outline-none">
        <PageHeader
          title={saved ? '검수 완료' : draft ? '공고 검수' : '공고 등록'}
          description={
            saved
              ? '지원함에 공고를 등록했어요.'
              : draft
                ? '원문과 비교해 누락되거나 잘못된 정보를 수정해 주세요.'
                : '채용 공고를 불러오거나 본문을 직접 입력해 주세요.'
          }
        />
      </div>
      {!saved && (
        <div
          hidden={!!draft}
          className="mx-auto max-w-3xl rounded-panel border border-line bg-surface-default p-5 md:p-7"
        >
          <fieldset disabled={parsing.isPending} className="min-w-0">
            <JobContentInput
              key={version}
              parsing={parsing.isPending}
              extractText={async (url) => {
                setHint(undefined);
                const { extractJobPostingUrl: result } =
                  await graphqlClient.request(ExtractJobUrl, { url });
                if (result.existingApplicationId)
                  setHint({ url, id: result.existingApplicationId });
                return result.extractedText;
              }}
              existing={hint}
              onManual={(text, url) => begin(emptyDraft(text, url))}
              onContinue={(text, url) => parsing.mutate({ text, url })}
            />
          </fieldset>
          {parsing.isPending && <p role="status">공고를 분석하고 있습니다…</p>}
        </div>
      )}
      <Dialog
        open={!!consentRequest}
        onOpenChange={(open) => {
          if (!open) setConsentRequest(undefined);
        }}
        trigger={
          <button type="button" hidden>
            AI 이용 동의 안내
          </button>
        }
        title="최신 AI 이용 동의가 필요해요"
        description="공고 본문을 외부 AI에 보내려면 계정에 최신 동의가 등록되어 있어야 해요. 지금은 이 화면에서 동의를 등록할 수 없어요."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                if (!consentRequest) return;
                setConsentRequest(undefined);
                parsing.mutate(consentRequest);
              }}
            >
              동의 상태 다시 확인하고 분석
            </Button>
            <Button
              onClick={() => {
                if (!consentRequest) return;
                setConsentRequest(undefined);
                begin(emptyDraft(consentRequest.text, consentRequest.url));
              }}
            >
              직접 입력하기
            </Button>
          </>
        }
      >
        <p>
          입력한 본문과 URL은 그대로 유지됩니다. 직접 입력하면 외부 AI로
          전송되지 않아요.
        </p>
      </Dialog>
      {notice && <InlineFeedback variant="warning" title={notice} />}
      {failure && <InlineFeedback variant="error" title={failure.message} />}
      {draft && existingId && (
        <InlineFeedback
          variant="warning"
          title={
            failure?.existingId
              ? '먼저 등록된 지원 건이 있어요.'
              : '같은 URL로 등록한 공고가 있어요.'
          }
          description="새로 등록해도 기존 지원 건과 일정은 유지됩니다."
          actions={
            <Link
              className="text-label underline"
              href={`/applications/${existingId}`}
            >
              기존 지원 건 보기
            </Link>
          }
        />
      )}
      {draft && (
        <ReviewForm
          draft={draft}
          saving={saving.isPending}
          duplicate={!!duplicate}
          serverErrors={failure?.fieldErrors}
          onChange={(value) => {
            if (saving.isError) saving.reset();
            setDraft(value);
          }}
          onSave={() => {
            if (started.current) return;
            started.current = true;
            saving.mutate(draft);
          }}
          onBack={exit.ask}
        />
      )}
      {saved && (
        <section className="mx-auto max-w-2xl space-y-4 rounded-panel border border-line p-6">
          <h2 className="flex items-center gap-2 text-heading-2 wrap-anywhere">
            <CheckCircle2 className="shrink-0 text-growth-foreground" />
            {saved.job.companyName} · {saved.job.positionTitle}
          </h2>
          <p>
            {roles[saved.job.roleCategory]} ·{' '}
            {saved.job.deadlineAt
              ? new Date(saved.job.deadlineAt).toLocaleString('ko-KR') + ' 마감'
              : '마감일 미정'}
          </p>
          {saved.job.deadlineAt && (
            <p className="text-body-small text-content-secondary">
              전형 일정에 서류 마감을 추가했어요.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <Link
              className="text-label underline"
              href={`/applications/${saved.id}`}
            >
              지원 건 보기
            </Link>
            <Link
              className="text-label underline"
              href={`/applications/${saved.id}/job`}
            >
              공고 상세 보기
            </Link>
            <Button
              variant="secondary"
              trailingIcon={<ArrowRight />}
              onClick={() => {
                setSaved(undefined);
                saving.reset();
                setVersion((v) => v + 1);
                top();
              }}
            >
              다른 공고 등록
            </Button>
          </div>
        </section>
      )}
      {exit.dialog}
    </div>
  );
}
