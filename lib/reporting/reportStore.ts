import { createAdminClient } from '@/lib/supabase/admin'
import { SITES, type SiteId } from './constants'
import type { ReportStore, StoreDay } from './storeMerger'

export const DEFAULT_OGURY_RATE = 0.85

export function emptyStore(): ReportStore {
  const sites = {} as ReportStore['sites']
  for (const siteId of Object.keys(SITES) as SiteId[]) {
    sites[siteId] = { days: {} }
  }
  return { sites, config: {} as ReportStore['config'] }
}

export async function loadStore(): Promise<ReportStore> {
  const supabase = createAdminClient()
  const store = emptyStore()

  const { data: settingRow } = await supabase
    .from('report_settings')
    .select('value')
    .eq('key', 'oguryRate')
    .maybeSingle()
  store.config.oguryRate = (settingRow?.value as number | undefined) ?? DEFAULT_OGURY_RATE

  const { data: dayRows, error } = await supabase.from('report_days').select('*')
  if (error) throw error

  for (const row of dayRows ?? []) {
    const siteId = row.site as SiteId
    const day: StoreDay = {
      dateKey: row.date,
      revenue: row.revenue ?? {},
    }
    if (row.impressions !== null) day.impressions = row.impressions
    if (row.analytics !== null) day.analytics = row.analytics
    if (siteId === 'f1maximaal') {
      day.totalAdRequests = row.total_ad_requests ?? 0
      day.impressionsSold = row.impressions_sold ?? 0
    }
    store.sites[siteId].days[row.date] = day
  }

  return store
}

export async function saveStore(store: ReportStore): Promise<void> {
  const supabase = createAdminClient()

  await supabase
    .from('report_settings')
    .upsert({ key: 'oguryRate', value: store.config.oguryRate }, { onConflict: 'key' })

  for (const siteId of Object.keys(store.sites) as SiteId[]) {
    for (const day of Object.values(store.sites[siteId].days)) {
      await supabase.from('report_days').upsert(
        {
          site: siteId,
          date: day.dateKey,
          revenue: day.revenue,
          impressions: day.impressions ?? null,
          analytics: day.analytics ?? null,
          total_ad_requests: Math.round(day.totalAdRequests ?? 0),
          impressions_sold: Math.round(day.impressionsSold ?? 0),
        },
        { onConflict: 'site,date' }
      )
    }
  }
}

export async function getSetting<T>(key: string, defaultValue: T): Promise<T> {
  const supabase = createAdminClient()
  const { data } = await supabase.from('report_settings').select('value').eq('key', key).maybeSingle()
  return (data?.value as T | undefined) ?? defaultValue
}

export async function putSetting(key: string, value: unknown): Promise<void> {
  const supabase = createAdminClient()
  await supabase.from('report_settings').upsert({ key, value }, { onConflict: 'key' })
}
