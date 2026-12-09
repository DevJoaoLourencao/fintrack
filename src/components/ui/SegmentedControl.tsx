import { clsx } from 'clsx'
import type { ReactNode } from 'react'

/**
 * The segmented control, which is how this idiom switches between a small
 * fixed set of views — and what replaces the row of pill buttons and the
 * underlined tab bars this app had in four different places.
 *
 * The selected segment is a raised capsule that *slides*: the indicator is a
 * single absolutely-positioned element translated into place, not a
 * background toggled on each segment. Toggling backgrounds makes the
 * selection blink from one place to another; sliding it is the entire feel of
 * the control, and it costs one transform.
 */
export interface Segment<T extends string> {
  value: T
  label: ReactNode
  /** A count or amount shown after the label, in the secondary label. */
  badge?: ReactNode
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  segments,
  size = 'md',
  className,
  'aria-label': ariaLabel,
}: {
  value: T
  onChange: (value: T) => void
  segments: Segment<T>[]
  size?: 'sm' | 'md'
  className?: string
  'aria-label'?: string
}) {
  const index = Math.max(0, segments.findIndex((s) => s.value === value))
  const width = 100 / segments.length

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={clsx(
        'relative isolate flex w-full rounded-lg bg-fill p-[2px]',
        size === 'sm' ? 'h-8' : 'h-9',
        className
      )}
    >
      {/* The indicator. Inset by the track's own padding on every side, so it
          reads as a tile resting in the groove rather than filling it. */}
      <span
        aria-hidden
        className="absolute inset-y-[2px] left-0 -z-10 rounded-[7px] bg-elevated shadow-card transition-transform duration-[250ms] ease-spring"
        style={{
          width: `calc(${width}% - 4px)`,
          transform: `translateX(calc(${index * 100}% + ${index * 4 + 2}px))`,
        }}
      />
      {segments.map((s) => {
        const selected = s.value === value
        return (
          <button
            key={s.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(s.value)}
            className={clsx(
              'flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[7px] px-2',
              'text-sm font-medium transition-colors duration-150',
              'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40',
              selected ? 'text-foreground' : 'text-label-2 hover:text-foreground'
            )}
          >
            <span className="truncate">{s.label}</span>
            {s.badge != null && (
              <span className="tabular flex-shrink-0 text-xs text-label-3">{s.badge}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
