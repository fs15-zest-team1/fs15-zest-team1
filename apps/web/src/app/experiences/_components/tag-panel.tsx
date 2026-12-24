'use client';

import { ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { tagNameById } from '../_lib/mock-data';
import { TagSelectDialog } from './tag-select-dialog';

export function TagPanel({
  tagIds,
  onChange,
  recommendFailed = false,
  onRecommend,
}: {
  tagIds: string[];
  onChange: (tagIds: string[]) => void;
  recommendFailed?: boolean;
  onRecommend: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [dismissedFail, setDismissedFail] = useState(false);
  const dialogOpen = open || (recommendFailed && !dismissedFail);

  return (
    <section className="space-y-2.5 rounded-card border border-line bg-surface-default p-3.5">
      <h2 className="text-heading-3">표준 역량 태그 (선택)</h2>
      <div className="flex flex-wrap gap-2">
        {tagIds.map((id) => (
          <Badge key={id}>{tagNameById(id)}</Badge>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <TagSelectDialog
          trigger={
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-label text-content-primary"
            >
              태그 직접 선택
              <Plus aria-hidden="true" className="size-4" />
            </button>
          }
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
          className="inline-flex items-center gap-1.5 text-label text-content-primary"
          onClick={() => {
            setDismissedFail(false);
            onRecommend();
          }}
        >
          AI 태그 추천
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </div>
    </section>
  );
}
