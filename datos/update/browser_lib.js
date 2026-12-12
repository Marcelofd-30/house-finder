// House finder · browser library (paste the whole file into a fotocasa.es tab with javascript_tool).
// Defines window.__HF with: check(), findNew(), metrics(), taste(), encode(). Version 3 (21 Nov 2026).
(()=>{const HF=window.__HF={v:3,log:[]};const sleep=t=>new Promise(r=>setTimeout(r,t));
const H=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%1000003;return h};HF.hash=H;
// ---------- text flags (bits 0–22, see GUSTOS.md) ----------
HF.RX=[/amplia terraza|gran terraza|enorme terraza|espectacular terraza|terraza de gran|terrazas? de m[aá]s de|solarium|solárium|azotea|terraza.{0,25}(?:20|25|30|40|50|60)\s*m/i,
/[aá]tico|[uú]ltima planta|penthouse/i,/urbanizaci[oó]n|complejo residencial|conjunto residencial|zonas? comunes|zona comunitaria/i,/piscina/i,
/zonas? verdes?|ajardinad|jardines comunitarios|parque infantil|zona infantil|juegos infantiles|[aá]rea infantil/i,/porter[oí]a?|conserje|vigilancia|seguridad 24/i,/p[aá]del|tenis|gimnasio|pista deportiva|polideportiva|pistas? de f[uú]tbol/i,
/trastero/i,/garaje|plaza de aparcamiento|parking|cochera/i,/luminos|mucha luz|luz natural|soleado|much[ií]sima luz|ventanal/i,/todo exterior|totalmente exterior|muy exterior|vivienda exterior|piso exterior/i,
/vistas (?:despejadas|panor[aá]micas|a la sierra|al mar|a la monta|espectaculares|abiertas|incre|excepcionales|preciosas|impresionantes|maravillosas|bonitas|al parque|a zonas verdes|a los jardines)|sin edificios enfrente/i,/orientaci[oó]n sur|orientad[oa] al sur|orientaci[oó]n sureste|orientaci[oó]n suroeste|cara sur/i,
/reformad[oa]|reforma integral reciente|a estrenar|reci[eé]n reformad|totalmente reformad/i,/a reformar|para reformar|necesita reforma|para actualizar|a actualizar/i,/barbacoa|chill|zona de relax/i,/despacho|teletrabajo|estudio independiente/i,
/terraza/i,/jard[ií]n privado|parcela|jard[ií]n propio|patio (?:trasero|privado|propio)/i,
/piscina (?:privada|propia)|con piscina privada/i,/porche|p[ée]rgola|cenador/i,/(?:dos|2|tres|3) (?:coches|veh[ií]culos|plazas de garaje)|garaje doble|garaje para (?:dos|2|tres|3)|s[óo]tano/i,/minutos? (?:andando|a pie) (?:del|al) centro|cerca del centro|centro (?:del pueblo|urbano) a|a pie de todos los servicios|todos los servicios a/i];
HF.flags=t=>{let fl=0;HF.RX.forEach((x,i)=>{if(x.test(t))fl|=1<<i});return fl};
HF.tm=desc=>{let tm=0;for(const m of desc.matchAll(/terrazas?[^.\d]{0,40}?(\d{1,3}(?:[.,]\d+)?)\s*(?:m2|m²|metros)|(\d{1,3}(?:[.,]\d+)?)\s*(?:m2|m²|metros)[^.\d]{0,25}terraza/gi)){const v=parseFloat((m[1]||m[2]).replace(',','.'));if(v>=4&&v<=300&&v>tm)tm=v}return Math.round(tm)};
// ---------- photo features ----------
HF.imf=async urls=>{const R=[];for(const u of urls){try{const r=await fetch(u);if(!r.ok)continue;const bm=await createImageBitmap(await r.blob());const W=48,Hh=48;const c=new OffscreenCanvas(W,Hh);const x=c.getContext('2d');x.drawImage(bm,0,0,W,Hh);const d=x.getImageData(0,0,W,Hh).data;let L=0,sky=0,top=0,gr=0;
 for(let y=0;y<Hh;y++)for(let k=0;k<W;k++){const i=(y*W+k)*4,rr=d[i],g=d[i+1],b=d[i+2];const l=0.299*rr+0.587*g+0.114*b;L+=l;if(y<Hh*0.4){top++;if(b>rr+20&&b>=g&&l>110)sky++}if(g>rr+8&&g>b+8)gr++}R.push([L/(W*Hh),sky/top,gr/(W*Hh)])}catch(e){}}
 if(!R.length)return null;const out=R.filter(f=>f[1]>0.08||f[2]>0.25),ins=R.filter(f=>!(f[1]>0.08||f[2]>0.25));const avg=(a,i)=>a.length?a.reduce((s,f)=>s+f[i],0)/a.length:0;
 return {Lin:Math.round(avg(ins.length?ins:R,0)),out:+(out.length/R.length).toFixed(2),sky:+Math.max(...R.map(f=>f[1])).toFixed(2),gr:+Math.max(...R.map(f=>f[2])).toFixed(2)}};
// ---------- 1. availability + price check ----------
// input: "id36cc,id36cc,..." where cc = 2-char base36 of (price % 1296) as built by build_uni.js (state/fc_check.txt)
// output: {dead:[id36...], ch:["id36:price36"...]}
HF.check=async(list,conc=6)=>{const items=list.split(',').filter(Boolean).map(s=>[s.slice(0,-2),s.slice(-2)]);HF.known=new Set(items.map(x=>String(parseInt(x[0],36))));const dead=[],ch=[];let i=0;HF.cs={done:0,n:items.length};
 async function w(){while(i<items.length){const [b,cc]=items[i++];const id=parseInt(b,36);for(let t=0;t<3;t++){try{const r=await fetch(`/es/comprar/vivienda/x/x/${id}/d`);const h=await r.text();
  if(!r.url.includes(String(id))||r.url.includes('propertyNotFound')){dead.push(b);break}const m=h.match(/"price":\{"amount":(\d+)/)||h.match(/"rawPrice":(\d+)/);if(m){const p=+m[1];if((p%1296).toString(36).padStart(2,'0')!==cc)ch.push(b+':'+p.toString(36))}break}catch(e){await sleep(1500)}}HF.cs.done++}}
 await Promise.all(Array.from({length:conc},w));HF.checkOut={dead,ch};return {dead:dead.join(','),ch:ch.join(','),h:H(dead.join(',')+'|'+ch.join(','))}};
// ---------- 2. new Fotocasa listings ----------
HF.search=async u=>{const r=await fetch(u);const t=await r.text();const doc=new DOMParser().parseFromString(t,'text/html');const sc=[...doc.querySelectorAll('script')].find(s=>s.textContent.includes('"realEstates"'));if(!sc)return null;const J=JSON.parse(sc.textContent);const find=(o,d=0)=>{if(!o||typeof o!=='object'||d>8)return null;if(Array.isArray(o.realEstates))return o;for(const k in o){const x=find(o[k],d+1);if(x)return x}return null};return find(J)};
HF.CFG={PROV:{madrid:'madrid-provincia',valencia:'valencia-provincia',malaga:'malaga-provincia',alicante:'alicante-provincia'},
 BOX:{madrid:[40.10,-4.15,40.70,-3.30],valencia:[39.31,-0.70,39.71,-0.28],malaga:[36.50,-4.80,36.90,-3.85],alicante:[38.17,-0.76,38.55,-0.22]},
 AIR:{madrid:[[40.4915,-3.5936],[40.4672,-3.5701]],valencia:[[39.4893,-0.4816]],malaga:[[36.6779,-4.4915]],alicante:[[38.2860,-0.5612]]},OFF:[40.3955,-3.6780],MAXP:620000};
HF.BAD=/ocupad|okupa|nuda propiedad|subasta|alquilad[oa]|inquilino|para inversores|en rentabilidad|rentabilidad (?:del|anual|bruta|neta)|cesi[oó]n de remate|derechos de socio|cooperativ|sin posesi/i;
// seen: comma list of decimal ids already known (seen_ids.json fotocasa) — check() also adds the dashboard ids
HF.findNew=async(seen,days=3,maxPages=60)=>{const CUT=Date.now()-days*864e5;const KN=new Set([...(HF.known||[]),...String(seen||'').split(',').filter(Boolean)]);const NEW=[],why={},checked=[];const W=k=>why[k]=(why[k]||0)+1;
 for(const [c,slug] of Object.entries(HF.CFG.PROV)){for(let pg=1;pg<maxPages;pg++){let r=null;for(let t=0;t<3&&!r;t++){try{r=await HF.search(`/es/comprar/viviendas/${slug}/todas-las-zonas/l${pg>1?'/'+pg:''}?maxPrice=${HF.CFG.MAXP}&minRooms=3&minBathrooms=2&minSurface=100&sortType=publicationDate`)}catch(e){await sleep(2000)}}
  if(!r||!r.realEstates.length)break;let old=0;
  for(const e of r.realEstates){const ts=e.date&&e.date.timestamp||0;if(ts<CUT){old++;continue}const id=(e.detail['es-ES'].match(/\/(\d{8,9})\/d/)||[])[1];if(!id||KN.has(id)){W('ya vista');continue}KN.add(id);checked.push(id);
   const F={};e.features.forEach(f=>F[f.key]=f.value);const la=e.coordinates.latitude,lo=e.coordinates.longitude,b=HF.CFG.BOX[c];
   if(!la||la<b[0]||la>b[2]||lo<b[1]||lo>b[3]){W('fuera de las zonas');continue}const p=e.rawPrice||0,m2=F.surface||0,desc=e.description||'';
   if(p>HF.CFG.MAXP||p<50000){W('precio');continue}if(m2<100){W('menos de 100 m²');continue}if((F.rooms||0)<3||(F.bathrooms||0)<2){W('dormitorios o baños');continue}
   if(e.isOccupied||e.isBareOwnership||e.isAuctioned||e.isRentedWithTenants||HF.BAD.test(desc)){W('ocupada, subasta o alquilada');continue}
   const st=e.buildingSubtype||'';const t=/House|Chalet|Villa|Finca|Rustic|Country|Bungalow/i.test(st)?'c':/Attic|Duplex|Penthouse/i.test(st)?'a':'p';
   if(/GroundFloor/i.test(st)||(F.floor!=null&&F.floor<=5&&t!=='c')||(t==='p'&&/planta baja|\bun bajo\b|piso bajo/i.test(desc.slice(0,400)))){W('planta baja');continue}
   const gar=F.parking!=null||F.community_parking!=null||/garaje|parking|plaza de aparcamiento|cochera/i.test(desc);const ter=F.terrace!=null||/terraza|solarium|solárium/i.test(desc);const jar=F.private_garden!=null||F.yard!=null||/jard[ií]n|patio/i.test(desc);const pis=F.swimming_pool!=null||F.community_pool!=null||/piscina/i.test(desc);
   if(t!=='c'&&(!gar||!(ter||jar))){W('piso sin garaje o sin exterior');continue}if(p/m2<700){W('precio anómalo');continue}
   const fl=[];if(/a reformar|para reformar|necesita reforma|reforma integral|para actualizar/i.test(desc))fl.push('R');if(e.isNewConstruction||/obra nueva|sobre plano|en construcci[oó]n/i.test(desc))fl.push('N');if(/r[uú]stic/i.test(desc))fl.push('S');if(/\bVP[OPL]+\b|protecci[oó]n oficial|vivienda protegida|precio limitado/i.test(desc))fl.push('V');
   const cm=(desc.match(/comunidad[^0-9€.]{0,40}?(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)/i)||[])[1];const ibi=(desc.match(/\bI\.?B\.?I\.?\b[^0-9€]{0,30}?(\d{1,2}\.\d{3}|\d{2,4})(?:[.,]\d{1,2})?\s*(?:€|eur)?/i)||[])[1];
   const x=[];if(ter)x.push('T');if(jar)x.push('J');if(pis)x.push('P');const media=(e.multimedia||[]).filter(m=>m.type==='image').map(m=>(m.src||m.url||'').split('?')[0]).filter(Boolean);
   NEW.push({id,c,t,la,lo,p,m2,h:F.rooms,b:F.bathrooms,gar:gar?1:0,x:x.join(''),fl:fl.join(''),cm:cm?Math.round(+cm.replace(',','.')):0,ibi:ibi?+ibi.replace('.',''):0,ap:e.coordinates.accuracy?1:0,mun:e.address.municipality||'',z:e.address.neighborhood||e.address.district||'',path:e.detail['es-ES'].replace('/es/comprar/vivienda/','').split('/')[0],desc,F,media,floor:F.floor})}
  if(old===r.realEstates.length||old>=20)break;await sleep(400)}}
 HF.NEW=NEW;HF.why=why;HF.checked=checked;return {candidates:NEW.length,checked:checked.length,why}};
// ---------- 3. metrics for HF.NEW (Overpass + OSRM) ----------
HF.metrics=async()=>{const NEW=HF.NEW;const q=async body=>{for(let t=0;t<6;t++){try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(body)});if(r.ok)return await r.json()}catch(e){}await sleep(12000)}return null};
 const ll=e=>e.lat!=null?[e.lat,e.lon]:e.center?[e.center.lat,e.center.lon]:e.bounds?[(e.bounds.minlat+e.bounds.maxlat)/2,(e.bounds.minlon+e.bounds.maxlon)/2]:null;const dist=(a,b,c,d)=>Math.hypot((d-b)*111.32*Math.cos(a*Math.PI/180),(c-a)*111.2)*1000;const P={};
 for(const c of Object.keys(HF.CFG.PROV)){const pts=NEW.filter(n=>n.c===c);if(!pts.length)continue;const bb=[Math.min(...pts.map(n=>n.la))-0.06,Math.min(...pts.map(n=>n.lo))-0.08,Math.max(...pts.map(n=>n.la))+0.06,Math.max(...pts.map(n=>n.lo))+0.08].map(v=>v.toFixed(3)).join(',');
  const J=await q(`[out:json][timeout:240];(nwr[amenity~"^(clinic|doctors)$"](${bb});nwr[healthcare=centre](${bb});way[leisure=park](${bb});relation[leisure=park](${bb});node[railway=station](${bb});node[railway=halt](${bb});node[railway=tram_stop](${bb});node[station=subway](${bb});node[highway=bus_stop](${bb});nwr[shop=supermarket](${bb});nwr[amenity=school](${bb});nwr[amenity=kindergarten](${bb});${c==='madrid'?'':`nwr[natural=beach](${bb});`});out center bb tags;`);
  const o={cs:[],pk:[],tr:[],me:[],bu:[],su:[],sc:[],ki:[],be:[],ok:!!J};
  if(J)J.elements.forEach(e=>{const p=ll(e);if(!p)return;const t=e.tags||{};const n=t.name||'';
   if(t.amenity==='clinic'||t.amenity==='doctors'||t.healthcare==='centre'){if(/Centro de Salud|Centre de Salut|Consultorio|Ambulatori|Centro Sanitario|Centro de Especialidades|Centre Sanitari|\bC\.?\s?S\.?\b/i.test(n)||t.healthcare==='centre')o.cs.push([p[0],p[1]])}
   else if(t.leisure==='park'){const bb=e.bounds;if(!bb)return;const ha=((bb.maxlat-bb.minlat)*111200)*((bb.maxlon-bb.minlon)*111320*Math.cos(p[0]*Math.PI/180))/10000*0.6;if(ha>=0.3)o.pk.push([p[0],p[1],ha])}
   else if(t.station==='subway'||t.railway==='tram_stop'||t.station==='light_rail'||/metro|tram|ligero/i.test(t.network||'')&&t.railway==='station')o.me.push([p[0],p[1]]);
   else if(t.railway==='station'||t.railway==='halt'){if(!/^(funicular|miniature)$/.test(t.station||'')&&t.usage!=='tourism')o.tr.push([p[0],p[1]])}
   else if(t.highway==='bus_stop')o.bu.push([p[0],p[1]]);else if(t.shop==='supermarket')o.su.push([p[0],p[1],t.brand||n]);
   else if(t.amenity==='school')o.sc.push([p[0],p[1],n,/CEIP|C\.?E\.?I\.?P|Colegio P[uú]blico|Col[·.]?legi P[uú]blic|^C\.?P\.?\s|Escuela P[uú]blica|Educaci[oó] Infantil i Prim|Educaci[oó]n Infantil y Primaria|^CRA\b/i.test(n)||/public/i.test(t['operator:type']||'')?1:0]);
   else if(t.amenity==='kindergarten')o.ki.push([p[0],p[1],n]);else if(t.natural==='beach'&&(!t.surface||/sand|fine_gravel/.test(t.surface))){if(c==='valencia'&&p[1]<-0.36)return;if(c==='malaga'&&p[0]>36.77)return;o.be.push([p[0],p[1],n])}});P[c]=o}
 const near=(arr,la,lo,f)=>{let best=null,bd=1e12;for(const x of arr){if(f&&!f(x))continue;const d=dist(la,lo,x[0],x[1]);if(d<bd){bd=d;best=x}}return[best,best?bd:null]};const within=(arr,la,lo,r)=>{let n=0;for(const x of arr){if(Math.abs(x[0]-la)>r/111000+0.01)continue;if(dist(la,lo,x[0],x[1])<=r)n++}return n};
 for(const c of Object.keys(HF.CFG.PROV)){const ch0=NEW.filter(n=>n.c===c);const dests=[...HF.CFG.AIR[c],...(c==='madrid'?[HF.CFG.OFF]:[])];
  for(let i=0;i<ch0.length;i+=80){const ch=ch0.slice(i,i+80);const coords=[...ch.map(n=>n.lo.toFixed(5)+','+n.la.toFixed(5)),...dests.map(d=>d[1]+','+d[0])].join(';');let ok=false;
   for(let t=0;t<4&&!ok;t++){try{const r=await fetch(`https://router.project-osrm.org/table/v1/driving/${coords}?sources=${ch.map((_,j)=>j).join(';')}&destinations=${dests.map((_,j)=>ch.length+j).join(';')}`);const j=await r.json();if(j.durations){ch.forEach((n,s)=>{const a=j.durations[s].slice(0,HF.CFG.AIR[c].length).filter(v=>v!=null);n.afm=a.length?Math.round(Math.min(...a)/60):-1;if(c==='madrid'){const v=j.durations[s][HF.CFG.AIR[c].length];n.ofm=v==null?-1:Math.round(v/60)}});ok=true}}catch(e){}if(!ok)await sleep(3000)}await sleep(1100)}}
 for(const n of NEW){const o=P[n.c];n.cd=near(o.cs,n.la,n.lo)[1];n.pd=near(o.pk,n.la,n.lo,x=>x[2]>=1)[1];n.pha=0;for(const x of o.pk){if(Math.abs(x[0]-n.la)>0.02)continue;if(dist(n.la,n.lo,x[0],x[1])<=1000)n.pha+=x[2]}
  n.trd=near(o.tr,n.la,n.lo)[1];n.med=near(o.me,n.la,n.lo)[1];n.bu=within(o.bu,n.la,n.lo,400);[n.s1,n.sd]=near(o.su,n.la,n.lo);[n.c1,n.cpd]=near(o.sc,n.la,n.lo,x=>x[3]);n.kd=near(o.ki,n.la,n.lo)[1];n.n1=within(o.sc,n.la,n.lo,1000);n.bd=n.c==='madrid'?null:near(o.be,n.la,n.lo)[1]}
 return Object.fromEntries(Object.entries(P).map(([k,v])=>[k,[v.ok,v.cs.length,v.pk.length,v.su.length,v.sc.length].join('/')]))};
