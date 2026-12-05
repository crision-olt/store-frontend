import type {
  createCategoryUseCase,
  createSubcategoryUseCase,
  listAllProductsUseCase,
} from '@/features/products/catalog'

export type ProductListData = Awaited<ReturnType<typeof listAllProductsUseCase>>
export type CategoryInput = Parameters<typeof createCategoryUseCase>[0]
export type SubcategoryInput = Parameters<typeof createSubcategoryUseCase>[0]
export type UpdateCategoryInput = { id: number } & CategoryInput
export type UpdateSubcategoryInput = { id: number } & CategoryInput
