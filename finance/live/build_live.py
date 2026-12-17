import openpyxl, json, sys
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter as L
from openpyxl.comments import Comment

PRE_AMT, PRE_CAP, SEED_AMT, SEED_M, SEED_PRE = 20000000, 130000000, 75000000, 12, 260000000
OUT = sys.argv[1] if len(sys.argv) > 1 else 'NeoDreams-Financial-Model-v3.2.xlsx'
SCEN = int(sys.argv[2]) if len(sys.argv) > 2 else 2
import os as _os2
# ---- LIVE MODEL: every input can be overridden from finance/assumptions.json (see finance/README-LIVE.md) ----
_AP = _os2.environ.get('ASSUMPTIONS') or _os2.path.join(_os2.path.dirname(_os2.path.abspath(__file__)), '..', 'assumptions.json')
OV = json.load(open(_AP)) if _os2.path.exists(_AP) else {}
EFF = {'inputs': {}, 'plans': {}, 'costs': {}, 'drivers': {}, 'market': {}, 'labels': {}}   # every value actually used -> OUT.effective.json
def _ov(section, key, default):
    v = OV.get(section, {}).get(key, default)
    if isinstance(v, dict) and 'value' in v: v = v['value']
    return v
PRE_AMT = _ov('inputs', 'pre_amt', PRE_AMT); PRE_CAP = _ov('inputs', 'pre_cap', PRE_CAP); SEED_AMT = _ov('inputs', 'seed_amt', SEED_AMT)
SEED_M = _ov('inputs', 'seed_month', SEED_M); SEED_PRE = _ov('inputs', 'seed_pre', SEED_PRE)
# v3.2 steps (16 Dec 2026). STEP env var builds the model up one change at a time for the bridge on the 'What changed' sheet:
#   0 = v3.1 as it was · 1 = + Plan gets 5 voice replies a month · 2 = + smaller scratch-card perks (D-100)
#   3 = + Pro share of new members 15% -> 17% (voice taste + Pro nudges) · 4 = + enterprise seat ₹1,190 -> ₹1,540 (Vighnesh Task 2 Part C)
STEP = int(_os2.environ.get('STEP', '4'))   # kept for the v3.2 bridge; the live model reads assumptions.json instead
PLAN_VOICE = 3 if STEP >= 1 else 0            # replies used per Plan member per month (cap 5)
PERKS = [6, 6, 4, 4] if STEP >= 2 else [15, 15, 10, 10]
MIX = (0.68, 0.17, 0.15) if STEP >= 3 else (0.70, 0.15, 0.15)
ENT_PRICE = 1540 if STEP >= 4 else 1190
wb = openpyxl.Workbook()
F = 'Arial'
BLUE = Font(name=F, color='0000FF'); BLK = Font(name=F); BOLD = Font(name=F, bold=True); H1 = Font(name=F, bold=True, size=14)
GRN = Font(name=F, color='008000'); ITAL = Font(name=F, italic=True, color='666666', size=9)
YEL = PatternFill('solid', fgColor='FFFF00'); HDR = PatternFill('solid', fgColor='D9E2DE'); SUB = PatternFill('solid', fgColor='EEF3F1')
RUP = '₹#,##0;(₹#,##0);-'; NUM = '#,##0;(#,##0);-'; PCT = '0.0%;(0.0%);-'; LAKH = '#,##0.0;(#,##0.0);-'
M = 60
FYS = ['FY27-28', 'FY28-29', 'FY29-30', 'FY30-31', 'FY31-32']
MON = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']


def mlabel(m):
    i = (m - 1) % 12
    y = 2027 + (m - 1) // 12 + (1 if i >= 9 else 0)
    return f"{MON[i]} {y}"


def setc(ws, ref, val, font=BLK, fmt=None, fill=None):
    c = ws[ref]; c.value = val; c.font = font
    if fmt: c.number_format = fmt
    if fill: c.fill = fill
    return c


# ---------------- Read me ----------------
rd = wb.active; rd.title = 'Read me'
lines = ["NeoDreams — Financial Model LIVE (auto-updated by sync/sync.py; last build " + __import__("datetime").date.today().isoformat() + ")",
         "Companion to the doc 'NeoDreams — Funding Plan & Unit Economics v3' and the data-room deck. v3.2 = v3.1 + Plan gets 5 voice replies a month, smaller scratch-card perks, a small Pro lift from the voice taste, and an enterprise seat price re-based on Vighnesh's employer benchmarks (D-100/D-101). v3.1, v3 and v2 kept for history. See the 'What changed' sheet.",
         "",
         "How to read it (start at Dashboard)",
         "Dashboard — the ask, the milestones and the ten numbers an investor checks first.",
         "Inputs — every assumption (blue = change me, yellow = key assumption). Scenario switch at the top: 1 Bear · 2 Base · 3 Bull.",
         "Team — every role, start month, monthly CTC (lean 2026 rates), laptop (MacBook Air M4 for builders, Windows for support).",
         "One-time — legal, trademarks, licences, devices, by month.",
         "Licences & capital — each registration, its fees, and money that must be kept aside (ring-fenced).",
         "Monthly — the engine: 60 months, Apr 2027 (month 1, pre-seed money in) to Mar 2032.",
         "Projection — five financial years summed from Monthly (P&L, cash).",
         "KPIs — MRR, ARR, churn, retention, CAC, LTV, payback, burn multiple, gross margin, EBITDA, by year.",
         "Unit economics — what one paying user brings in and costs, per plan.",
         "Funnel & GTM — visitors → sign-ups → paying, by channel, and the CAC each channel implies.",
         "Market — TAM / SAM / SOM, bottom-up, with sources.",
         "Funding — the two rounds, runway, burn, default-alive test, iSAFE terms.",
         "Cap table — ownership after pre-seed, seed, ESOP and an illustrative Series A.",
         "Returns — what each investor gets back at exit, low / base / high.",
         "Scenarios — Bear / Base / Bull results (captured by running the model with each switch value).",
         "Value — rupees and hours a user gets back; value to partners.",
         "Comparables — Indian fintech peers: price, revenue, users, funding, valuation.",
         "Glossary — every metric in plain English and where it lives in this file.",
         "Sources — every outside number, with a link.",
         "",
         "Conventions",
         "Money in ₹ unless a header says ₹ lakh (1 lakh = ₹1,00,000; 1 crore = 100 lakh). Months numbered from Apr 2027 = 1.",
         "'Collections' = money received (yearly plans count when paid) and drives cash. 'Recognised revenue' spreads yearly plans over 12 months and drives the P&L / EBITDA.",
         "App-store fee is taken on the price excluding GST, and GST is still paid by us — a cautious double count.",
         "Not legal, tax or investment advice. Licence fees marked 'approx' must be confirmed with the regulator or a professional."]
for i, t in enumerate(lines, 1):
    setc(rd, f'A{i}', t, H1 if i == 1 else (BOLD if t in ('How to read it (start at Dashboard)', 'Conventions') else BLK))
rd.column_dimensions['A'].width = 150

# ---------------- Inputs ----------------
I = wb.create_sheet('Inputs'); A = {}
I.column_dimensions['A'].width = 4; I.column_dimensions['B'].width = 64
for col in 'CDEFGH': I.column_dimensions[col].width = 14
I.column_dimensions['I'].width = 80
setc(I, 'B1', 'Inputs', H1); setc(I, 'B2', 'Blue = change me · Yellow = key assumption · Black = formula', ITAL)
r = 4


def sec(title):
    global r
    setc(I, f'B{r}', title, BOLD, fill=HDR)
    for c in 'CDEFGHI': I[f'{c}{r}'].fill = HDR
    r += 1


def inp(key, label, val, fmt=NUM, note='', ka=False):
    global r
    if key != 'scen':
        val = _ov('inputs', key, val); EFF['inputs'][key] = val; EFF['labels']['inputs.' + key] = label
    setc(I, f'B{r}', label)
    setc(I, f'C{r}', val, BLUE, fmt, YEL if ka else None)
    if note: setc(I, f'I{r}', note, ITAL)
    A[key] = f"Inputs!$C${r}"; r += 1


sec('0. Scenario switch')
inp('scen', 'Scenario: 1 = Bear · 2 = Base · 3 = Bull', SCEN, NUM, 'Changes new-user growth and renewal rates below. Everything else stays the same.', True)
setc(I, f'B{r}', 'Scenario'); [setc(I, f'{cc}{r}', t, BOLD) for cc, t in zip('CDE', ['Bear', 'Base', 'Bull'])]; r += 1
setc(I, f'B{r}', 'New-user growth multiplier'); [setc(I, f'{cc}{r}', v, BLUE, '0.00') for cc, v in zip('CDE', [0.6, 1.0, 1.4])]
setc(I, f'F{r}', f"=INDEX(C{r}:E{r},1,{A['scen']})", BOLD, '0.00'); setc(I, f'I{r}', 'Bear = 40% fewer new members every month; Bull = 40% more', ITAL)
A['gmul'] = f"Inputs!$F${r}"; r += 1
setc(I, f'B{r}', 'Renewal / churn adjustment (added to renewal rates, percentage points)'); [setc(I, f'{cc}{r}', v, BLUE, PCT) for cc, v in zip('CDE', [-0.10, 0.0, 0.08])]
setc(I, f'F{r}', f"=INDEX(C{r}:E{r},1,{A['scen']})", BOLD, PCT); setc(I, f'I{r}', 'Bear: first renewals 10 points lower and monthly churn 1.5 points higher; Bull the reverse (smaller)', ITAL)
A['radj'] = f"Inputs!$F${r}"; r += 1
setc(I, f'B{r}', 'CAC multiplier'); [setc(I, f'{cc}{r}', v, BLUE, '0.00') for cc, v in zip('CDE', [1.25, 1.0, 0.9])]
setc(I, f'F{r}', f"=INDEX(C{r}:E{r},1,{A['scen']})", BOLD, '0.00'); setc(I, f'I{r}', 'Bear: winning a member costs 25% more', ITAL)
A['cmul'] = f"Inputs!$F${r}"; r += 1

r += 1; sec('A. General')
inp('gst', 'GST on subscriptions', 0.18, PCT, 'Prices shown to users include 18% GST')
inp('ann_share', 'Share of new consumer users choosing a yearly plan', 0.65, PCT, 'v3.1: yearly now saves 37% (Plan) / 30% (Pro) vs monthly, so more pick it (v3: 60%)', True)
inp('store_share', 'Share of consumer payments made inside the iOS / Android apps', 0.45, PCT, 'Daisy is phone-first; the rest pay on the web. Store billing must be built before store launch (CLAUDE §6)', True)
inp('store_from', 'App-store payments start in month #', 3, NUM, 'Apps live in the stores ~Jun 2027')
inp('store_fee', 'App-store fee — first 12 months of a subscription (% of price ex-GST)', 0.30, PCT, 'v3.1 cautious: Apple standard 30% in year 1. (Google Play subscriptions and Apple Small Business Program are 15% from day 1, so the real fee may be lower)', True)
inp('store_fee2', 'App-store fee — after 12 months (renewals)', 0.15, PCT, 'Apple 15% after a subscriber’s first year; Google Play 15% on subscriptions')
inp('web_fee', 'Web payment fee incl. GST on the fee', 0.0353, PCT, 'Razorpay 2% + 0.99% subscriptions add-on, +18% GST on the fee')
inp('onboard', 'One-time onboarding cost per new paying user (₹)', 60, RUP, 'RIA client agreement: Aadhaar e-sign ~₹20-25 + KYC/KRA check ~₹25 + welcome messages')
inp('oncost', 'Employer on-costs on salaries', 0.10, PCT, 'Employer PF, gratuity provision, group health cover')
inp('raise', 'Yearly salary increase each April', 0.08, PCT, 'India 2026 salary-increase surveys cluster at ~9%; startups with ESOPs run slightly lower')
inp('floor', 'Months of burn kept as a cash safety floor', 3, NUM, 'The raise is sized so cash never falls below this')
inp('ca_flag', 'Include the insurance arm (IRDAI corporate agent subsidiary)? 1 = yes', 0, NUM, 'v3: OUT of the plan (was in v2). Earns commission, which D-76 rules out; saves ₹50L ring-fenced + ₹2.25L/month. Switch to 1 to see its cost.', True)
inp('ca_month', 'Insurance arm starts in month #', 37, NUM, 'Apr 2030, after the seed, only if the board and counsel approve')
inp('ca_capital', 'Insurance arm equity capital & net worth to keep (₹)', 5000000, RUP, 'IRDAI: an exclusive corporate agent must hold ₹50 lakh equity capital and net worth at all times')
inp('ca_po', 'Insurance arm running cost (₹ / month)', 225000, RUP, 'Exclusive Principal Officer ₹1.25L + ops/tech ₹0.6L + PI insurance & compliance ₹0.4L')
inp('ria_dep', 'SEBI RIA deposit, lien-marked (₹)', 1000000, RUP, 'Tiers by client count: ≤150 ₹1L · 151-300 ₹2L · 301-1,000 ₹5L · 1,001+ ₹10L. We plan for 1,001+')
inp('ria_month', 'RIA registration granted in month #', 8, NUM, 'Nov 2027: Principal Officer hired in month 3, apply Jun 2027; SEBI review ~3-5 months')

