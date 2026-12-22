import type { ComponentPropsWithRef, ReactNode } from 'react';
import { ButtonBase, type ButtonSize, type ButtonVariant } from './button-base';
import { Spinner } from './spinner';

export type ButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  loading?: boolean;
  loadingLabel?: string;
};

export function Button({
  variant = 'primary',
  size = 'default',
  loading = false,
  loadingLabel = '처리 중…',
  leadingIcon,
  trailingIcon,
  children,
  ...props
}: ButtonProps) {
  return (
    <ButtonBase {...props} variant={variant} size={size} loading={loading}>
      {loading ? (
        <>
          <Spinner size="small" decorative />
          {loadingLabel}
        </>
      ) : (
        <>
          {leadingIcon && (
            <span aria-hidden="true" className="inline-flex shrink-0">
              {leadingIcon}
            </span>
          )}
          {children}
          {trailingIcon && (
            <span aria-hidden="true" className="inline-flex shrink-0">
              {trailingIcon}
            </span>
          )}
        </>
      )}
    </ButtonBase>
  );
}
