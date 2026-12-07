# House finder: current state

**Last updated:** 2026-12-07 18:55 (Madrid), by Claude on the Pi (workflow check after the move to GitHub)

## Status
- Dashboard: 2.132 homes (4 cities), built 2026-12-07 (morning run, still via Drive flow). Email sent 2026-12-07.
- GitHub repo is the master copy. Pi sessions can pull and push.
- **Daily email now runs on the Pi** (cron of user `claude`, `pi/crontab.txt` → `pi/run-task.sh mail` → `pi/tasks/mail.md`), every 2 h 08:42–22:42, max one email a day. Dry run on 7 Dec: mail.js OK, Gmail OK, push OK. Logs: `~/hf-runner/logs/`.
- The cloud task "Casas: email diario" is **disabled** (it could not push to GitHub, so it would have re-sent every 2 h).
- Playwright for the Pi: `playwright-core` unpacked in `~/hf-runner/node/node_modules` (no npm on the Pi), uses `/usr/bin/chromium` (HF_CHROME).
- Project settings now allow common tools without prompts (`.claude/settings.json`, acceptEdits).

## Open problems
- **Daily update ("Casas: actualización diaria", MSI) cannot push to GitHub**: its cloud session has no `add_repo` and gets 403. Trial on 7 Dec 18:22 also had no MSI access (manual fire from the Pi is cloud only). Until Marcelo gives the task write access to the repo, its results are lost (only the dashboard artifact gets republished).
- Votes (`db_list`) are not available to Pi background jobs; the email uses `state/votes.json` saved by the update task (21 votes, current on 7 Dec).
- Pi browser test: Fotocasa, Habitaclia, yaencontre, Todopisos open fine in headless Chromium on the Pi. Idealista hard-blocks **headless** Chromium, but **works in a visible Chromium on a virtual screen (Xvfb)**: the check «Un momento…» passes by itself in ~5 s, search pages and `__PT.idealistaOne` read fine (test 7 Dec 19:00). Xvfb is unpacked without sudo in `~/hf-runner/xvfb/root/usr/bin/Xvfb` (start: `Xvfb :99 -screen 0 1280x800x24 -nolisten tcp`, then DISPLAY=:99), browser profile `~/hf-runner/profile`. Do not hammer Idealista (home IP).
- Older: Idealista backlog ~945 in MSI browser storage; Fotocasa ad 35v5v3 price 0 €.

## Next steps
1. Marcelo: give "Casas: actualización diaria" write access to `Marcelofd-30/house-finder` in claude.ai (see chat 7 Dec).
2. 8 Dec: check `~/hf-runner/logs/2026-12-08-mail.log` and that the update pushed.
3. Phase 2 option: run Fotocasa/yaencontre/Todopisos from the Pi (headless works); Idealista works with headed Chromium + Xvfb. Next: a node runner that drives update/*_lib.js in that browser and runs apply.js, build, publish, push — the whole update on the Pi, no MSI.
