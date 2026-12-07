// Copy the votes kept by the Wi-Fi dashboard (~/hf-runner/votes.json, {docId: vote}) into datos/state/votes.json
// ({hk: vote}, the format mail.js and the backup use). Run from DATOS:  node ../pi/votes-export.js
const fs = require('fs'), path = require('path');
const src = path.join(process.env.HOME, 'hf-runner/votes.json');
if (!fs.existsSync(src)) { console.log('votes: no ~/hf-runner/votes.json, kept state/votes.json'); process.exit(0); }
const v = JSON.parse(fs.readFileSync(src, 'utf8')); const out = {};
for (const d of Object.values(v)) if (d && d.k && [1, -1].includes(d.v)) out[d.k] = d;
fs.writeFileSync('state/votes.json', JSON.stringify(out));
console.log('votes exported', Object.keys(out).length);
