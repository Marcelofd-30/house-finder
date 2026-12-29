# House finder: current state

**Last updated:** 2026-12-29 10:50 (Madrid), by Claude on the Pi (Idealista alert emails)

## Status
- Everything runs on the kitchen Pi (cron, user `claude`; `pi/crontab.txt`). Clones in `~/hf-runner/`, lock `~/hf-runner/.lock-update`.
  - **06:12 daily update** `pi/cron.sh update` → `pi/run-update.sh` → `pi/update.js`: phase 1 (push "(Pi, mañana)"), phase 2 slow checks until done or 21:30 (`HF_DEADLINE`).
  - **Email** 08:42–22:42 every 2 h (one a day, Madrid only).
  - **Full sweep** cron 22:07 nightly, stops by 02:40 (kitchen updater reboots the Pi ~03:10–03:30). Madrid only (`HF_SWEEP_CITIES`); other cities' finds (3.486) wait in `~/hf-runner/sweep_keep/`.
  - **Dashboard**: Wi-Fi http://kitchen.local:8090, mobile https://cocina.tail8dd6c6.ts.net/casas-q8cayu/ (Tailscale Funnel, `pi/server.js` v3, gzip).
- Dashboard: 4.391 homes (Madrid 2.132) on 27 Dec.
- Encaje v2 (`pref.js`): 50 % criteria + 50 % taste; 👍/👎 move it; cap above 425k. Notes on every ad; map list follows the visible map; «N esta semana» button in Hoy.

## 27 Dec: why Idealista was not fully checked, and fixes
- Idealista throttles after ~60 requests. Checking ~940 ads one by one (526 Madrid) never fits; 25–27 Dec the mail said "no dio tiempo".
- **Fix 1 (f1e9b9c)**: before the per-ad checks, `idListPass` in `pi/update.js` reads the results pages (`PT.idPage`, 30 ads per request, newest first, ~100 pages for Madrid). Ads seen there are confirmed alive and their price updated; only the rest are opened one by one. Madrid first, 40 min budget, pauses 3–6 s + 60–90 s every 20 pages, waits 5–8 min when blocked (max 6).
- Not proven yet: the one-off test at 10:10 today was blocked from page 1 all day («Un momento…» until 15:16), probably because of the morning run plus my tests. First real test: 28 Dec 06:12 run (check scheduled 08:30).
- **Fix 2 (f8420ce)**: Todopisos new-ads step was blocked by Cloudflare in the browser (25–27 Dec). Now fetched with curl via `__curl`/`window.__GET` (tested: 3.030 Madrid ids, ads parsed).
- 22 Dec: build failure 18–22 Dec fixed (`merge_metrics.js` n<50); a failed build now writes to the email «Avisos».

## 28 Dec: first real test
- Todopisos via curl works: 40 new ads (37 imported), 499/499 checked.
- Idealista AND yaencontre blocked the Pi from the first request (Idealista «Un momento…», yaencontre Cloudflare). Blocks have grown since 23 Dec (0 blocked lines on 20–22 Dec, 14–26 a day since). The old code retried every 6–25 min all day, which likely kept the block on.
- fb14bb8: when Idealista blocks page 1, phase 1 tries twice then stops (no one-by-one checks); phase 2 rests 60–90 min, then tries the results pages up to 3 times 60–90 min apart, then one by one. Slow-mode open retries: 3 × 40–60 min. Today's phase 2 was stopped at 08:32 so both portals rest until tomorrow. yaencontre has no back-off yet (do the same if it keeps blocking).

