# Extra sheets for model v3 — exec'd inside build_v3.py (shares its globals).
import json as _json, os as _os
FYC = 'CDEFG'
WRAP = Alignment(wrap_text=True, vertical='top')
CAP_PATH = _os.path.join(_os.path.dirname(_os.path.abspath(OUT)) or '.', 'scen_capture.json')
CAP = _json.load(open(CAP_PATH)) if _os.path.exists(CAP_PATH) else None


def hdr_row(ws, row, labels, start='B'):
    c0 = ord(start)
    for i, t in enumerate(labels):
        setc(ws, f'{chr(c0 + i)}{row}', t, BOLD, fill=HDR)


def sumfy(key, j): return f"SUMIF({FYR},{j},{mr(key)})"
def endfy(key, j): return f"INDEX({mr(key)},1,{12 * (j + 1)})"
def dcol(key, j): return f"Inputs!${FYC[j]}${D[key]}"
def proj(label, j): return f"Projection!${FYC[j]}${prow[label]}"


# ======================= KPIs =======================
K = wb.create_sheet('KPIs')
K.column_dimensions['A'].width = 4; K.column_dimensions['B'].width = 60
for cc in FYC: K.column_dimensions[cc].width = 14
K.column_dimensions['H'].width = 70
setc(K, 'B1', 'KPIs — the numbers investors check, by financial year', H1)
setc(K, 'B2', 'All live formulas from Monthly / Projection / Unit economics. ₹ lakh unless marked. Plain-English meaning of every metric: Glossary sheet.', ITAL)
hdr_row(K, 4, [''] + FYS + ['How to read it'])
KR = {}
krows = [
    ('Growth', None, None, None),
    ('users', 'Paying users at year end (consumer + employer seats)', lambda j: f"={proj('Total paying users', j)}", NUM, ''),
    ('cons', 'Consumer paying users at year end', lambda j: f"={proj('Consumer paying users', j)}", NUM, ''),
    ('new', 'New consumer paying users won in the year', lambda j: f"={proj('New consumer users won in the year', j)}", NUM, ''),
    ('lost', 'Members lost in the year (yearly lapses + monthly cancels)', lambda j: f"={sumfy('lost', j)}", NUM, ''),
    ('mrr', 'MRR at year end — monthly recurring revenue (₹ lakh)', lambda j: f"={endfy('rev', j)}/100000", LAKH, 'Recognised revenue in the last month of the year (ex-GST)'),
    ('arr', 'ARR at year end = MRR × 12 (₹ lakh)', lambda j: f"={FYC[j]}{{mrr}}*12", LAKH, 'The headline size of a subscription business'),
    ('arrg', 'ARR growth vs last year', lambda j: "" if j == 0 else f"=IF({FYC[j - 1]}{{arr}}>0,{FYC[j]}{{arr}}/{FYC[j - 1]}{{arr}}-1,0)", PCT, 'T2D3-style growth is 3x, 3x, 2x, 2x, 2x'),
    ('arpu', 'ARPU — revenue per paying user per year (₹)', lambda j: f"=IF({sumfy('users', j)}>0,{sumfy('rev', j)}/({sumfy('users', j)}/12),0)", RUP, 'Recognised revenue ÷ average paying users'),
    ('Retention & churn', None, None, None),
    ('chm', 'Average monthly member churn (consumer)', lambda j: f"=IF({sumfy('cons', j)}>0,{sumfy('lost', j)}/{sumfy('cons', j)},0)", PCT, 'Members lost ÷ members, per month'),
    ('ret', 'Implied 12-month member retention', lambda j: f"=(1-{FYC[j]}{{chm}})^12", PCT, 'Share of a year-start member base still paying 12 months later'),
    ('r1', 'First renewal rate of yearly plans (scenario-adjusted)', lambda j: f"=MIN(0.95,{dcol('ren1', j)}+{A['radj']})", PCT, 'RevenueCat 2025 all-app median ≈ 28%'),
    ('r2', 'Later renewal rate of yearly plans', lambda j: f"=MIN(0.95,{dcol('ren2', j)}+{A['radj']}/2)", PCT, ''),
    ('mc', 'Monthly-plan churn per month', lambda j: f"=MAX(0.02,{dcol('mchurn', j)}-{A['radj']}*0.15)", PCT, ''),
    ('Acquisition & unit economics', None, None, None),
    ('cac', 'Blended CAC — cost to win one paying member (₹)', lambda j: f"={dcol('cac', j)}", RUP, 'Paid CAC × paid share (Inputs)'),
    ('pcac', 'Paid-channel CAC (₹)', lambda j: f"={dcol('paid_cac', j)}*{A['cmul']}/{A['price_conv']}", RUP, 'Includes the v3.1 price effect; Funnel & GTM sheet checks it against install costs'),
    ('acq', 'Acquisition spend (₹ lakh)', lambda j: f"={proj('Acquisition (consumer + enterprise)', j)}", LAKH, ''),
    ('ltv', 'LTV — lifetime contribution of a blended member (₹)', lambda j: f"='Unit economics'!$J$13", RUP, 'Steady-state, after store/payment fees and running cost'),
    ('lc', 'LTV ÷ CAC', lambda j: f"=IF({FYC[j]}{{cac}}>0,{FYC[j]}{{ltv}}/{FYC[j]}{{cac}},0)", '0.0"x"', 'Above 3x = healthy'),
    ('pb', 'CAC payback (months of contribution)', lambda j: f"=IF('Unit economics'!$J$9>0,({FYC[j]}{{cac}}+{A['onboard']})/('Unit economics'!$J$9/12),0)", '0.0', 'Under 12 = healthy; yearly plans pay back on day one in cash'),
    ('Margins & profit', None, None, None),
    ('rev', 'Recognised revenue (₹ lakh)', lambda j: f"={proj('Recognised revenue', j)}", LAKH, ''),
    ('gm', 'Gross margin', lambda j: f"={proj('Gross margin', j)}", PCT, 'After store/payment fees, AI, data, hosting, support, onboarding'),
    ('cm', 'Contribution after growth spend (₹ lakh)', lambda j: f"={proj('Gross profit', j)}-{proj('Acquisition (consumer + enterprise)', j)}-{proj('Brand, content & community', j)}", LAKH, 'Gross profit − acquisition − brand'),
    ('eb', 'EBITDA (₹ lakh)', lambda j: f"={proj('EBITDA', j)}", LAKH, ''),
    ('ebm', 'EBITDA margin', lambda j: f"={proj('EBITDA margin', j)}", PCT, ''),
    ('Burn & efficiency', None, None, None),
    ('burn', 'Net burn in the year (₹ lakh)', lambda j: f"={sumfy('burn', j)}/100000", LAKH, 'Cash out minus cash in from operations'),
    ('mburn', 'Average monthly net burn (₹ lakh)', lambda j: f"={FYC[j]}{{burn}}/12", LAKH, ''),
    ('nna', 'Net new ARR in the year (₹ lakh)', lambda j: f"={FYC[j]}{{arr}}" if j == 0 else f"={FYC[j]}{{arr}}-{FYC[j - 1]}{{arr}}", LAKH, ''),
    ('bm', 'Burn multiple = net burn ÷ net new ARR', lambda j: f"=IF({FYC[j]}{{nna}}>0,{FYC[j]}{{burn}}/{FYC[j]}{{nna}},0)", '0.00"x"', 'Under 1x = excellent · 1-2x = good · over 3x = worry (David Sacks)'),
    ('r40', 'Rule of 40 = ARR growth + EBITDA margin', lambda j: "" if j == 0 else f"={FYC[j]}{{arrg}}+{FYC[j]}{{ebm}}", PCT, 'Above 40% = strong (mostly used later-stage)'),
    ('hc', 'Headcount at year end', lambda j: f"={proj('Headcount at year end', j)}", NUM, ''),
    ('rpe', 'Revenue per employee (₹ lakh)', lambda j: f"=IF({FYC[j]}{{hc}}>0,{FYC[j]}{{rev}}/{FYC[j]}{{hc}},0)", LAKH, ''),
    ('cash', 'Free cash at year end (₹ lakh)', lambda j: f"={proj('Free cash at year end', j)}", LAKH, ''),
    ('rw', 'Runway at year end (months, at the last 3 months\' burn)', lambda j: f"={endfy('runway', j)}", '0.0', '"cash+" = operations are adding cash'),
]
rr = 5
for item in krows:
    key, lab = item[0], item[1]
    if item[2] is None:
        setc(K, f'B{rr}', key, BOLD, fill=SUB)
        for cc in FYC + 'H': K[f'{cc}{rr}'].fill = SUB
        rr += 1; continue
    KR[key] = rr; rr += 1
rr = 5
for item in krows:
    key, lab = item[0], item[1]
    if item[2] is None:
        rr += 1; continue
    fn, fmt, note = item[2], item[3], item[4]
    setc(K, f'B{rr}', lab, BOLD if key in ('arr', 'users', 'eb', 'lc', 'bm') else BLK)
    for j in range(5):
        f = fn(j)
        if f:
            f = f.replace('{{', '{').replace('}}', '}').format(**KR) if '{' in f.replace('{{', '') else f
            setc(K, f'{FYC[j]}{rr}', f, BLK, fmt)
    if note: setc(K, f'H{rr}', note, ITAL)
    rr += 1
