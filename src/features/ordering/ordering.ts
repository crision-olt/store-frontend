import { createOrderingUseCases } from '@/features/ordering/application/ordering'
import { orderingApiRepository } from '@/features/ordering/infrastructure/ordering-api-adapter'

export const orderingUseCases = createOrderingUseCases(orderingApiRepository)
