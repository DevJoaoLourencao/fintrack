import { ConfirmSheet } from '@/components/ui/Sheet'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  onConfirm: () => void
  confirmLabel?: string
  loading?: boolean
}

/**
 * Kept as a named wrapper because a dozen call sites pass `description` and
 * `confirmLabel`; the alert itself is `ConfirmSheet`.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  confirmLabel = 'Excluir',
  loading,
}: ConfirmDialogProps) {
  return (
    <ConfirmSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      message={description}
      confirmLabel={confirmLabel}
      loading={loading}
      onConfirm={onConfirm}
    />
  )
}
