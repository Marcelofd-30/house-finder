// House finder · Todopisos check (paste into a www.todopisos.es tab). Version 4 (410/404 = withdrawn).
// window.__TP.check("id36cc,...") with the list from state/tp_check.txt → {dead, ch, h}. Slow on purpose: Todopisos throttles.
(()=>{const TP=window.__TP={};const sleep=t=>new Promise(r=>setTimeout(r,t));const H=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%1000003;return h};
TP.check=async(list,conc=4)=>{const items=list.split(',').filter(Boolean).map(s=>[s.slice(0,-2),s.slice(-2)]);const dead=[],ch=[],fail=[];let i=0;TP.cs={done:0,n:items.length};
 async function one(id){const r=await fetch('/inmueble/'+id);if(r.status===410||r.status===404)return {g:1};if(r.status!==200)throw 'st';if(!r.url.includes('/inmueble/'))return {g:1};const h=await r.text();
  if(!/block-caracteristicas/.test(h)){if(/no est[aá] disponible|ya no existe|ha sido retirado|vendido/i.test(h))return {g:1};throw 'empty'}
  const m=h.match(/<title>[^<]*?por ([\d.]+)\s*€/);return {p:m?+m[1].replace(/\./g,''):null}}
 async function w(){while(i<items.length){const [b,cc]=items[i++];const id=parseInt(b,36);let ok=0;for(let t=0;t<6&&!ok;t++){try{const x=await one(id);ok=1;if(x.g)dead.push(b);else if(x.p&&(x.p%1296).toString(36).padStart(2,'0')!==cc)ch.push(b+':'+x.p.toString(36))}catch(e){await sleep(2500+t*2000)}}if(!ok)fail.push(b);TP.cs.done++}}
 await Promise.all(Array.from({length:conc},w));TP.out={dead,ch,fail};return {dead:dead.join(','),ch:ch.join(','),fail:fail.length,h:H(dead.join(',')+'|'+ch.join(','))}};
return 'TP v4 ready'})();
