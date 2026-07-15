import { rows, csvRows, matrix, sheetNames } from './spreadsheetReader'
import { pick, stripNum, parseDate, dateKey } from './helpers'
import { SITES, type SiteId } from './constants'

export type DayMetric = { date: string; impressions: number; revenue: number }

function aggregateByDay(
  sourceRows: Record<string, unknown>[],
  domainKey: string[],
  domain: string,
  dateField: string[],
  impressionsField: string[],
  revenueField: string[]
): DayMetric[] {
  const byDay = new Map<string, { impressions: number; revenue: number }>()
  for (const row of sourceRows) {
    const rowDomain = String(pick(row, ...domainKey) ?? '').toLowerCase()
    if (rowDomain !== domain.toLowerCase()) continue
    const d = parseDate(pick(row, ...dateField))
    if (!d) continue
    const key = dateKey(d)
    const entry = byDay.get(key) ?? { impressions: 0, revenue: 0 }
    entry.impressions += stripNum(pick(row, ...impressionsField))
    entry.revenue += stripNum(pick(row, ...revenueField))
    byDay.set(key, entry)
  }
  return Array.from(byDay.entries()).map(([date, v]) => ({ date, ...v }))
}

export function extractSeedtag(path: string, siteId: SiteId): DayMetric[] {
  return aggregateByDay(
    rows(path),
    ['Publisher'],
    SITES[siteId].domain,
    ['Date'],
    ['Impressions'],
    ['Revenue']
  )
}

export function extractTeads(path: string, siteId: SiteId): DayMetric[] {
  return aggregateByDay(
    rows(path),
    ['Websites & Apps'],
    SITES[siteId].domain,
    ['Day'],
    ['Sold Impressions'],
    ['Estimated Earnings in EUR', 'Estimated Earnings']
  )
}

export function extractShowheroes(path: string, siteId: SiteId): DayMetric[] {
  const domain = SITES[siteId].domain.toLowerCase()
  const byDay = new Map<string, { impressions: number; revenue: number }>()
  for (const row of rows(path)) {
    const site = String(pick(row, 'Site') ?? '').toLowerCase()
    if (site !== domain) continue
    const rawDate = pick(row, 'Date and Time')
    if (rawDate === null || rawDate === undefined || String(rawDate).trim() === '') continue
    if (String(rawDate).trim().toLowerCase() === 'totals') continue
    const d = parseDate(rawDate)
    if (!d) continue
    const key = dateKey(d)
    const entry = byDay.get(key) ?? { impressions: 0, revenue: 0 }
    entry.impressions += stripNum(pick(row, 'Ad Impressions'))
    entry.revenue += stripNum(pick(row, 'Premium Revenue'))
    byDay.set(key, entry)
  }
  return Array.from(byDay.entries()).map(([date, v]) => ({ date, ...v }))
}

export function extractGam(path: string, siteId: SiteId): { date: string; revenue: number }[] {
  const prefix = SITES[siteId].gamPrefix.toLowerCase()
  const byDay = new Map<string, number>()
  for (const row of rows(path)) {
    const adUnit = String(pick(row, 'Ad unit (all levels)') ?? '').toLowerCase()
    if (!adUnit.startsWith(prefix)) continue
    const d = parseDate(pick(row, 'Date'))
    if (!d) continue
    const key = dateKey(d)
    const revenue =
      stripNum(pick(row, 'AdSense revenue')) + stripNum(pick(row, 'Ad Exchange revenue'))
    byDay.set(key, (byDay.get(key) ?? 0) + revenue)
  }
  return Array.from(byDay.entries()).map(([date, revenue]) => ({ date, revenue }))
}

function findColIndexCaseInsensitive(headerRow: unknown[], name: string): number {
  return headerRow.findIndex(
    (h) => typeof h === 'string' && h.trim().toLowerCase() === name.toLowerCase()
  )
}

function findRevenueColIndex(headerRow: unknown[]): number {
  return headerRow.findIndex((h) => {
    if (typeof h !== 'string') return false
    const lower = h.trim().toLowerCase()
    return lower.includes('revenue') && !lower.includes('available')
  })
}

export function extractAdform(path: string, siteId: SiteId): DayMetric[] {
  if (!sheetNames(path).includes('Sheet')) return []
  const m = matrix(path, 'Sheet')
  if (m.length < 4) return []

  const headerRow = m[2]
  const dateIdx = findColIndexCaseInsensitive(headerRow, 'Date')
  const placementIdx = findColIndexCaseInsensitive(headerRow, 'Placement')
  const impressionsIdx = findColIndexCaseInsensitive(headerRow, 'Impressions')
  const revIdx = findRevenueColIndex(headerRow)
  if (dateIdx < 0 || placementIdx < 0 || impressionsIdx < 0 || revIdx < 0) return []

  const prefix = SITES[siteId].adformPrefix
  const byDay = new Map<string, { impressions: number; revenue: number }>()
  for (let i = 3; i < m.length; i++) {
    const r = m[i]
    const placement = String(r?.[placementIdx] ?? '')
    if (!placement.includes(prefix)) continue
    const d = parseDate(r?.[dateIdx])
    if (!d) continue
    const key = dateKey(d)
    const entry = byDay.get(key) ?? { impressions: 0, revenue: 0 }
    entry.impressions += stripNum(r?.[impressionsIdx])
    entry.revenue += stripNum(r?.[revIdx])
    byDay.set(key, entry)
  }
  return Array.from(byDay.entries()).map(([date, v]) => ({ date, ...v }))
}