// ---------- 4. taste features for HF.NEW (text flags + photos) ----------
HF.taste=async()=>{for(const n of HF.NEW){const F=n.F||{};let fl=HF.flags(n.desc+' '+(n.src&&n.src!=='f'?(n.title||''):n.path.replace(/-/g,' ')));if(F.terrace!=null||n.ter)fl|=1<<17;if(F.private_garden!=null||F.yard!=null||n.jar)fl|=1<<18;if(F.swimming_pool!=null||F.community_pool!=null||n.pis)fl|=1<<3;if(F.storage_room!=null||n.tr)fl|=1<<7;if(n.gar)fl|=1<<8;n.tfl=fl;n.ttm=HF.tm(n.desc);
  if(n.im!==undefined)continue;let media=n.media||[];if(!media.length&&(!n.src||n.src==='f')){try{const h=await (await fetch(`/es/comprar/vivienda/x/x/${n.id}/d`)).text();media=[...new Set((h.match(/"src":"(https:\/\/static\.fotocasa\.es\/images\/ads\/[^"?]+)/g)||[]).map(s=>s.slice(7)))];n.media=media}catch(e){}}
  n.im=media.length?await HF.imf(media.slice(0,HF.IMN||10).map(u=>u+(HF.IMRULE||'?rule=original'))):null}return HF.NEW.length};
