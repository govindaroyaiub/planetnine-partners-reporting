import * as XLSX from 'xlsx'
import { readFileSync } from 'node:fs'

export type SheetSelector = number | string | { contains: string; fallbackIndex?: number }

function resolveSheetName(wb: XLSX.WorkBook, sheet: SheetSelector): string | null {
  if (typeof sheet === 'number') return wb.SheetNames[sheet] ?? null
  if (typeof sheet === 'string') return wb.SheetNames.includes(sheet) ? sheet : null
  const needle = sheet.contains.toLowerCase()
  const found = wb.SheetNames.find((n) => n.toLowerCase().includes(needle))
  if (found) return found
  return wb.SheetNames[sheet.fallbackIndex ?? 0] ?? null
}

function isBlankRow(r: unknown[] | undefined): boolean {
  return !r || r.every((c) => c === null || c === undefined || c === '')
}

// Drops fully-empty leading COLUMNS only (mirroring the PHP port's
// SpreadsheetReader::matrix(), which realigns column indices for sheets whose
// stored range starts below column A but leaves row indices untouched).
// Leading blank ROWS must NOT be stripped here: header-positional parsers like
// extractAdform hardcode absolute row indices (header at row 2) that assume
// matrix() preserves the sheet's original row numbering. Row-skipping for
// header detection is handled separately, per-caller, by `rows()` below.
function trimEmptyEdges(rowsIn: unknown[][]): unknown[][] {
  const maxCols = rowsIn.reduce((m, r) => Math.max(m, r?.length ?? 0), 0)
  let colStart = 0
  outer: while (colStart < maxCols) {
    for (const r of rowsIn) {
      const v = r?.[colStart]
      if (v !== null && v !== undefined && v !== '') break outer
    }
    colStart++
  }
  if (colStart === 0) return rowsIn
  return rowsIn.map((r) => r.slice(colStart))
}

export function sheetNames(path: string): string[] {
  const wb = XLSX.readFile(path)
  return wb.SheetNames
}

export function matrix(path: string, sheet: SheetSelector = 0): unknown[][] {
  const wb = XLSX.readFile(path, { raw: true })
  const name = resolveSheetName(wb, sheet)
  if (!name) return []
  const ws = wb.Sheets[name]
  const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null })
  return trimEmptyEdges(raw)
}

export function rows(path: string, sheet: SheetSelector = 0): Record<string, unknown>[] {
  const m = matrix(path, sheet)
  if (m.length === 0) return []
  let headerIdx = 0
  while (headerIdx < m.length && isBlankRow(m[headerIdx])) headerIdx++
  const headerRow = m[headerIdx] ?? []
  const headers = headerRow.map((h) => (h === null || h === undefined ? '' : String(h).trim()))

  const out: Record<string, unknown>[] = []
  for (let i = headerIdx + 1; i < m.length; i++) {
    const r = m[i]
    if (isBlankRow(r)) continue
    const obj: Record<string, unknown> = {}
    headers.forEach((h, idx) => {
      if (h === '') return
      obj[h] = r[idx] ?? null
    })
    out.push(obj)
  }
  return out
}

export function csvRows(contents: string): Record<string, unknown>[] {
  const lines = contents.split(/\r\n|\n/)
  let i = 0
  while (i < lines.length && (lines[i].trim() === '' || lines[i].trim().startsWith('#'))) i++
  if (i >= lines.length) return []

  const parseLine = (line: string): string[] =>
    line.split(',').map((v) => v.trim().replace(/^"(.*)"$/, '$1'))

  const headers = parseLine(lines[i])
  const out: Record<string, unknown>[] = []
  for (let j = i + 1; j < lines.length; j++) {
    if (lines[j].trim() === '') continue
    const values = parseLine(lines[j])
    const obj: Record<string, unknown> = {}
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? null
    })
    out.push(obj)
  }
  return out
}

export function readTextFile(path: string): string {
  return readFileSync(path, 'utf-8')
}
