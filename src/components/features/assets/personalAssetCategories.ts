import type { PersonalAssetCategory } from '@/domain'

export const PERSONAL_ASSET_CATEGORIES: { key: PersonalAssetCategory; label: string; color: string }[] = [
  { key: 'imovel',  label: 'Imóvel',   color: '#6366f1' },
  { key: 'veiculo', label: 'Veículo',  color: '#f59e0b' },
  { key: 'outros',  label: 'Outros',   color: '#94a3b8' },
]
