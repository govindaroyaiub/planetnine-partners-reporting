import { MONTHS, DEFAULT_FILE_PATTERNS } from './constants'

function monthIdx(tok: string): number {
  const t = tok.slice(0, 3).toLowerCase()
  return MONTHS.findIndex((m) => m.toLowerCase() === t)
}

function make(y: number, mZero: number, d: number): Date | null {
  if (mZero < 0 || mZero > 11) return null
  return new Date(Date.UTC(y, mZero, d))
}

function excelSerialToDate(serial: number): Date | null {
  if (!Number.isFinite(serial)) return null
  const utcDays = Math.floor(serial - 25569) // days between 1899-12-30 and 1970-01-01
  const d = new Date(utcDays * 86400 * 1000)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

export function parseDate(val: unknown): Date | null {
  if (val === null || val === undefined || val === '') return null
  const s = String(val).trim()
  if (s === '') return null

  let m: RegExpMatchArray | null

  if ((m = s.match(/^([A-Za-z]+)\s+(\d+),?\s+(\d{4})$/))) {
    return make(Number(m[3]), monthIdx(m[1]), Number(m[2]))
  }
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/))) {
    return make(Number(m[3]), monthIdx(m[2]), Number(m[1]))
  }
  if ((m = s.match(/^(\d+)-([A-Za-z]+)-(\d{2,4})$/))) {
    const yr = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    return make(yr, monthIdx(m[2]), Number(m[1]))
  }
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) {
    return make(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  }
  if ((m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/))) {
    return make(Number(m[3]), Number(m[1]) - 1, Number(m[2]))
  }
  if ((m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/))) {
    return make(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
  }
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) {
    return make(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  }
  if (/^\d+(\.\d+)?$/.test(s)) {
    return excelSerialToDate(Number(s))
  }
  return null
}

export function dateKey(d: Date): string {
  const y = d.getUTCFullYear()
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0')
  const da = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${mo}-${da}`
}

export function fmtAdheseDate(d: Date): string {
  const day = d.getUTCDate()
  const month = MONTHS[d.getUTCMonth()]
  const year = String(d.getUTCFullYear()).slice(2)
  return `${day}-${month}-${year}`
}

export function monthKey(key: string): string {
  return key.slice(0, 7)
}

export function stripNum(s: unknown): number {
  if (s === null || s === undefined || s === '') return 0
  const cleaned = String(s).replace(/[€$£,\s%]/gu, '')
  if (cleaned === '' || Number.isNaN(Number(cleaned))) return 0
  return Number(cleaned)
}

export function pick(row: Record<string, unknown>, ...candidates: string[]): unknown {
  const norm = (k: string) =>
    k.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase().replace(/\s+/g, ' ').trim()
  const want = candidates.map(norm)
  for (const key of Object.keys(row)) {
    if (want.includes(norm(key))) return row[key]
  }
  return null
}

export function detectFileType(
  filename: string,
  patterns: Record<string, string | null | undefined> = {}
): string {
  const name = filename.toLowerCase()
  const merged: Record<string, string> = { ...DEFAULT_FILE_PATTERNS }
  for (const [k, v] of Object.entries(patterns)) {
    if (typeof v === 'string' && v.trim() !== '') merged[k] = v
  }
  const matches = (type: string): boolean => {
    const needles = (merged[type] ?? '').split(',')
    for (let needle of needles) {
      needle = needle.trim().toLowerCase()
      if (needle !== '' && name.includes(needle)) return true
    }
    return false
  }

  if (matches('adhese')) return 'adhese'
  if (matches('analytics')) return 'analytics'
  if (matches('adform')) return 'adform'
  if (matches('gam')) return 'gam'
  if (matches('ogury')) return 'ogury'
  if (matches('seedtag')) return 'seedtag'
  if (matches('showheroes')) return 'showheroes'
  if (matches('teads')) return 'teads'
  if (matches('outbrain')) return 'outbrain'
  if (name.startsWith('impressions') && name.includes('f1')) return 'impressions_f1'
  if (matches('preferreddeals')) return 'preferreddeals'
  if (matches('gam_f1m')) return 'gam_f1m'
  if (name.startsWith('planetnine-report-')) return 'planetnine'
  if (name.startsWith('tg-revenue-report-')) return 'report_topgear'
  if (name.startsWith('horses-revenue-report-')) return 'report_horses'
  if (name.startsWith('festileaks-revenue-report-')) return 'report_festileaks'
  return 'unknown'
}
