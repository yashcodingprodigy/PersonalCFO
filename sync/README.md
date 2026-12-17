# Auto-sync: financial model + route map (D-104)

One command keeps `NeoDreams-Financial-Model-LIVE.xlsx` and `NeoDreams-Route-Map.html` in step with everything we change.

```
python3 sync/sync.py            # normal run — prints "No changes — nothing to do." in ~0.05 s when nothing moved
python3 sync/sync.py --check    # just say what changed
python3 sync/sync.py --force    # rebuild everything
```

## Where things live

| What | File | Who edits it |
|---|---|---|
| Every number the model uses | `finance/assumptions.json` | Claude / you (never edit the Excel) |
| Why a number changed | `pending_reasons` in the same file (`"drivers.mchurn": "D-103: …"`) | whoever changes the number |
| Plan prices | copied automatically from `server/src/config.ts` | nobody — change the code |
| Route-map content | `strategy/route_map.json` | Claude / you |
| Why the route map changed | `pending_notes` in the same file | whoever changes it |
| Model generator | `finance/live/build_live.py` + `extra_live.py` (v3.2 logic + overrides) | only for new model structure |
| Change history | `CHANGES.md`, `finance/live/history.json`, `strategy/route_map_history.json` | written by sync.py |

## What one run does

1. Copies plan prices from `config.ts` into `assumptions.json` (and logs it).
2. Hashes the inputs. If nothing changed, it stops straight away.
3. If model inputs changed: builds Bear/Base/Bull, recalculates (LibreOffice), reads the headline numbers, compares them with the last
   build, writes the change + effect into `CHANGES.md`, `history.json` and the Excel **What changed** sheet, and copies the file to
   `NeoDreams-Financial-Model-LIVE.xlsx`.
4. If the route map or the numbers changed: rebuilds `NeoDreams-Route-Map.html` from the template, with fresh **Numbers** and
   **What changed** tabs.
5. Lists new `D-` decisions in `DECISIONS.md` and edited cost/limit code files, so someone checks whether they should move a number.

## Why it's cheap on tokens

All the heavy work is a plain Python script; Claude never opens the spreadsheet. A typical change = edit 1–3 lines of JSON + run
one command + read a ~15-line summary. When nothing changed the summary is one line. The weekly scheduled check
(“NeoDreams weekly sync”) runs the same script and stops immediately when nothing moved.

## Needs

Python 3 + openpyxl. The recalculation step needs LibreOffice (available inside Claude sessions). On a Mac without LibreOffice the
script says so and skips the model build — run it from a Claude session.

After a route-map rebuild inside Cowork, re-publish the artifact `neodreams-route-map` from `NeoDreams-Route-Map.html`.
