'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type FormEvent,
} from 'react';
import { cn } from '@/lib/cn';
import { formControlClasses } from './form-control';

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type SelectProps = Omit<SelectPrimitive.SelectProps, 'children'> &
  Pick<
    ComponentPropsWithRef<'button'>,
    | 'id'
    | 'ref'
    | 'aria-label'
    | 'aria-labelledby'
    | 'aria-describedby'
    | 'aria-invalid'
    | 'onBlur'
    | 'onFocus'
    | 'className'
  > & {
    options: readonly SelectOption[];
    placeholder?: string;
    size?: 'default' | 'compact';
    invalid?: boolean;
  };

export function Select({
  options,
  placeholder = '선택해 주세요',
  size = 'compact',
  invalid = false,
  id,
  ref,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  onBlur,
  onFocus,
  onValueChange,
  ...rootProps
}: SelectProps) {
  const validationId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [nativeInvalid, setNativeInvalid] = useState(false);
  const showRequiredError =
    nativeInvalid &&
    rootProps.required &&
    !rootProps.disabled &&
    !rootProps.value;
  const showRequiredMessage =
    showRequiredError &&
    !invalid &&
    ariaInvalid !== true &&
    ariaInvalid !== 'true';

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const form = rootProps.form
      ? container.ownerDocument.getElementById(rootProps.form)
      : container.closest('form');
    if (!(form instanceof HTMLFormElement)) return;

    // Reset also clears validation when the selection was already empty.
    const handleReset = () => setNativeInvalid(false);
    form.addEventListener('reset', handleReset);
    return () => form.removeEventListener('reset', handleReset);
  }, [rootProps.form]);

  function handleInvalid(event: FormEvent<HTMLDivElement>) {
    if (!(event.target instanceof HTMLSelectElement)) return;

    // Radix submits through a visually hidden native select. Focus the visible control on failure.
    event.preventDefault();
    setNativeInvalid(true);
    const firstInvalid = Array.from(event.target.form?.elements ?? []).find(
      (element) =>
        (element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement ||
          element instanceof HTMLTextAreaElement) &&
        !element.validity.valid,
    );
    if (!firstInvalid || firstInvalid === event.target) {
      event.currentTarget
        .querySelector<HTMLButtonElement>('[role="combobox"]')
        ?.focus();
    }
  }

  return (
    <div
      ref={containerRef}
      className="min-w-0 w-full"
      onInvalid={handleInvalid}
    >
      <SelectPrimitive.Root
        {...rootProps}
        onValueChange={(value) => {
          setNativeInvalid(false);
          onValueChange?.(value);
        }}
      >
        <SelectPrimitive.Trigger
          ref={ref}
          id={id}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={
            [ariaDescribedBy, showRequiredMessage ? validationId : undefined]
              .filter(Boolean)
              .join(' ') || undefined
          }
          aria-invalid={
            invalid || showRequiredError || ariaInvalid || undefined
          }
          onBlur={onBlur}
          onFocus={onFocus}
          className={cn(
            formControlClasses,
            'flex items-center justify-between gap-1.5 rounded-control px-3 text-left data-placeholder:text-content-secondary disabled:cursor-not-allowed',
            size === 'compact' ? 'h-control' : 'h-11',
            className,
          )}
        >
          <span className="min-w-0 flex-1 truncate">
            <SelectPrimitive.Value placeholder={placeholder} />
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-content-secondary"
            />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={4}
            collisionPadding={8}
            className="z-[60] w-(--radix-select-trigger-width) max-h-(--radix-select-content-available-height) overflow-hidden rounded-control border border-line-primary bg-surface-default text-body-small shadow-md"
          >
            <SelectPrimitive.ScrollUpButton className="flex h-6 items-center justify-center">
              <ChevronUp aria-hidden="true" className="size-4" />
            </SelectPrimitive.ScrollUpButton>
            <SelectPrimitive.Viewport className="p-1">
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className="relative flex min-h-10 cursor-pointer items-center gap-2 rounded-tight px-3 py-2 pr-9 text-content-primary outline-none data-highlighted:bg-selection-subtle data-highlighted:outline-solid data-highlighted:outline-2 data-highlighted:outline-offset-[-2px] data-highlighted:outline-focus data-[state=checked]:font-medium data-disabled:cursor-not-allowed data-disabled:text-action-disabled-foreground"
                >
                  <SelectPrimitive.ItemText>
                    {option.label}
                  </SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="absolute right-3 inline-flex items-center text-selection-border">
                    <Check aria-hidden="true" className="size-4" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
            <SelectPrimitive.ScrollDownButton className="flex h-6 items-center justify-center">
              <ChevronDown aria-hidden="true" className="size-4" />
            </SelectPrimitive.ScrollDownButton>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {showRequiredMessage && (
        <p
          id={validationId}
          className="mt-2 text-body-small text-status-negative-strong"
          role="alert"
        >
          선택해 주세요.
        </p>
      )}
    </div>
  );
}
