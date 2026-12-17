#!/usr/bin/env python3
"""NeoDreams auto-sync — keeps the financial model and the route map in step with every change.

    python3 sync/sync.py            # do whatever is needed (fast no-op when nothing changed)
    python3 sync/sync.py --check    # only report what changed, build nothing
    python3 sync/sync.py --force    # rebuild everything

What it watches (cheap hashes — no AI involved):
  1. server/src/config.ts PLANS  -> plan prices copied into finance/assumptions.json automatically
  2. finance/assumptions.json    -> every number the model uses (edit here, with a reason in pending_reasons)
  3. strategy/route_map.json     -> route-map content (edit here, with a note in pending_notes)
  4. DECISIONS.md                -> new D-numbers are listed so someone checks whether they move a number
  5. a few code files that change costs/limits -> listed by name only

When the model inputs change it: rebuilds the model for Bear/Base/Bull, recalculates it, compares the headline
numbers with the last build, writes the change into finance/live/history.json, CHANGES.md, the Excel 'What changed'
sheet and the route map's 'What changed' + 'Numbers' tabs. Output is a short summary (keeps AI token use tiny).
"""
import datetime, glob, hashlib, json, os, re, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIN, LIVE, STRAT = ROOT / 'finance', ROOT / 'finance' / 'live', ROOT / 'strategy'
STATE = ROOT / 'sync' / 'state.json'
ASSUME, SNAP, HIST = FIN / 'assumptions.json', LIVE / 'assumptions.snapshot.json', LIVE / 'history.json'
RM_JSON, RM_TPL, RM_SNAP, RM_HIST = STRAT / 'route_map.json', STRAT / 'route_map.template.html', STRAT / 'route_map.snapshot.json', STRAT / 'route_map_history.json'
RM_OUT, MODEL_OUT, CHANGES = ROOT / 'NeoDreams-Route-Map.html', ROOT / 'NeoDreams-Financial-Model-LIVE.xlsx', ROOT / 'CHANGES.md'
WATCH = ['server/src/config.ts', 'server/src/services/entitlements.ts', 'server/src/services/rewards.ts',
         'server/src/services/actions.ts', 'web/src/lib/pricing.ts', 'server/src/routes/voice.ts']
PY = sys.executable
TODAY = datetime.date.today().isoformat()
ARGS = set(sys.argv[1:])
CHECK, FORCE = '--check' in ARGS, '--force' in ARGS


def h(*parts):
    m = hashlib.sha256()
    for p in parts:
        m.update(p if isinstance(p, bytes) else str(p).encode())
    return m.hexdigest()[:16]


def jload(p, default):
    try:
        return json.loads(Path(p).read_text())
    except Exception:
        return default


def jsave(p, obj):
    Path(p).write_text(json.dumps(obj, indent=1, ensure_ascii=False, default=str))


def find_recalc():
    env = os.environ.get('RECALC')
    if env and Path(env).exists():
        return env
    cands = [ROOT.parent / '.claude' / 'skills' / 'xlsx' / 'scripts' / 'recalc.py'] + [Path(p) for p in glob.glob('/sessions/*/mnt/.claude/skills/xlsx/scripts/recalc.py')]
    for c in cands:
        if c.exists():
            return str(c)
    return None


# ---------- 1. plan prices from code ----------
def code_plans():
    t = (ROOT / 'server/src/config.ts').read_text()
    out = {}
    for key, mk in (('plan', 'plan'), ('pro', 'pro'), ('student', 'stu')):
        m = re.search(rf"\b{key}:\s*\{{[^}}]*?monthly:\s*(\d+),\s*annual:\s*(\d+)[^}}]*?voiceLimit:\s*(\d+)", t)
        if m:
            out[mk] = {'monthly': round(int(m.group(1)) / 100), 'yearly': round(int(m.group(2)) / 100), 'voice_cap': int(m.group(3))}
    return out


def apply_code(A, msgs):
    cp = code_plans()
    for k, v in cp.items():
        P = A['plans'].setdefault(k, {})
        for f in ('monthly', 'yearly'):
            if P.get(f) != v[f]:
                A['pending_reasons'][f'plans.{k}.{f}'] = 'auto: price in server/src/config.ts'
                msgs.append(f"price from code: {k} {f} {P.get(f)} -> {v[f]}")
                P[f] = v[f]
    caps = {k: v['voice_cap'] for k, v in cp.items()}
    return caps


