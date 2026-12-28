# House finder: current state

**Last updated:** 2026-12-28 08:40 (Madrid), by Claude on the Pi (Idealista back-off)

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
