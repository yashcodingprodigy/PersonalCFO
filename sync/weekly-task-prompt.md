# Weekly scheduled task — "NeoDreams weekly sync"

Create it from the **Scheduled** section in the Claude sidebar. Schedule: **every Monday, 8:40 AM**. Paste this as the prompt:

---

Weekly NeoDreams auto-sync. Keep token use minimal: do NOT open the spreadsheet or read large files.

The project folder is /Users/yash/Claude/Projects/PersonalCFO.

1. Run: `cd <project> && python3 sync/sync.py`
2. If it prints exactly "No changes — nothing to do.", reply with that one line and stop.
3. If it lists NEW DECISIONS: read only those `### D-…` entries in DECISIONS.md. If a decision changes a number the financial model uses (price, limit, cost, usage, team, timeline, funding, target customer, churn, mix), edit finance/assumptions.json (keys are explained in its "labels" section) and add the reason with the D-number to "pending_reasons". If it changes strategy, verticals, rules, risks or the roadmap, edit strategy/route_map.json and add a line to "pending_notes". Then run `python3 sync/sync.py` again. If a decision changes nothing, skip it.
4. If it lists WATCHED CODE CHANGED, look only at the recent diff of those files and do the same as step 3 if a cost or limit moved.
5. If the output says ROUTE MAP REBUILT, re-publish the Cowork artifact `neodreams-route-map` from NeoDreams-Route-Map.html.
6. Reply in at most 8 lines: what changed and the numbers that moved (copy them from the sync summary), then these git commands:

```
cd ~/Claude/Projects/PersonalCFO
git add finance strategy sync CHANGES.md NeoDreams-Financial-Model-LIVE.xlsx NeoDreams-Route-Map.html
git commit -m "Weekly sync: model + route map"
git push
```

Never edit NeoDreams-Financial-Model-LIVE.xlsx or NeoDreams-Route-Map.html by hand. Use plain, simple English.
