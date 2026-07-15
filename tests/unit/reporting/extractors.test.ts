import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  extractSeedtag,
  extractTeads,
  extractShowheroes,
  extractGam,
  extractAdform,
  extractOgury,
  extractAdhese,
  extractGamF1m,
  extractOutbrain,
  extractPreferredDeals,
  extractImpressionsF1,
  extractAnalytics,
} from '@/lib/reporting/extractors'

function writeWorkbook(sheetData: unknown[][], sheetName: string = 'Sheet1'): string {
  const dir = mkdtempSync(join(tmpdir(), 'extractor-test-'))
  const path = join(dir, 'test.xlsx')
  const ws = XLSX.utils.aoa_to_sheet(sheetData)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, path)
  return path
}

describe('extractSeedtag', () => {
  it('filters by domain and aggregates impressions/revenue by day', () => {
    const path = writeWorkbook([
      ['Publisher', 'Date', 'Impressions', 'Revenue'],
      ['topgear.nl', '2026-06-01', 100, 10],
      ['topgear.nl', '2026-06-01', 50, 5],
      ['other-site.nl', '2026-06-01', 999, 999],
    ])
    const result = extractSeedtag(path, 'topgear')
    expect(result).toEqual([{ date: '2026-06-01', impressions: 150, revenue: 15 }])
  })
})

describe('extractTeads', () => {
  it('filters by "Websites & Apps" domain, sums Sold Impressions and Estimated Earnings', () => {
    const path = writeWorkbook([
      ['Websites & Apps', 'Day', 'Sold Impressions', 'Estimated Earnings in EUR'],
      ['topgear.nl', '2026-06-01', 200, 20],
      ['not-topgear.nl', '2026-06-01', 999, 999],
    ])
    const result = extractTeads(path, 'topgear')
    expect(result).toEqual([{ date: '2026-06-01', impressions: 200, revenue: 20 }])
  })
})

describe('extractShowheroes', () => {
  it('filters by Site domain, skips blank/"totals" rows, sums Ad Impressions and Premium Revenue', () => {
    const path = writeWorkbook([
      ['Site', 'Date and Time', 'Ad Impressions', 'Premium Revenue'],
      ['topgear.nl', '2026-06-01', 300, 30],
      ['topgear.nl', '', 999, 999],
      ['topgear.nl', 'totals', 999, 999],
    ])
    const result = extractShowheroes(path, 'topgear')
    expect(result).toEqual([{ date: '2026-06-01', impressions: 300, revenue: 30 }])
  })
})

describe('extractGam', () => {
  it('filters by Ad unit prefix and sums AdSense + Ad Exchange revenue, no impressions field', () => {
    const path = writeWorkbook([
      ['Ad unit (all levels)', 'Date', 'AdSense revenue', 'Ad Exchange revenue'],
      ['VDS_Topgear/home', '2026-06-01', 5, 10],
      ['VDS_Topgear/article', '2026-06-01', 3, 2],
      ['VM_F1Maximaal/home', '2026-06-01', 999, 999],
    ])
    const result = extractGam(path, 'topgear')
    expect(result).toEqual([{ date: '2026-06-01', revenue: 20 }])
  })
})

describe('extractAdform', () => {
  it('reads the "Sheet" tab, header at row index 2, filters Placement by prefix', () => {
    const path = writeWorkbook(
      [
        ['metadata row 0'],
        ['metadata row 1'],
        ['Date', 'Placement', 'Impressions', 'Revenue (excl. commission)'],
        ['2026-06-01', 'TG_Homepage', 1000, 50],
        ['2026-06-01', 'TG_Article', 500, 25],
        ['2026-06-01', 'OTHER_Homepage', 999, 999],
      ],
      'Sheet'
    )
    const result = extractAdform(path, 'topgear')
    expect(result).toEqual([{ date: '2026-06-01', impressions: 1500, revenue: 75 }])
  })

  it('returns empty when there is no sheet literally named "Sheet"', () => {
    const dir = require('node:fs').mkdtempSync(
      require('node:path').join(require('node:os').tmpdir(), 'adform-test-')
    )
    const path = require('node:path').join(dir, 'test.xlsx')
    const XLSX = require('xlsx')
    const ws = XLSX.utils.aoa_to_sheet([['a']])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'NotSheet')
    XLSX.writeFile(wb, path)
    expect(extractAdform(path, 'topgear')).toEqual([])
  })
})

