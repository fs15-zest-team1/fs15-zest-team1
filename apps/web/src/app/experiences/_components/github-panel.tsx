'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose } from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Input } from '@/components/ui/input';
import {
  AiConsentDeclinedError,
  useWithAiConsent,
} from '@/components/ai-consent';
import { useMe } from '@/features/account/use-me';
import { TagFieldsFragment } from '@/features/experience/fragments';
import { errorCode, failureMessage, fieldErrors } from '@/lib/graphql-error';
import { ExtractGithubExperienceMutation } from '@/features/experience/mutations';
import { TagsQuery } from '@/features/experience/queries';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import type { ExtractGithubExperienceMutation as ExtractGithubExperienceResult } from '@/gql/graphql';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { buildNewExperienceHref } from '../_lib/format';
import { EMPTY_DRAFT } from '../_lib/mock-data';
import { useExperienceStore } from '../_lib/store';
import type { ExperienceDraft } from '../_lib/types';
import {
  UnsavedGuard,
  useLeave,
  useRequestLeave,
} from '@/components/unsaved-guard';
type ExtractPayload = ExtractGithubExperienceResult['extractGithubExperience'];

type GithubResult = {
  draft: ExperienceDraft;
  tags: { id: string; name: string }[];
};

function payloadToResult(payload: ExtractPayload): GithubResult {
  const suggestedTagIds = payload.suggestedTags.map(
    (tag) => readFragment(TagFieldsFragment, tag).id,
  );
  return {
    tags: payload.suggestedTags.map((tag) => {
      const fields = readFragment(TagFieldsFragment, tag);
      return { id: fields.id, name: fields.name };
    }),
    draft: {
      ...EMPTY_DRAFT,
      title: payload.draft.title,
      roleTitle: payload.draft.roleTitle ?? '',
      toolsAndSkillsText: payload.draft.toolsAndSkills.join(', '),
      situation: payload.draft.situation,
      task: payload.draft.task,
      action: payload.draft.action,
      result: payload.draft.result,
      sourceType: 'GITHUB',
      sourceUrl: payload.sourceUrl,
      tagIds: suggestedTagIds,
      aiSuggestedTagIds: suggestedTagIds,
      githubDuplicate: payload.isDuplicateRepo,
      extractionToken: payload.extractionToken,
      githubAuthor: payload.sourceMetadata.githubAuthor,
      isVerifiedOwner: Boolean(payload.sourceMetadata.isVerifiedOwner),
      analyzedPrCount: payload.sourceMetadata.analyzedPrCount,
      analyzedIssueCount: payload.sourceMetadata.analyzedIssueCount,
      existingExperienceId: payload.existingExperienceId,
    },
  };
}

function draftToResult(draft: ExperienceDraft): GithubResult | null {
  if (draft.sourceType !== 'GITHUB' || !draft.extractionToken) return null;
  return {
    draft,
    tags: [],
  };
}

function extractErrorTitle(code: unknown) {
  if (code === 'VALIDATION_ERROR') return '입력값을 확인해 주세요';
  if (code === 'AI_QUOTA_EXCEEDED') {
    return '오늘의 AI 이용 한도를 모두 사용했어요';
  }
  if (code === 'AI_UPSTREAM_ERROR') return '경험 초안을 만들지 못했어요';
  if (code === 'GITHUB_ACCESS_DENIED') {
    return '지금 저장소에 접근할 수 없어요';
  }
  return '경험을 추출하지 못했어요';
}

