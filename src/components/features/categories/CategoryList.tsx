import { useState } from 'react'
import { Pencil1Icon, TrashIcon, StarIcon } from '@radix-ui/react-icons'
import type { Category } from '@/domain'
import { useCategoriesQuery, useDeleteCategory } from '@/hooks/useCategories'
import { List, Row, RowIcon } from '@/components/ui/List'
import { EmptyState } from '@/components/ui/Page'
import { ICON_BUTTON } from '@/components/ui/iconButton'
import { ConfirmDialog } from '../ConfirmDialog'
import { CategoryDialog } from './CategoryDialog'
import { ICON_MAP } from '@/lib/iconMap'

export function CategoryList() {
  const { data: categories = [], isLoading, error } = useCategoriesQuery()
  const deleteCategory = useDeleteCategory()

  const [editCategory, setEditCategory] = useState<Category | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-2xl bg-fill" />
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-danger/10 px-4 py-3 text-base text-danger">
        Não foi possível carregar as categorias. {(error as Error).message}
      </div>
    )
  }

  if (categories.length === 0) {
    return (
      <EmptyState
        title="Nenhuma categoria cadastrada"
        message="As categorias são como os lançamentos se agrupam nos gráficos e nos resumos."
      />
    )
  }

  return (
    <>
      <List>
        {categories.map((cat) => {
          const RadixIcon = ICON_MAP[cat.icon] ?? StarIcon
          const isEmoji = !ICON_MAP[cat.icon]
          return (
            <Row
              key={cat.id}
              leading={
                <RowIcon color={cat.color}>
                  {isEmoji ? (
                    <span className="leading-none">{cat.icon}</span>
                  ) : (
                    <RadixIcon className="h-4 w-4" />
                  )}
                </RowIcon>
              }
              title={cat.name}
              trailing={
                <>
                  <button
                    type="button"
                    className={ICON_BUTTON}
                    onClick={() => setEditCategory(cat)}
                    aria-label={`Editar ${cat.name}`}
                  >
                    <Pencil1Icon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className={`${ICON_BUTTON} text-danger hover:text-danger`}
                    onClick={() => setDeleteId(cat.id)}
                    aria-label={`Excluir ${cat.name}`}
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </>
              }
            />
          )
        })}
      </List>

      <CategoryDialog
        open={!!editCategory}
        onOpenChange={(o) => {
          if (!o) setEditCategory(null)
        }}
        category={editCategory ?? undefined}
      />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => {
          if (!o) setDeleteId(null)
        }}
        title="Remover categoria?"
        description="Os lançamentos que a usam continuam existindo."
        confirmLabel="Remover"
        onConfirm={() => {
          if (deleteId) deleteCategory.mutate(deleteId, { onSuccess: () => setDeleteId(null) })
        }}
        loading={deleteCategory.isPending}
      />
    </>
  )
}
