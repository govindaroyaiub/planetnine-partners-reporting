import { detectFileType, dateKey, monthKey } from './helpers'
import {
  extractSeedtag, extractTeads, extractShowheroes, extractGam, extractAdform,
  extractOgury, extractAdhese, extractGamF1m, extractOutbrain, extractPreferredDeals,
  extractImpressionsF1, extractAnalytics, type DayMetric,
} from './extractors'
import { mergeIntoStore, type ParsedPartnerData, type ReportStore } from './storeMerger'
import { loadStore, saveStore, getSetting, DEFAULT_OGURY_RATE } from './reportStore'
import { SITES, type SiteId } from './constants'

export type UploadFile = { name: string; path: string }

function filterWindow<T extends { date: string }>(
  entries: T[], thisMonth: string, sevenDaysAgoKey: string
): T[] {
  return entries.filter((e) => monthKey(e.date) === thisMonth || e.date >= sevenDaysAgoKey)
}

function filterWindowRecord<T>(
  entries: Record<string, T>, thisMonth: string, sevenDaysAgoKey: string
): Record<string, T> {
  const out: Record<string, T> = {}
  for (const [k, v] of Object.entries(entries)) {
    if (monthKey(k) === thisMonth || k >= sevenDaysAgoKey) out[k] = v
  }
  return out
}

export async function processUpload(
  files: UploadFile[],
  today: Date = new Date()
): Promise<{ fileTypes: Record<string, string>; store: ReportStore }> {
  const store = await loadStore()
  const oguryRate = await getSetting('oguryRate', DEFAULT_OGURY_RATE)
  const filePatterns = await getSetting<Record<string, string>>('file_patterns', {})

  const fileTypes: Record<string, string> = {}
  const pathByType: Record<string, string> = {}
  let adheseRows: { date: string; site: string; revenue: number }[] = []

  for (const file of files) {
    const type = detectFileType(file.name, filePatterns)
    fileTypes[file.name] = type
    if (type === 'adhese') {
      try {
        adheseRows = adheseRows.concat(extractAdhese(file.path, file.name))
      } catch {
        // one bad file must not abort the whole run
      }
    } else {
      pathByType[type] = file.path
    }
  }

  const adheseBySite = new Map<SiteId, Map<string, number>>()
  for (const row of adheseRows) {
    const siteId = (Object.keys(SITES) as SiteId[]).find((id) => SITES[id].domain === row.site)
    if (!siteId) continue
    if (!adheseBySite.has(siteId)) adheseBySite.set(siteId, new Map())
    const m = adheseBySite.get(siteId)!
    m.set(row.date, (m.get(row.date) ?? 0) + row.revenue)
  }

  const thisMonth = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}`
  const sevenDaysAgo = new Date(today)
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 7)
  const sevenDaysAgoKey = dateKey(sevenDaysAgo)

  for (const siteId of Object.keys(SITES) as SiteId[]) {
    const parsed: ParsedPartnerData = {}
    const isF1 = siteId === 'f1maximaal'

    try {
      if (pathByType.seedtag) parsed.seedtag = filterWindow(extractSeedtag(pathByType.seedtag, siteId), thisMonth, sevenDaysAgoKey)
      if (pathByType.teads) parsed.teads = filterWindow(extractTeads(pathByType.teads, siteId), thisMonth, sevenDaysAgoKey)
      if (pathByType.showheroes) parsed.showheroes = filterWindow(extractShowheroes(pathByType.showheroes, siteId), thisMonth, sevenDaysAgoKey)
      if (pathByType.gam) parsed.gam = filterWindow(extractGam(pathByType.gam, siteId) as DayMetric[], thisMonth, sevenDaysAgoKey)
      if (pathByType.adform) parsed.adform = filterWindow(extractAdform(pathByType.adform, siteId), thisMonth, sevenDaysAgoKey)
      if (pathByType.ogury) parsed.ogury = filterWindow(extractOgury(pathByType.ogury, siteId, oguryRate), thisMonth, sevenDaysAgoKey)

      const siteAdhese = adheseBySite.get(siteId)
      if (siteAdhese) {
        parsed.adhese = filterWindow(
          Array.from(siteAdhese.entries()).map(([date, revenue]) => ({ date, impressions: 0, revenue })),
          thisMonth, sevenDaysAgoKey
        )
      }

      if (isF1) {
        if (pathByType.analytics) parsed.analytics = filterWindow(extractAnalytics(readFile(pathByType.analytics)), thisMonth, sevenDaysAgoKey)
        if (pathByType.gam_f1m) parsed.gam_f1m = filterWindowRecord(extractGamF1m(pathByType.gam_f1m), thisMonth, sevenDaysAgoKey)
        if (pathByType.outbrain) parsed.outbrain = filterWindowRecord(extractOutbrain(readFile(pathByType.outbrain)), thisMonth, sevenDaysAgoKey)
        if (pathByType.preferreddeals) parsed.preferreddeals = filterWindow(extractPreferredDeals(pathByType.preferreddeals), thisMonth, sevenDaysAgoKey)
        if (pathByType.impressions_f1) parsed.impressions_f1 = filterWindowRecord(extractImpressionsF1(pathByType.impressions_f1), thisMonth, sevenDaysAgoKey)
      }

      if (Object.keys(parsed).length > 0) {
        mergeIntoStore(store, siteId, parsed)
      }
    } catch {
      // one site's failure must not abort other sites
    }
  }

  await saveStore(store)

  return { fileTypes, store }
}

function readFile(path: string): string {
  return require('node:fs').readFileSync(path, 'utf-8')
}
