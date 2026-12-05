import type { UserProfile } from '@/features/users/domain/user-profile'

export type StaffMember = { id: number; email: string } & UserProfile
export type PaymentMode = 'full' | 'equal' | 'items'
export type PaymentMethod = 'cash' | 'card' | 'other'
export type TableState = 'empty' | 'open' | 'partially_paid'

export type OrderItem = {
  id: number
  sessionId: number
  productId: number
  name: string
  nameEs: string | null
  unitPriceCents: number
  quantity: number
  paidQuantity: number
  staffId: number
  staffName: string
  authenticatedUserId: number
  addedAt: string
}

export type TablePayment = {
  id: number
  sessionId: number
  mode: PaymentMode
  method: PaymentMethod
  amountCents: number
  staffId: number
  staffName: string
  authenticatedUserId: number
  paidAt: string
}

export type TableSession = {
  id: number
  tableNumber: number
  tableName: string
  openedAt: string
  paidAt: string | null
  closedAt: string | null
  version: number
  state: Exclude<TableState, 'empty'> | 'closed'
  equalParts: number | null
  equalPartsPaid: number
  equalTotalCents: number | null
  equalPartsRemaining: number | null
  items: OrderItem[]
  payments: TablePayment[]
  totalCents: number
  paidCents: number
  balanceCents: number
}

export type OrderVersion = { staffId: number; sessionId: number | null; version: number }
export type AddOrderItem = OrderVersion & { productId: number; quantity: number }
export type RecordPayment = OrderVersion & {
  mode: PaymentMode
  method: PaymentMethod
  people?: number
  items?: { itemId: number; quantity: number }[]
}

export interface OrderingRepository {
  listStaff(signal: AbortSignal): Promise<StaffMember[]>
  listSessions(signal: AbortSignal): Promise<TableSession[]>
  watchSessions(onChange: () => void, onOpen: () => void, onError: () => void): () => void
  listInvoices(before: number | undefined, signal: AbortSignal): Promise<TableSession[]>
  addItem(number: number, input: AddOrderItem): Promise<TableSession>
  decreaseItem(number: number, itemId: number, input: OrderVersion): Promise<TableSession>
  recordPayment(number: number, input: RecordPayment): Promise<TableSession>
  closeTable(number: number, input: OrderVersion): Promise<TableSession>
}