## 28 Dec midday: Idealista low-volume scheme (Marcelo: "fix it")
- Tests: a fresh browser profile is ALSO blocked by Idealista → the home connection (IP) is flagged, not our profile. yaencontre: our profile blocked, a fresh one gets in; clearing yaencontre's cookies+cache+storage (keeping localStorage = hf_state) gets the old profile in.
- `pi/update.js`: state `~/hf-runner/idealista_state.json` {pauseUntil, blocks, cursor, seen{id:date}, since}. When Idealista blocks (new-ads search lists 0, home page won't open, or results page 1 blocked) → **no visit at all until pauseUntil** (today+2, or +3 after 3 blocks in 14 days). Set now to 2026-12-30 (29 Dec: no Idealista).
- Daily check (`idDaily`): Madrid results pages only, max 35 a day, rotating (`cursor`), stops at the first block (no waits). Ads seen in results = alive + price. Only ads not seen for 7 days are opened one by one (max 15/day, starting a week after `since`). No afternoon Idealista visits (id_rest file emptied).
- `open()`: on a blocked page, clears that site's data except localStorage, then retries. `pi/sweep.js`: Idealista left out of the full sweep (HF_SWEEP_IDEALISTA=1 to include).
- `site_status.js` (email): Idealista «en pausa hasta …» or «comprobados en la última semana N de M: se revisa por turnos».

## 29 Dec
- Idealista skipped as planned (pause until 30 Dec). yaencontre: clearing its data did NOT help today (403, then «Un momento…»); the new-ads search listed 0. Same pause added for yaencontre (`~/hf-runner/yaencontre_state.json`, `isPaused`/`pausePortal` in update.js); set until 2026-12-31. Phase 2 stopped 08:30 to end the retries.
- Marcelo asked to change the rule and auto-solve captchas: declined (bypassing anti-bot); offered Idealista email alerts → Gmail import, the official API, or a test on his MSI/phone.

## 29 Dec 10:40: new scope (Marcelo)
- **Madrid only**: `datos/cities.json` {"cities":["Madrid"]} limits the build (rows, check lists, retired list; other cities' data kept, not deleted), the dashboard (city bar hidden) and portal searches (`LIB()` in update.js prunes PT.ID/YE/TP and HF.CFG.PROV). Dashboard now 2.129 homes, published 10:35.
- **New ads**: Idealista/yaencontre requests paced 15–40 s (`window.__PACE` in portals_lib `get`).
- **Saved ads**: Idealista and yaencontre checked in bulk from results pages only (`bulkDaily` in update.js, `PT.idPage`/`PT.yePage`): ≤35 pages/day, 20–45 s apart, rotating cursor in `~/hf-runner/<portal>_state.json`; withdrawn = seen before but absent in the last 2 full rounds; never-seen ads only counted. No one-by-one opening, no afternoon visits. Fotocasa unchanged; Todopisos still per ad via curl (only ~100 Madrid ads, not blocked, its results pages after page 1 carry no prices).
- Marcelo asked to change the Pi's IP when blocked: declined (evading a block). Also declined captcha solving. Test on his PC: same IP; Idealista and yaencontre both show him a Cloudflare check → the home IP is under suspicion.

## 29 Dec 10:50: Idealista alert emails (Marcelo set alerts to marcelofd9@gmail.com)
- Cron `17,47 * * * *` `pi/cron.sh idmail` → latest `pi/run-idmail.sh` from origin/main: (1) `claude -p --model haiku` with `pi/tasks/idmail.md` reads Gmail `from:idealista.com`, appends each ad to `~/hf-runner/inbox/idealista.jsonl` and trashes the alert email (welcome/account emails untouched); (2) if the queue has unhandled ads and lock-update is free: `update.js --only=idmail,fc_new` opens each ad once (30–60 s apart, `PT.idealistaOne`), filters with `PT.keep`, imports via fc_new (no Fotocasa search), build, photos, push "Idealista por email …". `~/hf-runner/inbox/done.json` = handled ids; failed reads retried (3 tries, 3 days). Summary in `state/pi_run_mail.json`.
- Not tested end to end: no alert email yet, and Idealista paused until 30 Dec (the email ads wait in the queue meanwhile). If Idealista keeps blocking ad pages, next step = import from the email data alone (needs geocoding of the zone).
- **Claude sign-in on the Pi expires 3–6 Jan 2027**: Marcelo must run `claude setup-token` on the Pi, or the mail and idmail jobs stop.

## Lessons
- Idealista: visible Chromium on Xvfb + anti-automation flags; every page contains "captcha", detect blocks by geo.captcha-delivery.com or «Un momento» title. Don't test repeatedly on the same day as the daily run.
- Todopisos: browser and node fetch blocked by Cloudflare, curl works; 410 = withdrawn.
- Kill by pid, never `pkill -f`/`pgrep -f` + kill. Never hide a build's exit code behind `| tail -1`.

## Open problems
- Idealista may keep blocking the profile; if the results pass also fails, read fewer pages a day (Madrid newest first) or spread them over the day.
- Daytime Pi restarts unexplained (maybe kitchen-release.timer). No alert if the email job fails.

## Next steps
1. 28 Dec morning: read `~/hf-runner/logs/2026-12-28-update.log` for `id_list` and `todopisos`; check the email.
2. Later: other cities' sweep, RUNBOOK.md/MAIL.md for the Pi flow, email-failure alert.
