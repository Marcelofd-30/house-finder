// House finder · full sweep of all four sites (v1, 11 Dec 2026). Run from datos/ by pi/run-sweep.sh.
// Goes through EVERY results page of the saved search on Fotocasa, Idealista, yaencontre and Todopisos (not only the newest
// ads like the daily update), opens every ad that is not in the dashboard yet, keeps the ones that meet the requirements and
// imports them like the daily update (metrics, taste, k_live rows). Sites run in parallel tabs; Idealista and yaencontre go
// slowly (pauses every 20/10 requests, 5–8 min waits when they slow down). Homes already in the dashboard under another
// portal (same city, rooms, size ±3 %, price ±6 %, within 400 m) are skipped.
// Env: HF_UNTIL (ISO time to stop sweeping; default +7 h), HF_TODAY, HF_PROFILE, HF_CHROME, DISPLAY. Progress: state/sw_new_<site>.json
// Resume (v2): progress is also kept in ~/hf-runner/sweep_keep/ (outside the repo, so git clean and a reboot do not lose it).
// A restart within 48 h reuses it (the next night or the weekly sweep): ads already found are kept, ads already opened are skipped, a finished Fotocasa sweep is not redone.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const TODAY = process.env.HF_TODAY || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
const UNTIL = Date.parse(process.env.HF_UNTIL || '') || Date.now() + 7 * 36e5;
const PROFILE = process.env.HF_PROFILE || path.join(process.env.HOME, 'hf-runner/profile');
const ONLY = ((process.argv.find(a => a.startsWith('--only=')) || '').slice(7) || 'fotocasa,idealista,yaencontre,todopisos').split(',');
const sleep = t => new Promise(r => setTimeout(r, t));
const ts = () => new Date().toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid' });
const log = (...a) => console.log(ts(), ...a);
const read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
const LIB = f => fs.readFileSync('update/' + f, 'utf8');
const apply = (kind, file) => { const out = execFileSync('node', ['update/apply.js', kind, file, TODAY], { encoding: 'utf8' }).trim(); log('apply', out); return out; };
const SUM = { today: TODAY, started: new Date().toISOString(), sites: {}, problems: [] };
const problem = m => { SUM.problems.push(m); fs.appendFileSync('state/update_notes.txt', `${TODAY} | ${m}\n`); log('PROBLEM', m); };

// what the dashboard already has, per portal
const L = JSON.parse(read('L.json') || '[]');
const K = { f: new Set(), i: new Set(), y: new Set(), t: new Set() };
for (const d of L) for (const s of d.s || []) { const u = s[1]; let m;
  if ((m = u.match(/fotocasa.*\/(\d{8,9})\/d/))) K.f.add(m[1]); else if ((m = u.match(/idealista\.com\/inmueble\/(\d+)/))) K.i.add(m[1]);
  else if ((m = u.match(/yaencontre\.com.*inmueble-\d+-(\d+)/))) K.y.add(m[1]); else if ((m = u.match(/todopisos\.es\/inmueble\/(\d+)/))) K.t.add(m[1]); }
