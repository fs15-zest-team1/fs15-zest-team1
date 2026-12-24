import {
  cloneElement,
  useId,
  type AriaAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';

type FieldControlProps = Pick<
  AriaAttributes,
  'aria-describedby' | 'aria-invalid'
> & {
  id?: string;
  required?: boolean;
  disabled?: boolean;
};

export type FormFieldProps = {
  label: ReactNode;
  id?: string;
  description?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  /** One control that forwards the native id, required, disabled and ARIA props. */
  children: ReactElement<FieldControlProps>;
  className?: string;
};

export function FormField({
  label,
  id,
  description,
  error,
  required,
  disabled,
  children,
  className,
}: FormFieldProps) {
  const generatedId = useId();
  const controlId = id ?? children.props.id ?? generatedId;
  const descriptionId = description ? `${controlId}-description` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [
    ...new Set(
      [
        ...(children.props['aria-describedby']?.split(/\s+/).filter(Boolean) ??
          []),
        descriptionId,
        errorId,
      ].filter(Boolean),
    ),
  ].join(' ');
  const isRequired = required ?? children.props.required;
  const isDisabled = disabled ?? children.props.disabled;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <label
        htmlFor={controlId}
        className={cn(
          'text-label text-content-primary',
          isDisabled && 'text-action-disabled-foreground',
        )}
      >
        {label}
        {isRequired && (
          <span aria-hidden="true" className="ml-1 text-status-negative-strong">
            *
          </span>
        )}
      </label>
      {cloneElement(children, {
        id: controlId,
        required: isRequired,
        disabled: isDisabled,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : children.props['aria-invalid'],
      })}
      {description && (
        <p
          id={descriptionId}
          className="text-body-small text-content-secondary"
        >
          {description}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-body-small text-status-negative-strong"
        >
          {error}
        </p>
      )}
    </div>
  );
}