r += 1; sec('B. Plans (prices incl. GST, as shown in the app)')
setc(I, f'B{r}', 'Plan', BOLD)
for c, t in zip('CDEFG', ['Yearly ₹', 'Monthly ₹', 'Mix of new', 'Running cost ₹/yr', 'AI part ₹/yr']): setc(I, f'{c}{r}', t, BOLD)
r += 1
pr = {}
for key, name, y, mo, mix in [('plan', 'Plan (5 voice replies)', 2268, 299, MIX[0]), ('pro', 'Pro (voice)', 4200, 499, MIX[1]), ('stu', 'Student', 799, 100, MIX[2])]:
    _p = OV.get('plans', {}).get(key, {}); y = _p.get('yearly', y); mo = _p.get('monthly', mo); mix = _p.get('mix', mix)
    EFF['plans'][key] = {'yearly': y, 'monthly': mo, 'mix': mix}; EFF['labels']['plans.' + key] = name
    setc(I, f'B{r}', name); setc(I, f'C{r}', y, BLUE, RUP); setc(I, f'D{r}', mo, BLUE, RUP); setc(I, f'E{r}', mix, BLUE, PCT)
    pr[key] = r; r += 1
setc(I, f'B{r}', 'Blended (by mix)', BOLD)
for c, fmt in zip('CDFG', [RUP, RUP, RUP, RUP]):
    setc(I, f'{c}{r}', f"=SUMPRODUCT({c}{pr['plan']}:{c}{pr['stu']},$E${pr['plan']}:$E${pr['stu']})", BLK, fmt)
setc(I, f'E{r}', f"=SUM(E{pr['plan']}:E{pr['stu']})", BLK, PCT)
A['blend_y'] = f"Inputs!$C${r}"; A['blend_m'] = f"Inputs!$D${r}"; A['blend_run'] = f"Inputs!$F${r}"; A['blend_ai'] = f"Inputs!$G${r}"; r += 1
setc(I, f'I{pr["plan"]}', 'v3.1: ₹299/month (shown as ₹350 → ₹299 launch price) or ₹189/month billed yearly = ₹2,268', ITAL)
setc(I, f'I{pr["pro"]}', 'v3.1: ₹499/month or ₹350/month billed yearly = ₹4,200', ITAL)
setc(I, f'I{pr["stu"]}', 'Unchanged', ITAL)
inp('price_conv', 'Conversion effect of the v3.1 price rise (1.00 = no effect)', 0.85, '0.00', 'Prices rose ~13-27%: we assume 15% fewer people buy from the same traffic. Applied to new members AND to paid CAC (same spend, fewer buyers)', True)
inp('ent_price', 'Enterprise seat price (₹ / year, ex-GST)', ENT_PRICE, RUP, 'v3.2: ~20% below Plan yearly ex-GST (₹1,922). Vighnesh Task 2 Part C benchmarks: employer perks sell at ₹1,740 (Onsurity) to ₹3,999 (Ethika) per employee per year ex-GST; test ₹1,540-₹1,999 in pilots. Paid by NEFT/invoice, so no gateway fee', True)
inp('ent_churn', 'Enterprise seat churn (yearly)', 0.15, PCT)
inp('ent_sales', 'Sales cost per enterprise seat won (₹)', 300, RUP, 'Pilot + sales effort, spread per seat')

r += 1; sec('C. Running cost per paying user (₹) — what one user costs us to serve')
setc(I, f'B{r}', 'Cost line', BOLD)
for c, t in zip('CDEF', ['Plan', 'Pro', 'Student', 'Enterprise']): setc(I, f'{c}{r}', t, BOLD)
r += 1
cost_lines = [
    ('chats', 'Ask Neo chat answers per month', [30, 80, 25, 30], NUM, 'Caps: Plan 60 · Pro 1,000 · Student 40'),
    ('chatc', 'Cost per chat answer (₹)', [0.15, 0.15, 0.15, 0.15], '0.00', 'Sonnet 5.5 with prompt caching; ₹0.05-0.30 measured range'),
    ('docs', 'AI document reads per month', [8, 15, 4, 8], NUM, 'Caps: Plan 20 · Pro 100 · Student 5'),
    ('docc', 'Cost per AI document read (₹)', [0.6, 0.6, 0.6, 0.6], '0.00'),
    ('voice', 'Voice replies per month', [PLAN_VOICE, 45, 0, 0], NUM, 'v3.2: Plan gets 5 a month (D-100) — we assume 3 used on average; Pro fair-use cap 200; Student and Enterprise none'),
    ('voicec', 'Cost per voice reply (₹)', [0.75, 0.75, 0.75, 0.75], '0.00', 'All-Sarvam ≈ ₹0.7 (D-81)'),
    ('data', 'Data partners: AA fetches, CAS, broker APIs (₹ / yr)', [60, 200, 30, 60], RUP, 'Sahamati AA ₹5.88-9.60 per account fetch + TSP fee; Pro = monthly auto-sync of ~2 accounts'),
    ('host', 'Hosting, database, storage, email (₹ / yr)', [70, 90, 60, 70], RUP),
    ('supp', 'Customer support tools & tickets (₹ / yr)', [50, 70, 40, 60], RUP, 'Helpdesk + WhatsApp support; people are on the Team sheet'),
    ('msg', 'WhatsApp / SMS / push messages (₹ / yr)', [30, 30, 20, 30], RUP, 'Utility WhatsApp ~₹0.12-0.15 per message: check-in + alerts'),
    ('perks', 'Rewards perks given away (₹ / yr)', PERKS, RUP, 'v3.2: perks cut to +1/+2 AI reads, +3/+5 questions, Pro 1 day (D-100); was ₹15/₹10'),
    ('ria', 'RIA record-keeping & compliance per client (₹ / yr)', [20, 20, 20, 10], RUP, 'Advice records, annual audit share'),
]
cl = {}
for key, label, vals, fmt, *note in cost_lines:
    vals = _ov('costs', key, vals); EFF['costs'][key] = vals; EFF['labels']['costs.' + key] = label + ' [Plan, Pro, Student, Enterprise]'
    setc(I, f'B{r}', label)
    for c, v in zip('CDEF', vals): setc(I, f'{c}{r}', v, BLUE, fmt)
    if note: setc(I, f'I{r}', note[0], ITAL)
    cl[key] = r; r += 1
setc(I, f'B{r}', 'Total running cost per user per year (₹)', BOLD)
for c in 'CDEF':
    f = (f"=({c}{cl['chats']}*{c}{cl['chatc']}+{c}{cl['docs']}*{c}{cl['docc']}+{c}{cl['voice']}*{c}{cl['voicec']})*12"
         f"+{c}{cl['data']}+{c}{cl['host']}+{c}{cl['supp']}+{c}{cl['msg']}+{c}{cl['perks']}+{c}{cl['ria']}")
    setc(I, f'{c}{r}', f, BOLD, RUP)
run_row = r; r += 1
setc(I, f'B{r}', '  …of which AI: chat, document reads, voice (₹ / yr) — falls with the AI cost index', BLK)
for c in 'CDEF':
    setc(I, f'{c}{r}', f"=({c}{cl['chats']}*{c}{cl['chatc']}+{c}{cl['docs']}*{c}{cl['docc']}+{c}{cl['voice']}*{c}{cl['voicec']})*12", BLK, RUP)
ai_row = r; r += 1
for key, col in [('plan', 'C'), ('pro', 'D'), ('stu', 'E')]:
    setc(I, f"F{pr[key]}", f"={col}{run_row}", BLK, RUP)
    setc(I, f"G{pr[key]}", f"={col}{ai_row}", BLK, RUP)
A['ent_run'] = f"Inputs!$F${run_row}"; A['ent_ai'] = f"Inputs!$F${ai_row}"

