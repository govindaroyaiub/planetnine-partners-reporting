import ExcelJS from 'exceljs'
import type { ReportStore, StoreDay } from './storeMerger'
import { SITES, type SiteId } from './constants'

const PARTNERS: Record<string, string> = {
  adhese: 'Adhese', gam: 'GAM', seedtag: 'SeedTag', teads: 'Teads',
  showheroes: 'Showheroes', adform: 'Adform', ogury: 'Ogury',
  outbrain: 'Outbrain', preferredDeals: 'Preferred Deals',
}

const PARTNER_KEYS = Object.keys(PARTNERS)

export type TableData = {
  siteId: SiteId
  siteName: string
  from: string | null
  to: string | null
  isF1: boolean
  partners: Record<string, string>
  days: {
    date: string
    revenue: Record<string, number>
    impressions: Record<string, number | null>
    total: number
    impressionsSold: number | null
    totalAdRequests: number | null
  }[]
  totals: {
    revenue: Record<string, number>
    total: number
    impressions: Record<string, number>
    impressionsSold: number
    totalAdRequests: number
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function inRange(dateKey: string, from?: string, to?: string): boolean {
  if (from && dateKey < from) return false
  if (to && dateKey > to) return false
  return true
}

export function buildTableData(store: ReportStore, siteId: SiteId, from?: string, to?: string): TableData {
  const isF1 = siteId === 'f1maximaal'
  const dayEntries: StoreDay[] = Object.values(store.sites[siteId].days)
    .filter((d) => inRange(d.dateKey, from, to))
    .sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1))

  const totalsRevenue: Record<string, number> = Object.fromEntries(PARTNER_KEYS.map((k) => [k, 0]))
  const totalsImpressions: Record<string, number> = Object.fromEntries(PARTNER_KEYS.map((k) => [k, 0]))
  let totalsSold = 0
  let totalsAdRequests = 0
  let grandTotal = 0

  const days = dayEntries.map((d) => {
    const revenue: Record<string, number> = {}
    let total = 0
    for (const k of PARTNER_KEYS) {
      const v = round2(d.revenue[k] ?? 0)
      revenue[k] = v
      total += v
      totalsRevenue[k] += v
    }
    grandTotal += total

    const impressions: Record<string, number | null> = {}
    for (const k of PARTNER_KEYS) {
      const v = isF1 ? d.impressions?.[k] ?? null : null
      impressions[k] = v
      if (v !== null) totalsImpressions[k] += v
    }

    if (isF1) {
      totalsSold += d.impressionsSold ?? 0
      totalsAdRequests += d.totalAdRequests ?? 0
    }

    return {
      date: d.dateKey,
      revenue,
      impressions,
      total: round2(total),
      impressionsSold: isF1 ? d.impressionsSold ?? 0 : null,
      totalAdRequests: isF1 ? d.totalAdRequests ?? 0 : null,
    }
  })

  return {
    siteId,
    siteName: SITES[siteId].name,
    from: from ?? null,
    to: to ?? null,
    isF1,
    partners: PARTNERS,
    days,
    totals: {
      revenue: Object.fromEntries(Object.entries(totalsRevenue).map(([k, v]) => [k, round2(v)])),
      total: round2(grandTotal),
      impressions: totalsImpressions,
      impressionsSold: totalsSold,
      totalAdRequests: totalsAdRequests,
    },
  }
}

export function tableToCsv(data: TableData): string {
  const labels = PARTNER_KEYS.map((k) => data.partners[k])
  const lines: string[] = []

  lines.push(`Revenues — ${data.siteName}`)
  lines.push(['Date', ...labels, 'Total'].join(','))
  for (const d of data.days) {
    lines.push([d.date, ...PARTNER_KEYS.map((k) => d.revenue[k]), d.total].join(','))
  }
  lines.push('')
  lines.push(`Impressions — ${data.siteName}`)
  lines.push(['Date', ...labels, 'Impressions Sold', 'Total Ad Requests'].join(','))
  for (const d of data.days) {
    lines.push(
      [d.date, ...PARTNER_KEYS.map((k) => d.impressions[k] ?? ''), d.impressionsSold ?? '', d.totalAdRequests ?? ''].join(',')
    )
  }

  return lines.join('\n')
}

export function tableToJson(data: TableData): string {
  return JSON.stringify(data, null, 2)
}

export async function tableToXlsx(data: TableData): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  const labels = PARTNER_KEYS.map((k) => data.partners[k])

  const impressionsSheet = wb.addWorksheet('Impressions')
  impressionsSheet.addRow(['Date', ...labels, 'Impressions Sold', 'Total Ad Requests']).font = { bold: true }
  for (const d of data.days) {
    impressionsSheet.addRow([d.date, ...PARTNER_KEYS.map((k) => d.impressions[k]), d.impressionsSold, d.totalAdRequests])
  }
  impressionsSheet.getColumn(1).width = 14
  impressionsSheet.columns.forEach((c, i) => {
    if (i > 0) c.numFmt = '#,##0'
  })

  const revenueSheet = wb.addWorksheet('Revenues')
  revenueSheet.addRow(['Date', ...labels, 'Total']).font = { bold: true }
  for (const d of data.days) {
    revenueSheet.addRow([d.date, ...PARTNER_KEYS.map((k) => d.revenue[k]), d.total])
  }
  revenueSheet.getColumn(1).width = 14
  revenueSheet.columns.forEach((c, i) => {
    if (i > 0) c.numFmt = '#,##0.00'
  })

  const buf = await wb.xlsx.writeBuffer()
  return Buffer.from(buf)
}
