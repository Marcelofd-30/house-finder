// House finder · daily update on the kitchen Pi (v1, 7 Dec 2026).
// Drives the same browser libraries as RUNBOOK.md (update/browser_lib.js, portals_lib.js, tp_lib.js) in a real,
// visible Chromium on a virtual screen (Xvfb), then saves the results with update/apply.js and rebuilds with build_uni.js.
// Run from DATOS (the datos/ folder) via pi/run-update.sh, which starts Xvfb and handles git.
//   node ../pi/update.js [--only=fc_check,idealista,...]
// Phase 1 (default, morning): fc_check idealista yaencontre todopisos fc_new id_check ye_check tp_check
// Phase 2 (--phase=2, rest of the day, slow): id_rest ye_rest tp_rest  (state/id_rest.txt, ye_rest.txt, tp_rest.txt)
// Env: HF_TODAY (YYYY-MM-DD, Madrid), HF_CHROME (/usr/bin/chromium), HF_PROFILE (browser profile dir), DISPLAY.
// Writes: the usual data files (via apply.js), state/pi_run.json (summary), lines in state/update_notes.txt for problems.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const TODAY = process.env.HF_TODAY || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
const PHASE = process.argv.includes('--phase=2') ? 2 : 1;
const ONLY = ((process.argv.find(a => a.startsWith('--only=')) || '').slice(7) || (PHASE === 2 ? 'id_rest,ye_rest,tp_rest' : 'fc_check,idealista,yaencontre,todopisos,fc_new,id_check,ye_check,tp_check')).split(',');
const PROFILE = process.env.HF_PROFILE || path.join(process.env.HOME, 'hf-runner/profile');
const sleep = t => new Promise(r => setTimeout(r, t));
const t0 = Date.now(); const ts = () => new Date().toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid' });
const log = (...a) => console.log(ts(), ...a);
const SUM = { today: TODAY, steps: {}, problems: [] };
// phase 2 stops at 21:30, or at HF_DEADLINE (epoch ms or ISO time) when given (one-off night runs)
const DEADLINE = +process.env.HF_DEADLINE || Date.parse(process.env.HF_DEADLINE || '') || 0;
const LIMIT_TXT = DEADLINE ? new Date(DEADLINE).toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }) : '21:30';
const pastLimit = () => DEADLINE ? Date.now() >= DEADLINE : new Date().toLocaleTimeString('sv-SE', { timeZone: 'Europe/Madrid', hour12: false }).slice(0, 5) >= '21:30';
const problem = msg => { SUM.problems.push(msg); fs.appendFileSync('state/update_notes.txt', `${TODAY} | ${msg}\n`); log('PROBLEM', msg); };
const read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
const apply = (kind, file) => { const out = execFileSync('node', ['update/apply.js', kind, file, TODAY], { encoding: 'utf8' }).trim(); log('apply', out); return out; };
const withTimeout = (p, min, what) => Promise.race([p, sleep(min * 6e4).then(() => { throw new Error(`${what}: more than ${min} min`); })]);
// 29 Dec: only the cities in datos/cities.json are searched (portal keys: madrid, valencia, malaga, alicante)
const CITY_KEYS = (() => { try { return JSON.parse(fs.readFileSync('cities.json', 'utf8')).cities.map(c => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()); } catch (e) { return ['madrid', 'valencia', 'malaga', 'alicante']; } })();
const LIB = f => fs.readFileSync('update/' + f, 'utf8') + `;\n(()=>{const cs=${JSON.stringify(CITY_KEYS)};const P=window.__PT,H=window.__HF;for(const T of [P&&P.ID,P&&P.YE,P&&P.TP,H&&H.CFG&&H.CFG.PROV])if(T)for(const k of Object.keys(T))if(!cs.includes(k))delete T[k]})();\n'${f} listo · ciudades: ${CITY_KEYS.join(',')}'`;
// photo links for the dashboard (Idealista and yaencontre block curl, so photos come from the browser): m/photos_iy.json = {key: [url, ...]}
const keyOf = u => { let m = String(u || '').match(/idealista\.com\/inmueble\/(\d+)/); if (m) return 'i' + m[1]; m = String(u || '').match(/yaencontre\.com.*inmueble-\d+-(\d+)/); return m ? 'y' + m[1] : null; };
const savePh = pairs => { const f = 'm/photos_iy.json'; let P = {}; try { P = JSON.parse(read(f) || '{}'); } catch (e) {} let k = 0;
  for (const [key, m] of pairs) if (key && m && m.length) { P[key] = m.slice(0, 8); k++; } if (k) fs.writeFileSync(f, JSON.stringify(P)); return k; };

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    executablePath: process.env.HF_CHROME || '/usr/bin/chromium', headless: false, locale: 'es-ES', timezoneId: 'Europe/Madrid',
    viewport: { width: 1280, height: 800 }, // the virtual screen counts as "hidden": without these flags Chrome runs page timers only once a minute
    args: ['--disable-blink-features=AutomationControlled', '--disable-dev-shm-usage', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=IntensiveWakeUpThrottling,CalculateNativeWinOcclusion'],
    ignoreDefaultArgs: ['--enable-automation'],
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('dialog', d => d.dismiss().catch(() => {}));
  const open = async (url, wait = 4000) => {
    for (let t = 0; t < 3; t++) {
      try { await page.goto(url, { timeout: 60000, waitUntil: 'domcontentloaded' }); await sleep(wait);
        // Idealista / Cloudflare: the automatic check («Un momento…») clears itself; wait for it, never click anything.
        for (let i = 0; i < 12 && /un momento|just a moment|attention required/i.test(await page.title()); i++) await sleep(5000);
        const title = await page.title();
        if (/attention required|blocked|un momento|just a moment/i.test(title)) throw new Error('blocked: ' + title);
        return title;
      } catch (e) { log('open', url, 'try', t + 1, e.message.slice(0, 120));
        // 28 Dec: yaencontre's Cloudflare kept blocking our profile (403) while a fresh profile got in. Clearing that site's cookies,
        // cache and storage, but NOT its localStorage (it holds hf_state, the ads already seen), lets it in again.
        if (t === 0 && /blocked/.test(e.message)) { const h = new URL(url).hostname, d = h.replace(/^www\./, '');
          try { const cdp = await ctx.newCDPSession(page);
            for (const o of ['https://' + h, 'https://' + d]) await cdp.send('Storage.clearDataForOrigin', { origin: o, storageTypes: 'cookies,indexeddb,service_workers,cache_storage,file_systems,websql,shader_cache' });
            await cdp.send('Network.clearBrowserCache'); await cdp.detach();
            await ctx.clearCookies({ domain: new RegExp('(^|\\.)' + d.replace(/\./g, '\\.') + '$') }); log('open', 'datos de', d, 'borrados (menos localStorage)'); } catch (x) { log('open', 'no se pudieron borrar los datos', x.message.slice(0, 80)); } }
        await sleep(15000 * (t + 1)); }
    }
    throw new Error('could not open ' + url);
  };
  // curl from node, for pages the browser cannot open (Todopisos): {status, url, t}
  await page.exposeFunction('__curl', url => new Promise(ok => require('child_process').execFile('curl', ['-s', '-L', '--compressed', '--max-time', '30',
    '-A', 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', '-H', 'Accept-Language: es-ES,es;q=0.9',
    '-w', '\n@@%{http_code} %{url_effective}', url], { maxBuffer: 16 << 20 }, (e, so) => { if (e && !so) return ok(null);
    const k = so.lastIndexOf('\n@@'), [st, u] = so.slice(k + 3).split(' '); ok({ status: +st, url: u, t: so.slice(0, k) }); })));
  const NEWP = []; // listings collected on Idealista / yaencontre / Todopisos (instead of window.name, which Chrome clears between sites)

  // seed the portal state the first time this browser profile sees a portal, from what the dashboard already has
  const seedState = async portal => {
    const S = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('hf_state') || '{}'); } catch (e) { return {}; } });
    if (S[portal]) return 'kept';
    const kl = read('m/k_live.txt').split('\n').filter(Boolean).map(l => l.split('|'));
    if (portal === 'idealista') {
      const ids = new Set(kl.filter(f => f[31] === 'i').map(f => String(parseInt(f[1], 36))));
      read('state/id_check.txt').split(',').filter(Boolean).forEach(s => ids.add(String(parseInt(s.slice(0, -2), 36))));
      S.idealista = { max: Math.max(0, ...[...ids].map(Number)), seen: [...ids] };
    } else if (portal === 'todopisos') {
      const seen = JSON.parse(read('seen_ids.json') || '{}').todopisos || [];
      const ids = new Set([...seen.map(String), ...kl.filter(f => f[31] === 't').map(f => String(parseInt(f[1], 36)))]);
      S.todopisos = { max: Math.max(0, ...[...ids].map(Number)), seen: [...ids].slice(-6000) };
    } else return 'none (first run only records)';
    await page.evaluate(s => localStorage.setItem('hf_state', JSON.stringify(s)), S);
    return `seeded ${S[portal].seen.length} ids, max ${S[portal].max}`;
  };

  // 28 Dec: Idealista blocks the home connection itself (a fresh browser profile is blocked too) after too many visits.
  // So: (1) when it blocks, no visit at all for a full day or more (state ~/hf-runner/idealista_state.json, outside the repo);
  // (2) every day at most ~35 results pages of Madrid (30 ads each), rotating, so every Madrid ad is seen in the results every
  // ~3 days; (3) only ads not seen in the results for 7 days are opened one by one, at most 15 a day.
  const IDS_F = path.join(path.dirname(PROFILE), 'idealista_state.json');
  const IDS = (() => { try { return JSON.parse(fs.readFileSync(IDS_F, 'utf8')); } catch (e) { return {}; } })();
  IDS.seen = IDS.seen || {}; IDS.cursor = IDS.cursor || 1;
  const saveIDS = () => fs.writeFileSync(IDS_F, JSON.stringify(IDS));
  const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  // 29 Dec: yaencontre's Cloudflare does the same (blocked again after clearing its data) → same pause, own state file
  const YES_F = path.join(path.dirname(PROFILE), 'yaencontre_state.json');
  const YES = (() => { try { return JSON.parse(fs.readFileSync(YES_F, 'utf8')); } catch (e) { return {}; } })();
  const PZ = { idealista: [IDS, IDS_F], yaencontre: [YES, YES_F] };
  const isPaused = p => PZ[p] && PZ[p][0].pauseUntil && TODAY < PZ[p][0].pauseUntil;
  const pauseOf = p => PZ[p][0].pauseUntil;
  const pausePortal = (p, why) => { const [S, F] = PZ[p];
    if (p === 'idealista') { problem(`idealista: bloqueó al Pi (${why}); se vuelve a intentar en la siguiente pasada (sin pausa, decisión de Marcelo).`); return; } S.blocks = [...(S.blocks || []).filter(d => d >= addDays(TODAY, -14)), TODAY];
    S.pauseUntil = addDays(TODAY, S.blocks.length >= 3 ? 3 : 2); S.why = why; fs.writeFileSync(F, JSON.stringify(S));
    problem(`${p}: bloqueó al Pi (${why}). Se deja descansar sin ninguna visita hasta el ${S.pauseUntil}, porque insistir alarga el bloqueo; sus anuncios siguen en el dashboard.`); };
  const idPaused = () => isPaused('idealista');
  const idPause = why => { IDS.blocks = [...(IDS.blocks || []).filter(d => d >= addDays(TODAY, -14)), TODAY];
    IDS.pauseUntil = addDays(TODAY, IDS.blocks.length >= 3 ? 3 : 2); IDS.why = why; saveIDS();
    problem(`idealista: bloqueó al Pi (${why}). Se deja descansar sin ninguna visita hasta el ${IDS.pauseUntil}, porque insistir alarga el bloqueo; sus anuncios siguen en el dashboard.`); };
  const step = async (name, min, fn) => {
    if (!ONLY.includes(name)) return;
    const s = Date.now(); log('==', name);
    try { SUM.steps[name] = { ok: true, ...(await withTimeout(fn(), min, name)) }; }
    catch (e) { SUM.steps[name] = { ok: false, err: e.message.slice(0, 200) }; problem(`Pi: el paso ${name} falló (${e.message.slice(0, 120)}); se sigue con el resto.`); }
    SUM.steps[name].min = +((Date.now() - s) / 6e4).toFixed(1); log('==', name, 'done', JSON.stringify(SUM.steps[name]).slice(0, 300));
  };

  // 1. Fotocasa availability + price
  await step('fc_check', 25, async () => {
    await open('https://www.fotocasa.es/es/');
    log(await page.evaluate(LIB('browser_lib.js')));
    const r = await page.evaluate(l => __HF.check(l), read('state/fc_check.txt'));
    fs.writeFileSync('state/fc_out.json', JSON.stringify(r)); apply('fc_check', 'state/fc_out.json');
    return { dead: r.dead.split(',').filter(Boolean).length, changed: r.ch.split(',').filter(Boolean).length };
  });

  // 2. New listings on Idealista, yaencontre, Todopisos
  for (const [portal, url, min, wait] of [['idealista', 'https://www.idealista.com/', 75, 8000], ['yaencontre', 'https://www.yaencontre.com/', 60, 4000], ['todopisos', 'https://www.todopisos.es/', 40, 4000]]) {
    await step(portal, min, async () => {
      if (isPaused(portal)) return { paused: pauseOf(portal), skipped: 'en pausa hasta ' + pauseOf(portal) };
      if (portal === 'todopisos') {   // 27 Dec: Cloudflare stops the browser on todopisos.es («Un momento…») but lets curl through:
        // run the same reader on the Pi's own page and fetch every Todopisos page with curl from node
        await page.goto('http://127.0.0.1:8090/health', { timeout: 30000 });
        log(await page.evaluate(LIB('portals_lib.js')));
        await page.evaluate(() => { window.__GET = async (u, tries = 4) => { for (let t = 0; t < tries; t++) {
          const r = await window.__curl(new URL(u, 'https://www.todopisos.es').href).catch(() => null);
          if (r && (r.status === 404 || r.status === 410)) return { gone: 1, status: r.status }; if (r && r.status === 200) return { t: r.t, url: r.url };
          await new Promise(z => setTimeout(z, 3000 + t * 3000)); } return null; }; });
      } else {
        try { await open(url, wait); } catch (e) { if (!PZ[portal]) throw e; pausePortal(portal, 'no se pudo abrir la web'); return { paused: pauseOf(portal), listed: 0 }; }
        log(await page.evaluate(LIB('portals_lib.js')));
        // 29 Dec (Marcelo): new ads are opened one by one, slowly, like a person: 15–40 s between requests
        await page.evaluate(() => { window.__PACE = [15000, 40000]; });
      }
      const seed = await seedState(portal); log(portal, 'state', seed);
      const out = await page.evaluate(p => __PT.run(p), portal);
      const nw = await page.evaluate(() => __PT.NEW || []);
      NEWP.push(...nw); fs.writeFileSync(`state/pi_new_${portal}.json`, JSON.stringify(nw));
      savePh(nw.map(n => [keyOf(n.url), (n.media || []).filter(u => /^https?:/.test(u))]));
      if (PZ[portal] && !out.listed) pausePortal(portal, 'la búsqueda de anuncios nuevos no pudo abrirse');
      return { seed, listed: out.listed, new: out.new, why: out.why, paused: isPaused(portal) ? pauseOf(portal) : undefined };
    });
  }

  // 2b. (29 Dec) New Idealista ads from Idealista's alert emails. pi/tasks/idmail.md (Claude + Gmail) reads each alert email,
  // appends its ads to ~/hf-runner/inbox/idealista.jsonl and deletes the email. Here each new ad is opened once, slowly
  // (30–60 s apart), read like the daily search does, filtered with the same criteria and handed to fc_new for the import.
  // An ad that cannot be read stays in the queue (3 tries, at most 3 days); ~/hf-runner/inbox/done.json remembers the rest.
  const IDMAIL = ONLY.includes('idmail');
  await step('idmail', 120, async () => {
    const Q = path.join(path.dirname(PROFILE), 'inbox'), qf = path.join(Q, 'idealista.jsonl'), df = path.join(Q, 'done.json');
    fs.mkdirSync(Q, { recursive: true });
    const done = (() => { try { return JSON.parse(fs.readFileSync(df, 'utf8')); } catch (e) { return {}; } })();
    const saveDone = () => { const old = addDays(TODAY, -90); for (const [k, v] of Object.entries(done)) if ((v.d || '') < old) delete done[k]; fs.writeFileSync(df, JSON.stringify(done)); };
    const known = new Set(read('state/id_check.txt').split(',').filter(Boolean).map(s => String(parseInt(s.slice(0, -2), 36))));
    const q = {}; for (const l of (fs.existsSync(qf) ? fs.readFileSync(qf, 'utf8') : '').split('\n')) { try { const e = JSON.parse(l); if (e && /^\d{6,10}$/.test(String(e.id))) q[e.id] = q[e.id] || e; } catch (x) {} }
    for (const [id, e] of Object.entries(q)) { if (known.has(id) && !done[id]) done[id] = { st: 'ya en el dashboard', d: TODAY };
      if (!done[id] && (e.date || TODAY) < addDays(TODAY, -3)) done[id] = { st: 'no se pudo leer en 3 días', d: TODAY, e }; }
    const todo = Object.keys(q).filter(id => !done[id] || (done[id].st === 'reintentar' && (done[id].n || 0) < 12))
      .sort((a, b) => ((done[a] && done[a].n) || 0) - ((done[b] && done[b].n) || 0)).slice(0, 25);   // fresh ads first, retries last
    if (!todo.length) { saveDone(); return { queue: 0, emails: Object.keys(q).length }; }
    // Marcelo (29 Dec): the email ads are never paused; if Idealista does not open, they simply wait for the next run (30 min)
    try { await open('https://www.idealista.com/', 8000); } catch (e) { log('idmail', 'Idealista no abrió; los anuncios esperan a la siguiente pasada'); saveDone(); return { queue: todo.length, failed: todo.length, stop: 'Idealista no abrió' }; }
    log(await page.evaluate(LIB('portals_lib.js'))); await page.evaluate(() => { window.__PACE = [30000, 60000]; });
    let added = 0, no = 0, fail = 0, inRow = 0;
    for (const id of todo) {
      const n = await page.evaluate(id => __PT.idealistaOne(+id, 'madrid').catch(() => null), id).catch(() => null);
      if (!n) { fail++; done[id] = { st: 'reintentar', n: ((done[id] && done[id].n) || 0) + 1, d: TODAY }; log('idmail', id, 'no se pudo leer; se reintenta más tarde');
        if (++inRow >= 2) break; continue; }   // one bad ad must not hold up the others; two in a row = Idealista is slowing us down
      inRow = 0;
      const ok = await page.evaluate(n => { __PT.why = {}; return __PT.keep(n) ? '' : Object.keys(__PT.why).join(', ') || 'no cumple'; }, n);
      if (ok) { no++; done[id] = { st: 'descartada: ' + ok, d: TODAY }; log('idmail', id, 'descartada:', ok); continue; }
      n.im = await page.evaluate(n => __PT.imf((n.media || []).slice(0, 10)).catch(() => []), n);
      NEWP.push(n); added++; done[id] = { st: 'nueva', d: TODAY }; log('idmail', id, 'nueva:', n.p, '€', n.m2, 'm²', n.mun || '');
    }
    // remember them in the daily search's state, so it does not open them again
    await page.evaluate(ids => { try { const S = JSON.parse(localStorage.getItem('hf_state') || '{}'); const st = S.idealista || { seen: [] };
      st.seen = [...new Set([...(st.seen || []).map(String), ...ids])].slice(-6000); S.idealista = st; localStorage.setItem('hf_state', JSON.stringify(S)); } catch (e) {} }, todo.filter(id => done[id] && done[id].st !== 'reintentar'));
    saveDone(); if (added) fs.writeFileSync('state/pi_new_idealista_mail.json', JSON.stringify(NEWP.filter(n => n.src === 'i')));
    return { queue: todo.length, added, discarded: no, failed: fail };
  });
  if (IDMAIL && !NEWP.length) ONLY.splice(ONLY.indexOf('fc_new'), 1);   // nothing to import: skip the Fotocasa page

  // 3. New Fotocasa listings + import the others + metrics + taste → k_live rows
  await step('fc_new', 45, async () => {
    if (!ONLY.includes('fc_check')) { await open('https://www.fotocasa.es/es/'); log(await page.evaluate(LIB('browser_lib.js'))); }
    else if (!/fotocasa/.test(page.url())) { await open('https://www.fotocasa.es/es/'); log(await page.evaluate(LIB('browser_lib.js'))); }
    if (!ONLY.includes('idealista') && !IDMAIL) for (const p of ['idealista', 'yaencontre', 'todopisos']) { const f = `state/pi_new_${p}.json`; if (fs.existsSync(f) && !NEWP.some(n => n.src === p[0])) NEWP.push(...JSON.parse(read(f) || '[]')); }
    const known = read('state/fc_check.txt').split(',').filter(Boolean).map(s => String(parseInt(s.slice(0, -2), 36)));
    await page.evaluate(k => { __HF.known = new Set([...(__HF.known || []), ...k]); }, known);
    const seen = (JSON.parse(read('seen_ids.json') || '{}').fotocasa || []).join(',');
    const fn = IDMAIL ? { candidates: 0, checked: 0 } : await page.evaluate(s => __HF.findNew(s, 3), seen);   // email runs: no Fotocasa search
    await page.evaluate(n => { window.name = JSON.stringify({ NEW: n }); }, NEWP);
    const imp = await page.evaluate(() => __HF.importNew());
    const met = await page.evaluate(() => __HF.metrics());
    await page.evaluate(() => __HF.taste());
    const enc = await page.evaluate(d => __HF.encode(d), TODAY);
    const rows = await page.evaluate(() => (__HF.rows || []).join('\n'));
    const checked = await page.evaluate(() => (__HF.checked || []).join(','));   // empty in email runs (no Fotocasa search)
    let saved = '';
    if (rows) { fs.writeFileSync('state/new_rows.txt', rows); saved = apply('new_rows', 'state/new_rows.txt'); }
    if (checked) { fs.writeFileSync('state/seen_today.txt', checked); apply('seen', 'state/seen_today.txt'); }
    return { fotocasa: fn.candidates, checked: fn.checked, imported: imp, metrics: met, rows: enc.n, saved };
  });

  // 4–5. Availability + price of listings already in the dashboard (Idealista, yaencontre, Todopisos).
  // The lists are Madrid first (build_uni.js). Phase 1 (morning) goes fast until the portal slows us down and saves the rest in
  // state/<x>_rest.txt; phase 2 (the rest of the day) goes through the rest slowly, like a person: small batches, long random
  // pauses, and when the portal slows down it waits 15–20 min and goes on, until everything is checked or 21:30.
  const H = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 1000003; return h; };
  const jitter = (a, b) => a + Math.random() * (b - a);
  const madridNow = () => new Date().toLocaleTimeString('sv-SE', { timeZone: 'Europe/Madrid', hour12: false }).slice(0, 5);
  const applyPart = (kind, dead, ch) => { if (!dead.length && !ch.length) return; const o = { dead: dead.join(','), ch: ch.join(','), h: H(dead.join(',') + '|' + ch.join(',')) };
    fs.writeFileSync(`state/${kind}_part.json`, JSON.stringify(o)); apply(kind, `state/${kind}_part.json`); };
  const CK = {
    idealista: { kind: 'id_check', url: 'https://www.idealista.com/', wait: 8000, lib: 'portals_lib.js', run: (l, c) => __PT.check('idealista', l, c), fails: () => __PT.failIds || [] },
    yaencontre: { kind: 'ye_check', url: 'https://www.yaencontre.com/', wait: 4000, lib: 'portals_lib.js', run: (l, c) => __PT.check('yaencontre', l, c), fails: () => __PT.failIds || [] },
    todopisos: { kind: 'tp_check', url: 'https://www.todopisos.es/', wait: 4000, lib: 'tp_lib.js', run: (l, c) => __TP.check(l, c), fails: () => (__TP.out && __TP.out.fail) || [] },
  };
  const checkList = async (portal, items, o) => {
    const P = CK[portal]; const dead = [], ch = [], failed = []; let i = 0, troubles = 0, batchWaits = 0, stop = '';
    const prep = async () => { for (let t = 0; ; t++) { try { await open(P.url, P.wait); await page.evaluate(LIB(P.lib)); return; }
      catch (e) { if (!o.slow || t >= 3) throw e; const w = jitter(40, 60); log(o.name, `no se pudo abrir ${P.url}: espero ${w.toFixed(0)} min`); await sleep(w * 6e4); } } };
    await prep();
    while (i < items.length) {
      if (o.slow && pastLimit()) { stop = 'hora límite ' + LIMIT_TXT; break; }
      const part = items.slice(i, i + o.size); let r = null, fl = [];
      try { r = await withTimeout(page.evaluate(([l, c, src]) => (0, eval)(src)(l, c), [part.join(','), o.conc, P.run.toString()]), o.batchMin, 'lote');
        fl = await page.evaluate(src => (0, eval)(src)(), P.fails.toString()); } catch (e) { r = null; }
      // the same batch failing again after 2 waits = broken ads, not the portal slowing down: keep the result and go on
      const bad = (!r || r.fail > part.length / 2) && !(r && o.slow && batchWaits >= 2);
      if (bad) { batchWaits++;
        if (!o.slow) { stop = r ? `${r.fail} de ${part.length} fallaron en un lote` : `un lote tardó más de ${o.batchMin} min`; break; }
        if (++troubles > 10) { stop = 'el portal siguió frenando tras 10 esperas'; break; }
        const w = jitter(15, 20); log(o.name, `portal frena (${r ? r.fail + ' fallos' : 'lento'}): espero ${w.toFixed(0)} min (${troubles}/10)`);
        await sleep(w * 6e4); await prep(); continue;
      }
      const d = r.dead.split(',').filter(Boolean), c = r.ch.split(',').filter(Boolean); dead.push(...d); ch.push(...c); applyPart(P.kind, d, c);
      if (portal !== 'todopisos') { const ph = await page.evaluate(() => { const p = (window.__PT && __PT.ph) || {}; if (window.__PT) __PT.ph = {}; return p; }).catch(() => ({})); savePh(Object.entries(ph)); }
      const fset = new Set(fl.map(String)); part.forEach(it => { if (fset.has(it.slice(0, -2))) failed.push(it); });
      i += part.length; batchWaits = 0; log(o.name, `${i}/${items.length}`, 'muertos', dead.length, 'precio', ch.length, 'fallos', failed.length);
      if (i < items.length) await sleep(o.slow ? jitter(90, 180) * 1000 : o.pause * 1000);
    }
    return { dead: dead.length, changed: ch.length, failed, rest: items.slice(i), checked: i, of: items.length, stop };
  };
  // Idealista results-page pass (27 Dec): 30 ads per request instead of 1, Madrid first, within a time budget. Every ad seen in the
  // results is alive and gets its price; the ads NOT seen are returned to be opened one by one (withdrawn, or outside the search).
  // 28 Dec: when Idealista blocks us from the very first page, waiting 6 min and retrying again and again only keeps the block on
  // (27–28 Dec: blocked all day). So before the first page succeeds we try only o.first times, with long rests (o.rest minutes);
  // the 40 min budget starts at the first good page. blocked:true = never got in (the caller then skips the one-by-one checks).
  const idListPass = async (items, budgetMin, o = {}) => {
    const first = o.first || 2, restW = o.rest || [6, 9];
    await open('https://www.idealista.com/', 8000).catch(() => {}); await page.evaluate(LIB('portals_lib.js')).catch(() => {});
    let end = Date.now() + budgetMin * 6e4, req = 0, waits = 0, stop = '', got = false, tries = 0; const P = {}, cities = {};
    for (const c of o.cities || ['madrid', 'valencia', 'malaga', 'alicante']) {
      const C = cities[c] = { pages: 0, ads: 0, done: false, from: o.start || 1 }; let prev = null, n = 0;
      for (let pg = o.start || 1; pg <= 120; pg++) {
        if (got && Date.now() > end) { stop = 'tiempo agotado'; break; }
        if (o.maxPages && n >= o.maxPages) break;
        const r = await page.evaluate(([c, pg]) => __PT.idPage(c, pg), [c, pg]).catch(() => null); req++;
        if ((!r || r.blocked) && !got) {
          if (++tries >= first || (o.slow && pastLimit())) { stop = `bloqueado desde la primera página (${tries} intentos)`; break; }
          const w = jitter(restW[0], restW[1]); log('id_list', `bloqueado desde el principio: descanso ${w.toFixed(0)} min (${tries}/${first})`); await sleep(w * 6e4);
          await open('https://www.idealista.com/', 8000).catch(() => {}); await page.evaluate(LIB('portals_lib.js')).catch(() => {}); pg--; continue; }
        if ((!r || r.blocked) && o.noWait) { stop = `frenó en la página ${pg}`; break; }
        if (!r || r.blocked) { if (++waits > 6) { stop = 'el portal siguió frenando'; break; }
          const w = jitter(5, 8); log('id_list', c, 'página', pg, `bloqueada: espero ${w.toFixed(0)} min (${waits}/6)`); await sleep(w * 6e4);
          await open('https://www.idealista.com/', 8000).catch(() => {}); await page.evaluate(LIB('portals_lib.js')).catch(() => {}); pg--; continue; }
        if (!got) { got = true; end = Date.now() + budgetMin * 6e4; }
        if (!r.items.length || r.items[0][0] === prev) { C.done = true; break; }
        prev = r.items[0][0]; r.items.forEach(([id, p]) => { P[id] = p; }); C.pages = pg; n++; C.ads += r.items.length; if (r.total) C.total = r.total;
        if (r.items.length < 30) { C.done = true; break; }
        if (pg % 10 === 0) log('id_list', c, 'página', pg, '·', C.ads, 'anuncios', C.total ? 'de ' + C.total : '');
        await sleep((req % 20 === 0 ? jitter(60, 90) : jitter(3, 6)) * 1000);
      }
      if (stop) break;
    }
    const ch = [], rest = []; let inList = 0;
    for (const it of items) { const k = it.slice(0, -2), cc = it.slice(-2), p = P[String(parseInt(k, 36))];
      if (p == null) { rest.push(it); continue; } inList++;
      if ((p % 1296).toString(36).padStart(2, '0') !== cc) ch.push(k + ':' + p.toString(36)); }
    applyPart('id_check', [], ch);
    log('id_list', JSON.stringify(cities), stop ? '· ' + stop : '', '· in the results', inList, 'of', items.length, '· price changes', ch.length, '· to open one by one', rest.length);
    return { listed: Object.keys(P).length, inList, changed: ch.length, rest, cities, stop: stop || undefined, blocked: !got, seen: Object.keys(P) };
  };
  // Todopisos: checked straight from node, one ad at a time (the browser asked 4 at a time and was slowed down; withdrawn ads answer 410)
  const UA = 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const tpOne = async id => {
    // curl, not node's fetch: Cloudflare answers node's fetch with "Just a moment..." but lets curl through
    const out = await new Promise((ok, ko) => require('child_process').execFile('curl', ['-s', '-L', '--max-time', '30', '-A', UA, '-H', 'Accept-Language: es-ES,es;q=0.9', '-w', '\n@@%{http_code} %{url_effective}', 'https://www.todopisos.es/inmueble/' + id],
      { maxBuffer: 8 << 20 }, (e, so) => e ? ko(e) : ok(so)));
    const k = out.lastIndexOf('\n@@'), [st, url] = out.slice(k + 3).split(' '), h = out.slice(0, k);
    if (st === '410' || st === '404') return { g: 1 };
    if (st !== '200') throw new Error('status ' + st);
    if (!url.includes('/inmueble/')) return { g: 1 };
    if (!/block-caracteristicas/.test(h)) { if (/no est[aá] disponible|ya no existe|ha sido retirado|vendido/i.test(h)) return { g: 1 }; throw new Error('empty page'); }
    const m = h.match(/<title>[^<]*?por ([\d.]+)\s*€/); return { p: m ? +m[1].replace(/\./g, '') : null };
  };
  const tpCheck = async (items, o) => {
    const dead = [], ch = [], failed = []; let pd = [], pc = [], i = 0, inRow = 0, waits = 0, stop = '';
    const flush = () => { applyPart('tp_check', pd, pc); pd = []; pc = []; };
    while (i < items.length) {
      if (o.slow && pastLimit()) { stop = 'hora límite ' + LIMIT_TXT; break; }
      if (o.until && Date.now() > o.until) { stop = `tiempo agotado (${i}/${items.length} comprobados)`; break; }
      const it = items[i], b = it.slice(0, -2), cc = it.slice(-2); let x = null;
      for (let t = 0; t < 3 && !x; t++) { try { x = await tpOne(parseInt(b, 36)); } catch (e) { await sleep((t + 1) * 5000); } }
      i++;
      if (!x) { failed.push(it); if (++inRow >= 5) {
          i -= inRow; failed.splice(-inRow); inRow = 0; flush();
          if (!o.slow) { stop = 'el portal frena'; break; }
          if (++waits > 10) { stop = 'el portal siguió frenando tras 10 esperas'; break; }
          const w = jitter(15, 20); log(o.name, `portal frena: espero ${w.toFixed(0)} min (${waits}/10)`); await sleep(w * 6e4); }
        continue; }
      inRow = 0;
      if (x.g) { dead.push(b); pd.push(b); } else if (x.p && (x.p % 1296).toString(36).padStart(2, '0') !== cc) { const c = b + ':' + x.p.toString(36); ch.push(c); pc.push(c); }
      if (i % 50 === 0) { flush(); log(o.name, `${i}/${items.length}`, 'muertos', dead.length, 'precio', ch.length, 'fallos', failed.length); }
      await sleep((o.slow ? jitter(4, 8) : jitter(1.5, 3)) * 1000);
    }
    flush();
    return { dead: dead.length, changed: ch.length, failed, rest: items.slice(i), checked: i, of: items.length, stop };
  };
  const NM = JSON.parse(read('state/check_madrid.json') || '{}');
  const restFile = p => `state/${CK[p].kind.slice(0, 2)}_rest.txt`;
  // 29 Dec (Marcelo): ads already in the dashboard are checked in bulk from the results pages, never opened one by one.
  // Each day at most 35 results pages per portal (20–45 s apart), continuing where the last day stopped; a full round over all
  // Madrid pages takes a few days. An ad seen in the results is alive (and its price is read there). An ad that was seen before
  // but has not appeared in the last two full rounds is taken as withdrawn. Ads never seen in the results are only counted.
  const BULK = {
    idealista: { kind: 'id_check', home: 'https://www.idealista.com/', segs: ['madrid'], key: id => (+id).toString(36) },
    yaencontre: { kind: 'ye_check', home: 'https://www.yaencontre.com/', segs: ['casas', 'pisos'], key: ref => String(ref).split('-').map(v => (+v).toString(36)).join('-') },
  };
  const bulkDaily = async (portal, items, maxPages = +process.env.HF_BULK_PAGES || 35) => {
    fs.writeFileSync(restFile(portal), '');   // nothing is left for the afternoon: no more visits today
    if (isPaused(portal)) return { paused: pauseOf(portal), skipped: 'en pausa hasta ' + pauseOf(portal), rest: 0, of: items.length };
    const B = BULK[portal], [S, F] = PZ[portal], save = () => fs.writeFileSync(F, JSON.stringify(S));
    S.seen = S.seen || {}; S.first = S.first || {}; S.cycles = S.cycles || []; S.cycStart = S.cycStart || TODAY;
    if (!S.cur || S.cur.s >= B.segs.length) S.cur = { s: 0, pg: 1 };
    try { await open(B.home, 8000); } catch (e) { pausePortal(portal, 'no se pudo abrir la web'); return { paused: pauseOf(portal), checked: 0, of: items.length, rest: 0 }; }
    log(await page.evaluate(LIB('portals_lib.js'))); await page.evaluate(() => { window.__PACE = [20000, 45000]; });
    const P = {}, from = `${B.segs[S.cur.s]} ${S.cur.pg}`; let n = 0, got = false, stop = '', wrapped = false;
    const next = () => { S.cur = { s: S.cur.s + 1, pg: 1 }; if (S.cur.s >= B.segs.length) { S.cur = { s: 0, pg: 1 }; wrapped = true; } };
    while (n < maxPages && !wrapped) {
      const seg = B.segs[S.cur.s], pg = S.cur.pg;
      const r = await page.evaluate(([p, seg, pg]) => p === 'idealista' ? __PT.idPage(seg, pg) : __PT.yePage('madrid', seg, pg), [portal, seg, pg]).catch(() => null);
      n++;
      if (!r || r.blocked) { stop = got ? `frenó en ${seg} página ${pg}` : 'bloqueó la primera página de resultados'; break; }
      got = true;
      if (!r.items.length || P[B.key(r.items[0][0])] != null || pg >= 150) { next(); continue; }   // past the last page of this segment
      r.items.forEach(([id, p]) => { P[B.key(id)] = p; }); S.cur.pg++;
      if (n % 10 === 0) log(portal, 'resultados', seg, 'página', pg, '·', Object.keys(P).length, 'anuncios');
    }
    if (wrapped) { S.cycles = [...S.cycles, { start: S.cycStart, end: TODAY }].slice(-3); S.cycStart = addDays(TODAY, 1); }
    if (stop) pausePortal(portal, stop);
    // compare with the dashboard
    const keep = new Set(), ch = [], dead = []; let inRes = 0, unseen = 0;
    const c2 = S.cycles.length >= 2 ? S.cycles[S.cycles.length - 2].start : null;
    for (const it of items) { const k = it.slice(0, -2), cc = it.slice(-2); keep.add(k); S.first[k] = S.first[k] || TODAY;
      const p = P[k];
      if (p != null) { inRes++; S.seen[k] = TODAY; if (p && (p % 1296).toString(36).padStart(2, '0') !== cc) ch.push(k + ':' + p.toString(36)); continue; }
      if (c2 && S.first[k] < c2) { if (!S.seen[k]) unseen++; else if (S.seen[k] < c2) dead.push(k); } }
    for (const o of [S.seen, S.first]) for (const k of Object.keys(o)) if (!keep.has(k)) delete o[k];
    save(); applyPart(B.kind, dead, ch);
    const seen7 = items.filter(it => (S.seen[it.slice(0, -2)] || '') >= addDays(TODAY, -7)).length;
    log(B.kind, `resultados desde ${from} · ${n} páginas · ${Object.keys(P).length} anuncios · del dashboard ${inRes} · precio ${ch.length} · retirados ${dead.length} · nunca vistos ${unseen} · vistos en 7 días ${seen7}/${items.length} · vueltas completas ${S.cycles.length}${stop ? ' · ' + stop : ''}`);
    return { checked: inRes, of: items.length, dead: dead.length, changed: ch.length, rest: 0, madridDone: true, seen7, unseen, pages: n, from,
      paused: isPaused(portal) ? pauseOf(portal) : undefined, stop: stop || undefined };
  };
  // phase 1: fast, Madrid first; whatever is left goes to the rest file for phase 2
  for (const [portal, min, o] of [['idealista', 50, {}], ['yaencontre', 50, {}], ['todopisos', 60, { until: Date.now() + 50 * 6e4 }]]) {
    const name = CK[portal].kind;
    await step(name, min, async () => {
      let items = read(`state/${name}.txt`).split(',').filter(Boolean); if (!items.length) { fs.writeFileSync(restFile(portal), ''); return { skipped: 'empty list' }; }
      if (portal === 'todopisos') o.until = Date.now() + 50 * 6e4;
      let L = null, m0 = name === 'id_check' ? NM.i : name === 'ye_check' ? NM.y : null;
      if (BULK[portal]) return bulkDaily(portal, items);
      if (isPaused(portal)) { fs.writeFileSync(restFile(portal), ''); return { paused: pauseOf(portal), skipped: 'en pausa hasta ' + pauseOf(portal), rest: 0, of: items.length }; }
      let r;
      try { r = portal === 'todopisos' ? await tpCheck(items, { ...o, name }) : await checkList(portal, items, { ...o, name }); }
      catch (e) { if (!PZ[portal] || !/could not open/.test(e.message)) throw e; pausePortal(portal, 'no se pudo abrir la web'); fs.writeFileSync(restFile(portal), ''); return { paused: pauseOf(portal), checked: 0, of: items.length, rest: 0 }; }
      if (PZ[portal] && !r.checked && r.rest.length) { pausePortal(portal, 'no dejó comprobar ningún anuncio'); fs.writeFileSync(restFile(portal), ''); return { paused: pauseOf(portal), checked: 0, of: items.length, rest: 0, stop: r.stop }; }
      fs.writeFileSync(restFile(portal), [...r.failed, ...r.rest].join(','));
      const m = m0; const madridDone = m == null || r.checked >= m;
      if (!madridDone) problem(`${portal}: esta mañana no dio tiempo a comprobar todo Madrid (${r.checked}/${m}${L ? ` anuncios que no salían en los resultados; ${L.inList} sí salían y quedan comprobados` : ''}); se sigue durante el día.`);
      return { dead: r.dead, changed: r.changed + (L ? L.changed : 0), checked: r.checked + (L ? L.inList : 0), of: r.of + (L ? L.inList : 0), failed: r.failed.length, rest: r.rest.length + r.failed.length, madridDone, stop: r.stop || undefined, list: L ? { listed: L.listed, inList: L.inList, changed: L.changed, cities: L.cities } : undefined };
    });
  }
  // phase 2: slow, like a person, until everything is checked (or 21:30)
  for (const portal of ['idealista', 'yaencontre', 'todopisos']) {
    const name = CK[portal].kind.slice(0, 2) + '_rest';
    await step(name, 900, async () => {
      let items = read(restFile(portal)).split(',').filter(Boolean); if (!items.length) return { skipped: 'nothing left' };
      if (isPaused(portal)) return { skipped: 'en pausa hasta ' + pauseOf(portal), left: 0 };
      const L = null;
      let r;
      try { r = portal === 'todopisos' ? await tpCheck(items, { slow: true, name }) : await checkList(portal, items, { size: 10, conc: 1, batchMin: 6, slow: true, name }); }
      catch (e) { if (!PZ[portal] || !/could not open/.test(e.message)) throw e; pausePortal(portal, 'no se pudo abrir la web en todo el día'); fs.writeFileSync(restFile(portal), ''); return { checked: 0, left: 0, paused: pauseOf(portal) }; }
      fs.writeFileSync(restFile(portal), r.rest.join(','));
      if (r.rest.length) problem(`${portal}: quedaron ${r.rest.length} de ${r.of} anuncios sin comprobar hoy (${r.stop}).`);
      if (L) log(name, 'en los resultados', L.inList, '· precio', L.changed);
      return { dead: r.dead, changed: r.changed + (L ? L.changed : 0), checked: r.checked + (L ? L.inList : 0), of: r.of + (L ? L.inList : 0), failed: r.failed.length, left: r.rest.length, stop: r.stop || undefined };
    });
  }

  await ctx.close();
  SUM.minutes = +((Date.now() - t0) / 6e4).toFixed(1);
  fs.writeFileSync(IDMAIL ? 'state/pi_run_mail.json' : PHASE === 2 ? 'state/pi_run2.json' : 'state/pi_run.json', JSON.stringify(SUM, null, 1));
  log('SUMMARY', JSON.stringify(SUM));
  process.exit(0); // pending step/batch timers would otherwise keep node alive for hours
})().catch(e => { console.error('FATAL', e); process.exit(1); });