rr += 1
setc(K, f'B{rr}', 'Product & customer KPIs we will report monthly (targets; not modelled)', BOLD, fill=HDR)
for cc in FYC + 'H': K[f'{cc}{rr}'].fill = HDR
rr += 1
for lab, tgt, note in [
    ('Activation: first dream + plan within 24 hours of paying', '≥ 60%', 'Funnel event first_dream (D-69 analytics)'),
    ('Acting: first next move done within 7 days', '≥ 40%', 'first_move_done event'),
    ('Weekly active members (WAU ÷ paying)', '≥ 45%', 'Weekly check-in drives this (D-73)'),
    ('Weekly check-in streak ≥ 4 weeks', '≥ 30% of members', ''),
    ('Referral: members who share a plan on WhatsApp', '≥ 15% / year', 'WhatsApp plan share (D-73)'),
    ('NPS — Net Promoter Score', '≥ 40 (good) · ≥ 50 (great)', 'Asked at day 30 and day 300; promoters 9-10 minus detractors 0-6'),
    ('Pricing-page visit → paid', '≥ 6%', 'Funnel & GTM sheet'),
    ('Refunds under the 30-day guarantee', '≤ 5%', ''),
    ('AI answer accuracy (human-reviewed sample)', '≥ 97%; 0 unsuitable-advice incidents', 'Investment adviser reviews a weekly sample (RIA duty)'),
    ('Support first reply (EN/HI)', '< 2 hours', ''),
]:
    setc(K, f'B{rr}', lab); setc(K, f'C{rr}', tgt, BLUE); setc(K, f'H{rr}', note, ITAL); rr += 1
K.freeze_panes = 'C5'

# ======================= Funnel & GTM =======================
G = wb.create_sheet('Funnel & GTM')
G.column_dimensions['A'].width = 4; G.column_dimensions['B'].width = 62
for cc in FYC: G.column_dimensions[cc].width = 14
G.column_dimensions['H'].width = 70
setc(G, 'B1', 'Funnel & go-to-market — where the new members come from and what they cost', H1)
setc(G, 'B2', 'Blue = assumption. Checks the paid CAC on Inputs against a bottom-up funnel. No free tier: people pay after the onboarding preview (D-73).', ITAL)
hdr_row(G, 4, [''] + FYS + ['Source / note'])
GR = {}
def grow(key, lab, vals_or_fn, fmt, note='', blue=False, bold=False):
    global gr
    setc(G, f'B{gr}', lab, BOLD if bold else BLK)
    for j in range(5):
        v = vals_or_fn[j] if isinstance(vals_or_fn, list) else vals_or_fn(j)
        setc(G, f'{FYC[j]}{gr}', v, BLUE if blue else BLK, fmt)
    if note: setc(G, f'H{gr}', note, ITAL)
    GR[key] = gr; gr += 1
gr = 5
setc(G, f'B{gr}', 'Paid funnel (phone-first: ad → app install → sign-up → pays)', BOLD, fill=SUB); gr += 1
grow('cpi', 'Cost per app install from Meta / Google ads (₹)', [80, 90, 100, 110, 120], RUP, 'Indian finance-app installs; financial keywords have some of the highest CPCs in India (₹100-800 per click, upGrowth). Rises with scale', True)
grow('i2s', 'Install → completes onboarding (sign-up)', [0.42, 0.44, 0.45, 0.46, 0.46], PCT, 'Quick onboarding: 4 screens (D-73)', True)
grow('s2p', 'Sign-up → pays (no free tier, v3.1 prices)', [0.14, 0.145, 0.15, 0.155, 0.155], PCT, 'v3.1: 2 points lower than v3 because prices rose. Task 3: ~10% pay with no trial; plan-reveal + 30-day money-back guarantee lift this', True)
grow('i2p', 'Install → paid', lambda j: f"={FYC[j]}{GR['i2s']}*{FYC[j]}{GR['s2p']}", PCT)
grow('fcac', 'Funnel-implied paid CAC (₹)', lambda j: f"=IF({FYC[j]}{GR['i2p']}>0,{FYC[j]}{GR['cpi']}/{FYC[j]}{GR['i2p']},0)", RUP, '', bold=True)
grow('mcac', 'Paid CAC used in the model (₹)', lambda j: f"={dcol('paid_cac', j)}*{A['cmul']}/{A['price_conv']}", RUP, 'Inputs (× scenario ÷ price effect)')
grow('head', 'Model is more cautious than the funnel by', lambda j: f"=IF({FYC[j]}{GR['fcac']}>0,{FYC[j]}{GR['mcac']}/{FYC[j]}{GR['fcac']}-1,0)", PCT, 'Positive = the model already assumes worse conversion than the funnel above')
gr += 1
setc(G, f'B{gr}', 'Volumes needed', BOLD, fill=SUB); gr += 1
grow('newc', 'New consumer paying members (from the model)', lambda j: f"={proj('New consumer users won in the year', j)}", NUM)
grow('org', 'From free channels', lambda j: f"={FYC[j]}{GR['newc']}*{dcol('organic', j)}", NUM)
grow('paid', 'From paid channels', lambda j: f"={FYC[j]}{GR['newc']}-{FYC[j]}{GR['org']}", NUM)
grow('inst', 'Paid installs needed', lambda j: f"=IF({FYC[j]}{GR['i2p']}>0,{FYC[j]}{GR['paid']}/{FYC[j]}{GR['i2p']},0)", NUM)
grow('spend', 'Paid acquisition spend (₹ lakh)', lambda j: f"={FYC[j]}{GR['paid']}*{FYC[j]}{GR['mcac']}/100000", LAKH)
grow('visit', 'Pricing-page / plan-reveal views needed (all channels, at 6% → paid)', lambda j: f"={FYC[j]}{GR['newc']}/0.06", NUM, 'KPI target: pricing view → paid ≥ 6%')
gr += 1
setc(G, f'B{gr}', 'Free channels — share of free-channel members', BOLD, fill=SUB); gr += 1
ch0 = gr
for lab, shares, note in [
    ('Referral: WhatsApp plan share + invite a friend', [0.25, 0.30, 0.32, 0.34, 0.35], 'Built (D-73). Every shared plan carries the brand'),
    ('Content: Hindi + English YouTube, Instagram, SEO, founder posts', [0.40, 0.30, 0.28, 0.26, 0.25], 'Growth & content lead from month 5'),
    ('Employer: work-email discount and sponsored seats', [0.05, 0.15, 0.18, 0.20, 0.20], 'Employer package (D-73); partnerships manager from month 20'),
    ('Campus: student ambassadors, college-email Student plan', [0.20, 0.17, 0.15, 0.13, 0.12], 'Student plan ₹799/yr; MAHE first'),
    ('Community, PR, waitlist and survey list', [0.10, 0.08, 0.07, 0.07, 0.08], 'Survey respondents who asked for early access'),
]:
    grow(f'ch{gr}', lab, shares, PCT, note, True)
grow('chk', 'Check: shares add to 100%', lambda j: f"=SUM({FYC[j]}{ch0}:{FYC[j]}{gr - 1})", PCT)
gr += 1
setc(G, f'B{gr}', 'Members by free channel', BOLD, fill=SUB); gr += 1
for k in range(5):
    lab = G[f'B{ch0 + k}'].value.split(':')[0]
    grow(f'chu{k}', lab, lambda j, k=k: f"={FYC[j]}{GR['org']}*{FYC[j]}{ch0 + k}", NUM)
gr += 1
setc(G, f'B{gr}', 'Go-to-market phases', BOLD, fill=HDR)
for cc in FYC + 'H': G[f'{cc}{gr}'].fill = HDR
gr += 1
for ph, when, what in [
    ('Phase 0 — prove they pay', 'Now → Mar 2027', '100 founding members paying before the money lands (gate for the iSAFE); waitlist from surveys; company incorporated; trademark filed'),
    ('Phase 1 — Daisy beachhead', 'Apr 2027 → Mar 2028', 'First jobbers 22-30 in Pune, Bengaluru, Gurugram, Hyderabad + MAHE campus. Tax season (Jan-Jul) is the big moment: Tax page + ITR pack. SEBI RIA by Nov 2027; seed Mar 2028'),
    ('Phase 2 — referral + employers', 'Apr 2028 → Mar 2029', 'WhatsApp plan share loops, 3-5 employer pilots (work-email pricing), first yearly renewals (from Apr 2028) prove retention'),
    ('Phase 3 — Hindi belt + advice depth', 'Apr 2029 → Mar 2031', 'Tier-2 Hindi-speaking cities (voice in Hindi/Hinglish already built); named direct-fund advice as an RIA; AA bank sync; employer sales team'),
    ('Phase 4 — scale', 'Apr 2031 →', 'Regional languages, enterprise contracts, Series A from strength (cash-flow positive by then in the base case)'),
]:
    setc(G, f'B{gr}', ph, BOLD); setc(G, f'C{gr}', when); setc(G, f'H{gr}', what, ITAL); gr += 1
gr += 1
setc(G, f'B{gr}', 'ICP — ideal customer profile ("Daisy")', BOLD, fill=HDR)
for cc in FYC + 'H': G[f'{cc}{gr}'].fill = HDR
gr += 1
for k_, v_ in [
    ('Who', '22-30, first or second job, salaried or salaried + side business; ₹4-15 L a year; metro or tier-2'),
    ('Situation', 'Phone-first, no adviser, 42% ask nobody about money (survey); files own ITR or pays a CA ₹1,500-5,000'),
    ('Wants', 'A trip, a bike, parents\' health cover, a course, a home deposit — "tell me what to do next"'),
    ('Pain', 'Tax confusion, idle money, no insurance plan, 45% stressed often or daily (Task 1)'),
    ('Willing to pay', '₹999/yr most picked (Task 3, 41%); survey "bargain" ≈ ₹600, "expensive" ≈ ₹1,000-1,500; Student plan ₹799'),
    ('Where to reach', 'Instagram/YouTube (Hindi + English), WhatsApp, campus, employer HR, tax-season search'),
]:
    setc(G, f'B{gr}', k_, BOLD); setc(G, f'C{gr}', v_); gr += 1
