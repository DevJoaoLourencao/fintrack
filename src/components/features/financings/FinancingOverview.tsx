import { clsx } from 'clsx'
import type { RichFinancing } from '@/hooks/useFinancings'
import {
  FINANCING_SYSTEM_LABELS,
  amortizationTotals,
  monthlyToAnnualRate,
} from '@/lib/financingUtils'
import { formatDate } from '@/lib/dateUtils'
import { useMoney } from '@/hooks/useMoney'
import { ITEM_FIELDS, filledFields, kindLabel } from './itemFields'


function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={clsx('text-sm tabular-nums', muted ? 'text-muted-foreground' : 'font-medium text-foreground')}>
        {value}
      </span>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-1.5 text-sm font-semibold text-foreground">{title}</h3>
      <div className="divide-y divide-border rounded-xl border border-border px-4">{children}</div>
    </div>
  )
}

/**
 * The contract as signed and the ficha of the bem — everything that does not
 * change month to month. The moving parts live in the parcelamento view.
 */
export function FinancingOverview({ financing }: { financing: RichFinancing }) {
  const money = useMoney()
  const { summary } = financing
  const ficha = filledFields(financing.kind, financing.item)
  const economia = amortizationTotals(financing.amortizations)
  const pending = ITEM_FIELDS[financing.kind].length - ficha.length

  return (
    <div className="space-y-4">
      <Section title="Contrato">
        <Row label="Tipo" value={kindLabel(financing.kind)} />
        {financing.lender && <Row label="Banco / credor" value={financing.lender} />}
        <Row label="Valor financiado" value={money(financing.principal)} />
        {financing.down_payment > 0 && (
          <>
            <Row label="Entrada" value={money(financing.down_payment)} />
            <Row
              label="Valor do bem"
              value={money(financing.principal + financing.down_payment)}
            />
          </>
        )}
        <Row label="Sistema" value={FINANCING_SYSTEM_LABELS[financing.system]} />
        <Row
          label="Juros"
          value={`${financing.monthly_rate.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}% a.m. · ${monthlyToAnnualRate(
            financing.monthly_rate
          ).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% a.a.`}
        />
        <Row label="Prazo contratado" value={`${financing.total_installments} parcelas`} />
        <Row label="Primeiro vencimento" value={formatDate(financing.first_due_date)} />
        {financing.monthly_charges > 0 && (
          <Row label="Seguros e taxas" value={`${money(financing.monthly_charges)} por mês`} />
        )}
      </Section>

      <Section title={`Ficha do bem · ${kindLabel(financing.kind)}`}>
        {ficha.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">
            Nenhum detalhe preenchido. Use "Editar" para completar a ficha.
          </p>
        ) : (
          <>
            {ficha.map(({ field, value }) => (
              <Row
                key={field.key}
                label={field.label}
                value={typeof value === 'number' ? value.toLocaleString('pt-BR') : String(value)}
              />
            ))}
            {pending > 0 && (
              <p className="py-2 text-xs text-muted-foreground">
                {pending} {pending === 1 ? 'campo ainda em branco' : 'campos ainda em branco'}.
              </p>
            )}
          </>
        )}
      </Section>

      <Section title="Resumo">
        {/* O desembolsado inclui a entrada: ela e o maior pagamento unico do
            contrato e ficava de fora de toda conta. */}
        <Row label="Total desembolsado" value={money(summary.paidAmount)} />
        <Row label="Falta pagar" value={money(summary.remainingToPay)} />
        <Row label="Custo total" value={money(summary.totalCost)} />
        {financing.down_payment > 0 && (
          <p className="py-2 text-xs text-muted-foreground">
            O desembolsado inclui a entrada de {money(financing.down_payment)}.
          </p>
        )}
      </Section>

      {(economia.count > 0 || financing.notes) && (
        <Section title="Amortizações e observações">
          {economia.count > 0 && (
            <>
              <Row label="Amortizado" value={money(economia.amount)} />
              <Row
                label="Juros evitados (estimativa)"
                value={money(economia.interestSaved)}
              />
              {economia.monthsSaved > 0 && (
                <Row label="Parcelas a menos" value={String(economia.monthsSaved)} />
              )}
            </>
          )}
          {financing.notes && <Row label="Observações" value={financing.notes} muted />}
        </Section>
      )}
    </div>
  )
}
