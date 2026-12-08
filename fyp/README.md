# VIII-semester project — NeoDreams (incubated venture)

Yash Saini · 230958090 · B.Tech CSFT · Primary guide: **Mr. Suhas D Prabhu** (suhas.prabhu@manipal.edu)
Project coordinator: Dr. Shilpa Shetty H · Incubator: MAHE Innovation Centre (Dr. Mathew Peter)

## What the department requires (from the guidelines + coordinator mails)

| # | Requirement | How we meet it | Status |
|---|---|---|---|
| 1 | Domain: Fintech / CS / Management | Fintech | ✓ |
| 2 | Guide consent letter to AB2 office by 30 Nov | Submitted; guide allotted (Suhas D Prabhu) | ✓ |
| 3 | Minimum **16 weeks**, certified by the concerned authority | Week 1 = 7 Dec 2026 (`start_date` in `project.json`). Certificate from MAHE Innovation Centre at the end | Open |
| 4 | Report to guide periodically; **meeting minutes** | `Meeting-Minutes.docx` from `project.json → meetings` | Ongoing |
| 5 | **Sign the attendance register daily** | Physical register in the department — confirm with Suhas sir how this applies to an incubated founder | Ask guide |
| 6 | **Weekly work-done log** in the given template, updated under the guide, submitted at final evaluation | `Work-Done-Log.docx` (same layout as the template: header, 5 fields, Week / Planned Task / Work Done / Guide Remarks / Guide Signature, 16 weeks) | Ongoing |
| 7 | Mid-term assessment by **15 Mar 2027** | Planned week 13 | Open |
| 8 | End-term by **30 Apr 2027**, in person, ≥ 30 days after mid-term | Planned after week 16 | Open |
| 9 | Report approved by guide; **plagiarism < 15%, AI content < 20%** | Write the report yourself; use `Report-Outline.md` only as a plan | Open |
| 10 | Report sections: Introduction, Literature Review, Objectives, Hypothesis, Methodology, Data Analysis, Discussion & Conclusion, Implications, Limitations & future scope | `Report-Outline.md` | Open |
| 11 | Report formatting template | "Will be shared shortly" by the coordinator — add it here when it arrives | Waiting |

## The weekly routine (2 minutes)

1. Tell Claude: **"update my FYP log"** (optionally add what you did offline: meetings, calls, interviews).
   Claude reads that week's commits, `DECISIONS.md` and what you said, writes plain-English bullets into
   `fyp/project.json`, rebuilds the documents and gives you the git commands.
2. Open `fyp/out/Work-Done-Log.pdf`, take it to Suhas sir, get the remark + signature for that week.
3. Tell Claude the remark ("week 3 remark: …") so the next build carries it.
4. After every guide meeting, tell Claude the date + what was discussed → it goes into `Meeting-Minutes.docx`.

## Run it yourself (optional)

```bash
cd ~/Claude/Projects/PersonalCFO
pip3 install python-docx                  # once
python3 fyp/fyp.py status                 # this week, its dates, this week's commits, open deadlines
python3 fyp/fyp.py add-done "Ran 8 user interviews in Manipal"          # adds to the current week
python3 fyp/fyp.py remark --week 1 "Good start. Add the literature list next week."
python3 fyp/fyp.py add-meeting --date 2026-12-10 --agenda "Project scope" --discussion "..." --decisions "..." --actions "..."
python3 fyp/fyp.py build                  # writes fyp/out/*.docx (+ PDFs if LibreOffice is installed)
```

If LibreOffice isn't installed, open the `.docx` in Word and use File → Save As → PDF.

## Files

- `project.json` — the single source of truth (title, guide, start date, 16 weekly plans, work done, guide remarks, meetings, deadlines)
- `fyp.py` — builds the documents
- `out/Work-Done-Log.docx|pdf`, `out/Meeting-Minutes.docx|pdf` — what you print and get signed
- `Report-Outline.md` — maps each required report section to the evidence we already have