r += 1; sec('D. Drivers by financial year')
setc(I, f'B{r}', 'Driver', BOLD)
for c, t in zip('CDEFG', FYS): setc(I, f'{c}{r}', t, BOLD)
r += 1
fy_drivers = [
    ('nu_s', 'New consumer paying users per month — first month of the year', [60, 560, 1300, 2250, 3200], NUM, 'Before the price effect and scenario multiplier. Linear ramp. v3.1 starts earlier: RIA in month 8, seed in month 12', True),
    ('nu_e', 'New consumer paying users per month — last month of the year', [480, 1200, 2150, 3100, 4100], NUM, 'Before the price effect and scenario multiplier. Funnel & GTM sheet shows the traffic this needs', True),
    ('ren1', 'First renewal of a yearly plan (renews after year 1)', [0.42, 0.45, 0.50, 0.52, 0.55], PCT, 'RevenueCat 2025: median year-1 renewal of annual plans ~28% across ALL app types. Money apps with a tax season and a weekly check-in should beat the median; we plan 42-55%, not v2\'s 62-74%', True),
    ('ren2', 'Second and later renewals', [0.65, 0.68, 0.70, 0.72, 0.72], PCT, 'People who renew once tend to stay; still below v2', True),
    ('mchurn', 'Monthly-plan churn per month', [0.09, 0.085, 0.08, 0.075, 0.07], PCT, '≈ 68% → 58% of monthly members lost each year (v2 assumed 7% → 5.5%)', True),
    ('paid_cac', 'Paid-channel cost per new paying user (₹)', [1300, 1400, 1500, 1600, 1700], RUP, 'Meta/Google installs ~₹80-150 each × 8-10% install-to-paid → ₹1,000-1,900 (Funnel sheet). Rises as cheap audiences run out', True),
    ('organic', 'Share of new users from free channels (referral, content, employer, campus, WhatsApp share)', [0.50, 0.45, 0.45, 0.47, 0.50], PCT, 'Waitlist + survey list + founder content carry year 1; referral (WhatsApp plan share), employer and campus channels grow with the base', True),
    ('ent_add', 'Enterprise seats added in the year', [0, 800, 4000, 10000, 18000], NUM, 'Employer pilots from FY28-29 (D-73 employer package); v2 had 1,500 → 35,000'),
    ('brand', 'Brand, content & community (₹ / month)', [50000, 110000, 170000, 250000, 325000], RUP, 'Beyond CAC: founder content, Hindi content, campus, PR. v2: ₹75k → ₹7L'),
    ('tech', 'Base tech & tools (₹ / month)', [30000, 55000, 90000, 150000, 220000], RUP, 'Railway/Supabase/Vercel base, monitoring, AI evals, EAS builds; startup credits used in year 1'),
    ('tools', 'Software seats per employee (₹ / month)', [2500, 2500, 2700, 2900, 3100], RUP, 'Google Workspace, GitHub, Figma, Notion, Slack, Sentry (startup programmes)'),
    ('office', 'Co-working per desk (₹ / month)', [7000, 7500, 8000, 8500, 9000], RUP, 'Tier-2 / incubator desks; remote-first'),
    ('office_sh', 'Share of team using a paid desk', [0.2, 0.35, 0.5, 0.6, 0.6], PCT, 'Year 1 uses the MAHE Innovation Centre workspace offered to incubatees'),
    ('prof', 'Professional services (₹ / month)', [35000, 50000, 75000, 110000, 150000], RUP, 'CA bookkeeping & payroll, company secretary, legal retainer'),
    ('comp', 'Compliance, audits & certifications (₹ / year)', [400000, 700000, 1000000, 1200000, 1400000], RUP, 'Statutory audit, SEBI RIA annual audit, VAPT, DPDP review, store accounts; ISO 27001 from FY29-30'),
    ('ins', 'Business insurance (₹ / year)', [150000, 250000, 400000, 550000, 700000], RUP, 'Cyber, professional indemnity for advice, D&O (D&O from the seed)'),
    ('travel', 'Travel, events & meetups (₹ / month)', [25000, 50000, 90000, 150000, 220000], RUP),
    ('aidx', 'AI cost index (1.00 = today\'s price per answer)', [1.0, 0.85, 0.72, 0.62, 0.55], '0.00', 'LLM price per token has fallen sharply every year since 2023; we assume only ~13% a year. Hosting/data/support costs are NOT reduced', True),
    ('pidx', 'List price index (1.00 = today; one 5% rise in Apr 2030)', [1.0, 1.0, 1.0, 1.05, 1.05], '0.00', 'v3.1: smaller rise (v3: 10%) because prices already went up in Dec 2026', True),
    ('cont', 'Contingency on fixed costs (stage-based)', [0.15, 0.12, 0.10, 0.08, 0.08], PCT, 'v3.1: 15% pre-seed (licence, hiring and launch unknowns) → 12% → 10% → 8% once the business is predictable (v3: flat 8%)', True),
    ('recruit', 'Recruitment cost per hire (₹)', [25000, 35000, 45000, 50000, 50000], RUP, 'Job boards, campus, assignments, referral bonus'),
]
D = {}
for item in fy_drivers:
    key, label, vals, fmt = item[:4]
    vals = _ov('drivers', key, vals); EFF['drivers'][key] = vals; EFF['labels']['drivers.' + key] = label + ' [FY27-28 … FY31-32]'
    note = item[4] if len(item) > 4 else ''
    ka = item[5] if len(item) > 5 else False
    setc(I, f'B{r}', label)
    for c, v in zip('CDEFG', vals): setc(I, f'{c}{r}', v, BLUE, fmt, YEL if ka else None)
    if note: setc(I, f'I{r}', note, ITAL)
    D[key] = r; r += 1
setc(I, f'B{r}', 'Blended CAC = paid CAC × paid share × scenario ÷ price effect (₹) — formula', BOLD)
for cc in 'CDEFG':
    setc(I, f'{cc}{r}', f"={cc}{D['paid_cac']}*(1-{cc}{D['organic']})*{A['cmul']}/{A['price_conv']}", BOLD, RUP)
setc(I, f'I{r}', 'What one new paying member costs on average across all channels', ITAL)
D['cac'] = r; r += 1

r += 1; sec('E. Funding inputs')
inp('pre_amt', 'Pre-seed raised on iSAFE (₹)', PRE_AMT, RUP, 'Sized on the Funding sheet: burn to the seed + 3-month floor + RIA deposit, with the default-alive test passing', True)
inp('pre_cap', 'Pre-seed iSAFE valuation cap, post-money (₹)', PRE_CAP, RUP, 'Most the pre-seed can own = amount ÷ cap', True)
inp('pre_disc', 'Pre-seed iSAFE discount to the seed price', 0.20, PCT, 'Standard 15-25%; the cap normally binds first')
inp('seed_amt', 'Seed round raised (₹)', SEED_AMT, RUP, 'Priced round (CCPS). Sized on the Funding sheet: reaches cash-flow positive with a 3-month floor in the Base case', True)
inp('seed_month', 'Seed money arrives in month #', SEED_M, NUM, 'v3.1: right after the licence and launch — RIA granted month 8, seed closes ~4 months later with early paying members and monthly-cohort retention (no yearly renewals yet)', True)
inp('seed_pre', 'Seed pre-money valuation (₹)', SEED_PRE, RUP, 'Earlier seed = less data = a lower price than v3’s ₹32 Cr; still a step-up on the pre-seed cap', True)
inp('pool', 'ESOP pool created at the seed (% after the round)', 0.08, PCT, 'Covers the senior hires; topped up at Series A')
inp('pre_pool', 'ESOP reserved at pre-seed for the first two hires (% of company)', 0.02, PCT, 'Founding engineer 1-1.5%, Principal Officer 0.25-0.5%; vests over 4 years with a 1-year cliff')
I.freeze_panes = 'C4'

# ---------------- Team ----------------
T = wb.create_sheet('Team')
T.column_dimensions['A'].width = 46
for c, w in zip('BCDEFG', [8, 8, 13, 7, 9, 13]): T.column_dimensions[c].width = w
setc(T, 'A1', 'Team — roles, lean salaries (monthly CTC) and laptops (MacBook Air M4 for builders, Windows for others)', H1)
setc(T, 'A2', 'Grid = monthly cost incl. employer on-costs and yearly raises. Founder pay steps up only when the seed lands (linked to Inputs). Hover a role for notes.', ITAL)
for j, h in enumerate(['Role', 'Start #', 'End #', 'CTC ₹/month', 'Count', 'Raise? 1/0', 'Laptop ₹ each']):
    setc(T, f'{L(j + 1)}4', h, BOLD, fill=HDR)
G0 = 9
for m in range(1, M + 1):
    setc(T, f'{L(G0 + m - 1)}3', m, BOLD); setc(T, f'{L(G0 + m - 1)}4', mlabel(m), BOLD, fill=HDR)
    T.column_dimensions[L(G0 + m - 1)].width = 11
AIR = 99900; WIN = 55000
roles = [
    ('Founder & CEO — Yash (until the seed)', 1, 17, 60000, 1, 0, 0, '₹7.2 LPA. Below every full-time engineer; shows investors the money goes into the product'),
    ('Founder & CEO — after the seed', 18, 60, 120000, 1, 0, 0, '₹14.4 LPA, still below the senior engineer. Any later change is a board decision, not in this plan'),
    ('Founding senior full-stack engineer', 1, 60, 150000, 1, 1, AIR, '₹18 LPA, 4-6 yrs, Next.js/Node/Postgres/AI + 1-1.5% ESOP. MacBook Air M4 16GB (₹99,900 launch price)'),
    ('Principal Officer & compliance (SEBI RIA)', 3, 60, 120000, 1, 1, WIN, '₹14.4 LPA; NISM X-A/X-B + qualification & experience per IA Regulations. Needed before we can apply (Jun 2027)'),
    ('Growth & content lead (EN/HI)', 5, 60, 75000, 1, 1, WIN, '₹9 LPA; Hindi + English content, campus, community, WhatsApp'),
    ('Mobile engineer (React Native / Expo)', 7, 60, 110000, 1, 1, AIR, '₹13.2 LPA, 2-4 yrs'),
    ('Product designer — contract', 3, 12, 45000, 1, 0, 0, 'Freelance, ~10 days a month, own laptop'),
    ('Product designer — full-time', 13, 60, 90000, 1, 1, AIR, '₹10.8 LPA'),
    ('Customer success (EN/HI)', 8, 60, 30000, 1, 1, WIN, '₹3.6 LPA; tier-2 city, remote'),
    ('Research & content interns', 1, 18, 12000, 2, 0, 0, 'Stipend each; own laptops (Vighnesh is on ₹8-10k today)'),
    ('Backend & AI engineer', 13, 60, 140000, 1, 1, AIR, '₹16.8 LPA; LLM evals, data pipelines, AA integration — first seed hire'),
    ('Customer success #2', 13, 60, 30000, 1, 1, WIN, ''),
    ('Performance marketer', 14, 60, 80000, 1, 1, WIN, '₹9.6 LPA; paid social, ASO, referral loops'),
    ('Partnerships & employer sales manager', 16, 60, 100000, 1, 1, WIN, '₹12 LPA; incentives sit in sales cost'),
    ('Engineering lead', 22, 60, 225000, 1, 1, AIR, '₹27 LPA, 8+ yrs (v2 planned a ₹42 LPA head of engineering)'),
    ('Engineers (seed hires)', 24, 60, 130000, 2, 1, AIR, '₹15.6 LPA each'),
    ('Data analyst', 30, 60, 80000, 1, 1, AIR, ''),
    ('Customer success (seed hires)', 24, 60, 32000, 2, 1, WIN, ''),
    ('Investment adviser (person associated, NISM)', 26, 60, 90000, 1, 1, WIN, 'Reviews AI advice; human escalations'),
    ('QA & security engineer', 32, 60, 110000, 1, 1, AIR, ''),
    ('Finance & operations manager', 33, 60, 80000, 1, 1, WIN, 'Until then: outsourced CA bookkeeping (Professional services)'),
    ('Engineer (Y4)', 37, 60, 140000, 1, 1, AIR, ''),
    ('Customer success (Y4)', 37, 60, 35000, 2, 1, WIN, ''),
    ('Product manager', 42, 60, 160000, 1, 1, AIR, ''),
    ('Enterprise sales (Y4)', 40, 60, 100000, 1, 1, WIN, ''),
    ('Engineer (Y5)', 49, 60, 150000, 1, 1, AIR, ''),
    ('Customer success (Y5)', 49, 60, 36000, 2, 1, WIN, ''),
    ('Investment adviser (Y5)', 49, 60, 100000, 1, 1, WIN, ''),
    ('Regional-language content (Y5)', 49, 60, 65000, 1, 1, WIN, ''),
]
r0 = 5
for i, (name, s, e, ctc, cnt, rf, lap, note) in enumerate(roles):
    rr = r0 + i
    setc(T, f'A{rr}', name); setc(T, f'B{rr}', s, BLUE); setc(T, f'C{rr}', e, BLUE); setc(T, f'D{rr}', ctc, BLUE, RUP)
    setc(T, f'E{rr}', cnt, BLUE); setc(T, f'F{rr}', rf, BLUE); setc(T, f'G{rr}', lap, BLUE, RUP)
    if note: T[f'A{rr}'].comment = Comment(note, 'model')
    for m in range(1, M + 1):
        col = L(G0 + m - 1)
        f = (f"=IF(AND({col}$3>=$B{rr},{col}$3<=$C{rr}),$D{rr}*$E{rr}*(1+{A['raise']}*$F{rr})^(INT(({col}$3-1)/12)-INT(($B{rr}-1)/12))*(1+{A['oncost']}),0)")
        setc(T, f'{col}{rr}', f, BLK, NUM)
rl = r0 + len(roles) - 1
setc(T, f'C{r0}', f"={A['seed_month']}-1", GRN); setc(T, f'B{r0 + 1}', f"={A['seed_month']}", GRN)
tot = rl + 2
for k, t in enumerate(['Team cost per month (₹)', 'Headcount (people, excl. interns)', 'New hires this month', 'Laptops bought this month (₹)']):
    setc(T, f'A{tot + k}', t, BOLD)
