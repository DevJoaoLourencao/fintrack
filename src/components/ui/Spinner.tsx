import { clsx } from 'clsx'

/**
 * The system activity indicator: twelve tapering spokes fading in sequence,
 * not a rotating arc with a gap. The difference is visible at any size — the
 * arc reads as a web spinner, the spokes read as the platform's.
 *
 * It inherits `currentColor`, so it works on a filled button and on a page
 * without a colour prop.
 */
const SPOKES = 12

export function Spinner({
  size = 'md',
  className,
  label = 'Carregando',
}: {
  size?: 'sm' | 'md' | 'lg'
  className?: string
  label?: string
}) {
  const px = size === 'sm' ? 16 : size === 'lg' ? 36 : 22

  return (
    <span
      role="status"
      aria-label={label}
      className={clsx('relative inline-block flex-shrink-0', className)}
      style={{ width: px, height: px }}
    >
      {Array.from({ length: SPOKES }, (_, i) => (
        <span
          key={i}
          className="absolute left-1/2 top-1/2 origin-[center_0] rounded-full bg-current"
          style={{
            width: Math.max(1.5, px * 0.09),
            height: px * 0.26,
            transform: `translate(-50%, 0) rotate(${(i * 360) / SPOKES}deg) translateY(${px * 0.22}px)`,
            opacity: 0.12,
            animation: `spokeFade 1s linear ${(i / SPOKES).toFixed(3)}s infinite`,
          }}
        />
      ))}
    </span>
  )
}

/** Fills the space it is given — a loading page or a loading panel. */
export function LoadingState({ label = 'Carregando' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-16 text-label-3">
      <Spinner label={label} />
    </div>
  )
}