describe('extractOgury', () => {
  it('prefers a sheet whose name contains "statistics", filters by oguryAsset, applies the rate multiplier', () => {
    const dir = require('node:fs').mkdtempSync(
      require('node:path').join(require('node:os').tmpdir(), 'ogury-test-')
    )
    const path = require('node:path').join(dir, 'test.xlsx')
    const XLSX = require('xlsx')
    const wb = XLSX.utils.book_new()
    const metaSheet = XLSX.utils.aoa_to_sheet([['irrelevant metadata']])
    XLSX.utils.book_append_sheet(wb, metaSheet, 'Report')
    const dataSheet = XLSX.utils.aoa_to_sheet([
      ['App bundle', 'UTC Date', 'Impressions', 'Revenues'],
      ['topgear.nl', '2026-06-01', 1000, 10],
      ['other.nl', '2026-06-01', 999, 999],
    ])
    XLSX.utils.book_append_sheet(wb, dataSheet, 'Statistics 1')
    XLSX.writeFile(wb, path)

    const result = extractOgury(path, 'topgear', 0.85)
    expect(result).toEqual([{ date: '2026-06-01', impressions: 1000, revenue: 8.5 }])
  })

  it('defaults rate to 0.85 when not provided', () => {
    const path = writeWorkbook([
      ['App bundle', 'UTC Date', 'Impressions', 'Revenues'],
      ['topgear.nl', '2026-06-01', 100, 10],
    ], 'Statistics')
    const result = extractOgury(path, 'topgear')
    expect(result[0].revenue).toBeCloseTo(8.5)
  })
})

describe('extractAdhese', () => {
  it('reads a site column when present', () => {
    const path = writeWorkbook([
      ['date', 'site', 'Paid Revenue'],
      ['2026-06-01', 'topgear.nl', 42],
    ])
    const result = extractAdhese(path, 'Adhese tg.xlsx')
    expect(result).toEqual([{ date: '2026-06-01', site: 'topgear.nl', revenue: 42 }])
  })

  it('falls back to filename-derived site when the site column is blank', () => {
    const path = writeWorkbook([
      ['date', 'site', 'Paid Revenue'],
      ['2026-06-01', '', 42],
    ])
    expect(extractAdhese(path, 'Adhese tg.xlsx')[0].site).toBe('topgear.nl')
    expect(extractAdhese(path, 'Adhese fl.xlsx')[0].site).toBe('festileaks.com')
    expect(extractAdhese(path, 'Adhese f1.xlsx')[0].site).toBe('f1maximaal.nl')
  })
})

describe('extractGamF1m', () => {
  it('keys by date, last row wins (not summed)', () => {
    const path = writeWorkbook([
      ['Date', 'Total ad requests', 'Ad Exchange impressions', 'AdSense impressions'],
      ['2026-06-01', 1000, 500, 200],
      ['2026-06-01', 2000, 600, 300],
    ])
    const result = extractGamF1m(path)
    expect(result['2026-06-01']).toEqual({ totalAdRequests: 2000, gamImpressions: 900 })
  })
})

describe('extractOutbrain', () => {
  it('filters Publisher containing f1maximaal (case-insensitive), keys by date (overwrite)', () => {
    const csv = 'Publisher,Day,Paid Pageviews,Revenue\nF1Maximaal.nl,2026-06-01,100,10\nOther,2026-06-01,999,999\n'
    expect(extractOutbrain(csv)).toEqual({ '2026-06-01': { impressions: 100, revenue: 10 } })
  })

  it('does not skip rows with a blank Publisher', () => {
    const csv = 'Publisher,Day,Paid Pageviews,Revenue\n,2026-06-01,50,5\n'
    expect(extractOutbrain(csv)).toEqual({ '2026-06-01': { impressions: 50, revenue: 5 } })
  })
})

describe('extractPreferredDeals', () => {
  it('aggregates Ad server impressions/revenue by day', () => {
    const path = writeWorkbook([
      ['Date', 'Ad server impressions', 'Ad server CPM and CPC revenue'],
      ['2026-06-01', 100, 10],
      ['2026-06-01', 50, 5],
    ])
    expect(extractPreferredDeals(path)).toEqual([{ date: '2026-06-01', impressions: 150, revenue: 15 }])
  })
})

describe('extractImpressionsF1', () => {
  it('keys Adhese impressions by date (overwrite, last row wins)', () => {
    const path = writeWorkbook([
      ['Date', 'Adhese'],
      ['2026-06-01', 1000],
      ['2026-06-01', 2000],
    ])
    expect(extractImpressionsF1(path)).toEqual({ '2026-06-01': { adhese: 2000 } })
  })
})

describe('extractAnalytics', () => {
  it('parses GA4 field names from a comment-prefixed CSV', () => {
    const csv =
      '# comment\nDate,Views,Active users,Views per active user,Average engagement time per active user,Event count,Key events,Total revenue\n' +
      '2026-06-01,100,50,2,30,10,5,€12.50\n'
    expect(extractAnalytics(csv)).toEqual([
      {
        date: '2026-06-01',
        views: 100,
        activeUsers: 50,
        viewsPerUser: 2,
        avgEngagement: 30,
        eventCount: 10,
        keyEvents: 5,
        totalRevenue: 12.5,
      },
    ])
  })
})
