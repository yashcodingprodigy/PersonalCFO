// Key money facts that move a person's finances — first-party, dated and sourced.
// Facts (a repo rate, an inflation print) are not copyrightable; we cite the official
// source for each. UPDATE THIS FILE when RBI / MoSPI publish a new number (dates below).
// Values are in percent.

export interface MarketFact {
  key: 'repo' | 'cpi' | 'food_cpi' | 'cpi_projection';
  label: string;
  value: number;          // %
  prev: number | null;    // % (previous reading)
  asOf: string;           // ISO date of the reading / decision
  period?: string;        // e.g. "September 2026"
  source: string;         // official publisher
  sourceUrl: string;
  next?: string;          // when the next reading / decision is due (shown to the user)
  nextDue?: string;       // ISO date of the next reading — after it, the card says "new figure due" until updated
  note?: string;
  stale?: boolean;        // set at runtime when nextDue has passed and no newer figure was loaded
}

// Defaults (updated 7 Dec 2026). Newer figures can be loaded without a deploy:
//   POST /v1/cron/market-facts  (x-cron-key)  { key, value, prev, asOf, period?, next?, nextDue?, note? }
export const MARKET_FACTS: MarketFact[] = [
  {
    key: 'repo', label: 'RBI repo rate', value: 6.0, prev: 5.5, asOf: '2026-12-04',
    source: 'Reserve Bank of India — Monetary Policy Statement', sourceUrl: 'https://www.rbi.org.in',
    next: 'Next policy meeting: February 2027', nextDue: '2027-02-10',
    note: 'Raised by 0.5% to 6%; stance stays “calibrated tightening”.',
  },
  {
    key: 'cpi', label: 'Retail inflation (CPI)', value: 6.09, prev: 5.54, asOf: '2026-11-12', period: 'October 2026',
    source: 'MoSPI — Consumer Price Index release (provisional)', sourceUrl: 'https://www.mospi.gov.in',
    next: 'November 2026 figure due 14 December 2026', nextDue: '2026-12-14', note: 'RBI target: 4% (band 2–6%) — now above the band.',
  },
  {
    key: 'food_cpi', label: 'Food inflation', value: 8.94, prev: 7.74, asOf: '2026-11-12', period: 'October 2026',
    source: 'MoSPI — Consumer Food Price Index (provisional)', sourceUrl: 'https://www.mospi.gov.in',
    next: 'November 2026 figure due 14 December 2026', nextDue: '2026-12-14',
  },
  {
    key: 'cpi_projection', label: 'RBI inflation projection FY27', value: 5.3, prev: 5.0, asOf: '2026-12-04',
    source: 'Reserve Bank of India — Monetary Policy Statement', sourceUrl: 'https://www.rbi.org.in',
    nextDue: '2027-02-10',
  },
];

// Live copy = defaults + any newer figures loaded from the database (see services/marketRefresh.ts).
let live: MarketFact[] = MARKET_FACTS;
export function setLiveFacts(f: MarketFact[]) { live = f; }
/** Current facts, each marked stale if its next reading is due and no newer figure was loaded. */
export function currentFacts(now = new Date()): MarketFact[] {
  const today = now.toISOString().slice(0, 10);
  return live.map((f) => ({ ...f, stale: !!f.nextDue && f.nextDue <= today }));
}
export const fact = (k: MarketFact['key']) => currentFacts().find((f) => f.key === k) || null;
