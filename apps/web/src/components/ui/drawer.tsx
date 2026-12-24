'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/cn';
import { Modal, type ModalProps } from './modal';

export type DrawerProps = ModalProps & { size?: 'account' | 'wide' };

export function Drawer({ size = 'account', ...props }: DrawerProps) {
  return (
    <Modal
      {...props}
      placement="drawer"
      panelClassName={cn(
        'inset-y-0 right-0 h-dvh max-w-full shadow-lg',
        size === 'wide' ? 'w-[644px] p-6' : 'w-[480px] p-6 sm:p-7.5',
      )}
    />
  );
}

export const DrawerClose = DialogPrimitive.Close;