for m in range(1, M + 1):
    col = L(G0 + m - 1)
    setc(T, f'{col}{tot}', f"=SUM({col}{r0}:{col}{rl})", BOLD, NUM)
    setc(T, f'{col}{tot + 1}', f"=SUMPRODUCT(($B${r0}:$B${rl}<={col}$3)*($C${r0}:$C${rl}>={col}$3)*($D${r0}:$D${rl}>20000)*$E${r0}:$E${rl})", BLK, NUM)
    setc(T, f'{col}{tot + 2}', f"=SUMPRODUCT(($B${r0}:$B${rl}={col}$3)*($G${r0}:$G${rl}>0)*$E${r0}:$E${rl})", BLK, NUM)
    setc(T, f'{col}{tot + 3}', f"=SUMPRODUCT(($B${r0}:$B${rl}={col}$3)*$G${r0}:$G${rl}*$E${r0}:$E${rl})", BLK, NUM)
T.freeze_panes = 'B5'
TEAM_TOT, TEAM_HC, TEAM_HIRE, TEAM_LAP = tot, tot + 1, tot + 2, tot + 3

# ---------------- One-time ----------------
O = wb.create_sheet('One-time')
for c, w in zip('ABCDE', [8, 12, 96, 14, 12]): O.column_dimensions[c].width = w
setc(O, 'A1', 'One-time costs — legal, IP, licences, security, devices', H1)
for j, h in enumerate(['Month #', 'When', 'Item', '₹', 'Type']): setc(O, f'{L(j + 1)}3', h, BOLD, fill=HDR)
ones = [
    (1, "Lawyer: iSAFE documents, founders' agreement, founder IP assignment, ESOP plan, valuer report", 175000, 'Legal'),
    (1, 'Trademarks: "NeoDreams" word mark + logo in 4 core classes (9 software, 36 finance, 41 education, 42 SaaS) = 8 × ₹4,500 govt fee (startup/MSME)', 36000, 'IP'),
    (1, 'Trademark attorney: clearance search + 8 filings', 40000, 'IP'),
    (2, 'Test devices: 1 iPhone, 2 Android phones (mid-range)', 110000, 'Devices'),
    (2, 'Apple Developer + Google Play accounts (first year)', 11000, 'Licence'),
    (3, 'DPDP: privacy notice, consent flows, data-retention policy (lawyer)', 100000, 'Legal'),
    (3, 'SEBI RIA application: NISM X-A + X-B for 2 people, application fee, consultant (approx)', 125000, 'Licence'),
    (7, 'Trademark examination replies & hearings (reserve)', 75000, 'IP'),
    (8, 'SEBI RIA registration fee + BASL membership (approx — confirm with the SEBI schedule)', 550000, 'Licence'),
    (11, 'Account Aggregator: FIU onboarding via a TSP (integration, Sahamati, audit)', 200000, 'Licence'),
    (12, 'ERI registration (Income Tax) + CERT-In empanelled security audit', 250000, 'Licence'),
    (SEED_M, 'Seed round legal: SHA, SSA, valuation report, CCPS conversion filings', 500000, 'Legal'),
    (16, 'Trademarks: extra classes 35 and 38 (word + logo) + opposition reserve', 120000, 'IP'),
    (40, 'International trademarks via Madrid: UAE, Singapore, UK — 3 classes', 400000, 'IP'),
    (37, 'Laptop refresh for the first team (3-year cycle, MacBook Air)', 500000, 'Devices'),
]
for i, (m, item, amt, typ) in enumerate(ones):
    rr = 4 + i
    setc(O, f'A{rr}', m, BLUE); setc(O, f'B{rr}', f'=INDEX(Monthly!$D$4:$BK$4,1,A{rr})')
    setc(O, f'C{rr}', item); setc(O, f'D{rr}', amt, BLUE, RUP); setc(O, f'E{rr}', typ)
ol = 4 + len(ones) - 1
setc(O, f'C{ol + 2}', 'Total one-time (₹)', BOLD); setc(O, f'D{ol + 2}', f'=SUM(D4:D{ol})', BOLD, RUP)
setc(O, f'C{ol + 3}', 'Insurance-arm set-up if included (₹): subsidiary, IRDAI fees ₹35,000, legal, systems — month on Inputs', ITAL)
setc(O, f'D{ol + 3}', 600000, BLUE, RUP)
A['ca_setup'] = f"'One-time'!$D${ol + 3}"

# ---------------- Monthly ----------------
Mo = wb.create_sheet('Monthly')
Mo.column_dimensions['A'].width = 4; Mo.column_dimensions['B'].width = 54; Mo.column_dimensions['C'].width = 3
setc(Mo, 'B1', 'Monthly engine — Apr 2027 (month 1) to Mar 2032 (month 60), ₹', H1)
C0 = 4
labels = [
    ('m', 'Month #'), ('lbl', 'Month'), ('fy', 'Financial year'), ('fyi', 'FY index (0 = FY27-28)'),
    (None, 'Users'),
    ('new', 'New consumer paying users'), ('newA', '  …of which on yearly plans'), ('ren1', 'First renewals of yearly plans'), ('ren2', 'Second and later renewals'), ('ren', 'Yearly-plan renewals (total)'),
    ('lost', 'Members lost this month (yearly lapses + monthly cancels)'),
    ('mp', 'Monthly-plan members (end of month)'), ('mp1', '  …of which in their first 12 months'), ('ya', 'Yearly-plan members active'), ('cons', 'Consumer paying users'),
    ('ent', 'Enterprise seats'), ('users', 'Total paying users'),
    (None, 'Revenue'),
    ('cbill', 'Consumer billings incl. GST (collected)'), ('bill1', '  …of which first-year billings (30% store fee)'), ('ebill', 'Enterprise billings incl. GST'), ('bill', 'Total collections incl. GST'),
    ('gstp', 'GST paid to government'), ('coll', 'Net collections (ex-GST) — cash'), ('rev', 'Recognised revenue (ex-GST) — P&L'),
    (None, 'Cost to serve'),
    ('storef', 'App-store fees'), ('webf', 'Web payment fees'), ('runc', 'Running cost (AI, voice, data, hosting, support)'), ('onb', 'Onboarding (KYC + e-sign)'),
    ('gp', 'Gross profit'), ('gm', 'Gross margin'),
    (None, 'Winning users'),
    ('acq', 'Consumer acquisition (new users × CAC)'), ('esales', 'Enterprise sales cost'), ('brand', 'Brand, content & community'),
    (None, 'Team & overheads'),
    ('team', 'Team (salaries + on-costs)'), ('hc', 'Headcount'), ('tech', 'Tech & software seats'), ('office', 'Office (co-working)'),
    ('prof', 'Professional services'), ('comp', 'Compliance, audits & certifications'), ('ins', 'Business insurance'),
    ('travel', 'Travel, events & recruitment'), ('lap', 'Laptops'), ('one', 'One-time legal, IP, licences, devices'),
    ('caop', 'Insurance arm running cost (optional)'), ('cont', 'Contingency'),
    ('opex', 'Total operating costs'),
    ('ebitda', 'EBITDA (P&L)'), ('cumE', 'Cumulative EBITDA'),
    (None, 'Cash'),
    ('ocf', 'Operating cash flow (EBITDA + timing of yearly plans)'), ('eq', 'Equity raised'), ('res', 'Cash moved into ring-fenced reserves'),
    ('cash', 'Free cash at month end'), ('resb', 'Ring-fenced reserves (held, not spendable)'), ('burn', 'Net burn this month (negative OCF)'),
    ('runway', 'Months of runway at the last 3 months\' burn'),
]
R = {}
rr = 3
for key, lab in labels:
    if key is None:
        setc(Mo, f'B{rr}', lab, BOLD, fill=HDR)
        for m in range(1, M + 1): Mo[f'{L(C0 + m - 1)}{rr}'].fill = HDR
    else:
        setc(Mo, f'B{rr}', lab, BOLD if key in ('users', 'gp', 'opex', 'ebitda', 'cash', 'rev', 'coll') else BLK)
        R[key] = rr
    rr += 1


def c(key, m): return f"{L(C0 + m - 1)}{R[key]}"


