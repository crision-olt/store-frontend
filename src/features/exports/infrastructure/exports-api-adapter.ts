import type { ExcelExportRepository } from '@/features/exports/domain/excel-export-repository'
import { downloadExcel } from '@/lib/exports-api'

export class ExportsApiAdapter implements ExcelExportRepository {
  downloadExcel = downloadExcel
}
