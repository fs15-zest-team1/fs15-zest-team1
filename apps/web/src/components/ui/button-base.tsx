import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';

const variants = {
  primary: {
    base: 'bg-action-primary text-action-foreground',
    interaction:
      'group-hover/button:bg-action-primary-hover group-active/button:bg-action-primary-pressed',
  },
  secondary: {
    base: 'bg-action-secondary text-action-secondary-foreground',
    interaction:
      'group-hover/button:bg-action-secondary-hover group-active/button:bg-action-secondary-pressed',
  },
  tertiary: {
    base: 'bg-action-tertiary text-action-tertiary-foreground',
    interaction:
      'group-hover/button:bg-action-tertiary-hover group-active/button:bg-action-tertiary-pressed',
  },
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = 'default' | 'compact';

/** 버튼 모양 링크가 함께 쓰는 바깥 영역 클래스. */
export function buttonHitClass(size: ButtonSize) {
  return cn(
    'group/button inline-flex max-w-full items-center justify-center rounded-card px-1 text-label whitespace-nowrap',
    'focus-visible:outline-offset-[-2px]',
    size === 'compact' ? 'h-control-compact-hit py-0.5' : 'h-control-hit py-1',
  );
}

/** 눈에 보이는 버튼 면의 클래스. */
export function buttonFaceClass(
  variant: ButtonVariant,
  size: ButtonSize,
  { iconOnly = false, blocked = false, muted = false } = {},
) {
  const compact = size === 'compact';
  const style = variants[variant];
  return cn(
    'inline-flex w-full items-center justify-center gap-button-icon-gap rounded-control',
    '[&_svg]:size-button-icon [&_svg]:shrink-0',
    compact ? 'h-control-compact' : 'h-control',
    iconOnly ? 'p-0' : compact ? 'px-2.5' : 'px-4',
    muted ? 'bg-action-disabled text-action-disabled-foreground' : style.base,
    !blocked && style.interaction,
  );
}

type ButtonBaseProps = ComponentPropsWithRef<'button'> & {
  variant: ButtonVariant;
  size: ButtonSize;
  loading?: boolean;
  iconOnly?: boolean;
};

export function ButtonBase({
  variant,
  size,
  loading = false,
  disabled = false,
  iconOnly = false,
  type = 'button',
  className,
  children,
  ...props
}: ButtonBaseProps) {
  const blocked = disabled || loading;
  return (
    <button
      {...props}
      type={type}
      disabled={blocked}
      aria-busy={loading || props['aria-busy']}
      className={cn(
        buttonHitClass(size),
        'disabled:cursor-not-allowed',
        iconOnly && 'w-control-hit shrink-0',
        loading ? 'disabled:cursor-wait' : 'cursor-pointer',
        className,
      )}
    >
      <span
        className={buttonFaceClass(variant, size, {
          iconOnly,
          blocked,
          muted: disabled && !loading,
        })}
      >
        {children}
      </span>
    </button>
  );
}
