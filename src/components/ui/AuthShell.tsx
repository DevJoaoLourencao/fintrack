import type { ReactNode } from 'react'
import { ThemeToggle } from './ThemeToggle'

/**
 * The signed-out screen: app mark, title, one grouped island of fields,
 * one filled button.
 *
 * It replaces a glass card that tilted in 3D on mouse move, sat over three
 * blurred colour blobs, and carried a hand-written `boxShadow` with an inset
 * highlight. None of that is this idiom — a system sign-in sheet is opaque,
 * flat and still, and the only thing asking for attention is the button. The
 * tilt in particular was motion with nothing to say: it answered the pointer
 * passing by rather than anything the person did.
 *
 * Both pages were also a copy of each other down to the markup, so the shell
 * lives here and they pass in their own fields.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-5 py-10">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-[21rem]">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          {/* The app mark, at the icon radius the platform uses for a 60pt
              icon — a rounded square, not a circle and not a gradient tile. */}
          <span className="flex h-[60px] w-[60px] items-center justify-center rounded-[18px] bg-brand font-display text-2xl font-semibold text-white shadow-raised">
            f
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold text-foreground">{title}</h1>
            {subtitle && <p className="mt-1 text-base text-label-2">{subtitle}</p>}
          </div>
        </div>

        {children}

        {footer && <div className="mt-5 text-center text-base text-label-2">{footer}</div>}
      </div>
    </div>
  )
}
