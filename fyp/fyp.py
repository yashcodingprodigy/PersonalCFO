#!/usr/bin/env python3
"""VIII-semester project paperwork for NeoDreams (MIT / SBSHM format).

Source of truth: fyp/project.json. Outputs go to fyp/out/.

  python3 fyp/fyp.py build                 # Work-Done-Log.docx + Meeting-Minutes.docx (+ PDFs if LibreOffice is installed)
  python3 fyp/fyp.py status                # current week, its dates, and this week's git commits (raw material for "Work Done")
  python3 fyp/fyp.py add-done "text" [--week N]
  python3 fyp/fyp.py add-meeting --date 2026-12-10 --mode "In person" --agenda "..." --discussion "..." \
                                 --decisions "..." --actions "..." [--attendees "..."]
  python3 fyp/fyp.py remark --week N "guide's remark"   # type the guide's remark after he reviews

Needs: pip install python-docx   (PDF export needs LibreOffice: brew install --cask libreoffice)
"""
import argparse, datetime as dt, json, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'project.json')
OUT = os.path.join(HERE, 'out')
REPO = os.path.dirname(HERE)


def load():
    with open(DATA, encoding='utf-8') as f:
        return json.load(f)


def save(d):
    with open(DATA, 'w', encoding='utf-8') as f:
        json.dump(d, f, indent=2, ensure_ascii=False)
        f.write('\n')


def week_dates(meta, n):
    start = dt.date.fromisoformat(meta['start_date']) + dt.timedelta(weeks=n - 1)
    return start, start + dt.timedelta(days=6)


def current_week(meta, today=None):
    today = today or dt.date.today()
    n = (today - dt.date.fromisoformat(meta['start_date'])).days // 7 + 1
    return max(1, min(16, n))


def fmt(d):
    return d.strftime('%d %b %Y').lstrip('0')


# ---------------------------------------------------------------- documents
def _doc():
    from docx import Document
    from docx.shared import Pt, Inches
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    d = Document()
    s = d.sections[0]
    s.page_width, s.page_height = Inches(8.5), Inches(11)          # template is US Letter
    s.left_margin = s.right_margin = Inches(1)
    s.top_margin = s.bottom_margin = Inches(1)
    st = d.styles['Normal']; st.font.name = 'Aptos'; st.font.size = Pt(11)
    st.element.rPr.rFonts.set('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia', 'Aptos')
    st.paragraph_format.space_after = Pt(0)
    for i, (t, ital) in enumerate([('MANIPAL ACADEMY OF HIGHER EDUCATION', False),
                                   ('MANIPAL INSTITUTE OF TECHNOLOGY', False),
                                   ('SCHOOL OF BASIC SCIENCES, HUMANITIES AND MANAGEMENT', True)]):
        p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run(t); r.bold = True; r.italic = ital; r.font.size = Pt(12)
    d.add_paragraph().paragraph_format.space_after = Pt(10)
    return d


def _field(d, label, value):
    from docx.shared import Pt
    p = d.add_paragraph(); p.paragraph_format.space_after = Pt(10)
    r = p.add_run(f'{label}: '); r.bold = True
    if value: p.add_run(value)


def _cell(cell, text, bold=False, size=10):
    from docx.shared import Pt
    cell.text = ''
    lines = text if isinstance(text, list) else [text]
    for i, line in enumerate(lines):
        p = cell.paragraphs[0] if i == 0 else cell.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run(line); r.bold = bold; r.font.size = Pt(size)


def _widths(table, inches):
    from docx.shared import Inches
    from docx.oxml.ns import qn
    from docx.oxml import OxmlElement
    table.autofit = False
    tblPr = table._tbl.tblPr
    lay = OxmlElement('w:tblLayout'); lay.set(qn('w:type'), 'fixed'); tblPr.append(lay)
    for col, w in zip(table.columns, inches):
        col.width = Inches(w)                      # tblGrid (LibreOffice/Google Docs read this)
    for row in table.rows:
        for c, w in zip(row.cells, inches):
            c.width = Inches(w)                    # tcW (Word reads this)


def build_log(d):
    m = d['meta']; doc = _doc()
    _field(doc, 'Project Title', m['project_title'])
    _field(doc, 'Student Name', m['student_name'])
    _field(doc, 'Enrollment ID', m['enrollment_id'])
    _field(doc, 'Primary Guide Name', m['primary_guide'])
    _field(doc, 'Secondary Guide Name', m.get('secondary_guide') or '')
    t = doc.add_table(rows=1, cols=5); t.style = 'Table Grid'
    for c, h in zip(t.rows[0].cells, ['Week', 'Planned Task', 'Work Done', 'Guide Remarks', 'Guide Signature']):
        _cell(c, h, bold=True, size=11)
    for w in d['weeks']:
        a, b = week_dates(m, w['week'])
        row = t.add_row().cells
        _cell(row[0], [str(w['week']), f'{a:%d %b}–{b:%d %b}'], bold=False, size=9)
        row[0].paragraphs[0].runs[0].bold = True
        row[0].paragraphs[0].runs[0].font.size = __import__('docx').shared.Pt(11)
        _cell(row[1], w['planned'])
        _cell(row[2], ['• ' + x for x in w['done']] if w['done'] else '')
        _cell(row[3], w.get('guide_remarks', ''))
        _cell(row[4], '')
    _widths(t, [0.7, 1.6, 2.15, 1.1, 0.95])
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, 'Work-Done-Log.docx'); doc.save(path); return path