G.freeze_panes = 'C5'

# ======================= Market =======================
Mk = wb.create_sheet('Market')
Mk.column_dimensions['A'].width = 4; Mk.column_dimensions['B'].width = 64; Mk.column_dimensions['C'].width = 18; Mk.column_dimensions['D'].width = 18
Mk.column_dimensions['E'].width = 90
setc(Mk, 'B1', 'Market size — TAM, SAM, SOM (bottom-up, people × price)', H1)
setc(Mk, 'B2', 'Blue = sourced input or stated assumption. Value = people × blended yearly price ex-GST. 1 crore = 100 lakh = 10 million.', ITAL)
hdr_row(Mk, 4, ['Line', 'People', '₹ crore / year', 'Source / reasoning'])
MK = {}
mrow = 5
def mk(key, lab, people, val='', note='', bold=False, pfmt=NUM):
    global mrow
    setc(Mk, f'B{mrow}', lab, BOLD if bold else BLK)
    setc(Mk, f'C{mrow}', people, BLUE if not (isinstance(people, str) and people.startswith('=')) else (BOLD if bold else BLK), pfmt)
    if val != '': setc(Mk, f'D{mrow}', val, BOLD if bold else BLK, '#,##0;(#,##0);-')
    if note: setc(Mk, f'E{mrow}', note, ITAL)
    MK[key] = mrow; mrow += 1
setc(Mk, f'B{mrow}', 'Price used for value', BOLD, fill=SUB); mrow += 1
mk('arpu', 'Blended yearly price per member, ex-GST (₹)', f"={A['ann_share']}*{A['blend_y']}/(1+{A['gst']})+(1-{A['ann_share']})*{A['blend_m']}*12/(1+{A['gst']})", '', 'From Inputs: 60% yearly, 40% monthly; Plan/Pro/Student mix', pfmt=RUP)
setc(Mk, f'B{mrow}', 'TAM — everyone who could use a personal money app and pays tax-season attention', BOLD, fill=SUB); mrow += 1
mk('itr', 'Income-tax returns filed, AY 2026-27 (record)', 78000000, '', 'Income Tax Dept via News Karnataka, 1 Sep 2026: 7.8 crore ITRs by 31 Aug 2026')
mk('mf', 'Unique mutual-fund investors (Sep 2026) — cross-check', 63300000, '', 'AMFI / Business Standard via 5paisa, 26 Oct 2026: 6.33 crore (PAN-based)')
mk('demat', 'Demat accounts (Aug 2026) — cross-check, includes duplicates', 237700000, '', '360 ONE Capital: 23.77 crore; many people hold several accounts')
mk('tam', 'TAM people = ITR filers (people with declared income)', f"=C{MK['itr']}", f"=C{mrow}*C{MK['arpu']}/10000000", 'We use the ITR count, not demat accounts, to avoid double counting', True)
setc(Mk, f'B{mrow}', 'SAM — who we can serve with today\'s product and languages', BOLD, fill=SUB); mrow += 1
mk('young', 'Share of filers aged under ~35', 0.40, '', 'No official age split; CAMS FY19-23: millennials were 54% of new MF investors; under-35s opened ~40% of new SIPs in 2025 (secondary). We use 40%', pfmt=PCT)
mk('lang', 'Share comfortable in English or Hindi on a smartphone', 0.80, '', 'App works in English, Hindi and Hinglish (voice + text)', pfmt=PCT)
mk('sam', 'SAM people', f"=C{MK['tam']}*C{MK['young']}*C{MK['lang']}", f"=C{mrow}*C{MK['arpu']}/10000000", '', True)
mk('wtp', 'Share who will pay for money guidance at all', 0.10, '', 'Task 3 (56 interviews): ~10% pay without a trial — the hard filter', pfmt=PCT)
mk('spm', 'Serviceable paying market (people likely to pay)', f"=C{MK['sam']}*C{MK['wtp']}", f"=C{mrow}*C{MK['arpu']}/10000000", 'The pool our paid plan really competes for', True)
setc(Mk, f'B{mrow}', 'SOM — what this plan captures', BOLD, fill=SUB); mrow += 1
mk('som5', 'SOM by Mar 2032 = paying users in the model (consumer + seats)', f"=Projection!$G${prow['Total paying users']}", f"=KPIs!$G${KR['arr']}/100", 'Value = ARR at Mar 2032 from KPIs', True)
mk('som5s', '…as a share of SAM', f"=C{MK['som5']}/C{MK['sam']}", '', '', pfmt='0.00%')
mk('som5p', '…as a share of the serviceable paying market', f"=C{MK['som5']}/C{MK['spm']}", '', 'Low single digits = room to grow without heroic share', pfmt='0.0%')
mk('pu', 'Cross-check: PowerUp Money paid subscribers (Nov 2026)', 100000, '', 'Grew from ~25,000 (Dec 2025) to 100,000+ in under a year at ₹999/yr — Indians do pay for money guidance')
setc(Mk, f'B{mrow}', 'Ambition beyond the plan (not in the numbers)', BOLD, fill=SUB); mrow += 1
for k_, sh in [('a1', 0.01), ('a3', 0.03), ('a5', 0.05)]:
    mk(k_, f'{int(sh * 100)}% of SAM paying', f"=C{MK['sam']}*{sh}", f"=C{mrow}*C{MK['arpu']}/10000000", 'At today\'s price; ₹ crore of yearly revenue')
Mk.freeze_panes = 'C5'

# ======================= Cap table =======================
Ct = wb.create_sheet('Cap table')
Ct.column_dimensions['A'].width = 4; Ct.column_dimensions['B'].width = 44
for cc in 'CDEFG': Ct.column_dimensions[cc].width = 18
Ct.column_dimensions['H'].width = 70
setc(Ct, 'B1', 'Cap table — who owns what after each round (fully diluted)', H1)
setc(Ct, 'B2', 'Post-money iSAFE: it converts into a fixed share of the company as it stands just before the seed money. Series A is illustrative only — the base case does not need it to survive.', ITAL)
setc(Ct, 'B4', 'Round inputs', BOLD, fill=HDR)
for cc in 'CDEFG': Ct[f'{cc}4'].fill = HDR
ci = {}
crow = 5
for key, lab, f, fmt, note in [
    ('pre', 'Pre-seed iSAFE (₹)', f"={A['pre_amt']}", RUP, 'Inputs'),
    ('cap', 'iSAFE cap, post-money (₹)', f"={A['pre_cap']}", RUP, ''),
    ('pp', 'ESOP reserved at pre-seed', f"={A['pre_pool']}", PCT, 'For the founding engineer + Principal Officer'),
    ('seed', 'Seed raised (₹)', f"={A['seed_amt']}", RUP, ''),
    ('seedpre', 'Seed pre-money (₹)', f"={A['seed_pre']}", RUP, ''),
    ('pool', 'ESOP pool after the seed (total)', f"={A['pool']}", PCT, ''),
    ('aamt', 'Series A raised (₹) — illustrative', 400000000, RUP, '~$4.5M; optional growth round once cash-flow positive (FY31-32)'),
    ('apre', 'Series A pre-money (₹) — illustrative', 1600000000, RUP, '≈ 6-7x the ARR expected a year after the round; buyer of growth, not survival'),
    ('apool', 'ESOP pool after Series A (total)', 0.10, PCT, 'Topped up for senior hires'),
]:
    setc(Ct, f'B{crow}', lab); c_ = setc(Ct, f'C{crow}', f, GRN if isinstance(f, str) else BLUE, fmt)
    if note: setc(Ct, f'H{crow}', note, ITAL)
    ci[key] = f'$C${crow}'; crow += 1
crow += 1
hdr_row(Ct, crow, ['Holder', 'Today', 'After pre-seed', 'After seed', 'After Series A (illus.)', '', 'Notes'])
crow += 1
cy = crow; cd_ = crow + 1; ce = crow + 2; cs_ = crow + 3; csd = crow + 4; ca_ = crow + 5; ctot = crow + 6
s_ = f"MIN({ci['pre']}/{ci['cap']},0.5)"
rows_ct = [
    ('Yash Saini (founder)', 0.99, f"=C{cy}*(1-{s_}-{ci['pp']})", f"=D{cy}/(1-{ci['pp']})*(1-E{csd}-{ci['pool']})", f"=E{cy}/(1-{ci['pool']})*(1-F{ca_}-{ci['apool']})", '99 : 1 founders split (D-63)'),
    ('Dayanand Saini (co-founder director)', 0.01, f"=C{cd_}*(1-{s_}-{ci['pp']})", f"=D{cd_}/(1-{ci['pp']})*(1-E{csd}-{ci['pool']})", f"=E{cd_}/(1-{ci['pool']})*(1-F{ca_}-{ci['apool']})", ''),
    ('ESOP pool', 0, f"={ci['pp']}", f"={ci['pool']}", f"={ci['apool']}", 'Granted + unallocated'),
    ('Pre-seed iSAFE holders', 0, f"={s_}", f"=D{cs_}/(1-{ci['pp']})*(1-E{csd}-{ci['pool']})", f"=E{cs_}/(1-{ci['pool']})*(1-F{ca_}-{ci['apool']})", 'Shown at full conversion at the cap (it converts at the seed)'),
    ('Seed investors', 0, 0, f"={ci['seed']}/({ci['seedpre']}+{ci['seed']})", f"=E{csd}/(1-{ci['pool']})*(1-F{ca_}-{ci['apool']})", ''),
    ('Series A investors (illustrative)', 0, 0, 0, f"={ci['aamt']}/({ci['apre']}+{ci['aamt']})", ''),
]
for i, (lab, c0_, d0, e0, f0, note) in enumerate(rows_ct):
    rr_ = crow + i
    setc(Ct, f'B{rr_}', lab, BOLD if 'Yash' in lab else BLK)
    for cc, v in zip('CDEF', [c0_, d0, e0, f0]):
        setc(Ct, f'{cc}{rr_}', v, BLUE if (cc == 'C' and not isinstance(v, str)) else BLK, PCT)
    if note: setc(Ct, f'H{rr_}', note, ITAL)
