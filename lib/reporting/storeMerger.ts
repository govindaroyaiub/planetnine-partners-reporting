import type { SiteId } from './constants'
import type { DayMetric } from './extractors'

export type StoreDay = {
  dateKey: string
  revenue: Record<string, number>
  impressions?: Record<string, number>
  analytics?: Record<string, number>
  totalAdRequests?: number
  impressionsSold?: number
}

export type ReportStore = {
  sites: Record<SiteId, { days: Record<string, StoreDay> }>
  config: { oguryRate: number }
}

export type ParsedPartnerData = Partial<{
  adhese: DayMetric[]
  seedtag: DayMetric[]
  teads: DayMetric[]
  showheroes: DayMetric[]
  gam: { date: string; revenue: number }[]
  adform: DayMetric[]
  ogury: DayMetric[]
  analytics: { date: string; [k: string]: number | string }[]
  gam_f1m: Record<string, { totalAdRequests: number; gamImpressions: number }>
  outbrain: Record<string, { impressions: number; revenue: number }>
  preferreddeals: DayMetric[]
  impressions_f1: Record<string, { adhese: number }>
}>

const REVENUE_KEY_ORDER = [
  'adhese', 'gam', 'seedtag', 'teads', 'showheroes', 'adform', 'ogury', 'outbrain', 'preferredDeals',
] as const

const IMPRESSIONS_KEY_ORDER = [
  'seedtag', 'teads', 'showheroes', 'gam', 'adform', 'ogury', 'outbrain', 'adhese', 'preferredDeals',
] as const

function byDayLookup(list: { date: string; [k: string]: unknown }[] | undefined): Record<string, any> {
  const out: Record<string, any> = {}
  for (const row of list ?? []) out[row.date] = row
  return out
}

export function mergeIntoStore(store: ReportStore, siteId: SiteId, parsed: ParsedPartnerData): void {
  const isF1 = siteId === 'f1maximaal'

  const byPartner: Record<string, Record<string, any>> = {
    adhese: byDayLookup(parsed.adhese as any),
    seedtag: byDayLookup(parsed.seedtag as any),
    teads: byDayLookup(parsed.teads as any),
    showheroes: byDayLookup(parsed.showheroes as any),
    gam: byDayLookup(parsed.gam as any),
    adform: byDayLookup(parsed.adform as any),
    ogury: byDayLookup(parsed.ogury as any),
    outbrain: parsed.outbrain ?? {},
    preferredDeals: byDayLookup(parsed.preferreddeals as any),
  }

  const allDateKeys = new Set<string>()
  for (const [partner, entries] of Object.entries(parsed)) {
    if (!entries) continue
    if (partner === 'gam_f1m' || partner === 'impressions_f1') {
      Object.keys(entries as object).forEach((k) => allDateKeys.add(k))
    } else if (partner === 'outbrain') {
      Object.keys(entries as object).forEach((k) => allDateKeys.add(k))
    } else if (Array.isArray(entries)) {
      entries.forEach((e: any) => allDateKeys.add(e.date))
    }
  }

  const days = store.sites[siteId].days

  for (const dk of allDateKeys) {
    const existing = days[dk]
    const revenue: Record<string, number> = {}
    for (const key of REVENUE_KEY_ORDER) {
      const newVal = byPartner[key]?.[dk]?.revenue
      revenue[key] = newVal ?? existing?.revenue?.[key] ?? 0
    }

    const day: StoreDay = { dateKey: dk, revenue }

    if (isF1) {
      const gamF1m = (parsed.gam_f1m as any)?.[dk]
      const impressionsF1 = (parsed.impressions_f1 as any)?.[dk]

      const impressions: Record<string, number> = {}
      for (const key of IMPRESSIONS_KEY_ORDER) {
        let newVal: number | undefined
        if (key === 'gam') newVal = gamF1m?.gamImpressions
        else if (key === 'adhese') newVal = undefined // manual-only, never set from a file merge
        else newVal = byPartner[key]?.[dk]?.impressions

        impressions[key] =
          key === 'adhese'
            ? existing?.impressions?.adhese ?? 0
            : newVal ?? existing?.impressions?.[key] ?? 0
      }
      day.impressions = impressions
      day.totalAdRequests = gamF1m?.totalAdRequests ?? existing?.totalAdRequests ?? 0

      const newAnalytics = (parsed.analytics as any[])?.find((a) => a.date === dk)
      day.analytics = newAnalytics ?? existing?.analytics

      day.impressionsSold = IMPRESSIONS_KEY_ORDER.reduce((sum, key) => sum + (impressions[key] || 0), 0)
    }

    days[dk] = day
  }
}
