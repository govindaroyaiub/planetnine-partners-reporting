import { matrix, sheetNames } from './spreadsheetReader'
import { stripNum, parseDate, dateKey } from './helpers'
import type { ReportStore } from './storeMerger'
import { SITES, type SiteId } from './constants'

export type VerifyCheck = { label: string; pn: number; us: number; tol: number }

const PARTNERS: Record<string, string> = {
  adform: 'Adform', gam: 'GAM', ogury: 'Ogury', seedtag: 'Seedtag',
  showheroes: 'Showheroes', teads: 'Teads', preferredDeals: 'Preferred Deals',
  outbrain: 'Outbrain', adhese: 'Adhese',
}

function cellToNum(v: unknown): number {
  if (v === '-' || v === '' || v === null || v === undefined) return 0
  return stripNum(v)
}

function findHeaderRow(rows: unknown[][]): number {
  return rows.findIndex((r) => String(r?.[0] ?? '').trim() === 'Date')
}

function readSheetRows(
  m: unknown[][],
  headerIdx: number,
  columns: Record<string, string>
): { dateKey: string; values: Record<string, number> }[] {
  const header = m[headerIdx].map((h) => String(h ?? '').trim())
  const colIdx = (name: string) => header.findIndex((h) => h.toLowerCase() === name.toLowerCase())

  const out: { dateKey: string; values: Record<string, number> }[] = []
  for (let i = headerIdx + 1; i < m.length; i++) {
    const row = m[i]
    const rawDate = row?.[0]
    if (rawDate === undefined || rawDate === null || String(rawDate).trim() === '') break
    if (String(rawDate).trim().toLowerCase().startsWith('note')) break
    const d = parseDate(rawDate)
    if (!d) break

    const values: Record<string, number> = {}
    for (const [key, colName] of Object.entries(columns)) {
      const idx = colIdx(colName)
      values[key] = idx >= 0 ? cellToNum(row[idx]) : 0
    }
    out.push({ dateKey: dateKey(d), values })
  }
  return out
}

export function verifyMonthly(
  store: ReportStore,
  path: string
): { dateKey: string; checks: VerifyCheck[] }[] {
  if (!sheetNames(path).includes('Trend')) throw new Error('Could not find Trend sheet')
  const trendMatrix = matrix(path, 'Trend')
  const headerIdx = findHeaderRow(trendMatrix)
  if (headerIdx < 0) throw new Error('Could not find header row in Trend sheet')

  const trendRows = readSheetRows(trendMatrix, headerIdx, {
    impressionsSold: 'Impressions Sold',
    totalAdRequests: 'Total Ad Requests',
    revenues: 'Revenues',
  })

  let partnerRows: { dateKey: string; values: Record<string, number> }[] = []
  if (sheetNames(path).includes('Demand Partners')) {
    const dpMatrix = matrix(path, 'Demand Partners')
    const dpHeaderIdx = findHeaderRow(dpMatrix)
    if (dpHeaderIdx >= 0) {
      partnerRows = readSheetRows(
        dpMatrix, dpHeaderIdx,
        Object.fromEntries(Object.entries(PARTNERS).map(([k, label]) => [k, label]))
      )
    }
  }
  const partnerByDate = Object.fromEntries(partnerRows.map((r) => [r.dateKey, r.values]))

  return trendRows.map((row) => {
    const storeDay = store.sites.f1maximaal.days[row.dateKey]
    const checks: VerifyCheck[] = [
      { label: 'Impr. Sold', pn: row.values.impressionsSold, us: storeDay?.impressionsSold ?? 0, tol: 50 },
      { label: 'Ad Requests', pn: row.values.totalAdRequests, us: storeDay?.totalAdRequests ?? 0, tol: 10 },
      {
        label: 'Total Revenue',
        pn: row.values.revenues,
        us: Object.values(storeDay?.revenue ?? {}).reduce((a, b) => a + b, 0),
        tol: 0.5,
      },
    ]
    const partnerVals = partnerByDate[row.dateKey]
    if (partnerVals) {
      for (const key of Object.keys(PARTNERS)) {
        checks.push({
          label: PARTNERS[key],
          pn: partnerVals[key] ?? 0,
          us: storeDay?.revenue?.[key] ?? 0,
          tol: 0.5,
        })
      }
    }
    return { dateKey: row.dateKey, checks }
  })
}

export function verifyWeekly(
  store: ReportStore,
  path: string,
  siteId: SiteId
): { siteName: string; rows: { dateKey: string; checks: VerifyCheck[] }[] } {
  if (!(siteId in SITES)) throw new Error('Unknown site')
  if (!sheetNames(path).includes('Demand Partners')) throw new Error('Could not find Demand Partners sheet')

  const dpMatrix = matrix(path, 'Demand Partners')
  const headerIdx = findHeaderRow(dpMatrix)
  if (headerIdx < 0) throw new Error('Could not find header row in Demand Partners sheet')

  const dpRows = readSheetRows(dpMatrix, headerIdx, {
    total: 'Total',
    ...Object.fromEntries(Object.entries(PARTNERS).map(([k, label]) => [k, label])),
  })

  const rows = dpRows.map((row) => {
    const storeDay = store.sites[siteId].days[row.dateKey]
    const checks: VerifyCheck[] = [
      {
        label: 'Total Revenue', pn: row.values.total,
        us: Object.values(storeDay?.revenue ?? {}).reduce((a, b) => a + b, 0), tol: 0.5,
      },
    ]
    for (const key of Object.keys(PARTNERS)) {
      const pn = row.values[key] ?? 0
      const us = storeDay?.revenue?.[key] ?? 0
      if (pn > 0 || us > 0) {
        checks.push({ label: PARTNERS[key], pn, us, tol: 0.5 })
      }
    }
    return { dateKey: row.dateKey, checks }
  })

  return { siteName: SITES[siteId].name, rows }
}
