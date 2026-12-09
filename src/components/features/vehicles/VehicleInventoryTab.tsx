import { useState } from 'react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PlusIcon, DotsHorizontalIcon, Pencil1Icon, TrashIcon, MagnifyingGlassIcon } from '@radix-ui/react-icons'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { clsx } from 'clsx'
import type { Vehicle, VehicleCategory } from '@/domain'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/features/ConfirmDialog'
import { VehicleDialog } from './VehicleDialog'
import { SellVehicleDialog } from './SellVehicleDialog'
import { useRemoveVehicle } from '@/hooks/useVehicles'
import { formatDate } from '@/lib/dateUtils'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { maskMoney } from '@/lib/money'


interface Props {
  vehicles: Vehicle[]
  isLoading: boolean
}

export function VehicleInventoryTab({ vehicles, isLoading }: Props) {
  const { hideValues } = useHideValuesStore()
  const [addOpen, setAddOpen] = useState(false)
  const [editVehicle, setEditVehicle] = useState<Vehicle | null>(null)
  const [sellVehicleId, setSellVehicleId] = useState<string | null>(null)
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<VehicleCategory | 'all'>('all')
  const removeVehicle = useRemoveVehicle()

  const filtered = vehicles.filter((v) => {
    const matchSearch = !search || v.name.toLowerCase().includes(search.toLowerCase())
    const matchCategory = categoryFilter === 'all' || v.category === categoryFilter
    return matchSearch && matchCategory
  })

  const total = filtered.reduce((sum, v) => sum + v.purchase_price, 0)

  return (
    <div className="space-y-4">

      {/* ── Toolbar ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Search — grows, wraps alone on very small screens */}
        <div className="relative flex-1 min-w-[160px]">
          <MagnifyingGlassIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-label-3" />
          <input
            type="text"
            placeholder="Buscar veículo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg bg-fill py-2 pl-8 pr-3 text-base text-foreground placeholder:text-label-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/35"
          />
        </div>

        {/* Filters + Add — group stays together, wraps as a unit */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <SegmentedControl
            aria-label="Filtrar por tipo"
            size="sm"
            value={categoryFilter}
            onChange={setCategoryFilter}
            className="w-auto min-w-[13rem]"
            segments={[
              { value: 'all', label: 'Todos' },
              { value: 'moto', label: 'Motos' },
              { value: 'carro', label: 'Carros' },
            ]}
          />
          <Button onClick={() => setAddOpen(true)}>
            <PlusIcon className="h-4 w-4" />
            Adicionar
          </Button>
        </div>
      </div>

      <p className="text-sm text-label-2">
        {filtered.length} {filtered.length === 1 ? 'veículo' : 'veículos'} em estoque
        {search && vehicles.length !== filtered.length && ` (de ${vehicles.length})`}
      </p>

      {/* ── Skeleton ────────────────────────────────────────────────────────── */}
      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-card shadow-card animate-pulse" />
          ))}
        </div>
      )}

      {/* ── Empty ───────────────────────────────────────────────────────────── */}
      {!isLoading && filtered.length === 0 && (
        <div className="py-12 text-center text-sm text-label-2">
          {search ? 'Nenhum veículo encontrado.' : 'Nenhum veículo em estoque.'}
        </div>
      )}

      {/* ── List ────────────────────────────────────────────────────────────── */}
      {!isLoading && filtered.length > 0 && (
        <div className="rounded-2xl bg-card shadow-card divide-y divide-separator">
          {filtered.map((v) => (
            <div key={v.id} className="px-4 py-3">

              {/* Mobile layout: 3-dot top-right, Vender bottom-right */}
              <div className="sm:hidden">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground truncate">{v.name}</p>
                      <span className={clsx(
                        'flex-shrink-0 rounded-full px-1.5 py-0.5 text-2xs font-semibold',
                        v.category === 'moto'
                          ? 'bg-primary/15 text-primary'
                          : 'bg-primary/10 text-primary'
                      )}>
                        {v.category === 'moto' ? 'Moto' : 'Carro'}
                      </span>
                    </div>
                    {v.purchase_date && (
                      <p className="mt-0.5 text-xs text-label-2">
                        Comprado em {formatDate(v.purchase_date)}
                      </p>
                    )}
                    {v.notes && (
                      <p className="text-xs text-label-2">{v.notes}</p>
                    )}
                  </div>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-label-2 transition-colors hover:bg-fill-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40 active:scale-95"
                        aria-label="Opções"
                      >
                        <DotsHorizontalIcon className="h-4 w-4" />
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        sideOffset={4}
                        className="z-[60] min-w-[180px] rounded-xl bg-material p-1 shadow-popover ring-1 ring-separator backdrop-blur-material data-[state=open]:animate-fade-in"
                      >
                        <DropdownMenu.Item
                          onSelect={() => setEditVehicle(v)}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-base text-foreground outline-none data-[highlighted]:bg-fill-2"
                        >
                          <Pencil1Icon className="h-3.5 w-3.5 text-label-2" />
                          Editar
                        </DropdownMenu.Item>
                        <DropdownMenu.Separator className="my-1 h-px bg-separator" />
                        <DropdownMenu.Item
                          onSelect={() => setConfirmRemoveId(v.id)}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-base text-danger outline-none data-[highlighted]:bg-danger/12"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          Excluir
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-sm font-semibold tabular text-foreground">
                    {maskMoney(v.purchase_price, hideValues)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSellVehicleId(v.id)}
                    className="rounded-md bg-success/10 px-3 py-2 text-xs font-semibold text-success transition-colors hover:bg-success/20 dark:text-success active:scale-95"
                  >
                    Vender
                  </button>
                </div>
              </div>

              {/* Desktop layout (sm+): single row */}
              <div className="hidden sm:flex items-center gap-x-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground truncate">{v.name}</p>
                    <span className={clsx(
                      'flex-shrink-0 rounded-full px-1.5 py-0.5 text-2xs font-semibold',
                      v.category === 'moto'
                        ? 'bg-primary/15 text-primary'
                        : 'bg-primary/10 text-primary'
                    )}>
                      {v.category === 'moto' ? 'Moto' : 'Carro'}
                    </span>
                  </div>
                  {v.purchase_date && (
                    <p className="mt-0.5 text-xs text-label-2">
                      Comprado em {formatDate(v.purchase_date)}
                    </p>
                  )}
                  {v.notes && (
                    <p className="text-xs text-label-2">{v.notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tabular text-foreground">
                    {maskMoney(v.purchase_price, hideValues)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSellVehicleId(v.id)}
                    className="rounded-md bg-success/10 px-3 py-2 text-xs font-semibold text-success transition-colors hover:bg-success/20 dark:text-success active:scale-95"
                  >
                    Vender
                  </button>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-label-2 transition-colors hover:bg-fill-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40 active:scale-95"
                        aria-label="Opções"
                      >
                        <DotsHorizontalIcon className="h-4 w-4" />
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        sideOffset={4}
                        className="z-[60] min-w-[180px] rounded-xl bg-material p-1 shadow-popover ring-1 ring-separator backdrop-blur-material data-[state=open]:animate-fade-in"
                      >
                        <DropdownMenu.Item
                          onSelect={() => setEditVehicle(v)}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-base text-foreground outline-none data-[highlighted]:bg-fill-2"
                        >
                          <Pencil1Icon className="h-3.5 w-3.5 text-label-2" />
                          Editar
                        </DropdownMenu.Item>
                        <DropdownMenu.Separator className="my-1 h-px bg-separator" />
                        <DropdownMenu.Item
                          onSelect={() => setConfirmRemoveId(v.id)}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-base text-danger outline-none data-[highlighted]:bg-danger/12"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          Excluir
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>
              </div>

            </div>
          ))}

          {/* Total */}
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm font-medium text-foreground">Total investido</span>
            <span className="text-sm font-semibold tabular text-foreground">
              {maskMoney(total, hideValues)}
            </span>
          </div>
        </div>
      )}

      <VehicleDialog open={addOpen} onOpenChange={setAddOpen} />

      <VehicleDialog
        open={!!editVehicle}
        onOpenChange={(o) => { if (!o) setEditVehicle(null) }}
        vehicle={editVehicle ?? undefined}
      />

      <SellVehicleDialog
        open={!!sellVehicleId}
        onOpenChange={(o) => { if (!o) setSellVehicleId(null) }}
        activeVehicles={vehicles}
        preselectedVehicleId={sellVehicleId ?? undefined}
      />

      <ConfirmDialog
        open={!!confirmRemoveId}
        onOpenChange={(o) => { if (!o) setConfirmRemoveId(null) }}
        title="Excluir veículo"
        description="O veículo será removido do estoque permanentemente. Qualquer venda registrada para ele — incluindo parcelas recebidas e pagamentos avulsos — também será excluída e não aparecerá mais no histórico."
        confirmLabel="Excluir"
        onConfirm={() => {
          if (confirmRemoveId) removeVehicle.mutate(confirmRemoveId, { onSuccess: () => setConfirmRemoveId(null) })
        }}
        loading={removeVehicle.isPending}
      />
    </div>
  )
}