// ---- resume after a crash or reboot ----
const KEEP = process.env.HF_SWEEP_KEEP || path.join(process.env.HOME, 'hf-runner/sweep_keep'); fs.mkdirSync(KEEP, { recursive: true });
const kf = n => path.join(KEEP, n + '.json');
const kread = n => { try { const f = kf(n); if (Date.now() - fs.statSync(f).mtimeMs > 48 * 36e5) return null; return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const kwrite = (n, v) => { fs.writeFileSync(kf(n) + '.tmp', JSON.stringify(v)); fs.renameSync(kf(n) + '.tmp', kf(n)); };
const yid = x => String(x.ref || x.reference || x.id).split('-').pop();
const PRIOR = {}; for (const p of ['idealista', 'yaencontre', 'todopisos']) { const k = kread(p) || {}; PRIOR[p] = { found: k.found || [], opened: k.opened || [] };
  const ids = [...PRIOR[p].opened, ...PRIOR[p].found.map(x => p === 'yaencontre' ? yid(x) : String(x.id))]; for (const i of ids) K[p[0]].add(String(i));
  if (k.found) log('resume', p, 'found before', PRIOR[p].found.length, 'opened before', PRIOR[p].opened.length); }
const FC_PRIOR = kread('fotocasa'); if (FC_PRIOR) log('resume fotocasa: sweep already done,', (FC_PRIOR.NEW || []).length, 'kept');
log('dashboard has', L.length, 'homes · links fotocasa', K.f.size, 'idealista', K.i.size, 'yaencontre', K.y.size, 'todopisos', K.t.size, '· sweep until', new Date(UNTIL).toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid' }));

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    executablePath: process.env.HF_CHROME || '/usr/bin/chromium', headless: false, locale: 'es-ES', timezoneId: 'Europe/Madrid', viewport: { width: 1280, height: 800 },
    args: ['--disable-blink-features=AutomationControlled', '--disable-dev-shm-usage', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=IntensiveWakeUpThrottling,CalculateNativeWinOcclusion'],
    ignoreDefaultArgs: ['--enable-automation'],
  });
  const openP = async (pg, url, wait = 4000) => {
    for (let t = 0; t < 6; t++) {
      try { await pg.goto(url, { timeout: 60000, waitUntil: 'domcontentloaded' }); await sleep(wait);
        for (let i = 0; i < 18 && /un momento|just a moment|attention required/i.test(await pg.title()); i++) await sleep(5000);
        const title = await pg.title(); if (/attention required|blocked|un momento|just a moment/i.test(title)) throw new Error('blocked: ' + title); return title;
      } catch (e) { log('open', url, 'try', t + 1, e.message.slice(0, 100)); await sleep(Math.min(10, 2 + t * 2) * 6e4); if (Date.now() > UNTIL) break; }
    }
    throw new Error('could not open ' + url);
  };

  // ---- Fotocasa: its search returns full data, so the sweep is just "every page, no date limit" ----
  const pf = ctx.pages()[0] || await ctx.newPage(); pf.on('dialog', d => d.dismiss().catch(() => {}));
  const fotocasa = async () => {
    if (FC_PRIOR) { SUM.sites.fotocasa = { ...(FC_PRIOR.sum || {}), resumed: true }; return; }
    await openP(pf, 'https://www.fotocasa.es/es/'); log(await pf.evaluate(LIB('browser_lib.js')));
    const known = [...K.f, ...read('state/fc_check.txt').split(',').filter(Boolean).map(s => String(parseInt(s.slice(0, -2), 36)))];
    await pf.evaluate(k => { __HF.known = new Set(k); }, known);
    const seen = (JSON.parse(read('seen_ids.json') || '{}').fotocasa || []).join(',');
    const fn = await pf.evaluate(s => __HF.findNew(s, 36500, 400), seen);
    log('fotocasa sweep', JSON.stringify(fn).slice(0, 300)); SUM.sites.fotocasa = { candidates: fn.candidates, checked: fn.checked, why: fn.why };
    kwrite('fotocasa', { NEW: await pf.evaluate(() => __HF.NEW || []), checked: await pf.evaluate(() => __HF.checked || []), sum: SUM.sites.fotocasa });
  };
  // ---- Idealista / yaencontre / Todopisos: background run in their own tab, progress saved every minute ----
  const other = async (portal, url, wait, o) => {
    const pg = await ctx.newPage(); pg.on('dialog', d => d.dismiss().catch(() => {}));
    await openP(pg, url, wait); log(await pg.evaluate(LIB('portals_lib.js')));
    await pg.evaluate(([p, o]) => __PT.start(p, o), [portal, { full: true, until: UNTIL, ...o }]);
    let last = 0;
    for (;;) {
      await sleep(60000);
      let s; try { s = await pg.evaluate(() => ({ st: __PT.status, n: (__PT.NEW || []).length, req: __PT.nreq || 0, waits: __PT.waits || 0, why: __PT.why })); }
      catch (e) { log(portal, 'page error', e.message.slice(0, 100)); break; }
      if (s.n !== last) { fs.writeFileSync(`state/sw_new_${portal}.json`, JSON.stringify(await pg.evaluate(() => __PT.NEW || []))); last = s.n; }
      try { const k = await pg.evaluate(() => ({ found: __PT.NEW || [], opened: [...(__PT.opened || [])].map(x => String(x).split('-').pop()) }));
        kwrite(portal, { found: [...PRIOR[portal].found, ...k.found], opened: [...new Set([...PRIOR[portal].opened, ...k.opened])] }); } catch (e) {}
      log(portal, s.st, 'new', s.n, 'requests', s.req, 'waits', s.waits);
      if (s.st === 'done' || /^error/.test(s.st)) { if (/^error/.test(s.st)) problem(`Barrido ${portal}: ${s.st.slice(0, 120)}`); SUM.sites[portal] = { status: s.st, new: s.n, requests: s.req, waits: s.waits, why: s.why }; break; }
      if (Date.now() > UNTIL + 25 * 6e4) { problem(`Barrido ${portal}: no terminó a tiempo; se guarda lo encontrado.`); SUM.sites[portal] = { status: 'stopped', new: s.n, requests: s.req, why: s.why }; break; }
    }
    const nw = await pg.evaluate(() => __PT.NEW || []).catch(() => JSON.parse(read(`state/sw_new_${portal}.json`) || '[]'));
    fs.writeFileSync(`state/sw_new_${portal}.json`, JSON.stringify(nw)); await pg.close().catch(() => {}); return [...PRIOR[portal].found, ...nw];
  };
  const jobs = [];
  if (ONLY.includes('idealista')) jobs.push(other('idealista', 'https://www.idealista.com/', 8000, { known: [...K.i], batch: 20, pause: 60 }).catch(e => { problem('Barrido idealista falló: ' + e.message.slice(0, 120)); return [...PRIOR.idealista.found, ...JSON.parse(read('state/sw_new_idealista.json') || '[]')]; }));
  if (ONLY.includes('yaencontre')) jobs.push(other('yaencontre', 'https://www.yaencontre.com/', 4000, { known: [...K.y], batch: 10, pause: 90 }).catch(e => { problem('Barrido yaencontre falló: ' + e.message.slice(0, 120)); return [...PRIOR.yaencontre.found, ...JSON.parse(read('state/sw_new_yaencontre.json') || '[]')]; }));
  if (ONLY.includes('todopisos')) jobs.push(other('todopisos', 'https://www.todopisos.es/', 4000, { known: [...K.t] }).catch(e => { problem('Barrido todopisos falló: ' + e.message.slice(0, 120)); return [...PRIOR.todopisos.found, ...JSON.parse(read('state/sw_new_todopisos.json') || '[]')]; }));
  if (ONLY.includes('fotocasa')) await fotocasa().catch(e => problem('Barrido fotocasa falló: ' + e.message.slice(0, 120)));
  const NEWP = (await Promise.all(jobs)).flat();
  log('sweep done; candidates from other sites', NEWP.length);

  // ---- import everything like the daily update, skipping homes the dashboard already has under another portal ----
  try {
    if (!/fotocasa/.test(pf.url())) { await openP(pf, 'https://www.fotocasa.es/es/'); log(await pf.evaluate(LIB('browser_lib.js'))); }
    await pf.evaluate(() => { if (!window.__HF.NEW) __HF.NEW = []; });
    if (FC_PRIOR) await pf.evaluate(f => { __HF.NEW = f.NEW || []; __HF.checked = f.checked || []; }, FC_PRIOR);
    await pf.evaluate(n => { window.name = JSON.stringify({ NEW: n }); }, NEWP);
    const imp = await pf.evaluate(() => __HF.importNew());
    const Lc = L.map(d => [d.c.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), d.lat, d.lng, d.p, d.a, d.h]);
    const dd = await pf.evaluate(Lc => { const km = (a, b, c, d) => Math.hypot((d - b) * 111.32 * Math.cos(a * Math.PI / 180), (c - a) * 111.2); const n0 = __HF.NEW.length;
      __HF.NEW = __HF.NEW.filter(n => !Lc.some(o => o[0] === n.c && o[5] === n.h && Math.abs(o[4] - n.m2) <= Math.max(3, o[4] * 0.03) && Math.abs(o[3] - n.p) <= o[3] * 0.06 && km(o[1], o[2], n.la, n.lo) <= 0.4));
      return { before: n0, after: __HF.NEW.length }; }, Lc);
    log('import', JSON.stringify(imp), 'already in the dashboard under another portal:', dd.before - dd.after);
    SUM.import = { ...imp, sameHomeSkipped: dd.before - dd.after, toAdd: dd.after };
    if (dd.after) {
      const met = await pf.evaluate(() => __HF.metrics()); log('metrics', JSON.stringify(met).slice(0, 200));
      await pf.evaluate(() => __HF.taste());
      const enc = await pf.evaluate(d => __HF.encode(d), TODAY);
      const rows = await pf.evaluate(() => __HF.rows.join('\n'));
      if (rows) { fs.writeFileSync('state/sweep_rows.txt', rows); SUM.import.saved = apply('new_rows', 'state/sweep_rows.txt'); }
      SUM.import.rows = enc.n;
    }
    const checked = await pf.evaluate(() => (__HF.checked || []).join(','));
    if (checked) { fs.writeFileSync('state/sweep_seen.txt', checked); apply('seen', 'state/sweep_seen.txt'); }
  } catch (e) { problem('Barrido: la importación falló: ' + e.message.slice(0, 150)); }

  if (SUM.import && !SUM.problems.some(m => /importación/.test(m))) for (const n of ['fotocasa', 'idealista', 'yaencontre', 'todopisos']) fs.rmSync(kf(n), { force: true });
  await ctx.close();
  SUM.finished = new Date().toISOString();
  fs.writeFileSync('state/sweep_run.json', JSON.stringify(SUM, null, 1));
  log('SUMMARY', JSON.stringify(SUM).slice(0, 1500));
  process.exit(0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
