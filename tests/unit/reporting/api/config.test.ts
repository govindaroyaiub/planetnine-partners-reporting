import { describe, it, expect, afterEach } from 'vitest'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleConfigUpdate } from '@/lib/reporting/api/config'

describe('handleConfigUpdate', () => {
  afterEach(async () => {
    const supabase = createAdminClient()
    await supabase.from('report_settings').delete().in('key', ['oguryRate', 'reminder_day', 'ogury_old_format', 'file_patterns'])
  })

  it('persists oguryRate, reminderDay, oguryOldFormat individually when provided', async () => {
    await handleConfigUpdate({ oguryRate: 0.9, reminderDay: 3, oguryOldFormat: true })
    const supabase = createAdminClient()
    const { data } = await supabase.from('report_settings').select('key, value')
    const byKey = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]))
    expect(byKey.oguryRate).toBe(0.9)
    expect(byKey.reminder_day).toBe(3)
    expect(byKey.ogury_old_format).toBe(true)
  })

  it('rejects reminderDay outside 0-6', async () => {
    await expect(handleConfigUpdate({ reminderDay: 7 })).rejects.toThrow()
  })

  it('filters filePatterns to only known DEFAULT_FILE_PATTERNS keys', async () => {
    await handleConfigUpdate({ filePatterns: { teads: 'custom-needle', unknownKey: 'x' } })
    const supabase = createAdminClient()
    const { data } = await supabase.from('report_settings').select('value').eq('key', 'file_patterns').single()
    expect(data!.value).toEqual({ teads: 'custom-needle' })
  })
})
