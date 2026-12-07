# House finder · actualización diaria (RUNBOOK v4.0, 7 dic 2026: GitHub)

This is the one procedure for updating every listing, rebuilding the dashboard, republishing it and sending the daily email.
The scheduled task "Casas: actualización diaria" follows it every morning, and any other conversation can follow it too.
**Since 7 Dec 2026 the GitHub repo `Marcelofd-30/house-finder` (private) is the master copy** of the app and its data. Always use its latest commit. The old Drive folder (`G:\My Drive\18- Projects\03 House finder`) is an archive: never read from it or write to it.

- **Repo:** https://github.com/Marcelofd-30/house-finder. Its `datos/` folder is called DATOS below; every command runs inside it.
- **MSI computer:** still needed for the built-in browser (steps 2–4), not for files.
- **Dashboard artifact:** slug `90262b25-f551-40f5-801e-b4193a9979db`, https://claude.ai/artifact/JoQgsaErXQQriPsdZm8k5G
- **Email:** a separate task (`update/MAIL.md`) sends it from Gmail marcelofd9@gmail.com to marcelo_fd@hotmail.com and brunaadekassia@gmail.com only.

## 0. Rules

- Homes already in the database are never read again: they are only checked for availability (still listed or withdrawn/sold) and price. Only new ads are read in full (text, photos, distances).

- **Do not** use pisos.com.
- **Never** type passwords.
- Download nothing to the computer.
- The cloud workspace cannot reach fotocasa.es or todopisos.es. All website work runs in the built-in browser (Claude_Browser tools) on the MSI: paste a library with `javascript_tool`, run it, and copy the short result back.
- Every result carries a hash `h`, and `update/apply.js` checks it. If it reports HASH MISMATCH, copy the result again.
- If a step fails after 3 attempts, skip it, carry on with the rest, and say so in the email (one line at the end) and in the summary.

## 1. Get the latest app from GitHub

1. Attach the repo with push access: `add_repo` owner `Marcelofd-30`, repo `house-finder`, access `push`. Follow the clone instructions it returns (one clone, generous timeout):
   `git clone --depth 1 https://github.com/Marcelofd-30/house-finder ~/repo && cd ~/repo/datos`
2. Set the commit identity: `git config user.name "House finder daily update" && git config user.email "Marcelofd-30@users.noreply.github.com"`.
3. Do not stage anything from Drive. Everything the run needs is in DATOS (`~/repo/datos`).
4. Install the tools if they are missing: `npm i --no-save playwright && npx playwright install chromium` (run it in `~/repo`, outside DATOS is fine; `node_modules` is ignored by git).
5. Run `node build_uni.js` once in DATOS. It must print `rows …` and write `state/fc_check.txt` and `state/tp_check.txt`.
6. Note `HF_TODAY` (Europe/Madrid date, YYYY-MM-DD) and export it for every node command.

## 2. Fotocasa: availability and prices of every listing

1. Open https://www.fotocasa.es/es/ in the built-in browser and wait until it loads. Accept only necessary cookies if a banner blocks the page.
2. Paste the whole of `update/browser_lib.js` with javascript_tool. It must return `HF v3 ready`.
3. The input list `state/fc_check.txt` is about 8 KB. Pass it in 2–3 pieces into `window.__in`:
   - first piece: `window.__in=''`
   - then: `window.__in+='<piece>'`
   - Check that `window.__in.length` equals the file size.
4. Run `__HF.check(window.__in).then(r=>window.__r=r)`.
5. Poll `__HF.cs` until done equals n. It takes about 3–5 min.
6. Read `JSON.stringify(window.__r)` and save it to `state/fc_out.json`.
7. Run `node update/apply.js fc_check state/fc_out.json $HF_TODAY`.

## 3. New listings on every portal (Idealista, yaencontre, Todopisos, Fotocasa)

Use ONE tab for all of this; the candidates travel from site to site in `window.name`.

- Habitaclia shares the Fotocasa database and photos, so Fotocasa covers it.
- pisos.com is not used.

**3a. Collect new listings on each portal, one after another, in the same tab.**

For each portal:

1. Navigate to its home page (wait about 7 s on Idealista).
2. Paste the whole of `update/portals_lib.js`. It must return `PT v3 ready`.
3. Run `__PT.start('<portal>')`.
4. Poll `({s:__PT.status,w:__PT.why})` every minute until status is `done`.
5. Keep `__PT.out` for the summary.

