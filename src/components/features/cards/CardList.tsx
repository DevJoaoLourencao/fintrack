import { useState } from 'react'
import { Pencil1Icon, TrashIcon } from '@radix-ui/react-icons'
import type { Card } from '@/domain'
import { useCardsQuery, useDeleteCard } from '@/hooks/useCards'
import { List, Row } from '@/components/ui/List'
import { EmptyState } from '@/components/ui/Page'
import { ICON_BUTTON } from '@/components/ui/iconButton'
import { ConfirmDialog } from '../ConfirmDialog'
import { CardDialog } from './CardDialog'

export function CardList() {
  const { data: cards = [], isLoading, error } = useCardsQuery()
  const deleteCard = useDeleteCard()

  const [editCard, setEditCard] = useState<Card | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  if (isLoading) {
    return <div className="h-32 animate-pulse rounded-2xl bg-fill" />
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-danger/10 px-4 py-3 text-base text-danger">
        Não foi possível carregar os cartões. {(error as Error).message}
      </div>
    )
  }

  if (cards.length === 0) {
    return (
      <EmptyState
        title="Nenhum cartão cadastrado"
        message="Adicione um cartão para que as compras entrem na fatura certa."
      />
    )
  }

  return (
    <>
      <List>
        {cards.map((card) => (
          <Row
            key={card.id}
            leading={
              // The card's own colour, as the row's leading mark. A 16px disc
              // rather than a tinted tile, because this colour is the user's
              // and the tile would wash it out.
              <span
                className="h-4 w-4 rounded-full"
                style={{ backgroundColor: card.color }}
                aria-hidden
              />
            }
            title={
              <>
                {card.name} <span className="text-label-3">•••• {card.last_four}</span>
              </>
            }
            subtitle={`Fecha dia ${card.closing_day} · vence dia ${card.due_day}`}
            trailing={
              <>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  onClick={() => setEditCard(card)}
                  aria-label={`Editar ${card.name}`}
                >
                  <Pencil1Icon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className={`${ICON_BUTTON} text-danger hover:text-danger`}
                  onClick={() => setDeleteId(card.id)}
                  aria-label={`Excluir ${card.name}`}
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </>
            }
          />
        ))}
      </List>

      <CardDialog
        open={!!editCard}
        onOpenChange={(o) => {
          if (!o) setEditCard(null)
        }}
        card={editCard ?? undefined}
      />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => {
          if (!o) setDeleteId(null)
        }}
        title="Remover cartão?"
        description="Os lançamentos do cartão não serão excluídos."
        confirmLabel="Remover"
        onConfirm={() => {
          if (deleteId) deleteCard.mutate(deleteId, { onSuccess: () => setDeleteId(null) })
        }}
        loading={deleteCard.isPending}
      />
    </>
  )
}
