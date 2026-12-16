'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Wordmark } from '@/components/Logo';
import { get, post, swr, clearTokens, getTokens, del } from '@/lib/api';
import { isNative, initNative, unlock, registerPush } from '@/lib/native';
import { Walkthrough } from '@/components/Walkthrough';
import { ProNudge } from '@/components/ProNudge';
import { CaNudgePopup } from '@/components/CaNudgePopup';
import { Toaster } from '@/components/Toaster';
import { WelcomeSplash } from '@/components/WelcomeSplash';
import { NavTransition } from '@/components/NavTransition';
import { AssistantProvider, useAssistant } from '@/components/assistant/Assistant';
import { useLang, useSyncLangFromUser, LanguageChooser, AutoTranslate, TKey } from '@/lib/i18n';
import { Glyph, type GlyphName } from '@/components/Glyph';

const ASK_ICON = 'M4 4h16v12H7l-3 3V4Zm4 5h8v2H8V9Z';

const NAV = [
  { href: '/dashboard', label: 'Overview', icon: 'M3 13h7V3H3v10Zm0 8h7v-6H3v6Zm11 0h7V11h-7v10Zm0-18v6h7V3h-7Z' },
  { href: '/ask', label: 'Ask Neo', icon: ASK_ICON, accent: true },
  { href: '/alerts', label: 'Alerts', icon: 'M12 2a6 6 0 0 0-6 6v3.6L4 14v2h16v-2l-2-2.4V8a6 6 0 0 0-6-6Zm0 20a3 3 0 0 0 3-3H9a3 3 0 0 0 3 3Z' },
  { href: '/actions', label: 'Actions', icon: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z' },
  { href: '/rewards', label: 'Rewards', icon: 'M20 6h-2.2A3 3 0 0 0 12 3.8 3 3 0 0 0 6.2 6H4v5h1v10h14V11h1V6Zm-6-1a1 1 0 1 1 1 1h-1V5ZM9 4a1 1 0 0 1 1 1v1H9a1 1 0 0 1 0-2Zm-3 4h5v2H6V8Zm1 4h4v7H7v-7Zm6 7v-7h4v7h-4Zm5-9h-5V8h5v2Z' },
  { href: '/goals', label: 'Dreams', icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 16a6 6 0 1 1 0-12 6 6 0 0 1 0 12Zm0-9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z' },
  { href: '/networth', label: 'Net worth', icon: 'M4 19h16v2H4v-2Zm2-4 4-6 4 3 5-7 1.5 1.2L15 14l-4-3-3.5 5H6Z' },
  { href: '/invest', label: 'Invest', icon: 'M3 13h2v7H3v-7Zm4-4h2v11H7V9Zm4-5h2v16h-2V4Zm4 8h2v8h-2v-8Z' },
  { href: '/markets', label: 'Markets & news', icon: 'M3 3v18h18v-2H5V3H3Zm4 11 3-3 3 3 5-5-1.4-1.4L15 11l-3-3-4 4 1 1Z' },
  { href: '/tax', label: 'Tax', icon: 'M12 2 4 6v6c0 5 3.4 9.4 8 10 4.6-.6 8-5 8-10V6l-8-4Zm-1 14-4-4 1.4-1.4L11 13.2l5.6-5.6L18 9l-7 7Z' },
  { href: '/insurance', label: 'Insurance', icon: 'M12 2 4 6v6c0 5 3.4 9.4 8 10 4.6-.6 8-5 8-10V6l-8-4Z' },
  { href: '/advisor', label: 'Your CA', icon: 'M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm0 2c-2.7 0-8 1.3-8 4v3h9v-3c0-1 .4-1.9 1-2.6A12 12 0 0 0 8 13Zm8 0c-.3 0-.7 0-1.1.1A5 5 0 0 1 18 17v3h6v-3c0-2.7-5.3-4-8-4Z' },
  { href: '/records', label: 'Monthly records', icon: 'M7 2h2v2h6V2h2v2h3v18H4V4h3V2Zm13 6H4v12h16V8ZM7 11h4v4H7v-4Z' },
  { href: '/statement', label: 'Statement scan', icon: 'M6 2h9l5 5v15H6V2Zm8 1.5V8h4.5L14 3.5ZM8 11h8v2H8v-2Zm0 4h8v2H8v-2Z' },
  { href: '/vault', label: 'Document vault', icon: 'M3 5h6l2 2h10v12H3V5Zm2 2v10h14V9h-8.8l-2-2H5Z' },
  { href: '/reports', label: 'Reports', icon: 'M6 2h9l5 5v15H6V2Zm8 1.5V8h4.5L14 3.5ZM8 12h8v2H8v-2Zm0 4h8v2H8v-2Z' },
  { href: '/settings', label: 'Settings', icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm9 4a7.8 7.8 0 0 0-.1-1.2l2-1.5-2-3.5-2.4 1a8 8 0 0 0-2-1.2L16 3h-4l-.4 2.6a8 8 0 0 0-2 1.2l-2.4-1-2 3.5 2 1.5a8 8 0 0 0 0 2.4l-2 1.5 2 3.5 2.4-1a8 8 0 0 0 2 1.2L8 21h4l.4-2.6a8 8 0 0 0 2-1.2l2.4 1 2-3.5-2-1.5c.1-.4.2-.8.2-1.2Z' },
];

// Mobile bottom bar — Ask Neo sits in the centre as the hero action.
const BOTTOM = ['/dashboard', '/actions', '/ask', '/invest'];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AssistantProvider><Shell>{children}</Shell></AssistantProvider>;
}

function Shell({ children }: { children: React.ReactNode }) {
  const { open: openAssistant } = useAssistant();
  const { t, lang, setLang } = useLang();
  const label = (href: string, fallback: string) => { const k = `nav.${href}` as TKey; const v = t(k); return v === k ? fallback : v; };
  const path = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [unread, setUnread] = useState(0);
  const [locked, setLocked] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!getTokens().access) { router.replace('/login'); return; }
    // Cached + revalidated so the shell doesn't flicker on every navigation.
    swr('/user/me', setUser, 30_000).catch(() => {});
    swr('/alerts/count', (r: any) => setUnread(r.unread || 0), 10_000).catch(() => {});
  }, [router, path]);

  // Keep the unread-alerts badge fresh without a reload (paused when hidden).
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) get('/alerts/count').then((r) => setUnread(r.unread || 0)).catch(() => {}); }, 20000);
    return () => clearInterval(t);
  }, []);

  // Paid from day 1 (D-73): without an active plan, only Plans, Settings and legal pages are reachable.
  useEffect(() => {
    if (!user?.access || user.access.active || !user.access.paywallEnabled) return;
    if (!/^\/(plans|settings)/.test(path || '')) router.replace('/plans?required=1');
  }, [user, path, router]);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => { setMenuOpen(false); }, [path]);
  const isPaid = !!user?.access?.active;
  const planLabel = (k?: string) => (k === 'pro' || k === 'cfo' ? 'Pro' : k === 'student' ? 'Student' : 'Plan');
  const bottomItems = BOTTOM.map((href) => NAV.find((n) => n.href === href)!);
  useSyncLangFromUser(user?.language);

  // Native app: biometric app-lock + push registration (no-ops on web)
  useEffect(() => {
    if (!isNative()) return;
    setLocked(true);
    initNative(() => setLocked(true));
    // Push needs Firebase (google-services.json / APNs) set up first, or it
    // crashes the app. Stays off until NEXT_PUBLIC_PUSH_ENABLED=1 at build time.
    if (process.env.NEXT_PUBLIC_PUSH_ENABLED === '1') {
      registerPush((token, platform) => { post('/user/push-token', { token, platform }).catch(() => {}); });
    }
    unlock().then((ok) => { if (ok) setLocked(false); });
  }, []);

  async function logout() {
    try { await del('/auth/logout'); } catch {}
    clearTokens();
    router.replace('/login');
  }

  return (
    <div className="min-h-screen flex overflow-x-clip">
      {/* Biometric lock screen (native only) */}
      {locked && (
        <div className="fixed inset-0 z-[100] bg-pine-950 text-white flex flex-col items-center justify-center gap-6 px-6">
          <Wordmark dark size="lg" />
          <p className="text-sm text-white/70">{t('shell.locked')}</p>
          <button onClick={() => unlock().then((ok) => ok && setLocked(false))}
            className="rounded-full bg-mint-500 text-pine-950 px-8 py-3 text-sm font-bold hover:bg-mint-400 transition-colors">
            {t('shell.unlock')}
          </button>
        </div>
      )}

      {/* Sidebar — desktop */}
      <aside className="hidden md:flex w-60 flex-col bg-pine-950 text-white fixed inset-y-0 no-print">
        <div className="px-5 py-6"><Link href="/?home=1" aria-label="NeoDreams home" className="inline-flex transition-opacity hover:opacity-80"><Wordmark dark size="sm" plus={!!isPaid} /></Link></div>
        <nav className="flex-1 min-h-0 overflow-y-auto px-3 space-y-0.5 py-1">
          {NAV.map((n) => (n as any).accent ? (
            <button key={n.href} data-tour={`nav-${n.href}`} onClick={() => openAssistant('chooser')}
              className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors bg-mint-500/15 text-mint-300 ring-1 ring-mint-500/40 hover:bg-mint-500/25 text-left">
              <span className="w-[17px] h-[17px] rounded-full pw-orb-mini shrink-0" aria-hidden />
              <span className="flex-1">{label(n.href, n.label)}</span>
              <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">AI</span>
            </button>
          ) : (
            <Link key={n.href} href={n.href} data-tour={`nav-${n.href}`}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors
                ${path?.startsWith(n.href) ? 'bg-white/10 text-white' : 'text-white/60 hover:text-white hover:bg-white/5'}`}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={n.icon} /></svg>
              <span className="flex-1">{label(n.href, n.label)}</span>
              {(n as any).accent && <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">AI</span>}
              {n.href === '/alerts' && unread > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-mint-500 text-pine-950 text-[10px] font-bold">{unread}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="p-4 border-t border-white/10 space-y-3">
          <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} className="w-full rounded-lg bg-white/5 hover:bg-white/10 text-white/80 text-xs font-bold py-2 transition-colors">
            <Glyph name="globe" size={16} tone="dark" /> {t('lang.switch')}
          </button>
          {user && !(user.access?.active && (user.plan === 'pro' || user.access?.reason === 'demo')) && (
            <Link href="/plans" className="block rounded-lg bg-mint-500 text-pine-950 text-center text-xs font-bold py-2 hover:bg-mint-400 transition-colors">
              {t('shell.upgrade')}
            </Link>
          )}
          {user && (
            <div className="flex items-center justify-between">
              <Link href="/plans" className="min-w-0">
                <p className="text-sm font-semibold truncate" data-no-translate>{user.name || user.mobile || user.email}</p>
                <p className="text-[11px] text-mint-300 uppercase tracking-wider font-bold" data-no-translate>{user.access?.reason === 'demo' ? 'Demo · Pro' : user.access?.reason === 'sponsored' ? 'Company · Plan' : `${planLabel(user.plan)}`} ›</p>
              </Link>
              <button onClick={logout} className="text-white/50 hover:text-white text-xs underline">{t('shell.signout')}</button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden fixed top-0 inset-x-0 z-20 bg-pine-950 text-white px-3 py-3 flex items-center justify-between no-print">
        <button onClick={() => setMenuOpen(true)} aria-label="Menu" className="p-1.5 -ml-1">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3 6h18v2H3V6Zm0 5h18v2H3v-2Zm0 5h18v2H3v-2Z" /></svg>
        </button>
        <Link href="/?home=1" aria-label="NeoDreams home" className="inline-flex transition-opacity hover:opacity-80"><Wordmark dark size="sm" plus={!!isPaid} /></Link>
        <Link href="/alerts" aria-label="Alerts" className="relative p-1.5 -mr-1">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a6 6 0 0 0-6 6v3.6L4 14v2h16v-2l-2-2.4V8a6 6 0 0 0-6-6Zm0 20a3 3 0 0 0 3-3H9a3 3 0 0 0 3 3Z" /></svg>
          {unread > 0 && <span className="absolute top-0 right-0 min-w-[16px] h-[16px] px-0.5 rounded-full bg-mint-500 text-pine-950 text-[9px] font-bold flex items-center justify-center">{unread}</span>}
        </Link>
      </header>

      {/* Mobile drawer — every feature */}
      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-40 no-print">
          <div className="absolute inset-0 bg-pine-950/60" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[82%] bg-pine-950 text-white flex flex-col shadow-lift">
            <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
              <Link href="/?home=1" aria-label="NeoDreams home" className="inline-flex transition-opacity hover:opacity-80" onClick={() => setMenuOpen(false)}><Wordmark dark size="sm" plus={!!isPaid} /></Link>
              <button onClick={() => setMenuOpen(false)} aria-label="Close" className="text-white/60 p-1"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3 1.4 1.4Z" /></svg></button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
              {NAV.map((n) => (n as any).accent ? (
                <button key={n.href} onClick={() => { setMenuOpen(false); openAssistant('chooser'); }}
                  className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium bg-mint-500/15 text-mint-300 ring-1 ring-mint-500/40 text-left">
                  <span className="w-[18px] h-[18px] rounded-full pw-orb-mini shrink-0" aria-hidden />
                  <span className="flex-1">{label(n.href, n.label)}</span>
                  <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">AI</span>
                </button>
              ) : (
                <Link key={n.href} href={n.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors
                    ${path?.startsWith(n.href) ? 'bg-white/10 text-white' : 'text-white/70 hover:text-white hover:bg-white/5'}`}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={n.icon} /></svg>
                  <span className="flex-1">{label(n.href, n.label)}</span>
                  {(n as any).accent && <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">AI</span>}
                  {n.href === '/alerts' && unread > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-mint-500 text-pine-950 text-[10px] font-bold">{unread}</span>
                  )}
                </Link>
              ))}
            </nav>
            <div className="p-4 border-t border-white/10 space-y-3">
              <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} className="w-full rounded-lg bg-white/5 text-white/80 text-xs font-bold py-2"><Glyph name="globe" size={16} tone="dark" /> {t('lang.switch')}</button>
              {user && !isPaid && (
                <Link href="/plans" className="block rounded-lg bg-mint-500 text-pine-950 text-center text-xs font-bold py-2">{t('shell.upgrade')}</Link>
              )}
              {user && (
                <div className="flex items-center justify-between">
                  <Link href="/plans" className="min-w-0"><p className="text-sm font-semibold truncate" data-no-translate>{user.name || user.mobile || user.email}</p><p className="text-[11px] text-mint-300 uppercase tracking-wider font-bold" data-no-translate>{user.access?.reason === 'demo' ? 'Demo · Pro' : user.access?.reason === 'sponsored' ? 'Company · Plan' : `${planLabel(user.plan)}`} ›</p></Link>
                  <button onClick={logout} className="text-white/50 text-xs underline">{t('shell.signout')}</button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Mobile bottom nav — Ask Neo is the raised centre action */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-paper-200 grid grid-cols-5 no-print">
        {bottomItems.map((n) =>
          (n as any).accent ? (
            <button key={n.href} onClick={() => openAssistant('chooser')} className="flex flex-col items-center justify-end -mt-4">
              <span className="flex items-center justify-center w-12 h-12 rounded-full shadow-lift border-4 border-white overflow-hidden">
                <span className="w-full h-full rounded-full pw-orb-mini" aria-hidden />
              </span>
              <span className="text-[10px] font-bold mt-0.5 text-pine-700">{t('nav.ask_short')}</span>
            </button>
          ) : (
            <Link key={n.href} href={n.href} data-tour={`nav-${n.href}`}
              className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${path?.startsWith(n.href) ? 'text-pine-800' : 'text-ink-faint'}`}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={n.icon} /></svg>
              {label(n.href, n.label).split(' ')[0]}
            </Link>
          )
        )}
        <button onClick={() => setMenuOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold text-ink-faint">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M4 6h16v2H4V6Zm0 5h16v2H4v-2Zm0 5h16v2H4v-2Z" /></svg>
          {t('nav.more')}
        </button>
      </nav>

      <main className="flex-1 min-w-0 w-full md:ml-60 px-4 sm:px-8 pt-16 md:pt-8 pb-24 md:pb-12 max-w-6xl">{children}</main>

      {/* Floating "Ask Neo" — opens Talk / Type right here, on this page */}
      {!locked && (
        <button onClick={() => openAssistant('chooser')} aria-label={t('nav./ask')} data-tour="nav-/ask"
          className="fixed z-30 right-4 bottom-20 md:right-6 md:bottom-6 no-print flex items-center gap-2.5 rounded-full bg-pine-950 text-white shadow-lift pl-2 pr-4 py-2 text-sm font-bold hover:bg-pine-900 transition-colors pw-fab">
          <span className="w-9 h-9 rounded-full pw-orb-mini" aria-hidden />
          <span className="hidden sm:inline">{t('nav./ask')}</span>
        </button>
      )}

      {/* Global toast notifications (e.g. "Profile updated") */}
      <Toaster />
      {/* D-100: an occasional, usage-aware nudge from Plan/Student to Pro (never for Pro, demo or company seats) */}
      {/* D-100: a CA's nudge pops up here (also an urgent alert + phone push) */}
      {!locked && <CaNudgePopup enabled={!!user} />}
      {!locked && <ProNudge eligible={!!user && !!user.access?.active && user.access?.reason === 'subscription' && user.plan !== 'pro'} />}

      {/* Guided first-run tour (persists across navigation) */}
      {!locked && <Walkthrough name={user?.name} ready={!!user && (!!user.access?.active || !user.access?.paywallEnabled)} />}

      {/* "Hello, {name}" welcome splash — plays once per app-open, then lifts away */}
      {!locked && <WelcomeSplash name={user?.name || user?.mobile || user?.email} />}

      {/* First-run language choice + Hindi for every screen */}
      {!locked && <LanguageChooser />}
      <AutoTranslate />

      {/* Context-aware curtain on every in-app navigation */}
      {!locked && <NavTransition />}
    </div>
  );
}
