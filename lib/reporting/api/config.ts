import { z } from 'zod'
import { putSetting } from '@/lib/reporting/reportStore'
import { DEFAULT_FILE_PATTERNS } from '@/lib/reporting/constants'

const ConfigInput = z.object({
  oguryRate: z.number().nullish(),
  reminderDay: z.number().int().min(0).max(6).nullish(),
  oguryOldFormat: z.boolean().nullish(),
  filePatterns: z.record(z.string(), z.string().max(255).nullish()).nullish(),
})

export async function handleConfigUpdate(input: unknown): Promise<{ success: true }> {
  const parsed = ConfigInput.parse(input)

  if (parsed.oguryRate !== undefined && parsed.oguryRate !== null) {
    await putSetting('oguryRate', parsed.oguryRate)
  }
  if (parsed.reminderDay !== undefined && parsed.reminderDay !== null) {
    await putSetting('reminder_day', parsed.reminderDay)
  }
  if (parsed.oguryOldFormat !== undefined && parsed.oguryOldFormat !== null) {
    await putSetting('ogury_old_format', parsed.oguryOldFormat)
  }
  if (parsed.filePatterns) {
    const filtered: Record<string, string> = {}
    for (const [key, value] of Object.entries(parsed.filePatterns)) {
      if (key in DEFAULT_FILE_PATTERNS && typeof value === 'string' && value.trim() !== '') {
        filtered[key] = value.trim()
      }
    }
    await putSetting('file_patterns', filtered)
  }

  return { success: true }
}
