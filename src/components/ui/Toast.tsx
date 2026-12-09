import * as RadixToast from '@radix-ui/react-toast'
import { clsx } from 'clsx'
import { CheckCircledIcon, ExclamationTriangleIcon } from '@radix-ui/react-icons'
import { useToastStore } from '@/stores/toastStore'

/**
 * The notification banner.
 *
 * It drops from the top on the spring curve rather than sliding in from the
 * bottom-right corner, because the top edge is where the platform puts
 * notifications and the corner is where a web app puts them. It is a single
 * translucent capsule over a blur — the same material as the toolbar — and
 * the destructive case changes the icon and one accent, not the whole
 * surface. A full red card for "could not save" is louder than the failure.
 *
 * There is no close button. It leaves on its own, or you swipe it up.
 */
export function ToastProvider() {
  const toasts = useToastStore((s) => s.toasts)
  const remove = useToastStore((s) => s.remove)

  return (
    <RadixToast.Provider swipeDirection="up" duration={4000}>
      {toasts.map((t) => {
        const destructive = t.variant === 'destructive'
        return (
          <RadixToast.Root
            key={t.id}
            open
            onOpenChange={(open) => {
              if (!open) remove(t.id)
            }}
            className={clsx(
              'pointer-events-auto flex w-full items-start gap-2.5 rounded-2xl px-3.5 py-3',
              'bg-material shadow-popover backdrop-blur-material',
              'ring-1 ring-separator',
              'data-[state=open]:animate-banner-in data-[state=closed]:animate-fade-out',
              'data-[swipe=move]:translate-y-[var(--radix-toast-swipe-move-y)]',
              'data-[swipe=cancel]:translate-y-0 data-[swipe=cancel]:transition-transform',
              'data-[swipe=end]:animate-fade-out'
            )}
          >
            <span className={clsx('mt-px flex-shrink-0', destructive ? 'text-danger' : 'text-success')}>
              {destructive ? (
                <ExclamationTriangleIcon className="h-[18px] w-[18px]" />
              ) : (
                <CheckCircledIcon className="h-[18px] w-[18px]" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <RadixToast.Title className="text-base font-semibold text-foreground">
                {t.title}
              </RadixToast.Title>
              {t.description && (
                <RadixToast.Description className="mt-0.5 text-sm text-label-2">
                  {t.description}
                </RadixToast.Description>
              )}
            </div>
          </RadixToast.Root>
        )
      })}
      <RadixToast.Viewport className="pointer-events-none fixed inset-x-0 top-0 z-[100] mx-auto flex w-full max-w-sm flex-col gap-2 p-3" />
    </RadixToast.Provider>
  )
}
