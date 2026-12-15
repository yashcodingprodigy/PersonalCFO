Regenerate NeoDreams-Financial-Model-v3.1.xlsx (D-97):
  python3 capture.py   # Bear/Base/Bull -> scen_capture.json
  python3 build_v3.py NeoDreams-Financial-Model-v3.1.xlsx 2
  then recalculate (LibreOffice / open in Excel).
  sweep.py <pre> <cap> <seed> <seed_month> <seed_pre> [scenario] tries funding sizes.
baseline_v3.json / scen_v3.json hold the v3 numbers for the "What changed" sheet.
