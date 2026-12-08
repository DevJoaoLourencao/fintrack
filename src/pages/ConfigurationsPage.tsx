import { useState } from 'react'
import { PlusIcon } from '@radix-ui/react-icons'
import { Button } from '@/components/ui/Button'
import { Page } from '@/components/ui/Page'
import { Section } from '@/components/ui/Card'
import { List, Row } from '@/components/ui/List'
import { Switch } from '@/components/ui/Form'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { CardList } from '@/components/features/cards/CardList'
import { CardDialog } from '@/components/features/cards/CardDialog'
import { CategoryList } from '@/components/features/categories/CategoryList'
import { CategoryDialog } from '@/components/features/categories/CategoryDialog'
import { useNavStore, CONFIGURABLE_NAV_KEYS, type NavKey } from '@/stores/navStore'

const NAV_LABELS: Record<NavKey, string> = {
  lancamentos:    'Lançamentos',
  motos:          'Loja de Veículos',
  investimentos:  'Investimentos',
  bens:           'Meus Bens',
  financiamentos: 'Financiamentos',
}

type Tab = 'cards' | 'categories' | 'menu'

export function ConfigurationsPage() {
  const [cardDialogOpen, setCardDialogOpen] = useState(false)
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('cards')
  const { isVisible, toggle } = useNavStore()

  return (
    <Page title="Configurações">
      <SegmentedControl
        aria-label="Seção das configurações"
        value={tab}
        onChange={setTab}
        className="sm:max-w-sm"
        segments={[
          { value: 'cards', label: 'Cartões' },
          { value: 'categories', label: 'Categorias' },
          { value: 'menu', label: 'Menu' },
        ]}
      />

      {tab === 'cards' && (
        <Section
          title="Meus cartões"
          action={
            <Button size="sm" variant="tinted" onClick={() => setCardDialogOpen(true)}>
              <PlusIcon className="h-3.5 w-3.5" />
              Adicionar
            </Button>
          }
        >
          <CardList />
          <CardDialog open={cardDialogOpen} onOpenChange={setCardDialogOpen} />
        </Section>
      )}

      {tab === 'categories' && (
        <Section
          title="Minhas categorias"
          action={
            <Button size="sm" variant="tinted" onClick={() => setCategoryDialogOpen(true)}>
              <PlusIcon className="h-3.5 w-3.5" />
              Adicionar
            </Button>
          }
        >
          <CategoryList />
          <CategoryDialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen} />
        </Section>
      )}

      {tab === 'menu' && (
        <Section
          title="Itens do menu"
          description="Dashboard e Configurações estão sempre visíveis."
          className="max-w-lg"
        >
          <List>
            {CONFIGURABLE_NAV_KEYS.map((key) => (
              <Row
                key={key}
                title={NAV_LABELS[key]}
                trailing={
                  <Switch
                    checked={isVisible(key)}
                    onCheckedChange={() => toggle(key)}
                    aria-label={`Mostrar ${NAV_LABELS[key]} no menu`}
                  />
                }
              />
            ))}
          </List>
        </Section>
      )}
    </Page>
  )
}