setc(Ct, f'B{ctot}', 'Total (must be 100%)', BOLD)
for cc in 'CDEF': setc(Ct, f'{cc}{ctot}', f"=SUM({cc}{cy}:{cc}{ca_})", BOLD, PCT)
crow = ctot + 2
setc(Ct, f'B{crow}', 'Valuation and stake value', BOLD, fill=HDR)
for cc in 'CDEFG': Ct[f'{cc}{crow}'].fill = HDR
crow += 1
setc(Ct, f'B{crow}', 'Post-money valuation (₹)'); setc(Ct, f'D{crow}', f"={ci['cap']}", BLK, RUP); setc(Ct, f'E{crow}', f"={ci['seedpre']}+{ci['seed']}", BLK, RUP); setc(Ct, f'F{crow}', f"={ci['apre']}+{ci['aamt']}", BLK, RUP); pv = crow; crow += 1
setc(Ct, f'B{crow}', 'Founders\' stake value (₹)'); [setc(Ct, f'{cc}{crow}', f"=({cc}{cy}+{cc}{cd_})*{cc}{pv}", BLK, RUP) for cc in 'DEF']; crow += 1
setc(Ct, f'B{crow}', 'Pre-seed stake value (₹)'); [setc(Ct, f'{cc}{crow}', f"={cc}{cs_}*{cc}{pv}", BLK, RUP) for cc in 'DEF']; psv = crow; crow += 1
setc(Ct, f'B{crow}', 'Pre-seed paper multiple', BOLD); [setc(Ct, f'{cc}{crow}', f"={cc}{psv}/{ci['pre']}", BOLD, '0.0"x"') for cc in 'DEF']; crow += 1
setc(Ct, f'B{crow}', 'Seed stake value (₹)'); [setc(Ct, f'{cc}{crow}', f"={cc}{csd}*{cc}{pv}", BLK, RUP) for cc in 'EF']; ssv = crow; crow += 1
setc(Ct, f'B{crow}', 'Seed paper multiple', BOLD); [setc(Ct, f'{cc}{crow}', f"={cc}{ssv}/{ci['seed']}", BOLD, '0.0"x"') for cc in 'EF']; crow += 2
setc(Ct, f'B{crow}', 'Founder protections we ask for (term-sheet positions)', BOLD, fill=HDR)
for cc in 'CDEFG': Ct[f'{cc}{crow}'].fill = HDR
crow += 1
for t_ in ['iSAFE: valuation cap + discount only; no board seat, no veto rights, standard information rights (quarterly MIS)',
           'Pro-rata right for the pre-seed in the seed (lets good investors double down — a reason to come in now)',
           'Founder vesting: 4 years with credit for time already built (the product is live); no reverse vesting on the first 25%',
           'Seed: 1 investor board seat at most, founder keeps board majority until Series A',
           '1x non-participating liquidation preference only; broad-based weighted-average anti-dilution (never full ratchet)',
           'ESOP pool sized for the real hiring plan (8%), created post-money where possible']:
    setc(Ct, f'B{crow}', '• ' + t_); crow += 1
CT = {'cy': cy, 'cd': cd_, 'cs': cs_, 'csd': csd, 'ca': ca_, 'pv': pv}

# ======================= Scenarios =======================
Sc = wb.create_sheet('Scenarios')
Sc.column_dimensions['A'].width = 4; Sc.column_dimensions['B'].width = 60
for cc in 'CDE': Sc.column_dimensions[cc].width = 17
Sc.column_dimensions['F'].width = 80
setc(Sc, 'B1', 'Scenarios — Bear / Base / Bull', H1)
setc(Sc, 'B2', 'Values below were captured by running this same model with the switch on Inputs set to 1, 2 and 3 (they do not change live). Change the switch to see any scenario across every sheet.', ITAL)
hdr_row(Sc, 4, ['', 'Bear', 'Base', 'Bull', 'What changes'])
setc(Sc, 'F5', 'Bear: 40% fewer new members, first renewals 10 pts lower, monthly churn 1.5 pts higher, CAC +25%. Bull: 40% more members, renewals +8 pts, CAC −10%.', ITAL)
SCR = {}
scr = 6
scen_rows = [
    ('users5', 'Paying users, Mar 2032', NUM), ('arr5', 'ARR at Mar 2032 (₹ lakh)', LAKH),
    ('rev1', 'Revenue FY27-28 (₹ lakh)', LAKH), ('rev2', 'Revenue FY28-29 (₹ lakh)', LAKH), ('rev3', 'Revenue FY29-30 (₹ lakh)', LAKH),
    ('rev4', 'Revenue FY30-31 (₹ lakh)', LAKH), ('rev5', 'Revenue FY31-32 (₹ lakh)', LAKH), ('eb5', 'EBITDA FY31-32 (₹ lakh)', LAKH),
    ('cum', 'Deepest cumulative EBITDA (₹ lakh)', LAKH), ('lowpre', 'Lowest free cash before the seed (₹ lakh)', LAKH),
    ('lowpost', 'Lowest free cash after the seed (₹ lakh)', LAKH), ('cash5', 'Free cash at Mar 2032 (₹ lakh)', LAKH),
    ('cfp', 'Operating cash flow turns positive', None), ('ebp', 'EBITDA turns positive', None),
    ('acq45', 'Acquisition spend FY30-32 (₹ lakh) — the lever we can pull', LAKH), ('ltvcac', 'LTV ÷ CAC (FY28-29)', '0.0"x"'),
    ('pmult', 'Pre-seed multiple at a Mar 2032 exit, 6x ARR', '0.0"x"'),
]
for key, lab, fmt in scen_rows:
    setc(Sc, f'B{scr}', lab, BOLD if key in ('arr5', 'cfp', 'lowpost') else BLK)
    for j, cc in enumerate('CDE'):
        v = CAP[str(j + 1)].get(key) if CAP else None
        setc(Sc, f'{cc}{scr}', v if v is not None else 'run capture', BLK, fmt)
    SCR[key] = scr; scr += 1
scr += 1
setc(Sc, f'B{scr}', 'If Bear happens — what we do (decided in advance)', BOLD, fill=HDR)
for cc in 'CDEF': Sc[f'{cc}{scr}'].fill = HDR
scr += 1
for t_ in ['Trigger: two quarters in a row below 70% of the new-member plan, or first renewals under 35%',
           'Freeze hires that are not engineering or compliance; keep the core team of 8',
           'Cut paid acquisition to the channels with payback under 9 months; lean on referral, campus and employer',
           'Push the Pro mix (voice) and yearly plans; test a ₹1,499 "first-year" Plan price',
           'Bear needs ~₹4.4 Cr more by FY31-32 if nothing changes; cutting two-thirds of FY30-32 acquisition (₹7.1 Cr) frees ~₹4.7 Cr and covers it (see the Bear column above)',
           'Raise the Series A only from strength — never to survive']:
    setc(Sc, f'B{scr}', '• ' + t_); scr += 1

# make the Funding exit block use the captured scenario ARR (same as Returns)
_rv = FX['exit_rows'][0]
setc(Fu, f'B{_rv}', 'ARR at Mar 2032 (₹ lakh) — Low = Bear, Base = live model, High = Bull (Scenarios sheet)')
setc(Fu, f'C{_rv}', f"=Scenarios!C{SCR['arr5']}", GRN, LAKH); setc(Fu, f'E{_rv}', f"=Scenarios!E{SCR['arr5']}", GRN, LAKH)

# ======================= Returns =======================
Rt = wb.create_sheet('Returns')
Rt.column_dimensions['A'].width = 4; Rt.column_dimensions['B'].width = 66
for cc in 'CDE': Rt.column_dimensions[cc].width = 17
Rt.column_dimensions['F'].width = 70
setc(Rt, 'B1', 'Returns — what the pre-seed and seed investors get back', H1)
setc(Rt, 'B2', 'Exit values are illustrations, not promises. Low / Base / High use the Bear / Base / Bull ARR captured on Scenarios. Ownership from the Cap table (after an illustrative Series A).', ITAL)
rt = 4
setc(Rt, f'B{rt}', 'A. Paper mark-up at the seed (Mar 2028, ~11 months after the pre-seed)', BOLD, fill=HDR)
for cc in 'CDEF': Rt[f'{cc}{rt}'].fill = HDR
rt += 1
setc(Rt, f'B{rt}', 'Pre-seed stake value at the seed post-money (₹)'); setc(Rt, f'C{rt}', f"='Cap table'!E{CT['cs']}*'Cap table'!E{CT['pv']}", GRN, RUP); rt += 1
setc(Rt, f'B{rt}', 'Paper multiple on ₹ put in', BOLD); setc(Rt, f'C{rt}', f"=C{rt - 1}/{A['pre_amt']}", BOLD, '0.0"x"'); setc(Rt, f'F{rt}', 'Why invest now and not at the seed: the same rupee buys about twice as much of the company today', ITAL); RT_mark = rt; rt += 2
setc(Rt, f'B{rt}', 'B. Exit in Mar 2032 (5 years) — company sold at a multiple of ARR', BOLD, fill=HDR)
for cc in 'CDEF': Rt[f'{cc}{rt}'].fill = HDR
rt += 1
setc(Rt, f'B{rt}', ''); [setc(Rt, f'{cc}{rt}', t_, BOLD) for cc, t_ in zip('CDE', ['Low (Bear)', 'Base', 'High (Bull)'])]; rt += 1
setc(Rt, f'B{rt}', 'ARR at Mar 2032 (₹ lakh)')
for j, cc in enumerate('CDE'):
    setc(Rt, f'{cc}{rt}', f"=Scenarios!{cc}{SCR['arr5']}", GRN, LAKH)
