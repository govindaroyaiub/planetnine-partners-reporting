import { describe, it, expect, afterEach } from 'vitest'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleLinksUpdate } from '@/lib/reporting/api/links'

describe('handleLinksUpdate', () => {
  afterEach(async () => {
    const supabase = createAdminClient()
    await supabase.from('report_settings').delete().eq('key', 'report_links')
  })

  it('persists a list of {label, url} links', async () => {
    await handleLinksUpdate({ links: [{ label: 'GAM', url: 'https://admanager.google.com' }] })
    const supabase = createAdminClient()
    const { data } = await supabase.from('report_settings').select('value').eq('key', 'report_links').single()
    expect(data!.value).toEqual([{ label: 'GAM', url: 'https://admanager.google.com' }])
  })

  it('rejects a link with an invalid url', async () => {
    await expect(handleLinksUpdate({ links: [{ label: 'GAM', url: 'not-a-url' }] })).rejects.toThrow()
  })

  it('rejects a label longer than 80 chars', async () => {
    await expect(
      handleLinksUpdate({ links: [{ label: 'x'.repeat(81), url: 'https://example.com' }] })
    ).rejects.toThrow()
  })
})
