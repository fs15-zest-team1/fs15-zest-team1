'use client';

import Link from 'next/link';
import { cn } from '@/lib/cn';

const TABS = [
  { id: 'experiences', href: '/experiences', label: '경험 보관함' },
  { id: 'specs', href: '/experiences?tab=specs', label: '내 스펙' },
] as const;

export function ExperiencesTabs({
  current,
}: {
  current: (typeof TABS)[number]['id'];
}) {
  return (
    <div className="border-b border-line">
      <div role="tablist" aria-label="경험과 스펙" className="flex gap-6">
        {TABS.map((tab) => {
          const selected = tab.id === current;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              role="tab"
              aria-selected={selected}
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