a5 = rt; rt += 1
setc(Rt, f'B{rt}', 'Multiple of ARR (see Comparables)'); [setc(Rt, f'{cc}{rt}', v, BLUE, '0.0"x"') for cc, v in zip('CDE', [3, 6, 10])]; m5 = rt; rt += 1
setc(Rt, f'B{rt}', 'Company value (₹ crore)'); [setc(Rt, f'{cc}{rt}', f"=IFERROR({cc}{a5}*{cc}{m5}/100,0)", BLK, '#,##0.0') for cc in 'CDE']; v5 = rt; rt += 1
setc(Rt, f'B{rt}', 'Pre-seed share at exit (after illustrative Series A)'); [setc(Rt, f'{cc}{rt}', f"='Cap table'!$F${CT['cs']}", GRN, PCT) for cc in 'CDE']; s5 = rt; rt += 1
setc(Rt, f'B{rt}', 'Pre-seed multiple', BOLD); [setc(Rt, f'{cc}{rt}', f"={cc}{v5}*10000000*{cc}{s5}/{A['pre_amt']}", BOLD, '0.0"x"') for cc in 'CDE']; pm5 = rt; rt += 1
setc(Rt, f'B{rt}', 'Pre-seed IRR (5 years)'); [setc(Rt, f'{cc}{rt}', f"=IF({cc}{pm5}>0,{cc}{pm5}^(1/5)-1,-1)", BLK, PCT) for cc in 'CDE']; rt += 1
setc(Rt, f'B{rt}', 'Seed multiple (4 years)', BOLD); [setc(Rt, f'{cc}{rt}', f"={cc}{v5}*10000000*'Cap table'!$F${CT['csd']}/{A['seed_amt']}", BOLD, '0.0"x"') for cc in 'CDE']; rt += 2
setc(Rt, f'B{rt}', 'C. Exit in Mar 2035 (8 years) — the plan keeps compounding after FY31-32', BOLD, fill=HDR)
for cc in 'CDEF': Rt[f'{cc}{rt}'].fill = HDR
rt += 1
setc(Rt, f'B{rt}', ''); [setc(Rt, f'{cc}{rt}', t_, BOLD) for cc, t_ in zip('CDE', ['Low (Bear)', 'Base', 'High (Bull)'])]; rt += 1
gs = []
for yr, vals in [('FY32-33', [0.35, 0.55, 0.70]), ('FY33-34', [0.25, 0.45, 0.55]), ('FY34-35', [0.20, 0.35, 0.45])]:
    setc(Rt, f'B{rt}', f'ARR growth {yr}'); [setc(Rt, f'{cc}{rt}', v, BLUE, PCT) for cc, v in zip('CDE', vals)]; gs.append(rt); rt += 1
setc(Rt, f'F{gs[0]}', 'Base FY31-32 growth is ~70%; we assume it slows every year', ITAL)
setc(Rt, f'B{rt}', 'ARR at Mar 2035 (₹ crore)', BOLD); [setc(Rt, f'{cc}{rt}', f"=IFERROR({cc}{a5}/100*(1+{cc}{gs[0]})*(1+{cc}{gs[1]})*(1+{cc}{gs[2]}),0)", BOLD, '#,##0.0') for cc in 'CDE']; a8 = rt; rt += 1
setc(Rt, f'B{rt}', 'Multiple of ARR'); [setc(Rt, f'{cc}{rt}', v, BLUE, '0.0"x"') for cc, v in zip('CDE', [3, 6, 10])]; m8 = rt; rt += 1
setc(Rt, f'B{rt}', 'Company value (₹ crore)'); [setc(Rt, f'{cc}{rt}', f"={cc}{a8}*{cc}{m8}", BLK, '#,##0.0') for cc in 'CDE']; v8 = rt; rt += 1
setc(Rt, f'B{rt}', 'Further dilution from a Series B'); [setc(Rt, f'{cc}{rt}', 0.15, BLUE, PCT) for cc in 'CDE']; d8 = rt; rt += 1
setc(Rt, f'B{rt}', 'Pre-seed multiple', BOLD); [setc(Rt, f'{cc}{rt}', f"={cc}{v8}*10000000*'Cap table'!$F${CT['cs']}*(1-{cc}{d8})/{A['pre_amt']}", BOLD, '0.0"x"') for cc in 'CDE']; pm8 = rt; rt += 1
setc(Rt, f'B{rt}', 'Pre-seed IRR (8 years)'); [setc(Rt, f'{cc}{rt}', f"=IF({cc}{pm8}>0,{cc}{pm8}^(1/8)-1,-1)", BLK, PCT) for cc in 'CDE']; rt += 1
setc(Rt, f'B{rt}', 'Seed multiple (7 years)', BOLD); [setc(Rt, f'{cc}{rt}', f"={cc}{v8}*10000000*'Cap table'!$F${CT['csd']}*(1-{cc}{d8})/{A['seed_amt']}", BOLD, '0.0"x"') for cc in 'CDE']; rt += 1
setc(Rt, f'B{rt}', 'Paying members at Mar 2035 if ARPU stays flat (base)'); setc(Rt, f'D{rt}', f"=D{a8}*10000000/Market!$C${MK['arpu']}", BLK, NUM); setc(Rt, f'F{rt}', 'Check against SAM on the Market sheet: still a small share', ITAL); rt += 1
setc(Rt, f'B{rt}', '…as a share of SAM'); setc(Rt, f'D{rt}', f"=D{rt - 1}/Market!$C${MK['sam']}", BLK, '0.0%'); rt += 1
RT = {'mark': RT_mark, 'pm5': pm5, 'pm8': pm8, 'v8': v8, 'a8': a8}

# ======================= Comparables =======================
Cp = wb.create_sheet('Comparables')
for cc, w in zip('ABCDEFGH', [26, 34, 26, 30, 34, 30, 40, 50]): Cp.column_dimensions[cc].width = w
setc(Cp, 'A1', 'Comparables — Indian fintech peers (public figures; company claims marked)', H1)
hdr_row(Cp, 3, ['Company', 'What', 'Price', 'Users / scale', 'Revenue & profit', 'Funding / valuation', 'What it proves for us', 'Source'], start='A')
comps = [
    ('PowerUp Money', 'Subscription MF advice (SEBI RIA)', 'Elite ₹999/yr', '~25,000 paid (Dec 2025) → 100,000+ (Nov 2026)', 'Not disclosed', 'Seed $7.1M (Jun 2025); Series A $12M led by Peak XV (Dec 2025); $10M led by Flourish (Nov 2026)', 'Indians pay ~₹1k/yr for money guidance; 4x paid growth in under a year; top VCs fund RIA-subscription models', 'Entrackr, Inc42 (2025-26)'),
    ('ET Money — Genius', 'Personalised investing guidance', '₹249/month', 'Not disclosed', 'Part of ET Money', 'Times Internet group', 'Our ₹249/month Plan price is an accepted market price', 'ET Money press'),
    ('INDmoney', 'Super-app: net worth, US stocks, broking', 'Free', 'Not disclosed here', 'FY25 operating revenue ₹164 Cr (2.3x); cash loss ₹76 Cr', '$133-154M raised; last priced ~$600-650M (Jan 2022)', '~85% of revenue is recurring; free models burn heavily — we are subscription-first and lean', 'Entrackr, 2 Jan 2026'),
    ('Groww', 'Broking + MF + credit', 'Free MF; broking fees', 'India\'s largest by NSE active users', 'FY25 revenue ₹3,902 Cr; PBT ₹2,464 Cr', 'IPO Nov 2025 ≈ ₹62,000 Cr (~16x FY25 revenue)', 'Young, digital India money users are a giant, profitable market', 'Groww RHP / blog, Nov 2025'),
    ('Kuvera', 'Direct MF platform', 'Free', '3 lakh+ users; ₹50,000 Cr tracked', 'Not disclosed', '~$10M raised; acquired by CRED, Feb 2024 (cash + stock)', 'Strategic buyers acquire money-app user bases — an exit path before IPO', 'TechCrunch, Feb 2024'),
    ('ClearTax', 'Tax filing', 'CA-assisted from ₹1,299', 'Millions of filers', 'Not disclosed', 'Clear (Defmacro) — venture-backed', 'Tax is a paid, seasonal need; our Tax page + ITR pack sit here', 'cleartax.in'),
    ('Fee-only human RIA', 'Full financial plan', '₹20,000-50,000/yr', 'Small books', 'Fee only', '—', 'Our price is 10-25x cheaper than the human version of the same advice', 'Task 8; SEBI fee cap ₹1.51L'),
]
for i, row in enumerate(comps):
    for j, v in enumerate(row):
        c_ = setc(Cp, f'{L(j + 1)}{4 + i}', v, BOLD if j == 0 else BLK); c_.alignment = WRAP
    Cp.row_dimensions[4 + i].height = 62
