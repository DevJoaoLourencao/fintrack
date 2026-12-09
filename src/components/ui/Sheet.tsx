import * as Dialog from '@radix-ui/react-dialog'
import { clsx } from 'clsx'
import type { ReactNode } from 'react'
import { Button } from './Button'

/**
 * The modal sheet, written once.
 *
 * It replaces twenty-one hand-rolled copies of Radix overlay + content, each
 * with its own radius, padding, max-width and title markup, which is why no
 * two dialogs in this app used to line up.
 *
 * What makes it a sheet rather than a web modal:
 *
 *  - **A toolbar, not a heading.** The title is centred and small, with the
 *    dismissal on the left and the confirm on the right. A left-aligned 18px
 *    bold heading with an ✕ in the corner is the web modal; this is what iOS
 *    and macOS put at the top of a presented view.
 *  - **It rises from below on a phone and scales in on a desktop**, on the
 *    `spring` curve, and it is anchored to the bottom edge at small widths
 *    with only the top corners rounded.
 *  - **The toolbar and footer stay put while the body scrolls**, so a long
 *    form never hides its own Save button.
 *  - The scrim is a plain dim. No blur: blurring the page behind a form makes
 *    the text you are copying from unreadable.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  action,
  /** Shown on the left of the toolbar. `null` removes it. */
  cancelLabel = 'Cancelar',
  size = 'md',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  /** The toolbar's right-hand slot — a Save, or a menu. */
  action?: ReactNode
  cancelLabel?: string | null
  size?: 'sm' | 'md' | 'lg'
}) {
  const width = { sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-xl' }[size]

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          className={clsx(
            'fixed z-50 flex flex-col overflow-hidden bg-elevated text-foreground shadow-sheet',
            'focus:outline-none',
            // Phone: a card pinned to the bottom edge, top corners only.
            'inset-x-0 bottom-0 max-h-[92vh] rounded-t-4xl',
            // Desktop: centred, fully rounded, never taller than the window.
            'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[86vh] sm:w-full',
            'sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl',
            width,
            'data-[state=open]:animate-sheet-in data-[state=closed]:animate-sheet-out'
          )}
        >
          {/* The grabber. Present only where the sheet actually comes from the
              bottom edge, because it is a promise that you can drag it. */}
          <div className="flex justify-center pt-2 sm:hidden" aria-hidden>
            <span className="h-1 w-9 rounded-full bg-fill-3" />
          </div>

          <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 pb-2 pt-3 sm:pt-4">
            <div className="justify-self-start">
              {cancelLabel && (
                <Dialog.Close asChild>
                  <Button variant="plain" size="sm">
                    {cancelLabel}
                  </Button>
                </Dialog.Close>
              )}
            </div>
            <Dialog.Title className="truncate text-center text-lg font-semibold">
              {title}
            </Dialog.Title>
            <div className="justify-self-end">{action}</div>
          </header>

          {description ? (
            <Dialog.Description className="px-5 pb-1 text-center text-sm text-label-2">
              {description}
            </Dialog.Description>
          ) : (
            // Radix warns without one, and an empty node is better than a
            // hidden paragraph repeating the title to a screen reader.
            <Dialog.Description className="sr-only">{title}</Dialog.Description>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 sm:px-5 sm:pb-5">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/**
 * The confirmation sheet: a short question, and the answer as two stacked
 * full-width buttons with the destructive one on top. Alerts on iOS put the
 * dangerous choice first and the safe one last, where the thumb rests.
 */
export function ConfirmSheet({
  open,
  onOpenChange,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = true,
  loading,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  message?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  loading?: boolean
  onConfirm: () => void
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          className={clsx(
            'fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2.5rem)] max-w-[20rem]',
            '-translate-x-1/2 -translate-y-1/2 rounded-3xl bg-elevated p-5 text-center shadow-sheet',
            'focus:outline-none data-[state=open]:animate-sheet-in data-[state=closed]:animate-sheet-out'
          )}
        >
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          {message ? (
            <Dialog.Description className="mt-1.5 text-base text-label-2">
              {message}
            </Dialog.Description>
          ) : (
            <Dialog.Description className="sr-only">{title}</Dialog.Description>
          )}

          <div className="mt-5 flex flex-col gap-2">
            <Button
              variant={destructive ? 'destructive' : 'filled'}
              block
              loading={loading}
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
            <Dialog.Close asChild>
              <Button variant="gray" block disabled={loading}>
                {cancelLabel}
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/**
 * The action pair at the foot of a form inside a sheet: the confirm stretched
 * across the width, and the way out under it. Stacked rather than a right-
 * aligned Cancel/Save pair, because the confirm is then the same size and in
 * the same place in every sheet in the app.
 */
export function SheetActions({
  confirmLabel,
  loading,
  disabled,
  onCancel,
  cancelLabel = 'Cancelar',
  destructive,
}: {
  confirmLabel: string
  loading?: boolean
  disabled?: boolean
  onCancel?: () => void
  cancelLabel?: string | null
  destructive?: boolean
}) {
  return (
    <div className="mt-6 flex flex-col gap-2">
      <Button
        type="submit"
        variant={destructive ? 'destructive' : 'filled'}
        size="lg"
        block
        loading={loading}
        disabled={disabled}
      >
        {confirmLabel}
      </Button>
      {cancelLabel && (
        <Button type="button" variant="plain" size="lg" block onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
      )}
    </div>
  )
}
