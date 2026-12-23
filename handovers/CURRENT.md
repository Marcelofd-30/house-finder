# House finder: current state

**Last updated:** 2026-12-23 05:55 (Madrid), by Claude on the Pi (reboot cause found)

## Status
- Everything runs on the kitchen Pi (cron, user `claude`; `pi/crontab.txt`). Clones in `~/hf-runner/`, lock `~/hf-runner/.lock-update`.
  - **06:12 daily update** `pi/cron.sh update` → `pi/run-update.sh`: phase 1 (~1 h, push "(Pi, mañana)"), phase 2 slow checks until done or 21:30 ("(Pi, comprobación completa)"). Photos with `update/photos.js`.
  - **Email** 08:42–22:42 every 2 h (`pi/cron.sh mail`, one a day, Madrid only). Starts with which sites went well.
  - **Full sweep**: cron 22:07 nightly (see below), `pi/cron.sh sweep` → `pi/run-sweep.sh` → `pi/sweep.js`. Every results page of all 4 sites, opens every ad not in the dashboard, then imports (metrics, taste, rows), photos, build, push "Barrido completo …".
  - **Wi-Fi dashboard** http://kitchen.local:8090 (`pi/server.js`: votes + shared «Vuestra lista» plan via `/api/plan`).
- Dashboard: 3.416 homes (12 Dec 09:20; Madrid 1.666 after the sweep added 1.081). Design v3 + C + D (photos, «encaje», market signals, «Hoy», steps/notes, compare, map by encaje).
- Price score (11 Dec): target **425.000 € = 50 (neutral)**; cheaper adds up to 100 at 250k; dearer drops fast (475k = 17, 500k+ = 0). Above 500k up to −15 on the final score (limit 600k).
- Encaje v2 (12 Dec, `pref.js`): prior = 50 % criteria + 50 % taste; 👍 moves the score 60 % of the way to 100, 👎 keeps 35 % (no more fixed 100/0); cap above 425k: 450k → 85, 475k → 70, 500k → 55, ≥540k → 30. Reason shown in «Ver detalles».

## Full sweep (v3 from 12 Dec 08:45)
- The Pi rebooted 3 times (11 Dec 23:22, 12 Dec 03:34, ~08:20). Likely cause: the **hardware watchdog (14 s)** reboots it when the system freezes under memory pressure (kitchen app ~1,5 GB + 3 sweep Chromium tabs). No undervoltage alarm, 57 °C.
- v3 precautions: one site at a time, one tab; no images/fonts/video; `--renderer-process-limit=2`, JS heap caps; memory guard (below 800 MB available → close browser, wait, resume); `oom_score_adj 700` (the kernel stops the sweep first); nice/ionice idle.
- Cycle over several nights: progress in `~/hf-runner/sweep_keep/` ({site}.json found/opened/done, done.json, rows.txt). Each run: import pending → sweep next unfinished site → import. Cron every night 22:07 (new cycle only on Saturday), stops by 05:40. Keep folder cleared only when everything is imported and pushed.
- Import in small areas (≤60 homes, ≤0.3°) with 3 small photos per home; ~80 s per area.
- 12 Dec: 7.392 found → 4.895 to add (1.559 same home on two sites, 938 already in the dashboard), 91 areas. Mostly Fotocasa homes 500–600k (limit raised on 9 Dec; older ads never imported). 
- **Madrid only (Marcelo, 12 Dec 09:00)**: `HF_SWEEP_CITIES` (default madrid) limits sites, import and applied rows. 3.486 homes of other cities (328 already processed, rows in keep/rows.txt) wait in the keep folder for later; while not all 4 cities are on, the cycle never ends (keep folder kept, no new Saturday cycle). To add the others later: set HF_SWEEP_CITIES=madrid,valencia,malaga,alicante in `pi/run-sweep.sh` (or change the default).
- 12 Dec 09:20 pushed "Barrido completo" (1.081 Madrid homes; dashboard 3.416). Madrid status: Todopisos done, yaencontre done (15:13), Fotocasa re-pass without old reviews done (22:20, 139 candidates), Idealista still running (832 found, 2.097 opened; 113092705 found, not yet imported).
- **Not published yet**: night 2 imported 332 more Madrid rows into keep/rows.txt and Idealista found ~250 more, but the Pi rebooted before the final apply/push. A publish-only run is scheduled after the daily update (send_later 08:20: `run-sweep.sh 10:30 --import-only`).
- **Reboots continue with v3**: 12 Dec ~16:19 and 13 Dec 03:25, both while the Idealista tab was idle-waiting with 1,1–1,5 GB free → probably NOT memory. Common factor: Idealista tab open (headed Chromium). Unknown: power supply, kitchen app, kernel. Need a persistent journal to see the cause (Marcelo: `sudo mkdir -p /var/log/journal && sudo systemctl restart systemd-journald`).

## 22 Dec: build failure fixed
- From 18 to 22 Dec every dashboard build failed (`merge_metrics.js`: fixed check `air override n<500`; withdrawn ads took n to 496). New homes were found and saved daily (k_live) but never reached the dashboard or the email (stuck at 4.042). Fixed (now only n<50 stops it); dashboard 4.318 homes, 107 new Madrid homes since 17 Dec.
- `build()` in run-update.sh / run-sweep.sh: a failed build now writes a line to state/update_notes.txt (email «Avisos»).
- Sync problem on the interactive clone (8 local log commits vs 35 remote) fixed by merging handovers/log/2026-12-13.md (union).

## 23 Dec: reboot cause found, Madrid review
- Night restarts (12 Dec 03:34, 13 Dec 03:25, 23 Dec 03:24) = the **kitchen screen's nightly updater** (`kitchen-update.timer` 03:10 + ≤20 min → `/usr/local/sbin/kitchen-autoupdate` → `systemctl reboot` when it installs). Not memory. The night sweep now stops by **02:40** (cron.sh, run-sweep.sh, crontab) so it publishes before that. The daytime restarts (11 Dec 23:22, 12 Dec ~16:19, ~08:20) may be `kitchen-release.timer` (installs new versions); not confirmed.
- 22 Dec one-off yaencontre Madrid review (377 checked, 9 withdrawn, 9 price changes, pushed 00:32). `update.js` phase 2 accepts `HF_DEADLINE` (default 21:30).

## Lessons
- Idealista: visible Chromium on Xvfb + `--disable-blink-features=AutomationControlled` + `ignoreDefaultArgs:['--enable-automation']` + throttling flags, or it stays on «Un momento…». Slows after ~60 requests.
- Todopisos: node fetch blocked by Cloudflare, curl works; 410 = withdrawn.
- Start Xvfb with `9>&-`. Kill by pid, never `pkill -f`. `claude -p` has Gmail but no artifacts tools.
- Long jobs: make them resumable; the Pi can reboot.
- Never hide a build's exit code behind `| tail -1`; never use absolute-count sanity checks on data that shrinks.

## Open problems
- Pi restarts: nightly ones explained (kitchen updater, see above). Daytime ones unconfirmed (maybe kitchen-release).
- Overpass metrics fail for one city now and then. No alert if the email job fails. Dashboard only at home (Tailscale optional).

## Next steps
1. 13 Dec 08:20: publish night 2 (import-only run), check 113092705 in L.json.
2. Find the reboot cause (journal); consider pausing the Idealista sweep if reboots keep matching it.
3. Then: update RUNBOOK.md/MAIL.md for the Pi flow; email-failure alert.
