import type { AllergenRepository } from '@/features/allergens/domain/allergen-repository'
import { listAllergens } from '@/lib/allergens-api'

export class AllergensApiAdapter implements AllergenRepository {
  listAllergens = listAllergens
}