# ---------- 2. diffs ----------
def flat(A):
    out = {}
    for sec in ('inputs', 'plans', 'costs', 'drivers', 'market', 'market_headers'):
        for k, v in (A.get(sec) or {}).items():
            if sec == 'plans':
                for f, x in v.items():
                    out[f'plans.{k}.{f}'] = x
            elif sec == 'market' and isinstance(v, dict):
                out[f'market.{k}'] = v.get('value')
                out[f'market.{k}.label'] = v.get('label')
            else:
                out[f'{sec}.{k}'] = v
    return out


def fmt(v):
    if isinstance(v, float):
        return f'{v:g}'
    if isinstance(v, list):
        return '[' + ', '.join(fmt(x) for x in v) + ']'
    return str(v)


def model_trigger(old, new):
    fo, fn, labels, reasons = flat(old), flat(new), new.get('labels', {}), new.get('pending_reasons', {})
    rows = []
    for k in sorted(set(fo) | set(fn)):
        if k.endswith('.label') or k.startswith('market_headers.'):
            continue
        if fo.get(k) != fn.get(k):
            base = k.rsplit('.', 1)[0] if k.startswith('plans.') or k.endswith('.label') else k
            lab = labels.get(base, k)
            if k.startswith('plans.'):
                lab = f"{labels.get(base, base)} — {k.split('.')[-1]}"
            if k.startswith('market.') and isinstance((new.get('market') or {}).get(k.split('.')[1]), dict):
                lab = new['market'][k.split('.')[1]].get('label', lab)
            why = reasons.get(k) or reasons.get(base) or ''
            rows.append([lab, fmt(fo.get(k)), fmt(fn.get(k)), why])
    if any(fo.get(k) != fn.get(k) for k in set(fo) | set(fn) if k.startswith('market_headers.')):
        rows.append(['Market sheet headings changed', '', '', reasons.get('market_headers.tam', '')])
    return rows


def keyed(lst, keyf):
    return {keyf(x): x for x in lst}


def rm_trigger(old, new):
    if not old:
        return ['Route map created from strategy/route_map.json']
    out = []
    for sec, kf, name in (('V', lambda x: x['id'], lambda x: x['name']), ('PHASES', lambda x: x['name'], lambda x: x['name']),
                          ('RISKS', lambda x: x[0], lambda x: x[0]), ('PEOPLE', lambda x: x[0], lambda x: x[0]),
                          ('SPRINT', lambda x: x[0], lambda x: f"{x[0]} {x[1]}"), ('CROSS', lambda x: x[0], lambda x: x[0])):
        a, b = keyed(old.get(sec, []), kf), keyed(new.get(sec, []), kf)
        title = {'V': 'Vertical', 'PHASES': 'Phase', 'RISKS': 'Risk', 'PEOPLE': 'Role', 'SPRINT': 'Sprint', 'CROSS': 'Cross-cutting'}[sec]
        for k in b.keys() - a.keys():
            out.append(f'{title} added: {name(b[k])}')
        for k in a.keys() - b.keys():
            out.append(f'{title} removed: {name(a[k])}')
        for k in a.keys() & b.keys():
            if a[k] != b[k]:
                if isinstance(a[k], dict):
                    fields = [f for f in set(a[k]) | set(b[k]) if a[k].get(f) != b[k].get(f)]
                    out.append(f"{title} '{name(b[k])}' updated: {', '.join(sorted(fields))}")
                else:
                    out.append(f"{title} '{name(b[k])}' updated")
    for sec in ('meta', 'overview', 'segment', 'people_note', 'sprint_intro', 'SRC'):
        if old.get(sec) != new.get(sec):
            out.append({'meta': 'Title/subtitle', 'overview': 'Big-picture text', 'segment': 'Who we serve', 'people_note': 'Advisory board note',
                        'sprint_intro': 'Sprint intro', 'SRC': 'Sources list'}[sec] + ' updated')
    return out


