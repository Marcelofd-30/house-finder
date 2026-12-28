// House finder · full sweep of all four sites (v3, 12 Dec 2026). Run from datos/ by pi/run-sweep.sh.
// Goes through EVERY results page of the saved search on Fotocasa, Idealista, yaencontre and Todopisos (not only the newest
// ads like the daily update), opens every ad that is not in the dashboard yet, keeps the ones that meet the requirements and
// imports them like the daily update (metrics, taste, k_live rows). Homes already in the dashboard under another portal
// (same city, rooms, size ±3 %, price ±6 %, within 400 m) are skipped.
//
// v3: light on the Pi (it rebooted twice under v1: the hardware watchdog fires when the system freezes under memory pressure).
//  - one site at a time, one tab; Chromium without images/fonts/video, fewer processes, capped JS heap
//  - memory guard: below HF_MEM_LOW MB available (default 800) the browser is closed, the job waits, then resumes
//  - a "cycle" can take several nights: progress lives in ~/hf-runner/sweep_keep/ (outside the repo, survives reboots and git clean)
//      fotocasa.json {NEW, checked}   <site>.json {found, opened, done}   done.json [keys imported]   rows.txt (k_live rows)
//  - each night: 1) import what was found and not imported yet (small areas of ≤60 homes, 3 small photos per home),
//                2) sweep the next unfinished site with the time left, 3) import what that found
//  - when every site is done and everything imported, the keep folder is cleared (next cycle starts on Saturday)
// Cities (12 Dec): HF_SWEEP_CITIES (default madrid). Sites search and import only these; homes found in other cities stay in
// the keep folder for later, so the cycle is never 'done' (keep folder never cleared) while the list is not all four cities.
// Env: HF_UNTIL (ISO time to stop all work), HF_TODAY, HF_PROFILE, HF_CHROME, DISPLAY, HF_SWEEP_KEEP, HF_MEM_LOW.
// Args: --only=<sites> (sweep only these), --import-only, --no-import
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const TODAY = process.env.HF_TODAY || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
const END = Date.parse(process.env.HF_UNTIL || '') || Date.now() + 7 * 36e5;
const PROFILE = process.env.HF_PROFILE || path.join(process.env.HOME, 'hf-runner/profile');
const ARG = n => process.argv.includes('--' + n);
const ONLY = ((process.argv.find(a => a.startsWith('--only=')) || '').slice(7) || 'fotocasa,todopisos,yaencontre,idealista').split(',');
const LOW = +process.env.HF_MEM_LOW || 800;
const ALLC = ['madrid', 'valencia', 'malaga', 'alicante'];
const CITIES = (process.env.HF_SWEEP_CITIES || 'madrid').split(',').filter(c => ALLC.includes(c));
const ALL_CITIES = ALLC.every(c => CITIES.includes(c));
const sleep = t => new Promise(r => setTimeout(r, t));
const ts = () => new Date().toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid' });
const log = (...a) => console.log(ts(), ...a);
const read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
const LIB = f => fs.readFileSync('update/' + f, 'utf8');
const apply = (kind, file) => { const out = execFileSync('node', ['update/apply.js', kind, file, TODAY], { encoding: 'utf8' }).trim(); log('apply', out); return out; };
const SUM = { today: TODAY, started: new Date().toISOString(), sites: {}, problems: [], mem: { low: LOW, pauses: 0, min: 1e9 } };
const problem = m => { SUM.problems.push(m); fs.appendFileSync('state/update_notes.txt', `${TODAY} | ${m}\n`); log('PROBLEM', m); };
const memMB = () => { try { const v = +fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/)[1] / 1024 | 0; SUM.mem.min = Math.min(SUM.mem.min, v); return v; } catch (e) { return 9999; } };
const left = () => END - Date.now();

// ---- what the dashboard already has, per portal ----
const L = JSON.parse(read('L.json') || '[]');
const K = { f: new Set(), i: new Set(), y: new Set(), t: new Set() };
for (const d of L) for (const s of d.s || []) { const u = s[1]; let m;
  if ((m = u.match(/fotocasa.*\/(\d{8,9})\/d/))) K.f.add(m[1]); else if ((m = u.match(/idealista\.com\/inmueble\/(\d+)/))) K.i.add(m[1]);
  else if ((m = u.match(/yaencontre\.com.*inmueble-\d+-(\d+)/))) K.y.add(m[1]); else if ((m = u.match(/todopisos\.es\/inmueble\/(\d+)/))) K.t.add(m[1]); }

