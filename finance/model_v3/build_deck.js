// NeoDreams investor data-room deck v3 — numbers come from data.json (extracted from the v3 model)
const pptxgen = require('pptxgenjs');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const SKILL = '/sessions/blissful-gifted-volta/mnt/.claude/skills/pptx';
const { applyTheme } = require(SKILL + '/scripts/apply_theme.js');
const BR = '/sessions/blissful-gifted-volta/mnt/PersonalCFO/brand';
const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'data.json')));
const OUT = process.argv[2] || path.join(__dirname, 'NeoDreams-Investor-Deck-v3.pptx');

const THEME = {
  name: 'NeoDreams', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: '1A2421', lt1: 'FFFFFF', dk2: '0B2F2A', lt2: 'F2F7F5', accent1: '2FBC9B', accent2: '0B2F2A', accent3: '4ECCAE',
    accent4: 'E8A33D', accent5: 'D9534F', accent6: '83DEC7', hlink: '2C7E6C', folHlink: '3FA991' },
};
const HEX = { pine: '0B2F2A', pine9: '07211D', mint: '2FBC9B', mint4: '4ECCAE', mint1: 'DFF5EE', ink: '1A2421', grey: '5B6B67', line: 'D5E2DE', amber: 'E8A33D', red: 'D9534F', white: 'FFFFFF', tint: 'F2F7F5' };

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'NeoDreams — Pre-seed data room deck v3';
pres.author = 'Yash Saini';
pres.company = 'Neodream Technologies Pvt Ltd';
const C = pres.SchemeColor;
const W = 13.333, H = 7.5, MX = 0.6;

// ---------- formatting ----------
const inr = (n) => { n = Math.round(n); const s = Math.abs(n).toString(); let last3 = s.slice(-3), rest = s.slice(0, -3); if (rest) last3 = ',' + last3; rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ','); return (n < 0 ? '-' : '') + rest + last3; };
const lakh = (v) => (v < 0 ? '(' : '') + Math.abs(v).toFixed(1) + (v < 0 ? ')' : '');
const cr = (lakhs) => '₹' + (lakhs / 100).toFixed(1) + ' Cr';
const pct = (v, d = 0) => (v * 100).toFixed(d) + '%';
const K = D.kpi, P = D.proj, S = D.scen;
const FYS = ['FY27-28', 'FY28-29', 'FY29-30', 'FY30-31', 'FY31-32'];

// ---------- layouts ----------
const footer = (dark) => ({ text: { text: 'NeoDreams · Pre-seed data room · Dec 2026 · Confidential', options: { x: MX, y: H - 0.42, w: 8, h: 0.3, fontSize: 10, color: dark ? HEX.mint4 : HEX.grey, fontFace: 'Calibri' } } });
pres.defineSlideMaster({
  title: 'TITLE_DARK', background: { color: HEX.pine },
  objects: [{ image: { path: BR + '/logo/neodreams-lockup-dark.png', x: MX, y: 0.55, w: 3.04, h: 0.8 } }],
  slideNumber: { x: W - 1.0, y: H - 0.45, w: 0.5, h: 0.3, fontSize: 10, color: HEX.mint4 },
});
pres.defineSlideMaster({
  title: 'SECTION', background: { color: HEX.pine },
  objects: [footer(true), { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 2.6, w: 11, h: 1.2, fontSize: 44, bold: true, color: HEX.white, fontFace: 'Cambria', valign: 'middle', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: MX, y: 3.85, w: 11, h: 1.0, fontSize: 20, color: HEX.mint4, fontFace: 'Calibri', valign: 'top' }, text: '' } }],
  slideNumber: { x: W - 1.0, y: H - 0.45, w: 0.5, h: 0.3, fontSize: 10, color: HEX.mint4 },
});
pres.defineSlideMaster({
  title: 'CONTENT', background: { color: HEX.white },
  objects: [footer(false), { image: { path: BR + '/logo/neodreams-lockup-light.png', x: W - 2.25, y: H - 0.5, w: 1.52, h: 0.4 } },
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 0.35, w: W - 2 * MX, h: 0.8, fontSize: 30, bold: true, color: HEX.pine, fontFace: 'Cambria', valign: 'top', margin: 0, align: 'left' }, text: '' } }],
  slideNumber: { x: W - 3.0, y: H - 0.45, w: 0.5, h: 0.3, fontSize: 10, color: HEX.grey },
});