export function GithubPanel() {
  const searchParams = useSearchParams();
  const session = searchParams.get('session');
  const { draft, draftSession } = useExperienceStore();
  const { me } = useMe();
  const githubLogin = me?.oauthAccount?.provider === 'GITHUB';
  const defaultGithubId = githubLogin
    ? (me?.oauthAccount?.providerUsername?.trim() ?? '')
    : (me?.githubUsername?.trim() ?? '');
  const restoredDraft =
    draft?.sourceType === 'GITHUB' &&
    Boolean(session) &&
    draftSession === session
      ? draft
      : null;
  const [url, setUrl] = useState(restoredDraft?.sourceUrl ?? '');
  const [githubId, setGithubId] = useState(restoredDraft?.githubAuthor ?? '');
  const [githubIdTouched, setGithubIdTouched] = useState(false);
  const [result, setResult] = useState<GithubResult | null>(
    restoredDraft ? draftToResult(restoredDraft) : null,
  );
  const githubIdDirty =
    githubIdTouched && !githubLogin && githubId.trim() !== defaultGithubId;
  const dirty = Boolean(url.trim() || githubIdDirty || result);

  return (
    <UnsavedGuard dirty={dirty}>
      <GithubPanelContent
        url={url}
        githubId={githubId}
        result={result}
        restored={Boolean(restoredDraft)}
        onUrlChange={setUrl}
        onGithubIdChange={(value) => {
          setGithubIdTouched(true);
          setGithubId(value);
        }}
        onGithubIdPrefill={setGithubId}
        onResultChange={setResult}
        searchParams={searchParams}
        session={session}
      />
    </UnsavedGuard>
  );
}

