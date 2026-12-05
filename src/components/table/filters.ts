import type { RowData } from '@tanstack/react-table'
import type { ChangeEvent, RefObject } from 'react'

import type { DataHeader } from '@/components/table/features'

export type FilterComponentProps<TData extends RowData, TValue> = {
  inputRef: RefObject<HTMLInputElement | null>
  header: DataHeader<TData, TValue>
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void
}
