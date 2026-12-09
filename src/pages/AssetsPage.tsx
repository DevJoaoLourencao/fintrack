import { useState } from 'react'
import { PlusIcon } from '@radix-ui/react-icons'
import { Button } from '@/components/ui/Button'
import { Page } from '@/components/ui/Page'
import { PersonalAssetList } from '@/components/features/assets/PersonalAssetList'
import { PersonalAssetDialog } from '@/components/features/assets/PersonalAssetDialog'
import { usePersonalAssetsQuery } from '@/hooks/usePersonalAssets'

export function AssetsPage() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const { data: assets = [], isLoading } = usePersonalAssetsQuery()

  return (
    <Page
      title="Meus Bens"
      actions={
        <Button onClick={() => setDialogOpen(true)}>
          <PlusIcon className="h-4 w-4" />
          Cadastrar bem
        </Button>
      }
    >
      <PersonalAssetList assets={assets} isLoading={isLoading} />

      <PersonalAssetDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </Page>
  )
}
