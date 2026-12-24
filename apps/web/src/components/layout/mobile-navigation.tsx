'use client';

import { Menu } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Drawer } from '@/components/ui/drawer';
import { IconButton } from '@/components/ui/icon-button';

/** 좁은 화면에서 사이드바 대신 쓰는 상단 바와 메뉴 서랍. */
export function MobileNavigation({
  brand,
  children,
}: {
  brand: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface-page px-4 md:hidden">
      {brand}
      <Drawer
        trigger={<IconButton aria-label="메뉴 열기" icon={<Menu />} />}
        title="메뉴"
        className="w-72"
        open={open}
        onOpenChange={setOpen}
      >
        {/* 이동할 곳을 고르면 서랍을 닫는다. */}
        <div
          className="flex min-h-full flex-col gap-4"
          onClick={(event) => {
            if ((event.target as Element).closest('a')) setOpen(false);
          }}
        >
          {children}
        </div>
      </Drawer>
    </div>
  );
}
