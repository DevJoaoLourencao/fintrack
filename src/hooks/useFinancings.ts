import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  Financing,
  FinancingAmortization,
  FinancingBalanceUpdate,
  FinancingCreate,
  FinancingDocument,
  FinancingEdit,
  FinancingInstallment,
} from '@/domain'
import {
  financingAmortizationService,
  financingBalanceService,
  financingInstallmentService,
  financingService,
  type AmortizeInput,
  type SyncBalanceInput,
} from '@/services/financings'
import {
  financingDocumentService,
  type UploadDocumentInput,
} from '@/services/financingDocuments'
import { financingSummary, type FinancingSummary } from '@/lib/financingUtils'
import { formatCurrency } from '@/lib/dateUtils'
import { useAuthStore } from '@/stores/authStore'
import { useToast } from '@/stores/toastStore'
import { queryKeys } from './queryKeys'

export function useFinancingsQuery() {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.financings(userId),
    queryFn: () => financingService.list(userId),
    enabled: !!userId,
  })
}

export function useFinancingInstallmentsQuery() {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.financingInstallments(userId),
    queryFn: () => financingInstallmentService.listByUser(userId),
    enabled: !!userId,
  })
}

export function useFinancingAmortizationsQuery() {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.financingAmortizations(userId),
    queryFn: () => financingAmortizationService.listByUser(userId),
    enabled: !!userId,
  })
}

export function useFinancingBalanceUpdatesQuery() {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.financingBalanceUpdates(userId),
    queryFn: () => financingBalanceService.listByUser(userId),
    enabled: !!userId,
  })
}

export function useFinancingDocumentsQuery() {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.financingDocuments(userId),
    queryFn: () => financingDocumentService.listByUser(userId),
    enabled: !!userId,
  })
}

export interface RichFinancing extends Financing {
  installments: FinancingInstallment[]
  amortizations: FinancingAmortization[]
  balanceUpdates: FinancingBalanceUpdate[]
  documents: FinancingDocument[]
  summary: FinancingSummary
}

/**
 * Every financing with its schedule, its amortisations, its documents and the
 * derived balance. Five queries for the whole screen rather than one per
 * financing, reshaped here so components never recompute the arithmetic.
 */
export function useFinancings() {
  const financings = useFinancingsQuery()
  const installments = useFinancingInstallmentsQuery()
  const amortizations = useFinancingAmortizationsQuery()
  const balanceUpdates = useFinancingBalanceUpdatesQuery()
  const documents = useFinancingDocumentsQuery()

  const data = useMemo<RichFinancing[]>(() => {
    const rows = financings.data ?? []
    const byFinancing = new Map<string, FinancingInstallment[]>()
    for (const row of installments.data ?? []) {
      const list = byFinancing.get(row.financing_id)
      if (list) list.push(row)
      else byFinancing.set(row.financing_id, [row])
    }
    const amortsBy = new Map<string, FinancingAmortization[]>()
    for (const row of amortizations.data ?? []) {
      const list = amortsBy.get(row.financing_id)
      if (list) list.push(row)
      else amortsBy.set(row.financing_id, [row])
    }
    const docsBy = new Map<string, FinancingDocument[]>()
    for (const row of documents.data ?? []) {
      const list = docsBy.get(row.financing_id)
      if (list) list.push(row)
      else docsBy.set(row.financing_id, [row])
    }
    const syncsBy = new Map<string, FinancingBalanceUpdate[]>()
    for (const row of balanceUpdates.data ?? []) {
      const list = syncsBy.get(row.financing_id)
      if (list) list.push(row)
      else syncsBy.set(row.financing_id, [row])
    }

    return rows.map((financing) => {
      const schedule = byFinancing.get(financing.id) ?? []
      const amorts = amortsBy.get(financing.id) ?? []
      return {
        ...financing,
        installments: schedule,
        amortizations: amorts,
        balanceUpdates: syncsBy.get(financing.id) ?? [],
        documents: docsBy.get(financing.id) ?? [],
        summary: financingSummary(
          schedule,
          amorts,
          undefined,
          financing.monthly_charges,
          financing.down_payment,
        ),
      }
    })
  }, [financings.data, installments.data, amortizations.data, balanceUpdates.data, documents.data])

  return {
    data,
    isLoading:
      financings.isLoading ||
      installments.isLoading ||
      amortizations.isLoading ||
      balanceUpdates.isLoading ||
      documents.isLoading,
  }
}

// Paying an installment or amortising reshapes the schedule, and the list page
// reads the balance off it, so the three queries always refresh together.
function useInvalidate() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.financingsAll() })
}

export function useAddFinancing() {
  const { toast } = useToast()
  const invalidate = useInvalidate()

  return useMutation({
    mutationFn: (data: FinancingCreate) => financingService.create(data),
    onSuccess: (_financing, data) => {
      invalidate()
      toast({
        title: 'Financiamento cadastrado.',
        description: `${data.total_installments} parcelas geradas.`,
      })
    },
    onError: (err: Error) =>
      toast({ title: 'Erro ao cadastrar financiamento', description: err.message, variant: 'destructive' }),
  })
}

