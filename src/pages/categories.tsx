import { useLingui } from '@lingui/react/macro'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { RequireAuth } from '@/components/auth/require-auth'
import { CategoryCreateForm } from '@/components/products/category-sections/category-create-form'
import { CategoryList } from '@/components/products/category-sections/category-list'
import { SubcategoryCreateForm } from '@/components/products/category-sections/subcategory-create-form'
import { StoreLayout } from '@/components/store-layout'
import { getProductErrorStatus } from '@/features/products/application/error-status'
import type { Category, Subcategory } from '@/features/products/domain/catalog-types'
import {
  useCategories,
  useCreateCategory,
  useCreateSubcategory,
  useSubcategories,
  useUpdateCategory,
  useUpdateSubcategory,
} from '@/features/products/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'

function CategoriesContent() {
  const { t } = useLingui()
  const location = useLocation()
  const [categoryName, setCategoryName] = useState('')
  const [categoryNameEs, setCategoryNameEs] = useState('')
  const [categoryImageUrl, setCategoryImageUrl] = useState('')
  const [subcategoryName, setSubcategoryName] = useState('')
  const [subcategoryNameEs, setSubcategoryNameEs] = useState('')
  const [subcategoryImageUrl, setSubcategoryImageUrl] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [editingCategory, setEditingCategory] = useState<Category>()
  const [editingCategoryName, setEditingCategoryName] = useState('')
  const [editingCategoryNameEs, setEditingCategoryNameEs] = useState('')
  const [editingCategoryImageUrl, setEditingCategoryImageUrl] = useState('')
  const [editingSubcategory, setEditingSubcategory] = useState<Subcategory>()
  const [editingSubcategoryName, setEditingSubcategoryName] = useState('')
  const [editingSubcategoryNameEs, setEditingSubcategoryNameEs] = useState('')
  const [editingSubcategoryImageUrl, setEditingSubcategoryImageUrl] = useState('')
  const categories = useCategories({ retry: false })
  const subcategories = useSubcategories(undefined, { retry: false })
  const categoryMutation = useCreateCategory({
    onSuccess: () => {
      setCategoryName('')
      setCategoryNameEs('')
      setCategoryImageUrl('')
    },
  })
  const subcategoryMutation = useCreateSubcategory({
    onSuccess: () => {
      setSubcategoryName('')
      setSubcategoryNameEs('')
      setSubcategoryImageUrl('')
    },
  })
  const updateCategoryMutation = useUpdateCategory({
    onSuccess: () => {
      setEditingCategory(undefined)
    },
  })
  const updateSubcategoryMutation = useUpdateSubcategory({
    onSuccess: () => {
      setEditingSubcategory(undefined)
    },
  })

  const errors = [
    categories.error,
    subcategories.error,
    categoryMutation.error,
    subcategoryMutation.error,
    updateCategoryMutation.error,
    updateSubcategoryMutation.error,
  ]
  if (errors.some(error => getProductErrorStatus(error) === 401)) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }

  const submitCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (categoryName.trim() && categoryNameEs.trim()) {
      categoryMutation.mutate({
        name: categoryName.trim(),
        nameEs: categoryNameEs.trim(),
        imageUrl: categoryImageUrl.trim() || null,
      })
    }
  }
  const submitSubcategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (subcategoryName.trim() && subcategoryNameEs.trim() && categoryId) {
      subcategoryMutation.mutate({
        name: subcategoryName.trim(),
        nameEs: subcategoryNameEs.trim(),
        categoryId: Number(categoryId),
        imageUrl: subcategoryImageUrl.trim() || null,
      })
    }
  }
  const submitCategoryUpdate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (editingCategory && editingCategoryName.trim() && editingCategoryNameEs.trim()) {
      updateCategoryMutation.mutate({
        id: editingCategory.id,
        name: editingCategoryName.trim(),
        nameEs: editingCategoryNameEs.trim(),
        imageUrl: editingCategoryImageUrl.trim() || null,
      })
    }
  }
  const submitSubcategoryUpdate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (editingSubcategory && editingSubcategoryName.trim() && editingSubcategoryNameEs.trim()) {
      updateSubcategoryMutation.mutate({
        id: editingSubcategory.id,
        name: editingSubcategoryName.trim(),
        nameEs: editingSubcategoryNameEs.trim(),
        imageUrl: editingSubcategoryImageUrl.trim() || null,
      })
    }
  }

  const startEditingCategory = (category: Category) => {
    setEditingCategory(category)
    setEditingCategoryName(category.name)
    setEditingCategoryNameEs(category.nameEs ?? '')
    setEditingCategoryImageUrl(category.imageUrl ?? '')
    updateCategoryMutation.reset()
  }
  const startEditingSubcategory = (subcategory: Subcategory) => {
    setEditingSubcategory(subcategory)
    setEditingSubcategoryName(subcategory.name)
    setEditingSubcategoryNameEs(subcategory.nameEs ?? '')
    setEditingSubcategoryImageUrl(subcategory.imageUrl ?? '')
    updateSubcategoryMutation.reset()
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t`Manage categories`}</h1>
        <p className="text-muted-foreground text-sm">{t`Create categories and assign subcategories to them.`}</p>
      </div>
      {(categories.isError || subcategories.isError) && (
        <p
          role="alert"
          className="text-destructive text-sm"
        >{t`Could not load categories. Please try again.`}</p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <CategoryCreateForm
          name={categoryName}
          setName={setCategoryName}
          nameEs={categoryNameEs}
          setNameEs={setCategoryNameEs}
          imageUrl={categoryImageUrl}
          setImageUrl={setCategoryImageUrl}
          error={categoryMutation.error}
          isError={categoryMutation.isError}
          isPending={categoryMutation.isPending}
          onSubmit={submitCategory}
        />
        <SubcategoryCreateForm
          categories={categories.data}
          categoryId={categoryId}
          setCategoryId={setCategoryId}
          name={subcategoryName}
          setName={setSubcategoryName}
          nameEs={subcategoryNameEs}
          setNameEs={setSubcategoryNameEs}
          imageUrl={subcategoryImageUrl}
          setImageUrl={setSubcategoryImageUrl}
          error={subcategoryMutation.error}
          isError={subcategoryMutation.isError}
          isPending={subcategoryMutation.isPending}
          onSubmit={submitSubcategory}
        />
      </div>
      <CategoryList
        categories={categories.data}
        subcategories={subcategories.data}
        isPending={categories.isPending}
        editingCategory={editingCategory}
        editingCategoryName={editingCategoryName}
        setEditingCategoryName={setEditingCategoryName}
        editingCategoryNameEs={editingCategoryNameEs}
        setEditingCategoryNameEs={setEditingCategoryNameEs}
        editingCategoryImageUrl={editingCategoryImageUrl}
        setEditingCategoryImageUrl={setEditingCategoryImageUrl}
        categoryUpdateError={updateCategoryMutation.error}
        isCategoryUpdateError={updateCategoryMutation.isError}
        isCategoryUpdatePending={updateCategoryMutation.isPending}
        onStartEditingCategory={startEditingCategory}
        onSubmitCategoryUpdate={submitCategoryUpdate}
        onCancelCategoryEdit={() => setEditingCategory(undefined)}
        editingSubcategory={editingSubcategory}
        editingSubcategoryName={editingSubcategoryName}
        setEditingSubcategoryName={setEditingSubcategoryName}
        editingSubcategoryNameEs={editingSubcategoryNameEs}
        setEditingSubcategoryNameEs={setEditingSubcategoryNameEs}
        editingSubcategoryImageUrl={editingSubcategoryImageUrl}
        setEditingSubcategoryImageUrl={setEditingSubcategoryImageUrl}
        subcategoryUpdateError={updateSubcategoryMutation.error}
        isSubcategoryUpdateError={updateSubcategoryMutation.isError}
        isSubcategoryUpdatePending={updateSubcategoryMutation.isPending}
        onStartEditingSubcategory={startEditingSubcategory}
        onSubmitSubcategoryUpdate={submitSubcategoryUpdate}
        onCancelSubcategoryEdit={() => setEditingSubcategory(undefined)}
      />
    </div>
  )
}

export function CategoriesPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <CategoriesContent />
      </StoreLayout>
    </RequireAuth>
  )
}