// ---- keep folder (progress of the current cycle) ----
const KEEP = process.env.HF_SWEEP_KEEP || path.join(process.env.HOME, 'hf-runner/sweep_keep'); fs.mkdirSync(KEEP, { recursive: true });
const kf = n => path.join(KEEP, n + '.json');
const kread = n => { try { return JSON.parse(fs.readFileSync(kf(n), 'utf8')); } catch (e) { return null; } };
const kwrite = (n, v) => { fs.writeFileSync(kf(n) + '.tmp', JSON.stringify(v)); fs.renameSync(kf(n) + '.tmp', kf(n)); };
const yid = x => String(x.ref || x.reference || x.id).split('-').pop();
// 28 Dec: Idealista blocks the home connection after too many visits; the full sweep (thousands of pages) is the heaviest load,
// so it leaves Idealista out unless HF_SWEEP_IDEALISTA=1 (the daily update finds Idealista's new ads).
const OTHERS = ['todopisos', 'yaencontre', ...(process.env.HF_SWEEP_IDEALISTA === '1' ? ['idealista'] : [])];
const siteDone = p => { const k = kread(p); if (!k) return false; if (p === 'fotocasa') return CITIES.every(c => (k.fullCities || []).includes(c)); const dc = k.doneCities || (k.done === true ? ALLC : []); return CITIES.every(c => dc.includes(c)); };
log('dashboard has', L.length, 'homes · links fotocasa', K.f.size, 'idealista', K.i.size, 'yaencontre', K.y.size, 'todopisos', K.t.size,
  '· cities', CITIES.join(','), '· work until', new Date(END).toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid' }), '· memory available', memMB(), 'MB (pause below', LOW + ')');
for (const p of ['fotocasa', ...OTHERS]) { const k = kread(p); if (k) log('keep', p, p === 'fotocasa' ? `done, ${(k.NEW || []).length} found` : `found ${(k.found || []).length} opened ${(k.opened || []).length}${k.done ? ' done' : ''}`); }

// ---- browser (one at a time, light) ----
const BLOCK = new Set(['image', 'media', 'font']);   // photo analysis uses fetch(), not <img>, so it still works
let ctx = null;
const launch = async () => {
  ctx = await chromium.launchPersistentContext(PROFILE, {
    executablePath: process.env.HF_CHROME || '/usr/bin/chromium', headless: false, locale: 'es-ES', timezoneId: 'Europe/Madrid', viewport: { width: 1024, height: 700 },
    args: ['--disable-blink-features=AutomationControlled', '--disable-dev-shm-usage', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=IntensiveWakeUpThrottling,CalculateNativeWinOcclusion',
      '--disable-gpu', '--renderer-process-limit=2', '--js-flags=--max-old-space-size=512', '--disable-extensions', '--disable-component-update', '--no-first-run'],
    ignoreDefaultArgs: ['--enable-automation'],
  });
  await ctx.route('**/*', r => BLOCK.has(r.request().resourceType()) ? r.abort() : r.continue());
  for (const pg of ctx.pages()) pg.on('dialog', d => d.dismiss().catch(() => {}));
  ctx.on('page', pg => pg.on('dialog', d => d.dismiss().catch(() => {})));
};
const close = async () => { if (ctx) await ctx.close().catch(() => {}); ctx = null; };
// wait until memory is back (max 10 min); false if there is no time left
const memWait = async why => {
  SUM.mem.pauses++; log('MEMORY low', memMB(), 'MB during', why, '→ browser closed, waiting');
  await close();
  for (let i = 0; i < 20 && memMB() < LOW + 300 && left() > 10 * 6e4; i++) await sleep(30000);
  log('memory now', memMB(), 'MB'); return left() > 10 * 6e4;
};
const page = async () => { if (!ctx) await launch(); return ctx.pages()[0] || ctx.newPage(); };
const openP = async (pg, url, wait = 4000) => {
  for (let t = 0; t < 6; t++) {
    try { await pg.goto(url, { timeout: 60000, waitUntil: 'domcontentloaded' }); await sleep(wait);
      for (let i = 0; i < 18 && /un momento|just a moment|attention required/i.test(await pg.title()); i++) await sleep(5000);
      const title = await pg.title(); if (/attention required|blocked|un momento|just a moment/i.test(title)) throw new Error('blocked: ' + title); return title;
    } catch (e) { log('open', url, 'try', t + 1, e.message.slice(0, 100)); if (left() < 15 * 6e4) break; await sleep(Math.min(10, 2 + t * 2) * 6e4); }
  }
  throw new Error('could not open ' + url);
};

// ---- sweep one site until `until` (or done, or low memory) ----
const SITE = {
  idealista: { url: 'https://www.idealista.com/', wait: 8000, o: { batch: 20, pause: 60 } },
  yaencontre: { url: 'https://www.yaencontre.com/', wait: 4000, o: { batch: 10, pause: 90 } },
  todopisos: { url: 'https://www.todopisos.es/', wait: 4000, o: {} },
};
const sweepFotocasa = async () => {
  const pf = await page(); await openP(pf, 'https://www.fotocasa.es/es/'); log(await pf.evaluate(LIB('browser_lib.js')));
  await pf.evaluate(cs => { for (const k of Object.keys(__HF.CFG.PROV)) if (!cs.includes(k)) delete __HF.CFG.PROV[k]; }, CITIES);
  const known = [...K.f, ...read('state/fc_check.txt').split(',').filter(Boolean).map(s => String(parseInt(s.slice(0, -2), 36)))];
  await pf.evaluate(k => { __HF.known = new Set(k); }, known);
  // v3.1: do NOT skip ads reviewed before (seen_ids): many were rejected under the old 500k limit and now qualify (limit 600k since 9 Dec)
  const fn = await pf.evaluate(() => __HF.findNew('', 36500, 400));
  log('fotocasa sweep', JSON.stringify(fn).slice(0, 300)); SUM.sites.fotocasa = { candidates: fn.candidates, checked: fn.checked, why: fn.why };
  const k0 = kread('fotocasa') || {}, nw = await pf.evaluate(() => __HF.NEW || []), ids = new Set(nw.map(n => String(n.id)));
  kwrite('fotocasa', { NEW: [...(k0.NEW || []).filter(n => !ids.has(String(n.id))), ...nw], checked: [...new Set([...(k0.checked || []), ...await pf.evaluate(() => __HF.checked || [])])],
    sum: SUM.sites.fotocasa, fullCities: [...new Set([...(k0.fullCities || []), ...CITIES])] });
  await close();   // frees the big list from the browser
  return 'done';
};
const sweepOther = async (portal, until) => {
  const S = SITE[portal], k0 = kread(portal) || { found: [], opened: [] };
  const known = new Set([...K[portal[0]], ...k0.opened.map(String), ...k0.found.map(x => portal === 'yaencontre' ? yid(x) : String(x.id))]);
  const pg = await page(); await openP(pg, S.url, S.wait); log(await pg.evaluate(LIB('portals_lib.js')));
  await pg.evaluate(cs => { for (const T of [__PT.ID, __PT.YE, __PT.TP]) for (const k of Object.keys(T)) if (!cs.includes(k)) delete T[k]; }, CITIES);
  await pg.evaluate(([p, o]) => __PT.start(p, o), [portal, { full: true, until, known: [...known], ...S.o }]);
  const save = async (done) => { const k = await pg.evaluate(() => ({ found: __PT.NEW || [], opened: [...(__PT.opened || [])].map(x => String(x).split('-').pop()) }));
    const dc = [...new Set([...(k0.doneCities || (k0.done === true ? ALLC : [])), ...(done ? CITIES : [])])];
    kwrite(portal, { found: [...k0.found, ...k.found], opened: [...new Set([...k0.opened, ...k.opened])], doneCities: dc }); return k.found.length; };
  let out = 'stopped', s = {};
  for (;;) {
    await sleep(60000);
    try { s = await pg.evaluate(() => ({ st: __PT.status, n: (__PT.NEW || []).length, req: __PT.nreq || 0, waits: __PT.waits || 0, why: __PT.why })); }
    catch (e) { log(portal, 'page error', e.message.slice(0, 100)); out = 'error'; break; }
    const done = s.st === 'done';
    try { await save(done); } catch (e) {}
    log(portal, s.st, 'new', s.n, 'requests', s.req, 'waits', s.waits, 'mem', memMB());
    if (done) { out = 'done'; break; }
    if (/^error/.test(s.st)) { problem(`Barrido ${portal}: ${s.st.slice(0, 120)}`); out = 'error'; break; }
    if (Date.now() > until + 10 * 6e4) { out = 'stopped'; break; }
    if (memMB() < LOW) { out = 'mem'; break; }
  }
  SUM.sites[portal] = { status: out, new: (SUM.sites[portal] ? SUM.sites[portal].new : 0) + (s.n || 0), requests: s.req, waits: s.waits };
  await close(); return out;
};

// ---- import what was found and not imported yet, in small areas ----
const IMPORT_MIN_LEFT = 12 * 6e4;
const norm = n => (n.src && n.src !== 'f') ? { ...n, F: {}, path: n.url, gar: n.gar ? 1 : 0, ap: n.ap || 0, mun: n.mun || '', z: n.z || '', media: n.media || [] } : n;
const key = n => (n.src || 'f') + n.id;
const km = (a, b, c, d) => Math.hypot((d - b) * 111.32 * Math.cos(a * Math.PI / 180), (c - a) * 111.2);
const importPending = async () => {
  const done = new Set(kread('done') || []);
  const all = [...((kread('fotocasa') || {}).NEW || []), ...OTHERS.flatMap(p => (kread(p) || {}).found || [])].map(norm).filter(n => n && n.c && n.la != null);
  // same home twice among the new ones (importNew rule), or already in the dashboard under another portal (sweep rule)
  const Lc = L.map(d => [d.c.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), d.lat, d.lng, d.p, d.a, d.h]);
  const kept = [], seenK = new Set(); let dup = 0, inL = 0;
  for (const n of all) { const k = key(n); if (seenK.has(k)) { dup++; continue; } seenK.add(k);
    if (kept.some(o => o.c === n.c && o.h === n.h && Math.abs(o.m2 - n.m2) <= 3 && Math.abs(o.p - n.p) <= o.p * 0.06 && km(o.la, o.lo, n.la, n.lo) <= 0.4)) { dup++; continue; }
    if (Lc.some(o => o[0] === n.c && o[5] === n.h && Math.abs(o[4] - n.m2) <= Math.max(3, o[4] * 0.03) && Math.abs(o[3] - n.p) <= o[3] * 0.06 && km(o[1], o[2], n.la, n.lo) <= 0.4)) { inL++; continue; }
    kept.push(n); }
  const later = kept.filter(n => !done.has(key(n)) && !CITIES.includes(n.c)).length;
  const todo = kept.filter(n => !done.has(key(n)) && CITIES.includes(n.c));
  log('import: found', all.length, '· same home twice', dup, '· already in the dashboard', inL, '· imported before', kept.length - todo.length - later, '· to do', todo.length, '· other cities, for later', later);
  SUM.import = { found: all.length, sameHomeSkipped: inL, dupAmongNew: dup, before: kept.length - todo.length - later, toDo: todo.length, later, now: 0 };
  if (!todo.length) return true;
  // Madrid first, then the other cities; small areas (≤ 0.3° wide, ≤ 60 homes) so each map query stays small
  const CO = { madrid: 0, valencia: 1, alicante: 2, malaga: 3 }, G = 0.15;
  todo.sort((a, b) => (CO[a.c] ?? 9) - (CO[b.c] ?? 9) || Math.floor(a.la / G) - Math.floor(b.la / G) || Math.floor(a.lo / G) - Math.floor(b.lo / G) || a.la - b.la);
  const chunks = []; let cur = [];
  for (const n of todo) { const c0 = cur[0];
    if (cur.length && (cur.length >= 60 || n.c !== c0.c || Math.max(...cur.map(x => x.la), n.la) - Math.min(...cur.map(x => x.la), n.la) > 0.3 || Math.max(...cur.map(x => x.lo), n.lo) - Math.min(...cur.map(x => x.lo), n.lo) > 0.3)) { chunks.push(cur); cur = []; }
    cur.push(n); }
  if (cur.length) chunks.push(cur);
  log('import:', chunks.length, 'areas');
  let pf = null, used = 0;
  for (let i = 0; i < chunks.length; i++) {
    if (left() < IMPORT_MIN_LEFT) { log('import: out of time'); return false; }
    if (memMB() < LOW) { pf = null; if (!await memWait('import')) return false; }
    if (!pf || used >= 10) { await close(); pf = await page(); await openP(pf, 'https://www.fotocasa.es/es/'); await pf.evaluate(LIB('browser_lib.js')); used = 0; }
    const ch = chunks[i], t0 = Date.now();
    try {
      await pf.evaluate(ch => { __HF.NEW = ch; __HF.IMN = 3; __HF.IMRULE = '?rule=web_948x542_ar'; }, ch);
      const met = await pf.evaluate(() => __HF.metrics());
      await pf.evaluate(() => __HF.taste());
      await pf.evaluate(d => __HF.encode(d), TODAY);
      const rows = await pf.evaluate(() => __HF.rows.join('\n'));
      if (rows) fs.appendFileSync(path.join(KEEP, 'rows.txt'), rows + '\n');
      ch.forEach(n => done.add(key(n))); kwrite('done', [...done]); SUM.import.now += ch.length; used++;
      log(`import area ${i + 1}/${chunks.length} ${ch[0].c} ${ch.length} homes ${((Date.now() - t0) / 1000) | 0}s metrics ${JSON.stringify(met).slice(0, 60)} mem ${memMB()}`);
    } catch (e) { log('import area', i + 1, 'failed:', e.message.slice(0, 150)); pf = null; await close(); await sleep(60000); }
  }
  return true;
};
// rows are applied every night (apply.js skips rows already saved), so a reboot before the push loses nothing
const applyRows = () => {
  const f = path.join(KEEP, 'rows.txt'); if (!fs.existsSync(f)) return;
  const CC = { madrid: 'm', valencia: 'v', malaga: 'M', alicante: 'a' }, cc = new Set(CITIES.map(c => CC[c]));
  fs.writeFileSync('state/sweep_rows.txt', fs.readFileSync(f, 'utf8').split('\n').filter(l => l && cc.has(l.split('|')[0])).join('\n') + '\n'); SUM.import = SUM.import || {}; SUM.import.saved = apply('new_rows', 'state/sweep_rows.txt');
  const fc = kread('fotocasa'); if (fc && fc.checked && fc.checked.length) { fs.writeFileSync('state/sweep_seen.txt', fc.checked.join(',')); apply('seen', 'state/sweep_seen.txt'); }
};

