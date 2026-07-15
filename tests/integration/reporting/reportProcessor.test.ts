import { describe, it, expect, afterEach } from 'vitest'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as XLSX from 'xlsx'
import { createAdminClient } from '@/lib/supabase/admin'
import { processUpload } from '@/lib/reporting/reportProcessor'

function writeXlsx(rows: unknown[][], filename: string): { name: string; path: string } {
  const dir = mkdtempSync(join(tmpdir(), 'process-test-'))
  const path = join(dir, filename)
  const ws = XLSX.utils.aoa_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  XLSX.writeFile(wb, path)
  return { name: filename, path }
}

describe('processUpload', () => {
  afterEach(async () => {
    const supabase = createAdminClient()
    await supabase.from('report_days').delete().eq('site', 'topgear').eq('date', '2026-06-20')
  })

  it('detects file type, extracts, merges, and persists — applying the current-month+7-day filter', async () => {
    const today = new Date(Date.UTC(2026, 5, 25)) // 2026-06-25, matches source test's pinned "now"

    const seedtagFile = writeXlsx(
      [
        ['Publisher', 'Date', 'Impressions', 'Revenue'],
        ['topgear.nl', '2026-06-20', 100, 10],
      ],
      'revenue-export-topgear.xlsx'
    )

    const result = await processUpload([seedtagFile], today)

    expect(result.fileTypes[seedtagFile.name]).toBe('seedtag')
    expect(result.store.sites.topgear.days['2026-06-20'].revenue.seedtag).toBe(10)

    const supabase = createAdminClient()
    const { data } = await supabase
      .from('report_days')
      .select('*')
      .eq('site', 'topgear')
      .eq('date', '2026-06-20')
      .single()
    expect(data.revenue.seedtag).toBe(10)
  })

  it('drops rows outside current month + trailing 7 days', async () => {
    const today = new Date(Date.UTC(2026, 5, 25))
    const staleFile = writeXlsx(
      [
        ['Publisher', 'Date', 'Impressions', 'Revenue'],
        ['topgear.nl', '2026-04-01', 999, 999], // well outside window
      ],
      'revenue-export-topgear.xlsx'
    )
    const result = await processUpload([staleFile], today)
    expect(result.store.sites.topgear.days['2026-04-01']).toBeUndefined()
  })
})
