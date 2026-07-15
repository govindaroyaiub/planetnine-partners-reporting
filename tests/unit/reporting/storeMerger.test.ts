// tests/unit/reporting/storeMerger.test.ts
import { describe, it, expect } from 'vitest'
import { mergeIntoStore, type ReportStore } from '@/lib/reporting/storeMerger'

function emptyStore(): ReportStore {
  return {
    sites: {
      f1maximaal: { days: {} }, topgear: { days: {} }, horses: { days: {} }, festileaks: { days: {} },
    } as any,
    config: { oguryRate: 0.85 },
  }
}

describe('mergeIntoStore', () => {
  it('builds revenue object with exactly the 9 keys in source order', () => {
    const store = emptyStore()
    mergeIntoStore(store, 'topgear', { seedtag: [{ date: '2026-06-01', impressions: 100, revenue: 10 }] })
    const day = store.sites.topgear.days['2026-06-01']
    expect(Object.keys(day.revenue)).toEqual([
      'adhese', 'gam', 'seedtag', 'teads', 'showheroes', 'adform', 'ogury', 'outbrain', 'preferredDeals',
    ])
    expect(day.revenue.seedtag).toBe(10)
    expect(day.revenue.gam).toBe(0)
  })

  it('does NOT track impressions/analytics for non-f1maximaal sites', () => {
    const store = emptyStore()
    mergeIntoStore(store, 'topgear', { seedtag: [{ date: '2026-06-01', impressions: 100, revenue: 10 }] })
    expect(store.sites.topgear.days['2026-06-01'].impressions).toBeUndefined()
  })

  it('CRITICAL INVARIANT: a partner missing from this run does not zero its prior stored value', () => {
    const store = emptyStore()
    mergeIntoStore(store, 'topgear', {
      seedtag: [{ date: '2026-06-01', impressions: 100, revenue: 10 }],
      showheroes: [{ date: '2026-06-01', impressions: 50, revenue: 20.27 }],
    })
    expect(store.sites.topgear.days['2026-06-01'].revenue.showheroes).toBe(20.27)

    // second run: showheroes absent entirely (simulates it missing from a later upload)
    mergeIntoStore(store, 'topgear', {
      seedtag: [{ date: '2026-06-01', impressions: 200, revenue: 99 }],
    })
    expect(store.sites.topgear.days['2026-06-01'].revenue.showheroes).toBe(20.27)
    expect(store.sites.topgear.days['2026-06-01'].revenue.seedtag).toBe(99)
  })

  it('for f1maximaal, builds impressions with 9 keys in source order and sums impressionsSold', () => {
    const store = emptyStore()
    mergeIntoStore(store, 'f1maximaal', {
      seedtag: [{ date: '2026-06-01', impressions: 100, revenue: 10 }],
      teads: [{ date: '2026-06-01', impressions: 50, revenue: 5 }],
    })
    const day = store.sites.f1maximaal.days['2026-06-01']
    expect(Object.keys(day.impressions!)).toEqual([
      'seedtag', 'teads', 'showheroes', 'gam', 'adform', 'ogury', 'outbrain', 'adhese', 'preferredDeals',
    ])
    expect(day.impressionsSold).toBe(150)
  })

  it('adhese impressions for f1maximaal are never set by a file-derived merge (manual-only)', () => {
    const store = emptyStore()
    store.sites.f1maximaal.days['2026-06-01'] = {
      dateKey: '2026-06-01',
      revenue: { adhese: 0, gam: 0, seedtag: 0, teads: 0, showheroes: 0, adform: 0, ogury: 0, outbrain: 0, preferredDeals: 0 },
      impressions: { seedtag: 0, teads: 0, showheroes: 0, gam: 0, adform: 0, ogury: 0, outbrain: 0, adhese: 12345, preferredDeals: 0 },
      impressionsSold: 12345,
    }
    mergeIntoStore(store, 'f1maximaal', { seedtag: [{ date: '2026-06-01', impressions: 100, revenue: 10 }] })
    expect(store.sites.f1maximaal.days['2026-06-01'].impressions!.adhese).toBe(12345)
  })
})
