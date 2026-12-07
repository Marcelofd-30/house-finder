// Saves the browser results into the incremental files read by build_uni.js / merge_metrics.js.
// Run from the datos folder:  node update/apply.js <kind> <file> [YYYY-MM-DD]
//   kind = fc_check | tp_check : file holds the JSON returned by __HF.check / __TP.check  ({"dead":"a,b","ch":"id:p,...","h":123})
//   kind = new_rows            : file holds the k_live rows (one per line, from __HF.chunk) ; also adds their ids to seen_ids.json
//   kind = seen                : file holds a comma list of decimal Fotocasa ids reviewed today (__HF.checked) → seen_ids.json
const fs=require('fs');const [kind,file,day]=process.argv.slice(2);const TODAY=day||process.env.HF_TODAY||new Date().toISOString().slice(0,10);
const H=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%1000003;return h};const raw=fs.readFileSync(file,'utf8').trim();
const add=(f,line)=>fs.appendFileSync(f,(fs.existsSync(f)&&fs.readFileSync(f,'utf8').length&&!fs.readFileSync(f,'utf8').endsWith('\n')?'\n':'')+line+'\n');
const seen=()=>fs.existsSync('seen_ids.json')?JSON.parse(fs.readFileSync('seen_ids.json','utf8')):{fotocasa:[],todopisos:[]};
if(['fc_check','tp_check','id_check','ye_check'].includes(kind)){const j=JSON.parse(raw);const src={fc_check:'f',tp_check:'t',id_check:'i',ye_check:'y'}[kind];
 if(j.h!=null&&H((j.dead||'')+'|'+(j.ch||''))!==j.h){console.error('HASH MISMATCH: retype the result');process.exit(1)}
 if(j.dead)add('m/live_dead.txt',`${TODAY}|${src}|${j.dead}`);if(j.ch)add('m/live_price.txt',`${TODAY}|${src}|${j.ch}`);
 console.log(kind,'dead',(j.dead||'').split(',').filter(Boolean).length,'changed',(j.ch||'').split(',').filter(Boolean).length)}
else if(kind==='new_rows'){const rows=raw.split('\n').map(s=>s.trim()).filter(Boolean);const bad=rows.filter(r=>![31,32].includes(r.split('|').length));if(bad.length){console.error('BAD ROWS',bad.length,bad[0]);process.exit(1)}
 const ex=fs.existsSync('m/k_live.txt')?new Set(fs.readFileSync('m/k_live.txt','utf8').split('\n').filter(Boolean).map(l=>(l.split('|')[31]||'f')+l.split('|')[1])):new Set();const fresh=rows.filter(r=>!ex.has((r.split('|')[31]||'f')+r.split('|')[1]));
 if(fresh.length)add('m/k_live.txt',fresh.join('\n'));const S=seen();const ids=fresh.filter(r=>(r.split('|')[31]||'f')==='f').map(r=>String(parseInt(r.split('|')[1],36)));S.fotocasa=[...new Set([...S.fotocasa.map(String),...ids])];S.updated=TODAY,fs.writeFileSync('seen_ids.json',JSON.stringify(S));
 console.log('new rows',fresh.length,'(skipped',rows.length-fresh.length,'already saved)')}
else if(kind==='seen'){const S=seen();S.fotocasa=[...new Set([...S.fotocasa.map(String),...raw.split(',').filter(Boolean)])];S.updated=TODAY,fs.writeFileSync('seen_ids.json',JSON.stringify(S));console.log('seen',S.fotocasa.length)}
else{console.error('unknown kind');process.exit(1)}
