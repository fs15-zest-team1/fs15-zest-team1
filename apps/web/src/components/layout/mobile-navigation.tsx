'use client';

import { Menu } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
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

  // 메뉴를 연 채 넓히면 상단 바만 숨고 서랍이 남으므로 닫는다. 768px은 md 기준.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 768px)');
    const closeOnWide = () => {
      if (wide.matches) setOpen(false);
    };
    wide.addEventListener('change', closeOnWide);
    return () => wide.removeEventListener('change', closeOnWide);
  }, []);

  // 이동할 곳을 고르면 서랍을 닫는다. 화면의 이탈 방지가 document에서 클릭 전파를
  // 막아도 실행되도록 window 캡처 단계에서 받고, 링크 처리가 끝난 뒤에 닫는다.
  useEffect(() => {
    if (!open) return;
    const closeOnLink = ({ target }: MouseEvent) => {
      if (target instanceof Element && target.closest('[data-mobile-menu] a')) {
        setTimeout(() => setOpen(false));
      }
    };
    window.addEventListener('click', closeOnLink, true);
    return () => window.removeEventListener('click', closeOnLink, true);
  }, [open]);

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
        <div data-mobile-menu className="flex min-h-full flex-col gap-4">
          {children}
        </div>
      </Drawer>
    </div>
  );
}
