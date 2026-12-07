window.__out=null;window.__os='start';
(async()=>{const D=JSON.parse(window.name);window.__os='loaded '+D.length;
const R={madrid:[40.10,-4.15,40.75,-3.25],valencia:[39.25,-0.77,39.77,-0.23],malaga:[36.43,-4.85,36.97,-3.75],alicante:[38.10,-0.83,38.63,-0.15]};
const CUT={madrid:30,valencia:44,malaga:43,alicante:49};
async function q(body){for(let t=0;t<5;t++){try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(body)});if(r.ok)return await r.json()}catch(e){}await new Promise(r=>setTimeout(r,10000))}return null}
const ll=e=>e.lat!=null?[e.lat,e.lon]:e.center?[e.center.lat,e.center.lon]:null;
const P={};
for(const [c,b] of Object.entries(R)){if(!D.some(d=>d.prov===c))continue;const bb=b.join(',');window.__os='poi '+c;
 const J=await q(`[out:json][timeout:180];(nwr[shop=supermarket](${bb});nwr[amenity=school](${bb});nwr[amenity=kindergarten](${bb});${c==='madrid'?'':`nwr[natural=beach](${bb});`});out center tags;`);
 const su=[],sc=[],ki=[],be=[];if(J)J.elements.forEach(e=>{const p=ll(e);if(!p)return;const t=e.tags||{};const n=t.name||'';
  if(t.shop==='supermarket')su.push([p[0],p[1],t.brand||n]);
  else if(t.amenity==='school')sc.push([p[0],p[1],n,/CEIP|C\.?E\.?I\.?P|Colegio P[uú]blico|Col[·.]?legi P[uú]blic|^C\.?P\.?\s|Escuela P[uú]blica|Educaci[oó] Infantil i Prim|Educaci[oó]n Infantil y Primaria|^CRA\b/i.test(n)||/public/i.test(t['operator:type']||'')?1:0]);
  else if(t.amenity==='kindergarten')ki.push([p[0],p[1],n]);
  else if(t.natural==='beach'&&(!t.surface||/sand|fine_gravel/.test(t.surface))){if(c==='valencia'&&p[1]<-0.36)return;if(c==='malaga'&&p[0]>36.77)return;be.push([p[0],p[1],n])}});
 P[c]={su,sc,ki,be,ok:!!J}}
