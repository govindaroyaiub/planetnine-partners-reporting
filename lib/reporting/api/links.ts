import { z } from 'zod'
import { putSetting } from '@/lib/reporting/reportStore'

const LinksInput = z.object({
  links: z.array(
    z.object({
      label: z.string().min(1).max(80),
      url: z.string().url().max(2048),
    })
  ),
})

export async function handleLinksUpdate(input: unknown): Promise<{ success: true }> {
  const parsed = LinksInput.parse(input)
  await putSetting('report_links', parsed.links)
  return { success: true }
}
