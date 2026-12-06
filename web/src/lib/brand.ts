// Brand in one place (D-78). The product is NeoDreams; its AI and mascot is Neo.
// Web address: www.neodreams.in (Dec 2026). neodreams.in, neodream.in (+www) and the old paywatch.in redirect here
// (set in Vercel → Domains). API: api.neodreams.in (api.paywatch.in kept as an alias for old clients).
export const BRAND = {
  name: 'NeoDreams',
  assistant: 'Neo',
  tagline: 'Every dream, a plan',
  taglineHi: 'हर सपना, एक प्लान',
  domain: 'neodreams.in',
  site: 'https://www.neodreams.in',
  supportEmail: 'support@neodreams.in',
  grievanceEmail: 'grievance@neodreams.in',
} as const;

// One-time move of anything saved on this device under the pre-rebrand key names
// (paywatch_*) to the new names (neodreams_*), so nobody is logged out or loses their
// language, chat or tour state. Old Hindi translation caches are dropped (their text
// carries the old name). Safe to run many times; runs on import in the browser.
const OLD = 'paywatch_';
const NEW = 'neodreams_';
export function migrateLegacyStorage() {
  if (typeof window === 'undefined') return;
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      const keys: string[] = [];
      for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && k.startsWith(OLD)) keys.push(k); }
      for (const k of keys) {
        const rest = k.slice(OLD.length);
        if (!rest.startsWith('tr_hi')) {
          const v = store.getItem(k);
          if (v !== null && store.getItem(NEW + rest) === null) store.setItem(NEW + rest, v);
        }
        store.removeItem(k);
      }
    } catch { /* storage blocked (private mode) — nothing to move */ }
  }
}
migrateLegacyStorage();
