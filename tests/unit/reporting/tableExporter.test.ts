import { describe, it, expect } from 'vitest'
import { buildTableData, tableToCsv, tableToJson } from '@/lib/reporting/tableExporter'
import { emptyStore } from '@/lib/reporting/reportStore'

const PARTNER_COLUMN_ORDER = [
  'Adhese', 'GAM', 'SeedTag', 'Teads', 'Showheroes', 'Adform', 'Ogury', 'Outbrain', 'Preferred Deals',
]

describe('buildTableData', () => {
  it('uses the TableExporter partner column order (differs from StoreMerger key order)', () => {
    const store = emptyStore()
    const data = buildTableData(store, 'topgear')
    expect(Object.values(data.partners)).toEqual(PARTNER_COLUMN_ORDER)
  })

  it('rounds revenue to 2 decimal places per day and computes totals', () => {
    const store = emptyStore()
    store.sites.topgear.days['2026-06-01'] = {
      dateKey: '2026-06-01',
      revenue: { adhese: 0, gam: 0, seedtag: 10.005, teads: 0, showheroes: 0, adform: 0, ogury: 0, outbrain: 0, preferredDeals: 0 },
    }
    const data = buildTableData(store, 'topgear')
    expect(data.days[0].revenue.seedtag).toBeCloseTo(10.01, 2)
    expect(data.totals.revenue.seedtag).toBeCloseTo(10.01, 2)
  })
})

describe('tableToCsv', () => {
  it('emits Revenues and Impressions sections', () => {
    const store = emptyStore()
    const data = buildTableData(store, 'topgear')
    const csv = tableToCsv(data)
    expect(csv).toContain('Revenues — TopGear.nl')
    expect(csv).toContain('Impressions — TopGear.nl')
  })
})

describe('tableToJson', () => {
  it('produces valid pretty-printed JSON', () => {
    const store = emptyStore()
    const data = buildTableData(store, 'topgear')
    expect(() => JSON.parse(tableToJson(data))).not.toThrow()
  })
})
