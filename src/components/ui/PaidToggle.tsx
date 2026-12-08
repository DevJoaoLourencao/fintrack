import { clsx } from 'clsx'
import { CheckIcon } from '@radix-ui/react-icons'

/**
 * The "this one is settled" control that sits at the head of a payable row.
 *
 * It was written four times as a bare circle: an empty ring when open, a
 * filled green disc when paid. The filled disc alone is ambiguous — it reads
 * as a status dot rather than as something you can press, and nothing marks
 * it as *done*. Reminders and Mail both put a checkmark inside the filled
 * circle, and that is the whole difference between a dot and a checkbox.
 *
 * The press also scales, so there is feedback before the mutation returns.
 */
export function PaidToggle({
  paid,
  pending,
  onToggle,
  label,
  size = 'md',
}: {
  paid: boolean
  /** A mutation is in flight; the control is frozen but keeps its state. */
  pending?: boolean
  onToggle: () => void
  /** What pressing it does, for a screen reader. */
  label: string
  size?: 'sm' | 'md'
}) {
  const box = size === 'sm' ? 'h-[18px] w-[18px]' : 'h-[22px] w-[22px]'
  const glyph = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={pending}
      aria-pressed={paid}
      aria-label={label}
      title={label}
      className={clsx(
        'flex flex-shrink-0 items-center justify-center rounded-full',
        'transition-[background-color,border-color,transform] duration-150 ease-spring',
        'active:scale-[0.88] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40',
        box,
        paid
          ? 'bg-success text-success-foreground'
          : 'border-[1.5px] border-label-4 text-transparent hover:border-label-3',
        pending && 'cursor-wait opacity-50'
      )}
    >
      <CheckIcon className={glyph} strokeWidth={1} />
    </button>
  )
}
