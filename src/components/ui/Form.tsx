import { clsx } from 'clsx'
import * as RadixSelect from '@radix-ui/react-select'
import * as RadixSwitch from '@radix-ui/react-switch'
import { CheckIcon, ChevronDownIcon } from '@radix-ui/react-icons'
import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'

/**
 * Form controls in the platform's idiom.
 *
 * The decision that shapes all of them: **the label sits beside the control,
 * not above it.** An Apple form is a grouped list whose rows happen to be
 * editable — label on the left, value on the right, hairline between rows —
 * and that is `FieldGroup` + `Field` below. The stacked label-over-input
 * layout is kept as `StackedField` for the cases that genuinely need it: a
 * long free-text value, a colour picker, anything the right-hand column
 * cannot hold.
 *
 * The inputs themselves are borderless inside a group, because the group
 * already draws the box. A bordered input inside a bordered row is two boxes
 * saying the same thing.
 */

/** The island a set of fields lives in. */
export function FieldGroup({
  children,
  label,
  footer,
  className,
}: {
  children: ReactNode
  /** A heading above the island, in the secondary label. */
  label?: ReactNode
  /** The explanation under it. This is where a form's help text belongs. */
  footer?: ReactNode
  className?: string
}) {
  return (
    <div className={clsx('flex flex-col', className)}>
      {label && <p className="px-4 pb-1.5 text-sm font-medium text-label-2">{label}</p>}
      <div className="overflow-hidden rounded-2xl bg-fill">{children}</div>
      {footer && <p className="px-4 pt-1.5 text-sm text-label-3">{footer}</p>}
    </div>
  )
}

/**
 * One row of a `FieldGroup`: label left, control right.
 *
 * The separator is inset to the label's left edge and absent on the last row,
 * matching `List`. `htmlFor` is not used — the row is a `<label>`, so the
 * whole row focuses the control, which is the behaviour of a settings row.
 */
export function Field({
  label,
  hint,
  children,
  /** Puts the control on its own line under the label, full width. */
  stacked = false,
  className,
}: {
  label?: ReactNode
  hint?: ReactNode
  children: ReactNode
  stacked?: boolean
  className?: string
}) {
  return (
    <label
      className={clsx(
        'group/field block border-b border-separator px-4 last:border-b-0',
        stacked ? 'py-2.5' : 'py-1',
        className
      )}
    >
      <div
        className={clsx(
          stacked ? 'flex flex-col gap-1' : 'flex min-h-[2.75rem] items-center gap-3'
        )}
      >
        {label && (
          <span
            className={clsx(
              'text-base text-foreground',
              stacked ? 'text-label-2' : 'flex-shrink-0'
            )}
          >
            {label}
          </span>
        )}
        <div className={clsx(stacked ? 'w-full' : 'min-w-0 flex-1')}>{children}</div>
      </div>
      {hint && <p className="pb-2 text-sm text-label-3">{hint}</p>}
    </label>
  )
}

/** The shared geometry of every text-entry control. */
const control =
  'w-full bg-transparent text-base text-foreground placeholder:text-label-4 ' +
  'focus:outline-none disabled:opacity-40'

/**
 * Inside a `Field` the input is borderless and right-aligned, because the row
 * is the container. Standing alone it grows its own rounded container.
 */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { bare?: boolean }>(
  function Input({ className, bare = true, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={clsx(
          control,
          bare
            ? 'text-right'
            : 'rounded-lg bg-fill px-3 py-2 focus:ring-[3px] focus:ring-primary/35',
          className
        )}
        {...props}
      />
    )
  }
)

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 3, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        rows={rows}
        className={clsx(control, 'resize-none leading-snug', className)}
        {...props}
      />
    )
  }
)

/**
 * The native select, styled as the right-hand value of a row with a chevron
 * after it. Kept native (rather than the Radix popup below) wherever the list
 * is short and the mobile wheel picker is the better control.
 */
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <div className="relative flex items-center justify-end gap-1">
        <select
          ref={ref}
          className={clsx(
            control,
            'cursor-pointer appearance-none truncate pr-5 text-right text-primary',
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDownIcon
          className="pointer-events-none absolute right-0 h-3.5 w-3.5 text-label-4"
          aria-hidden
        />
      </div>
    )
  }
)

/**
 * The popup menu, for a list long enough or rich enough that the native
 * select will not do — one with colour swatches in it, say. It is Apple's
 * pull-down: the current value with a pair of chevrons, opening to a menu
 * with a checkmark beside the chosen row.
 */
export function Picker({
  value,
  onValueChange,
  placeholder,
  options,
  className,
}: {
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  options: { value: string; label: ReactNode; swatch?: string }[]
  className?: string
}) {
  return (
    <RadixSelect.Root value={value} onValueChange={onValueChange}>
      <RadixSelect.Trigger
        className={clsx(
          'flex w-full items-center justify-end gap-1 text-base text-primary focus:outline-none',
          className
        )}
      >
        <RadixSelect.Value placeholder={placeholder} />
        <ChevronDownIcon className="h-3.5 w-3.5 flex-shrink-0 text-label-4" />
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          position="popper"
          sideOffset={6}
          className="z-[60] max-h-72 min-w-[12rem] overflow-hidden rounded-xl bg-elevated p-1 shadow-popover data-[state=open]:animate-fade-in"
        >
          <RadixSelect.Viewport>
            {options.map((o) => (
              <RadixSelect.Item
                key={o.value}
                value={o.value}
                className="flex cursor-pointer select-none items-center gap-2 rounded-lg px-2 py-1.5 text-base text-foreground outline-none data-[highlighted]:bg-fill-2"
              >
                {o.swatch && (
                  <span
                    className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                    style={{ backgroundColor: o.swatch }}
                  />
                )}
                <RadixSelect.ItemText>{o.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className="ml-auto">
                  <CheckIcon className="h-4 w-4 text-primary" />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
}

/**
 * The switch. Its proportions are the system's — a 51×31 track at full size,
 * here scaled to 44×26 for a dense form — and the knob travels on the spring
 * curve. A checkbox would be the web answer; a settings row gets a switch.
 */
export function Switch({
  checked,
  onCheckedChange,
  disabled,
  'aria-label': ariaLabel,
}: {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  'aria-label'?: string
}) {
  return (
    <RadixSwitch.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={clsx(
        'relative h-[26px] w-[44px] flex-shrink-0 rounded-full transition-colors duration-200 ease-spring',
        'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40',
        'disabled:opacity-40 data-[state=checked]:bg-success data-[state=unchecked]:bg-fill-3'
      )}
    >
      <RadixSwitch.Thumb
        className={clsx(
          'block h-[22px] w-[22px] translate-x-0.5 rounded-full bg-white shadow-raised',
          'transition-transform duration-200 ease-spring data-[state=checked]:translate-x-[20px]'
        )}
      />
    </RadixSwitch.Root>
  )
}
