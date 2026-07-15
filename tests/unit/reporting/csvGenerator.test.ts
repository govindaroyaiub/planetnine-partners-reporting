import { describe, it, expect } from 'vitest'
import { generateAnalyticsCsv, generateAdheseCsv } from '@/lib/reporting/csvGenerator'
import { emptyStore } from '@/lib/reporting/reportStore'

describe('generateAnalyticsCsv', () => {
  it('returns empty string when there are no analytics days', () => {
    expect(generateAnalyticsCsv(emptyStore())).toBe('')
  })

  it('emits the exact header block and one data row per analytics day', () => {
    const store = emptyStore()
    store.sites.f1maximaal.days['2026-06-01'] = {
      dateKey: '2026-06-01',
      revenue: { adhese: 0, gam: 0, seedtag: 0, teads: 0, showheroes: 0, adform: 0, ogury: 0, outbrain: 0, preferredDeals: 0 },
      analytics: { views: 100, activeUsers: 50, viewsPerUser: 2, avgEngagement: 30, eventCount: 10, keyEvents: 5, totalRevenue: 12.5 },
      impressionsSold: 1234,
      totalAdRequests: 5678,
    }
    const csv = generateAnalyticsCsv(store)
    expect(csv).toContain('Content group,Date,Views,Active users,Views per active user,Average engagement time per active user,Event count,Key events,Total revenue,Impressions Sold,Total Ad Requests')
    expect(csv).toContain('F1Maximaal.nl,20260601,100,50,2,30,10,5,12.5,"1,234","5,678"')
  })
})

describe('generateAdheseCsv', () => {
  it('returns header-only when no day has adhese revenue', () => {
    const csv = generateAdheseCsv(emptyStore(), 'f1maximaal')
    expect(csv.trim()).toBe('date,site,market.name,Paid Revenue')
  })

  it('emits a row per day with truthy adhese revenue', () => {
    const store = emptyStore()
    store.sites.f1maximaal.days['2026-06-01'] = {
      dateKey: '2026-06-01',
      revenue: { adhese: 42, gam: 0, seedtag: 0, teads: 0, showheroes: 0, adform: 0, ogury: 0, outbrain: 0, preferredDeals: 0 },
    }
    const csv = generateAdheseCsv(store, 'f1maximaal')
    expect(csv).toContain('1-Jun-26,F1Maximaal.nl,DALE-igmn,42')
  })
})
