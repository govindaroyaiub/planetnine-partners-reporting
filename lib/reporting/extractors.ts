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
