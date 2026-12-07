# House finder: current state

**Last updated:** 2026-12-07 22:25 (Madrid), by Claude on the Pi (everything moved to the Pi)

## Status
- Since the night of 7 Dec the whole system runs on the kitchen Pi. The MSI is no longer needed.
  - **06:12 update**: cron → `pi/run-update.sh` → `pi/update.js` (plain node, no Claude). A visible Chromium on a virtual screen (Xvfb, installed) drives the same libraries as RUNBOOK.md (browser_lib, portals_lib, tp_lib), then apply.js, build_uni.js, commit and push. Log: `~/hf-runner/logs/<date>-update.log`, summary `datos/state/pi_run.json`.
  - **07:40 publish**: scheduled task "Casas: publicar dashboard (Pi)" (trig_01XBCRMdiNqMZMpVQsZVPJBZ) fires into the Pi Claude session `session_01Jq3UAFohmgyeqiRuZ5aF7e`; follows `pi/tasks/publish.md` (republish artifact, back up votes, push-notify on problems).
  - **Email 08:42–22:42 every 2 h**: cron → `pi/run-task.sh mail` → `pi/tasks/mail.md` (claude -p, Gmail). Uses `state/votes.json`.
- Cloud tasks "Casas: actualización diaria" and "Casas: email diario" are **disabled** (they could not push to GitHub). Do not re-enable both systems at once (double hits on Idealista from the same home IP).
- Full test on a copy (7 Dec evening): Fotocasa check OK (1 min), new ads OK (Idealista 7 + Fotocasa 18), Todopisos OK, Idealista check 220/318 and yaencontre 30/91 before the portal slows down. Build OK (2.139 rows).

## Lessons (Pi browser)
- Idealista blocks headless Chromium; a visible Chromium on Xvfb passes its automatic check.
- Chrome treats the Xvfb window as hidden and runs page timers once a minute: the throttling flags in `pi/update.js` are required.
- Idealista allows ~60 quick requests, then ~200 more in batches (20 + 60 s pause), then slows down. Checks stop gracefully and start at a rotating offset each day.
- Never `pkill -f <pattern>` from Claude's shell (it kills its own shell); kill by pid.

## Open problems
- First Pi day (8 Dec): yaencontre only records the current ads (its state lived in the MSI browser); new yaencontre ads from 9 Dec. Idealista and Todopisos were seeded from the repo data.
- Alicante: Overpass (metrics) failed once in the test; rows still saved without some distances.
- The 07:40 publish depends on this Pi session staying alive. If it is gone, start a new Pi session and recreate the task with the same prompt.
- Older: Idealista backlog ~945 in MSI browser storage (lost unless the MSI exports it); Fotocasa 35v5v3 price 0 €.

## Next steps
1. 8 Dec ~07:30: read `~/hf-runner/logs/2026-12-08-update.log` and `datos/state/pi_run.json`; 07:40 publish; 08:42 email log.
2. Watch 2–3 days, then update RUNBOOK.md/MAIL.md to describe the Pi flow as the main one.
