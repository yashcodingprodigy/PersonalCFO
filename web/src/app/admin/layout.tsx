import type { Metadata } from 'next';

// Admin page (D-87): never indexed by search engines.
export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