// ---------- helpers ----------
const glyphCache = {};
async function glyph(name, dark = false) {
  const k = name + dark; if (glyphCache[k]) return glyphCache[k];
  const svg = fs.readFileSync(`${BR}/glyphs/svg/${dark ? 'dark' : 'light'}/${name}.svg`);
  const buf = await sharp(svg, { density: 600 }).resize(256, 256).png().toBuffer();
  return (glyphCache[k] = 'image/png;base64,' + buf.toString('base64'));
}
const sub = (s, text, y = 1.08) => s.addText(text, { x: MX, y, w: W - 2 * MX, h: 0.45, fontSize: 16, color: HEX.grey, isTextBox: true, margin: 0 });
const src = (s, text) => s.addText('Source: ' + text, { x: MX, y: H - 0.78, w: W - 2 * MX, h: 0.3, fontSize: 10, color: HEX.grey, italic: true, isTextBox: true, margin: 0 });
function card(s, x, y, w, h, fill = HEX.tint, name) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: fill }, objectName: name || 'card' });
}
function stat(s, x, y, w, big, label, opts = {}) {
  card(s, x, y, w, opts.h || 1.55, opts.fill || HEX.tint);
  s.addText(big, { x: x + 0.2, y: y + 0.15, w: w - 0.4, h: 0.75, fontSize: opts.size || 34, bold: true, color: opts.color || HEX.pine, fontFace: 'Cambria', isTextBox: true, margin: 0 });
  s.addText(label, { x: x + 0.2, y: y + 0.9, w: w - 0.4, h: (opts.h || 1.55) - 1.0, fontSize: 13, color: opts.lab || HEX.ink, isTextBox: true, margin: 0, valign: 'top' });
}
function bullets(s, items, x, y, w, h, size = 15, color = HEX.ink) {
  s.addText(items.map((t, i) => ({ text: t, options: { bullet: { indent: 16 }, breakLine: i < items.length - 1, paraSpaceAfter: 6 } })), { x, y, w, h, fontSize: size, color, valign: 'top', isTextBox: true, margin: 0 });
}
const TH = (t) => ({ text: t, options: { bold: true, color: HEX.white, fill: { color: HEX.pine } } });
function table(s, rows, x, y, w, colW, opts = {}) {
  const body = rows.map((r, i) => i === 0 ? r.map(TH) : r.map((c, j) => (typeof c === 'object' && c !== null ? c : { text: String(c), options: { bold: opts.boldFirst && j === 0, fill: { color: i % 2 ? HEX.white : HEX.tint } } })));
  s.addTable(body, { x, y, w, colW, fontSize: opts.size || 12, color: HEX.ink, border: { type: 'solid', pt: 0.5, color: HEX.line }, valign: 'middle', rowH: opts.rowH || 0.32, margin: [2, 5, 2, 5], fontFace: 'Calibri' });
}
const chartBase = { catAxisLabelColor: HEX.grey, valAxisLabelColor: HEX.grey, catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', dataLabelFontFace: '+mn-lt', titleFontFace: '+mn-lt', legendFontFace: '+mn-lt', catAxisLabelFontSize: 12, valAxisLabelFontSize: 11, dataLabelFontSize: 11, dataLabelColor: HEX.ink, valGridLine: { color: 'E3ECE9', size: 0.5 }, catGridLine: { style: 'none' }, titleColor: HEX.pine, titleFontSize: 14 };

let sec = '';
function slide(master, title, section) {
  if (section && section !== sec) { pres.addSection({ title: section }); sec = section; }
  const s = pres.addSlide({ masterName: master, sectionTitle: sec });
  if (title && master !== 'TITLE_DARK') s.addText(title, { placeholder: 'title' });
  return s;
}
function divider(title, line, section) {
  const s = slide('SECTION', null, section);
  s.addText(title, { placeholder: 'title' }); s.addText(line, { placeholder: 'body' });
  return s;
}

(async () => {
  // 1 Title
  let s = slide('TITLE_DARK', null, 'Opening');
  s.addText('Every dream, a plan.', { x: MX, y: 2.1, w: 11, h: 1.1, fontSize: 48, bold: true, color: HEX.white, fontFace: 'Cambria', isTextBox: true, margin: 0 });
  s.addText('One money brain for India’s first earners — it turns each dream into a dated plan and quietly handles tax, insurance and investing.', { x: MX, y: 3.25, w: 9.5, h: 1.0, fontSize: 20, color: HEX.mint4, isTextBox: true, margin: 0 });
  s.addText([{ text: 'Pre-seed: ₹2 crore · iSAFE · ₹13 crore cap', options: { bold: true, breakLine: true } }, { text: 'Data-room deck v3 · December 2026 · Yash Saini, founder' }], { x: MX, y: 5.2, w: 9, h: 0.9, fontSize: 16, color: HEX.white, isTextBox: true, margin: 0 });
  s.addNotes('Open with the line, then the ask. Everything in this deck comes from NeoDreams-Financial-Model-v3.xlsx and the v3 funding plan doc.');

  // 2 The ask
  s = slide('CONTENT', 'The ask: ₹2 crore now, at most 15.4% of the company', 'Opening');
  sub(s, 'A small, milestone-gated pre-seed — sized by the model to reach a priced seed in Jul 2028 with a safety floor');
  stat(s, MX, 1.75, 2.85, '₹2 Cr', 'iSAFE (CCPS), rolling close, min cheque ₹10 lakh');
  stat(s, MX + 3.05, 1.75, 2.85, '₹13 Cr', 'Valuation cap, post-money → 15.4% max');
  stat(s, MX + 6.1, 1.75, 2.85, '2.3x', 'Paper mark-up at the modelled seed price, ~15 months later', { color: HEX.mint });
  stat(s, MX + 9.15, 1.75, 2.95, '₹9 Cr', 'Total equity for the 5-year plan (v2 needed ₹14 Cr)');
  card(s, MX, 3.55, 5.95, 2.95);
  s.addText('Money moves only after these gates', { x: MX + 0.25, y: 3.7, w: 5.5, h: 0.4, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  bullets(s, ['Neodream Technologies Pvt Ltd incorporated (name approved)', 'Razorpay live, 100 founding members paying', '“NeoDreams” trademark filed (classes 9, 36, 41, 42)', 'Principal Officer shortlisted for the SEBI RIA filing'], MX + 0.25, 4.15, 5.5, 2.2, 15);
  card(s, MX + 6.15, 3.55, 5.95, 2.95);
  s.addText('Investor terms', { x: MX + 6.4, y: 3.7, w: 5.5, h: 0.4, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  bullets(s, ['20% discount to the seed (the cap binds first)', 'Pro-rata right in the seed', 'Quarterly MIS (we send it monthly)', 'No board seat or vetoes at pre-seed', 'Seed planned: ₹7 Cr at ₹32 Cr pre-money, Jul 2028'], MX + 6.4, 4.15, 5.5, 2.2, 15);
  s.addNotes('Say the number, the cap and the gates. Pause. The mark-up line answers "why now" before they ask.');

  // 3 Executive summary
  s = slide('CONTENT', 'In one minute', 'Opening');
  const g = [['brain', 'Built, not a slide', 'Live web + iOS/Android app, Hindi/English voice, full ITR engine, ~3,000 automated checks'], ['shield', 'A licence moat', 'SEBI RIA by Dec 2027: personal advice with no commissions — distributors can’t match it'], ['people', 'A huge, young market', '7.8 crore tax filers; 2.5 crore under ~35 and app-ready; PowerUp proved ₹999/yr sells'], ['chartUp', 'Lean, defensible numbers', `₹15.9 Cr ARR and cash-flow positive by Sep 2031 on ₹9 Cr; LTV/CAC 3.6x, payback 7 months`]];
  for (let i = 0; i < 4; i++) {
    const x = MX + (i % 2) * 6.1, y = 1.4 + Math.floor(i / 2) * 2.55;
    card(s, x, y, 5.95, 2.35);
    s.addImage({ data: await glyph(g[i][0]), x: x + 0.3, y: y + 0.35, w: 0.75, h: 0.75 });
    s.addText(g[i][1], { x: x + 1.3, y: y + 0.3, w: 4.4, h: 0.5, fontSize: 20, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
    s.addText(g[i][2], { x: x + 1.3, y: y + 0.85, w: 4.4, h: 1.3, fontSize: 15, color: HEX.ink, isTextBox: true, margin: 0, valign: 'top' });
  }

  // 4 divider problem
  divider('The problem and the product', 'Money apps track. Nobody tells a first earner what to do next.', 'Problem & product');

  // 5 Problem
  s = slide('CONTENT', 'Daisy earns, worries, and has no one to ask', 'Problem & product');
  sub(s, '22-30, first or second job, ₹4-15 lakh a year, phone-first, no adviser');
  stat(s, MX, 1.75, 3.9, '42%', 'ask nobody about money decisions (NeoDreams survey)', { size: 44 });
  stat(s, MX + 4.1, 1.75, 3.9, '45%', 'feel money stress often or daily (Task 1, 20 conversations + 49 surveys)', { size: 44 });
  stat(s, MX + 8.2, 1.75, 3.9, '~10%', 'would pay for money help without a trial — trust is the barrier (Task 3, 56 interviews)', { size: 44 });
  card(s, MX, 3.55, 12.1, 2.9);
  s.addText('What she has today', { x: MX + 0.3, y: 3.7, w: 5.6, h: 0.4, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  bullets(s, ['Trackers that show balances, then get deleted', 'Agents and apps that earn commission on what they sell her', 'A CA once a year at ₹1,500-5,000 — too costly for everyday questions', 'A human adviser at ₹20,000-50,000 a year — out of reach'], MX + 0.3, 4.15, 5.6, 2.2, 15);
  s.addText('What she wants', { x: MX + 6.4, y: 3.7, w: 5.4, h: 0.4, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  bullets(s, ['“Can I afford the Goa trip, the bike, Mum’s health cover?”', 'One clear next step, in Hindi or English', 'Tax sorted without jargon', 'Someone on her side, not selling to her'], MX + 6.4, 4.15, 5.4, 2.2, 15);
  src(s, 'NeoDreams primary research, Aug-Nov 2026 (Vighnesh Tasks 1, 3, 5; pricing survey ~100 valid responses)');

  // 6 Solution flow
  s = slide('CONTENT', 'One money brain turns every dream into a plan', 'Problem & product');
  const cols = [['What goes in', ['Income, costs, loans', 'Payslips, statements, policies', 'Dreams — typed or spoken', 'Deadlines, rates, prices']], ['Money brain', ['Money map + safety net', 'Dream planner with dates', 'Tax · insurance · investing engines', 'Autopilot re-plans on every change']], ['What she gets', ['One ranked list of next moves', '“Yes, if…” answers to “can I afford it?”', 'Tax story + ITR pack for her CA', 'Weekly check-in and alerts']]];
  for (let i = 0; i < 3; i++) {
    const x = MX + i * 4.15, main = i === 1;
    card(s, x, 1.4, 3.8, 4.9, main ? HEX.pine : HEX.tint);
    s.addText(cols[i][0], { x: x + 0.3, y: 1.6, w: 3.2, h: 0.5, fontSize: 20, bold: true, color: main ? HEX.mint4 : HEX.pine, isTextBox: true, margin: 0 });
    bullets(s, cols[i][1], x + 0.3, 2.3, 3.25, 3.6, 16, main ? HEX.white : HEX.ink);
    if (i < 2) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 3.83, y: 3.65, w: 0.3, h: 0.4, fill: { color: HEX.mint }, line: { color: HEX.mint } });
  }
  s.addText('Chat or voice in English, Hindi and Hinglish. We earn only from subscriptions — never from what members buy.', { x: MX, y: 6.45, w: 12.1, h: 0.4, fontSize: 15, italic: true, color: HEX.pine, isTextBox: true, margin: 0 });

  // 7 MVP status
  s = slide('CONTENT', 'Past MVP: the product is built and tested', 'Problem & product');
  const built = [['brain', 'Money brain + autopilot'], ['target', 'Dreams + price guide + loan plans'], ['receipt', 'Full ITR engine, every income head'], ['mic', 'Voice: EN / HI / Hinglish (Sarvam)'], ['shield', 'Insurance reader + cover check'], ['chartUp', 'Invest advisor (ready for RIA)'], ['people', 'Your-CA portal + ITR pack zip'], ['trophy', 'Check-ins, Money Quest, rewards']];
  for (let i = 0; i < 8; i++) {
    const x = MX + (i % 4) * 3.05, y = 1.35 + Math.floor(i / 4) * 1.55;
    card(s, x, y, 2.85, 1.35);
    s.addImage({ data: await glyph(built[i][0]), x: x + 0.2, y: y + 0.32, w: 0.6, h: 0.6 });
    s.addText(built[i][1], { x: x + 0.95, y: y + 0.15, w: 1.8, h: 1.05, fontSize: 14, bold: true, color: HEX.pine, valign: 'middle', isTextBox: true, margin: 0 });
  }
  stat(s, MX, 4.6, 2.85, '326', 'unit assertions (tax, brain, pricing, voice)', { h: 1.5, size: 30 });
  stat(s, MX + 3.05, 4.6, 2.85, '~3,000', 'end-to-end checks across 24 test accounts', { h: 1.5, size: 30 });
  stat(s, MX + 6.1, 4.6, 2.85, 'TRL 7', 'live prototype at neodreams.in + native apps', { h: 1.5, size: 30 });
  stat(s, MX + 9.15, 4.6, 2.95, 'MAHE IC', 'incubatee · XElevate Super Accelerator Cohort 3', { h: 1.5, size: 30 });
  s.addText('Not proven yet: that people pay at scale and renew. That is exactly what this round buys.', { x: MX, y: 6.3, w: 12.1, h: 0.4, fontSize: 15, italic: true, color: HEX.pine, isTextBox: true, margin: 0 });

  // 8 Why now
  s = slide('CONTENT', 'Why now', 'Problem & product');
  const why = [['7.8 crore', 'income-tax returns filed for AY 2026-27 — a record (Income Tax Dept, Aug 2026)'], ['6.33 crore', 'unique mutual-fund investors, up 44 lakh in 9 months (AMFI, Sep 2026)'], ['1 lakh+', 'people already pay PowerUp Money ₹999/yr — 4x in under a year'], ['RIA rules', 'SEBI’s Dec 2024 changes replaced net-worth rules with a deposit — a small team can now hold the licence'], ['AI cost ↓', 'cost per answer keeps falling; voice in Indian languages became usable in 2025-26'], ['AA rails', 'Account Aggregator lets members share bank and fund data with consent']];
  for (let i = 0; i < 6; i++) {
    const x = MX + (i % 3) * 4.07, y = 1.35 + Math.floor(i / 3) * 2.6;
    card(s, x, y, 3.87, 2.4);
    s.addText(why[i][0], { x: x + 0.25, y: y + 0.2, w: 3.4, h: 0.7, fontSize: 30, bold: true, color: HEX.mint, fontFace: 'Cambria', isTextBox: true, margin: 0 });
    s.addText(why[i][1], { x: x + 0.25, y: y + 0.95, w: 3.4, h: 1.35, fontSize: 14, color: HEX.ink, isTextBox: true, margin: 0, valign: 'top' });
  }
  src(s, 'News Karnataka / Income Tax Dept 1 Sep 2026; AMFI via 5paisa 26 Oct 2026; Entrackr/Inc42 on PowerUp; AZB & Partners on SEBI IA amendments');

  // 9 divider market
  divider('Market and customer', 'A big, young, under-served market — sized bottom-up.', 'Market & customer');

  // 10 TAM SAM SOM
  s = slide('CONTENT', '7.8 crore filers → 85,000 paying members by 2032', 'Market & customer');
  sub(s, 'Bottom-up: people × blended yearly price of ₹2,053 ex-GST. Our 2032 plan is 0.34% of SAM.');
  const lv = [['TAM', '7.8 crore people', '₹16,012 Cr/yr', 'Income-tax filers, AY 2026-27 (record)', 8.0], ['SAM', '2.5 crore people', '₹5,124 Cr/yr', 'Under ~35 (40%) × app-ready in EN/HI (80%)', 6.2], ['Paying pool', '25 lakh people', '₹512 Cr/yr', '~10% will pay for money guidance (Task 3)', 4.4], ['SOM 2032', '84,915 members', '₹15.9 Cr ARR', 'This plan — 3.4% of the paying pool', 3.0]];
  for (let i = 0; i < 4; i++) {
    const y = 1.75 + i * 1.12, w = lv[i][4];
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: MX, y, w, h: 0.95, rectRadius: 0.1, fill: { color: [HEX.pine, '2C7E6C', '3FA991', HEX.mint4][i] }, line: { color: HEX.white } });
    s.addText([{ text: lv[i][0] + '  ', options: { bold: true } }, { text: lv[i][1] }], { x: MX + 0.2, y: y + 0.1, w: Math.max(w - 0.3, 2.2), h: 0.4, fontSize: 16, color: i < 3 ? HEX.white : HEX.pine9, isTextBox: true, margin: 0 });
    s.addText(lv[i][2], { x: MX + 0.2, y: y + 0.5, w: Math.max(w - 0.3, 2.2), h: 0.35, fontSize: 13, color: i < 3 ? HEX.mint1 : HEX.pine9, isTextBox: true, margin: 0 });
    s.addText(lv[i][3], { x: MX + Math.max(w, 2.5) + 0.25, y: y + 0.25, w: 12.1 - Math.max(w, 2.5) - 0.25, h: 0.45, fontSize: 14, color: HEX.ink, isTextBox: true, margin: 0 });
  }
  s.addText('Room to grow: 1% of SAM = ₹51 Cr a year, 3% = ₹154 Cr, 5% = ₹256 Cr — at today’s price, before employers and regional languages.', { x: MX, y: 6.3, w: 12.1, h: 0.4, fontSize: 15, italic: true, color: HEX.pine, isTextBox: true, margin: 0 });
  src(s, 'Income Tax Dept (7.8 Cr ITRs); AMFI 6.33 Cr investors and 23.8 Cr demat accounts as cross-checks; CAMS millennial share; model Market sheet');

  // 11 ICP
  s = slide('CONTENT', 'Our first customer: “Daisy”', 'Market & customer');
  card(s, MX, 1.35, 4.2, 5.1, HEX.pine);
  s.addImage({ data: await glyph('user', true), x: MX + 0.35, y: 1.6, w: 0.9, h: 0.9 });
  s.addText('Daisy, 25', { x: MX + 0.35, y: 2.65, w: 3.6, h: 0.6, fontSize: 26, bold: true, color: HEX.white, fontFace: 'Cambria', isTextBox: true, margin: 0 });
  s.addText('First job in Pune, ₹7 lakh a year, sends money home, wants a Goa trip and a bike, files her own ITR, no adviser.', { x: MX + 0.35, y: 3.3, w: 3.55, h: 2.0, fontSize: 15, color: HEX.mint1, isTextBox: true, margin: 0, valign: 'top' });
  table(s, [['', 'Profile'], ['Who', '22-30, first or second job, ₹4-15 lakh, metro or tier-2'], ['Situation', 'Phone-first, no adviser; files her own ITR or pays a CA ₹1,500-5,000'], ['Wants', 'Trip, bike, parents’ cover, course, home deposit — “what next?”'], ['Pain', 'Tax confusion, idle savings, no insurance plan, money stress'], ['Will pay', '₹999/yr most picked (41%); “bargain” ≈ ₹600, “expensive” ≈ ₹1,000-1,500'], ['Reach', 'Instagram/YouTube in Hindi + English, WhatsApp, campus, employer HR, tax season']], MX + 4.5, 1.35, 7.6, [1.5, 6.1], { size: 14, rowH: 0.68, boldFirst: true });
  src(s, 'Vighnesh Task 5 “Finding Daisy”; Task 3 interviews; NeoDreams pricing survey');

  // 12 VPC
  s = slide('CONTENT', 'Value Proposition Canvas', 'Market & customer');
  const vpcL = [['Jobs', 'Plan a dream, save tax, get insured, start investing, file the ITR'], ['Pains', '“What first?”, jargon, agents earning commission, CA too costly for daily questions'], ['Gains', 'Reach the dream sooner, less stress, feel in control']];
  const vpcR = [['Products', 'Money brain, Dreams, Tax page + ITR pack, Ask Neo (chat + voice), insurance check, investing plan'], ['Pain relievers', 'One ranked next-move list; plain Hindi/English; no commissions ever; ₹1,999/yr vs ₹20-50k for a human RIA'], ['Gain creators', 'Dated plan per dream; weekly streaks; Money Quest; ₹9k-48k of yearly value for a ₹1,999 price (4.6x-13.8x)']];
  s.addText('Customer (Daisy)', { x: MX, y: 1.3, w: 5.9, h: 0.4, fontSize: 18, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  s.addText('NeoDreams', { x: MX + 6.2, y: 1.3, w: 5.9, h: 0.4, fontSize: 18, bold: true, color: HEX.mint, isTextBox: true, margin: 0 });
  for (let i = 0; i < 3; i++) {
    const y = 1.8 + i * 1.6;
    card(s, MX, y, 5.9, 1.45); card(s, MX + 6.2, y, 5.9, 1.45, HEX.mint1);
    s.addText([{ text: vpcL[i][0], options: { bold: true, color: HEX.pine, fontSize: 16, breakLine: true } }, { text: vpcL[i][1], options: { fontSize: 15 } }], { x: MX + 0.25, y: y + 0.12, w: 5.4, h: 1.2, color: HEX.ink, valign: 'top', isTextBox: true, margin: 0 });
    s.addText([{ text: vpcR[i][0], options: { bold: true, color: HEX.pine, fontSize: 16, breakLine: true } }, { text: vpcR[i][1], options: { fontSize: 15 } }], { x: MX + 6.45, y: y + 0.12, w: 5.4, h: 1.2, color: HEX.ink, valign: 'top', isTextBox: true, margin: 0 });
  }
  src(s, 'Value sheet of the model (Task 8 value map): ₹9,149/yr for Daisy, ₹48,133/yr for a ₹15 lakh earner');

  // 13 BMC
  s = slide('CONTENT', 'Business Model Canvas', 'Market & customer');
  const bmc = [['Key partners', 'We pay them: Sarvam, Anthropic, Razorpay, AA TSP, CAS/broker data. No commission partners', 0, 0, 1, 2], ['Key activities', 'Product, AI quality review, compliance, content, employer sales', 1, 0, 1, 1], ['Key resources', 'Brain + tax engine, SEBI RIA, consented data, Hindi voice, brand', 1, 1, 1, 1], ['Value proposition', 'One money brain that turns every dream into a plan and handles tax, insurance and investing', 2, 0, 1, 2], ['Relationships', 'Ask Neo, weekly check-in, alerts, human adviser for escalations', 3, 0, 1, 1], ['Channels', 'App stores + web, WhatsApp share, content, campus, employer HR', 3, 1, 1, 1], ['Customer segments', 'First earners 22-30; students; employers buying seats', 4, 0, 1, 2]];
  const bw = 12.1 / 5, bh = 1.95;
  for (const b of bmc) {
    const x = MX + b[2] * bw, y = 1.3 + b[3] * bh, h = b[5] * bh - 0.1;
    card(s, x + 0.05, y, bw - 0.1, h, b[0] === 'Value proposition' ? HEX.mint1 : HEX.tint);
    s.addText([{ text: b[0], options: { bold: true, color: HEX.pine, fontSize: 16, breakLine: true } }, { text: b[1], options: { fontSize: 14 } }], { x: x + 0.2, y: y + 0.1, w: bw - 0.4, h: h - 0.2, color: HEX.ink, valign: 'top', isTextBox: true, margin: 0 });
  }
  card(s, MX + 0.05, 5.2, 6.0, 0.95); card(s, MX + 6.15, 5.2, 5.95, 0.95);
  s.addText([{ text: 'Costs  ', options: { bold: true, color: HEX.pine } }, { text: 'team ~45%, acquisition ~35%, AI/data/hosting ~20% of revenue, compliance' }], { x: MX + 0.25, y: 5.3, w: 5.7, h: 0.75, fontSize: 13, color: HEX.ink, valign: 'middle', isTextBox: true, margin: 0 });
  s.addText([{ text: 'Revenue  ', options: { bold: true, color: HEX.pine } }, { text: 'yearly + monthly subscriptions and employer seats — nothing else (D-76)' }], { x: MX + 6.35, y: 5.3, w: 5.6, h: 0.75, fontSize: 13, color: HEX.ink, valign: 'middle', isTextBox: true, margin: 0 });

  // 14 divider
  divider('Business model and unit economics', 'Subscription only. Every member is worth buying.', 'Unit economics');

  // 15 Pricing
  s = slide('CONTENT', 'Simple, live pricing — paid from day one', 'Unit economics');
  const plans = [['Student', '₹799/yr', '₹100/month', '15% of new', 'College-email check · 40 questions · 5 doc reads'], ['Plan ★', '₹1,999/yr', '₹249/month', '70% of new', '60 Ask Neo questions · 20 AI doc reads · all planners'], ['Pro', '₹3,499/yr', '₹399/month', '15% of new', 'Voice assistant EN/HI · 1,000 questions · 100 reads'], ['Enterprise', '~₹1,190/seat/yr', 'ex-GST', 'employer seats', 'Work-email verified · HR sees only aggregate use']];
  for (let i = 0; i < 4; i++) {
    const x = MX + i * 3.05, star = i === 1;
    card(s, x, 1.35, 2.85, 3.9, star ? HEX.pine : HEX.tint);
    s.addText(plans[i][0], { x: x + 0.25, y: 1.5, w: 2.4, h: 0.45, fontSize: 20, bold: true, color: star ? HEX.mint4 : HEX.pine, isTextBox: true, margin: 0 });
    s.addText(plans[i][1], { x: x + 0.25, y: 2.0, w: 2.45, h: 0.6, fontSize: i === 3 ? 22 : 28, bold: true, color: star ? HEX.white : HEX.ink, fontFace: 'Cambria', isTextBox: true, margin: 0 });
    s.addText(plans[i][2] + ' · ' + plans[i][3], { x: x + 0.25, y: 2.65, w: 2.45, h: 0.4, fontSize: 13, color: star ? HEX.mint1 : HEX.grey, isTextBox: true, margin: 0 });
    s.addText(plans[i][4], { x: x + 0.25, y: 3.15, w: 2.4, h: 1.9, fontSize: 14, color: star ? HEX.white : HEX.ink, valign: 'top', isTextBox: true, margin: 0 });
  }
  bullets(s, ['Prices include 18% GST · 60% choose yearly (paid up front → cash before revenue) · 30-day money-back guarantee', 'Benchmarks: PowerUp Elite ₹999/yr, ET Money Genius ₹249/month, ClearTax CA filing from ₹1,299, human RIA ₹20-50k/yr', 'One 10% price rise in Apr 2030 (about inflation over 3 years)'], MX, 5.45, 12.1, 1.3, 14);

  // 16 Unit economics table
  s = slide('CONTENT', 'Unit economics: one member, one year', 'Unit economics');
  const ue = D.ue; // rows 4..16 ; cols B..J
  const idx = [1, 3, 5, 2, 8]; // plan y, pro y, stu y, plan m, blended (col offsets within row arrays: 0=label)
  const lab = ['Plan yearly', 'Pro yearly', 'Student yearly', 'Plan monthly', 'Blended'];
  const rowsUE = [['₹ per member per year'].concat(lab)];
  const pick = [[1, 'Price incl. GST', 0], [2, 'Net of GST', 0], [3, 'Store / payment fees', 0], [4, 'Running cost to serve', 0], [5, 'Contribution', 0], [6, 'Contribution margin', 'p'], [7, 'Expected life (years)', 1], [9, 'LTV (after ₹60 onboarding)', 0], [10, 'CAC (blended FY28-29)', 0], [11, 'LTV ÷ CAC', 'x'], [12, 'CAC payback (months)', 1]];
  for (const [r, l, f] of pick) rowsUE.push([l].concat(idx.map(c => { const v = ue[r][c]; return f === 'p' ? pct(v) : f === 'x' ? v.toFixed(1) + 'x' : f === 1 ? v.toFixed(1) : inr(v); })));
  table(s, rowsUE, MX, 1.3, 8.2, [2.7, 1.1, 1.1, 1.1, 1.1, 1.1], { size: 13, rowH: 0.4, boldFirst: true });
  card(s, MX + 8.5, 1.3, 3.6, 4.8, HEX.mint1);
  s.addText('How to read it', { x: MX + 8.75, y: 1.45, w: 3.1, h: 0.4, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  bullets(s, ['Fees: 45% pay in-app (15% store fee), the rest on the web (~3.5%)', 'Running cost: AI, voice, data partners, hosting, support, messages, RIA records', 'Yearly life = 1 + first renewal ÷ (1 − later renewal) = 2.7 years', 'Healthy: LTV ÷ CAC > 3x, payback < 12 months'], MX + 8.75, 1.95, 3.15, 4.0, 14);
  src(s, 'Model, Unit economics sheet (steady-state FY29-30 renewal and churn)');

  // 17 LTV CAC chart
  s = slide('CONTENT', 'A blended member returns 3.6x what it costs to win them', 'Unit economics');
  s.addChart(pres.charts.BAR, [{ name: 'LTV', labels: ['Plan yearly', 'Plan monthly', 'Pro yearly', 'Pro monthly', 'Student yearly', 'Blended'], values: [ue[9][1], ue[9][2], ue[9][3], ue[9][4], ue[9][5], ue[9][8]].map(Math.round) }, { name: 'CAC', labels: ['Plan yearly', 'Plan monthly', 'Pro yearly', 'Pro monthly', 'Student yearly', 'Blended'], values: Array(6).fill(Math.round(ue[10][1])) }], { ...chartBase, x: MX, y: 1.3, w: 7.8, h: 5.1, barDir: 'bar', barGrouping: 'clustered', chartColors: [HEX.mint, HEX.amber], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '₹#,##0', valAxisLabelFormatCode: '₹#,##0', showLegend: true, legendPos: 'b', showTitle: true, title: 'Lifetime value vs CAC, ₹ per member' });
  card(s, MX + 8.2, 1.3, 3.9, 5.1);
  s.addText('Five-year view', { x: MX + 8.45, y: 1.45, w: 3.4, h: 0.4, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  table(s, [['', 'LTV/CAC', 'Payback'], ...FYS.map((f, i) => [f, K.lc[i].toFixed(1) + 'x', K.pb[i].toFixed(1) + ' mo'])], MX + 8.45, 1.95, 3.4, [1.2, 1.1, 1.1], { size: 13, rowH: 0.38 });
  s.addText('Students sit at 1.2x: they come through free campus channels, not ads, and move to Plan at their first job.', { x: MX + 8.45, y: 4.45, w: 3.4, h: 1.8, fontSize: 14, color: HEX.ink, isTextBox: true, margin: 0, valign: 'top' });

  // 18 Retention honesty
  s = slide('CONTENT', 'We planned retention harder, not softer', 'Unit economics');
  s.addChart(pres.charts.BAR, [{ name: 'v2 plan', labels: FYS, values: [62, 66, 70, 72, 74] }, { name: 'v3 first renewal', labels: FYS, values: K.r1.map(v => Math.round(v * 100)) }, { name: 'v3 later renewals', labels: FYS, values: K.r2.map(v => Math.round(v * 100)) }], { ...chartBase, x: MX, y: 1.3, w: 7.8, h: 5.0, barDir: 'col', barGrouping: 'clustered', chartColors: ['B9C7C3', HEX.mint, HEX.pine], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0"%"', valAxisMaxVal: 100, valAxisLabelFormatCode: '0"%"', showLegend: true, legendPos: 'b', showTitle: true, title: 'Yearly-plan renewal rate, %' });
  stat(s, MX + 8.2, 1.3, 3.9, '~28%', 'RevenueCat 2025: median year-1 renewal of annual plans across ALL app types', { h: 1.6 });
  stat(s, MX + 8.2, 3.1, 3.9, '42% → 55%', 'our first renewal — habit + tax season beat the median, not by 40 points', { h: 1.6, size: 28, color: HEX.mint });
  stat(s, MX + 8.2, 4.9, 3.9, '9% → 7%', 'monthly-plan churn per month (v2: 7% → 5.5%)', { h: 1.4, size: 28 });
  src(s, 'RevenueCat State of Subscription Apps 2025 (median via third-party summary); model Inputs D');

  // 19 divider GTM
  divider('Go-to-market', 'Half our members come free. Every member makes the next one cheaper.', 'Go-to-market');

  // 20 GTM phases
  s = slide('CONTENT', 'Go-to-market in five phases', 'Go-to-market');
  const ph = [['0', 'Prove they pay', 'Now → Mar 2027', '100 founding members, waitlist, incorporate, trademark'], ['1', 'Daisy beachhead', 'FY27-28', 'Pune, Bengaluru, Gurugram, Hyderabad + MAHE; RIA Dec 2027; tax season push'], ['2', 'Referral + employers', 'FY28-29', 'WhatsApp plan share, 3-5 employer pilots, first renewals → seed'], ['3', 'Hindi belt + advice', 'FY29-31', 'Tier-2 Hindi cities, named direct-fund advice, AA bank sync'], ['4', 'Scale', 'FY31-32 →', 'Regional languages, enterprise contracts, Series A from strength']];
  for (let i = 0; i < 5; i++) {
    const x = MX + i * 2.44;
    s.addShape(pres.shapes.OVAL, { x: x + 0.85, y: 1.45, w: 0.6, h: 0.6, fill: { color: i === 1 ? HEX.mint : HEX.pine }, line: { color: HEX.white } });
    s.addText(ph[i][0], { x: x + 0.85, y: 1.45, w: 0.6, h: 0.6, fontSize: 18, bold: true, color: HEX.white, align: 'center', valign: 'middle', isTextBox: true, margin: 0 });
    if (i < 4) s.addShape(pres.shapes.LINE, { x: x + 1.5, y: 1.75, w: 1.8, h: 0, line: { color: HEX.line, width: 2 } });
    card(s, x, 2.3, 2.3, 3.6);
    s.addText(ph[i][1], { x: x + 0.15, y: 2.45, w: 2.0, h: 0.75, fontSize: 16, bold: true, color: HEX.pine, isTextBox: true, margin: 0, valign: 'top' });
    s.addText(ph[i][2], { x: x + 0.15, y: 3.2, w: 2.0, h: 0.35, fontSize: 13, color: HEX.mint, bold: true, isTextBox: true, margin: 0 });
    s.addText(ph[i][3], { x: x + 0.15, y: 3.6, w: 2.0, h: 2.2, fontSize: 14, color: HEX.ink, isTextBox: true, margin: 0, valign: 'top' });
  }
  s.addText('Tax season (Jan-Jul) is our Diwali: the Tax page, ITR pack and deadline alerts bring the year’s biggest wave of members.', { x: MX, y: 6.15, w: 12.1, h: 0.4, fontSize: 15, italic: true, color: HEX.pine, isTextBox: true, margin: 0 });

  // 21 Funnel
  s = slide('CONTENT', 'The funnel behind every new member', 'Go-to-market');
  table(s, [['Paid channel', ...FYS], ['Cost per install (₹)', '80', '90', '100', '110', '120'], ['Install → onboarding', '42%', '44%', '45%', '46%', '46%'], ['Onboarding → pays', '16%', '17%', '18%', '18%', '18%'], ['Funnel CAC (₹)', '1,190', '1,203', '1,235', '1,329', '1,449'], [{ text: 'Paid CAC in model (₹)', options: { bold: true } }, '1,300', '1,400', '1,500', '1,600', '1,700'], ['New paying members', ...K.new.map(inr)], ['…from free channels', '50%', '45%', '45%', '47%', '50%'], [{ text: 'Blended CAC (₹)', options: { bold: true } }, ...K.cac.map(inr)]], MX, 1.3, 7.6, [2.6, 1.0, 1.0, 1.0, 1.0, 1.0], { size: 13, rowH: 0.42 });
  card(s, MX + 7.9, 1.3, 4.2, 5.0, HEX.mint1);
  s.addText('Free channels (FY31-32 share)', { x: MX + 8.15, y: 1.45, w: 3.8, h: 0.4, fontSize: 16, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  s.addChart(pres.charts.DOUGHNUT, [{ name: 'Free channels', labels: ['Referral', 'Content', 'Employer', 'Campus', 'Community'], values: [35, 25, 20, 12, 8] }], { ...chartBase, x: MX + 8.0, y: 1.9, w: 4.0, h: 4.3, holeSize: 55, chartColors: [HEX.pine, HEX.mint, '3FA991', HEX.amber, '83DEC7'], showPercent: true, showLegend: true, legendPos: 'b', dataLabelColor: HEX.white, legendFontSize: 12 });
  s.addText('The model’s paid CAC is 9-21% above what the funnel implies — cushion built in. Targets: pricing view → paid ≥ 6%, refunds ≤ 5%.', { x: MX, y: 5.25, w: 7.6, h: 1.0, fontSize: 14, color: HEX.ink, isTextBox: true, margin: 0 });

  // 22 Flywheel
  s = slide('CONTENT', 'The flywheel: trust at the centre', 'Go-to-market');
  const fw = [['More members', 'paid + referral + employer'], ['More money data', 'consented, per member'], ['Better plans', 'brain + RIA advice'], ['Dreams reached', 'visible progress, streaks'], ['Shared plans', 'WhatsApp, word of mouth'], ['Lower CAC', 'more free members']];
  const cx = 4.6, cy = 4.0, R = 2.15;
  s.addShape(pres.shapes.OVAL, { x: cx - 1.0, y: cy - 1.0, w: 2.0, h: 2.0, fill: { color: HEX.pine }, line: { color: HEX.pine } });
  s.addText([{ text: 'Trust', options: { bold: true, fontSize: 20, color: HEX.white, breakLine: true } }, { text: 'no commissions, SEBI RIA', options: { fontSize: 12, color: HEX.mint4 } }], { x: cx - 0.95, y: cy - 0.6, w: 1.9, h: 1.2, align: 'center', valign: 'middle', isTextBox: true, margin: 0 });
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 3, x = cx + R * Math.cos(a) * 1.25, y = cy + R * Math.sin(a);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - 1.15, y: y - 0.42, w: 2.3, h: 0.84, rectRadius: 0.1, fill: { color: i === 0 ? HEX.mint1 : HEX.tint }, line: { color: i === 0 ? HEX.mint : HEX.line } });
    s.addText([{ text: fw[i][0], options: { bold: true, fontSize: 14, color: HEX.pine, breakLine: true } }, { text: fw[i][1], options: { fontSize: 11, color: HEX.grey } }], { x: x - 1.1, y: y - 0.38, w: 2.2, h: 0.76, align: 'center', valign: 'middle', isTextBox: true, margin: 0 });
  }
  card(s, 8.4, 1.4, 4.33, 4.9);
  s.addText('Why it compounds', { x: 8.65, y: 1.55, w: 3.9, h: 0.4, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  bullets(s, ['Each plan shared on WhatsApp carries the brand to friends with the same dreams', 'More data per member → sharper plans → dreams reached sooner', 'Free members keep blended CAC near ₹850 while paid CAC rises to ₹1,700', 'An RIA earning no commission can say “we only win when you do” — and mean it'], 8.65, 2.05, 3.85, 4.1, 14);

  // 23 divider financials
  divider('Financials', '₹9 crore of equity → ₹15.9 crore ARR and positive cash flow.', 'Financials');

  // 24 ARR + EBITDA chart
  s = slide('CONTENT', 'ARR reaches ₹15.9 crore by Mar 2032', 'Financials');
  s.addChart(pres.charts.BAR, [{ name: 'ARR at year end (₹ Cr)', labels: FYS, values: K.arr.map(v => +(v / 100).toFixed(2)) }, { name: 'EBITDA (₹ Cr)', labels: FYS, values: K.eb.map(v => +(v / 100).toFixed(2)) }], { ...chartBase, x: MX, y: 1.3, w: 8.0, h: 5.1, barDir: 'col', barGrouping: 'clustered', chartColors: [HEX.mint, HEX.red], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0', valAxisLabelFormatCode: '0', showLegend: true, legendPos: 'b', showTitle: true, title: 'ARR and EBITDA, ₹ crore (base case)' });
  stat(s, MX + 8.4, 1.3, 3.7, '84,915', 'paying members, Mar 2032 (28,082 employer seats)', { h: 1.5 });
  stat(s, MX + 8.4, 2.95, 3.7, 'Sep 2031', 'operating cash flow turns positive', { h: 1.5, color: HEX.mint });
  stat(s, MX + 8.4, 4.6, 3.7, '72%', 'gross margin in FY31-32 (53% in year 1)', { h: 1.5 });
  src(s, 'Model, KPIs and Projection sheets');

  // 25 P&L table
  s = slide('CONTENT', 'Five-year P&L and cash (₹ lakh)', 'Financials');
  const pl = (l) => P[l];
  const rowsPL = [['Base case', ...FYS],
    ['Paying users (year end)', ...pl('Total paying users').map(inr)],
    ['ARR (year end)', ...K.arr.map(lakh)],
    ['Recognised revenue', ...pl('Recognised revenue').map(lakh)],
    ['Cash collected (ex-GST)', ...pl('Net collections (cash)').map(lakh)],
    ['Gross profit', ...pl('Gross profit').map(lakh)],
    ['Gross margin', ...pl('Gross margin').map(v => pct(v))],
    ['Acquisition + brand', ...pl('Acquisition (consumer + enterprise)').map((v, i) => lakh(v + pl('Brand, content & community')[i]))],
    ['Team', ...pl('Team').map(lakh)],
    ['Other operating costs', ...pl('Total operating costs').map((v, i) => lakh(v - pl('Team')[i] - pl('Acquisition (consumer + enterprise)')[i] - pl('Brand, content & community')[i]))],
    [{ text: 'EBITDA', options: { bold: true } }, ...pl('EBITDA').map(lakh)],
    ['Operating cash flow', ...pl('Operating cash flow').map(lakh)],
    ['Equity raised', ...pl('Equity raised').map(lakh)],
    [{ text: 'Free cash, year end', options: { bold: true } }, ...pl('Free cash at year end').map(lakh)],
    ['Headcount', ...pl('Headcount at year end').map(inr)]];
  table(s, rowsPL, MX, 1.25, 12.1, [3.6, 1.7, 1.7, 1.7, 1.7, 1.7], { size: 13, rowH: 0.33 });
  s.addText('Yearly members pay up front, so cash runs ahead of revenue: ₹9 Cr of equity carries a ₹10.3 Cr cumulative loss. FY32-33 is the first full profitable year.', { x: MX, y: 6.35, w: 12.1, h: 0.4, fontSize: 14, italic: true, color: HEX.pine, isTextBox: true, margin: 0 });

  // 26 Cash runway chart
  s = slide('CONTENT', 'Cash never drops below ₹50 lakh', 'Financials');
  const months = []; for (let m = 1; m <= 60; m++) { const mi = (m - 1) % 12; const y = 2027 + Math.floor((m - 1) / 12) + (mi >= 9 ? 1 : 0); months.push(['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'][mi] + ' ' + String(y).slice(2)); }
  s.addChart(pres.charts.LINE, [{ name: 'Free cash (₹ Cr)', labels: months, values: D.cash.map(v => +(v / 1e7).toFixed(2)) }], { ...chartBase, x: MX, y: 1.3, w: 8.0, h: 5.1, chartColors: [HEX.mint], lineSize: 3, lineDataSymbol: 'none', valAxisLabelFormatCode: '0.0', catAxisLabelFrequency: 6, catAxisLabelFontSize: 10, showLegend: false, showTitle: true, title: 'Free cash at month end, ₹ crore (excl. ₹10 L RIA deposit)' });
  card(s, MX + 8.4, 1.3, 3.7, 5.1);
  s.addText('Runway tests', { x: MX + 8.65, y: 1.45, w: 3.2, h: 0.4, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  bullets(s, ['₹2 Cr reaches the Jul 2028 seed with ₹50 L left (floor: ₹31 L)', 'Seed 6 months late + paid growth paused: still +₹8 L — default alive', 'Peak burn ₹29 L/month (Apr 2030)', 'Low point after seed ₹1.75 Cr (Aug 2031), then cash rises', 'Burn multiple under 1x from FY29-30'], MX + 8.65, 1.95, 3.25, 4.3, 14);

  // 27 KPI dashboard
  s = slide('CONTENT', 'KPIs we report every month', 'Financials');
  table(s, [['KPI', ...FYS], ['MRR, year end (₹ lakh)', ...K.mrr.map(lakh)], ['ARPU (₹/yr)', ...K.arpu.map(inr)], ['Monthly member churn', ...K.chm.map(v => pct(v, 1))], ['12-month retention', ...K.ret.map(v => pct(v))], ['Blended CAC (₹)', ...K.cac.map(inr)], ['LTV ÷ CAC', ...K.lc.map(v => v.toFixed(1) + 'x')], ['CAC payback (months)', ...K.pb.map(v => v.toFixed(1))], ['Gross margin', ...K.gm.map(v => pct(v))], ['Burn multiple', ...K.bm.map(v => v.toFixed(1) + 'x')], ['Revenue / employee (₹ L)', ...K.rpe.map(lakh)]], MX, 1.3, 7.9, [2.65, 1.05, 1.05, 1.05, 1.05, 1.05], { size: 13, rowH: 0.42 });
  card(s, MX + 8.2, 1.3, 3.9, 5.0, HEX.mint1);
  s.addText('Product KPIs (targets)', { x: MX + 8.45, y: 1.45, w: 3.4, h: 0.4, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  bullets(s, ['First dream + plan within 24 h: ≥ 60%', 'First next move in 7 days: ≥ 40%', 'Weekly active: ≥ 45% of paying', 'Plan shared on WhatsApp: ≥ 15%/yr', 'NPS ≥ 40 (aim 50)', 'AI answers correct in human review: ≥ 97%'], MX + 8.45, 1.95, 3.45, 4.2, 14);

  // 28 Scenarios
  s = slide('CONTENT', 'Bear, Base, Bull — and what we do if Bear happens', 'Financials');
  const sc = (k, f) => ['1', '2', '3'].map(i => f(S[i][k]));
  table(s, [['', 'Bear', 'Base', 'Bull'], ['What changes', '−40% members, renewals −10 pts, CAC +25%', '—', '+40% members, renewals +8 pts, CAC −10%'], ['Paying users, Mar 2032', ...sc('users5', inr)], ['ARR, Mar 2032', ...sc('arr5', cr)], ['Revenue FY31-32', ...sc('rev5', cr)], ['Cash-flow positive', ...sc('cfp', v => v)], ['Lowest cash after seed', ...sc('lowpost', v => (v < 0 ? '−' : '') + '₹' + Math.abs(v / 100).toFixed(2) + ' Cr')], ['Pre-seed multiple, 6x ARR 2032', ...sc('pmult', v => v.toFixed(1) + 'x')]], MX, 1.3, 7.9, [2.5, 1.8, 1.8, 1.8], { size: 13, rowH: 0.5, boldFirst: true });
  card(s, MX + 8.2, 1.3, 3.9, 5.0);
  s.addText('Bear playbook (decided now)', { x: MX + 8.45, y: 1.45, w: 3.4, h: 0.4, fontSize: 16, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
  bullets(s, ['Trigger: 2 quarters < 70% of plan, or first renewals < 35%', 'Freeze non-engineering hires', 'Cut paid spend to channels with payback < 9 months — frees ~₹4.4 Cr in FY30-32 vs a ₹3.5 Cr gap', 'Push yearly + Pro; test a first-year price', 'Raise only from strength'], MX + 8.45, 1.95, 3.45, 4.2, 14);

  // 29 Lean v3 vs v2
  s = slide('CONTENT', 'Lean by design: what we cut from v2', 'Financials');
  table(s, [['Area', 'v2', 'v3'], ['Founder pay', '₹1.5L → ₹3.5L/month', '₹60k → ₹1.2L/month'], ['Founding engineer', '₹24 LPA', '₹18 LPA + ESOP'], ['Laptops', 'MacBook Pro ₹1.85L', 'MacBook Air M4 ₹99,900; Windows for others'], ['Insurance arm', '₹50L ring-fenced + ₹2.25L/mo', 'Removed (commission conflicts with D-76)'], ['Engineering head', '₹42 LPA, month 23', '₹27 LPA lead, month 24'], ['Brand spend', '₹75k → ₹7L/month', '₹40k → ₹3.25L/month'], ['Office', '50-70% on paid desks', '20% year 1 (MAHE IC), 60% later']], MX, 1.3, 7.5, [2.2, 2.4, 2.9], { size: 13, rowH: 0.5, boldFirst: true });
  stat(s, MX + 7.8, 1.3, 2.05, '₹9 Cr', 'total equity (v2 ₹14 Cr)', { h: 1.5, size: 28 });
  stat(s, MX + 10.05, 1.3, 2.05, '₹29 L', 'peak burn/month (v2 ₹64 L)', { h: 1.5, size: 28 });
  stat(s, MX + 7.8, 3.0, 2.05, '₹10.3 Cr', 'deepest loss (v2 ₹18.3 Cr)', { h: 1.5, size: 26 });
  stat(s, MX + 10.05, 3.0, 2.05, '62.4%', 'founders after seed (v2 54%)', { h: 1.5, size: 28, color: HEX.mint });
  s.addText('Harder, not softer: renewals 42-55% (v2 62-74%), monthly churn 9-7% (v2 7-5.5%), employer seats halved. Revenue FY31-32 is ₹13 Cr (v2 ₹21.7 Cr) — a number we can defend in any room.', { x: MX + 7.8, y: 4.7, w: 4.3, h: 1.7, fontSize: 14, color: HEX.ink, isTextBox: true, margin: 0, valign: 'top' });

  // 30 divider deal
  divider('The deal', 'Small cheque, big step-up, clear milestones.', 'The deal');

  // 31 Use of funds
  s = slide('CONTENT', 'Use of the ₹2 crore (Apr 2027 → Jun 2028)', 'The deal');
  const SHORT = ['Team', 'Winning members', 'Cost to serve', 'Tech, office, travel, laptops', 'Compliance, prof. fees, contingency', 'Legal, trademarks, licences'];
  const uses = D.uses.map((u, i) => [SHORT[i], u[1]]);
  s.addChart(pres.charts.DOUGHNUT, [{ name: 'Use of funds', labels: uses.map(u => u[0]), values: uses.map(u => Math.round(u[1] / 1e5)) }], { ...chartBase, x: MX, y: 1.25, w: 6.2, h: 5.2, holeSize: 55, chartColors: [HEX.pine, HEX.mint, '3FA991', HEX.amber, '83DEC7', 'B9C7C3'], showPercent: true, showLegend: true, legendPos: 'r', dataLabelColor: HEX.white, legendFontSize: 12 });
  table(s, [['Item', '₹ lakh'], ...uses.map(u => [u[0], (u[1] / 1e5).toFixed(1)]), ['Less: collected from members', '(57.4)'], ['RIA deposit kept aside', '10.0'], ['Cash left when the seed lands', '50.4'], [{ text: 'Total = pre-seed', options: { bold: true } }, { text: '200.0', options: { bold: true } }]], MX + 6.5, 1.3, 5.6, [4.3, 1.3], { size: 13, rowH: 0.42 });

  // 32 Milestones
  s = slide('CONTENT', 'What the money buys, month by month', 'The deal');
  const ms = [['Jul 2027', 'Principal Officer hired; SEBI RIA filed'], ['Dec 2027', 'SEBI RIA granted — the licence moat'], ['Jan-Jul 2028', 'First full tax season on NeoDreams'], ['Apr-Jun 2028', 'First yearly renewals — the seed metric'], ['Jul 2028 · seed', '≈ 4,200 paying, ≈ ₹80 L ARR, 2+ employer pilots'], ['Mar 2030', '≈ 24,000 paying, ₹4.4 Cr ARR, AA bank sync'], ['Sep 2031', 'Operating cash flow positive'], ['Mar 2032', '≈ 85,000 paying, ₹15.9 Cr ARR, 30 people']];
  s.addShape(pres.shapes.LINE, { x: MX + 0.3, y: 3.55, w: 11.5, h: 0, line: { color: HEX.mint, width: 3 } });
  for (let i = 0; i < 8; i++) {
    const x = MX + i * 1.51, up = i % 2 === 0;
    s.addShape(pres.shapes.OVAL, { x: x + 0.55, y: 3.4, w: 0.3, h: 0.3, fill: { color: i === 4 ? HEX.amber : HEX.pine }, line: { color: HEX.white } });
    card(s, x, up ? 1.35 : 3.95, 1.42, 1.9, i === 4 ? 'FDF1DE' : HEX.tint);
    s.addText(ms[i][0], { x: x + 0.1, y: (up ? 1.35 : 3.95) + 0.1, w: 1.25, h: 0.5, fontSize: 13, bold: true, color: HEX.pine, isTextBox: true, margin: 0, valign: 'top' });
    s.addText(ms[i][1], { x: x + 0.1, y: (up ? 1.35 : 3.95) + 0.6, w: 1.25, h: 1.25, fontSize: 12, color: HEX.ink, isTextBox: true, margin: 0, valign: 'top' });
  }
  s.addText('Seed gates (Jul 2028): RIA granted · 4,000+ paying · first renewals ≥ 40% · ~₹80 L ARR · 2 employer pilots → ₹7 Cr at ₹32 Cr pre-money.', { x: MX, y: 6.1, w: 12.1, h: 0.5, fontSize: 14, italic: true, color: HEX.pine, isTextBox: true, margin: 0 });

  // 33 Cap table
  s = slide('CONTENT', 'Cap table: the founder keeps control through the seed', 'The deal');
  table(s, [['Holder', 'Today', 'After pre-seed', 'After seed', 'After Series A*'], ['Yash Saini', '99.0%', '81.8%', '61.8%', '47.0%'], ['Dayanand Saini', '1.0%', '0.8%', '0.6%', '0.5%'], ['ESOP pool', '—', '2.0%', '8.0%', '10.0%'], ['Pre-seed (iSAFE)', '—', '15.4%', '11.6%', '8.8%'], ['Seed investors', '—', '—', '17.9%', '13.7%'], ['Series A investors*', '—', '—', '—', '20.0%'], [{ text: 'Post-money value', options: { bold: true } }, '', '₹13 Cr', '₹39 Cr', '₹200 Cr']], MX, 1.3, 7.6, [2.4, 1.1, 1.4, 1.3, 1.4], { size: 14, rowH: 0.5, boldFirst: true });
  s.addChart(pres.charts.DOUGHNUT, [{ name: 'After seed', labels: ['Founders', 'Seed', 'Pre-seed', 'ESOP'], values: [62.4, 17.9, 11.6, 8.0] }], { ...chartBase, x: MX + 7.9, y: 1.2, w: 4.2, h: 4.4, holeSize: 55, chartColors: [HEX.pine, HEX.amber, HEX.mint, '83DEC7'], showPercent: true, showLegend: true, legendPos: 'b', dataLabelColor: HEX.white, showTitle: true, title: 'Ownership after the seed' });
  s.addText('*Series A is an option, not a need: ₹40 Cr at ₹160 Cr pre-money once cash flow is positive. Term-sheet positions: 1x non-participating preference, broad-based anti-dilution, founder board majority until Series A.', { x: MX, y: 5.5, w: 12.1, h: 0.9, fontSize: 13, color: HEX.grey, isTextBox: true, margin: 0 });

  // 34 Returns
  s = slide('CONTENT', 'What a ₹10 lakh pre-seed cheque can become', 'The deal');
  const rets = [['₹22.7 L', '2.3x', 'at the seed price, Jul 2028'], ['₹42 L', '4.2x', 'exit Mar 2032 at 6x ARR (₹96 Cr)'], ['₹1.09 Cr', '10.9x', 'exit Mar 2035 at 6x ARR (₹290 Cr) · 35% IRR'], ['₹3.2 Cr', '32x', 'Bull: Mar 2035 at 10x ARR (₹854 Cr)']];
  for (let i = 0; i < 4; i++) {
    const x = MX + i * 3.05;
    card(s, x, 1.35, 2.85, 2.6, i === 2 ? HEX.pine : HEX.tint);
    s.addText(rets[i][1], { x: x + 0.2, y: 1.5, w: 2.45, h: 0.8, fontSize: 40, bold: true, color: i === 2 ? HEX.mint4 : HEX.mint, fontFace: 'Cambria', isTextBox: true, margin: 0 });
    s.addText(rets[i][0], { x: x + 0.2, y: 2.3, w: 2.45, h: 0.45, fontSize: 18, bold: true, color: i === 2 ? HEX.white : HEX.pine, isTextBox: true, margin: 0 });
    s.addText(rets[i][2], { x: x + 0.2, y: 2.8, w: 2.45, h: 1.0, fontSize: 13, color: i === 2 ? HEX.mint1 : HEX.ink, isTextBox: true, margin: 0, valign: 'top' });
  }
  table(s, [['Why these multiples are cautious', 'Revenue multiple'], ['Groww at IPO, Nov 2025 (≈ ₹62,000 Cr on FY25 revenue ₹3,902 Cr)', '≈ 16x'], ['INDmoney last round, 2022 (~$650M) vs FY25 operating revenue ₹164 Cr', '≈ 33x'], ['CRED bought Kuvera (3 lakh+ users), 2024', 'strategic exit'], [{ text: 'Our assumptions (low / base / high)', options: { bold: true } }, { text: '3x / 6x / 10x ARR', options: { bold: true } }]], MX, 4.25, 12.1, [9.3, 2.8], { size: 13, rowH: 0.38 });
  src(s, 'Model, Returns sheet; Groww RHP; Entrackr (INDmoney FY25); TechCrunch (Kuvera). Illustrations, not promises; Mar 2035 assumes slowing growth and a 15% Series B');

  // 35 Moat
  s = slide('CONTENT', 'Moat: what is hard to copy', 'The deal');
  const moat = [['shield', 'Licence', 'SEBI RIA + qualified Principal Officer. Commission-earning apps can’t advise the same client the same way'], ['lock', 'Data that compounds', 'Each member’s consented history makes their plan better and leaving costly'], ['mic', 'Language + voice', 'English, Hindi, Hinglish voice tuned for money words — the Hindi belt is under-served'], ['hand', 'Trust position', '“No commissions, ever” — a promise distributors cannot make'], ['calculator', 'Engine depth', 'Full ITR across every head, set-off/carry-forward, dream planner, ~3,000 checks'], ['link', 'Built-in loops', 'WhatsApp plan share, employer seats, campus plans live in the product']];
  for (let i = 0; i < 6; i++) {
    const x = MX + (i % 3) * 4.07, y = 1.35 + Math.floor(i / 3) * 2.55;
    card(s, x, y, 3.87, 2.35);
    s.addImage({ data: await glyph(moat[i][0]), x: x + 0.25, y: y + 0.25, w: 0.6, h: 0.6 });
    s.addText(moat[i][1], { x: x + 1.0, y: y + 0.3, w: 2.7, h: 0.5, fontSize: 17, bold: true, color: HEX.pine, isTextBox: true, margin: 0 });
    s.addText(moat[i][2], { x: x + 0.25, y: y + 1.0, w: 3.4, h: 1.25, fontSize: 14, color: HEX.ink, isTextBox: true, margin: 0, valign: 'top' });
  }

  // 36 Competition
  s = slide('CONTENT', 'Others track or sell. We tell you what to do next', 'The deal');
  table(s, [['Who', 'What', 'How they earn', 'Why members pick us'], ['PowerUp Money', 'MF advice (RIA), ₹999/yr; 1 lakh+ paid', 'Subscription', 'Whole life: dreams, tax, insurance; Hindi voice'], ['ET Money Genius', 'Investing guidance, ₹249/month', 'Subscription + MF platform', 'Same price, plus tax, dreams, ITR pack'], ['INDmoney / Groww', 'Investing and broking', 'Broking, distribution', 'No conflict — we earn nothing from what you buy'], ['ClearTax', 'Tax filing, CA from ₹1,299', 'Per filing', 'Year-round, not once a year'], ['FOLO / Jumpp', 'Net-worth tracker / AI banking app', 'Banking, trading', 'Action, not tracking'], ['Human RIA / CA', '₹20-50k/yr plan / ₹1,500-5,000 filing', 'Fees', '10-25x cheaper; we help your CA']], MX, 1.45, 12.1, [2.2, 3.5, 2.6, 3.8], { size: 13, rowH: 0.6, boldFirst: true });
  s.addText('Honest gap: PowerUp is ahead and well funded ($7.1M seed, $12M Series A, $10M in Nov 2026). Our edge is breadth, Hindi/Hinglish voice and a lean plan.', { x: MX, y: 5.9, w: 12.1, h: 0.6, fontSize: 14, italic: true, color: HEX.pine, isTextBox: true, margin: 0 });

  // 37 Risks
  s = slide('CONTENT', 'Risks we know, and our answer to each', 'The deal');
  table(s, [['Risk', 'Our answer', 'Early warning'], ['Renewals below plan', 'Tax-season hook, weekly check-in, yearly default, decided cut list', 'First renewals < 35%'], ['SEBI RIA delayed', 'Experienced PO + consultant; education product still sells', 'Queries beyond 90 days'], ['CAC higher than planned', 'Model already above funnel; half of members free; cut to payback < 9 mo', 'Paid CAC > ₹1,800'], ['Big player copies us', 'They earn commissions; our breadth, voice, data history', 'Free “plan” feature launched'], ['AI gives unsuitable advice', 'Deterministic engines for numbers, weekly human review, PI insurance', 'Any incident'], ['Data breach', 'AES-256, RLS, VAPT twice a year, CERT-In audit, cyber cover', 'High pen-test findings'], ['Seed late', 'Default-alive test passes; start raising Apr 2028', '< 3 term-sheet talks by May'], ['Solo founder', 'Founding engineer with ESOP from month 1; advisory board', '—']], MX, 1.3, 12.1, [2.8, 6.4, 2.9], { size: 13, rowH: 0.52, boldFirst: true });

  // 38 Team
  s = slide('CONTENT', 'Team and hiring plan', 'The deal');
  card(s, MX, 1.3, 4.2, 5.1, HEX.pine);
  s.addText('Yash Saini', { x: MX + 0.3, y: 1.5, w: 3.6, h: 0.55, fontSize: 24, bold: true, color: HEX.white, fontFace: 'Cambria', isTextBox: true, margin: 0 });
  s.addText('Founder & CEO', { x: MX + 0.3, y: 2.05, w: 3.6, h: 0.4, fontSize: 15, color: HEX.mint4, isTextBox: true, margin: 0 });
  bullets(s, ['Built the entire product solo: web, iOS/Android, tax engine, AI, voice', 'Startup is his final-year project (MIT Manipal); MAHE IC incubatee; XElevate Cohort 3', 'Takes ₹60,000/month until the seed', 'Mentors: Upendra Namburi, Ellen van Andel, Dr. Mathew Peter'], MX + 0.3, 2.6, 3.65, 3.7, 14, HEX.white);
  table(s, [['When', 'Role', 'CTC'], ['Month 1', 'Founding senior full-stack engineer', '₹18 LPA + ESOP'], ['Month 4', 'Principal Officer & compliance (SEBI RIA)', '₹14.4 LPA'], ['Month 5', 'Growth & content lead (EN/HI)', '₹9 LPA'], ['Month 7', 'Mobile engineer', '₹13.2 LPA'], ['Month 8', 'Customer success (EN/HI)', '₹3.6 LPA'], ['Month 13', 'Product designer (contract before)', '₹10.8 LPA'], ['After seed', 'Backend/AI, eng lead, 2 engineers, marketer, employer sales, adviser', '₹9.6-27 LPA'], ['Mar 2032', '30 people', '']], MX + 4.5, 1.3, 7.6, [1.4, 4.4, 1.8], { size: 13, rowH: 0.52 });
  s.addText('7 people + 2 interns before the seed · 12 at Mar 2029 · 30 at Mar 2032. Builders get a MacBook Air M4, others a Windows laptop.', { x: MX + 4.5, y: 6.0, w: 7.6, h: 0.5, fontSize: 13, color: HEX.grey, isTextBox: true, margin: 0 });

  // 39 Close
  s = slide('TITLE_DARK', null, 'Close');
  s.addText('Why now', { x: MX, y: 1.75, w: 11, h: 0.8, fontSize: 40, bold: true, color: HEX.white, fontFace: 'Cambria', isTextBox: true, margin: 0 });
  bullets(s, ['The licence must be filed by Jul 2027 to land before the 2028 tax season — money later costs a whole year', 'The same rupee buys ~2.5x more of the company now than at the seed', 'A ₹2 crore round fills with a few cheques; we close first-come once the gates are met', 'You back a product that already exists, with numbers built to survive the Bear case'], MX, 2.7, 11.5, 2.6, 18, HEX.white);
  s.addText([{ text: 'Yash Saini · Founder, NeoDreams', options: { bold: true, breakLine: true } }, { text: 'contact@neodreams.in · neodreams.in' }], { x: MX, y: 5.5, w: 8, h: 0.9, fontSize: 16, color: HEX.mint4, isTextBox: true, margin: 0 });

  // 40-41 Appendix glossary
  const gl = [['MRR / ARR', 'Monthly / yearly recurring revenue; ARR = MRR × 12'], ['ARPU', 'Revenue per paying user per year'], ['Churn / retention', 'Share who stop / keep paying in a period'], ['CAC', 'Cost to win one paying member'], ['LTV', 'Contribution over a member’s whole life'], ['LTV ÷ CAC', 'Rupees back per rupee spent (healthy > 3x)'], ['CAC payback', 'Months to earn back CAC (healthy < 12)'], ['Gross margin', 'Revenue minus direct cost to serve, as %'], ['EBITDA', 'Operating profit before interest, tax, depreciation'], ['Burn / runway', 'Net cash out per month / months the cash lasts'], ['Burn multiple', 'Net burn ÷ net new ARR (great < 1x)'], ['Default alive', 'Reaches profit on cash already raised'], ['TAM / SAM / SOM', 'Whole / serviceable / obtainable market'], ['ICP', 'Ideal customer profile — who we sell to first'], ['VPC / BMC', 'Value Proposition / Business Model Canvas'], ['GTM / funnel', 'Go-to-market plan / steps from seeing us to paying'], ['NPS', '% promoters (9-10) minus % detractors (0-6)'], ['Moat / flywheel', 'What stops copying / a loop where each step feeds the next'], ['iSAFE / CCPS', 'Money now, shares at the next priced round / Indian convertible preference shares'], ['Cap / pre / post-money', 'Max conversion valuation / value before / after new money'], ['ESOP / dilution', 'Shares for the team / your % shrinking as shares are issued'], ['Liquidation preference', 'Investors paid back first in a sale (1x non-participating)'], ['Pro-rata right', 'Right to keep your % in the next round'], ['RIA', 'SEBI Registered Investment Adviser — paid advice, no commissions']];
  for (let p = 0; p < 2; p++) {
    s = slide('CONTENT', p === 0 ? 'Appendix: glossary (1/2)' : 'Appendix: glossary (2/2)', 'Appendix');
    table(s, [['Term', 'Meaning']].concat(gl.slice(p * 12, p * 12 + 12)), MX, 1.3, 12.1, [3.2, 8.9], { size: 14, rowH: 0.4, boldFirst: true });
  }
  // 42 Sources
  s = slide('CONTENT', 'Appendix: sources and files', 'Appendix');
  bullets(s, ['Income Tax Dept via News Karnataka (1 Sep 2026): 7.8 crore ITRs, AY 2026-27', 'AMFI via 5paisa (26 Oct 2026): 6.33 crore unique MF investors; 360 ONE Capital: 23.8 crore demat accounts', 'CAMS “New millennials” report: 54% of new MF investors FY19-23', 'Entrackr (2 Jan 2026): INDmoney FY25 operating revenue ₹164 Cr, cash loss ₹76 Cr', 'Groww RHP (Nov 2025): FY25 revenue ₹3,901.72 Cr, PBT ₹2,463.78 Cr', 'Entrackr / Inc42: PowerUp Money seed $7.1M, Series A $12M (Peak XV), $10M (Nov 2026); 25,000 → 100,000+ paid', 'TechCrunch (Feb 2024): CRED acquires Kuvera', 'RevenueCat State of Subscription Apps 2025 (annual-plan year-1 retention median ~28%, via summary)', 'upGrowth fintech CAC benchmarks (indicative); AZB & Partners on SEBI IA amendments; Google Play and Razorpay fee pages', 'Internal: Vighnesh Tasks 1, 3, 4, 5, 8; NeoDreams pricing survey', 'Files: NeoDreams-Financial-Model-v3.xlsx (21 sheets) · Funding Plan & Unit Economics v3 (doc)'], MX, 1.3, 12.1, 5.0, 16);
  s.addText('Not investment, legal or tax advice. Projections are estimates, not promises.', { x: MX, y: 6.4, w: 12.1, h: 0.35, fontSize: 12, italic: true, color: HEX.grey, isTextBox: true, margin: 0 });

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('wrote', OUT);
})();
