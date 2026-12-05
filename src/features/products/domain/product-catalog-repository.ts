import type {
  Category,
  CategoryInput,
  ProductsQuery,
  Subcategory,
} from '@/features/products/domain/catalog-types'
import type { Product, ProductInput } from '@/features/products/domain/product'
import type { ProductCreationRepository } from '@/features/products/domain/product-creation-repository'

export interface ProductCatalogRepository extends ProductCreationRepository {
  listAllProducts(
    query?: Omit<ProductsQuery, 'page' | 'pageSize'>,
    signal?: AbortSignal,
  ): Promise<Product[]>
  listCategories(): Promise<Category[]>
  listSubcategories(category?: string): Promise<Subcategory[]>
  updateProduct(id: number, input: ProductInput): Promise<Product>
  archiveProduct(id: number): Promise<void>
  createCategory(input: CategoryInput): Promise<Category>
  updateCategory(id: number, input: CategoryInput): Promise<Category>
  createSubcategory(input: CategoryInput & { categoryId: number }): Promise<Subcategory>
  updateSubcategory(id: number, input: CategoryInput): Promise<Subcategory>
}