function GithubPanelContent({
  url,
  githubId,
  result,
  restored,
  onUrlChange,
  onGithubIdChange,
  onGithubIdPrefill,
  onResultChange,
  searchParams,
  session,
}: {
  url: string;
  githubId: string;
  result: GithubResult | null;
  restored: boolean;
  onUrlChange: (value: string) => void;
  onGithubIdChange: (value: string) => void;
  onGithubIdPrefill: (value: string) => void;
  onResultChange: (value: GithubResult | null) => void;
  searchParams: ReturnType<typeof useSearchParams>;
  session: string | null;
}) {
  const leave = useLeave();
  const requestLeave = useRequestLeave();
  const withAiConsent = useWithAiConsent();
  const { setDraft } = useExperienceStore();
  const { me, isPending } = useMe();
  const githubLogin = me?.oauthAccount?.provider === 'GITHUB';
  const verifiedId = me?.oauthAccount?.providerUsername?.trim() ?? '';
  const [githubIdError, setGithubIdError] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractErrorCode, setExtractErrorCode] = useState<unknown>(null);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [keptDuplicate, setKeptDuplicate] = useState(
    Boolean(result?.draft.githubDuplicate),
  );
  const prefilledRef = useRef(Boolean(githubId) || restored);
  const needsTagCatalog = Boolean(
    result && result.tags.length === 0 && result.draft.tagIds.length > 0,
  );
  const { data: tagsData } = useQuery({
    queryKey: [...queryKeys.tags, { onlyActive: false }],
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: TagsQuery,
        variables: { onlyActive: false },
        signal,
      }),
    enabled: needsTagCatalog,
  });
  const displayedTags = useMemo(() => {
    if (!result) return [];
    if (result.tags.length > 0) return result.tags;
    const catalog = (tagsData?.tags ?? []).map((tag) => {
      const fields = readFragment(TagFieldsFragment, tag);
      return { id: fields.id, name: fields.name };
    });
    return result.draft.tagIds.flatMap((id) => {
      const tag = catalog.find((item) => item.id === id);
      return tag ? [tag] : [];
    });
  }, [result, tagsData]);

  useEffect(() => {
    if (!me) return;
    if (githubLogin) {
      onGithubIdPrefill(verifiedId);
      return;
    }
    if (prefilledRef.current || githubId) return;
    if (me.githubUsername) {
      prefilledRef.current = true;
      onGithubIdPrefill(me.githubUsername);
    }
  }, [githubId, githubLogin, me, onGithubIdPrefill, verifiedId]);

  const extractMutation = useMutation({
    mutationFn: (input: { repoUrl: string; githubUsername?: string }) =>
      withAiConsent(() =>
        graphqlClient.request(ExtractGithubExperienceMutation, { input }),
      ),
  });
  const extracting = extractMutation.isPending;

  const helper = githubLogin
    ? 'GitHub 로그인으로 본인 계정이 확인되었어요.'
    : '입력한 GitHub ID 기준이며, 본인 계정 확인은 되지 않았어요.';

  const existingExperienceId = result?.draft.existingExperienceId ?? null;
  const showDuplicate = Boolean(
    result && (keptDuplicate || result.draft.githubDuplicate),
  );
  const quotaExceeded = extractErrorCode === 'AI_QUOTA_EXCEEDED';

  const resultTitle = extractError
    ? extractErrorTitle(extractErrorCode)
    : '추출 결과';

  const activitySummary = useMemo(() => {
    if (!result) return '';
    const pr = result.draft.analyzedPrCount ?? 0;
    const issue = result.draft.analyzedIssueCount ?? 0;
    return `확인한 개인 PR ${pr}건 · 이슈 ${issue}건`;
  }, [result]);

  async function extract() {
    if (!url.trim()) {
      setUrlError('공개 저장소 URL을 입력해 주세요.');
      return;
    }
    if (!githubLogin && !githubId.trim()) {
      setGithubIdError('GitHub ID를 입력해 주세요.');
      return;
    }
    setUrlError(null);
    setGithubIdError(null);
    setExtractError(null);
    setExtractErrorCode(null);

    try {
      const response = await extractMutation.mutateAsync({
        repoUrl: url.trim(),
        ...(githubLogin ? {} : { githubUsername: githubId.trim() }),
      });
      const next = payloadToResult(response.extractGithubExperience);
      onUrlChange(next.draft.sourceUrl ?? url.trim());
      onResultChange(next);
      setKeptDuplicate(false);
      setDuplicateOpen(next.draft.githubDuplicate);
    } catch (error) {
      if (error instanceof AiConsentDeclinedError) {
        if (error.wantsManual)
          leave(
            buildNewExperienceHref(searchParams, {
              method: 'manual',
              review: null,
            }),
          );
        return;
      }
      const code = errorCode(error);
      const fields = fieldErrors(error);
      if (fields.githubUsername) setGithubIdError(fields.githubUsername);
      if (fields.repoUrl) setUrlError(fields.repoUrl);
      setExtractErrorCode(code);
      setExtractError(
        code === 'AI_QUOTA_EXCEEDED'
          ? failureMessage(
              error,
              '오늘 사용할 수 있는 AI 횟수를 모두 썼어요. 입력값은 유지했어요.',
            )
          : failureMessage(
              error,
              '저장소에서 경험을 추출하지 못했어요. 입력값은 유지했어요.',
            ),
      );
    }
  }

  function continueReview(duplicate: boolean) {
    if (!result || extracting) return;
    const nextSession = session || crypto.randomUUID();
    const nextDraft = {
      ...result.draft,
      githubDuplicate: duplicate,
    };
    setDraft(nextDraft, nextSession);
    leave(
      buildNewExperienceHref(searchParams, {
        session: nextSession,
        method: 'github',
        review: '1',
      }),
    );
  }

  function goMethod(method: 'manual' | 'interview') {
    requestLeave(
      buildNewExperienceHref(searchParams, { method, review: null }),
    );
  }

  function openExistingExperience() {
    if (!existingExperienceId) return;
    setDuplicateOpen(false);
    requestLeave(`/experiences/${existingExperienceId}/edit`);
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
          <FormField label="공개 저장소 URL" error={urlError ?? undefined}>
            <Input
              value={url}
              invalid={Boolean(urlError)}
              disabled={extracting}
              onChange={(event) => {
                onUrlChange(event.target.value);
                if (urlError) setUrlError(null);
              }}
            />
          </FormField>
          <FormField
            label={
              githubLogin ? '본인 GitHub ID (읽기 전용)' : '본인 GitHub ID'
            }
            description={isPending ? '로그인 정보를 확인하고 있어요.' : helper}
            error={githubIdError ?? undefined}
          >
            <Input
              value={githubLogin ? verifiedId || githubId : githubId}
              readOnly={githubLogin}
              disabled={extracting}
              invalid={Boolean(githubIdError)}
              onChange={(event) => {
                onGithubIdChange(event.target.value);
                if (githubIdError) setGithubIdError(null);
              }}
            />
          </FormField>
          <Button
            variant={result ? 'secondary' : 'primary'}
            onClick={() => void extract()}
            loading={extracting}
            disabled={isPending || extracting}
          >
            {result || extractError ? '다시 추출' : '추출하기'}
          </Button>
        </section>
        <section className="min-w-0 flex-1 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-heading-2">{resultTitle}</h2>
            {result && !extractError && (
              <Button
                disabled={extracting}
                onClick={() =>
                  continueReview(keptDuplicate || result.draft.githubDuplicate)
                }
              >
                검수 계속
              </Button>
            )}
          </div>
          {!result && !extractError && (
            <p className="text-body-small text-content-secondary">
              저장소를 입력하고 추출하면 개인 PR·이슈를 바탕으로 검수할 수
              있어요.
            </p>
          )}
          {extractError && (
            <>
              <InlineFeedback
                variant="warning"
                title={extractErrorTitle(extractErrorCode)}
                description={
                  quotaExceeded
                    ? '내일 00:00 (KST)에 초기화돼요. URL과 GitHub ID는 유지했어요. AI 없이 직접 작성으로 이어서 등록할 수 있어요.'
                    : `${extractError} URL과 GitHub ID는 유지했어요. AI STAR 인터뷰나 직접 작성으로 이어서 등록할 수 있어요.`
                }
              />
              {result && (
                <div className="flex items-center justify-between rounded-card border border-line px-4 py-3">
                  <div>
                    <p className="text-label">이전 추출 결과</p>
                    <p className="text-body-small text-content-secondary">
                      {result.draft.title}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    disabled={extracting}
                    onClick={() =>
                      continueReview(
                        keptDuplicate || result.draft.githubDuplicate,
                      )
                    }
                  >
                    이전 결과 검수
                  </Button>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {quotaExceeded ? (
                  <Button onClick={() => goMethod('manual')}>직접 작성</Button>
                ) : (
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
                )}
              </div>
            </>
          )}
          {result && !extractError && (
            <>
              {showDuplicate && (
                <InlineFeedback
                  title="이미 저장한 경험이 있어요."
                  actions={
                    existingExperienceId ? (
                      <Button
                        variant="secondary"
                        onClick={openExistingExperience}
                      >
                        기존 경험 보기
                      </Button>
                    ) : undefined
                  }
                />
              )}
              <div className="space-y-2 rounded-card bg-surface-page p-3.5">
                <p className="text-emphasis">{result.draft.title}</p>
                <p className="text-body-small">{result.draft.situation}</p>
                <div className="flex flex-wrap gap-2">
                  {result.draft.toolsAndSkillsText
                    .split(',')
                    .map((item) => item.trim())
                    .filter(Boolean)
                    .map((label) => (
                      <Badge key={label}>{label}</Badge>
                    ))}
                  {displayedTags.map((tag) => (
                    <Badge key={tag.id}>{tag.name}</Badge>
                  ))}
                </div>
              </div>
              <div className="grid gap-3.5 md:grid-cols-[1.3fr_1fr]">
                <div className="space-y-2.5 rounded-card border border-line p-3.5">
                  <h3 className="text-heading-3">확인된 개인 활동</h3>
                  <p className="text-label">{activitySummary}</p>
                  {result.draft.githubAuthor && (
                    <p className="text-body-small text-content-secondary">
                      GitHub ID {result.draft.githubAuthor}
                      {result.draft.isVerifiedOwner
                        ? ' · 본인 계정 확인됨'
                        : ' · 입력한 ID 기준'}
                    </p>
                  )}
                </div>
                <div className="space-y-2.5 rounded-card border border-line p-3.5">
                  <h3 className="text-heading-3">팀 프로젝트 맥락</h3>
                  <p className="text-body-small text-content-secondary">
                    팀 작업은 개인 기여와 구분해 초안에 반영했어요. 검수에서
                    필요한 내용을 수정할 수 있어요.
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
              <Button variant="secondary" onClick={openExistingExperience}>
                기존 경험 보기
              </Button>
            )}
            <DialogClose asChild>
              <Button
                onClick={() => {
                  setKeptDuplicate(true);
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
