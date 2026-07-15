import { ZipArchive } from 'archiver'
import { PassThrough } from 'node:stream'
import { createAdminClient } from '@/lib/supabase/admin'
import { generateAnalyticsCsv, generateAdheseCsv } from './csvGenerator'
import { convertOguryToLegacyFormat } from './oguryConverter'
import type { ReportStore } from './storeMerger'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BUCKET = 'raw-uploads'
const REGENERATED_CSV_NAMES = new Set(['Analytics.csv', 'Adhese f1.csv', 'Adhese tg.csv', 'Adhese fl.csv'])

export async function listAvailableFiles(): Promise<string[]> {
  const supabase = createAdminClient()
  const { data, error } = await supabase.storage.from(BUCKET).list()
  if (error) throw error
  return (data ?? [])
    .map((f) => f.name)
    .filter((name) => !name.toLowerCase().startsWith('planetnine-report-'))
    .sort()
}

export async function buildDownloadZip(
  store: ReportStore,
  requested?: string[],
  from?: string,
  to?: string,
  oguryOldFormat = false
): Promise<Buffer> {
  const available = await listAvailableFiles()
  if (available.length === 0) throw new Error('No files to download yet')

  const selected = requested ? available.filter((f) => requested.includes(f)) : available
  if (selected.length === 0) throw new Error('No matching files selected')

  const supabase = createAdminClient()
  const archive = new ZipArchive()
  const chunks: Buffer[] = []
  const passthrough = new PassThrough()
  archive.pipe(passthrough)
  passthrough.on('data', (c) => chunks.push(c))

  const done = new Promise<Buffer>((resolve, reject) => {
    passthrough.on('end', () => resolve(Buffer.concat(chunks)))
    archive.on('error', reject)
  })

  for (const name of selected) {
    if (REGENERATED_CSV_NAMES.has(name)) {
      let content: string
      if (name === 'Analytics.csv') content = generateAnalyticsCsv(store, from, to)
      else if (name === 'Adhese f1.csv') content = generateAdheseCsv(store, 'f1maximaal', from, to)
      else if (name === 'Adhese tg.csv') content = generateAdheseCsv(store, 'topgear', from, to)
      else content = generateAdheseCsv(store, 'festileaks', from, to)
      archive.append(content, { name })
      continue
    }

    const { data, error } = await supabase.storage.from(BUCKET).download(name)
    if (error || !data) continue
    const buf = Buffer.from(await data.arrayBuffer())

    if (oguryOldFormat && /^ogury.*\.xlsx$/i.test(name)) {
      const dir = mkdtempSync(join(tmpdir(), 'ogury-zip-'))
      const tmpPath = join(dir, name)
      writeFileSync(tmpPath, buf)
      const converted = await convertOguryToLegacyFormat(tmpPath)
      archive.append(converted ?? buf, { name })
      continue
    }

    archive.append(buf, { name })
  }

  await archive.finalize()
  return done
}
