import { describe, it, expect, afterEach } from 'vitest'
import * as XLSX from 'xlsx'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleProcessUpload } from '@/lib/reporting/api/process'

function xlsxBuffer(rows: unknown[][]): Buffer {
  const ws = XLSX.utils.aoa_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
}

describe('handleProcessUpload', () => {
  afterEach(async () => {
    const supabase = createAdminClient()
    await supabase.from('report_days').delete().eq('site', 'topgear').eq('date', '2026-06-01')
    await supabase.storage.from('raw-uploads').remove(['SeedTag.xlsx'])
  })

  it('processes an upload, persists to Supabase, and stores the canonical-renamed file in raw-uploads', async () => {
    const today = new Date(Date.UTC(2026, 5, 25))
    const buffer = xlsxBuffer([
      ['Publisher', 'Date', 'Impressions', 'Revenue'],
      ['topgear.nl', '2026-06-01', 100, 10],
    ])

    const result = await handleProcessUpload([{ name: 'revenue-export-topgear.xlsx', buffer }], today)

    expect(result.fileTypes['revenue-export-topgear.xlsx']).toBe('seedtag')

    const supabase = createAdminClient()
    const { data: dbRow } = await supabase
      .from('report_days')
      .select('*')
      .eq('site', 'topgear')
      .eq('date', '2026-06-01')
      .single()
    expect(dbRow.revenue.seedtag).toBe(10)

    const { data: storedFile } = await supabase.storage.from('raw-uploads').download('SeedTag.xlsx')
    expect(storedFile).not.toBeNull()
  })
})
