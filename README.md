# House finder

Marcelo and Bruna's home search: listings from Fotocasa, Idealista, yaencontre and Todopisos (Madrid, Valencia, Málaga, Alicante), scored against their criteria and taste, shown in a dashboard and sent as a daily email.

- **Dashboard:** https://claude.ai/artifact/JoQgsaErXQQriPsdZm8k5G
- **Daily update:** `datos/update/RUNBOOK.md` (scheduled task, 06:12 Madrid)
- **Daily email:** `datos/update/MAIL.md` (scheduled task, from 08:42 Madrid)
- **Where things stand:** `handovers/CURRENT.md`
- **Everything that was asked and done:** `handovers/log/`

This repo is the master copy since 7 Dec 2026 (before that: Google Drive, `03 House finder`).

## Working on it from the phone or the PC
Claude runs on the kitchen Raspberry Pi in `/home/claude/claude-work/house-finder` (Remote Control server `claude-rc@house-finder`). Open the Claude app → Code, or claude.ai/code, and pick the **house-finder** environment. Work keeps running on the Pi when the phone and PC are off. See `pi/setup-pi.sh`.

## Moving to another machine
Say **"handoff"** in the session: Claude rewrites `handovers/CURRENT.md` and pushes. On the other machine: `git pull`, then ask Claude to read `CLAUDE.md` and `handovers/CURRENT.md`.
