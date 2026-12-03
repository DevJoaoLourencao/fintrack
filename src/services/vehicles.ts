import type { RichVehicleSale, Vehicle, VehicleCreate, VehicleSale, VehicleSaleCreate, VehicleStatus } from '@/domain'
import { supabase } from '@/lib/supabase'
import { isSaleSettled } from '@/lib/vehicleUtils'

export const vehicleService = {
  async list(userId: string): Promise<Vehicle[]> {
    const { data, error } = await supabase
      .from('vehicles')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (error) throw error
    return data as Vehicle[]
  },

  async create(userId: string, data: VehicleCreate): Promise<Vehicle> {
    const { data: row, error } = await supabase
      .from('vehicles')
      .insert({ ...data, user_id: userId })
      .select()
      .single()
    if (error) throw error
    return row as Vehicle
  },

  async update(id: string, data: Partial<VehicleCreate>): Promise<Vehicle> {
    const { data: row, error } = await supabase
      .from('vehicles')
      .update(data)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return row as Vehicle
  },

  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('vehicles').delete().eq('id', id)
    if (error) throw error
  },
}

export type VehicleSaleUpdate = Partial<Omit<VehicleSale, 'id' | 'user_id' | 'vehicle_id' | 'created_at'>>

// Raw sale row write. Anything that can change settlement must go through
// `updateSaleAndSyncVehicle` instead, so `vehicles.status` never drifts.
async function updateSaleRow(id: string, data: VehicleSaleUpdate): Promise<VehicleSale> {
  const { data: row, error } = await supabase
    .from('vehicle_sales')
    .update(data)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return row as VehicleSale
}

// Every writable field of a sale as it is *before* a write, so a failed
// follow-up write can put the row back exactly how it was.
function saleSnapshot(sale: VehicleSale): VehicleSaleUpdate {
  return {
    total_sale_price: sale.total_sale_price,
    cash_amount: sale.cash_amount,
    installments_count: sale.installments_count,
    installments_amount: sale.installments_amount,
    installments_paid: sale.installments_paid,
    extra_paid: sale.extra_paid,
    trade_description: sale.trade_description,
    trade_value: sale.trade_value,
    notes: sale.notes,
    sale_date: sale.sale_date,
    completed: sale.completed,
  }
}

// Sale and vehicle live in two tables, so a write to both is two requests.
// If the vehicle write fails we undo the sale write instead of leaving the
// pair in disagreement.
async function syncVehicleStatus(
  vehicleId: string,
  status: VehicleStatus,
  rollback: () => PromiseLike<unknown>
): Promise<void> {
  const { error } = await supabase.from('vehicles').update({ status }).eq('id', vehicleId)
  if (!error) return
  try {
    await rollback()
  } catch {
    // Nothing else to undo — surface the original failure below.
  }
  throw error
}

export const vehicleSaleService = {
  async list(userId: string): Promise<RichVehicleSale[]> {
    const { data, error } = await supabase
      .from('vehicle_sales')
      .select('*, vehicle:vehicles(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data as unknown as Array<VehicleSale & { vehicle: Vehicle }>).map((row) => ({
      ...row,
      vehicle: row.vehicle,
    }))
  },

  async create(userId: string, saleData: VehicleSaleCreate): Promise<VehicleSale> {
    const { data: row, error } = await supabase
      .from('vehicle_sales')
      .insert({ ...saleData, user_id: userId })
      .select()
      .single()
    if (error) throw error
    const sale = row as VehicleSale
    await syncVehicleStatus(
      saleData.vehicle_id,
      isSaleSettled(saleData) ? 'sold' : 'receivable',
      () => supabase.from('vehicle_sales').delete().eq('id', sale.id)
    )
    return sale
  },

  async markInstallmentPaid(sale: RichVehicleSale): Promise<{ installmentsPaid: number; settled: boolean }> {
    // Never go past the contracted number of installments.
    const newPaid = Math.min(sale.installments_count, sale.installments_paid + 1)
    if (newPaid === sale.installments_paid) {
      return { installmentsPaid: sale.installments_paid, settled: isSaleSettled(sale) }
    }
    const settled = isSaleSettled({ ...sale, installments_paid: newPaid })
    await updateSaleRow(sale.id, { installments_paid: newPaid, completed: settled })
    if (settled) {
      await syncVehicleStatus(sale.vehicle_id, 'sold', () => updateSaleRow(sale.id, saleSnapshot(sale)))
    }
    return { installmentsPaid: newPaid, settled }
  },

  async update(id: string, data: VehicleSaleUpdate): Promise<VehicleSale> {
    return updateSaleRow(id, data)
  },

  // Editing a sale can flip it between settled and pending, so `completed` is
  // derived from the merged values and the vehicle status follows it.
  async updateSaleAndSyncVehicle(sale: RichVehicleSale, data: VehicleSaleUpdate): Promise<VehicleSale> {
    const settled = isSaleSettled({ ...sale, ...data })
    const row = await updateSaleRow(sale.id, { ...data, completed: settled })
    await syncVehicleStatus(
      sale.vehicle_id,
      settled ? 'sold' : 'receivable',
      () => updateSaleRow(sale.id, saleSnapshot(sale))
    )
    return row
  },

  // An ad-hoc payment can cover the whole remaining balance, which settles the
  // sale just like receiving the last installment does.
  async addExtraPayment(sale: RichVehicleSale, amount: number): Promise<{ extraPaid: number; settled: boolean }> {
    const extraPaid = sale.extra_paid + amount
    const settled = isSaleSettled({ ...sale, extra_paid: extraPaid })
    await updateSaleRow(sale.id, settled ? { extra_paid: extraPaid, completed: true } : { extra_paid: extraPaid })
    if (settled) {
      await syncVehicleStatus(sale.vehicle_id, 'sold', () => updateSaleRow(sale.id, saleSnapshot(sale)))
    }
    return { extraPaid, settled }
  },

  // Deleting the sale first made the second step unrecoverable: a failure left
  // the vehicle marked sold with no sale backing it. Returning it to stock first
  // is the revertible order — if the delete fails, the status goes back.
  async remove(sale: RichVehicleSale): Promise<void> {
    const previousStatus = sale.vehicle.status

    const { error: vErr } = await supabase
      .from('vehicles')
      .update({ status: 'active' })
      .eq('id', sale.vehicle_id)
    if (vErr) throw vErr

    const { error } = await supabase.from('vehicle_sales').delete().eq('id', sale.id)
    if (error) {
      await supabase
        .from('vehicles')
        .update({ status: previousStatus })
        .eq('id', sale.vehicle_id)
      throw error
    }
  },
}
