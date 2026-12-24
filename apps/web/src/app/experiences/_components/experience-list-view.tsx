'use client';

import { ChevronRight, FileText, Folder, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { sourceSummary, starSummary } from '../_lib/format';
import { MOCK_TAGS, tagNameById } from '../_lib/mock-data';
import { useExperienceStore } from '../_lib/store';

const METHOD_CARDS = [
  {
    href: '/experiences/new?method=manual',
    title: '직접 작성',
    description: '경험을 STAR로 작성',
    icon: FileText,
  },
  {
    href: '/experiences/new?method=interview',
    title: 'AI STAR 인터뷰',
    description: '대화로 부족한 내용 보완',
    icon: MessageCircle,
  },
  {
    href: '/experiences/new?method=github',
    title: 'GitHub 추출',
    description: '공개 저장소의 개인 활동 활용',
    icon: Folder,
  },
] as const;

export function ExperienceListView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { experiences } = useExperienceStore();
  const forceEmpty = searchParams.get('empty') === '1';
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [tagId, setTagId] = useState(searchParams.get('tag') ?? 'all');

  const source = useMemo(
    () => (forceEmpty ? [] : experiences),
    [experiences, forceEmpty],
  );
  const filtered = useMemo(() => {
    const keyword = query.trim();
    return source.filter((experience) => {
      const matchesQuery =
        !keyword ||
        experience.title.includes(keyword) ||
        experience.situation.includes(keyword) ||
        experience.result.includes(keyword) ||
        experience.tagIds.some((id) => tagNameById(id).includes(keyword));
      const matchesTag = tagId === 'all' || experience.tagIds.includes(tagId);
      return matchesQuery && matchesTag;
    });
  }, [query, source, tagId]);

  const hasExperiences = source.length > 0;
  const showSearchEmpty = hasExperiences && filtered.length === 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title="내 경험"
        description="프로젝트와 활동을 STAR로 정리하면 지원할 때 근거로 다시 활용할 수 있어요."
        actions={
          <Button onClick={() => router.push('/experiences/new')}>
            경험 등록
          </Button>
        }
      />
      <div className="h-px bg-line" />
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
                ...MOCK_TAGS.filter((tag) => tag.isActive).map((tag) => ({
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

      {!hasExperiences && (
        <EmptyState
          title="첫 STAR 경험을 등록해 보세요"
          description="프로젝트의 활동을 STAR로 정리하면 자기소개서와 면접 준비에서 다시 활용할 수 있어요."
          actions={
            <Button onClick={() => router.push('/experiences/new')}>
              경험 등록
            </Button>
          }
        />
      )}

      {!hasExperiences && (
        <div className="grid gap-3 md:grid-cols-3">
          {METHOD_CARDS.map((card) => (
            <Link
              key={card.href}
              href={card.href}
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

      {showSearchEmpty && (
        <EmptyState
          title="조건에 맞는 경험이 없어요"
          description="검색어를 바꾸거나 역량 태그 필터를 초기화해 주세요."
          actions={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('');
                setTagId('all');
              }}
            >
              검색 조건 초기화
            </Button>
          }
        />
      )}

      {filtered.length > 0 && (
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
                {experience.tagIds.slice(0, 2).map((id) => (
                  <Badge key={id}>{tagNameById(id)}</Badge>
                ))}
              </span>
            </Link>
          ))}
        </div>
      )}

      {hasExperiences && !showSearchEmpty && (
        <div className="flex flex-wrap items-center gap-3 rounded-control bg-surface-page px-4 py-4">
          <p className="text-label">경험 등록 방식</p>
          <p className="text-body-small text-content-secondary">
            직접 작성 · AI STAR 인터뷰 · GitHub 추출
          </p>
        </div>
      )}
    </div>
  );
}