// ---------- 5. encode HF.NEW as k_live rows (one line per home) ----------
HF.encode=(date)=>{const B=v=>v==null||v<0?'':Math.round(v).toString(36);const CC={madrid:'m',valencia:'v',malaga:'M',alicante:'a'};const short=s=>(s||'').replace(/Col[·.]?legi d'Educaci[oó] Infantil i Prim[aà]ria/i,'CEIP').replace(/Colegio de Educaci[oó]n Infantil y Primaria/i,'CEIP').replace(/Colegio P[uú]blico/i,'CP').replace(/\|/g,'/').slice(0,34);
 const rows=HF.NEW.map(n=>{const met=['','',n.cd==null?'':B(n.cd/10),n.pd==null?'':B(n.pd/10),B(n.pha),n.trd==null?'':B(n.trd/10),n.med==null?'':B(n.med/10),B(n.bu)].join(',');const im=n.im;
  const taste=[n.tfl.toString(36),n.ttm,n.sur!=null?(n.sur?1:0):(n.F&&n.F.orientation&&/sur/i.test(String(n.F.orientation))?1:0),n.floor==null?'':n.floor,im?im.Lin:'',im?Math.round(im.out*100):'',im?Math.round(im.sky*100):''].join(',');
  return [CC[n.c],(+n.id).toString(36),n.t,short(n.z),B(n.p/100),B(n.m2),n.h,n.b,B(n.la*1e4),B(-n.lo*1e4),n.ap,n.gar,n.x,n.fl,B(n.cm),B(n.ibi),short(n.s1&&n.s1[2]),n.sd==null?'':B(n.sd/10),short(n.c1&&n.c1[2]),n.cpd==null?'':B(n.cpd/10),n.kd==null?'':B(n.kd/10),n.n1,n.bd==null?'':B(n.bd/100),n.mun.replace(/\|/g,'/'),met,B(n.afm),B(n.ofm),'',n.src&&n.src!=='f'?n.url:n.path,date,taste,n.src||'f'].join('|')});
 HF.rows=rows;const s=rows.join('\n');return {n:rows.length,len:s.length,h:H(s)}};
// import the listings collected by portals_lib.js in this same tab (window.name), dropping the ones that are the same home as another new one
HF.importNew=()=>{let w={};try{w=JSON.parse(window.name||'{}')}catch(e){}const add=(w.NEW||[]);HF.NEW=HF.NEW||[];const km=(a,b,c,d)=>Math.hypot((d-b)*111.32*Math.cos(a*Math.PI/180),(c-a)*111.2);let dup=0;
 for(const n of add){if(HF.NEW.some(o=>o.c===n.c&&o.h===n.h&&Math.abs(o.m2-n.m2)<=3&&Math.abs(o.p-n.p)<=o.p*0.06&&km(o.la,o.lo,n.la,n.lo)<=0.4)){dup++;continue}
  HF.NEW.push({...n,F:{},path:n.url,gar:n.gar?1:0,ap:n.ap||0,mun:n.mun||'',z:n.z||'',media:n.media||[]})}
 window.name='';const by={};HF.NEW.forEach(n=>by[n.src||'f']=(by[n.src||'f']||0)+1);return {imported:add.length-dup,dup,total:HF.NEW.length,by}};
HF.chunk=(i,size=60)=>HF.rows.slice(i*size,(i+1)*size).join('\n');
HF.sheet=(ids,n=2,from=0)=>{let o=document.getElementById('__ov');if(o)o.remove();o=document.createElement('div');o.id='__ov';o.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#111;overflow:hidden;display:grid;grid-template-columns:repeat(4,1fr);gap:2px;align-content:start;padding:2px;color:#fff;font:12px sans-serif';let h='';
 for(const id of ids.slice(from,from+n)){const x=HF.NEW.find(k=>k.id===String(id))||{};const all=x.media||[];const m=all.length>8?[...all.slice(0,5),...all.slice(5).filter((_,i)=>i%Math.ceil((all.length-5)/3)===0)].slice(0,8):all;h+=`<div style="grid-column:1/-1;background:#333;padding:1px 4px">${id} · ${x.mun||''} · ${x.t||''} · ${x.p||''} € (${all.length} fotos)</div>`+m.map(u=>`<img src="${u}?rule=original" style="width:100%;height:140px;object-fit:cover">`).join('')}
 o.innerHTML=h;document.body.appendChild(o)};
return 'HF v3.1 ready'})();
