export const SITES = {
  f1maximaal: { name: 'F1Maximaal.nl', adformPrefix: 'F1M_', gamPrefix: 'VM_F1Maximaal', domain: 'f1maximaal.nl', oguryAsset: 'f1maximaal.nl' },
  topgear: { name: 'TopGear.nl', adformPrefix: 'TG_', gamPrefix: 'VDS_Topgear', domain: 'topgear.nl', oguryAsset: 'topgear.nl' },
  horses: { name: 'Horses.nl', adformPrefix: 'OHO_', gamPrefix: 'EHM_Eisma', domain: 'horses.nl', oguryAsset: 'horses.nl' },
  festileaks: { name: 'Festileaks.com', adformPrefix: 'FL_', gamPrefix: 'FL_Festileaks', domain: 'festileaks.com', oguryAsset: 'festileaks' },
} as const

export type SiteId = keyof typeof SITES

export const RENAME_MAP: Record<string, string> = {
  adform: 'Adform',
  gam: 'GAM',
  ogury: 'Ogury',
  seedtag: 'SeedTag',
  showheroes: 'Showheroes',
  teads: 'Teads',
}

export const ADHESE_MARKET: Partial<Record<SiteId, string>> = {
  f1maximaal: 'DALE-igmn',
  topgear: 'DALE-igmn',
  festileaks: 'DALE-igmn',
}

export const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const

// Order matters: 'preferreddeals' must iterate before 'gam_f1m' is even relevant to
// detectFileType's precedence (see lib/reporting/helpers.ts) — gam_f1m filenames also
// contain "f1max", so preferreddeals must be checked first there. Key order here is
// documentation only; detectFileType hardcodes its own check order independent of this.
export const DEFAULT_FILE_PATTERNS: Record<string, string> = {
  teads: 'report_finance',
  ogury: 'ogury, export-ad-units',
  gam: 'copy of general data download',
  seedtag: 'revenue-export',
  adform: 'tg 2, tg_2',
  showheroes: 'topgear-',
  analytics: 'pages_and_screens, content_group',
  adhese: 'adhese',
  outbrain: 'current-view, all publishers',
  preferreddeals: 'preferred deal',
  gam_f1m: 'copy of f1max',
}
