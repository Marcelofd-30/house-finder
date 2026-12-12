# House finder: current state

**Last updated:** 2026-12-12 05:55 (Madrid), by Claude on the Pi (full sweep, night 1)

## Status
- Everything runs on the kitchen Pi (cron, user `claude`; `pi/crontab.txt`). Clones in `~/hf-runner/`, lock `~/hf-runner/.lock-update`.
  - **06:12 daily update** `pi/cron.sh update` → `pi/run-update.sh`: phase 1 (~1 h, push "(Pi, mañana)"), phase 2 slow checks until done or 21:30 ("(Pi, comprobación completa)"). Photos with `update/photos.js`.
  - **Email** 08:42–22:42 every 2 h (`pi/cron.sh mail`, one a day, Madrid only). Starts with which sites went well.
  - **Weekly full sweep** (new): Saturday 22:07 → Sunday 05:00, `pi/cron.sh sweep` → `pi/run-sweep.sh` → `pi/sweep.js`. Every results page of all 4 sites, opens every ad not in the dashboard, then imports (metrics, taste, rows), photos, build, push "Barrido completo …".
  - **Wi-Fi dashboard** http://kitchen.local:8090 (`pi/server.js`: votes + shared «Vuestra lista» plan via `/api/plan`).
- Dashboard: 2.298 homes (12 Dec 05:50). Design v3 + C + D (photos, «encaje», market signals, «Hoy», steps/notes, compare, map by encaje).
- Price score (11 Dec): target **425.000 € = 50 (neutral)**; cheaper adds up to 100 at 250k; dearer drops fast (475k = 17, 500k+ = 0). Above 500k up to −15 on the final score (limit 600k).

## Full sweep (11–12 Dec): NOT imported yet
- Why: the dashboard missed many ads (Idealista only looked at new ids after the MSI→Pi move; daily Fotocasa looks 3 days back).
- Night 1: the Pi **rebooted twice during the sweep** (≈23:22 and 03:34; cause unknown, no persistent journal). sweep.js v2 resumes: progress in `~/hf-runner/sweep_keep/*.json` (outside the repo; reused for 48 h; deleted after a good import).
- Saved so far (not in the dashboard yet): Fotocasa 5.346 (pass finished), Todopisos 1.525 (7.604 opened, ~400 left), Idealista 321 (1.326 opened), yaencontre 200 (2.439 opened). Idealista 113092705 not reached yet.
- Plan: tonight's weekly sweep (Sat 22:07) resumes, finishes and imports at 05:00 Sun. ~7.400 homes ⇒ the dashboard would roughly quadruple; the import (Overpass metrics for many homes) is untested at this size.

## Lessons
- Idealista: visible Chromium on Xvfb + `--disable-blink-features=AutomationControlled` + `ignoreDefaultArgs:['--enable-automation']` + throttling flags, or it stays on «Un momento…». Slows after ~60 requests.
- Todopisos: node fetch blocked by Cloudflare, curl works; 410 = withdrawn.
- Start Xvfb with `9>&-`. Kill by pid, never `pkill -f`. `claude -p` has Gmail but no artifacts tools.
- Long jobs: make them resumable; the Pi can reboot.

## Open problems
- **Pi reboots under the sweep load** (3 Chromium tabs + kitchen app). Check power supply / undervoltage, memory; consider running sites one at a time.
- Import size: check that `__HF.importNew`/`metrics()` cope with ~7.400 homes before Sunday (maybe import per city or in chunks).
- Overpass metrics fail for one city now and then. No alert if the email job fails. Dashboard only at home (Tailscale optional).

## Next steps
1. Today: find the reboot cause; dry-run the import of `sweep_keep` in a copy (`/tmp/hf`, HF_DRY=1, `HF_SWEEP_KEEP` → a copy) to time it.
2. Sunday 05:50: check the "Barrido completo" commit, `state/sweep_run.json`, dashboard count, Idealista 113092705.
3. Then: update RUNBOOK.md/MAIL.md for the Pi flow; email-failure alert.
