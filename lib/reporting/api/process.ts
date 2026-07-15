import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, extname } from 'node:path'
import { createAdminClient } from '@/lib/supabase/admin'
import { processUpload, type UploadFile } from '@/lib/reporting/reportProcessor'
import { RENAME_MAP } from '@/lib/reporting/constants'

export async function handleProcessUpload(
  files: { name: string; buffer: Buffer }[],
  today: Date = new Date()
): Promise<{ fileTypes: Record<string, string> }> {
  const dir = mkdtempSync(join(tmpdir(), 'reporting-upload-'))
  const uploadFiles: UploadFile[] = files.map((f) => {
    const path = join(dir, f.name)
    writeFileSync(path, f.buffer)
    return { name: f.name, path }
  })

  const { fileTypes, store } = await processUpload(uploadFiles, today)
  void store // already persisted inside processUpload; kept here for callers that need it later

  const supabase = createAdminClient()
  for (const file of uploadFiles) {
    const type = fileTypes[file.name]
    const canonicalName = RENAME_MAP[type]
    if (!canonicalName) continue // 'analytics' and unrecognized types are not renamed/stored canonically
    const ext = extname(file.name) || '.xlsx'
    await supabase.storage
      .from('raw-uploads')
      .upload(`${canonicalName}${ext}`, files.find((f) => f.name === file.name)!.buffer, { upsert: true })
  }

  return { fileTypes }
}
