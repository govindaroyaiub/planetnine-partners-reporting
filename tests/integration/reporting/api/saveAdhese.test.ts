import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleSaveAdhese, handleSaveAdheseBatch } from '@/lib/reporting/api/saveAdhese'

const DATES = ['2026-06-01', '2026-06-02']

describe('handleSaveAdhese / handleSaveAdheseBatch', () => {
  beforeEach(async () => {
    const supabase = createAdminClient()
    await supabase.from('report_days').upsert(
      [
        { site: 'f1maximaal', date: DATES[0], impressions: { seedtag: 100, teads: 50, showheroes: 1000, gam: 0, adform: 0, ogury: 0, outbrain: 0, adhese: 0, preferredDeals: 0 }, impressions_sold: 1150 },
        { site: 'f1maximaal', date: DATES[1], impressions: { seedtag: 200, teads: 2000, showheroes: 0, gam: 0, adform: 0, ogury: 0, outbrain: 0, adhese: 0, preferredDeals: 0 }, impressions_sold: 2200 },
      ],
      { onConflict: 'site,date' }
    )
  })

  afterEach(async () => {
    const supabase = createAdminClient()
    await supabase.from('report_days').delete().eq('site', 'f1maximaal').in('date', DATES)
  })

  it('sets impressions.adhese and recomputes impressions_sold as the sum of all 9 fields', async () => {
    await handleSaveAdhese({ dateKey: DATES[0], adhese: 12345 })
    const supabase = createAdminClient()
    const { data } = await supabase.from('report_days').select('*').eq('site', 'f1maximaal').eq('date', DATES[0]).single()
    expect(data!.impressions.adhese).toBe(12345)
    expect(data!.impressions_sold).toBe(100 + 50 + 1000 + 12345)
  })

  it('returns an error for a dateKey with no matching row instead of throwing', async () => {
    const result = await handleSaveAdhese({ dateKey: '1999-01-01', adhese: 1 })
    expect(result).toEqual({ error: 'Date not found' })
  })

  it('clears impressions.adhese to null on a blank value and recomputes sold excluding it', async () => {
    await handleSaveAdhese({ dateKey: DATES[0], adhese: null })
    const supabase = createAdminClient()
    const { data } = await supabase.from('report_days').select('*').eq('site', 'f1maximaal').eq('date', DATES[0]).single()
    expect(data!.impressions.adhese).toBeNull()
    expect(data!.impressions_sold).toBe(100 + 50 + 1000)
  })

  it('batch: updates multiple entries and silently skips a dateKey with no matching row', async () => {
    await handleSaveAdheseBatch({
      entries: [
        { dateKey: DATES[0], adhese: 100 },
        { dateKey: DATES[1], adhese: 2000 },
        { dateKey: '1999-01-01', adhese: 5 },
      ],
    })
    const supabase = createAdminClient()
    const { data } = await supabase.from('report_days').select('date, impressions_sold').eq('site', 'f1maximaal').in('date', DATES)
    const byDate = Object.fromEntries((data ?? []).map((r) => [r.date, r.impressions_sold]))
    expect(byDate[DATES[0]]).toBe(100 + 50 + 1000 + 100)
    expect(byDate[DATES[1]]).toBe(200 + 2000 + 2000)
  })
})
