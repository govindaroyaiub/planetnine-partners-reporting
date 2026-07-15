import { describe, it, expect } from 'vitest'
import { parseDate, dateKey, fmtAdheseDate, monthKey, stripNum, pick, detectFileType } from '@/lib/reporting/helpers'

describe('parseDate', () => {
  it('parses "Month D, YYYY"', () => {
    expect(dateKey(parseDate('June 1, 2026')!)).toBe('2026-06-01')
  })
  it('parses "D Month YYYY"', () => {
    expect(dateKey(parseDate('1 June 2026')!)).toBe('2026-06-01')
  })
  it('parses "D-Mon-YY"', () => {
    expect(dateKey(parseDate('1-Jun-26')!)).toBe('2026-06-01')
  })
  it('parses ISO "YYYY-MM-DD"', () => {
    expect(dateKey(parseDate('2026-06-01')!)).toBe('2026-06-01')
  })
  it('parses "MM/DD/YYYY"', () => {
    expect(dateKey(parseDate('06/01/2026')!)).toBe('2026-06-01')
  })
  it('parses "DD-MM-YYYY"', () => {
    expect(dateKey(parseDate('01-06-2026')!)).toBe('2026-06-01')
  })
  it('parses "YYYYMMDD"', () => {
    expect(dateKey(parseDate('20260601')!)).toBe('2026-06-01')
  })
  it('parses a bare Excel serial number', () => {
    // Excel serial 46174 = 2026-06-01
    expect(dateKey(parseDate('46174')!)).toBe('2026-06-01')
  })
  it('returns null for garbage input', () => {
    expect(parseDate('not a date')).toBeNull()
    expect(parseDate('')).toBeNull()
    expect(parseDate(null)).toBeNull()
  })
})

describe('fmtAdheseDate', () => {
  it('formats as D-Mon-YY', () => {
    expect(fmtAdheseDate(parseDate('2026-06-01')!)).toBe('1-Jun-26')
  })
})

describe('monthKey', () => {
  it('takes the first 7 chars', () => {
    expect(monthKey('2026-06-01')).toBe('2026-06')
  })
})

describe('stripNum', () => {
  it('strips currency symbols, commas, percent, whitespace', () => {
    expect(stripNum('€1,234.56')).toBeCloseTo(1234.56)
    expect(stripNum('$100')).toBe(100)
    expect(stripNum('50%')).toBe(50)
    expect(stripNum('')).toBe(0)
    expect(stripNum(null)).toBe(0)
    expect(stripNum('abc')).toBe(0)
  })
})

describe('pick', () => {
  it('is case/whitespace/qualifier-insensitive', () => {
    const row = { 'Premium Revenue (EUR)': 42 }
    expect(pick(row, 'Premium Revenue')).toBe(42)
  })
  it('returns null when nothing matches', () => {
    expect(pick({ a: 1 }, 'b', 'c')).toBeNull()
  })
})

describe('detectFileType', () => {
  it('detects adhese first even if other needles would also match', () => {
    expect(detectFileType('Adhese f1.xlsx')).toBe('adhese')
  })
  it('checks preferreddeals before gam_f1m (both can match "f1max"-like names)', () => {
    expect(detectFileType('preferred deal report.xlsx')).toBe('preferreddeals')
    expect(detectFileType('Copy of F1Max general.xlsx')).toBe('gam_f1m')
  })
  it('matches the compound impressions_f1 rule', () => {
    expect(detectFileType('impressions-master-f1.xlsx')).toBe('impressions_f1')
  })
  it('applies user-overridden patterns over defaults', () => {
    expect(detectFileType('custom-teads-name.csv', { teads: 'custom-teads-name' })).toBe('teads')
  })
  it('falls back to unknown', () => {
    expect(detectFileType('random-file.xlsx')).toBe('unknown')
  })
})