export function extractOgury(path: string, siteId: SiteId, rate = 0.85): DayMetric[] {
  const asset = SITES[siteId].oguryAsset.toLowerCase()
  const sourceRows = rows(path, { contains: 'statistics', fallbackIndex: 1 })
  const byDay = new Map<string, { impressions: number; revenue: number }>()
  for (const row of sourceRows) {
    const assetName = String(pick(row, 'App bundle', 'Asset name', 'Asset') ?? '').toLowerCase()
    if (!assetName.includes(asset)) continue
    const d = parseDate(pick(row, 'UTC Date', 'Date'))
    if (!d) continue
    const key = dateKey(d)
    const entry = byDay.get(key) ?? { impressions: 0, revenue: 0 }
    entry.impressions += stripNum(pick(row, 'Impressions'))
    entry.revenue += stripNum(pick(row, 'Revenues', 'Revenue')) * rate
    byDay.set(key, entry)
  }
  return Array.from(byDay.entries()).map(([date, v]) => ({ date, ...v }))
}

function adheseFallbackDomain(filename: string): string {
  const name = filename.toLowerCase()
  if (name.includes('adhese tg') || name.includes('adhese topgear')) return 'topgear.nl'
  if (name.includes('adhese fl') || name.includes('adhese festileaks')) return 'festileaks.com'
  return 'f1maximaal.nl'
}

export function extractAdhese(
  path: string,
  filename: string
): { date: string; site: string; revenue: number }[] {
  const fallbackSite = adheseFallbackDomain(filename)
  const out: { date: string; site: string; revenue: number }[] = []
  for (const row of rows(path)) {
    const d = parseDate(pick(row, 'date'))
    if (!d) continue
    let site = String(pick(row, 'site', 'domain', 'publisher', 'website') ?? '').trim()
    if (site === '') site = fallbackSite
    const revenue = stripNum(pick(row, 'Paid Revenue', 'Revenue', 'Paid revenue'))
    out.push({ date: dateKey(d), site: site.toLowerCase(), revenue })
  }
  return out
}

export function extractGamF1m(
  path: string
): Record<string, { totalAdRequests: number; gamImpressions: number }> {
  const out: Record<string, { totalAdRequests: number; gamImpressions: number }> = {}
  for (const row of rows(path)) {
    const d = parseDate(pick(row, 'Date'))
    if (!d) continue
    const key = dateKey(d)
    out[key] = {
      totalAdRequests: stripNum(pick(row, 'Total ad requests')),
      gamImpressions:
        stripNum(pick(row, 'Ad Exchange impressions')) + stripNum(pick(row, 'AdSense impressions')),
    }
  }
  return out
}

export function extractOutbrain(csv: string): Record<string, { impressions: number; revenue: number }> {
  const out: Record<string, { impressions: number; revenue: number }> = {}
  for (const row of csvRows(csv)) {
    const publisher = pick(row, 'Publisher')
    const publisherStr = publisher === null || publisher === undefined ? '' : String(publisher).toLowerCase()
    if (publisherStr !== '' && !publisherStr.includes('f1maximaal')) continue
    const d = parseDate(pick(row, 'Day'))
    if (!d) continue
    out[dateKey(d)] = {
      impressions: stripNum(pick(row, 'Paid Pageviews')),
      revenue: stripNum(pick(row, 'Revenue')),
    }
  }
  return out
}

export function extractPreferredDeals(path: string): DayMetric[] {
  const byDay = new Map<string, { impressions: number; revenue: number }>()
  for (const row of rows(path)) {
    const d = parseDate(pick(row, 'Date'))
    if (!d) continue
    const key = dateKey(d)
    const entry = byDay.get(key) ?? { impressions: 0, revenue: 0 }
    entry.impressions += stripNum(pick(row, 'Ad server impressions'))
    entry.revenue += stripNum(pick(row, 'Ad server CPM and CPC revenue', 'Total revenue'))
    byDay.set(key, entry)
  }
  return Array.from(byDay.entries()).map(([date, v]) => ({ date, ...v }))
}

export function extractImpressionsF1(path: string): Record<string, { adhese: number }> {
  const out: Record<string, { adhese: number }> = {}
  for (const row of rows(path)) {
    const d = parseDate(pick(row, 'Date'))
    if (!d) continue
    out[dateKey(d)] = { adhese: stripNum(pick(row, 'Adhese')) }
  }
  return out
}

export function extractAnalytics(csv: string): {
  date: string
  views: number
  activeUsers: number
  viewsPerUser: number
  avgEngagement: number
  eventCount: number
  keyEvents: number
  totalRevenue: number
}[] {
  const out: ReturnType<typeof extractAnalytics> = []
  for (const row of csvRows(csv)) {
    const d = parseDate(pick(row, 'Date', 'date'))
    if (!d) continue
    out.push({
      date: dateKey(d),
      views: stripNum(pick(row, 'Views')),
      activeUsers: stripNum(pick(row, 'Active users')),
      viewsPerUser: stripNum(pick(row, 'Views per active user')),
      avgEngagement: stripNum(pick(row, 'Average engagement time per active user')),
      eventCount: stripNum(pick(row, 'Event count')),
      keyEvents: stripNum(pick(row, 'Key events')),
      totalRevenue: stripNum(pick(row, 'Total revenue')),
    })
  }
  return out
}
