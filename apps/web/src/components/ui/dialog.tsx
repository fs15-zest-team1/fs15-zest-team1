'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as AlertPrimitive from '@radix-ui/react-alert-dialog';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './button';
import {
  Modal,
  type ModalProps,
  modalPanelClasses,
  centeredModalClasses,
  modalOverlayClasses,
  modalBodyClasses,
  modalActionsClasses,
} from './modal';
import { useOverflowTabIndex } from './use-overflow-tab-index';

export type DialogProps = ModalProps & { size?: 'default' | 'wide' };

export function Dialog({ size = 'default', ...props }: DialogProps) {
  return (
    <Modal
      {...props}
      placement="dialog"
      panelClassName={cn(
        centeredModalClasses,
        size === 'wide' ? 'w-[936px]' : 'w-[584px]',
      )}
    />
  );
}

export const DialogClose = DialogPrimitive.Close;

export type AlertDialogProps = Omit<
  ModalProps,
  | 'description'
  | 'dismissOnOutside'
  | 'dismissOnEscape'
  | 'closeLabel'
  | 'onCloseAutoFocus'
  | 'actions'
> & {
  description: string;
  cancelLabel?: string;
  actions: ReactNode;
};

export function AlertDialog({
  trigger,
  title,
  description,
  children,
  actions,
  cancelLabel = '취소',
  className,
  ...rootProps
}: AlertDialogProps) {
  const headerScroll = useOverflowTabIndex();
  const bodyScroll = useOverflowTabIndex();

  return (
    <AlertPrimitive.Root {...rootProps}>
      <AlertPrimitive.Trigger asChild>{trigger}</AlertPrimitive.Trigger>
      <AlertPrimitive.Portal>
        <AlertPrimitive.Overlay className={modalOverlayClasses} />
        <AlertPrimitive.Content
          className={cn(
            modalPanelClasses,
            centeredModalClasses,
            'w-[560px] gap-3.5 p-6.5',
            className,
          )}
        >
          <header
            {...headerScroll}
            className="max-h-[40dvh] min-w-0 shrink-0 space-y-2 overflow-y-auto wrap-anywhere"
          >
            <AlertPrimitive.Title className="text-heading-2">
              {title}
            </AlertPrimitive.Title>
            <AlertPrimitive.Description className="text-body-small text-content-secondary">
              {description}
            </AlertPrimitive.Description>
          </header>
          {children != null && (
            <div {...bodyScroll} className={modalBodyClasses}>
              {children}
            </div>
          )}
          <footer className={cn(modalActionsClasses, 'border-t-0 pt-0')}>
            <AlertPrimitive.Cancel asChild>
              <Button variant="secondary">{cancelLabel}</Button>
            </AlertPrimitive.Cancel>
            {actions}
          </footer>
        </AlertPrimitive.Content>
      </AlertPrimitive.Portal>
    </AlertPrimitive.Root>
  );
}

export const AlertDialogAction = AlertPrimitive.Action;
