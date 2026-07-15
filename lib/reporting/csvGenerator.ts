import type { ReportStore } from './storeMerger'
import { SITES, ADHESE_MARKET, type SiteId } from './constants'
import { fmtAdheseDate } from './helpers'

function inRange(dateKey: string, from?: string, to?: string): boolean {
  if (from && dateKey < from) return false
  if (to && dateKey > to) return false
  return true
}

function fmtThousands(n: number): string {
  return n ? `"${n.toLocaleString('en-US')}"` : '0'
}

export function generateAnalyticsCsv(store: ReportStore, from?: string, to?: string): string {
  const days = Object.values(store.sites.f1maximaal.days)
    .filter((d) => d.analytics && inRange(d.dateKey, from, to))
    .sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1))

  if (days.length === 0) return ''

  const rangeStart = (from ?? days[0].dateKey).replace(/-/g, '')
  const rangeEnd = (to ?? days[days.length - 1].dateKey).replace(/-/g, '')

  const lines = [
    '# ----------------------------------------',
    '# Pages and screens: Content group',
    '# Account: F1Maximaal',
    '# Property: F1Maximaal.nl - GA4',
    '# ----------------------------------------',
    '#',
    '# All Users',
    `# Start date: ${rangeStart}`,
    `# End date: ${rangeEnd}`,
    'Content group,Date,Views,Active users,Views per active user,Average engagement time per active user,Event count,Key events,Total revenue,Impressions Sold,Total Ad Requests',
  ]

  for (const d of days) {
    const a = d.analytics!
    lines.push(
      [
        'F1Maximaal.nl',
        d.dateKey.replace(/-/g, ''),
        a.views, a.activeUsers, a.viewsPerUser, a.avgEngagement, a.eventCount, a.keyEvents, a.totalRevenue,
        fmtThousands(d.impressionsSold ?? 0),
        fmtThousands(d.totalAdRequests ?? 0),
      ].join(',')
    )
  }

  return lines.join('\n')
}

export function generateAdheseCsv(
  store: ReportStore,
  siteId: SiteId = 'f1maximaal',
  from?: string,
  to?: string
): string {
  const lines = ['date,site,market.name,Paid Revenue']
  const days = Object.values(store.sites[siteId].days)
    .filter((d) => d.revenue.adhese && inRange(d.dateKey, from, to))
    .sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1))

  for (const d of days) {
    const [y, m, day] = d.dateKey.split('-').map(Number)
    const dateObj = new Date(Date.UTC(y, m - 1, day, 12))
    lines.push(
      [
        fmtAdheseDate(dateObj),
        SITES[siteId].name,
        ADHESE_MARKET[siteId] ?? '',
        d.revenue.adhese,
      ].join(',')
    )
  }

  return lines.join('\n')
}