for m in range(1, M + 1):
    col = L(C0 + m - 1); Mo.column_dimensions[col].width = 12
    fyi = f"{col}${R['fyi']}"

    def dref(key): return f"INDEX(Inputs!$C${D[key]}:$G${D[key]},1,{fyi}+1)"
    prev = L(C0 + m - 2) if m > 1 else None
    setc(Mo, c('m', m), m, BOLD); setc(Mo, c('lbl', m), mlabel(m), BOLD); setc(Mo, c('fy', m), FYS[(m - 1) // 12])
    setc(Mo, c('fyi', m), f"=INT(({col}{R['m']}-1)/12)")
    setc(Mo, c('new', m), f"=({dref('nu_s')}+({dref('nu_e')}-{dref('nu_s')})*MOD({col}{R['m']}-1,12)/11)*{A['gmul']}*{A['price_conv']}", BLK, NUM)
    setc(Mo, c('newA', m), f"={c('new', m)}*{A['ann_share']}", BLK, NUM)
    churn = f"MAX(0.02,{dref('mchurn')}-{A['radj']}*0.15)"
    if m > 12:
        p = L(C0 + m - 13)
        setc(Mo, c('ren1', m), f"={p}{R['newA']}*MIN(0.95,{dref('ren1')}+{A['radj']})", BLK, NUM)
        setc(Mo, c('ren2', m), f"=({p}{R['ren1']}+{p}{R['ren2']})*MIN(0.95,{dref('ren2')}+{A['radj']}/2)", BLK, NUM)
        lapse = f"({p}{R['newA']}+{p}{R['ren']}-{c('ren', m)})"
    else:
        setc(Mo, c('ren1', m), 0, BLK, NUM); setc(Mo, c('ren2', m), 0, BLK, NUM)
        lapse = "0"
    setc(Mo, c('ren', m), f"={c('ren1', m)}+{c('ren2', m)}", BLK, NUM)
    setc(Mo, c('lost', m), f"={lapse}+" + (f"{prev}{R['mp']}*{churn}" if prev else "0"), BLK, NUM)
    setc(Mo, c('mp', m), (f"={prev}{R['mp']}*(1-{churn})+" if prev else "=") + f"{c('new', m)}*(1-{A['ann_share']})", BLK, NUM)
    old12 = (f"-{L(C0 + m - 13)}{R['new']}*(1-{A['ann_share']})*(1-{churn})^12" if m > 12 else "")
    setc(Mo, c('mp1', m), "=MAX(0," + (f"{prev}{R['mp1']}*(1-{churn})+" if prev else "") + f"{c('new', m)}*(1-{A['ann_share']}){old12})", BLK, NUM)
    first = L(C0 + max(1, m - 11) - 1)
    setc(Mo, c('ya', m), f"=SUM({first}{R['newA']}:{col}{R['newA']})+SUM({first}{R['ren']}:{col}{R['ren']})", BLK, NUM)
    setc(Mo, c('cons', m), f"={c('mp', m)}+{c('ya', m)}", BLK, NUM)
    setc(Mo, c('ent', m), (f"={prev}{R['ent']}*(1-{A['ent_churn']}/12)+" if prev else "=") + f"{dref('ent_add')}/12", BLK, NUM)
    setc(Mo, c('users', m), f"={c('cons', m)}+{c('ent', m)}", BOLD, NUM)
    setc(Mo, c('cbill', m), f"=(({c('newA', m)}+{c('ren', m)})*{A['blend_y']}+{c('mp', m)}*{A['blend_m']})*{dref('pidx')}", BLK, NUM)
    setc(Mo, c('bill1', m), f"=({c('newA', m)}*{A['blend_y']}+MIN({c('mp1', m)},{c('mp', m)})*{A['blend_m']})*{dref('pidx')}", BLK, NUM)
    setc(Mo, c('ebill', m), f"={c('ent', m)}*{A['ent_price']}/12*(1+{A['gst']})*{dref('pidx')}", BLK, NUM)
    setc(Mo, c('bill', m), f"={c('cbill', m)}+{c('ebill', m)}", BLK, NUM)
    setc(Mo, c('gstp', m), f"={c('bill', m)}*{A['gst']}/(1+{A['gst']})", BLK, NUM)
    setc(Mo, c('coll', m), f"={c('bill', m)}-{c('gstp', m)}", BOLD, NUM)
    setc(Mo, c('rev', m), f"=(({c('ya', m)}*{A['blend_y']}/12+{c('mp', m)}*{A['blend_m']})/(1+{A['gst']})+{c('ent', m)}*{A['ent_price']}/12)*{dref('pidx')}", BOLD, NUM)
    ss = f"IF({col}{R['m']}>={A['store_from']},{A['store_share']},0)"
    setc(Mo, c('storef', m), f"=({c('bill1', m)}*{A['store_fee']}+({c('cbill', m)}-{c('bill1', m)})*{A['store_fee2']})/(1+{A['gst']})*{ss}", BLK, NUM)
    setc(Mo, c('webf', m), f"={c('cbill', m)}*(1-{ss})*{A['web_fee']}", BLK, NUM)
    setc(Mo, c('runc', m), f"=({c('cons', m)}*({A['blend_run']}-{A['blend_ai']}*(1-{dref('aidx')}))+{c('ent', m)}*({A['ent_run']}-{A['ent_ai']}*(1-{dref('aidx')})))/12", BLK, NUM)
    setc(Mo, c('onb', m), f"={c('new', m)}*{A['onboard']}", BLK, NUM)
    setc(Mo, c('gp', m), f"={c('rev', m)}-{c('storef', m)}-{c('webf', m)}-{c('runc', m)}-{c('onb', m)}", BOLD, NUM)
    setc(Mo, c('gm', m), f"=IF({c('rev', m)}>0,{c('gp', m)}/{c('rev', m)},0)", BLK, PCT)
    setc(Mo, c('acq', m), f"={c('new', m)}*{dref('cac')}", BLK, NUM)
    setc(Mo, c('esales', m), f"={dref('ent_add')}/12*{A['ent_sales']}", BLK, NUM)
    setc(Mo, c('brand', m), f"={dref('brand')}", BLK, NUM)
    tcol = L(G0 + m - 1)
    setc(Mo, c('team', m), f"=Team!{tcol}{TEAM_TOT}", GRN, NUM)
    setc(Mo, c('hc', m), f"=Team!{tcol}{TEAM_HC}", GRN, NUM)
    setc(Mo, c('tech', m), f"={dref('tech')}+{dref('tools')}*{c('hc', m)}", BLK, NUM)
    setc(Mo, c('office', m), f"={dref('office')}*{dref('office_sh')}*{c('hc', m)}", BLK, NUM)
    setc(Mo, c('prof', m), f"={dref('prof')}", BLK, NUM)
    setc(Mo, c('comp', m), f"={dref('comp')}/12", BLK, NUM)
    setc(Mo, c('ins', m), f"={dref('ins')}/12", BLK, NUM)
    setc(Mo, c('travel', m), f"={dref('travel')}+Team!{tcol}{TEAM_HIRE}*{dref('recruit')}", BLK, NUM)
    setc(Mo, c('lap', m), f"=Team!{tcol}{TEAM_LAP}", GRN, NUM)
    setc(Mo, c('one', m), f"=SUMIF('One-time'!$A$4:$A${ol},{col}{R['m']},'One-time'!$D$4:$D${ol})+IF({col}{R['m']}={A['ca_month']},{A['ca_flag']}*{A['ca_setup']},0)", GRN, NUM)
    setc(Mo, c('caop', m), f"=IF({col}{R['m']}>={A['ca_month']},{A['ca_flag']}*{A['ca_po']},0)", BLK, NUM)
    setc(Mo, c('cont', m), f"={dref('cont')}*({c('team', m)}+SUM({c('tech', m)}:{c('ins', m)}))", BLK, NUM)
    setc(Mo, c('opex', m), f"=SUM({c('acq', m)}:{c('brand', m)})+{c('team', m)}+SUM({c('tech', m)}:{c('cont', m)})", BOLD, NUM)
    setc(Mo, c('ebitda', m), f"={c('gp', m)}-{c('opex', m)}", BOLD, NUM)
    setc(Mo, c('cumE', m), (f"={prev}{R['cumE']}+" if prev else "=") + c('ebitda', m), BLK, NUM)
    setc(Mo, c('ocf', m), f"={c('ebitda', m)}+{c('coll', m)}-{c('rev', m)}", BLK, NUM)
    setc(Mo, c('eq', m), f"=IF({col}{R['m']}=1,{A['pre_amt']},0)+IF({col}{R['m']}={A['seed_month']},{A['seed_amt']},0)", BLK, NUM)
    setc(Mo, c('res', m), f"=IF({col}{R['m']}={A['ria_month']},{A['ria_dep']},0)+IF({col}{R['m']}={A['ca_month']},{A['ca_flag']}*{A['ca_capital']},0)", BLK, NUM)
    setc(Mo, c('cash', m), (f"={prev}{R['cash']}+" if prev else "=") + f"{c('ocf', m)}+{c('eq', m)}-{c('res', m)}", BOLD, NUM)
    setc(Mo, c('resb', m), (f"={prev}{R['resb']}+" if prev else "=") + c('res', m), BLK, NUM)
    setc(Mo, c('burn', m), f"=MAX(0,-{c('ocf', m)})", BLK, NUM)
    f3 = L(C0 + max(1, m - 2) - 1)
    setc(Mo, c('runway', m), f"=IF(AVERAGE({f3}{R['burn']}:{col}{R['burn']})>0,{c('cash', m)}/AVERAGE({f3}{R['burn']}:{col}{R['burn']}),\"cash+\")", BLK, '0.0')
Mo.freeze_panes = 'D4'
LASTC = L(C0 + M - 1)


def mr(key): return f"Monthly!$D${R[key]}:${LASTC}${R[key]}"


FYR = f"Monthly!$D${R['fyi']}:${LASTC}${R['fyi']}"

# ---------------- Projection ----------------
P = wb.create_sheet('Projection')
P.column_dimensions['A'].width = 4; P.column_dimensions['B'].width = 56
for cc in 'CDEFG': P.column_dimensions[cc].width = 15
setc(P, 'B1', 'Five-year projection (₹ lakh unless marked)', H1)
setc(P, 'B2', 'Summed from Monthly. FY = April-March. 1 lakh = ₹1,00,000.', ITAL)
setc(P, 'B4', '', fill=HDR)
for j, fy in enumerate(FYS): setc(P, f'{L(3 + j)}4', fy, BOLD, fill=HDR)
prow = {}
plist = [
    ('Users (people, end of year)', None, None),
    ('Consumer paying users', 'cons', 'end'), ('Enterprise seats', 'ent', 'end'), ('Total paying users', 'users', 'end'),
    ('New consumer users won in the year', 'new', 'sumN'),
    ('Revenue', None, None),
    ('Collections incl. GST', 'bill', 'sum'), ('GST paid', 'gstp', 'sum'), ('Net collections (cash)', 'coll', 'sum'), ('Recognised revenue', 'rev', 'sum'),
    ('Cost to serve', None, None),
    ('App-store fees', 'storef', 'sum'), ('Web payment fees', 'webf', 'sum'), ('Running cost', 'runc', 'sum'), ('Onboarding', 'onb', 'sum'),
    ('Gross profit', 'gp', 'sum'), ('Gross margin', None, 'gm'),
    ('Operating costs', None, None),
    ('Acquisition (consumer + enterprise)', None, 'acqsum'), ('Brand, content & community', 'brand', 'sum'), ('Team', 'team', 'sum'),
    ('Tech & software', 'tech', 'sum'), ('Office', 'office', 'sum'), ('Professional services', 'prof', 'sum'), ('Compliance & audits', 'comp', 'sum'),
    ('Insurance', 'ins', 'sum'), ('Travel, events & recruitment', 'travel', 'sum'), ('Laptops', 'lap', 'sum'), ('One-time legal, IP, licences', 'one', 'sum'),
    ('Insurance arm (optional)', 'caop', 'sum'), ('Contingency', 'cont', 'sum'),
    ('Total operating costs', 'opex', 'sum'),
    ('Result', None, None),
    ('EBITDA', 'ebitda', 'sum'), ('EBITDA margin', None, 'em'), ('Cumulative EBITDA', None, 'cum'),
    ('Operating cash flow', 'ocf', 'sum'), ('Equity raised', 'eq', 'sum'), ('Free cash at year end', 'cash', 'endL'), ('Ring-fenced reserves at year end', 'resb', 'endL'),
    ('Headcount at year end', 'hc', 'end'),
]
rr = 5
BOLDROWS = ('Total paying users', 'Recognised revenue', 'Gross profit', 'EBITDA', 'Total operating costs', 'Free cash at year end')
for lab, key, mode in plist:
    if key is None and mode is None:
        setc(P, f'B{rr}', lab, BOLD, fill=SUB)
        for j in range(5): P[f'{L(3 + j)}{rr}'].fill = SUB
        rr += 1; continue
    setc(P, f'B{rr}', lab, BOLD if lab in BOLDROWS else BLK)
    prow[lab] = rr
    for j in range(5):
        cc = f'{L(3 + j)}{rr}'; cl_ = L(3 + j)
        if mode == 'end': setc(P, cc, f"=INDEX({mr(key)},1,{12 * (j + 1)})", BLK, NUM)
        elif mode == 'endL': setc(P, cc, f"=INDEX({mr(key)},1,{12 * (j + 1)})/100000", BLK, LAKH)
        elif mode == 'sumN': setc(P, cc, f"=SUMIF({FYR},{j},{mr(key)})", BLK, NUM)
        elif mode == 'sum': setc(P, cc, f"=SUMIF({FYR},{j},{mr(key)})/100000", BLK, LAKH)
        elif mode == 'gm': setc(P, cc, f"=IF({cl_}{prow['Recognised revenue']}>0,{cl_}{prow['Gross profit']}/{cl_}{prow['Recognised revenue']},0)", BLK, PCT)
        elif mode == 'acqsum': setc(P, cc, f"=(SUMIF({FYR},{j},{mr('acq')})+SUMIF({FYR},{j},{mr('esales')}))/100000", BLK, LAKH)
        elif mode == 'em': setc(P, cc, f"=IF({cl_}{prow['Recognised revenue']}>0,{cl_}{prow['EBITDA']}/{cl_}{prow['Recognised revenue']},0)", BLK, PCT)
        elif mode == 'cum': setc(P, cc, (f"={L(2 + j)}{rr}+" if j > 0 else "=") + f"{cl_}{prow['EBITDA']}", BLK, LAKH)
    rr += 1
P.freeze_panes = 'C5'

# ---------------- Unit economics ----------------
U = wb.create_sheet('Unit economics')
U.column_dimensions['A'].width = 4; U.column_dimensions['B'].width = 46
for cc in 'CDEFGHIJ': U.column_dimensions[cc].width = 15
setc(U, 'B1', 'Unit economics — one paying user, per year (₹)', H1)
setc(U, 'B2', 'Store fee 30% in a subscription’s first year, 15% after (weighted over its life). Life uses FY29-30 renewal / churn (steady state): yearly life = 1 + first renewal ÷ (1 − later renewal). CAC = blended FY28-29.', ITAL)
cols = [('Plan yearly', 'plan', 'y'), ('Plan monthly', 'plan', 'm'), ('Pro yearly', 'pro', 'y'), ('Pro monthly', 'pro', 'm'),
        ('Student yearly', 'stu', 'y'), ('Student monthly', 'stu', 'm'), ('Enterprise seat', 'ent', 'e'), ('Blended consumer', 'bl', 'b')]
setc(U, 'B4', '', fill=HDR)
for j, (n, _, _) in enumerate(cols): setc(U, f'{L(3 + j)}4', n, BOLD, fill=HDR)
ul = ['Price paid per year incl. GST', 'Net of GST', 'App-store / web payment fees', 'Running cost to serve', 'Contribution per year',
      'Contribution margin', 'Expected life (years)', 'Onboarding cost (once)', 'Lifetime value (LTV) after onboarding', 'Cost to acquire (CAC)',
      'LTV ÷ CAC', 'Months to earn back CAC']
for i, t in enumerate(ul): setc(U, f'B{5 + i}', t, BOLD if t in ('Contribution per year', 'LTV ÷ CAC') else BLK)
def payf(cc): return f"({A['store_share']}*(MIN(1,{cc}11)*{A['store_fee']}+MAX(0,{cc}11-1)*{A['store_fee2']})/{cc}11/(1+{A['gst']})+(1-{A['store_share']})*{A['web_fee']})"
for j, (n, k, t) in enumerate(cols):
    cc = L(3 + j)
    if t == 'y': setc(U, f'{cc}5', f"=Inputs!$C${pr[k]}", GRN, RUP)
    elif t == 'm': setc(U, f'{cc}5', f"=Inputs!$D${pr[k]}*12", GRN, RUP)
    elif t == 'e': setc(U, f'{cc}5', f"={A['ent_price']}*(1+{A['gst']})", GRN, RUP)
    else: setc(U, f'{cc}5', f"={A['ann_share']}*{A['blend_y']}+(1-{A['ann_share']})*{A['blend_m']}*12", GRN, RUP)
    setc(U, f'{cc}6', f"={cc}5/(1+{A['gst']})", BLK, RUP)
    setc(U, f'{cc}7', "=0" if t == 'e' else f"={cc}5*{payf(cc)}", BLK, RUP)
    if t in ('y', 'm'): setc(U, f'{cc}8', f"=Inputs!$F${pr[k]}", GRN, RUP)
    elif t == 'e': setc(U, f'{cc}8', f"={A['ent_run']}", GRN, RUP)
    else: setc(U, f'{cc}8', f"={A['blend_run']}", GRN, RUP)
    setc(U, f'{cc}9', f"={cc}6-{cc}7-{cc}8", BOLD, RUP)
    setc(U, f'{cc}10', f"=IF({cc}6>0,{cc}9/{cc}6,0)", BLK, PCT)
    ylife = f"(1+Inputs!$E${D['ren1']}/(1-Inputs!$E${D['ren2']}))"
    if t == 'y': setc(U, f'{cc}11', f"={ylife}", BLK, '0.0')
    elif t == 'm': setc(U, f'{cc}11', f"=1/(Inputs!$E${D['mchurn']}*12)", BLK, '0.0')
    elif t == 'e': setc(U, f'{cc}11', f"=1/{A['ent_churn']}", BLK, '0.0')
    else: setc(U, f'{cc}11', f"={A['ann_share']}*{ylife}+(1-{A['ann_share']})/(Inputs!$E${D['mchurn']}*12)", BLK, '0.0')
    setc(U, f'{cc}12', "=0" if t == 'e' else f"={A['onboard']}", BLK, RUP)
    setc(U, f'{cc}13', f"={cc}9*{cc}11-{cc}12", BLK, RUP)
    setc(U, f'{cc}14', f"={A['ent_sales']}" if t == 'e' else f"=Inputs!$D${D['cac']}", GRN, RUP)
    setc(U, f'{cc}15', f"=IF({cc}14>0,{cc}13/{cc}14,0)", BOLD, '0.0"x"')
    setc(U, f'{cc}16', f"=IF({cc}9>0,({cc}14+{cc}12)/({cc}9/12),0)", BLK, '0.0')
setc(U, 'B18', 'Above 3x LTV ÷ CAC and under ~12 months to earn back CAC, a new user is worth buying. Yearly plans pay upfront, so cash comes back the day they pay.', ITAL)

# ---------------- Licences & capital ----------------
Lc = wb.create_sheet('Licences & capital')
for cc, w in zip('ABCDEFGH', [36, 24, 36, 14, 30, 18, 16, 80]): Lc.column_dimensions[cc].width = w
setc(Lc, 'A1', 'Licences, registrations and money that must be kept aside', H1)
setc(Lc, 'A2', 'Ring-fenced = a lien-marked deposit or a separate subsidiary, never used for running costs. Not legal advice; confirm each figure with the regulator or counsel.', ITAL)
for j, h in enumerate(['Registration', 'Regulator', 'What it unlocks', 'When (month #)', 'One-time fees', 'Capital / deposit to hold ₹', 'Ring-fenced?', 'How we hold it / notes']):
    setc(Lc, f'{L(j + 1)}4', h, BOLD, fill=HDR)
lic = [
    ('Company incorporation', 'MCA / ROC', 'Bank, Razorpay live, contracts', 'Before m1', '~₹25,000', 100000, 'No', 'Paid-up capital is working capital (D-63)'),
    ('Investment Adviser (non-individual RIA)', 'SEBI + BASL (IAASB)', 'Personalised advice, direct-plan execution, AA access as an FIU', '8', '≈ ₹7,00,000 incl. application, registration, NISM, consultant (approx)', f"={A['ria_dep']}", 'Yes',
     'Lien-marked bank deposit sized by client count (₹1L / 2L / 5L / 10L). The qualified Principal Officer is the real cost (Team sheet).'),
    ('Account Aggregator access (FIU)', 'RBI framework via Sahamati + TSP', 'Consent-based bank & MF data', '10', '₹2,50,000 set-up', 0, '—', 'Only after we are a regulated entity (SEBI RIA). Per-fetch fees are in running cost.'),
    ('e-Return Intermediary (ERI)', 'Income Tax Dept', 'AIS/26AS fetch, one-click ITR filing', '10', '₹3,00,000 incl. security audit', 0, '—', 'Eligibility to confirm on the e-filing portal'),
    ('Trademarks: NeoDreams word + logo', 'IP India', 'Brand protection', '1', '₹76,000 filing (4 classes) + ₹75,000 reserve; +2 classes ₹1.2L (m20); ₹4L international (m40)', 0, '—',
     'Core: 9 software, 36 financial services, 41 education, 42 SaaS. Later: 35 advertising/business, 38 telecom/chat. ₹4,500 per class per mark as a startup (DPIIT/Udyam), else ₹9,000.'),
    ('Insurance corporate agent (optional)', 'IRDAI', 'Selling term/health policies for commission', '37 (if approved)', '₹6,00,000 set-up (IRDAI fees ₹35,000)', f"={A['ca_flag']}*{A['ca_capital']}", 'Yes — separate subsidiary',
     "An exclusive corporate agent must keep ₹50L equity and net worth at all times. Put it in a subsidiary funded with ₹50L so the parent's losses never touch it. SEBI requires advice and distribution clients to be split at group level; an applicant registered with another financial regulator needs that regulator's NOC. Revenue not in the base case."),
    ('GST registration', 'GSTN', 'Charging GST on subscriptions', 'Before m1', 'Nil', 0, '—', 'Needed once we invoice GST'),
    ('DPDP Act compliance', 'Data Protection Board', 'Lawful processing of personal data', '3', '₹1,50,000 policies + yearly review', 0, '—', 'A duty, not a licence. Yearly review sits in Compliance on Inputs'),
    ('Lending / NBFC / payment aggregator', 'RBI', '—', 'Not planned', '—', 0, '—', 'Out of scope by design (MOA excludes lending and deposits; NBFC needs ₹10 Cr net owned funds)'),
]
for i, row in enumerate(lic):
    for j, v in enumerate(row):
        cc = setc(Lc, f'{L(j + 1)}{5 + i}', v, GRN if (isinstance(v, str) and v.startswith('=')) else BLK, RUP if j == 5 else None)
        cc.alignment = Alignment(wrap_text=True, vertical='top')
li = 5 + len(lic)
setc(Lc, f'A{li + 1}', 'Total ring-fenced capital in this plan (₹)', BOLD); setc(Lc, f'F{li + 1}', f'=F6+F10', BOLD, RUP)
setc(Lc, f'H{li + 1}', 'RIA deposit + insurance-arm capital. The raise covers burn + safety floor + this amount.', ITAL)
setc(Lc, f'A{li + 3}', 'Why the ₹50L must sit in a separate company', BOLD)
setc(Lc, f'A{li + 4}', "Net worth = capital minus accumulated losses. If the ₹50L sat inside Neodream Technologies, every month of losses would cut net worth below ₹50L and breach the IRDAI condition, however the cash is parked. A subsidiary that only distributes insurance, funded with ₹50L of fresh equity, keeps its own net worth intact.", BLK)
Lc[f'A{li + 4}'].alignment = Alignment(wrap_text=True, vertical='top'); Lc.merge_cells(f'A{li + 4}:H{li + 4}'); Lc.row_dimensions[li + 4].height = 48

# ---------------- Funding ----------------
Fu = wb.create_sheet('Funding')
Fu.column_dimensions['A'].width = 4; Fu.column_dimensions['B'].width = 66
for cc in 'CDEFG': Fu.column_dimensions[cc].width = 17
Fu.column_dimensions['D'].width = 17
setc(Fu, 'B1', 'Funding — two rounds, runway, burn and what investors get', H1)
fr = 3
FX = {}


def frow(key, label, f, fmt=RUP, bold=False, note=''):
    global fr
    setc(Fu, f'B{fr}', label, BOLD if bold else BLK); setc(Fu, f'C{fr}', f, BOLD if bold else BLK, fmt)
    if note: setc(Fu, f'D{fr}', note, ITAL)
    FX[key] = f"Funding!$C${fr}"; fr += 1
    return FX[key]


def fhead(t):
    global fr
    setc(Fu, f'B{fr}', t, BOLD, fill=HDR); Fu[f'C{fr}'].fill = HDR; fr += 1


fhead('Rounds')
frow('pre', 'Pre-seed iSAFE (month 1, Apr 2027)', f"={A['pre_amt']}")
frow('seed', 'Seed, priced (month on Inputs)', f"={A['seed_amt']}")
frow('tot', 'Total equity in the plan', f"={FX['pre']}+{FX['seed']}", bold=True)
fhead('Runway & burn')
frow('low', 'Lowest free cash in 60 months', f"=MIN({mr('cash')})", bold=True)
frow('lowm', '…in month #', f"=MATCH({FX['low']},{mr('cash')},0)", NUM)
frow('lowlbl', '…which is', f"=INDEX(Monthly!$D${R['lbl']}:${LASTC}${R['lbl']},1,{FX['lowm']})", None)
frow('prelow', 'Lowest free cash before the seed arrives', f"=MIN(OFFSET(Monthly!$D${R['cash']},0,0,1,{A['seed_month']}-1))")
frow('floor', 'Safety floor = floor months × average burn in the 6 months before the seed', f"={A['floor']}*AVERAGE(OFFSET(Monthly!$D${R['burn']},0,{A['seed_month']}-7,1,6))")
frow('ok', 'Pre-seed reaches the seed with the floor intact?', f"=IF({FX['prelow']}>={FX['floor']},\"Yes\",\"No — raise more\")", None, True)
frow('delay', 'If the seed slips 6 months: lowest free cash before it lands', f"=MIN(OFFSET(Monthly!$D${R['cash']},0,0,1,{A['seed_month']}-1))-SUM(OFFSET(Monthly!$D${R['burn']},0,{A['seed_month']}-1,1,6))", RUP, False, 'Pre-seed cash at seed month minus 6 more months of burn')
frow('delaycut', 'Default-alive test: seed slips 6 months AND paid acquisition + brand pause', f"=MIN(OFFSET(Monthly!$D${R['cash']},0,0,1,{A['seed_month']}-1))-SUM(OFFSET(Monthly!$D${R['burn']},0,{A['seed_month']}-1,1,6))+SUM(OFFSET(Monthly!$D${R['acq']},0,{A['seed_month']}-1,1,6))+SUM(OFFSET(Monthly!$D${R['brand']},0,{A['seed_month']}-1,1,6))", RUP, False, 'The default-alive lever: growth spend stops, the team stays')
frow('planb_fixed', 'Plan B (no seed): core monthly cost at the seed month — team + overheads, no paid growth', f"=INDEX({mr('team')},1,{A['seed_month']})+INDEX({mr('tech')},1,{A['seed_month']})+INDEX({mr('office')},1,{A['seed_month']})+INDEX({mr('prof')},1,{A['seed_month']})+INDEX({mr('comp')},1,{A['seed_month']})+INDEX({mr('ins')},1,{A['seed_month']})")
frow('planb_users', 'Plan B: paying members needed to cover that core cost', f"={FX['planb_fixed']}/('Unit economics'!$J$9/12)", NUM, True, 'Core cost ÷ blended contribution per member per month. Compare with members at the seed month →')
frow('planb_have', 'Plan B: paying members we expect at the seed month', f"=INDEX({mr('users')},1,{A['seed_month']})", NUM)
frow('be', 'First month EBITDA turns positive (#)', f"=IFERROR(MATCH(TRUE,INDEX({mr('ebitda')}>0,0),0),\"not in 60 months\")", NUM)
frow('belbl', '…which is', f"=IFERROR(INDEX(Monthly!$D${R['lbl']}:${LASTC}${R['lbl']},1,{FX['be']}),\"-\")", None)
frow('cfp', 'First month operating cash flow turns positive (#)', f"=IFERROR(MATCH(TRUE,INDEX({mr('ocf')}>0,0),0),\"not in 60 months\")", NUM)
frow('cfplbl', '…which is', f"=IFERROR(INDEX(Monthly!$D${R['lbl']}:${LASTC}${R['lbl']},1,{FX['cfp']}),\"-\")", None)
frow('peak', 'Peak monthly net burn', f"=MAX({mr('burn')})")
frow('peakm', '…in month #', f"=MATCH({FX['peak']},{mr('burn')},0)", NUM)
for j, fy in enumerate(FYS):
    frow(f'burn{j}', f'Average monthly net burn, {fy}', f"=SUMIF({FYR},{j},{mr('burn')})/12")
frow('cumloss', 'Deepest cumulative EBITDA (money lost before profits)', f"=MIN({mr('cumE')})", bold=True)
frow('res', 'Ring-fenced reserves held at the end', f"=INDEX({mr('resb')},1,60)")
frow('endcash', 'Free cash at Mar 2032', f"=INDEX({mr('cash')},1,60)")
fhead('Pre-seed iSAFE terms (CCPS)')
frow('cap', 'Valuation cap, post-money', f"={A['pre_cap']}")
frow('maxsh', 'Most the iSAFE can convert into (amount ÷ cap)', f"={FX['pre']}/{FX['cap']}", PCT, True)
frow('disc', 'Discount to the seed price', f"={A['pre_disc']}", PCT)
frow('seedpost', 'Seed post-money valuation', f"={A['seed_pre']}+{FX['seed']}")
frow('convval', 'iSAFE converts at the lower of cap or discounted seed pre-money', f"=MIN({FX['cap']},{A['seed_pre']}*(1-{FX['disc']}))")
frow('safe_after', 'iSAFE holders right after conversion (post-money iSAFE)', f"={FX['pre']}/{FX['convval']}", PCT)
frow('seedsh', "Seed investors' share after the round", f"={FX['seed']}/{FX['seedpost']}", PCT)
frow('safe_seed', 'iSAFE holders after seed + ESOP pool', f"={FX['safe_after']}/(1-{A['pre_pool']})*(1-{FX['seedsh']}-{A['pool']})", PCT, True)
frow('found', 'Founders (Yash 99 : Dayanand 1) after seed + pool', f"=(1-{FX['safe_after']}-{A['pre_pool']})/(1-{A['pre_pool']})*(1-{FX['seedsh']}-{A['pool']})", PCT, True)
frow('markup', 'Paper mark-up on the pre-seed at the seed price', f"={FX['safe_seed']}*{FX['seedpost']}/{FX['pre']}", '0.0"x"', True, 'Value of the iSAFE stake at the seed post-money ÷ money put in, ~11 months later')
fhead('Investor outcome at an exit in Mar 2032 (pre-seed held 5 years, seed ~4 years)')
setc(Fu, f'C{fr}', 'Low', BOLD); setc(Fu, f'D{fr}', 'Base', BOLD); setc(Fu, f'E{fr}', 'High', BOLD); fr += 1
setc(Fu, f'B{fr}', 'Annual revenue run-rate at Mar 2032 (₹ lakh) — Low = half the growth, High = 1.6x')
setc(Fu, f'D{fr}', f"=INDEX({mr('rev')},1,60)*12/100000", GRN, LAKH); setc(Fu, f'C{fr}', f"=D{fr}*0.5", BLK, LAKH); setc(Fu, f'E{fr}', f"=D{fr}*1.6", BLK, LAKH)
rv = fr; fr += 1
setc(Fu, f'B{fr}', 'Multiple of run-rate revenue a buyer pays (see Comparables)'); setc(Fu, f'C{fr}', 3, BLUE, '0.0"x"'); setc(Fu, f'D{fr}', 6, BLUE, '0.0"x"'); setc(Fu, f'E{fr}', 10, BLUE, '0.0"x"'); mu = fr; fr += 1
setc(Fu, f'B{fr}', 'Company value (₹ lakh)')
for cc in 'CDE': setc(Fu, f'{cc}{fr}', f"={cc}{rv}*{cc}{mu}", BLK, LAKH)
cv = fr; fr += 1
setc(Fu, f'B{fr}', 'Dilution from a Series A (share sold)')
for cc in 'CDE': setc(Fu, f'{cc}{fr}', 0.20, BLUE, PCT)
da = fr; fr += 1
setc(Fu, f'B{fr}', 'Pre-seed investor share at exit')
for cc in 'CDE': setc(Fu, f'{cc}{fr}', f"={FX['safe_seed']}*(1-{cc}{da})", BLK, PCT)
sh = fr; fr += 1
setc(Fu, f'B{fr}', 'Pre-seed money back (₹ lakh)')
for cc in 'CDE': setc(Fu, f'{cc}{fr}', f"={cc}{cv}*{cc}{sh}", BLK, LAKH)
mb = fr; fr += 1
setc(Fu, f'B{fr}', 'Multiple on the pre-seed money', BOLD)
for cc in 'CDE': setc(Fu, f'{cc}{fr}', f"={cc}{mb}*100000/{FX['pre']}", BOLD, '0.0"x"')
mx = fr; FX['mult_row'] = mx; fr += 1
setc(Fu, f'B{fr}', 'Yearly return (IRR) over 5 years')
for cc in 'CDE': setc(Fu, f'{cc}{fr}', f"=IF({cc}{mx}>0,{cc}{mx}^(1/5)-1,-1)", BLK, PCT)
FX['irr_row'] = fr; fr += 1
setc(Fu, f'B{fr}', 'Seed investor multiple (same exit, ~4 years held)')
for cc in 'CDE': setc(Fu, f'{cc}{fr}', f"={cc}{cv}*100000*{FX['seedsh']}*(1-{cc}{da})/{FX['seed']}", BLK, '0.0"x"')
FX['seedmult_row'] = fr; fr += 2
FX['exit_rows'] = [rv, mu, cv, da, sh, mb]
fhead('Use of the pre-seed (months 1 to the month before the seed, ₹)')
uses = [('Team (salaries + on-costs, incl. founder)', ['team']), ('Winning users (acquisition + brand)', ['acq', 'esales', 'brand']),
        ('Cost to serve (AI, voice, data, store & payment fees, onboarding)', ['storef', 'webf', 'runc', 'onb']),
        ('Tech, office, travel, recruitment, laptops', ['tech', 'office', 'travel', 'lap']),
        ('Compliance, professional services, insurance, contingency', ['prof', 'comp', 'ins', 'cont']),
        ('One-time legal, trademarks, licences', ['one'])]
u0 = fr
for lab, keys in uses:
    f = "=" + "+".join([f"SUMIF(Monthly!$D${R['m']}:${LASTC}${R['m']},\"<\"&{A['seed_month']},{mr(k)})" for k in keys])
    setc(Fu, f'B{fr}', lab); setc(Fu, f'C{fr}', f, BLK, RUP)
    setc(Fu, f'D{fr}', f"=C{fr}/SUM($C${u0}:$C${u0 + len(uses) - 1})", BLK, PCT); fr += 1
FX['uses'] = (u0, fr - 1)
setc(Fu, f'B{fr}', 'Less: money collected from members before the seed (ex-GST)'); setc(Fu, f'C{fr}', f"=-SUMIF(Monthly!$D${R['m']}:${LASTC}${R['m']},\"<\"&{A['seed_month']},{mr('coll')})", BLK, RUP); FX['less_coll'] = fr; fr += 1
setc(Fu, f'B{fr}', 'RIA deposit kept aside'); setc(Fu, f'C{fr}', f"={A['ria_dep']}", BLK, RUP); fr += 1
setc(Fu, f'B{fr}', 'Cash left the month before the seed (buffer)'); setc(Fu, f'C{fr}', f"=INDEX({mr('cash')},1,{A['seed_month']}-1)", BLK, RUP); FX['buffer'] = fr; fr += 1
setc(Fu, f'B{fr}', 'Check: equals the pre-seed raised', BOLD); setc(Fu, f'C{fr}', f"=SUM(C{u0}:C{fr - 1})", BOLD, RUP); FX['check'] = fr; fr += 2
fhead('Use of the seed (seed month to month 60, ₹)')
s0 = fr
for lab, keys in uses:
    f = "=" + "+".join([f"SUMIF(Monthly!$D${R['m']}:${LASTC}${R['m']},\">=\"&{A['seed_month']},{mr(k)})" for k in keys])
    setc(Fu, f'B{fr}', lab); setc(Fu, f'C{fr}', f, BLK, RUP); fr += 1
setc(Fu, f'B{fr}', 'Insurance-arm running cost (optional)'); setc(Fu, f'C{fr}', f"=SUMIF(Monthly!$D${R['m']}:${LASTC}${R['m']},\">=\"&{A['seed_month']},{mr('caop')})", BLK, RUP); fr += 1
FX['seeduses'] = (s0, fr - 1)

# ---------------- Value ----------------
V = wb.create_sheet('Value')
V.column_dimensions['A'].width = 4; V.column_dimensions['B'].width = 62
for cc in 'CDE': V.column_dimensions[cc].width = 17
V.column_dimensions['F'].width = 90
setc(V, 'B1', 'Value created — for one user per year, and for partners', H1)
setc(V, 'B2', "Inputs from Vighnesh's Task 8 value map (Paywatch8.xlsx) and Task 3 evidence. ESTIMATE rows are our assumptions.", ITAL)
setc(V, 'B4', 'Customer value per year (₹)', BOLD, fill=HDR)
for cc, t in zip('CDEF', ['Daisy, ₹8 L income', 'Salaried, ₹15 L income', 'Basis', 'Source / how']): setc(V, f'{cc}4', t, BOLD, fill=HDR)
vrows = [
    ('Tax: right regime + missed deductions found', 0, 33384, 'BENCHMARK', 'Task 3/8: average saving ₹49,094 × 68% who could save (Business Standard). Under the new regime ₹8L pays no tax, so 0 for Daisy.'),
    ('Direct-plan nudge on ₹3L held in regular plans', 2400, 2400, 'VERIFIED rate', '~0.8% a year regular-plan commission (Task 8)'),
    ('Late-fee protection (s.234F) via deadline alerts', 50, 250, 'ESTIMATE', '₹1,000 (income ≤ ₹5L) or ₹5,000 × 5% chance of filing late'),
    ('CA-assisted filing avoided (self-file guide)', 1299, 1299, 'BENCHMARK', 'ClearTax CA-assisted ITR from ₹1,299 (salary)'),
    ('Hours saved a year: net worth, statements, records, questions', 18, 18, 'ESTIMATE', 'Task 8: 8 + 2.1 + 4 + 4 hours'),
    ('Value of an hour (₹)', 300, 600, 'ESTIMATE', 'Take-home ÷ ~2,000 working hours'),
]
vr = 5
for lab, a, b, basis, src in vrows:
    fm = NUM if 'Hours' in lab else RUP
    setc(V, f'B{vr}', lab); setc(V, f'C{vr}', a, BLUE, fm); setc(V, f'D{vr}', b, BLUE, fm); setc(V, f'E{vr}', basis); setc(V, f'F{vr}', src, ITAL); vr += 1
setc(V, f'B{vr}', 'Time saved in rupees'); setc(V, f'C{vr}', '=C9*C10', BLK, RUP); setc(V, f'D{vr}', '=D9*D10', BLK, RUP); vr += 1
setc(V, f'B{vr}', 'Total quantified value per year', BOLD); setc(V, f'C{vr}', '=SUM(C5:C8)+C11', BOLD, RUP); setc(V, f'D{vr}', '=SUM(D5:D8)+D11', BOLD, RUP); tvr = vr; vr += 1
setc(V, f'B{vr}', 'Price paid (Plan yearly / Pro yearly)'); setc(V, f'C{vr}', f"=Inputs!$C${pr['plan']}", GRN, RUP); setc(V, f'D{vr}', f"=Inputs!$C${pr['pro']}", GRN, RUP); vr += 1
setc(V, f'B{vr}', 'Value ÷ price', BOLD); setc(V, f'C{vr}', f'=C{tvr}/C{tvr + 1}', BOLD, '0.0"x"'); setc(V, f'D{vr}', f'=D{tvr}/D{tvr + 1}', BOLD, '0.0"x"'); vr += 2
setc(V, f'B{vr}', 'Not counted above (real, harder to price)', BOLD); vr += 1
for t in ['Dream reached ~26 months sooner with a dated plan (Task 8 ESTIMATE: ₹3L goal, ₹12,500 vs ₹6,000 a month)',
          'Insurance gap found before it hurts (₹1.2 Cr cover gap in the ₹12L example; national protection gap 83%, Swiss Re)',
          'Less money stress: 45% of Task 1 respondents stressed often or daily; 42% of survey respondents ask nobody']:
    setc(V, f'B{vr}', '• ' + t); vr += 1
vr += 1
setc(V, f'B{vr}', 'Partner value', BOLD, fill=HDR)
for cc, t in zip('CDEF', ['Per unit', 'Unit', 'At scale (FY31-32)', 'How']): setc(V, f'{cc}{vr}', t, BOLD, fill=HDR)
vr += 1
ent_end = f"Projection!$G${prow['Enterprise seats']}"; users_end = f"Projection!$G${prow['Total paying users']}"
setc(V, f'B{vr}', 'Employer: benefit cost per employee per month (₹)'); setc(V, f'C{vr}', f"={A['ent_price']}*(1+{A['gst']})/12", BLK, RUP); setc(V, f'D{vr}', '₹/employee/month')
setc(V, f'E{vr}', f"={ent_end}", GRN, NUM); setc(V, f'F{vr}', 'Seats at FY31-32. Cheaper than a meal voucher; HR sees aggregate (never individual) engagement', ITAL); vr += 1
setc(V, f'B{vr}', 'Your CA: hours saved per client filing'); setc(V, f'C{vr}', 1.3, BLUE, '0.0'); setc(V, f'D{vr}', 'hours / filing')
setc(V, f'E{vr}', f"=C{vr}*{users_end}*0.3", BLK, NUM); setc(V, f'F{vr}', 'Task 8: 8 documents × 10 min by hand vs 2 min one-tap. At scale: 30% of users file through their own CA → hours a year', ITAL); vr += 1
setc(V, f'B{vr}', 'Your CA: billable value of that time (₹, at ₹1,500/hr)'); setc(V, f'C{vr}', f"=C{vr - 1}*1500", BLK, RUP); setc(V, f'D{vr}', '₹ / filing')
setc(V, f'E{vr}', f"=E{vr - 1}*1500", BLK, RUP); setc(V, f'F{vr}', 'No money flows to or from CAs (ICAI). Value = capacity freed in tax season', ITAL); vr += 1
setc(V, f'B{vr}', 'Data partners: fees we pay them (₹ / yr)'); setc(V, f'C{vr}', f"=Inputs!$D${cl['data']}", GRN, RUP); setc(V, f'D{vr}', '₹ per Pro user / yr')
setc(V, f'E{vr}', f"=SUMIF({FYR},4,{mr('cons')})/12*(Inputs!$E${pr['pro']}*Inputs!$D${cl['data']}+Inputs!$E${pr['plan']}*Inputs!$C${cl['data']}+Inputs!$E${pr['stu']}*Inputs!$E${cl['data']})", BLK, RUP)
setc(V, f'F{vr}', 'Setu/AA, CASParser, Kite Connect, smallcase earn per fetch / per user. FY31-32 spend', ITAL); vr += 1

# ---------------- Benchmarks ----------------
B = wb.create_sheet('Competitors')
for cc, w in zip('ABCDE', [34, 46, 46, 30, 56]): B.column_dimensions[cc].width = w
setc(B, 'A1', 'Competitors, substitutes and what people told us', H1)
for j, h in enumerate(['Who', 'What you get', 'Price', 'How they earn', 'Source']): setc(B, f'{L(j + 1)}3', h, BOLD, fill=HDR)
bench = [
    ('PowerUp Money — Elite', 'MF advice for salaried users (SEBI RIA)', '₹999/yr + GST', 'Subscription', 'PowerUp pricing; 70,000+ paid members (company claim, Task 4)'),
    ('ET Money — Genius', 'Personalised investing guidance', '₹249/month', 'Subscription + MF platform', 'ET Money announcement'),
    ('ClearTax — CA-assisted ITR', 'A CA files your return', '₹1,299 salary · ₹3,999 capital gains/business', 'Per filing', 'cleartax.in, Task 8'),
    ('Paytm / PhonePe ITR', 'DIY filing inside payment apps', '₹11 / ₹24', 'Loss-leader', 'Task 8, verified Nov 2026'),
    ('INDmoney', 'Net worth, AA, US stocks', 'Free', 'Broking, distribution', 'Task 8 tab 2'),
    ('FOLO', 'Family net-worth tracker', 'Free', 'Not yet monetised', 'Task 8 tab 2'),
    ('Jumpp (Finvasia × YES Bank)', 'AI money app + savings account', 'Free', 'Banking, trading', 'Task 8 tab 2'),
    ('Ditto', 'Insurance advice + licensed sale', 'Free', 'Insurance commission', 'Task 8 tab 2'),
    ('Fee-only SEBI RIA (human)', 'Full financial plan', '₹20,000-50,000/yr', 'Advisory fee (cap ₹1.51L)', 'Task 8; SEBI fee cap'),
    ('Chartered accountant', 'Tax return once a year', '₹1,500-5,000 per filing', 'Per filing', 'Task 5: 24 of 56 pay their own CA'),
    ('Survey — "a bargain"', '100 valid responses, Nov 2026', '≈ ₹600/yr', '', 'NeoDreams survey (Van Westendorp style)'),
    ('Survey — "getting expensive"', '', '≈ ₹1,000/yr', '', ''),
    ('Survey — "too expensive"', '', '≈ ₹1,500/yr', '', ''),
    ('Task 3 interviews', '56 interviews', '₹999/yr most picked (41%); ~10% pay without a trial', '', 'Vighnesh Task 3'),
    ('NeoDreams (v3.2, Dec 2026)', 'Plan / Pro / Student / Enterprise', 'Plan ₹299/mo or ₹189/mo yearly (₹2,268), 5 voice replies a month · Pro ₹499/mo or ₹350/mo yearly (₹4,200) · Student ₹799/yr or ₹100/mo', 'Subscription only (D-76)', 'config.PLANS (D-97)'),
]
for i, row in enumerate(bench):
    for j, v in enumerate(row): setc(B, f'{L(j + 1)}{4 + i}', v)

# ---------------- Sources ----------------
S = wb.create_sheet('Sources')
S.column_dimensions['A'].width = 80; S.column_dimensions['B'].width = 110
setc(S, 'A1', 'Sources (opened 8 Dec 2026)', H1)
src = [
    ('IRDAI corporate agent requirements & fees', 'https://policyholder.gov.in/web/guest/requirements-for-license-as-a-corporate-agent'),
    ('Corporate agent ₹50L capital & net worth; NOC from another regulator (Cyril Amarchand Mangaldas, Jan 2026)', 'https://corporate.cyrilamarchandblogs.com/2026/01/understanding-insurance-distribution-in-india-a-comprehensive-guide/'),
    ('SEBI IA amendments Dec 2024: deposit replaces net worth, fee cap ₹1.51L, AI disclosure (AZB & Partners)', 'https://www.azbpartners.com/bank/overhaul-of-the-regulatory-framework-for-investment-advisers-and-research-analysts/'),
    ('Google Play service fees (India: 15% on subscriptions)', 'https://support.google.com/googleplay/android-developer/answer/112622?hl=en'),
    ('Razorpay pricing (2% + GST; subscriptions add-on)', 'https://razorpay.com/pricing/'),
    ('IP India trademark forms & fees (₹4,500 / ₹9,000 per class, e-filing)', 'https://ipindia.gov.in/Trademarks/form_and_fees_tm'),
    ('MacBook Air M4 India price (16GB/256GB ₹97,900)', 'https://www.smartprix.com/laptops/apple-macbook-air-2025-laptop-apple-m4-16gb-256gb-ppd1nk44kl44'),
    ('Vighnesh Task 8 value map (internal)', 'Paywatch8.xlsx — tabs 1 Value, 2 Competitors, 3 Edge, 7 Give-Get, 9 Internal Evidence'),
    ('NeoDreams survey findings (internal)', 'STRATEGY.md §10; https://claude.ai/artifact/9HYp3wHKdfiTo4c9xmVoMf'),
    ('Previous model (kept for history)', 'NeoDreams-Financial-Model.xlsx'),
]
for i, (a, b) in enumerate(src):
    setc(S, f'A{4 + i}', a); setc(S, f'B{4 + i}', b)

import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'extra_live.py')).read())
wb.save(OUT)
json.dump({'R': R, 'prow': prow, 'D': D, 'A': A, 'FX': FX, 'pr': pr, 'cl': cl, 'TEAM': [TEAM_TOT, TEAM_HC], 'roles': len(roles), 'ol': ol, **EXTRA_MAP},
          open(OUT + '.map.json', 'w'), indent=0)
json.dump(EFF, open(OUT + '.effective.json', 'w'), indent=1)
print('saved', OUT)