| Portal | Start page | `__PT.start(...)` | Notes |
|---|---|---|---|
| Idealista | https://www.idealista.com/ | `'idealista'` | Usually 5–20 min. If a captcha or the device check appears, wait and reload the page, then run again. Already-reviewed ids are kept, so a rerun is cheap. |
| yaencontre | https://www.yaencontre.com/ | `'yaencontre'` | Usually 3–10 min. |
| Todopisos | https://www.todopisos.es/ | `'todopisos'` | Up to about 30 min. It reads every result page because Todopisos has no date order. |

- The state (ids already reviewed, last maximum id) is saved in each site's browser storage. The very first run on a portal only records the current ads. Idealista's first run also takes the last ~3 days.
- If a portal fails 3 times, skip it and note it for the email.

**3b. Fotocasa, and everything together.**

1. In the same tab, navigate to https://www.fotocasa.es/es/.
2. Paste `update/browser_lib.js`. It must return `HF v3.1 ready`.
3. Pass the seen Fotocasa ids into `window.__seen` in pieces (see step 2), or only the ids of the last 10 days.
4. Run these in order, polling each to the end. Keep the short results.
   - `__HF.findNew(window.__seen,3).then(r=>window.__r=r)` → new Fotocasa listings.
   - `__HF.importNew()` → adds the listings from 3a and drops those that are the same home. It returns counts by portal.
   - `__HF.metrics().then(r=>window.__m=r)`
   - `__HF.taste().then(r=>window.__t=r)` (photos of the other portals were already analysed in 3a)
   - `__HF.encode('$HF_TODAY')` → `{n,len,h}`
5. Copy `__HF.chunk(0)`, `__HF.chunk(1)`, … into `state/new_rows.txt`. Check the hash, then run `node update/apply.js new_rows state/new_rows.txt $HF_TODAY`.
6. Run `node update/apply.js seen state/seen_today.txt` with `__HF.checked.join(',')`.
7. Optional photo review: run `__HF.sheet([id],1)` (Fotocasa photos only). For other portals, open the ad and take a screenshot. Add `i|<id36>|score|note` (Idealista), `y|…` or `t|…` lines to `vis_src.txt`. The key in `m/vis.json` is the letter + decimal id, e.g. `"i113139300"`.

**3c. Availability and price of Idealista and yaencontre listings already in the dashboard.**

1. In an idealista.com tab with `portals_lib.js` loaded, run `__PT.check('idealista', <state/id_check.txt>)`.
2. In a yaencontre.com tab, run `__PT.check('yaencontre', <state/ye_check.txt>)`.
3. Save each result and run `node update/apply.js id_check …` or `ye_check …`.

Skip any list that is empty.

## 4. Todopisos: availability and prices

1. Open https://www.todopisos.es/ in a new tab.
2. Paste `update/tp_lib.js`. It must return `TP v3 ready`.
3. Pass `state/tp_check.txt` into `window.__in` (as in step 2), then run `__TP.check(window.__in).then(r=>window.__r=r)`.
4. Poll `__TP.cs`. It takes about 10–15 min because Todopisos throttles. If it stops for more than 5 min, keep what you have: read `__TP.out` and compute dead, ch and h with the same formula.
5. Save the result to `state/tp_out.json`, then run `node update/apply.js tp_check state/tp_out.json $HF_TODAY`.

## 5. Rebuild, email text and publish

1. Run `HF_TODAY=$HF_TODAY node build_uni.js`. Check:
   - `rows` is close to the previous day's;
   - `state/build.json` shows today's date.
2. Run `node update/mail.js $HF_TODAY --log`. It writes:
   - `state/mail.html`, `state/mail.txt` and `state/mail_subject.txt`;
   - new rows in `nuevas_log.csv`.
3. Republish the dashboard:
   - `get_artifact` 90262b25-f551-40f5-801e-b4193a9979db → version;
   - `publish_files` with `index.html` = `casas-unificado.html`, `base_version` = that version, label "Actualización $HF_TODAY".

## 5b. Back up the 👍/👎 votes

`db_list` (claude-artifacts) slug `90262b25-f551-40f5-801e-b4193a9979db`, collection `votes`, limit 1000. Save `{<data.k>: <data>}` to `state/votes.json` and commit it with step 6. The dashboard reads the votes live from its database; this file is only a backup and is what `mail.js` uses. Never write to the votes collection: only Marcelo votes, from the dashboard.

## 6. Save to GitHub

