'use client';

import { useContext, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import type { PublicJobDetailQuery } from '@/gql/graphql';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionStatus } from '@/lib/session';
import { jobError } from '../applications/new/job-errors';
import { CanImportJob } from './jobs-shell';
import { ImportPublicJob } from './public-job-operations';

const labels: Record<string, string> = {
  title: '공고명',
  companyName: '회사명',
  roleCategory: '직군',
  summaryText: '공고 본문',
  originalUrl: '공고 주소',
  requiredSkills: '요구 기술',
  mainTasks: '주요 업무',
  qualifications: '자격 요건',
  preferredQualifications: '우대 사항',
};

export function ImportJob({
  id,
  existingId,
}: {
  id: string;
  existingId?: string | null;
}) {
  const status = useSessionStatus();
  const allowed = useContext(CanImportJob);
  const router = useRouter();
  const cache = useQueryClient();
  const busy = useRef(false);
  const path = '/jobs/' + id;
  const detailKey = queryKeys.publicJob(id, 'member');
  function refreshImport(applicationId?: string) {
    // Show the confirmed ID immediately. A later read can clear it after deletion.
    if (applicationId) {
      cache.setQueryData<PublicJobDetailQuery>(
        detailKey,
        (previous) =>
          previous && {
            publicJobPosting: {
              ...previous.publicJobPosting,
              importedApplicationId: applicationId,
            },
          },
      );
    }
    void cache.invalidateQueries({ queryKey: detailKey });
    void cache.invalidateQueries({ queryKey: queryKeys.applications });
  }
  const add = useMutation({
    mutationFn: () => graphqlClient.request(ImportPublicJob, { id }),
    retry: false,
    onSuccess: ({ importPublicJobPosting }) => {
      refreshImport(importPublicJobPosting.id);
      if (window.location.pathname === path)
        router.push('/applications/' + importPublicJobPosting.id);
    },
    onError: (error) => {
      const { code, existingId } = jobError(error, '');
      if (code === 'CONFLICT' || code === 'NOT_FOUND') {
        refreshImport(code === 'CONFLICT' ? existingId : undefined);
      }
    },
    onSettled: () => {
      busy.current = false;
    },
  });

  if (status === 'guest') {
    return (
      <ButtonLink href={'/login?' + new URLSearchParams({ returnTo: path })}>
        지원함에 추가
      </ButtonLink>
    );
  }
  if (!allowed || status !== 'member') return null;
  const failure = jobError(
    add.error,
    '지원함에 추가하지 못했어요. 다시 시도해 주세요.',
  );
  const duplicate =
    failure.code === 'CONFLICT' ? failure.existingId : undefined;
  if (existingId)
    return (
      <>
        {existingId === duplicate && (
          <span role="status" className="text-content-secondary">
            이미 지원함에 담은 공고입니다.
          </span>
        )}
        <Link href={'/applications/' + existingId} className="underline">
          내 지원 건 보기
        </Link>
      </>
    );
  if (failure.code === 'VALIDATION_ERROR') {
    const fields = Object.keys(failure.fieldErrors ?? {})
      .map((field) => labels[field])
      .filter(Boolean);
    return (
      <InlineFeedback
        variant="warning"
        title="공고 정보를 보완한 뒤 직접 등록해 주세요."
        description={
          fields.length
            ? '확인이 필요한 항목은 ' + fields.join(', ') + '입니다.'
            : '공고의 필수 정보가 부족합니다.'
        }
        actions={
          <Link
            href="/applications/new"
            className="text-action-primary underline"
          >
            공고 직접 등록
          </Link>
        }
      />
    );
  }
  return (
    <>
      <Button
        loading={add.isPending}
        loadingLabel="추가 중…"
        onClick={() => {
          if (busy.current) return;
          busy.current = true;
          add.mutate();
        }}
      >
        {add.isError && !duplicate ? '다시 시도' : '지원함에 추가'}
      </Button>
      {add.isError && !duplicate && (
        <InlineFeedback variant="error" title={failure.message} />
      )}
    </>
  );
}
