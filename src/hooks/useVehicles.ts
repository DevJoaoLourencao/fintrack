import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { RichVehicleSale, VehicleCreate, VehicleSaleCreate } from '@/domain'
import type { VehicleSaleUpdate } from '@/services/vehicles'
import { vehicleService, vehicleSaleService } from '@/services/vehicles'
import { useAuthStore } from '@/stores/authStore'
import { useToast } from '@/stores/toastStore'
import { formatCurrency } from '@/lib/dateUtils'
import { queryKeys } from './queryKeys'

export function useVehiclesQuery() {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.vehicles(userId),
    queryFn: () => vehicleService.list(userId),
    enabled: !!userId,
  })
}

export function useVehicleSalesQuery() {
  const userId = useAuthStore((s) => s.user!.id)
  return useQuery({
    queryKey: queryKeys.vehicleSales(userId),
    queryFn: () => vehicleSaleService.list(userId),
    enabled: !!userId,
  })
}

function useInvalidateAll() {
  const userId = useAuthStore((s) => s.user!.id)
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.vehicles(userId) })
    queryClient.invalidateQueries({ queryKey: queryKeys.vehicleSales(userId) })
  }
}

export function useAddVehicle() {
  const userId = useAuthStore((s) => s.user!.id)
  const { toast } = useToast()
  const invalidate = useInvalidateAll()

  return useMutation({
    mutationFn: (data: VehicleCreate) => vehicleService.create(userId, data),
    onSuccess: () => { invalidate(); toast({ title: 'Veículo adicionado ao estoque.' }) },
    onError: (err: Error) => toast({ title: 'Erro ao adicionar veículo', description: err.message, variant: 'destructive' }),
  })
}

export function useUpdateVehicle() {
  const { toast } = useToast()
  const invalidate = useInvalidateAll()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<VehicleCreate> }) =>
      vehicleService.update(id, data),
    onSuccess: () => { invalidate(); toast({ title: 'Veículo atualizado.' }) },
    onError: (err: Error) => toast({ title: 'Erro ao atualizar veículo', description: err.message, variant: 'destructive' }),
  })
}

export function useRemoveVehicle() {
  const { toast } = useToast()
  const invalidate = useInvalidateAll()

  return useMutation({
    mutationFn: (id: string) => vehicleService.remove(id),
    onSuccess: () => { invalidate(); toast({ title: 'Veículo removido.' }) },
    onError: (err: Error) => toast({ title: 'Erro ao remover veículo', description: err.message, variant: 'destructive' }),
  })
}

export function useSellVehicle() {
  const userId = useAuthStore((s) => s.user!.id)
  const { toast } = useToast()
  const invalidate = useInvalidateAll()

  return useMutation({
    mutationFn: (data: VehicleSaleCreate) => vehicleSaleService.create(userId, data),
    onSuccess: () => { invalidate(); toast({ title: 'Venda registrada.' }) },
    onError: (err: Error) => toast({ title: 'Erro ao registrar venda', description: err.message, variant: 'destructive' }),
  })
}

export function useUpdateVehicleSale() {
  const { toast } = useToast()
  const invalidate = useInvalidateAll()

  return useMutation({
    mutationFn: ({ sale, data }: { sale: RichVehicleSale; data: VehicleSaleUpdate }) =>
      vehicleSaleService.updateSaleAndSyncVehicle(sale, data),
    onSuccess: () => { invalidate(); toast({ title: 'Venda atualizada.' }) },
    onError: (err: Error) => toast({ title: 'Erro ao atualizar venda', description: err.message, variant: 'destructive' }),
  })
}

export function useMarkInstallmentPaid() {
  const { toast } = useToast()
  const invalidate = useInvalidateAll()

  return useMutation({
    mutationFn: (sale: RichVehicleSale) => vehicleSaleService.markInstallmentPaid(sale),
    onSuccess: ({ installmentsPaid, settled }, sale) => {
      invalidate()
      toast({
        title: settled
          ? 'Venda quitada! Movida para o histórico.'
          : `Parcela ${installmentsPaid}/${sale.installments_count} registrada.`,
      })
    },
    onError: (err: Error) => toast({ title: 'Erro ao registrar parcela', description: err.message, variant: 'destructive' }),
  })
}

export function useUnmarkInstallmentPaid() {
  const { toast } = useToast()
  const invalidate = useInvalidateAll()

  return useMutation({
    mutationFn: (sale: RichVehicleSale) =>
      vehicleSaleService.updateSaleAndSyncVehicle(sale, {
        installments_paid: Math.max(0, sale.installments_paid - 1),
      }),
    onSuccess: (_, sale) => {
      invalidate()
      const newPaid = Math.max(0, sale.installments_paid - 1)
      toast({ title: `Parcela ${newPaid + 1} removida. Agora ${newPaid}/${sale.installments_count} pagas.` })
    },
    onError: (err: Error) => toast({ title: 'Erro ao remover parcela', description: err.message, variant: 'destructive' }),
  })
}

export function useAddExtraPayment() {
  const { toast } = useToast()
  const invalidate = useInvalidateAll()

  return useMutation({
    mutationFn: ({ sale, amount }: { sale: RichVehicleSale; amount: number }) =>
      vehicleSaleService.addExtraPayment(sale, amount),
    onSuccess: ({ settled }, { amount }) => {
      invalidate()
      toast({
        title: `Pagamento avulso de ${formatCurrency(amount)} registrado.`,
        description: settled ? 'Venda quitada! Movida para o histórico.' : undefined,
      })
    },
    onError: (err: Error) => toast({ title: 'Erro ao registrar pagamento', description: err.message, variant: 'destructive' }),
  })
}

export function useRemoveVehicleSale() {
  const { toast } = useToast()
  const invalidate = useInvalidateAll()

  return useMutation({
    mutationFn: (sale: RichVehicleSale) => vehicleSaleService.remove(sale),
    onSuccess: () => { invalidate(); toast({ title: 'Venda cancelada. Veículo voltou ao estoque.' }) },
    onError: (err: Error) => toast({ title: 'Erro ao cancelar venda', description: err.message, variant: 'destructive' }),
  })
}