# ---------- 3. model build ----------
METRIC_ROWS = [  # key, label, how to show, which direction is good
    ('arr5', 'ARR at Mar 2032', 'cr', 'up'), ('rev5', 'Revenue FY31-32', 'cr', 'up'), ('users5', 'Paying users Mar 2032', 'n', 'up'),
    ('eb5', 'EBITDA FY31-32', 'cr', 'up'), ('belbl', 'EBITDA turns positive', 's', None), ('cfplbl', 'Cash flow turns positive', 's', None),
    ('cumloss', 'Deepest cumulative loss', 'crabs', 'down'), ('peak', 'Peak monthly burn', 'l', 'down'), ('prelow', 'Lowest cash before seed', 'l', 'up'),
    ('gm2', 'Gross margin FY28-29', 'pct', 'up'), ('lc2', 'LTV ÷ CAC FY28-29', 'x', 'up'), ('pb2', 'CAC payback FY28-29', 'mo', 'down'),
    ('cac2', 'Blended CAC FY28-29', 'rs', 'down'), ('found', 'Founders own after seed', 'pct', 'up'), ('bear_arr5', 'Bear case ARR Mar 2032', 'cr', 'up'),
]


def headline(m):
    if not m:
        return {}
    g = lambda k, j: (m.get(k) or [None] * 5)[j]
    return {'arr5': g('arr', 4), 'rev5': g('rev', 4), 'users5': g('users', 4), 'eb5': g('eb', 4), 'belbl': m.get('belbl'), 'cfplbl': m.get('cfplbl'),
            'cumloss': m.get('cumloss'), 'peak': m.get('peak'), 'prelow': m.get('prelow'), 'gm2': g('gm', 1), 'lc2': g('lc', 1), 'pb2': g('pb', 1),
            'cac2': g('cac', 1), 'found': m.get('found'), 'bear_arr5': m.get('bear_arr5')}


def show(v, how):
    if v is None or v == '-':
        return 'not by Mar 2032' if how == 's' else '—'
    if how == 's':
        return str(v)
    if how == 'cr':
        return ('−' if v < 0 else '') + f'₹{abs(v) / 100:,.2f} Cr'          # KPIs are in ₹ lakh
    if how == 'crabs':
        return f'₹{abs(v) / 1e7:,.2f} Cr'
    if how == 'l':
        return f'₹{v / 1e5:,.1f} L'
    if how == 'pct':
        return f'{v * 100:.1f}%'
    if how == 'x':
        return f'{v:.1f}x'
    if how == 'mo':
        return f'{v:.1f} months'
    if how == 'rs':
        return f'₹{v:,.0f}'
    return f'{v:,.0f}'


def deltas(before, after):
    b, a = headline(before), headline(after)
    out = []
    for k, lab, how, good in METRIC_ROWS:
        if k not in a or a[k] == b.get(k):
            continue
        if isinstance(a[k], (int, float)) and isinstance(b.get(k), (int, float)):
            if abs(a[k] - b[k]) < 1e-6 * max(1, abs(b[k])):
                continue
        out.append(f'{lab}: {show(b.get(k), how)} → {show(a[k], how)}')
    return out


def build_model(recalc):
    env = {**os.environ, 'RECALC': recalc}
    subprocess.run([PY, 'capture.py'], cwd=LIVE, env=env, check=True, capture_output=True)
    subprocess.run([PY, 'build_live.py', 'model.xlsx', '2'], cwd=LIVE, check=True, capture_output=True)
    r = subprocess.run([PY, recalc, 'model.xlsx', '180'], cwd=LIVE, check=True, capture_output=True, text=True)
    rj = json.loads(r.stdout[r.stdout.index('{'):])
    if rj.get('total_errors'):
        raise SystemExit(f"Model has {rj['total_errors']} formula errors: {rj.get('error_summary')}")
    subprocess.run([PY, 'metrics.py', 'model.xlsx', 'metrics.json'], cwd=LIVE, check=True, capture_output=True)
    m = jload(LIVE / 'metrics.json', {})
    cap = jload(LIVE / 'scen_capture.json', {})
    if cap.get('1'):
        m['bear_arr5'] = cap['1'].get('arr5')
    shutil.copy(LIVE / 'model.xlsx', MODEL_OUT)
    return m


def tline(t, sep=' — '):
    lab, a, b, why = (list(t) + ['', '', '', ''])[:4]
    core = f'{lab}: {a} → {b}' if (a or b) else lab
    return core + (f'{sep}{why}' if why else '')


