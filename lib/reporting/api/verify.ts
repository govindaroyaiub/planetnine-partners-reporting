import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { verifyMonthly, verifyWeekly } from '@/lib/reporting/verifier'
import { loadStore } from '@/lib/reporting/reportStore'
import { SITES, type SiteId } from '@/lib/reporting/constants'

function bufferToTempPath(buffer: Buffer): string {
  const dir = mkdtempSync(join(tmpdir(), 'verify-upload-'))
  const path = join(dir, 'upload.xlsx')
  writeFileSync(path, buffer)
  return path
}

export async function handleVerify(
  fileBuffer: Buffer
): Promise<{ rows: ReturnType<typeof verifyMonthly>; site: 'f1maximaal'; siteName: string } | { error: string }> {
  try {
    const store = await loadStore()
    const path = bufferToTempPath(fileBuffer)
    const rows = verifyMonthly(store, path)
    return { rows, site: 'f1maximaal', siteName: SITES.f1maximaal.name }
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Verification failed' }
  }
}

export async function handleVerifyWeekly(
  fileBuffer: Buffer,
  siteId: string
): Promise<{ site: string; siteName: string; rows: ReturnType<typeof verifyWeekly>['rows'] } | { error: string }> {
  try {
    const store = await loadStore()
    const path = bufferToTempPath(fileBuffer)
    const result = verifyWeekly(store, path, siteId as SiteId)
    return { site: siteId, siteName: result.siteName, rows: result.rows }
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Verification failed' }
  }
}