def build_minutes(d):
    from docx.shared import Pt
    m = d['meta']; doc = _doc()
    p = doc.add_paragraph(); r = p.add_run('Minutes of Meetings with the Project Guide'); r.bold = True; r.font.size = Pt(13)
    p.paragraph_format.space_after = Pt(10)
    _field(doc, 'Project Title', m['project_title'])
    _field(doc, 'Student Name', f"{m['student_name']} ({m['enrollment_id']})")
    _field(doc, 'Primary Guide Name', m['primary_guide'])
    if not d['meetings']:
        doc.add_paragraph('No meetings recorded yet.')
    for i, mt in enumerate(sorted(d['meetings'], key=lambda x: x['date']), 1):
        q = doc.add_paragraph(); q.paragraph_format.space_before = Pt(12); q.paragraph_format.space_after = Pt(4)
        rr = q.add_run(f"Meeting {i} — {fmt(dt.date.fromisoformat(mt['date']))}"); rr.bold = True
        t = doc.add_table(rows=0, cols=2); t.style = 'Table Grid'
        for label, key in [('Mode', 'mode'), ('Attendees', 'attendees'), ('Agenda', 'agenda'), ('Discussion', 'discussion'),
                           ('Decisions', 'decisions'), ('Action items (owner, due)', 'actions'), ('Next meeting', 'next')]:
            v = mt.get(key, '')
            row = t.add_row().cells
            _cell(row[0], label, bold=True); _cell(row[1], v if isinstance(v, list) else str(v))
        row = t.add_row().cells; _cell(row[0], 'Guide signature', bold=True); _cell(row[1], '')
        _widths(t, [1.7, 4.8])
    path = os.path.join(OUT, 'Meeting-Minutes.docx'); os.makedirs(OUT, exist_ok=True); doc.save(path); return path


def to_pdf(paths):
    soffice = shutil.which('soffice') or shutil.which('libreoffice') or \
        ('/Applications/LibreOffice.app/Contents/MacOS/soffice' if os.path.exists('/Applications/LibreOffice.app/Contents/MacOS/soffice') else None)
    if not soffice:
        print('  (PDF skipped: LibreOffice not found — open the .docx in Word and Save As PDF)'); return
    has_aptos = False
    try:
        has_aptos = 'aptos' in subprocess.run(['fc-list'], capture_output=True, text=True).stdout.lower()
    except Exception:
        has_aptos = sys.platform == 'darwin'          # Macs with Microsoft Office have Aptos
    import tempfile
    for p in paths:
        src = p
        if not has_aptos:                             # PDF only: swap to Carlito (similar sans) so the layout holds
            from docx import Document
            doc = Document(p); doc.styles['Normal'].font.name = 'Carlito'
            src = os.path.join(tempfile.mkdtemp(), os.path.basename(p)); doc.save(src)
        subprocess.run([soffice, '--headless', '--convert-to', 'pdf', '--outdir', OUT, src],
                       check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print('  ' + p.replace('.docx', '.pdf'))


# ---------------------------------------------------------------- commands
def cmd_build(a):
    d = load()
    paths = [build_log(d), build_minutes(d)]
    print('Built:'); [print('  ' + p) for p in paths]
    if not a.no_pdf: to_pdf(paths)


def cmd_status(a):
    d = load(); m = d['meta']
    n = a.week or current_week(m); s, e = week_dates(m, n)
    w = d['weeks'][n - 1]
    print(f"Week {n} of 16: {fmt(s)} – {fmt(e)}")
    print(f"Planned: {w['planned']}")
    print(f"Logged so far: {len(w['done'])} item(s)")
    for x in w['done']: print('  • ' + x)
    try:
        out = subprocess.run(['git', '-C', REPO, 'log', f'--since={s} 00:00', f'--until={e} 23:59', '--pretty=%ad  %s', '--date=short'],
                             capture_output=True, text=True).stdout.strip()
        print('\nCommits this week (raw material for Work Done):')
        print(out or '  (none)')
    except Exception:
        pass
    print('\nOpen deadlines:')
    for x in d['deadlines']:
        if x['status'] != 'done': print(f"  {x['due']}  {x['what']}")


def cmd_add_done(a):
    d = load(); n = a.week or current_week(d['meta'])
    d['weeks'][n - 1]['done'].append(a.text.strip()); save(d)
    print(f'Added to week {n}.')


def cmd_remark(a):
    d = load(); d['weeks'][a.week - 1]['guide_remarks'] = a.text.strip(); save(d)
    print(f'Remark saved for week {a.week}.')


def cmd_add_meeting(a):
    d = load()
    d['meetings'].append({k: v for k, v in dict(date=a.date, mode=a.mode, attendees=a.attendees, agenda=a.agenda,
                                                 discussion=a.discussion, decisions=a.decisions, actions=a.actions,
                                                 next=a.next).items() if v})
    save(d); print('Meeting added.')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    b = sub.add_parser('build'); b.add_argument('--no-pdf', action='store_true'); b.set_defaults(f=cmd_build)
    s = sub.add_parser('status'); s.add_argument('--week', type=int); s.set_defaults(f=cmd_status)
    x = sub.add_parser('add-done'); x.add_argument('text'); x.add_argument('--week', type=int); x.set_defaults(f=cmd_add_done)
    r = sub.add_parser('remark'); r.add_argument('--week', type=int, required=True); r.add_argument('text'); r.set_defaults(f=cmd_remark)
    mt = sub.add_parser('add-meeting')
    mt.add_argument('--date', required=True); mt.add_argument('--mode', default='In person')
    mt.add_argument('--attendees', default='Mr. Suhas D Prabhu (guide), Yash Saini')
    for k in ('agenda', 'discussion', 'decisions', 'actions', 'next'): mt.add_argument('--' + k, default='')
    mt.set_defaults(f=cmd_add_meeting)
    a = ap.parse_args(); a.f(a)


if __name__ == '__main__':
    main()
