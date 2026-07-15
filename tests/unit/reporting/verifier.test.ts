import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { verifyMonthly, verifyWeekly } from '@/lib/reporting/verifier'
import { emptyStore } from '@/lib/reporting/reportStore'

function writeWorkbookMultiSheet(sheets: Record<string, unknown[][]>): string {
  const dir = mkdtempSync(join(tmpdir(), 'verifier-test-'))
  const path = join(dir, 'test.xlsx')
  const wb = XLSX.utils.book_new()
  for (const [name, data] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(data), name)
  }
  XLSX.writeFile(wb, path)
  return path
}

describe('verifyMonthly', () => {
  it('throws when there is no Trend sheet', () => {
    const path = writeWorkbookMultiSheet({ NotTrend: [['x']] })
    expect(() => verifyMonthly(emptyStore(), path)).toThrow('Could not find Trend sheet')
  })

  it('throws when the Trend sheet has no header row starting with "Date"', () => {
    const path = writeWorkbookMultiSheet({ Trend: [['NotDate', 'x']] })
    expect(() => verifyMonthly(emptyStore(), path)).toThrow('Could not find header row in Trend sheet')
  })

  it('computes checks against store values within tolerance', () => {
    const store = emptyStore()
    store.sites.f1maximaal.days['2026-06-01'] = {
      dateKey: '2026-06-01',
      revenue: { adhese: 5, gam: 5, seedtag: 0, teads: 0, showheroes: 20.27, adform: 0, ogury: 0, outbrain: 0, preferredDeals: 0 },
      impressionsSold: 1000,
      totalAdRequests: 2000,
    }
    const path = writeWorkbookMultiSheet({
      Trend: [
        ['Date', 'Impressions Sold', 'Total Ad Requests', 'Revenues'],
        ['2026-06-01', 1010, 2005, 30.5],
      ],
    })
    const result = verifyMonthly(store, path)
    const checks = result.find((r) => r.dateKey === '2026-06-01')!.checks
    const soldCheck = checks.find((c) => c.label === 'Impr. Sold')!
    expect(soldCheck.pn).toBe(1010)
    expect(soldCheck.us).toBe(1000)
    expect(soldCheck.tol).toBe(50)
  })
})

describe('verifyWeekly', () => {
  it('throws on an unknown site', () => {
    const path = writeWorkbookMultiSheet({ 'Demand Partners': [['Date', 'Total']] })
    // @ts-expect-error intentionally invalid site for the error-path test
    expect(() => verifyWeekly(emptyStore(), path, 'not-a-site')).toThrow('Unknown site')
  })

  it('throws when there is no Demand Partners sheet', () => {
    const path = writeWorkbookMultiSheet({ Other: [['x']] })
    expect(() => verifyWeekly(emptyStore(), path, 'topgear')).toThrow('Could not find Demand Partners sheet')
  })

  it('includes a partner check only when either side is > 0', () => {
    const store = emptyStore()
    store.sites.topgear.days['2026-06-01'] = {
      dateKey: '2026-06-01',
      revenue: { adhese: 0, gam: 0, seedtag: 0, teads: 0, showheroes: 0, adform: 0, ogury: 0, outbrain: 0, preferredDeals: 0 },
    }
    const path = writeWorkbookMultiSheet({
      'Demand Partners': [
        ['Date', 'Total', 'Adform'],
        ['2026-06-01', 10, 10],
      ],
    })
    const result = verifyWeekly(store, path, 'topgear')
    const checks = result.rows.find((r) => r.dateKey === '2026-06-01')!.checks
    expect(checks.some((c) => c.label === 'Adform')).toBe(true)
    expect(checks.some((c) => c.label === 'Ogury')).toBe(false)
  })
})
