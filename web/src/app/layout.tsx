import type { Metadata, Viewport } from 'next';
// Self-hosted fonts (Fontsource) — no Google Fonts request at build or
// runtime, which also keeps the app free of third-party font tracking.
import '@fontsource-variable/manrope';
import '@fontsource-variable/fraunces';
import './globals.css';
import { Providers } from '@/components/Providers';

export const metadata: Metadata = {
  title: { default: 'NeoDreams — Every dream, a plan', template: '%s · NeoDreams' },
  description:
    "NeoDreams turns every dream into a plan — a trip, a home, your parents' health — and quietly handles tax, insurance and saving in the background. Ask Neo, your money buddy, in Hindi or English. Financial education and organisation, not SEBI investment advice.",
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'NeoDreams' },
};

export const viewport: Viewport = {
  themeColor: '#0B2F2A',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans min-h-screen"><Providers>{children}</Providers></body>
    </html>
  );
}
