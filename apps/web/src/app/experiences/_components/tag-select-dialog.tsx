'use client';

import { useMemo, useState, type ReactElement } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { AXIS_LABEL, AXIS_ORDER, MOCK_TAGS } from '../_lib/mock-data';

export function TagSelectDialog({
  trigger,
  selectedIds,
  recommendFailed = false,
  open,
  onOpenChange,
  onConfirm,
}: {
  trigger: ReactElement;
  selectedIds: string[];
  recommendFailed?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onConfirm: (tagIds: string[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [draftIds, setDraftIds] = useState(selectedIds);
  const isOpen = Boolean(open);
  const [wasOpen, setWasOpen] = useState(isOpen);

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setDraftIds(selectedIds);
      setQuery('');
    }
  }

  const visibleTags = useMemo(() => {
    const keyword = query.trim();
    return MOCK_TAGS.filter((tag) => {
      if (!keyword) return true;
      return tag.name.includes(keyword);
    });
  }, [query]);

  return (
    <Dialog
      trigger={trigger}
      title="표준 역량 태그 선택"
      description={
        recommendFailed
          ? 'AI 추천에 실패했어요. 기존 선택과 입력을 유지했어요. 직접 태그를 선택해 주세요.'
          : '활성 표준 태그에서 추가하거나 선택된 태그를 해제할 수 있어요.'
      }
      open={open}
      onOpenChange={(next) => {
        if (next) setDraftIds(selectedIds);
        onOpenChange?.(next);
      }}
      actions={
        <>
          <DialogClose asChild>
            <Button variant="secondary">취소</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              onClick={() => {
                onConfirm(draftIds);
              }}
            >
              선택 완료
            </Button>
          </DialogClose>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="역량 태그 검색"
          aria-label="역량 태그 검색"
        />
        {AXIS_ORDER.map((axis) => {
          const tags = visibleTags.filter((tag) => tag.axis === axis);
          if (tags.length === 0) return null;
          return (
            <section key={axis} className="space-y-2">
              <h3 className="text-heading-3">{AXIS_LABEL[axis]}</h3>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {tags.map((tag) => (
                  <Checkbox
                    key={tag.id}
                    checked={draftIds.includes(tag.id)}
                    disabled={!tag.isActive && !selectedIds.includes(tag.id)}
                    label={tag.name}
                    onChange={(event) => {
                      setDraftIds((current) =>
                        event.target.checked
                          ? [...current, tag.id]
                          : current.filter((id) => id !== tag.id),
                      );
                    }}
                  />
                ))}
              </div>
              {axis === 'COLLAB_COMM' && (
                <p className="text-body-small text-content-secondary">
                  기존에 연결된 비활성 태그는 유지돼요.
                  <br />
                  태그 목록은 예시이며, 등록된 활성 표준 목록과 역할 축에 따라
                  표시돼요.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </Dialog>
  );
}