cr_ = 4 + len(comps) + 1
setc(Cp, f'A{cr_}', 'Multiples we use vs the market', BOLD, fill=HDR)
for cc in 'BCDEFGH': Cp[f'{cc}{cr_}'].fill = HDR
cr_ += 1
for a_, b_ in [('Groww at IPO', '≈ 16x revenue (profitable, at scale)'), ('INDmoney last round', '≈ $650M on today\'s ₹164 Cr revenue ≈ 33x (2022 price, loss-making)'),
               ('Our exit assumptions', '3x (low) · 6x (base) · 10x (high) ARR — well below both')]:
    setc(Cp, f'A{cr_}', a_, BOLD); setc(Cp, f'B{cr_}', b_); cr_ += 1

# ======================= Glossary =======================
Gl = wb.create_sheet('Glossary')
for cc, w in zip('ABCD', [26, 80, 40, 30]): Gl.column_dimensions[cc].width = w
setc(Gl, 'A1', 'Glossary — every term in plain English', H1)
hdr_row(Gl, 3, ['Term', 'What it means', 'NeoDreams number (base)', 'Where in this file'], start='A')
glos = [
    ('MVP', 'Minimum viable product — the smallest version people will pay for. Ours is already beyond MVP: web + iOS/Android apps, AI assistant, tax, dreams, ~3,000 automated checks.', 'TRL 7 (live prototype)', 'Doc §3'),
    ('VPC', 'Value Proposition Canvas — customer jobs, pains, gains vs our pain relievers and gain creators.', 'See doc', 'Doc §4'),
    ('BMC', 'Business Model Canvas — nine boxes: customers, value, channels, relationships, revenue, resources, activities, partners, costs.', 'See doc', 'Doc §4'),
    ('ICP', 'Ideal customer profile — the exact person we sell to first.', '"Daisy", 22-30, first earner', 'Funnel & GTM'),
    ('TAM / SAM / SOM', 'Total market (everyone) / serviceable market (who our product and languages fit) / obtainable market (what our plan captures).', f"=TEXT(Market!C{MK['tam']},\"#,##0\")&\" / \"&TEXT(Market!C{MK['sam']},\"#,##0\")&\" / \"&TEXT(Market!C{MK['som5']},\"#,##0\")&\" people\"", 'Market'),
    ('ARPU', 'Average revenue per user per year.', f"=TEXT(KPIs!G{KR['arpu']},\"₹#,##0\")&\" (FY31-32)\"", 'KPIs'),
    ('MRR / ARR', 'Monthly / annual recurring revenue. ARR = MRR × 12. The size of a subscription business.', f"=\"ARR \"&TEXT(KPIs!G{KR['arr']},\"#,##0\")&\" lakh at Mar 2032\"", 'KPIs'),
    ('Churn', 'Share of paying members who stop paying in a period. Logo churn counts people; revenue churn counts rupees.', f"=TEXT(KPIs!E{KR['chm']},\"0.0%\")&\" a month (FY29-30)\"", 'KPIs'),
    ('Retention / renewal rate', 'Share who keep paying. For yearly plans: share who renew at the end of the year.', f"=\"first renewal \"&TEXT(KPIs!E{KR['r1']},\"0%\")&\", later \"&TEXT(KPIs!E{KR['r2']},\"0%\")", 'Inputs, KPIs'),
    ('CAC', 'Customer acquisition cost — what it costs to win one paying member (ads, offers, referral rewards).', f"=TEXT(KPIs!D{KR['cac']},\"₹#,##0\")&\" blended (FY28-29)\"", 'Inputs, Funnel & GTM'),
    ('LTV', 'Lifetime value — contribution a member brings over their whole life with us (after fees and running cost).', f"=TEXT(KPIs!D{KR['ltv']},\"₹#,##0\")", 'Unit economics'),
    ('LTV ÷ CAC', 'How many rupees a member returns for each rupee spent winning them. Above 3x is healthy.', f"=TEXT(KPIs!D{KR['lc']},\"0.0\")&\"x\"", 'KPIs'),
    ('CAC payback', 'Months of contribution needed to earn back the CAC. Under 12 is healthy.', f"=TEXT(KPIs!D{KR['pb']},\"0.0\")&\" months\"", 'KPIs'),
    ('Gross margin', 'Revenue minus the direct cost of serving members (store/payment fees, AI, data, hosting, support), as a %.', f"=TEXT(KPIs!G{KR['gm']},\"0%\")&\" (FY31-32)\"", 'Projection, KPIs'),
    ('Contribution margin', 'What one member leaves after their own direct costs — before team and overheads.', "='Unit economics'!J10", 'Unit economics'),
    ('EBITDA', 'Earnings before interest, tax, depreciation and amortisation — operating profit, ignoring financing and accounting write-downs.', f"=TEXT(KPIs!G{KR['eb']},\"#,##0\")&\" lakh (FY31-32)\"", 'Projection'),
    ('Burn rate (gross / net)', 'Gross burn = all cash going out each month. Net burn = cash out minus cash in.', f"=TEXT(KPIs!C{KR['mburn']},\"#,##0.0\")&\" lakh/month net (FY27-28)\"", 'Monthly, KPIs'),
    ('Runway', 'Months the cash lasts at the current net burn.', 'See Monthly row "Months of runway"', 'Monthly, Funding'),
    ('Burn multiple', 'Net burn ÷ net new ARR. How many rupees we burn to add one rupee of ARR. Under 1x excellent, 1-2x good.', f"=TEXT(KPIs!F{KR['bm']},\"0.00\")&\"x (FY30-31)\"", 'KPIs'),
    ('Rule of 40', 'Growth % + profit margin % ≥ 40% = a strong software company.', f"=TEXT(KPIs!G{KR['r40']},\"0%\")&\" (FY31-32)\"", 'KPIs'),
    ('Default alive', 'A startup that reaches profit on the cash it already has, without needing another round.', 'Funding sheet test', 'Funding'),
    ('Cohort', 'A group of members who joined in the same month; we track how many still pay over time.', '—', 'Monthly (renewals)'),
    ('Unit economics', 'The profit or loss from one member: price − fees − running cost, against CAC.', '—', 'Unit economics'),
    ('Funnel / conversion rate', 'The steps from first seeing us to paying; conversion = share who move to the next step.', f"=TEXT('Funnel & GTM'!D{GR['i2p']},\"0.0%\")&\" install → paid\"", 'Funnel & GTM'),
    ('GTM', 'Go-to-market — who we sell to first, through which channels, in what order.', '5 phases', 'Funnel & GTM'),
    ('KPI', 'Key performance indicator — a number we commit to track and report.', '—', 'KPIs'),
    ('NPS', 'Net Promoter Score: % promoters (score 9-10) minus % detractors (0-6) on "would you recommend us?". −100 to +100.', 'Target ≥ 40', 'KPIs'),
    ('Moat', 'What stops others copying us: a SEBI RIA licence, years of each member\'s money data + dream history, Hindi/Hinglish voice, trust.', '—', 'Doc §9'),
    ('Flywheel', 'A loop where each part feeds the next: more members → more data → better advice → more dreams reached → more referrals.', '—', 'Doc §9'),
    ('Cap table', 'Who owns what share of the company.', f"=\"Founders \"&TEXT('Cap table'!E{CT['cy']}+'Cap table'!E{CT['cd']},\"0.0%\")&\" after seed\"", 'Cap table'),
    ('iSAFE', 'India\'s version of a SAFE (by 100X.VC): money now, shares later at the next priced round, at a cap or discount. Issued as CCPS.', '₹2 Cr, ₹13 Cr cap', 'Funding, Cap table'),
    ('CCPS', 'Compulsorily convertible preference shares — must turn into ordinary shares later; how iSAFEs and seed rounds are issued in India.', '—', 'Funding'),
    ('Pre-money / post-money', 'Company value before / after the new money goes in. Post = pre + money raised.', 'Seed ₹26 Cr pre / ₹33.5 Cr post', 'Cap table'),
    ('Valuation cap', 'The highest valuation at which an iSAFE converts — protects early investors.', '₹13 Cr post-money', 'Inputs'),
    ('Dilution', 'Your % shrinks when new shares are issued to investors or employees.', '—', 'Cap table'),
    ('ESOP', 'Employee stock option plan — shares set aside to attract and keep the team.', '2% now, 8% after seed', 'Cap table'),
    ('Liquidation preference', 'Investors get their money back first in a sale; 1x non-participating is the founder-friendly standard.', '1x non-participating', 'Cap table'),
    ('Pro-rata right', 'Right for an investor to keep their % by investing in the next round.', 'Offered to pre-seed', 'Cap table'),
    ('Ring-fenced', 'Money kept aside that cannot be spent on running costs (e.g. the SEBI RIA deposit).', '₹10 lakh', 'Licences & capital'),
    ('RIA', 'SEBI Registered Investment Adviser — licensed to give personal investment advice for a fee, no commissions.', 'Target Nov 2027', 'Licences & capital'),
    ('AA / FIU', 'Account Aggregator — RBI framework to fetch bank/MF data with consent; we join as a Financial Information User.', '—', 'Licences & capital'),
    ('ERI', 'e-Return Intermediary — Income Tax registration that allows filing ITRs from inside the app.', '—', 'Licences & capital'),
    ('DPDP', 'Digital Personal Data Protection Act 2023 — India\'s privacy law; we are a data fiduciary.', '—', 'Licences & capital'),
]
for i, (a_, b_, c_, d_) in enumerate(glos):
    rr_ = 4 + i
    setc(Gl, f'A{rr_}', a_, BOLD); x = setc(Gl, f'B{rr_}', b_); x.alignment = WRAP
    setc(Gl, f'C{rr_}', c_, GRN if isinstance(c_, str) and c_.startswith('=') else BLK, PCT if a_ == 'Contribution margin' else None)
    setc(Gl, f'D{rr_}', d_)

