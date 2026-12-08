import type { DocumentCategory, FinancingDocument } from '@/domain'
import { supabase } from '@/lib/supabase'

export const BUCKET = 'financing-docs'
export const MAX_BYTES = 10 * 1024 * 1024
export const ACCEPTED_MIME = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/heic',
  'application/pdf',
]

export interface UploadDocumentInput {
  financingId: string
  file: File
  category: DocumentCategory
  notes: string | null
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : 'bin'
}

export const financingDocumentService = {
  async listByUser(userId: string): Promise<FinancingDocument[]> {
    const { data, error } = await supabase
      .from('financing_documents')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (error) throw error
    return data as FinancingDocument[]
  },

  /**
   * Bytes first, row second.
   *
   * The path starts with the user's id because that is what the bucket's
   * policy reads to keep folders apart, and it carries a uuid rather than the
   * original name so two uploads of "comprovante.pdf" cannot collide. If the
   * metadata insert fails the object is removed again — an orphan file is
   * invisible in the app and still counts against storage.
   */
  async upload(userId: string, input: UploadDocumentInput): Promise<FinancingDocument> {
    const { financingId, file, category, notes } = input

    if (file.size > MAX_BYTES) {
      throw new Error(`Arquivo acima de ${Math.round(MAX_BYTES / 1024 / 1024)} MB.`)
    }
    if (file.type && !ACCEPTED_MIME.includes(file.type)) {
      throw new Error('Formato não aceito. Envie imagem (PNG, JPG, WEBP, HEIC) ou PDF.')
    }

    const path = `${userId}/${financingId}/${crypto.randomUUID()}.${extensionOf(file.name)}`

    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { contentType: file.type || undefined, upsert: false })
    if (upErr) throw upErr

    const { data, error } = await supabase
      .from('financing_documents')
      .insert({
        user_id: userId,
        financing_id: financingId,
        path,
        name: file.name,
        size_bytes: file.size,
        mime_type: file.type || null,
        category,
        notes,
      })
      .select()
      .single()

    if (error) {
      await supabase.storage.from(BUCKET).remove([path]).catch(() => {
        // Nothing else to undo — the insert failure is what matters.
      })
      throw error
    }

    return data as FinancingDocument
  },

  /** Short-lived link for viewing or downloading; the bucket is private. */
  async signedUrl(path: string, download?: string): Promise<string> {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 60, download ? { download } : undefined)
    if (error) throw error
    return data.signedUrl
  },

  /**
   * Row first, then the object: a row with no file shows a broken entry the
   * user can delete again, while a file with no row is invisible and permanent.
   */
  async remove(doc: FinancingDocument): Promise<void> {
    const { error } = await supabase.from('financing_documents').delete().eq('id', doc.id)
    if (error) throw error
    const { error: stErr } = await supabase.storage.from(BUCKET).remove([doc.path])
    if (stErr) throw stErr
  },
}
