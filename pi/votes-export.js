// Copy the votes kept by the Wi-Fi dashboard (~/hf-runner/votes.json, {docId: vote}) into datos/state/votes.json
// ({hk: vote}, the format mail.js and the backup use). Run from DATOS:  node ../pi/votes-export.js
const fs = require('fs'), path = require('path');
const src = path.join(process.env.HOME, 'hf-runner/votes.json');
if (!fs.existsSync(src)) console.log('votes: no ~/hf-runner/votes.json, kept state/votes.json');
else { const v = JSON.parse(fs.readFileSync(src, 'utf8')); const out = {};
  for (const d of Object.values(v)) if (d && d.k && [1, -1].includes(d.v)) out[d.k] = d;
  fs.writeFileSync('state/votes.json', JSON.stringify(out));
  console.log('votes exported', Object.keys(out).length); }
// v2: also the steps and notes (~/hf-runner/plan.json) → datos/state/plan.json (backup in GitHub)
{ const pf = path.join(process.env.HOME, 'hf-runner/plan.json'); if (fs.existsSync(pf)) { fs.writeFileSync('state/plan.json', fs.readFileSync(pf, 'utf8')); console.log('plan exported'); } }
