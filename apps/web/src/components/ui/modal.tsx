'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useRef, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useOverflowTabIndex } from './use-overflow-tab-index';

export const modalPanelClasses =
  'fixed z-50 flex min-h-0 flex-col overflow-hidden bg-surface-default text-content-primary';
export const centeredModalClasses =
  'top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-panel border border-line-primary p-6 shadow-lg';
export const modalOverlayClasses = 'fixed inset-0 z-50 bg-black/38';
export const modalBodyClasses =
  'min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain wrap-anywhere';
export const modalActionsClasses =
  'flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-line pt-4';

export type ModalProps = Pick<
  DialogPrimitive.DialogProps,
  'open' | 'defaultOpen' | 'onOpenChange'
> & {
  trigger: ReactElement;
  title: string;
  description?: string;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
  dismissOnOutside?: boolean;
  dismissOnEscape?: boolean;
  closeLabel?: string;
  onCloseAutoFocus?: (event: Event) => void;
};

type ModalSurfaceProps = ModalProps & {
  placement: 'dialog' | 'drawer';
  panelClassName: string;
};

export function Modal({
  trigger,
  title,
  description,
  children,
  actions,
  className,
  placement,
  panelClassName,
  dismissOnOutside = true,
  dismissOnEscape = true,
  closeLabel = '닫기',
  onCloseAutoFocus,
  ...rootProps
}: ModalSurfaceProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const headerScroll = useOverflowTabIndex();

  return (
    <DialogPrimitive.Root {...rootProps}>
      <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            modalOverlayClasses,
            placement === 'drawer' && 'bg-content-primary/20',
          )}
        />
        <DialogPrimitive.Content
          {...(!description ? { 'aria-describedby': undefined } : {})}
          onOpenAutoFocus={(event) => {
            // Keep initial focus on close even when the header is focusable.
            event.preventDefault();
            closeRef.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={onCloseAutoFocus}
          onPointerDownOutside={(event) => {
            if (!dismissOnOutside) event.preventDefault();
          }}
          onEscapeKeyDown={(event) => {
            if (!dismissOnEscape) event.preventDefault();
          }}
          className={cn(modalPanelClasses, panelClassName, 'gap-4', className)}
        >
          <header className="flex shrink-0 items-start justify-between gap-2">
            <div
              {...headerScroll}
              className="max-h-[40dvh] min-w-0 flex-1 space-y-2 overflow-y-auto py-2 wrap-anywhere"
            >
              <DialogPrimitive.Title className="text-heading-2">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="text-body-small text-content-secondary">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            {/* 글자 높이는 시안대로 두고, 누르는 영역만 after로 넓힌다. */}
            <DialogPrimitive.Close
              ref={closeRef}
              aria-label={closeLabel}
              className="relative mt-2 shrink-0 cursor-pointer rounded-tight text-label text-content-primary after:absolute after:-inset-x-3 after:-inset-y-3.5 hover:underline"
            >
              닫기
            </DialogPrimitive.Close>
          </header>
          {children != null && (
            <div className={modalBodyClasses}>{children}</div>
          )}
          {actions != null && (
            <footer className={modalActionsClasses}>{actions}</footer>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
