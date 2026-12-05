import type { OrderingRepository } from '@/features/ordering/domain/ordering'

export function createOrderingUseCases(repository: OrderingRepository) {
  return {
    listStaff: (signal: AbortSignal) => repository.listStaff(signal),
    listSessions: (signal: AbortSignal) => repository.listSessions(signal),
    watchSessions: repository.watchSessions,
    listInvoices: (before: number | undefined, signal: AbortSignal) =>
      repository.listInvoices(before, signal),
    addItem: repository.addItem,
    decreaseItem: repository.decreaseItem,
    recordPayment: repository.recordPayment,
    closeTable: repository.closeTable,
  }
}
