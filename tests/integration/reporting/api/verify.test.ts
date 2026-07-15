import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { handleVerify, handleVerifyWeekly } from '@/lib/reporting/api/verify'

function xlsxBuffer(sheets: Record<string, unknown[][]>): Buffer {
  const wb = XLSX.utils.book_new()
  for (const [name, data] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(data), name)
  }
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
}

describe('handleVerify', () => {
  it('returns an error object (not a throw) when the Trend sheet is missing', async () => {
    const buf = xlsxBuffer({ NotTrend: [['x']] })
    const result = await handleVerify(buf)
    expect(result).toEqual({ error: 'Could not find Trend sheet' })
  })

  it('returns rows + site info on success', async () => {
    const buf = xlsxBuffer({ Trend: [['Date', 'Impressions Sold', 'Total Ad Requests', 'Revenues'], ['2026-06-01', 100, 200, 10]] })
    const result = await handleVerify(buf)
    expect('rows' in result && result.site === 'f1maximaal').toBe(true)
  })
})

describe('handleVerifyWeekly', () => {
  it('returns an error object for an unknown site', async () => {
    const buf = xlsxBuffer({ 'Demand Partners': [['Date', 'Total']] })
    const result = await handleVerifyWeekly(buf, 'not-a-site')
    expect(result).toEqual({ error: 'Unknown site' })
  })
})
