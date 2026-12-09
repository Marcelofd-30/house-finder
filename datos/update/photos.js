// House finder · photo links for the dashboard cards (v1, 9 Dec 2026).
// Run from datos/:  node update/photos.js [--minutes N]
// Reads L.json (built rows) and fills m/photos.json = {key: [ref, ...]} for homes that have no photos yet:
//   key  'f<id>' Fotocasa, 't<id>' Todopisos (read here with curl, one ad every 2–4 s)
//   ref  Fotocasa: image uuid · Todopisos: "<size>/<file>.jpg" · gone/no photos: [] (retried after 7 days via m/photos_try.json)
// Idealista and yaencontre block curl: their photo is taken during the daily check (pi/update.js → m/photos_iy.json).
// Order: newest homes first, then Madrid, then the other cities. Saves every 20 homes; stops at --minutes or 21:30.
const fs = require('fs'), { execFile } = require('child_process');
const MIN = +((process.argv.find(a => a.startsWith('--minutes')) || '').split('=')[1] || process.argv[process.argv.indexOf('--minutes') + 1]) || 30;
const T_END = Date.now() + MIN * 6e4;
const UA = 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAXP = 8;
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const sleep = t => new Promise(r => setTimeout(r, t));
const madridNow = () => new Date().toLocaleTimeString('sv-SE', { timeZone: 'Europe/Madrid', hour12: false }).slice(0, 5);
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
const curl = url => new Promise((ok, ko) => execFile('curl', ['-s', '-L', '--max-time', '30', '-A', UA, '-H', 'Accept-Language: es-ES,es;q=0.9', '-w', '\n@@%{http_code}', url],
  { maxBuffer: 16 << 20 }, (e, so) => e ? ko(e) : ok(so)));
const keyOf = u => { let m = u.match(/fotocasa.*\/(\d{8,9})\/d/); if (m) return 'f' + m[1]; m = u.match(/todopisos\.es\/inmueble\/(\d+)/); if (m) return 't' + m[1];
  m = u.match(/idealista\.com\/inmueble\/(\d+)/); if (m) return 'i' + m[1]; m = u.match(/yaencontre\.com.*inmueble-\d+-(\d+)/); if (m) return 'y' + m[1]; return null; };
async function grab(key, url) {
  const out = await curl(url); const k = out.lastIndexOf('\n@@'), st = out.slice(k + 3), h = out.slice(0, k);
  if (st === '410' || st === '404') return [];
  if (st !== '200') throw new Error('status ' + st);
  const og = (h.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/) || [])[1] || '';
  if (key[0] === 'f') { const ids = [...h.matchAll(/static\.fotocasa\.es\/images\/ads\/([0-9a-f-]{36})/g)].map(m => m[1]); const first = (og.match(/ads\/([0-9a-f-]{36})/) || [])[1];
    return [...new Set([first, ...ids].filter(Boolean))].slice(0, MAXP); }
  const id = key.slice(1), re = new RegExp('media\\.todopisos\\.es/' + id + '/([a-z]+/[0-9a-z]+\\.jpe?g)', 'g');
  const first = (og.match(new RegExp(id + '/([a-z]+/[0-9a-z]+\\.jpe?g)')) || [])[1];
  return [...new Set([first, ...[...h.matchAll(re)].map(m => m[1])].filter(Boolean))].slice(0, MAXP);
}
(async () => {
  const L = rd('L.json', []), P = rd('m/photos.json', {}), IY = rd('m/photos_iy.json', {}), TRY = rd('m/photos_try.json', {});
  const has = k => (P[k] && P[k].length) || (IY[k] && IY[k].length);
  const recentTry = k => TRY[k] && (Date.parse(today) - Date.parse(TRY[k])) / 864e5 < 7;
  const rank = d => (d.nu ? 0 : 2) + (d.c === 'Madrid' ? 0 : 1);
  const todo = [];
  for (const d of [...L].sort((a, b) => rank(a) - rank(b))) {
    const keys = (d.s || []).map(s => [keyOf(s[1]), s[1]]).filter(([k]) => k);
    if (keys.some(([k]) => has(k))) continue;
    const c = keys.find(([k]) => (k[0] === 'f' || k[0] === 't') && !recentTry(k)); if (c) todo.push(c);
  }
  console.log('photos: homes without photos that can be read now', todo.length);
  let n = 0, got = 0, fails = 0, inRow = 0;
  const save = () => { fs.writeFileSync('m/photos.json', JSON.stringify(P)); fs.writeFileSync('m/photos_try.json', JSON.stringify(TRY)); };
  for (const [k, url] of todo) {
    if (Date.now() > T_END || madridNow() >= '21:30') break;
    let r = null; for (let t = 0; t < 2 && !r; t++) { try { r = await grab(k, url); } catch (e) { await sleep(5000); } }
    if (!r) { fails++; if (++inRow >= 8) { console.log('photos: portal slowing down, waiting 10 min'); await sleep(6e5); inRow = 0; } continue; }
    inRow = 0; n++; if (r.length) { P[k] = r; got++; delete TRY[k]; } else TRY[k] = today;
    if (n % 20 === 0) { save(); console.log('photos', n, '/', todo.length, 'with photos', got, 'fails', fails); }
    await sleep(2000 + Math.random() * 2000);
  }
  save(); console.log(JSON.stringify({ photos: { read: n, withPhotos: got, fails, left: todo.length - n - fails } }));
})();
