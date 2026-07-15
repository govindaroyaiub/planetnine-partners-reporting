import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createAdminClient } from '@/lib/supabase/admin'
import { listAvailableFiles, buildDownloadZip } from '@/lib/reporting/zipBuilder'
import { emptyStore } from '@/lib/reporting/reportStore'
import AdmZip from 'adm-zip'

describe('zipBuilder', () => {
  beforeAll(async () => {
    const supabase = createAdminClient()
    await supabase.storage.from('raw-uploads').upload('SeedTag.xlsx', Buffer.from('fake xlsx content'), { upsert: true })
    await supabase.storage.from('raw-uploads').upload('planetnine-report-2026-06.xlsx', Buffer.from('excluded'), { upsert: true })
  })

  afterAll(async () => {
    const supabase = createAdminClient()
    await supabase.storage.from('raw-uploads').remove(['SeedTag.xlsx', 'planetnine-report-2026-06.xlsx'])
  })

  it('listAvailableFiles excludes planetnine-report-* files', async () => {
    const files = await listAvailableFiles()
    expect(files).toContain('SeedTag.xlsx')
    expect(files.some((f) => f.startsWith('planetnine-report-'))).toBe(false)
  })

  it('throws "No files to download yet" when the bucket has nothing eligible', async () => {
    const supabase = createAdminClient()
    await supabase.storage.from('raw-uploads').remove(['SeedTag.xlsx'])
    await expect(buildDownloadZip(emptyStore())).rejects.toThrow('No files to download yet')
    // restore for subsequent tests in this file
    await supabase.storage.from('raw-uploads').upload('SeedTag.xlsx', Buffer.from('fake xlsx content'), { upsert: true })
  })

  it('throws "No matching files selected" when the requested filter matches nothing', async () => {
    await expect(buildDownloadZip(emptyStore(), ['DoesNotExist.xlsx'])).rejects.toThrow('No matching files selected')
  })

  it('builds a zip containing the raw file unchanged when not Analytics/Adhese/Ogury', async () => {
    const buf = await buildDownloadZip(emptyStore())
    const zip = new AdmZip(buf)
    const entry = zip.getEntry('SeedTag.xlsx')
    expect(entry).not.toBeNull()
    expect(entry!.getData().toString()).toBe('fake xlsx content')
  })

  it('regenerates Analytics.csv from the live store instead of shipping a stored copy', async () => {
    const store = emptyStore()
    store.sites.f1maximaal.days['2026-06-01'] = {
      dateKey: '2026-06-01',
      revenue: { adhese: 0, gam: 0, seedtag: 0, teads: 0, showheroes: 0, adform: 0, ogury: 0, outbrain: 0, preferredDeals: 0 },
      analytics: { views: 10, activeUsers: 5, viewsPerUser: 2, avgEngagement: 1, eventCount: 1, keyEvents: 1, totalRevenue: 1 },
    }
    const supabase = createAdminClient()
    await supabase.storage.from('raw-uploads').upload('Analytics.csv', Buffer.from('stale,content'), { upsert: true })

    const buf = await buildDownloadZip(store)
    const zip = new AdmZip(buf)
    const content = zip.getEntry('Analytics.csv')!.getData().toString()
    expect(content).not.toContain('stale,content')
    expect(content).toContain('F1Maximaal.nl,20260601')

    await supabase.storage.from('raw-uploads').remove(['Analytics.csv'])
  })
})
