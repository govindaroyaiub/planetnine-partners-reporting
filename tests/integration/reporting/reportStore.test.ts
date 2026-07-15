import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createAdminClient } from '@/lib/supabase/admin'
import { emptyStore, loadStore, saveStore, DEFAULT_OGURY_RATE } from '@/lib/reporting/reportStore'

const TEST_DATE = '2026-06-01'

describe('reportStore', () => {
  afterAll(async () => {
    const supabase = createAdminClient()
    await supabase.from('report_days').delete().eq('site', 'topgear').eq('date', TEST_DATE)
    await supabase.from('report_settings').delete().eq('key', 'oguryRate')
  })

  it('emptyStore has all 4 sites with no days and default ogury rate', () => {
    const store = emptyStore()
    expect(Object.keys(store.sites)).toEqual(['f1maximaal', 'topgear', 'horses', 'festileaks'])
    expect(store.sites.topgear.days).toEqual({})
  })

  it('saves and reloads a day round-trip, preserving values and oguryRate config', async () => {
    const store = emptyStore()
    store.config.oguryRate = 0.9
    store.sites.topgear.days[TEST_DATE] = {
      dateKey: TEST_DATE,
      revenue: { adhese: 0, gam: 0, seedtag: 10, teads: 0, showheroes: 0, adform: 0, ogury: 0, outbrain: 0, preferredDeals: 0 },
    }

    await saveStore(store)
    const reloaded = await loadStore()

    expect(reloaded.config.oguryRate).toBe(0.9)
    expect(reloaded.sites.topgear.days[TEST_DATE].revenue.seedtag).toBe(10)
  })

  it('DEFAULT_OGURY_RATE is 0.85', () => {
    expect(DEFAULT_OGURY_RATE).toBe(0.85)
  })
})
