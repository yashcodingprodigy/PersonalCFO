// Turn a small HTML document into a real PDF on the phone and open the share sheet
// (save to Files, WhatsApp it to the landlord, email it to HR…). Uses expo-print; nothing leaves the
// phone unless the user shares it.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

const BASE_CSS = `
  @page { margin: 22mm 18mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #1A2421; font-size: 12pt; line-height: 1.5; }
  h1 { font-size: 20pt; margin: 0 0 4pt; font-weight: 700; }
  h2 { font-size: 10pt; letter-spacing: 1.5pt; text-transform: uppercase; color: #5B6B67; margin: 18pt 0 6pt; }
  .muted { color: #5B6B67; font-size: 10pt; }
  .tiny { color: #7C8A86; font-size: 8.5pt; line-height: 1.4; }
  .card { border: 1px solid #DCE5E2; border-radius: 10pt; padding: 16pt 18pt; margin-bottom: 14pt; page-break-inside: avoid; }
  .row { display: flex; justify-content: space-between; align-items: flex-end; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 6pt 0; border-bottom: 1px solid #EEF3F1; vertical-align: top; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; }
  tr.total td { font-weight: 700; border-bottom: none; }
  .sign { width: 150pt; border-bottom: 1px solid #7C8A86; margin-bottom: 4pt; height: 34pt; }
  .brand { color: #0B2F2A; font-weight: 800; letter-spacing: .3pt; }
  .brand i { color: #2FBC9B; font-style: italic; font-weight: 600; }
`;

export function htmlDoc(title: string, body: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${BASE_CSS}</style></head><body>${body}</body></html>`;
}

/** Escape user-typed text before it goes into the HTML. */
export function esc(s: string | number | null | undefined) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

/** Make the PDF, give it a sensible file name, and open the share sheet. */
export async function sharePdf(html: string, filename: string) {
  const { uri } = await Print.printToFileAsync({ html });
  let shareUri = uri;
  try {
    const src = new File(uri);
    const dest = new File(Paths.cache, filename.replace(/[^\w.\- ]/g, '_'));
    if (dest.exists) dest.delete();
    src.copy(dest);
    shareUri = dest.uri;
  } catch { /* keep the generated name */ }
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(shareUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: filename });
  else await Print.printAsync({ html });
}

/** Indian-system number in words (₹ 1,25,000 → "One Lakh Twenty Five Thousand"). */
export function inWords(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'Zero';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x: number): string => (x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : ''));
  const three = (x: number): string => (x >= 100 ? ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + two(x % 100) : '') : two(x));
  let res = '';
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) res += three(crore) + ' Crore ';
  if (lakh) res += two(lakh) + ' Lakh ';
  if (thousand) res += two(thousand) + ' Thousand ';
  if (n) res += three(n);
  return res.trim();
}

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Month options for pickers: the last `back` months up to `ahead` months from now, newest last. */
export function monthOptions(back = 24, ahead = 12): { v: string; label: string }[] {
  const now = new Date();
  const out: { v: string; label: string }[] = [];
  for (let i = -back; i <= ahead; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    out.push({ v: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${MON[d.getMonth()]} ${d.getFullYear()}` });
  }
  return out;
}
export const monthLabel = (key: string) => { const [y, m] = key.split('-').map(Number); return `${MON[(m || 1) - 1]} ${y}`; };
/** Every month from `from` to `to` inclusive (YYYY-MM), capped at 24. */
export function monthsBetween(from: string, to: string): string[] {
  if (!from || !to) return [];
  let [y, m] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  const out: string[] = [];
  for (let i = 0; i < 24; i++) {
    if (y > ty || (y === ty && m > tm)) break;
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}
/** The current Indian financial year as two month keys: April → March. */
export function currentFyMonths(): { from: string; to: string } {
  const d = new Date();
  const start = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return { from: `${start}-04`, to: `${start + 1}-03` };
}
export const todayIN = () => new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