# ---------- 4. route map ----------
def numbers_block(m, prev):
    if not m:
        return None
    a, b = headline(m), headline(prev)
    cards = []
    for k, lab, how, good in METRIC_ROWS:
        if k not in a:
            continue
        note, tone = '', ''
        if prev and isinstance(a[k], (int, float)) and isinstance(b.get(k), (int, float)) and abs(a[k] - b[k]) > 1e-6 * max(1, abs(b[k])):
            better = (a[k] > b[k]) if good == 'up' else (abs(a[k]) < abs(b[k]) if good == 'down' else None)
            note, tone = f'was {show(b[k], how)}', ('good' if better else 'bad') if better is not None else ''
        elif prev and a[k] != b.get(k) and how == 's':
            note = f'was {show(b.get(k), how)}'
        cards.append([lab, show(a[k], how), note, tone])
    return {'built': m.get('_built', TODAY), 'cards': cards}


def build_route_map(state):
    rm = jload(RM_JSON, None)
    if rm is None:
        return
    model_hist = jload(HIST, [])
    rm_hist = jload(RM_HIST, [])
    log = []
    for e in rm_hist:
        log.append({'date': e['date'], 'kind': 'Route map', 'lines': e['lines'], 'effect': []})
    for e in model_hist:
        lines = [tline(t) for t in e.get('trigger', [])]
        log.append({'date': e['date'], 'kind': 'Financial model', 'lines': lines or ['First live build'], 'effect': deltas(e.get('before'), e.get('after'))})
    log.sort(key=lambda x: x['date'], reverse=True)
    prev = model_hist[-1].get('before') if model_hist else None
    nb = numbers_block(state.get('metrics'), prev)
    data = {k: v for k, v in rm.items() if not k.startswith('_') and k != 'pending_notes'}
    tpl = RM_TPL.read_text()
    js = lambda o: json.dumps(o, ensure_ascii=False).replace('</', '<\\/')
    html = (tpl.replace('/*__DATA__*/null', js(data)).replace('/*__NUMBERS__*/null', js(nb))
               .replace('/*__CHANGELOG__*/[]', js(log[:40])).replace("/*__BUILT__*/''", js(TODAY)))
    RM_OUT.write_text(html)


def prepend_changes(title, lines, effect):
    head = '# NeoDreams — change log (written by sync/sync.py)\n\nNewest first. Each entry = something that changed in the product, the plan or the numbers, and what it did to the financial model.\n\n<!-- entries -->\n'
    body = CHANGES.read_text().split('<!-- entries -->\n', 1)[-1] if CHANGES.exists() else ''
    entry = f'## {TODAY} — {title}\n' + ''.join(f'- {l}\n' for l in lines)
    if effect:
        entry += '\n**Effect on the numbers:**\n' + ''.join(f'- {l}\n' for l in effect)
    CHANGES.write_text(head + entry + '\n' + body)