export function useUpdateFinancing() {
  const { toast } = useToast()
  const invalidate = useInvalidate()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<FinancingEdit> }) =>
      financingService.update(id, data),
    onSuccess: () => { invalidate(); toast({ title: 'Financiamento atualizado.' }) },
    onError: (err: Error) =>
      toast({ title: 'Erro ao atualizar financiamento', description: err.message, variant: 'destructive' }),
  })
}

export function useRemoveFinancing() {
  const { toast } = useToast()
  const invalidate = useInvalidate()

  return useMutation({
    mutationFn: (id: string) => financingService.remove(id),
    onSuccess: () => { invalidate(); toast({ title: 'Financiamento excluído.' }) },
    onError: (err: Error) =>
      toast({ title: 'Erro ao excluir financiamento', description: err.message, variant: 'destructive' }),
  })
}

export interface PayInstallmentInput {
  installment: FinancingInstallment
  paidAt: string
  paidAmount: number
  totalInstallments: number
}

export function usePayFinancingInstallment() {
  const { toast } = useToast()
  const invalidate = useInvalidate()

  return useMutation({
    mutationFn: ({ installment, paidAt, paidAmount }: PayInstallmentInput) =>
      financingInstallmentService.pay(installment.id, { paidAt, paidAmount }),
    onSuccess: (_row, { installment, totalInstallments }) => {
      invalidate()
      toast({ title: `Parcela ${installment.number}/${totalInstallments} paga.` })
    },
    onError: (err: Error) =>
      toast({ title: 'Erro ao registrar pagamento', description: err.message, variant: 'destructive' }),
  })
}

export function useUnpayFinancingInstallment() {
  const { toast } = useToast()
  const invalidate = useInvalidate()

  return useMutation({
    mutationFn: (installment: FinancingInstallment) =>
      financingInstallmentService.unpay(installment.id),
    onSuccess: (_row, installment) => {
      invalidate()
      toast({ title: `Parcela ${installment.number} marcada como pendente.` })
    },
    onError: (err: Error) =>
      toast({ title: 'Erro ao reabrir parcela', description: err.message, variant: 'destructive' }),
  })
}

export function useAmortizeFinancing() {
  const { toast } = useToast()
  const invalidate = useInvalidate()

  return useMutation({
    mutationFn: (input: AmortizeInput) => financingAmortizationService.create(input),
    onSuccess: ({ settled, monthsSaved, interestSaved, newInstallment }, { amount, effect }) => {
      invalidate()
      if (settled) {
        toast({
          title: 'Financiamento quitado!',
          description: `Amortização de ${formatCurrency(amount)} cobriu o saldo devedor.`,
        })
        return
      }
      toast({
        title: `Amortização de ${formatCurrency(amount)} registrada.`,
        description: (effect === 'prazo'
          ? `${monthsSaved} ${monthsSaved === 1 ? 'parcela' : 'parcelas'} a menos`
          : `Nova parcela: ${formatCurrency(newInstallment)}`)
          + ` · ${formatCurrency(interestSaved)} de juros evitados.`,
      })
    },
    onError: (err: Error) =>
      toast({ title: 'Erro ao amortizar', description: err.message, variant: 'destructive' }),
  })
}

/**
 * Copies the statement's saldo devedor and meses restantes into the schedule.
 * For a TR-indexed contract this is the only way the projection stays honest —
 * the index is not forecastable, so the table is re-anchored instead.
 */
export function useSyncFinancingBalance() {
  const { toast } = useToast()
  const invalidate = useInvalidate()

  return useMutation({
    mutationFn: (input: SyncBalanceInput) => financingBalanceService.create(input),
    onSuccess: ({ installment, term }) => {
      invalidate()
      toast({
        title: 'Saldo atualizado pelo extrato.',
        description: `${term} parcelas de ${formatCurrency(installment)} daqui em diante.`,
      })
    },
    onError: (err: Error) =>
      toast({ title: 'Erro ao atualizar saldo', description: err.message, variant: 'destructive' }),
  })
}

export function useUploadFinancingDocument() {
  const userId = useAuthStore((s) => s.user!.id)
  const { toast } = useToast()
  const invalidate = useInvalidate()

  return useMutation({
    mutationFn: (input: UploadDocumentInput) => financingDocumentService.upload(userId, input),
    onSuccess: (doc) => { invalidate(); toast({ title: `"${doc.name}" anexado.` }) },
    onError: (err: Error) =>
      toast({ title: 'Erro ao anexar arquivo', description: err.message, variant: 'destructive' }),
  })
}

export function useRemoveFinancingDocument() {
  const { toast } = useToast()
  const invalidate = useInvalidate()

  return useMutation({
    mutationFn: (doc: FinancingDocument) => financingDocumentService.remove(doc),
    onSuccess: () => { invalidate(); toast({ title: 'Arquivo removido.' }) },
    onError: (err: Error) =>
      toast({ title: 'Erro ao remover arquivo', description: err.message, variant: 'destructive' }),
  })
}
