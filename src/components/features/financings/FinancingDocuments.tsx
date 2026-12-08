import { useRef, useState } from 'react'
import { clsx } from 'clsx'
import { DownloadIcon, ExternalLinkIcon, FileIcon, TrashIcon, UploadIcon } from '@radix-ui/react-icons'
import type { DocumentCategory, FinancingDocument } from '@/domain'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/features/ConfirmDialog'
import { useRemoveFinancingDocument, useUploadFinancingDocument } from '@/hooks/useFinancings'
import { financingDocumentService, ACCEPTED_MIME, MAX_BYTES } from '@/services/financingDocuments'
import { useToast } from '@/stores/toastStore'
import { formatDateShort } from '@/lib/dateUtils'

const CATEGORIES: { key: DocumentCategory; label: string }[] = [
  { key: 'comprovante', label: 'Comprovante' },
  { key: 'contrato', label: 'Contrato' },
  { key: 'documento', label: 'Documento' },
  { key: 'foto', label: 'Foto' },
]

const CATEGORY_STYLES: Record<DocumentCategory, string> = {
  comprovante: 'bg-green-500/10 text-green-600 dark:text-green-400',
  contrato: 'bg-primary/15 text-primary',
  documento: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  foto: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

interface Props {
  financingId: string
  documents: FinancingDocument[]
}

/**
 * Comprovantes and paperwork for the bem. The bucket is private, so opening or
 * downloading goes through a short-lived signed URL rather than a public link.
 */
export function FinancingDocuments({ financingId, documents }: Props) {
  const [category, setCategory] = useState<DocumentCategory>('comprovante')
  const [confirmDelete, setConfirmDelete] = useState<FinancingDocument | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const upload = useUploadFinancingDocument()
  const remove = useRemoveFinancingDocument()
  const { toast } = useToast()

  function send(files: FileList | null) {
    if (!files || files.length === 0) return
    for (const file of Array.from(files)) {
      upload.mutate({ financingId, file, category, notes: null })
    }
    if (inputRef.current) inputRef.current.value = ''
  }

  async function open(doc: FinancingDocument, download: boolean) {
    try {
      const url = await financingDocumentService.signedUrl(doc.path, download ? doc.name : undefined)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast({
        title: 'Erro ao abrir arquivo',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="space-y-4">
      {/* Category picker — set before sending, so a batch lands labelled. */}
      <div>
        <p className="mb-1.5 text-xs text-muted-foreground">Enviar como</p>
        <div className="flex w-fit flex-wrap gap-1 rounded-lg border border-border bg-muted/40 p-0.5">
          {CATEGORIES.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className={clsx(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                category === key
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); send(e.dataTransfer.files) }}
        className={clsx(
          'flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors',
          dragging ? 'border-primary bg-primary/5' : 'border-border bg-muted/20'
        )}
      >
        <UploadIcon className="h-6 w-6 text-muted-foreground" />
        <p className="text-sm text-foreground">Arraste os arquivos aqui</p>
        <p className="text-xs text-muted-foreground">
          PNG, JPG, WEBP, HEIC ou PDF · até {Math.round(MAX_BYTES / 1024 / 1024)} MB cada
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_MIME.join(',')}
          className="hidden"
          onChange={(e) => send(e.target.files)}
        />
        <Button
          type="button"
          variant="ghost"
          onClick={() => inputRef.current?.click()}
          loading={upload.isPending}
        >
          Escolher arquivos
        </Button>
      </div>

      {documents.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Nenhum documento anexado ainda.
        </p>
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border">
          {documents.map((doc) => (
            <div key={doc.id} className="flex items-center gap-3 px-4 py-2.5">
              <FileIcon className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{doc.name}</p>
                <p className="text-xs text-muted-foreground">
                  <span
                    className={clsx(
                      'mr-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                      CATEGORY_STYLES[doc.category]
                    )}
                  >
                    {CATEGORIES.find((c) => c.key === doc.category)?.label ?? doc.category}
                  </span>
                  {formatSize(doc.size_bytes)} · {formatDateShort(doc.created_at.slice(0, 10))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => open(doc, false)}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Abrir"
                title="Abrir"
              >
                <ExternalLinkIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => open(doc, true)}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Baixar"
                title="Baixar"
              >
                <DownloadIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(doc)}
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-red-500 transition-colors hover:bg-red-500/10"
                aria-label="Excluir"
                title="Excluir"
              >
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => { if (!o) setConfirmDelete(null) }}
        title="Excluir arquivo"
        description={`"${confirmDelete?.name ?? ''}" será removido permanentemente.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          if (confirmDelete) {
            remove.mutate(confirmDelete, { onSuccess: () => setConfirmDelete(null) })
          }
        }}
        loading={remove.isPending}
      />
    </div>
  )
}
