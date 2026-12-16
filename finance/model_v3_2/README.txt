Regenerate NeoDreams-Financial-Model-v3.2.xlsx (D-101, 16 Dec 2026):
  python3 bridge.py    # rebuilds v3.1 -> v3.2 one change at a time (STEP 0..4) -> bridge.json (for the 'What changed' sheet)
  python3 capture.py   # Bear/Base/Bull -> scen_capture.json
  python3 build_v3.py NeoDreams-Financial-Model-v3.2.xlsx 2
  then recalculate (LibreOffice recalc.py / open in Excel) and copy to the project root.
STEP env var (default 4 = full v3.2): 0 v3.1 · 1 +Plan 5 voice replies (3 used) · 2 +smaller perks · 3 +Pro mix 17% · 4 +enterprise seat ₹1,540.
baseline_v31.json / scen_v31.json hold the v3.1 numbers for the 'What changed' sheet.
