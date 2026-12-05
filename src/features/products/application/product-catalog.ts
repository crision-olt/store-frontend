import type { CategoryInput, ProductsQuery } from '@/features/products/domain/catalog-types'
import type { ProductInput } from '@/features/products/domain/product'
import type { ProductCatalogRepository } from '@/features/products/domain/product-catalog-repository'

export function createProductCatalogUseCases(repository: ProductCatalogRepository) {
  return {
    listAllProducts: (query?: Omit<ProductsQuery, 'page' | 'pageSize'>, signal?: AbortSignal) =>
      repository.listAllProducts(query, signal),
    listCategories: () => repository.listCategories(),
    listSubcategories: (category?: string) => repository.listSubcategories(category),
    updateProduct: (id: number, input: ProductInput) => repository.updateProduct(id, input),
    archiveProduct: (id: number) => repository.archiveProduct(id),
    createCategory: (input: CategoryInput) => repository.createCategory(input),
    updateCategory: (id: number, input: CategoryInput) => repository.updateCategory(id, input),
    createSubcategory: (input: CategoryInput & { categoryId: number }) =>
      repository.createSubcategory(input),
    updateSubcategory: (id: number, input: CategoryInput) =>
      repository.updateSubcategory(id, input),
  }
}
