// House finder · daily update on the kitchen Pi (v1, 7 Dec 2026).
// Drives the same browser libraries as RUNBOOK.md (update/browser_lib.js, portals_lib.js, tp_lib.js) in a real,
// visible Chromium on a virtual screen (Xvfb), then saves the results with update/apply.js and rebuilds with build_uni.js.
// Run from DATOS (the datos/ folder) via pi/run-update.sh, which starts Xvfb and handles git.
//   node ../pi/update.js [--only=fc_check,idealista,...]
// Steps: fc_check idealista yaencontre todopisos fc_new id_check ye_check tp_check  (default: all, in this order)
// Env: HF_TODAY (YYYY-MM-DD, Madrid), HF_CHROME (/usr/bin/chromium), HF_PROFILE (browser profile dir), DISPLAY.
// Writes: the usual data files (via apply.js), state/pi_run.json (summary), lines in state/update_notes.txt for problems.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const TODAY = process.env.HF_TODAY || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
const ONLY = ((process.argv.find(a => a.startsWith('--only=')) || '').slice(7) || 'fc_check,idealista,yaencontre,todopisos,fc_new,id_check,ye_check,tp_check').split(',');
const PROFILE = process.env.HF_PROFILE || path.join(process.env.HOME, 'hf-runner/profile');
const sleep = t => new Promise(r => setTimeout(r, t));
const t0 = Date.now(); const ts = () => new Date().toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid' });
const log = (...a) => console.log(ts(), ...a);
const SUM = { today: TODAY, steps: {}, problems: [] };
const problem = msg => { SUM.problems.push(msg); fs.appendFileSync('state/update_notes.txt', `${TODAY} | ${msg}\n`); log('PROBLEM', msg); };
const read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
const apply = (kind, file) => { const out = execFileSync('node', ['update/apply.js', kind, file, TODAY], { encoding: 'utf8' }).trim(); log('apply', out); return out; };
const withTimeout = (p, min, what) => Promise.race([p, sleep(min * 6e4).then(() => { throw new Error(`${what}: more than ${min} min`); })]);
const LIB = f => fs.readFileSync('update/' + f, 'utf8');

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
      } catch (e) { log('open', url, 'try', t + 1, e.message.slice(0, 120)); await sleep(15000 * (t + 1)); }
    }
    throw new Error('could not open ' + url);
  };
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
  for (const [portal, url, min, wait] of [['idealista', 'https://www.idealista.com/', 40, 8000], ['yaencontre', 'https://www.yaencontre.com/', 25, 4000], ['todopisos', 'https://www.todopisos.es/', 40, 4000]]) {
    await step(portal, min, async () => {
      await open(url, wait);
      log(await page.evaluate(LIB('portals_lib.js')));
      const seed = await seedState(portal); log(portal, 'state', seed);
      const out = await page.evaluate(p => __PT.run(p), portal);
      const nw = await page.evaluate(() => __PT.NEW || []);
      NEWP.push(...nw); fs.writeFileSync(`state/pi_new_${portal}.json`, JSON.stringify(nw));
      return { seed, listed: out.listed, new: out.new, why: out.why };
    });
  }

  // 3. New Fotocasa listings + import the others + metrics + taste → k_live rows
  await step('fc_new', 45, async () => {
    if (!ONLY.includes('fc_check')) { await open('https://www.fotocasa.es/es/'); log(await page.evaluate(LIB('browser_lib.js'))); }
    else if (!/fotocasa/.test(page.url())) { await open('https://www.fotocasa.es/es/'); log(await page.evaluate(LIB('browser_lib.js'))); }
    if (!ONLY.includes('idealista')) for (const p of ['idealista', 'yaencontre', 'todopisos']) { const f = `state/pi_new_${p}.json`; if (fs.existsSync(f) && !NEWP.some(n => n.src === p[0])) NEWP.push(...JSON.parse(read(f) || '[]')); }
    const known = read('state/fc_check.txt').split(',').filter(Boolean).map(s => String(parseInt(s.slice(0, -2), 36)));
    await page.evaluate(k => { __HF.known = new Set([...(__HF.known || []), ...k]); }, known);
    const seen = (JSON.parse(read('seen_ids.json') || '{}').fotocasa || []).join(',');
    const fn = await page.evaluate(s => __HF.findNew(s, 3), seen);
    await page.evaluate(n => { window.name = JSON.stringify({ NEW: n }); }, NEWP);
    const imp = await page.evaluate(() => __HF.importNew());
    const met = await page.evaluate(() => __HF.metrics());
    await page.evaluate(() => __HF.taste());
    const enc = await page.evaluate(d => __HF.encode(d), TODAY);
    const rows = await page.evaluate(() => __HF.rows.join('\n'));
    const checked = await page.evaluate(() => __HF.checked.join(','));
    let saved = '';
    if (rows) { fs.writeFileSync('state/new_rows.txt', rows); saved = apply('new_rows', 'state/new_rows.txt'); }
    if (checked) { fs.writeFileSync('state/seen_today.txt', checked); apply('seen', 'state/seen_today.txt'); }
    return { fotocasa: fn.candidates, checked: fn.checked, imported: imp, metrics: met, rows: enc.n, saved };
  });

  // 4. Availability + price of Idealista and yaencontre listings already in the dashboard
  // Idealista allows ~60 quick requests and then slows to one a minute, so: small batches, one request at a time, a pause between batches.
  // If a batch is refused or too slow, stop and keep what was checked (the rest stays as it was).
  const H = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 1000003; return h; };
  for (const [name, portal, url, file, min, size] of [['id_check', 'idealista', 'https://www.idealista.com/', 'state/id_check.txt', 45, 20], ['ye_check', 'yaencontre', 'https://www.yaencontre.com/', 'state/ye_check.txt', 25, 10]]) {
    await step(name, min, async () => {
      let items = read(file).split(',').filter(Boolean); if (!items.length) return { skipped: 'empty list' };
      // the portal usually stops us after ~200 (Idealista) / ~30 (yaencontre): start at a different place each day so every ad gets checked within a few days
      const off = (Math.floor(Date.parse(TODAY) / 864e5) * (portal === 'idealista' ? 200 : 30)) % items.length; items = [...items.slice(off), ...items.slice(0, off)];
      await open(url, portal === 'idealista' ? 8000 : 4000);
      await page.evaluate(LIB('portals_lib.js'));
      const dead = [], ch = []; let fail = 0, done = 0, stop = '';
      for (let i = 0; i < items.length; i += size) {
        const part = items.slice(i, i + size);
        let r;
        try { r = await withTimeout(page.evaluate(([p, l]) => __PT.check(p, l, 1), [portal, part.join(',')]), 4, 'lote'); }
        catch (e) { stop = `un lote tardó más de 4 min (${done}/${items.length} comprobados)`; break; }
        dead.push(...r.dead.split(',').filter(Boolean)); ch.push(...r.ch.split(',').filter(Boolean)); fail += r.fail; done += part.length;
        log(name, done + '/' + items.length, 'fail', fail);
        if (r.fail > part.length / 2) { stop = `${r.fail} de ${part.length} fallaron en un lote (${done}/${items.length} comprobados)`; break; }
        if (i + size < items.length) await sleep(60000);
      }
      const out = { dead: dead.join(','), ch: ch.join(','), fail, h: H(dead.join(',') + '|' + ch.join(',')) };
      fs.writeFileSync(`state/${name}_out.json`, JSON.stringify(out)); if (dead.length || ch.length) apply(name, `state/${name}_out.json`);
      // stopping part-way is expected (the portal slows us down; the start rotates daily): only report when almost nothing was checked
      if (stop && done < Math.min(20, items.length)) problem(`${portal}: no se pudieron comprobar los anuncios (${stop}).`); else if (stop) log(name, 'stopped (expected):', stop);
      else if (fail > items.length / 4) problem(`${portal}: ${fail} anuncios no respondieron en la comprobación; se mantienen como estaban.`);
      return { dead: dead.length, changed: ch.length, fail, checked: done, of: items.length, stopped: stop || undefined };
    });
  }

  // 5. Todopisos availability + price
  await step('tp_check', 30, async () => {
    await open('https://www.todopisos.es/');
    log(await page.evaluate(LIB('tp_lib.js')));
    const list = read('state/tp_check.txt');
    const r = await page.evaluate(l => __TP.check(l), list);
    fs.writeFileSync('state/tp_out.json', JSON.stringify(r)); apply('tp_check', 'state/tp_out.json');
    if (r.fail > list.split(',').length / 4) problem(`Todopisos: ${r.fail} de ${list.split(',').length} anuncios no respondieron en la comprobación; se mantienen como estaban.`);
    return { dead: r.dead.split(',').filter(Boolean).length, changed: r.ch.split(',').filter(Boolean).length, fail: r.fail };
  });

  await ctx.close();
  SUM.minutes = +((Date.now() - t0) / 6e4).toFixed(1);
  fs.writeFileSync('state/pi_run.json', JSON.stringify(SUM, null, 1));
  log('SUMMARY', JSON.stringify(SUM));
})().catch(e => { console.error('FATAL', e); process.exit(1); });
