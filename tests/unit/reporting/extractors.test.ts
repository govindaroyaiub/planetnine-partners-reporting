import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { extractSeedtag, extractTeads, extractShowheroes } from '@/lib/reporting/extractors'

function writeWorkbook(sheetData: unknown[][]): string {
  const dir = mkdtempSync(join(tmpdir(), 'extractor-test-'))
  const path = join(dir, 'test.xlsx')
  const ws = XLSX.utils.aoa_to_sheet(sheetData)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  XLSX.writeFile(wb, path)
  return path
}

describe('extractSeedtag', () => {
  it('filters by domain and aggregates impressions/revenue by day', () => {
    const path = writeWorkbook([
      ['Publisher', 'Date', 'Impressions', 'Revenue'],
      ['topgear.nl', '2026-06-01', 100, 10],
      ['topgear.nl', '2026-06-01', 50, 5],
      ['other-site.nl', '2026-06-01', 999, 999],
    ])
    const result = extractSeedtag(path, 'topgear')
    expect(result).toEqual([{ date: '2026-06-01', impressions: 150, revenue: 15 }])
  })
})

describe('extractTeads', () => {
  it('filters by "Websites & Apps" domain, sums Sold Impressions and Estimated Earnings', () => {
    const path = writeWorkbook([
      ['Websites & Apps', 'Day', 'Sold Impressions', 'Estimated Earnings in EUR'],
      ['topgear.nl', '2026-06-01', 200, 20],
      ['not-topgear.nl', '2026-06-01', 999, 999],
    ])
    const result = extractTeads(path, 'topgear')
    expect(result).toEqual([{ date: '2026-06-01', impressions: 200, revenue: 20 }])
  })
})

describe('extractShowheroes', () => {
  it('filters by Site domain, skips blank/"totals" rows, sums Ad Impressions and Premium Revenue', () => {
    const path = writeWorkbook([
      ['Site', 'Date and Time', 'Ad Impressions', 'Premium Revenue'],
      ['topgear.nl', '2026-06-01', 300, 30],
      ['topgear.nl', '', 999, 999],
      ['topgear.nl', 'totals', 999, 999],
    ])
    const result = extractShowheroes(path, 'topgear')
    expect(result).toEqual([{ date: '2026-06-01', impressions: 300, revenue: 30 }])
  })
})