(async () => {
  try {
    if (!ARG('no-import')) await importPending();
    if (!ARG('import-only')) {
      const sites = ['fotocasa', ...OTHERS].filter(p => ONLY.includes(p) && !siteDone(p));
      log('sites to sweep:', sites.join(', ') || 'none');
      for (let i = 0; i < sites.length && left() > 45 * 6e4; i++) {
        const p = sites[i], share = (left() - 30 * 6e4) / (sites.length - i), until = Date.now() + share;
        log('sweep', p, 'until', new Date(until).toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid' }));
        let r;
        for (let t = 0; t < 4; t++) {
          r = await (p === 'fotocasa' ? sweepFotocasa() : sweepOther(p, until)).catch(e => { problem(`Barrido ${p} falló: ` + e.message.slice(0, 120)); return 'error'; });
          if (r === 'mem' && await memWait(p) && Date.now() < until) continue;
          break;
        }
        log('sweep', p, '→', r);
      }
      if (!ARG('no-import')) await importPending();
    }
    applyRows();
  } catch (e) { problem('Barrido: ' + e.message.slice(0, 150)); try { applyRows(); } catch (e2) {} }
  await close();
  const pend = SUM.import ? SUM.import.toDo - SUM.import.now : 0;
  SUM.cycleDone = ALL_CITIES && ['fotocasa', ...OTHERS].every(siteDone) && pend <= 0;
  SUM.left = { sites: ['fotocasa', ...OTHERS].filter(p => !siteDone(p)), toImport: pend };
  SUM.finished = new Date().toISOString();
  fs.writeFileSync('state/sweep_run.json', JSON.stringify(SUM, null, 1));
  log('SUMMARY', JSON.stringify(SUM).slice(0, 1500));
  process.exit(0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