# ======================= Dashboard =======================
Db = wb.create_sheet('Dashboard', 1)
Db.column_dimensions['A'].width = 4; Db.column_dimensions['B'].width = 52
for cc in 'CDEFG': Db.column_dimensions[cc].width = 15
Db.column_dimensions['H'].width = 60
setc(Db, 'B1', 'NeoDreams — investor dashboard (live from the model)', H1)
setc(Db, 'B2', f"=\"Scenario shown: \"&CHOOSE({A['scen']},\"Bear\",\"Base\",\"Bull\")&\" · change it on Inputs row 5\"", ITAL)
db = 4
setc(Db, f'B{db}', 'The ask', BOLD, fill=HDR)
for cc in 'CDEFGH': Db[f'{cc}{db}'].fill = HDR
db += 1
for lab, f, fmt, note in [
    ('Pre-seed now (iSAFE, CCPS)', f"={A['pre_amt']}", RUP, 'Apr 2027, gated on: company incorporated + 100 founding members paying + RIA filing ready'),
    ('Valuation cap (post-money)', f"={A['pre_cap']}", RUP, ''),
    ('Most the pre-seed can own', f"={A['pre_amt']}/{A['pre_cap']}", PCT, 'Same as v3 (₹2 Cr for 15.4%); v2 asked ₹3 Cr for 23.1%'),
    ('Paper mark-up at the seed', f"=Returns!C{RT['mark']}", '0.0"x"', '~11 months later'),
    ('Seed later (priced)', f"={A['seed_amt']}", RUP, 'Mar 2028 (month 12), at the seed pre-money below'),
    ('Seed pre-money', f"={A['seed_pre']}", RUP, ''),
    ('Total equity in the 5-year plan', f"={A['pre_amt']}+{A['seed_amt']}", RUP, 'v3: ₹9 Cr · v2: ₹14 Cr'),
    ('Founders after the seed', f"='Cap table'!E{CT['cy']}+'Cap table'!E{CT['cd']}", PCT, ''),
]:
    setc(Db, f'B{db}', lab); setc(Db, f'C{db}', f, GRN, fmt); setc(Db, f'H{db}', note, ITAL); db += 1
db += 1
hdr_row(Db, db, ['Plan at a glance'] + FYS + ['']); db += 1
for lab, key, fmt in [('Paying users (year end)', 'users', NUM), ('ARR at year end (₹ lakh)', 'arr', LAKH), ('Revenue (₹ lakh)', 'rev', LAKH),
                      ('Gross margin', 'gm', PCT), ('EBITDA (₹ lakh)', 'eb', LAKH), ('Burn multiple', 'bm', '0.00"x"'),
                      ('Free cash at year end (₹ lakh)', 'cash', LAKH), ('Headcount', 'hc', NUM)]:
    setc(Db, f'B{db}', lab)
    for j in range(5): setc(Db, f'{FYC[j]}{db}', f"=KPIs!{FYC[j]}{KR[key]}", GRN, fmt)
    db += 1
db += 1
setc(Db, f'B{db}', 'Ten numbers investors check first', BOLD, fill=HDR)
for cc in 'CDEFGH': Db[f'{cc}{db}'].fill = HDR
db += 1
for lab, f, fmt in [
    ('LTV ÷ CAC (blended, FY28-29)', f"=KPIs!D{KR['lc']}", '0.0"x"'),
    ('CAC payback (months)', f"=KPIs!D{KR['pb']}", '0.0'),
    ('Blended CAC FY28-29 (₹)', f"=KPIs!D{KR['cac']}", RUP),
    ('Gross margin FY31-32', f"=KPIs!G{KR['gm']}", PCT),
    ('Peak monthly net burn (₹)', f"={FX['peak']}", RUP),
    ('Lowest free cash before the seed (₹)', f"={FX['prelow']}", RUP),
    ('Operating cash flow turns positive', f"={FX['cfplbl']}", None),
    ('EBITDA turns positive', f"=IF({FX['belbl']}=\"-\",\"after Mar 2032 (FY32-33)\",{FX['belbl']})", None),
    ('Deepest cumulative EBITDA (₹)', f"={FX['cumloss']}", RUP),
    ('Pre-seed multiple at a 2035 exit, base', f"=Returns!D{RT['pm8']}", '0.0"x"'),
]:
    setc(Db, f'B{db}', lab); setc(Db, f'C{db}', f, GRN, fmt); db += 1
db += 1
setc(Db, f'B{db}', 'Milestones the money buys', BOLD, fill=HDR)
for cc in 'CDEFGH': Db[f'{cc}{db}'].fill = HDR
db += 1
_U = lambda m: f"INDEX({mr('users')},1,{m})"
_AR = lambda m: f"INDEX({mr('rev')},1,{m})*12"
_SM = f"{A['seed_month']}"
for when, what in [('Before money (Q1 2027)', 'Company incorporated · trademark filed · 100 founding members paying'),
                   ('Jun 2027', 'Principal Officer hired · SEBI RIA application filed'),
                   ('Nov 2027', 'SEBI RIA granted → personalised advice, direct funds'),
                   ('Mar 2028 — seed', f'="≈ "&TEXT(ROUND({_U(_SM)},-2),"#,##0")&" paying, ≈ ₹"&TEXT({_AR(_SM)}/100000,"0")&" L ARR, licence live, monthly-cohort retention data"'),
                   ('Apr-Jul 2028', 'First yearly renewals (founding members) + first full tax season on NeoDreams'),
                   ('Mar 2030', f'="≈ "&TEXT(ROUND({_U(36)},-3),"#,##0")&" paying, ≈ ₹"&TEXT({_AR(36)}/10000000,"0.0")&" Cr ARR"'),
                   ('Cash-flow positive', f'={FX["cfplbl"]}&" (base case)"'),
                   ('Mar 2032', f'="≈ "&TEXT(ROUND({_U(60)},-3),"#,##0")&" paying, ≈ ₹"&TEXT({_AR(60)}/10000000,"0.0")&" Cr ARR, ~30 people"')]:
    setc(Db, f'B{db}', when, BOLD); setc(Db, f'C{db}', what, GRN if what.startswith('=') else BLK); db += 1

# ======================= Sources (replace) =======================
del wb['Sources']
S = wb.create_sheet('Sources')
S.column_dimensions['A'].width = 90; S.column_dimensions['B'].width = 110
setc(S, 'A1', 'Sources (opened 8-10 Dec 2026)', H1)
src = [
    ('ITRs filed AY 2026-27: 7.8 crore by 31 Aug 2026', 'https://newskarnataka.com/finance/record-7-8-crore-itrs-filed-for-ay-2026-27-till-august-31/01092026/'),
    ('Unique MF investors 6.33 crore (Sep 2026)', 'https://www.5paisa.com/blog/mutual-fund-industry-adds-4-4-million-investors-2026'),
    ('Demat accounts 23.77 crore (Aug 2026, 360 ONE Capital)', 'Reported across Business Standard / Asianet coverage, Sep 2026'),
    ('CAMS: millennials 54% of new MF investors FY19-23', 'https://www.camsonline.com/assets/PDF/newmillennials.pdf'),
    ('INDmoney FY25 revenue ₹164 Cr, cash loss ₹76 Cr', 'https://entrackr.com/news/indmoneys-revenue-jumps-23x-to-rs-164-cr-in-fy25-10965136'),
    ('Groww RHP: FY25 revenue ₹3,901.72 Cr, PBT ₹2,463.78 Cr', 'https://groww.in/blog/groww-files-rhp-to-launch-ipo-on-november-4'),
    ('PowerUp Money Series A $12M (Peak XV), 25,000+ paid, Elite ₹999/yr', 'https://entrackr.com/news/powerup-money-raises-12-mn-in-series-a-round-led-by-peak-xv-10930747'),
    ('CRED acquires Kuvera (Feb 2024)', 'https://techcrunch.com/2024/02/06/cred-acquires-mutual-fund-startup-kuvera-in-wealth-management-push/'),
    ('RevenueCat State of Subscription Apps 2025 (annual-plan year-1 retention median ~28%, via third-party summary)', 'https://www.revenuecat.com/state-of-subscription-apps-2025/'),
    ('India seed funding 9M 2026 (Tracxn); median deal size $1M (Inc42 H1 2026)', 'Tracxn India Tech 9M 2026; Inc42 H1 2026 funding report'),
    ('Fintech CAC ranges by sub-vertical (agency benchmark — indicative)', 'https://upgrowth.in/how-to-reduce-cac-fintech-india/'),
    ('MacBook Air M4 13" India launch price ₹99,900 (16GB/256GB)', 'Apple India launch, Mar 2025 (press coverage)'),
    ('SEBI IA amendments Dec 2024: deposit replaces net worth, fee cap ₹1.51L', 'https://www.azbpartners.com/bank/overhaul-of-the-regulatory-framework-for-investment-advisers-and-research-analysts/'),
    ('IRDAI corporate agent requirements (for the optional, excluded insurance arm)', 'https://policyholder.gov.in/web/guest/requirements-for-license-as-a-corporate-agent'),
    ('Google Play service fees (India: 15% on subscriptions)', 'https://support.google.com/googleplay/android-developer/answer/112622?hl=en'),
    ('Razorpay pricing (2% + GST; subscriptions add-on)', 'https://razorpay.com/pricing/'),
    ('IP India trademark fees (₹4,500 / ₹9,000 per class)', 'https://ipindia.gov.in/Trademarks/form_and_fees_tm'),
    ('Vighnesh Task 3 (56 interviews), Task 8 value map, NeoDreams survey (internal)', 'STRATEGY.md §10; Paywatch8.xlsx'),
    ('Vighnesh Task 2 Part C (Dec 2026): 30 employer targets, 11 HR-benefits platforms, employer-perk price benchmarks (Onsurity ₹145/emp/mo, Ethika ₹3,999/emp/yr)', 'T2 PC.xlsx (internal) — used for the v3.2 enterprise seat price'),
    ('Vighnesh Task 8 v2 (Dec 2026): subscription-only value map, unit-economics cross-check (running cost ₹272 Plan / ₹872 Pro)', 'T8 .xlsx (internal)'),
    ('Previous models (history)', 'NeoDreams-Financial-Model-v3.1.xlsx (D-97), v3 (D-96), v2 (D-90)'),
]
for i, (a_, b_) in enumerate(src):
    setc(S, f'A{4 + i}', a_); setc(S, f'B{4 + i}', b_)


