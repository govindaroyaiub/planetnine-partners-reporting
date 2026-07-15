import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'

const IMPRESSION_KEYS = [
  'seedtag', 'teads', 'showheroes', 'gam', 'adform', 'ogury', 'outbrain', 'adhese', 'preferredDeals',
]

const SaveAdheseInput = z.object({
  dateKey: z.string().min(1),
  adhese: z.union([z.number(), z.null()]).optional(),
})

async function updateOneDay(dateKey: string, adhese: number | null | undefined): Promise<'ok' | 'not_found'> {
  const supabase = createAdminClient()
  const { data: existing } = await supabase
    .from('report_days')
    .select('impressions')
    .eq('site', 'f1maximaal')
    .eq('date', dateKey)
    .maybeSingle()

  if (!existing) return 'not_found'

  const impressions = { ...(existing.impressions ?? {}) }
  impressions.adhese = adhese === undefined || adhese === null ? null : adhese

  const impressionsSold = IMPRESSION_KEYS.reduce((sum, key) => sum + (impressions[key] || 0), 0)

  await supabase
    .from('report_days')
    .update({ impressions, impressions_sold: impressionsSold })
    .eq('site', 'f1maximaal')
    .eq('date', dateKey)

  return 'ok'
}

export async function handleSaveAdhese(input: unknown): Promise<{ success: true } | { error: string }> {
  const parsed = SaveAdheseInput.parse(input)
  const result = await updateOneDay(parsed.dateKey, parsed.adhese)
  if (result === 'not_found') return { error: 'Date not found' }
  return { success: true }
}

const SaveAdheseBatchInput = z.object({
  entries: z.array(
    z.object({
      dateKey: z.string().min(1),
      adhese: z.union([z.number(), z.null()]).optional(),
    })
  ),
})

export async function handleSaveAdheseBatch(input: unknown): Promise<{ success: true }> {
  const parsed = SaveAdheseBatchInput.parse(input)
  for (const entry of parsed.entries) {
    await updateOneDay(entry.dateKey, entry.adhese) // silently skips 'not_found', matching source behavior
  }
  return { success: true }
}
