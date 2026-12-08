import { clsx } from 'clsx'
import type { ButtonHTMLAttributes } from 'react'
import { Spinner } from './Spinner'

/**
 * The four button roles Apple actually ships, and no more.
 *
 * `filled`  — the one thing the screen wants you to do. Solid accent.
 * `tinted`  — a real action, but not the one. Accent text on a wash of itself.
 * `plain`   — navigation and dismissal. Accent text, no container at all.
 * `gray`    — a neutral container for "Cancel" where a plain button would
 *             float; this is the `bordered` button of macOS.
 *
 * `destructive` is the same shape as `filled` in the danger colour, kept
 * separate because a delete must never be reachable by passing a colour prop.
 *
 * What is deliberately absent: a gradient. The old primary button was a
 * violet-to-indigo gradient with a coloured shadow, which is the single
 * loudest thing this idiom does not do — Apple's filled button is one flat
 * colour, and the press is communicated by the control shrinking, not by the
 * glow changing.
 */
type Variant = 'filled' | 'tinted' | 'plain' | 'gray' | 'destructive'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  /** Stretches to the container, the way a sheet's confirm button does. */
  block?: boolean
}

const variants: Record<Variant, string> = {
  filled: 'bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80',
  tinted: 'bg-primary/12 text-primary hover:bg-primary/20 active:bg-primary/25',
  plain: 'text-primary hover:bg-primary/10 active:bg-primary/15',
  gray: 'bg-fill-2 text-foreground hover:bg-fill-3 active:bg-fill-3',
  destructive: 'bg-danger text-danger-foreground hover:bg-danger/90 active:bg-danger/80',
}

const sizes: Record<Size, string> = {
  sm: 'h-7 gap-1.5 rounded-md px-2.5 text-sm font-medium',
  md: 'h-9 gap-2 rounded-lg px-3.5 text-base font-medium',
  lg: 'h-12 gap-2 rounded-xl px-5 text-lg font-semibold',
}

export function Button({
  variant = 'filled',
  size = 'md',
  loading,
  block,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        'relative inline-flex select-none items-center justify-center whitespace-nowrap',
        // The press. 0.96 is the scale UIKit uses on a control of this size,
        // and it is the whole feedback — no shadow change, no brightness jump.
        'transition-[transform,background-color,opacity] duration-150 ease-spring active:scale-[0.96]',
        'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40',
        'disabled:pointer-events-none disabled:opacity-40',
        sizes[size],
        variants[variant],
        block && 'w-full',
        className
      )}
      // `??` let an explicit `disabled={false}` keep the button live during a
      // mutation, which allowed double submits. `loading` must always win.
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {/* The label holds its place while the spinner runs, so the button does
          not resize mid-submit and shove the row it sits in. */}
      <span className={clsx('inline-flex items-center gap-2', loading && 'invisible')}>
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner size={size === 'lg' ? 'md' : 'sm'} />
        </span>
      )}
    </button>
  )
}
