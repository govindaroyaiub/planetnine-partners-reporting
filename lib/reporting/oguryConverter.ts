import ExcelJS from 'exceljs'
import { rows, sheetNames } from './spreadsheetReader'
import { pick, stripNum, parseDate, dateKey } from './helpers'

const FORMAT_LABELS: Record<string, string> = {
  standard_banners: 'Standard Banners',
  footer_ad: 'Footer Ad',
  'in-article': 'In-article',
}

type Group = {
  date: string
  assetKey: string
  adUnitId: string
  formatKey: string
  revenue: number
  impressions: number
  requests: number
  deviceStats: Record<string, { impressions: number; requests: number; count: number }>
}

function aggregate(sourceRows: Record<string, unknown>[]): Group[] {
  const groups = new Map<string, Group>();

  for (const row of sourceRows) {
    const d = parseDate(pick(row, 'Date'))
    if (!d) continue
    const assetKey = String(pick(row, 'Asset key') ?? '')
    const adUnitId = String(pick(row, 'Ad unit id') ?? '')
    const formatKey = String(pick(row, 'Format') ?? '')
    const device = String(pick(row, 'Device') ?? 'unknown')
    const key = `${dateKey(d)}|${assetKey}|${adUnitId}|${formatKey}`

    if (!groups.has(key)) {
      groups.set(key, {
        date: dateKey(d), assetKey, adUnitId, formatKey,
        revenue: 0, impressions: 0, requests: 0, deviceStats: {},
      })
    }
    const g = groups.get(key)!
    const impressions = stripNum(pick(row, 'Impressions'))
    const requests = stripNum(pick(row, 'Requests'))
    g.revenue += stripNum(pick(row, 'Revenues'))
    g.impressions += impressions
    g.requests += requests

    if (!g.deviceStats[device]) g.deviceStats[device] = { impressions: 0, requests: 0, count: 0 }
    g.deviceStats[device].impressions += impressions
    g.deviceStats[device].requests += requests
    g.deviceStats[device].count += 1
  }

  return Array.from(groups.values())
}

function dominantDevice(g: Group): string {
  const entries = Object.entries(g.deviceStats)
  entries.sort((a, b) => {
    if (b[1].impressions !== a[1].impressions) return b[1].impressions - a[1].impressions
    if (b[1].requests !== a[1].requests) return b[1].requests - a[1].requests
    return b[1].count - a[1].count
  })
  return entries[0]?.[0] ?? 'unknown'
}

export async function convertOguryToLegacyFormat(path: string): Promise<Buffer | null> {
  if (!sheetNames(path).includes('Full Report')) return null

  const sourceRows = rows(path, 'Full Report')
  const groups = aggregate(sourceRows)
  if (groups.length === 0) return null

  const dates = groups.map((g) => g.date).sort()
  const from = dates[0]
  const to = dates[dates.length - 1]

  const wb = new ExcelJS.Workbook()

  const report = wb.addWorksheet('Report')
  report.addRow(['From', from])
  report.addRow(['To', to])
  report.addRow(['Organizations', 'Planet Nine Media BV'])
  report.addRow(['Organization key', 'a3440f3c-ee4b-40cc-8b45-842fea7402f3'])
  report.addRow(['Groups', 'date/asset/ad_unit'])
  report.addRow(['Metrics', 'revenues/impressions/requests/hb_on_bid_won/ecpm'])
  report.addRow(['Orders', 'date/asset/ad_unit'])

  const stats = wb.addWorksheet('Statistics 1')
  const header = [
    'Date', 'Asset key', 'Ad unit id', 'Format', 'Device',
    'Revenues', 'Impressions', 'Requests', 'HB on bid won', 'eCPM',
    ...Array(9).fill(''), // source has a 19-column header; remaining columns unused by this port
  ].slice(0, 19)
  const headerRow = stats.addRow(header)
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC00000' } }
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true }
  })

  for (const g of groups) {
    const ecpm = g.impressions > 0 ? Math.round((g.revenue / g.impressions) * 1000 * 1e5) / 1e5 : 0
    stats.addRow([
      g.date, g.assetKey, g.adUnitId,
      FORMAT_LABELS[g.formatKey] ?? g.formatKey,
      dominantDevice(g),
      g.revenue, g.impressions, g.requests, 0, ecpm,
    ])
  }

  const buf = await wb.xlsx.writeBuffer()
  return Buffer.from(buf)
}
