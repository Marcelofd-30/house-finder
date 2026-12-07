# House finder: current state

**Last updated:** 2026-12-07 18:00 (Madrid), by Claude (move from Google Drive to GitHub)

## Status
- Dashboard: 2.132 homes (4 cities), built 2026-12-07. Daily email sent 2026-12-07 (Madrid only since 1 Dec).
- Since 7 Dec 2026 this GitHub repo is the master copy. The Drive folder `03 House finder` is an archive.
- Claude sessions for this project run on the kitchen Raspberry Pi (environment **house-finder**), reachable from the phone and the PC.
- The two scheduled tasks (update 06:12, email from 08:42) were switched to read from and push to this repo.

## Recent decisions
- Keep the `datos/` layout unchanged (scripts depend on its paths).
- Data files are owned by the daily task; Pi sessions change code and docs only, unless Marcelo asks for a data fix.
- Every exchange is logged automatically in `handovers/log/`; this file is rewritten on "handoff" or after meaningful work.
- Email covers Madrid only (`datos/update/mail_config.json`); dashboard keeps all four cities.

## Open problems
- Idealista sometimes asks for the Cloudflare check (Marcelo solves it by hand) and blocked the availability check with 403 on 7 Dec.
- Idealista backlog of ~945 candidates from 28 Nov is still only in the MSI browser storage (`hf_backlog_idealista`), not in the dashboard.
- The update depends on the MSI computer being on and connected (it failed on 29 Nov and 1 Dec).
- Fotocasa ad 35v5v3 keeps returning price 0 € (previous price kept).

## Next steps
1. Check that the first daily run on GitHub (8 Dec, 06:12) and the email worked; look at `datos/state/update_notes.txt` and `handovers/log/2026-12-08.md`.
2. Phase 2: test whether a browser on the Pi can check the portals, so the update no longer needs the MSI.
