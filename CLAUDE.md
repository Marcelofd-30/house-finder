# House finder: Marcelo and Bruna's home search

Read this first in every session. Then read `handovers/CURRENT.md` (the session-start hook prints it for you).

## Who and what
- Marcelo (owner of this repo), his wife Bruna and their 2-year-old son. They live in Madrid (Usera) and both offices are in Méndez Álvaro. Marcelo flies often for work.
- Goal: find and buy a family home. Areas: Madrid region (main), Valencia, Málaga, Alicante.
- Marcelo writes in English, Spanish or Portuguese. Answer in the language he writes in, in plain and short sentences. The dashboard and the email are in Spanish.

## Criteria (what Marcelo has said)
- Hard requirements: 100 m² or more, 3+ bedrooms, 2+ bathrooms, garage, private outdoor space (terraza, jardín, patio or solárium), no "bajo" unless it is a house. Price up to about 430.000–500.000 € (prefers closer to 400.000 €). Airport about 45 min by car on average with traffic (up to 70 min accepted for the favourite chalets).
- Exclude: occupied homes, nuda propiedad, auctions, rented with tenants, cooperatives, VPO.
- Preferred type: detached or semi-detached chalet (casa) > ático with a big terrace > piso. Urbanización with pool and green areas, light and views.
- Important nearby: parks and nature, schools and escuela infantil, public hospital and centro de salud, supermarket, public transport. Low importance: distance to the city centre.
- Full brief: `docs/PROMPT_house_finder.md`. Taste model: `datos/GUSTOS.md`.

## How the system works
- `datos/` is the app: scripts, templates and data. Keep its layout; the scripts use paths relative to `datos/`.
- **Daily update** (scheduled task "Casas: actualización diaria", 06:12 Madrid): follows `datos/update/RUNBOOK.md`. It checks the portals (Fotocasa/Habitaclia, Idealista, yaencontre, Todopisos) in the built-in browser of Marcelo's MSI computer, rebuilds `datos/casas-unificado.html`, republishes the dashboard artifact and pushes everything to this repo.
- **Daily email** (scheduled task "Casas: email diario", every 2 h from 08:42 Madrid, max one email a day): follows `datos/update/MAIL.md`. It reads this repo, runs `datos/update/mail.js` and sends from Gmail to Marcelo and Bruna only.
- **Dashboard**: artifact `90262b25-f551-40f5-801e-b4193a9979db` (https://claude.ai/artifact/JoQgsaErXQQriPsdZm8k5G). Marcelo's 👍/👎 votes live in its database (collection `votes`); `datos/state/votes.json` is only a backup. Never write or delete votes.
- **This GitHub repo is the master copy.** The old Google Drive folder (`G:\My Drive\18- Projects\03 House finder`) is an archive from 7 Dec 2026; do not use it.

## Data files belong to the daily task
These are written by the daily update and email. Do not edit them, and do not run `build_uni.js`, `update/apply.js` or `update/mail.js` inside the repo:
`datos/m/`, `datos/state/`, `datos/L.json`, `datos/seen_ids.json`, `datos/nuevas_log.csv`, `datos/vis_src.txt`, `datos/casas-unificado.html`.
- To test a change, copy the app first and run it there: `rm -rf /tmp/hf && cp -r datos /tmp/hf && cd /tmp/hf && HF_TODAY=$(TZ=Europe/Madrid date +%F) node build_uni.js`.
- The Stop hook discards uncommitted changes to these paths. If Marcelo explicitly asks to fix data, make the change and commit it yourself with a clear message (an explicit commit is kept).
- Code changes (scripts, templates, scoring, `uni_body.html`, `mail.js`, docs) are fine. They take effect at the next daily run, because the tasks always use the latest commit.

## Where you may be running
- Usually on Marcelo's kitchen Raspberry Pi 5 (4 GB, shared with the kitchen touchscreen app). Claude is limited to ~1.6 GB of memory there: avoid heavy jobs. Playwright/Chromium is heavy; only use it if needed, one at a time.
- The Pi cannot reach the MSI's built-in browser, so the portal checks cannot run here (phase 2 will test a browser on the Pi).
- Rules from the original project: do not use pisos.com; never type passwords; do not solve captchas; download nothing to Marcelo's computer; never email anyone except marcelo_fd@hotmail.com and brunaadekassia@gmail.com.

## Recording and handovers (everything goes to GitHub)
- `handovers/log/YYYY-MM-DD.md`: written automatically by the Stop hook after every reply (Marcelo's message + your answer, with the time). Do not edit old entries.
- `handovers/CURRENT.md`: the current state of the project. Rewrite it (do not append) when Marcelo says "handoff", or when you finish a meaningful piece of work. Keep it under ~50 lines: Status, Recent decisions, Open problems, Next steps, Last updated (date, time, by whom).
- The hooks pull at session start and commit + push after every reply. You do not need to run git yourself, except to commit data fixes on purpose or to use a clear commit message for a big change.
- If the session start says SYNC PROBLEM, fix it first (usually `git status`, then a rebase or merge), and tell Marcelo.

## Repo map
- `CLAUDE.md` this file · `README.md` overview
- `datos/` app and data · `datos/update/RUNBOOK.md` daily update · `datos/update/MAIL.md` daily email
- `docs/` original brief
- `handovers/` CURRENT.md and log/
- `.claude/` hooks (session start pull, Stop record + push)
- `pi/setup-pi.sh` Raspberry Pi server setup for this project
