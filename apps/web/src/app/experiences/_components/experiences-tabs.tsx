'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

export const EXPERIENCE_TABS = [
  {
    id: 'experiences',
    href: '/experiences',
    label: '경험 보관함',
    tabId: 'experiences-tab',
    panelId: 'experiences-panel',
  },
  {
    id: 'specs',
    href: '/experiences?tab=specs',
    label: '내 스펙',
    tabId: 'specs-tab',
    panelId: 'specs-panel',
  },
] as const;

export type ExperienceTabId = (typeof EXPERIENCE_TABS)[number]['id'];

let restoreTabFocus = false;

export function ExperiencesTabs({ current }: { current: ExperienceTabId }) {
  const router = useRouter();

  useEffect(() => {
    if (!restoreTabFocus) return;
    restoreTabFocus = false;
    const tab = EXPERIENCE_TABS.find((item) => item.id === current);
    if (tab) document.getElementById(tab.tabId)?.focus();
  }, [current]);

  function moveTo(index: number) {
    const next = EXPERIENCE_TABS[index];
    if (!next || next.id === current) return;
    restoreTabFocus = true;
    router.push(next.href);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    const currentIndex = EXPERIENCE_TABS.findIndex((tab) => tab.id === current);
    if (currentIndex < 0) return;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      moveTo((currentIndex + 1) % EXPERIENCE_TABS.length);
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveTo(
        (currentIndex - 1 + EXPERIENCE_TABS.length) % EXPERIENCE_TABS.length,
      );
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      moveTo(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      moveTo(EXPERIENCE_TABS.length - 1);
    }
  }

  return (
    <div className="border-b border-line">
      <div role="tablist" aria-label="경험과 스펙" className="flex gap-6">
        {EXPERIENCE_TABS.map((tab) => {
          const selected = tab.id === current;
          return (
            <Link
              key={tab.id}
              id={tab.tabId}
              href={tab.href}
              role="tab"
              aria-selected={selected}
              aria-controls={tab.panelId}
              tabIndex={selected ? 0 : -1}
              onKeyDown={handleKeyDown}
              className={cn(
                'border-b-2 pb-2.5 text-label',
                selected
                  ? 'border-selection-border text-content-primary'
                  : 'border-transparent text-content-secondary hover:text-content-primary',
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
