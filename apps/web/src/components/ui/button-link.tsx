import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import {
  buttonFaceClass,
  buttonHitClass,
  type ButtonSize,
  type ButtonVariant,
} from './button-base';

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, 'className'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
};

/** 버튼 모양의 화면 이동. 동작은 Button, 이동은 이 링크를 쓴다. */
export function ButtonLink({
  variant = 'primary',
  size = 'default',
  leadingIcon,
  trailingIcon,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link {...props} className={buttonHitClass(size)}>
      <span className={buttonFaceClass(variant, size)}>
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
      </span>
    </Link>
  );
}