# ---------- main ----------
def main():
    state = jload(STATE, {})
    A = jload(ASSUME, None)
    if A is None:
        raise SystemExit('finance/assumptions.json missing')
    A.setdefault('pending_reasons', {})
    report, auto_msgs = [], []

    caps = apply_code(A, auto_msgs)
    if auto_msgs and not CHECK:
        jsave(ASSUME, A)

    # decisions
    dec = re.findall(r'^### (D-(\d+)) — (.+)$', (ROOT / 'DECISIONS.md').read_text(), re.M)
    last = state.get('last_decision', max([int(n) for _, n, _ in dec] or [0]))
    new_dec = [f'{d} {t[:70]}' for d, n, t in dec if int(n) > last]
    # watched code
    wh = {f: h((ROOT / f).read_bytes()) for f in WATCH if (ROOT / f).exists()}
    code_changed = [f for f, v in wh.items() if state.get('watch', {}).get(f) not in (None, v)]
    if state.get('voice_caps') and state['voice_caps'] != caps:
        report.append(f"Voice caps changed in config.ts {state['voice_caps']} -> {caps}: check costs.voice in assumptions.json")

    model_files = [LIVE / 'build_live.py', LIVE / 'extra_live.py', LIVE / 'capture.py', LIVE / 'metrics.py']
    core = {k: v for k, v in A.items() if k not in ('pending_reasons', 'labels', '_read_me')}
    mh = h(json.dumps(core, sort_keys=True), *[p.read_bytes() for p in model_files])
    rm = jload(RM_JSON, {})
    rcore = {k: v for k, v in rm.items() if k not in ('pending_notes', '_read_me')}
    rh = h(json.dumps(rcore, sort_keys=True), RM_TPL.read_bytes() if RM_TPL.exists() else b'', (ROOT / 'sync' / 'sync.py').read_bytes())
    model_due = FORCE or mh != state.get('model_hash')
    rm_due = FORCE or rh != state.get('rm_hash') or model_due

    if CHECK:
        print('CHECK ONLY')
        print(' model inputs changed' if model_due else ' model up to date')
        print(' route map changed' if rm_due and not model_due else ' route map up to date' if not rm_due else ' route map will rebuild with the model')
        for l in auto_msgs + report:
            print(' ', l)
        if new_dec: print(' new decisions to review:', '; '.join(new_dec))
        if code_changed: print(' watched code changed:', ', '.join(code_changed))
        return

    summary = []
    if model_due:
        recalc = find_recalc()
        if not recalc:
            print('Model inputs changed but no recalculation engine here (LibreOffice). Run this inside a Claude session.')
            model_due = False
        else:
            old = jload(SNAP, None)
            trig = model_trigger(old, A) if old else [['First live build', '', '', 'Starting point = model v3.2 (D-101)']]
            if old and not trig:
                trig = [['Forced rebuild (no input values changed)' if FORCE else 'Model code changed (no input values changed)', '', '', '' if FORCE else 'finance/live/*.py edited']]
            hist = jload(HIST, [])
            before = state.get('metrics')
            hist.append({'date': TODAY, 'trigger': trig, 'before': before, 'after': None})
            jsave(HIST, hist)
            m = build_model(recalc)
            m['_built'] = TODAY
            hist[-1]['after'] = m
            jsave(HIST, hist)
            state['metrics'] = m
            A['pending_reasons'] = {}
            A['labels'] = jload(LIVE / 'model.xlsx.effective.json', {}).get('labels', A.get('labels', {}))
            jsave(ASSUME, A)
            jsave(SNAP, {k: v for k, v in A.items() if k not in ('pending_reasons', '_read_me')})
            eff = deltas(before, m) if before else []
            prepend_changes('Financial model updated', [tline(t) for t in trig], eff)
            summary.append('MODEL REBUILT → NeoDreams-Financial-Model-LIVE.xlsx')
            summary += ['  ' + tline(t, ' — ')[:160] for t in trig[:8]] + (['  …'] if len(trig) > 8 else [])
            summary += ['  = ' + e for e in eff[:10]]
            state['model_hash'] = mh

    if rm_due:
        old_rm = jload(RM_SNAP, None)
        lines = rm_trigger(old_rm, rm)
        notes = rm.get('pending_notes') or []
        if lines or notes:
            rh_list = jload(RM_HIST, [])
            rh_list.append({'date': TODAY, 'lines': notes + lines})
            jsave(RM_HIST, rh_list)
            if notes or old_rm:
                prepend_changes('Route map updated', notes + lines, [])
        rm['pending_notes'] = []
        jsave(RM_JSON, rm)
        jsave(RM_SNAP, {k: v for k, v in rm.items() if k not in ('pending_notes', '_read_me')})
        build_route_map(state)
        summary.append('ROUTE MAP REBUILT → NeoDreams-Route-Map.html' + (f" ({len(notes + lines)} changes)" if (notes or lines) else ' (numbers refreshed)'))
        summary += ['  ' + l for l in (notes + lines)[:8]]
        rcore = {k: v for k, v in rm.items() if k not in ('pending_notes', '_read_me')}
        state['rm_hash'] = h(json.dumps(rcore, sort_keys=True), RM_TPL.read_bytes(), (ROOT / 'sync' / 'sync.py').read_bytes())

    if new_dec:
        summary.append('NEW DECISIONS — check if they change a number or the route map: ' + '; '.join(new_dec))
    if code_changed:
        summary.append('WATCHED CODE CHANGED (may affect costs/limits): ' + ', '.join(code_changed))
    summary += auto_msgs + report

    state.update({'last_decision': max([int(n) for _, n, _ in dec] or [last]), 'watch': wh, 'voice_caps': caps, 'last_run': TODAY})
    jsave(STATE, state)
    print('\n'.join(summary) if summary else 'No changes — nothing to do.')


if __name__ == '__main__':
    main()
