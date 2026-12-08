# House finder: current state

**Last updated:** 2026-12-08 07:40 (Madrid), by Claude on the Pi (first real Pi run checked)

## Status
- Since the night of 7 Dec the whole system runs on the kitchen Pi. The MSI is no longer needed.
  - **06:12 update**: cron → `pi/run-update.sh` → `pi/update.js` (plain node, no Claude). A visible Chromium on a virtual screen (Xvfb, installed) drives the same libraries as RUNBOOK.md (browser_lib, portals_lib, tp_lib), then apply.js, build_uni.js, commit and push. Log: `~/hf-runner/logs/<date>-update.log`, summary `datos/state/pi_run.json`.
  - **Dashboard on the home Wi-Fi**: http://kitchen.local:8090 (or http://192.168.1.67:8090). `pi/server.js` (plain node, cron @reboot + every 10 min via `pi/serve.sh`, log `~/hf-runner/logs/server.log`) serves the dashboard from the runner clone and keeps the 👍/👎 votes in `~/hf-runner/votes.json` (master copy). A shim replaces claude.ai's database in the page. `pi/votes-export.js` copies the votes to `datos/state/votes.json` before the update and the email (backup in GitHub).
  - **Email 08:42–22:42 every 2 h**: cron → `pi/run-task.sh mail` → `pi/tasks/mail.md` (claude -p, Gmail). Links to the Wi-Fi dashboard.
  - The claude.ai dashboard artifact is frozen (last version 7 Dec); the 07:40 publish task (trig_01XBCRMdiNqMZMpVQsZVPJBZ) is **disabled**. Votes made there are not used.
- Cloud tasks "Casas: actualización diaria" and "Casas: email diario" are **disabled** (they could not push to GitHub). Do not re-enable both systems at once (double hits on Idealista from the same home IP).
- **First real Pi run 8 Dec: OK** (06:12–07:25, 62 min): 2.147 homes, 30 new (Fotocasa 22, Idealista 7, Todopisos 1), 13 withdrawn, 30 price changes; pushed; Wi-Fi dashboard shows 8 Dec; 21 votes.
- Full test on a copy (7 Dec evening): Fotocasa check OK (1 min), new ads OK (Idealista 7 + Fotocasa 18), Todopisos OK, Idealista check 220/318 and yaencontre 30/91 before the portal slows down. Build OK (2.139 rows).

## Lessons (Pi browser)
- Idealista blocks headless Chromium; a visible Chromium on Xvfb passes its automatic check.
- Chrome treats the Xvfb window as hidden and runs page timers once a minute: the throttling flags in `pi/update.js` are required.
- Idealista allows ~60 quick requests, then ~200 more in batches (20 + 60 s pause), then slows down. Checks stop gracefully and start at a rotating offset each day.
- Never `pkill -f <pattern>` from Claude's shell (it kills its own shell); kill by pid.

## Open problems
- First Pi day (8 Dec): yaencontre only records the current ads (its state lived in the MSI browser); new yaencontre ads from 9 Dec. Idealista and Todopisos were seeded from the repo data.
- Overpass (metrics) fails for one city now and then (Alicante in the test, Málaga on 8 Dec): those new rows miss some distances. Idea: retry the city later in the run.
- Todopisos check reports 16–17 price changes every day: check whether the same ads repeat (price parsing vs stored price).
- The Wi-Fi dashboard only works at home. Outside home: later, Tailscale on the Pi + phone.
- Older: Idealista backlog ~945 in MSI browser storage (lost unless the MSI exports it); Fotocasa 35v5v3 price 0 €.

## Next steps
1. 8 Dec 08:42: check the email log (`~/hf-runner/logs/2026-12-08-mail.log`). Today's email still lists 3 notes about partial checks (fixed from 9 Dec).
2. Watch 2–3 days, then update RUNBOOK.md/MAIL.md to describe the Pi flow as the main one.
