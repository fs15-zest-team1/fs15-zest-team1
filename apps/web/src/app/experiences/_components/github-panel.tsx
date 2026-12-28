'use client';

import { ChevronRight } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Input } from '@/components/ui/input';
import { buildNewExperienceHref } from '../_lib/format';
import {
  GITHUB_REVIEW_DRAFT,
  MOCK_GITHUB_ID,
  MOCK_GITHUB_URL,
} from '../_lib/mock-data';
import { parseGithubPreview, parseLoginMode } from '../_lib/preview';
import { useExperienceStore } from '../_lib/store';

export function GithubPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preview = parseGithubPreview(searchParams.get('github'));
  const loginMode = parseLoginMode(searchParams.get('login'));
  const { draft, findBySourceUrl, setDraft } = useExperienceStore();
  const draftGithubUrl =
    draft?.sourceType === 'GITHUB' && draft.sourceUrl ? draft.sourceUrl : null;
  const initialUrl = draftGithubUrl ?? MOCK_GITHUB_URL;
  const [url, setUrl] = useState(initialUrl);
  const [githubId, setGithubId] = useState(MOCK_GITHUB_ID);
  const [githubIdError, setGithubIdError] = useState<string | null>(null);
  const [status, setStatus] = useState(preview);
  const [duplicateOpen, setDuplicateOpen] = useState(
    preview === 'duplicate' && !draft?.githubDuplicate,
  );
  const [keptDuplicate, setKeptDuplicate] = useState(
    Boolean(draft?.sourceType === 'GITHUB' && draft.githubDuplicate),
  );
  const [extractedUrl, setExtractedUrl] = useState(
    draftGithubUrl ??
      (preview === 'success' || preview === 'duplicate' || preview === 'error'
        ? MOCK_GITHUB_URL
        : null),
  );
  const existingResult = findBySourceUrl(extractedUrl ?? url);
  const existingExperienceId =
    existingResult &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      existingResult.id,
    )
      ? existingResult.id
      : null;

  const githubReadOnly = loginMode === 'github';

  const helper = githubReadOnly
    ? 'GitHub 로그인으로 본인 계정이 확인되었어요.'
    : '입력한 GitHub ID 기준이며, 본인 계정 확인은 되지 않았어요.';

  const showResult =
    status === 'success' || status === 'duplicate' || keptDuplicate;

  const resultTitle = useMemo(() => {
    if (status === 'error') return '지금 저장소에 접근할 수 없어요';
    return '추출 결과';
  }, [status]);

  function extract() {
    if (!githubId.trim()) {
      setGithubIdError('GitHub ID를 입력해 주세요.');
      return;
    }
    setGithubIdError(null);
    if (!url.trim()) return;
    const value = url.trim().toLowerCase();
    if (value.includes('error')) {
      setStatus('error');
      return;
    }
    if (value.includes('empty')) {
      setStatus('empty');
      return;
    }
    setDraft(null);
    const nextUrl = url.trim();
    if (value.includes('duplicate') || findBySourceUrl(nextUrl)) {
      setExtractedUrl(nextUrl);
      setStatus('duplicate');
      setDuplicateOpen(true);
      return;
    }
    setExtractedUrl(nextUrl);
    setKeptDuplicate(false);
    setStatus('success');
  }

  function continueReview(duplicate: boolean) {
    // A remaining draft means no new extraction happened on this screen.
    const reviewUrl = (
      (draft?.sourceType === 'GITHUB' && draft.sourceUrl) ||
      extractedUrl ||
      MOCK_GITHUB_URL
    ).trim();
    setDraft(
      draft?.sourceType === 'GITHUB'
        ? {
            ...draft,
            githubDuplicate: duplicate,
            sourceUrl: reviewUrl,
          }
        : {
            ...GITHUB_REVIEW_DRAFT,
            githubDuplicate: duplicate,
            sourceUrl: reviewUrl,
          },
    );
    router.push(
      buildNewExperienceHref(searchParams, {
        method: 'github',
        review: '1',
      }),
    );
  }

  function goMethod(method: 'manual' | 'interview') {
    router.push(buildNewExperienceHref(searchParams, { method, review: null }));
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="GitHub 경험 추출"
        description="공개 저장소의 본인 활동을 찾아 STAR 초안을 만들어요."
        descriptionSize="small"
      />
      <div className="h-px bg-line" />
      <div className="flex flex-col gap-6 lg:flex-row">
        <section className="w-full max-w-[388px] space-y-3 rounded-card bg-surface-page p-4">
          <h2 className="text-heading-3">저장소와 계정</h2>
          <FormField label="공개 저장소 URL">
            <Input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </FormField>
          <FormField
            label={
              githubReadOnly ? '본인 GitHub ID (읽기 전용)' : '본인 GitHub ID'
            }
            description={helper}
            error={githubIdError ?? undefined}
          >
            <Input
              value={githubId}
              readOnly={githubReadOnly}
              invalid={Boolean(githubIdError)}
              onChange={(event) => {
                setGithubId(event.target.value);
                if (githubIdError) setGithubIdError(null);
              }}
            />
          </FormField>
          <div className="flex flex-col items-start gap-2">
            <Button
              variant={showResult ? 'secondary' : 'primary'}
              onClick={extract}
            >
              {status === 'input' ? '추출하기' : '다시 추출'}
            </Button>
            <button
              type="button"
              className="text-caption text-content-secondary"
              onClick={() =>
                router.push(
                  buildNewExperienceHref(searchParams, {
                    method: 'github',
                    github: status,
                    login: loginMode === 'github' ? 'google' : 'github',
                  }),
                )
              }
            >
              {loginMode === 'github'
                ? 'Google 로그인 화면 보기'
                : 'GitHub 로그인 화면 보기'}
            </button>
          </div>
        </section>
        <section className="min-w-0 flex-1 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-heading-2">{resultTitle}</h2>
            {showResult && (
              <Button
                onClick={() =>
                  continueReview(keptDuplicate || status === 'duplicate')
                }
              >
                검수 계속
              </Button>
            )}
          </div>
          {status === 'input' && (
            <p className="text-body-small text-content-secondary">
              저장소를 입력하고 추출하면 개인 PR·이슈를 바탕으로 검수할 수
              있어요.
            </p>
          )}
          {status === 'error' && (
            <>
              <InlineFeedback
                variant="warning"
                title="공개 여부와 URL을 확인한 뒤 다시 시도해 주세요."
                description="URL과 GitHub ID는 유지했어요. 가장 최근 추출 결과도 검수할 수 있어요."
              />
              <div className="flex items-center justify-between rounded-card border border-line px-4 py-3">
                <div>
                  <p className="text-label">이전 추출 결과</p>
                  <p className="text-body-small text-content-secondary">
                    API 오류 처리 통합 · PR #24 / 요청 실패 시 폼 입력 유지
                  </p>
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-label"
                  onClick={() => continueReview(false)}
                >
                  이전 결과 검수
                  <ChevronRight aria-hidden="true" className="size-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => goMethod('interview')}
                >
                  AI STAR 인터뷰
                </Button>
                <Button variant="secondary" onClick={() => goMethod('manual')}>
                  직접 작성
                </Button>
              </div>
            </>
          )}
          {status === 'empty' && (
            <EmptyState
              layout="compact"
              title="이 저장소에서 개인 활동을 찾지 못했어요"
              description="입력값은 유지했어요. AI STAR 인터뷰나 직접 작성으로 이어서 등록할 수 있어요."
              actions={
                <>
                  <Button
                    variant="secondary"
                    onClick={() => goMethod('interview')}
                  >
                    AI STAR 인터뷰
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => goMethod('manual')}
                  >
                    직접 작성
                  </Button>
                </>
              }
            />
          )}
          {showResult && (
            <>
              {(keptDuplicate || status === 'duplicate') && (
                <InlineFeedback
                  title="이미 저장한 경험이 있어요."
                  actions={
                    existingExperienceId ? (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          router.push(
                            `/experiences/${existingExperienceId}/edit`,
                          )
                        }
                      >
                        기존 경험 보기
                      </Button>
                    ) : undefined
                  }
                />
              )}
              <div className="space-y-2 rounded-card bg-surface-page p-3.5">
                <p className="text-emphasis">API 오류 처리 통합</p>
                <p className="text-body-small">
                  요청이 실패해도 입력이 유지되도록 공통 처리 흐름을 정리했어요.
                  다음 단계에서 STAR별 내용을 검수할 수 있어요.
                </p>
                <div className="flex flex-wrap gap-2">
                  {['React', 'TypeScript', 'API 연동', '오류 처리'].map(
                    (label) => (
                      <Badge key={label}>{label}</Badge>
                    ),
                  )}
                </div>
              </div>
              <div className="grid gap-3.5 md:grid-cols-[1.3fr_1fr]">
                <div className="space-y-2.5 rounded-card border border-line p-3.5">
                  <h3 className="text-heading-3">확인된 개인 활동</h3>
                  <p className="text-label">PR #24 · 오류 처리 흐름 통합</p>
                  <p className="text-label">이슈 #18 · 입력 복구 검토</p>
                  <p className="inline-flex items-center gap-1 text-label">
                    원본 근거 보기
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </p>
                </div>
                <div className="space-y-2.5 rounded-card border border-line p-3.5">
                  <h3 className="text-heading-3">팀 프로젝트 맥락</h3>
                  <p className="text-body-small text-content-secondary">
                    팀은 입력 흐름의 안정성을 높이는 작업을 진행했어요. 팀
                    작업은 개인 기여와 구분해 보여 줍니다.
                  </p>
                </div>
              </div>
              <p className="text-body-small text-content-secondary">
                추출 내용은 검수 후에 개인 경험으로 저장돼요.
              </p>
            </>
          )}
        </section>
      </div>
      <Dialog
        trigger={<span className="hidden" />}
        open={duplicateOpen}
        onOpenChange={setDuplicateOpen}
        title="이미 저장한 경험이 있어요"
        description="이 저장소로 저장한 경험을 확인하거나, 추출한 내용을 이어서 검수할 수 있어요."
        actions={
          <>
            {existingExperienceId && (
              <Button
                variant="secondary"
                onClick={() => {
                  setDuplicateOpen(false);
                  router.push(`/experiences/${existingExperienceId}/edit`);
                }}
              >
                기존 경험 보기
              </Button>
            )}
            <DialogClose asChild>
              <Button
                onClick={() => {
                  setKeptDuplicate(true);
                  setStatus('success');
                }}
              >
                그래도 검수하기
              </Button>
            </DialogClose>
          </>
        }
      />
    </div>
  );
}
