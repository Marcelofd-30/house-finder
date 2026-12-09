# House finder: current state

**Last updated:** 2026-12-09 20:00 (Madrid), by Claude on the Pi (dashboard C + D)

## Status
- Everything runs on the kitchen Pi (cron, user `claude`). The MSI, the PC and the phone are not needed.
  - **06:12 update**: cron → `pi/cron.sh update` (updates `~/hf-runner/house-finder` to origin/main, then runs its `pi/run-update.sh`).
    - Phase 1 (~1 h): Fotocasa check, new ads from all portals, quick checks (Madrid first), build, push "(Pi, mañana)". Summary `datos/state/pi_run.json`.
    - Phase 2 (until done or 21:30): checks the rest "like a user": batches of 10, 1.5–3 min pauses; when a portal slows down it waits 15–20 min (max 10 times). Work lists `datos/state/{id,ye,tp}_rest.txt`. Push "(Pi, comprobación completa)". Summary `pi_run2.json`.
    - Problems go to `datos/state/update_notes.txt`; the email shows today's notes under «Avisos de la actualización».
  - **Email** 08:42–22:42 every 2 h: `pi/cron.sh mail` (clone `~/hf-runner/mail/house-finder`, own lock) → `pi/run-task.sh mail` → `claude -p` + Gmail. One email a day. **Madrid only** (`mail_config` cities).
  - **Wi-Fi dashboard**: http://kitchen.local:8090 (`pi/server.js`, votes in `~/hf-runner/votes.json`).
- Criteria change (9 Dec): price limit **600.000 €** (searches up to 600k, tolerance 620k). Above 500k the score drops up to 15 points (full penalty at 600k).
- 9 Dec 11:45: Todopisos is checked from node with curl, one ad at a time (no browser; node fetch is blocked by Cloudflare). 410 = withdrawn. Its price changes now reach older rows (`merge_metrics.js`). The email starts with one sentence: which sites went well, which had problems.
- Dashboard v3 (9 Dec 14:30): photo on every card (gallery with arrows/swipe), one score «encaje» (= d.ps; tap for why), compact card (details folded), market signals (€/m² vs area median, days on the market, price sparkline, «Margen para negociar»), «Hoy» strip (new / price drops / withdrawn + site status) replacing the long intro. Email: «encaje» name + photo on the main cards.
  - Photos: `update/photos.js` (curl, Fotocasa + Todopisos) → `m/photos.json`: 12 min after phase 1 (new homes, then Madrid) and all day in parallel with phase 2 (~16 homes/min, ~2 h for all). Idealista/yaencontre photos come from the checks/new-ad import → `m/photos_iy.json`. Site status shared in `update/site_status.js`.
- Dashboard C + D (9 Dec 20:00): «Vuestra lista» bar (👍, Visitar, Visitada, Oferta, Descartada tras visita) with steps and notes on each card, shared by Marcelo and Bruna via the Pi server (`/api/plan` → `~/hf-runner/plan.json`, backup `datos/state/plan.json` by votes-export.js); compare 2–4 homes (tray + table, best value in green; selection per device). D: compact sticky bar (Vista, Tipo, Orden, «Filtros» panel with everything else), map pins coloured by encaje + list of homes beside the map. Map tiles now from OpenStreetMap (CARTO asks for an API key).
- Check lists put Madrid first (`build_uni.js`, `state/check_madrid.json`).
- Cloud tasks and the claude.ai publish task are disabled.

## Recent history
- 9 Dec 06:12: the run mixed new and old code (cron ran the interactive folder's script) and ran twice; data OK: 2.225 homes, 106 new. Email sent 08:44 (11 new). Fixed with `pi/cron.sh`; new crontab installed 9 Dec 09:30.
- First run with phases 1+2: 10 Dec 06:12. Phase 2 tested on a copy (Idealista, yaencontre OK; Todopisos waits and retries).

## Lessons
- Idealista: visible Chromium on Xvfb + timer-throttling flags; ~60 quick requests, then slows. yaencontre ~30.
- Start Xvfb with `9>&-` (lock fd). Kill by pid, never `pkill -f`.
- `claude -p` has Gmail but not the claude.ai artifacts tools.

## Open problems
- Fixed 9 Dec: old `m/dups.txt` Fotocasa–Todopisos matches were wrong (2 of 122 right); merge disabled in `merge_metrics.js`. 22 homes kept alive only by a wrong link leave the dashboard (no votes).
- Overpass metrics fail for one city now and then.
- No alert if the email job itself fails. Email still depends on Claude (option: Gmail app password, created by Marcelo).
- Dashboard only at home (option: Tailscale).

## Next steps
1. 10 Dec: check both phases, the photo step (how many homes got photos) and the new dashboard on the Wi-Fi; in `~/hf-runner/logs/2026-12-10-update.log` and how far phase 2 got.
2. Then: alert on email failure, update RUNBOOK.md/MAIL.md for the Pi flow.
