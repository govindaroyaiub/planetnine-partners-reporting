import { describe, it, expect } from 'vitest'
import { SITES, RENAME_MAP, ADHESE_MARKET, MONTHS, DEFAULT_FILE_PATTERNS } from '@/lib/reporting/constants'

describe('reporting constants', () => {
  it('has exactly 4 sites in source order', () => {
    expect(Object.keys(SITES)).toEqual(['f1maximaal', 'topgear', 'horses', 'festileaks'])
  })

  it('matches f1maximaal field values exactly', () => {
    expect(SITES.f1maximaal).toEqual({
      name: 'F1Maximaal.nl',
      adformPrefix: 'F1M_',
      gamPrefix: 'VM_F1Maximaal',
      domain: 'f1maximaal.nl',
      oguryAsset: 'f1maximaal.nl',
    })
  })

  it('has no ADHESE_MARKET entry for horses', () => {
    expect(ADHESE_MARKET.horses).toBeUndefined()
  })

  it('has 12 months abbreviations', () => {
    expect(MONTHS).toHaveLength(12)
    expect(MONTHS[0]).toBe('Jan')
  })

  it('orders preferreddeals before gam_f1m in DEFAULT_FILE_PATTERNS iteration (documents the detectFileType precedence dependency)', () => {
    const keys = Object.keys(DEFAULT_FILE_PATTERNS)
    expect(keys.indexOf('preferreddeals')).toBeLessThan(keys.indexOf('gam_f1m'))
  })

  it('has the RENAME_MAP canonical names', () => {
    expect(RENAME_MAP).toEqual({
      adform: 'Adform', gam: 'GAM', ogury: 'Ogury',
      seedtag: 'SeedTag', showheroes: 'Showheroes', teads: 'Teads',
    })
  })
})
