import { cn } from '@/lib/cn';

const sizes = {
  small: 'size-4',
  medium: 'size-6',
  large: 'size-8',
} as const;

export type SpinnerProps = {
  size?: keyof typeof sizes;
  label?: string;
  decorative?: boolean;
  className?: string;
};

export function Spinner({
  size = 'medium',
  label = '처리 중',
  decorative = false,
  className,
}: SpinnerProps) {
  return (
    <span
      role={decorative ? undefined : 'status'}
      aria-hidden={decorative || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center',
        sizes[size],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-full rounded-full border-current border-r-transparent motion-safe:animate-spin',
          size === 'small' ? 'border-[1.5px]' : 'border-2',
        )}
      />
      {!decorative && <span className="sr-only">{label}</span>}
    </span>
  );
}
