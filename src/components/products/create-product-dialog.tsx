import { Dialog } from '@base-ui/react/dialog'
import { useLingui } from '@lingui/react/macro'
import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { ProductForm } from '@/components/products/product-form'
import { Button } from '@/components/ui/button'
import { getAllergenErrorStatus } from '@/features/allergens/application/error-status'
import { useAllergens } from '@/features/allergens/hooks'
import { getProductErrorStatus } from '@/features/products/application/error-status'
import type { Product } from '@/features/products/domain/product'
import { useCategories, useSaveProduct, useSubcategories } from '@/features/products/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNotNil } from '@/utils/is-not-nil'

function ProductDialog({ product, onClose }: { product?: Product; onClose?: () => void }) {
  const { t } = useLingui()
  const [open, setOpen] = useState(isNotNil(product))
  const location = useLocation()
  const categories = useCategories({ enabled: open, retry: false })
  const subcategories = useSubcategories(undefined, { enabled: open, retry: false })
  const allergens = useAllergens({ enabled: open, retry: false })
  const save = useSaveProduct(product?.id, {
    onMutate: () => {
      if (!product) setOpen(false)
    },
    onSuccess: () => {
      if (product) {
        setOpen(false)
        onClose?.()
      }
    },
    onError: () => setOpen(true),
  })

  if (
    [categories.error, subcategories.error, allergens.error, save.error].some(
      error => getProductErrorStatus(error) === 401 || getAllergenErrorStatus(error) === 401,
    )
  ) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={nextOpen => {
        if (save.isPending) return
        if (nextOpen) save.reset()
        setOpen(nextOpen)
        if (!nextOpen) onClose?.()
      }}
    >
      {!product && (
        <Dialog.Trigger
          aria-disabled={save.isPending}
          aria-busy={save.isPending}
          render={<Button className="aria-disabled:opacity-50" />}
        >
          <PlusIcon aria-hidden="true" />
          {save.isPending ? t`Creating product…` : t`Create product`}
        </Dialog.Trigger>
      )}
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Popup className="bg-background text-foreground fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border p-6 shadow-lg outline-none">
          <Dialog.Title className="text-lg font-semibold">
            {product ? t`Edit product` : t`Create product`}
          </Dialog.Title>
          <Dialog.Description className="text-muted-foreground mt-1 text-sm">
            {product ? t`Update the product details.` : t`Add a new product to your catalog.`}
          </Dialog.Description>
          {categories.isError || subcategories.isError || allergens.isError ? (
            <div className="mt-4 flex flex-col items-start gap-3">
              <p
                role="alert"
                className="text-destructive text-sm"
              >
                {allergens.isError
                  ? t`Could not load allergens.`
                  : t`Could not load categories. Please try again.`}
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  void categories.refetch()
                  void subcategories.refetch()
                  void allergens.refetch()
                }}
              >{t`Try again`}</Button>
              <Dialog.Close render={<Button variant="outline" />}>{t`Cancel`}</Dialog.Close>
            </div>
          ) : categories.isPending || subcategories.isPending || allergens.isPending ? (
            <p
              role="status"
              className="text-muted-foreground mt-4 text-sm"
            >{t`Loading product options…`}</p>
          ) : (
            <ProductForm
              categories={categories.data}
              subcategories={subcategories.data}
              allergens={allergens.data}
              initial={save.variables ?? product}
              editing={isNotNil(product)}
              pending={save.isPending}
              error={save.error}
              onSubmit={input => save.mutate(input)}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function CreateProductDialog() {
  return <ProductDialog />
}

export function EditProductDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  return (
    <ProductDialog
      product={product}
      onClose={onClose}
    />
  )
}
