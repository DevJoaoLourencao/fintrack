import type { FinancingItem, FinancingKind } from '@/domain'

export interface ItemField {
  key: string
  label: string
  type: 'text' | 'number'
  placeholder?: string
  /** Takes the full row in the two-column grid. */
  wide?: boolean
}

export const FINANCING_KINDS: { key: FinancingKind; label: string; hint: string }[] = [
  { key: 'imovel', label: 'Imóvel', hint: 'Apartamento, casa, terreno' },
  { key: 'veiculo', label: 'Veículo', hint: 'Carro, moto, caminhão' },
  { key: 'outro', label: 'Outro', hint: 'Equipamento, maquinário, consórcio' },
]

/**
 * One list per kind, read by both the wizard step that fills the ficha and the
 * overview that displays it — two copies of these labels would drift apart the
 * first time a field is added.
 */
export const ITEM_FIELDS: Record<FinancingKind, ItemField[]> = {
  imovel: [
    { key: 'tipo', label: 'Tipo', type: 'text', placeholder: 'Apartamento, casa, terreno' },
    { key: 'matricula', label: 'Matrícula', type: 'text', placeholder: 'Nº do registro' },
    { key: 'endereco', label: 'Endereço', type: 'text', placeholder: 'Rua, avenida...', wide: true },
    { key: 'numero', label: 'Número', type: 'text' },
    { key: 'complemento', label: 'Complemento', type: 'text', placeholder: 'Apto, bloco' },
    { key: 'bairro', label: 'Bairro', type: 'text' },
    { key: 'cep', label: 'CEP', type: 'text', placeholder: '00000-000' },
    { key: 'cidade', label: 'Cidade', type: 'text' },
    { key: 'uf', label: 'UF', type: 'text', placeholder: 'SP' },
    { key: 'area_m2', label: 'Área (m²)', type: 'number' },
    { key: 'quartos', label: 'Quartos', type: 'number' },
    { key: 'vagas', label: 'Vagas', type: 'number' },
  ],
  veiculo: [
    { key: 'marca', label: 'Marca', type: 'text', placeholder: 'Honda, VW...' },
    { key: 'modelo', label: 'Modelo', type: 'text', placeholder: 'Civic EXL' },
    { key: 'ano', label: 'Ano', type: 'number', placeholder: '2020' },
    { key: 'cor', label: 'Cor', type: 'text' },
    { key: 'placa', label: 'Placa', type: 'text', placeholder: 'ABC1D23' },
    { key: 'km', label: 'Quilometragem', type: 'number' },
    { key: 'renavam', label: 'Renavam', type: 'text' },
    { key: 'chassi', label: 'Chassi', type: 'text' },
  ],
  outro: [
    { key: 'descricao', label: 'Descrição do bem', type: 'text', placeholder: 'O que foi financiado', wide: true },
  ],
}

export function kindLabel(kind: FinancingKind): string {
  return FINANCING_KINDS.find((k) => k.key === kind)?.label ?? 'Outro'
}

const asRecord = (item: FinancingItem | null): Record<string, unknown> =>
  (item ?? {}) as Record<string, unknown>

/** The one-liner that identifies the bem on a card, when the ficha has enough. */
export function itemSummary(kind: FinancingKind, item: FinancingItem | null): string | null {
  const v = asRecord(item)
  const txt = (k: string) => (typeof v[k] === 'string' && v[k] ? String(v[k]) : null)
  const num = (k: string) => (typeof v[k] === 'number' ? (v[k] as number) : null)

  if (kind === 'veiculo') {
    const parts = [txt('marca'), txt('modelo'), num('ano')?.toString(), txt('placa')].filter(Boolean)
    return parts.length > 0 ? parts.join(' · ') : null
  }
  if (kind === 'imovel') {
    const local = [txt('endereco'), txt('numero')].filter(Boolean).join(', ')
    const cidade = [txt('cidade'), txt('uf')].filter(Boolean).join('/')
    const parts = [txt('tipo'), local || null, cidade || null].filter(Boolean)
    return parts.length > 0 ? parts.join(' · ') : null
  }
  return txt('descricao')
}

/** Only what was actually filled in, in the order the fields are declared. */
export function filledFields(kind: FinancingKind, item: FinancingItem | null) {
  const v = asRecord(item)
  return ITEM_FIELDS[kind]
    .map((f) => ({ field: f, value: v[f.key] }))
    .filter(({ value }) => value !== undefined && value !== null && value !== '')
}
