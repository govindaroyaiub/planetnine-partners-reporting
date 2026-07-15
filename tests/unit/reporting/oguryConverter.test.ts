import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ExcelJS from 'exceljs'
import { convertOguryToLegacyFormat } from '@/lib/reporting/oguryConverter'

function writeFullReportWorkbook(rows: unknown[][]): string {
  const dir = mkdtempSync(join(tmpdir(), 'ogury-convert-test-'))
  const path = join(dir, 'ogury.xlsx')
  const ws = XLSX.utils.aoa_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Full Report')
  XLSX.writeFile(wb, path)
  return path
}

describe('convertOguryToLegacyFormat', () => {
  it('returns null when there is no "Full Report" sheet', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ogury-convert-test-'))
    const path = join(dir, 'test.xlsx')
    const ws = XLSX.utils.aoa_to_sheet([['x']])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'NotFullReport')
    XLSX.writeFile(wb, path)
    expect(await convertOguryToLegacyFormat(path)).toBeNull()
  })

  it('aggregates rows into a two-sheet legacy workbook (Report + Statistics 1)', async () => {
    const path = writeFullReportWorkbook([
      ['Date', 'Asset key', 'Ad unit id', 'Format', 'Device', 'Country', 'Revenues', 'Impressions', 'Requests'],
      ['2026-06-01', 'asset1', 'unit1', 'standard_banners', 'phone', 'NL', 10, 1000, 1200],
      ['2026-06-01', 'asset1', 'unit1', 'standard_banners', 'tablet', 'BE', 5, 500, 600],
    ])
    const buf = await convertOguryToLegacyFormat(path)
    expect(buf).not.toBeNull()

    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf!)
    expect(wb.getWorksheet('Report')).toBeDefined()
    const stats = wb.getWorksheet('Statistics 1')!
    expect(stats).toBeDefined()
    // header row + exactly 1 aggregated group row (same date|asset|unit|format)
    expect(stats.rowCount).toBe(2)
  })
})