const dist=(a,b,c,d)=>Math.hypot((d-b)*111.32*Math.cos(a*Math.PI/180),(c-a)*111.2)*1000;
const near=(arr,la,lo,f)=>{let best=null,bd=1e12;for(const x of arr){if(f&&!f(x))continue;const d=dist(la,lo,x[0],x[1]);if(d<bd){bd=d;best=x}}return best?[best[2]||'',Math.round(bd/10)*10]:['',null]};
const short=s=>s.replace(/Col[·.]?legi d'Educaci[oó] Infantil i Prim[aà]ria/i,'CEIP').replace(/Colegio de Educaci[oó]n Infantil y Primaria/i,'CEIP').replace(/Colegio P[uú]blico/i,'CP').slice(0,40);
const BAD=/ocupad|okupa|nuda propiedad|subasta|alquilad[oa]|inquilino|para inversores|rentabilidad|cesi[oó]n de remate|derechos de socio|cooperativ|sin posesi|vivienda de protecci[oó]n|VPP|VPO/i;
const out=[];
for(const d of D){const [id,name,price,m2,beds,baths]=d.r;const car=(d.car||[]).join(' | ');const all=(d.desc||'')+' '+car+' '+(d.am||'');
 if(!d.lat||!d.lng)continue;const b=R[d.prov];if(d.lat<b[0]||d.lat>b[2]||d.lng<b[1]||d.lng>b[3])continue;
 if(BAD.test(all))continue;
 const alt=(car.match(/Altura: ([^|]+)/)||[])[1]||'';if(/baj|^0|semis|s[oó]tano/i.test(alt)||/planta baja/i.test(name))continue;
 let t=/^(Chalet|Casa|Adosado|Pareado|Villa|Bungalow|Finca|Masía|Cortijo)/i.test(name)?'c':/[AÁ]tico|Duplex|Dúplex|tico duplex/i.test(name)?'a':'p';
 const gar=/Garaje: Si/i.test(car)||/garaje|parking|plaza de aparcamiento/i.test(d.desc||'');
 const ter=/Terraza: Si/i.test(car)||/terraza|solarium|solárium/i.test(d.desc||'');const jar=/jard[ií]n/i.test(all);const pis=/Piscina: Si/i.test(car)||/piscina/i.test(d.desc||'');
 if(t==='p'&&(!gar||!(ter||jar)||(m2||0)<110))continue;
 if((m2||0)<85)continue;
 const flags=[];if(/a reformar|para reformar|necesita reforma|reforma integral|para actualizar/i.test(all))flags.push('Para reformar');if(/en construcci[oó]n|obra nueva|sobre plano/i.test(all))flags.push('Obra nueva');
 if(price/(m2||1)<900)flags.push('Precio muy bajo');if(/r[uú]stic/i.test(all))flags.push('Suelo rústico');
 const cm=((d.desc||'').match(/comunidad[^0-9€.]{0,40}?(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)/i)||[])[1];const ibi=((d.desc||'').match(/\bI\.?B\.?I\.?\b[^0-9€]{0,30}?(\d{1,2}\.\d{3}|\d{2,4})(?:[.,]\d{1,2})?\s*(?:€|eur)?/i)||[])[1];
 const p=P[d.prov]||{su:[],sc:[],ki:[],be:[]};
 const su=near(p.su,d.lat,d.lng),cp=near(p.sc,d.lat,d.lng,x=>x[3]),ki=near(p.ki,d.lat,d.lng);const n1=p.sc.filter(x=>dist(d.lat,d.lng,x[0],x[1])<=1000).length;
 const be=d.prov==='madrid'?null:Math.round(near(p.be,d.lat,d.lng)[1]/100)/10;
 const x=[];if(ter)x.push('Terraza');if(jar)x.push('Jardín');if(pis)x.push('Piscina');
 let s=(beds>=4?25:0)+(t==='c'?12:t==='a'?8:0)+(ter?4:0)+(jar?6:0)+(pis?3:0);
 s+=(su[1]<=500?4:su[1]<=1000?2:su[1]>1500?-5:0)+(cp[1]<=500?5:cp[1]<=1000?2:cp[1]>1500?-5:0)+(ki[1]!=null&&ki[1]<=600?2:0);
 s-=Math.max(0,price-400000)/10000*1.5;s+=Math.max(0,400000-price)/10000*0.5;s+=Math.min(m2,220)/20;s+=gar?2:0;if(flags.length)s-=6;
 if(be!=null)s+=be<=1?5:be<=3?3:be<=8?1:0;
 if(s<CUT[d.prov])continue;
 out.push([id,d.prov,t,name.slice(0,70),price,m2,beds,baths,+d.lat.toFixed(5),+d.lng.toFixed(5),d.prec==='exact'?0:1,gar?1:0,x.join(','),flags.join(','),cm?+cm.replace(',','.'):0,ibi?+ibi.replace('.',''):0,[short(su[0]),su[1]],[short(cp[0]),cp[1]],ki[1],n1,be,Math.round(s)])}
window.__os='osrm';
const mad=out.filter(o=>o[1]==='madrid');
for(let i=0;i<mad.length;i+=80){const ch=mad.slice(i,i+80);const coords=ch.map(o=>o[9]+','+o[8]).join(';')+';-3.5936,40.4915';
 try{const r=await fetch(`https://router.project-osrm.org/table/v1/driving/${coords}?destinations=${ch.length}&annotations=duration,distance`);const j=await r.json();ch.forEach((o,k)=>{o.push([Math.round(j.durations[k][0]/60),Math.round(j.distances[k][0]/100)/10])})}catch(e){}}
window.__out=out;window.__os='done '+out.length+' poi:'+Object.entries(P).map(([k,v])=>k+(v.ok?'ok':'FAIL')).join(',')})();'ok'