# ======================= What changed (v3.1 → v3.2) =======================
_bp = _os.path.join(_os.path.dirname(_os.path.abspath(__file__ if '__file__' in dir() else OUT)) or '.', 'baseline_v31.json')
_sp = _os.path.join(_os.path.dirname(_os.path.abspath(__file__ if '__file__' in dir() else OUT)) or '.', 'scen_v31.json')
_brp = _os.path.join(_os.path.dirname(_os.path.abspath(__file__ if '__file__' in dir() else OUT)) or '.', 'bridge.json')
BRIDGE = _json.load(open(_brp)) if _os.path.exists(_brp) else None
BASE = _json.load(open(_bp)) if _os.path.exists(_bp) else None
SV3 = _json.load(open(_sp)) if _os.path.exists(_sp) else None
Wc = wb.create_sheet('What changed')
Wc.column_dimensions['A'].width = 4; Wc.column_dimensions['B'].width = 58
for cc in 'CDE': Wc.column_dimensions[cc].width = 17
Wc.column_dimensions['F'].width = 70
setc(Wc, 'B1', 'What changed: v3.1 (14 Dec) → v3.2 (16 Dec 2026)', H1)
setc(Wc, 'B2', 'v3.1 column = values from NeoDreams-Financial-Model-v3.1.xlsx (typed in). v3.2 column = live from this file. The bridge below adds one change at a time.', ITAL)
hdr_row(Wc, 4, ['Input changed', 'v3.1', 'v3.2', '', 'Why'])
w = 5
for lab, a, b, why in [
    ('Plan voice replies (cap / used per month)', '0 / 0', '5 / 3 assumed', 'D-100: Plan gets a taste of the voice assistant; 3 × ₹0.75 × 12 ≈ ₹27 per Plan member per year'),
    ('Scratch-card perks given away (₹ per member per year)', '₹15 (Student/Enterprise ₹10)', '₹6 (Student/Enterprise ₹4)', 'D-100: perks cut to +1/+2 AI reads, +3/+5 questions, Pro 1 day'),
    ('Mix of new members: Plan / Pro / Student', '70% / 15% / 15%', '68% / 17% / 15%', 'ASSUMPTION: 5 free voice replies + usage-aware Pro nudges move ~2 in 100 buyers to Pro. Check with the Task 9 Part D pricing test before relying on it'),
    ('Enterprise seat price (₹ / year, ex-GST)', '₹1,190', '₹1,540', 'Re-based on the new Plan price (~20% below ₹1,922 ex-GST) and Vighnesh\'s employer-perk benchmarks (₹1,740-₹3,999); paid by NEFT so no gateway fee'),
    ('Running cost per member per year (Plan / Pro)', '₹357 / ₹1,082', '₹375 / ₹1,073', 'Plan +₹27 voice −₹9 perks; Pro −₹9 perks. Vighnesh\'s Task 8 estimate is lower (₹272 / ₹872) — we keep the cautious figures'),
]:
    setc(Wc, f'B{w}', lab); setc(Wc, f'C{w}', a); setc(Wc, f'D{w}', b); setc(Wc, f'F{w}', why, ITAL); w += 1
w += 1
hdr_row(Wc, w, ['Result (base case)', 'v3.1', 'v3.2', 'Change', 'Note']); w += 1
def kf(key, j): return f"=KPIs!{FYC[j]}{KR[key]}"
def fxf(key): return f"={FX[key]}"
rows_wc = []
for key, lab, fmt in [('users', 'Paying users', NUM), ('arr', 'ARR at year end (₹ lakh)', LAKH), ('rev', 'Revenue (₹ lakh)', LAKH), ('eb', 'EBITDA (₹ lakh)', LAKH), ('gm', 'Gross margin', PCT), ('cash', 'Free cash at year end (₹ lakh)', LAKH)]:
    for j in (0, 1, 4):
        rows_wc.append((f'{lab}, {FYS[j]}', BASE[key][j] if BASE else None, kf(key, j), fmt))
for key, lab, fmt, scale in [('cac', 'Blended CAC FY28-29 (₹)', RUP, None), ('lc', 'LTV ÷ CAC FY28-29', '0.0"x"', None), ('pb', 'CAC payback FY28-29 (months)', '0.0', None)]:
    rows_wc.append((lab, BASE[key][1] if BASE else None, kf(key, 1), fmt))
for key, lab, fmt in [('pre', 'Pre-seed (₹)', RUP), ('seed', 'Seed (₹)', RUP), ('maxsh', 'Most the pre-seed can own', PCT), ('found', 'Founders after the seed', PCT), ('markup', 'Pre-seed paper mark-up at the seed', '0.0"x"'),
                      ('peak', 'Peak monthly net burn (₹)', RUP), ('prelow', 'Lowest free cash before the seed (₹)', RUP), ('delaycut', 'Default-alive test (seed 6 months late, growth paused) (₹)', RUP), ('cumloss', 'Deepest cumulative EBITDA (₹)', RUP)]:
    rows_wc.append((lab, BASE[key] if BASE else None, fxf(key), fmt))
rows_wc.append(('Operating cash flow turns positive', BASE['cfplbl'] if BASE else None, fxf('cfplbl'), None))
rows_wc.append(('EBITDA turns positive', BASE['belbl'] if BASE else None, f"=IF({FX['belbl']}=\"-\",\"after Mar 2032\",{FX['belbl']})", None))
rows_wc.append(('Pre-seed multiple, exit Mar 2032 at 6x ARR', BASE['pm5'] if BASE else None, f"=Returns!D{RT['pm5']}", '0.0"x"'))
rows_wc.append(('Pre-seed multiple, exit Mar 2035 at 6x ARR', BASE['pm8'] if BASE else None, f"=Returns!D{RT['pm8']}", '0.0"x"'))
if SV3:
    rows_wc.append(('Bear: ARR Mar 2032 (₹ lakh)', SV3['1']['arr5'], f"=Scenarios!C{SCR['arr5']}", LAKH))
    rows_wc.append(('Bull: ARR Mar 2032 (₹ lakh)', SV3['3']['arr5'], f"=Scenarios!E{SCR['arr5']}", LAKH))
    rows_wc.append(('Bear: lowest cash after the seed (₹ lakh)', SV3['1']['lowpost'], f"=Scenarios!C{SCR['lowpost']}", LAKH))
WC0 = w
_rows_wc_placeholder = None
for lab, a, b, fmt in rows_wc:
    setc(Wc, f'B{w}', lab); setc(Wc, f'C{w}', a, BLUE, fmt); setc(Wc, f'D{w}', b, GRN, fmt)
    if isinstance(a, (int, float)):
        setc(Wc, f'E{w}', f"=IFERROR(D{w}-C{w},\"\")", BLK, PCT if fmt == PCT else fmt)
    w += 1
WC = {'start': WC0, 'end': w - 1}
if BRIDGE:
    w += 1
    setc(Wc, f'B{w}', 'Bridge: v3.1 → v3.2, one change at a time (base case; typed in from bridge.py, which rebuilds this model with each step)', BOLD); w += 1
    hdr_row(Wc, w, ['Step', 'ARR Mar 2032 (₹ L)', 'EBITDA FY31-32 (₹ L)', 'Deepest loss (₹ Cr)', 'Lowest cash pre-seed (₹ L) · GM FY28-29 · cash-flow positive']); w += 1
    for b in BRIDGE:
        setc(Wc, f'B{w}', b['label']); setc(Wc, f'C{w}', b['arr5'], BLUE, LAKH); setc(Wc, f'D{w}', b['eb5'], BLUE, LAKH)
        setc(Wc, f'E{w}', b['cumloss'] / 1e7, BLUE, '0.00')
        setc(Wc, f'F{w}', f"₹{b['prelow']/1e5:.1f} L · {b['gm2']*100:.1f}% · {b['cfp']}", ITAL); w += 1
    w += 1
    setc(Wc, f'B{w}', 'Reading it: the voice taste itself costs little (about ₹1 lakh a year of EBITDA per 4,000 Plan members) and the smaller perks more than pay for it. The two upsides are the Pro lift (an assumption to test) and the enterprise price (a pricing decision). Without them, v3.2 ≈ v3.1.', ITAL); w += 1

# order sheets
order = ['Read me', 'Dashboard', 'What changed', 'Inputs', 'Team', 'One-time', 'Licences & capital', 'Monthly', 'Projection', 'KPIs', 'Unit economics',
         'Funnel & GTM', 'Market', 'Funding', 'Cap table', 'Returns', 'Scenarios', 'Value', 'Competitors', 'Comparables', 'Glossary', 'Sources']
wb._sheets = [wb[n] for n in order]
EXTRA_MAP = {'KR': KR, 'GR': GR, 'MK': MK, 'CT': CT, 'SCR': SCR, 'RT': RT, 'WC': WC}
