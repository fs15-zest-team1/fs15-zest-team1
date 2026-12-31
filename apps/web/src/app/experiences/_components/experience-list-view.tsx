'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight, FileText, Folder, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import { TagFieldsFragment } from '@/features/experience/fragments';
import { ExperiencesQuery, TagsQuery } from '@/features/experience/queries';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import {
  createNewExperienceHref,
  sourceSummary,
  starSummary,
} from '../_lib/format';
import { readExperience } from '../_lib/map';
import { EXPERIENCE_TABS, ExperiencesTabs } from './experiences-tabs';

const SEARCH_DELAY_MS = 300;

const METHOD_CARDS = [
  {
    method: 'manual',
    title: '직접 작성',
    description: '경험을 STAR로 작성',
    icon: FileText,
  },
  {
    method: 'interview',
    title: 'AI STAR 인터뷰',
    description: '대화로 부족한 내용 보완',
    icon: MessageCircle,
  },
  {
    method: 'github',
    title: 'GitHub 추출',
    description: '공개 저장소의 개인 활동 활용',
    icon: Folder,
  },
] as const;

export function ExperienceListView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const forceEmpty = searchParams.get('empty') === '1';
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [tagId, setTagId] = useState(searchParams.get('tag') ?? 'all');
  const [search, setSearch] = useState(query);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const filter = useMemo(() => {
    const keyword = search.trim();
    if (!keyword && tagId === 'all') return undefined;
    return {
      query: keyword || undefined,
      tagIds: tagId === 'all' ? undefined : [tagId],
    };
  }, [search, tagId]);

  const listQuery = useQuery({
    queryKey: [...queryKeys.experiences, 'list', filter ?? {}],
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: ExperiencesQuery,
        variables: { filter },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
  const allQuery = useQuery({
    queryKey: [...queryKeys.experiences, 'list', {}],
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: ExperiencesQuery,
        variables: {},
        signal,
      }),
    enabled: Boolean(filter),
  });
  const tagsQuery = useQuery({
    queryKey: [...queryKeys.tags, { onlyActive: true }],
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: TagsQuery,
        variables: { onlyActive: true },
        signal,
      }),
  });

  const filtered = forceEmpty
    ? []
    : (listQuery.data?.experiences.map(readExperience) ?? []);
  const totalCount = forceEmpty
    ? 0
    : filter
      ? (allQuery.data?.experiences.length ?? filtered.length)
      : filtered.length;
  const tags = (tagsQuery.data?.tags ?? []).map((tag) =>
    readFragment(TagFieldsFragment, tag),
  );
  const hasExperiences = totalCount > 0;
  const showSearchEmpty = hasExperiences && filtered.length === 0;
  const loading =
    listQuery.isPending || (Boolean(filter) && allQuery.isPending);
  const failed = listQuery.isError || allQuery.isError;

  const retry = (
    <Button
      variant="secondary"
      loading={listQuery.isFetching}
      onClick={() => {
        void listQuery.refetch();
        void allQuery.refetch();
      }}
    >
      다시 시도
    </Button>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="내 경험"
        description="프로젝트와 활동을 STAR로 정리하면 지원할 때 근거로 다시 활용할 수 있어요."
        actions={
          <Button onClick={() => router.push(createNewExperienceHref())}>
            경험 등록
          </Button>
        }
      />
      <ExperiencesTabs current="experiences" />
      <div
        role="tabpanel"
        id={EXPERIENCE_TABS[0].panelId}
        aria-labelledby={EXPERIENCE_TABS[0].tabId}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-[335px] max-w-full">
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="경험 검색"
                aria-label="경험 검색"
                size="compact"
              />
            </div>
            <div className="w-[140px]">
              <Select
                aria-label="역량 태그"
                size="compact"
                value={tagId}
                onValueChange={setTagId}
                options={[
                  { value: 'all', label: '역량 태그' },
                  ...tags.map((tag) => ({
                    value: tag.id,
                    label: tag.name,
                  })),
                ]}
              />
            </div>
          </div>
          <p className="text-label text-content-secondary">
            경험 {filtered.length}개
          </p>
        </div>

        {loading && (
          <p role="status" className="text-body-small text-content-secondary">
            경험 목록을 불러오는 중
          </p>
        )}

        {!loading && failed && (
          <ErrorState
            title="경험 목록을 불러오지 못했어요"
            description="잠시 후 다시 시도해 주세요."
            actions={retry}
          />
        )}

        {!loading && !failed && !hasExperiences && (
          <EmptyState
            title="첫 STAR 경험을 등록해 보세요"
            description="프로젝트의 활동을 STAR로 정리하면 자기소개서와 면접 준비에서 다시 활용할 수 있어요."
            actions={
              <Button onClick={() => router.push(createNewExperienceHref())}>
                경험 등록
              </Button>
            }
          />
        )}

        {!loading && !failed && !hasExperiences && (
          <div className="grid gap-3 md:grid-cols-3">
            {METHOD_CARDS.map((card) => (
              <Link
                key={card.method}
                href={`/experiences/new?method=${card.method}`}
                onClick={(event) => {
                  event.preventDefault();
                  router.push(createNewExperienceHref({ method: card.method }));
                }}
                className="flex items-center gap-2.5 rounded-control border border-line bg-surface-default px-3 py-3"
              >
                <card.icon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-content-secondary"
                />
                <span>
                  <span className="block text-emphasis">{card.title}</span>
                  <span className="block text-caption text-content-secondary">
                    {card.description}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}

        {!loading && !failed && showSearchEmpty && (
          <EmptyState
            title="조건에 맞는 경험이 없어요"
            description="검색어를 바꾸거나 역량 태그 필터를 초기화해 주세요."
            actions={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setSearch('');
                  setTagId('all');
                }}
              >
                검색 조건 초기화
              </Button>
            }
          />
        )}

        {!loading && !failed && filtered.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2">
            {filtered.map((experience) => (
              <Link
                key={experience.id}
                href={`/experiences/${experience.id}/edit`}
                className="flex min-h-[192px] flex-col gap-2.5 rounded-card border border-line bg-surface-default px-[18px] py-4"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-heading-3">{experience.title}</span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-[18px] shrink-0 text-content-secondary"
                  />
                </span>
                <span className="text-body-small text-content-secondary">
                  {sourceSummary(experience)}
                </span>
                <span className="line-clamp-2 whitespace-pre-line text-body">
                  {starSummary(experience)}
                </span>
                <span className="mt-auto flex flex-wrap gap-2">
                  {experience.tags.slice(0, 2).map((tag) => (
                    <Badge key={tag.id}>{tag.name}</Badge>
                  ))}
                </span>
              </Link>
            ))}
          </div>
        )}

        {!loading && !failed && hasExperiences && !showSearchEmpty && (
          <div className="flex flex-wrap items-center gap-3 rounded-control bg-surface-page px-4 py-4">
            <p className="text-label">경험 등록 방식</p>
            <p className="text-body-small text-content-secondary">
              직접 작성 · AI STAR 인터뷰 · GitHub 추출
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
