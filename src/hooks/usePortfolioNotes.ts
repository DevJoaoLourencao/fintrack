import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { portfolioNotesService } from '@/services/portfolioNotes'
import { useAuthStore } from '@/stores/authStore'
import { useToast } from '@/stores/toastStore'
import { queryKeys } from './queryKeys'

export function usePortfolioNotesQuery() {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.portfolioNotes(userId),
    queryFn: () => portfolioNotesService.list(userId),
    enabled: !!userId,
  })
}

export function useAddPortfolioNote() {
  const userId = useAuthStore((s) => s.user!.id)
  const queryClient = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: (content: string) => portfolioNotesService.create(userId, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.portfolioNotes(userId) })
      toast({ title: 'Nota publicada.' })
    },
    onError: (err: Error) => {
      toast({ title: 'Erro ao publicar', description: err.message, variant: 'destructive' })
    },
  })
}

export function useUpdatePortfolioNote() {
  const userId = useAuthStore((s) => s.user!.id)
  const queryClient = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) =>
      portfolioNotesService.update(id, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.portfolioNotes(userId) })
      toast({ title: 'Nota atualizada.' })
    },
    onError: (err: Error) => {
      toast({ title: 'Erro ao atualizar', description: err.message, variant: 'destructive' })
    },
  })
}

export function useDeletePortfolioNote() {
  const userId = useAuthStore((s) => s.user!.id)
  const queryClient = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: (id: string) => portfolioNotesService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.portfolioNotes(userId) })
    },
    onError: (err: Error) => {
      toast({ title: 'Erro ao excluir nota', description: err.message, variant: 'destructive' })
    },
  })
}
