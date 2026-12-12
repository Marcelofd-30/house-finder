// House finder · dashboard on the home Wi-Fi (v1, 7 Dec 2026). No dependencies: plain node.
//   node pi/server.js            → http://kitchen.local:8090  (also http://<Pi IP>:8090)
// Serves the dashboard built by the daily update (~/hf-runner/house-finder/datos/casas-unificado.html) and keeps
// Marcelo's 👍/👎 votes in ~/hf-runner/votes.json. The page is the same one published on claude.ai: a small shim
// (window.claude.use("db")) makes its vote code save here instead of in the claude.ai database.
// API: GET /api/votes → {id: vote} · PUT /api/votes/<id> (JSON vote) · DELETE /api/votes/<id>
// v2 (9 Dec 2026): steps and notes shared by Marcelo and Bruna in ~/hf-runner/plan.json = {hk: {st, notes:[{who,t,at}], at}}
//   GET /api/plan → all · PUT /api/plan/<hk> (JSON doc; empty doc = delete)
// v3 (12 Dec 2026): works under a path prefix too (Tailscale Funnel, https://cocina.<tailnet>.ts.net/<secret path>/): every URL the
//   page uses is relative; the shim adds the trailing slash. The HTML is sent gzip-compressed (4.5 MB → ~1 MB, for the phone).
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const HOME = process.env.HOME, R = path.join(HOME, 'hf-runner');
const PORT = +process.env.HF_PORT || 8090;
const DATOS = process.env.HF_DATOS || path.join(R, 'house-finder/datos');
const VOTES = path.join(R, 'votes.json');
const readVotes = () => { try { return JSON.parse(fs.readFileSync(VOTES, 'utf8')); } catch (e) { return {}; } };
const writeVotes = v => { const tmp = VOTES + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(v, null, 1)); fs.renameSync(tmp, VOTES); };
const PLAN = path.join(R, 'plan.json');
const readPlan = () => { try { return JSON.parse(fs.readFileSync(PLAN, 'utf8')); } catch (e) { return {}; } };
const writePlan = v => { const tmp = PLAN + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(v, null, 1)); fs.renameSync(tmp, PLAN); };
const STEPS = ['', 'visitar', 'visitada', 'oferta', 'descartada'];
const cleanPlan = d => { if (!d || typeof d !== 'object') return null; const st = STEPS.includes(d.st) ? d.st : '';
  const notes = (Array.isArray(d.notes) ? d.notes : []).filter(n => n && typeof n.t === 'string' && n.t.trim()).slice(-50)
    .map(n => ({ who: String(n.who || '').slice(0, 20), t: n.t.slice(0, 1000), at: String(n.at || new Date().toISOString()).slice(0, 30) }));
  return st || notes.length ? { st, notes, at: new Date().toISOString() } : null; };
const log = (...a) => console.log(new Date().toISOString(), ...a);

// shim injected into the page: implements the small part of the claude.ai database API the dashboard uses
const SHIM = `<script>(()=>{if(!/\\/$|\\.html$/.test(location.pathname)){location.replace(location.pathname+'/'+location.search+location.hash);return}const api='api/votes';const subs=[];let last='';
const snap=v=>({metadata:{fromCache:false},docs:Object.values(v).map(d=>({data:()=>d}))});
async function pull(force){try{const r=await fetch(api,{cache:'no-store'});const t=await r.text();if(!force&&t===last)return;last=t;const v=JSON.parse(t);subs.forEach(s=>{try{s.cb(snap(v))}catch(e){}})}catch(e){subs.forEach(s=>s.err&&s.err(e))}}
const col={doc:id=>({set:async v=>{const r=await fetch(api+'/'+encodeURIComponent(id),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(v)});if(!r.ok)throw {code:'http_'+r.status};pull()},
 delete:async()=>{const r=await fetch(api+'/'+encodeURIComponent(id),{method:'DELETE'});if(!r.ok)throw {code:'http_'+r.status};pull()}}),
 onSnapshot:(cb,err)=>{subs.push({cb,err});pull(true);return()=>{}}};
setInterval(pull,30000);
window.claude={use:async n=>n==='db'?{collection:()=>col}:n==='user'?{isOwner:async()=>true}:null};})();</script>`;

const send = (res, code, body, type = 'text/plain; charset=utf-8') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
const TYPES = { '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'); const p = decodeURIComponent(url.pathname);
  try {
    if (p === '/' || p === '/index.html') {
      const f = path.join(DATOS, 'casas-unificado.html');
      if (!fs.existsSync(f)) return send(res, 503, 'El dashboard aún no está construido.');
      let html = fs.readFileSync(f, 'utf8');
      // leaflet from the Pi (works without the CDN), shim before any other script
      html = html.replace('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js', 'lf/leaflet.js');
      html = html.split('fetch("/api/plan').join('fetch("api/plan');   // pages built before v3 used absolute paths
      const i = html.search(/<script/i); html = i >= 0 ? html.slice(0, i) + SHIM + html.slice(i) : SHIM + html;
      if (/gzip/.test(req.headers['accept-encoding'] || '')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-encoding': 'gzip', vary: 'accept-encoding' }); return res.end(zlib.gzipSync(html)); }
      return send(res, 200, html, 'text/html; charset=utf-8');
    }
    if (p.startsWith('/lf/')) {
      const f = path.join(DATOS, 'lf', path.basename(p));
      if (!fs.existsSync(f)) return send(res, 404, 'not found');
      return send(res, 200, fs.readFileSync(f), TYPES[path.extname(f)] || 'application/octet-stream');
    }
    if (p === '/api/votes' && req.method === 'GET') return send(res, 200, JSON.stringify(readVotes()), 'application/json');
    const m = p.match(/^\/api\/votes\/([A-Za-z0-9_-]{1,40})$/);
    if (m && req.method === 'DELETE') { const v = readVotes(); delete v[m[1]]; writeVotes(v); log('vote deleted', m[1]); return send(res, 200, '{}', 'application/json'); }
    if (m && req.method === 'PUT') {
      let body = ''; req.on('data', c => { body += c; if (body.length > 20000) req.destroy(); });
      req.on('end', () => {
        try { const d = JSON.parse(body); if (!d || typeof d.k !== 'string' || ![1, -1].includes(d.v)) return send(res, 400, 'bad vote');
          const v = readVotes(); v[m[1]] = d; writeVotes(v); log('vote', m[1], d.k, d.v); send(res, 200, '{}', 'application/json');
        } catch (e) { send(res, 400, 'bad json'); }
      });
      return;
    }
    if (p === '/api/plan' && req.method === 'GET') return send(res, 200, JSON.stringify(readPlan()), 'application/json');
    const mp = p.match(/^\/api\/plan\/([A-Za-z0-9_.:-]{1,60})$/);
    if (mp && req.method === 'PUT') {
      let body = ''; req.on('data', c => { body += c; if (body.length > 100000) req.destroy(); });
      req.on('end', () => {
        try { const d = cleanPlan(JSON.parse(body || '{}')); const v = readPlan(); if (d) v[mp[1]] = d; else delete v[mp[1]]; writePlan(v);
          log('plan', mp[1], d ? d.st + ' ' + d.notes.length + ' notes' : 'deleted'); send(res, 200, JSON.stringify(d || {}), 'application/json');
        } catch (e) { send(res, 400, 'bad json'); }
      });
      return;
    }
    if (p === '/health') return send(res, 200, 'ok');
    send(res, 404, 'not found');
  } catch (e) { log('error', e.message); send(res, 500, 'error'); }
}).listen(PORT, '0.0.0.0', () => log('house finder dashboard on port', PORT, 'data', DATOS));
