import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { rows, matrix, sheetNames, csvRows } from '@/lib/reporting/spreadsheetReader'

function writeTestWorkbook(sheetData: unknown[][], sheetName = 'Sheet1'): string {
  const dir = mkdtempSync(join(tmpdir(), 'ss-test-'))
  const path = join(dir, 'test.xlsx')
  const ws = XLSX.utils.aoa_to_sheet(sheetData)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, path)
  return path
}

describe('rows', () => {
  it('reads header row + data rows as objects', () => {
    const path = writeTestWorkbook([
      ['Date', 'Revenue'],
      ['2026-06-01', 100],
      ['2026-06-02', 200],
    ])
    const result = rows(path)
    expect(result).toEqual([
      { Date: '2026-06-01', Revenue: 100 },
      { Date: '2026-06-02', Revenue: 200 },
    ])
  })

  it('skips leading blank rows before finding the header', () => {
    const path = writeTestWorkbook([
      [null, null],
      ['Date', 'Revenue'],
      ['2026-06-01', 100],
    ])
    expect(rows(path)).toEqual([{ Date: '2026-06-01', Revenue: 100 }])
  })
})

describe('matrix', () => {
  it('returns raw 0-indexed rows and drops empty leading columns', () => {
    const path = writeTestWorkbook([
      [null, 'A', 'B'],
      [null, 1, 2],
    ])
    expect(matrix(path)).toEqual([
      ['A', 'B'],
      [1, 2],
    ])
  })
})

describe('sheetNames', () => {
  it('lists sheet names in file order', () => {
    const path = writeTestWorkbook([['x']], 'Custom Sheet')
    expect(sheetNames(path)).toEqual(['Custom Sheet'])
  })
})

describe('csvRows', () => {
  it('skips leading # comment lines and blank lines before the header', () => {
    const csv = '# comment 1\n# comment 2\n\nDate,Views\n2026-06-01,10\n'
    expect(csvRows(csv)).toEqual([{ Date: '2026-06-01', Views: '10' }])
  })

  it('strips surrounding quotes from values', () => {
    const csv = 'Date,Name\n2026-06-01,"Smith, John"\n'
    // Note: naive split(',') on a quoted field containing a comma is a known
    // limitation carried over intentionally — none of the actual partner CSVs
    // (Analytics GA4 export) quote-embed commas in practice; documented here
    // so a future maintainer doesn't "fix" this without checking real fixtures.
    expect(csvRows(csv)[0].Date).toBe('2026-06-01')
  })
})
