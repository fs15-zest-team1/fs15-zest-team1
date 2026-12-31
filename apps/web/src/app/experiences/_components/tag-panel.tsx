'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import { TagFieldsFragment } from '@/features/experience/fragments';
import { TagsQuery } from '@/features/experience/queries';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import type { ExperienceTag } from '../_lib/types';
import { TagSelectDialog } from './tag-select-dialog';

export function TagPanel({
  tagIds,
  onChange,
  recommendFailed = false,
  recommending = false,
  disabled = false,
  onRecommend,
}: {
  tagIds: string[];
  onChange: (tagIds: string[]) => void;
  recommendFailed?: boolean;
  recommending?: boolean;
  disabled?: boolean;
  onRecommend: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [dismissedFail, setDismissedFail] = useState(false);
  const dialogOpen = !disabled && (open || (recommendFailed && !dismissedFail));
  const { data } = useQuery({
    queryKey: [...queryKeys.tags, { onlyActive: false }],
    queryFn: ({ signal }) =>
      graphqlClient.request({
        document: TagsQuery,
        variables: { onlyActive: false },
        signal,
      }),
  });

  const tags = useMemo<ExperienceTag[]>(
    () =>
      (data?.tags ?? []).map((tag) => {
        const fields = readFragment(TagFieldsFragment, tag);
        return {
          id: fields.id,
          name: fields.name,
          axis: fields.axis,
          isActive: fields.isActive,
        };
      }),
    [data],
  );
  const tagNameById = useMemo(
    () => new Map(tags.map((tag) => [tag.id, tag.name])),
    [tags],
  );

  return (
    <section className="space-y-2.5 rounded-card border border-line bg-surface-default p-3.5">
      <h2 className="text-heading-3">표준 역량 태그 (선택)</h2>
      <div className="flex flex-wrap gap-2">
        {tagIds.map((id) => (
          <Badge key={id}>{tagNameById.get(id) ?? id}</Badge>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <TagSelectDialog
          trigger={
            <button
              type="button"
              disabled={disabled}
              className="inline-flex items-center gap-1.5 text-label text-content-primary disabled:cursor-not-allowed disabled:text-action-disabled-foreground"
            >
              태그 직접 선택
              <Plus aria-hidden="true" className="size-4" />
            </button>
          }
          tags={tags}
          selectedIds={tagIds}
          recommendFailed={recommendFailed}
          open={dialogOpen}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setDismissedFail(true);
          }}
          onConfirm={onChange}
        />
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-label text-content-primary disabled:cursor-not-allowed disabled:text-action-disabled-foreground"
          disabled={disabled || recommending}
          onClick={() => {
            setDismissedFail(false);
            onRecommend();
          }}
        >
          {recommending ? '추천 중' : 'AI 태그 추천'}
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </div>
    </section>
  );
}
