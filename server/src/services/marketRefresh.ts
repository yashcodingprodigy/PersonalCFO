// Markets daily refresh (D-86). Every morning (after 6:00 IST) the server pulls the latest headlines from every
// licensed source, stores them (deduped by link, kept 21 days) and loads any newer official figures. The Markets page
// then reads from the store: fast, still works if a source is down, and can mark what arrived today ("New").
// Runs in-process (checks every 30 min) and also from the daily cron (POST /v1/cron/run or /v1/cron/market).
import { one, query } from '../db';
import { fetchNews, RawNews } from '../adapters/news';
import { MARKET_FACTS, MarketFact, setLiveFacts } from './marketFacts';

const IST_OFFSET_MIN = 330;
const REFRESH_HOUR_IST = 6;
const KEEP_DAYS = 21;

/** Start of today's refresh window (06:00 IST) as a UTC Date. Pure (tested). */
export function todaysRefreshPoint(now = new Date()): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60e3);
  const point = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), REFRESH_HOUR_IST, 0, 0) - IST_OFFSET_MIN * 60e3;
  // Before 6 am IST → the last refresh point was yesterday's.
  return new Date(now.getTime() >= point ? point : point - 24 * 3600e3);
}
/** Is a refresh due? Pure (tested). */
export function refreshDue(last: Date | null, now = new Date()): boolean {
  if (!last) return true;
  return last.getTime() < todaysRefreshPoint(now).getTime();
}
/** Next 06:00 IST after `now`. Pure (tested). */
export function nextRefreshAt(now = new Date()): Date {
  return new Date(todaysRefreshPoint(now).getTime() + 24 * 3600e3);
}

/** Merge newer figures from the database over the defaults in code. Pure (tested). */
export function mergeFacts(defaults: MarketFact[], rows: { key: string; data: any }[]): MarketFact[] {
  const byKey = new Map(rows.map((r) => [r.key, r.data]));
  return defaults.map((f) => {
    const o = byKey.get(f.key);
    if (!o || typeof o.value !== 'number') return f;
    // Only take the stored figure if it is at least as recent as the one in code.
    if (o.asOf && f.asOf && String(o.asOf) < f.asOf) return f;
    return { ...f, ...o, key: f.key };
  });
}

export async function loadFacts(): Promise<MarketFact[]> {
  const rows = await query<{ key: string; data: any }>(`SELECT key, data FROM market_facts`).catch(() => []);
  const merged = mergeFacts(MARKET_FACTS, rows);
  setLiveFacts(merged);
  return merged;
}

let running: Promise<{ added: number; failed: string[] }> | null = null;
let lastAttempt = 0;   // if every source failed, wait 15 min before trying again (so page views never pile up retries)

/** Pull every source now, store new headlines, prune old ones, reload facts. */
export function refreshMarket(): Promise<{ added: number; failed: string[] }> {
  if (running) return running;
  lastAttempt = Date.now();
  running = (async () => {
    const [en, hi] = await Promise.all([fetchNews('en', { force: true }), fetchNews('hi', { force: true })]);
    const items: RawNews[] = [...en.items, ...hi.items];
    let added = 0;
    for (const n of items) {
      const pub = n.published && !Number.isNaN(Date.parse(n.published)) ? new Date(n.published) : null;
      const r = await one(
        `INSERT INTO market_news (link, title, source, provider, lang, published) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (link) DO NOTHING RETURNING id`, [n.link, n.title.slice(0, 500), n.source.slice(0, 120), n.provider, n.lang, pub]).catch(() => null);
      if (r) added++;
    }
    await query(`DELETE FROM market_news WHERE first_seen < now() - make_interval(days => $1::int)`, [KEEP_DAYS]).catch(() => {});
    const failed = [...new Set([...en.failed, ...hi.failed])];
    // Only mark the day as refreshed if at least one source answered — otherwise try again on the next check.
    if (items.length > 0 || failed.length === 0) {
      await query(
        `INSERT INTO market_refresh (id, refreshed_at, added, failed) VALUES (1, now(), $1, $2::jsonb)
         ON CONFLICT (id) DO UPDATE SET refreshed_at = now(), added = $1, failed = $2::jsonb`, [added, JSON.stringify(failed)]).catch(() => {});
    }
    await loadFacts();
    console.log(`[markets] refreshed: ${items.length} headlines fetched, ${added} new, failed: ${failed.join(',') || 'none'}`);
    return { added, failed };
  })().finally(() => { running = null; });
  return running;
}

export async function lastRefresh(): Promise<Date | null> {
  const r = await one<{ refreshed_at: Date | null }>(`SELECT refreshed_at FROM market_refresh WHERE id = 1`).catch(() => null);
  return r?.refreshed_at ? new Date(r.refreshed_at) : null;
}

/** Refresh if today's 6 am IST refresh hasn't happened yet. Returns when done (or immediately if fresh). */
export async function ensureFresh(): Promise<Date | null> {
  const last = await lastRefresh();
  if (refreshDue(last) && (running || Date.now() - lastAttempt > 15 * 60e3)) { await refreshMarket().catch(() => null); return lastRefresh(); }
  return last;
}

export interface StoredNews extends RawNews { firstSeen: string }
export async function storedNews(lang: 'en' | 'hi'): Promise<StoredNews[]> {
  const rows = await query<any>(
    `SELECT link, title, source, provider, lang, published, first_seen FROM market_news
      WHERE lang = $1 AND first_seen > now() - interval '14 days'
      ORDER BY COALESCE(published, first_seen) DESC LIMIT 80`, [lang]).catch(() => []);
  return rows.map((r) => ({
    link: r.link, title: r.title, source: r.source, provider: r.provider, lang: r.lang,
    published: r.published ? new Date(r.published).toISOString() : null, firstSeen: new Date(r.first_seen).toISOString(),
  }));
}

/** In-process scheduler: check every 30 minutes; refresh once a day after 6 am IST. */
export function startMarketScheduler() {
  if (process.env.MARKET_REFRESH === 'off') return;
  const tick = () => ensureFresh().catch((e) => console.warn('[markets] refresh failed', e?.message));
  setTimeout(tick, 20_000).unref?.();
  setInterval(tick, 30 * 60e3).unref?.();
  loadFacts().catch(() => {});
}
