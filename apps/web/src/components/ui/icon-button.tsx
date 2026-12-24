import type { ComponentPropsWithRef, ReactNode } from 'react';
import { ButtonBase } from './button-base';
import { Spinner } from './spinner';

export type IconButtonProps = Omit<
  ComponentPropsWithRef<'button'>,
  'children' | 'aria-label'
> & {
  'aria-label': string;
  icon: ReactNode;
  loading?: boolean;
};

export function IconButton({
  icon,
  loading = false,
  ...props
}: IconButtonProps) {
  return (
    <ButtonBase
      {...props}
      variant="tertiary"
      size="default"
      loading={loading}
      iconOnly
    >
      {loading ? (
        <Spinner size="small" decorative />
      ) : (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      )}
    </ButtonBase>
  );
}