Everything changed in DATOS is saved with one commit (data, `casas-unificado.html`, `state/*`, `m/*`, `seen_ids.json`, `nuevas_log.csv`, `vis_src.txt`, `L.json`). `m/historico.json` is the history of every home: never delete it.

1. Add one line to the session log: append `- HH:MM · daily update: <rows> homes, <new> new, <withdrawn> withdrawn, <price changes> price changes<, problems if any>` to `~/repo/handovers/log/$HF_TODAY.md` (create it with the heading `# Session log $HF_TODAY` if it does not exist).
2. `cd ~/repo && git add -A && git commit -m "Actualización diaria $HF_TODAY"`
3. Push: `git -c push.negotiate=true push`. If it is rejected because GitHub has newer commits (for example, a code change made from the Pi):
   - `git fetch --depth=50 origin main && git rebase origin/main`;
   - if a **data** file conflicts (`datos/m/`, `datos/state/`, `datos/*.json`, `datos/nuevas_log.csv`, `datos/vis_src.txt`, `datos/casas-unificado.html`), keep this run's version: `git checkout --theirs -- <file> && git add <file>`, then `git rebase --continue`;
   - if a **code or doc** file conflicts, `git rebase --abort`, push this run to a branch instead (`git push origin HEAD:daily-$HF_TODAY`) and write one line in `state/update_notes.txt` and in the log: «Conflicto con GitHub: la actualización está en la rama daily-$HF_TODAY».
   - then push again. Try at most 3 times.
4. Check that GitHub has it: `git log origin/main -1 --format=%s` shows today's commit (or the branch above).

The email task reads the repo, so the dashboard file is **not** copied to Drive any more.

## 7. Email

The update task does **not** send the email. The separate email task ("Casas: email diario", 8:42) follows `update/MAIL.md`. It only reads the database built here and emails everything added since the last email.

**Exception:** if the person explicitly asks this run to send the email, follow `update/MAIL.md` after step 6.

## Files

| File | What it is |
|---|---|
| `build_uni.js` | builds `casas-unificado.html` (dashboard) from all data; also writes `state/` lists |
| `merge_metrics.js` | adds Todopisos rows, new Fotocasa rows (`m/k3.txt`, `m/k_live.txt`), metrics, duplicates |
| `taste.js`, `GUSTOS.md` | taste index calibrated on the 9 favourites (4 Navalcarnero chalets weigh most) |
| `uni_body.html` | dashboard page (criteria, weights, map) |
| `m/live_dead.txt` | `date|f, t, i or y|id36,…` ads gone since 21 Nov |
| `m/live_price.txt` | `date|f or t|id36:price36,…` price changes (latest wins; drops show "antes …") |
| `m/k_live.txt` | new listings from every portal, one row each (32 fields: k3 format + date + taste + source f/i/y/t; for i/y/t field 28 is the ad URL) |
| `update/browser_lib.js` | Fotocasa browser library (check, findNew, importNew, metrics, taste, encode, sheet) |
| `m/historico.json` | history: every home ever listed, first seen, price changes, date withdrawn/sold (shown in the dashboard's Histórico section) |
| `update/portals_lib.js` | Idealista / yaencontre / Todopisos: new listings (start) and availability (check) |
| `update/tp_lib.js` | Todopisos availability and price check |
| `update/apply.js` | saves browser results into the files above |
| `update/mail.js` | builds the daily email from the rebuilt dashboard + `state/votes.json` («Para ti» cards, small rows, favourites with changes) |
| `pref.js` | «Te gustará» score (0–100) learned from Marcelo's 👍/👎: similarity to voted homes + a small logistic model; votes weigh n/(n+15). Inlined into the dashboard by `build_uni.js` and used by `mail.js` |
| `update/mail_config.json` | which cities the email includes (now only Madrid); the dashboard and the update always cover all four |
| `state/votes.json` | backup of the votes (database collection `votes` of the dashboard artifact) |
| `state/fav_snap.json` | favourites as they were in the last email (price, meets requirements, sold already shown) |

**Votes:** 👍/👎 on every card are stored in the dashboard's own database (collection `votes`, doc id = hash of the history key `hk`, only the owner can write). Default order «Para ti»: liked first, then by «te gustará», 👎 always last and greyed.

**Dashboard weights:** the person can change weights in the page; they are stored in the browser (localStorage `uni_w2`).

**When the scoring changes:** edit `taste.js` / `uni_body.html` in the repo and push. The next daily run uses it automatically (or run steps 1, 5 and 6 to rebuild and republish now).
