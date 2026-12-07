window.__nw=null;window.__ns='start';
(async()=>{
const CUT=Date.UTC(2026,10,2,12);const KN=new Set(Object.keys(window.__c));
const PROV={madrid:'madrid-provincia',valencia:'valencia-provincia',malaga:'malaga-provincia',alicante:'alicante-provincia'};
const R={madrid:[40.17,-4.08,40.68,-3.33],valencia:[39.31,-0.70,39.71,-0.28],malaga:[36.50,-4.80,36.90,-3.85],alicante:[38.17,-0.76,38.55,-0.22]};
const AIR={madrid:[[40.4915,-3.5936],[40.4672,-3.5701]],valencia:[[39.4893,-0.4816]],malaga:[[36.6779,-4.4915]],alicante:[[38.2860,-0.5612]]};const OFF=[40.3955,-3.6780];
const BAD=/ocupad|okupa|nuda propiedad|subasta|alquilad[oa]|inquilino|para inversores|rentabilidad|cesi[oó]n de remate|derechos de socio|cooperativ|sin posesi|protecci[oó]n oficial|\bVPP|\bVPO/i;
const NEW=[];const why={};const W=k=>why[k]=(why[k]||0)+1;
for(const [c,slug] of Object.entries(PROV)){for(let pg=1;pg<60;pg++){window.__ns='list '+c+' '+pg;let r=null;
 for(let t=0;t<3&&!r;t++){try{r=await window.__fcS(`/es/comprar/viviendas/${slug}/todas-las-zonas/l${pg>1?'/'+pg:''}?maxPrice=520000&minRooms=3&minBathrooms=2&minSurface=100&sortType=publicationDate`);if(!r.re)r=null}catch(e){await new Promise(z=>setTimeout(z,2000))}}
 if(!r||!r.re.length)break;let old=0;
 for(const e of r.re){const ts=e.date&&e.date.timestamp||0;if(ts<CUT){old++;continue}
  const id=(e.detail['es-ES'].match(/\/(\d{8,9})\/d/)||[])[1];if(!id||KN.has(id)){W('conocida');continue}KN.add(id);
  const F={};e.features.forEach(f=>F[f.key]=f.value);const la=e.coordinates.latitude,lo=e.coordinates.longitude,b=R[c];
  if(!la||la<b[0]||la>b[2]||lo<b[1]||lo>b[3]){W('fuera');continue}
  const p=e.rawPrice||0,m2=F.surface||0,desc=e.description||'';
  if(p>450000||p<50000){W('precio');continue}if(m2<100){W('<100');continue}if((F.rooms||0)<3||(F.bathrooms||0)<2){W('dorm/baños');continue}
  if(e.isOccupied||e.isBareOwnership||e.isAuctioned||e.isRentedWithTenants||BAD.test(desc)){W('ocupada');continue}
  const st=e.buildingSubtype||'';const t=/House|Chalet|Villa|Finca|Rustic|Country|Bungalow/i.test(st)?'c':/Attic|Duplex|Penthouse/i.test(st)?'a':'p';
  if(/GroundFloor/i.test(st)||(F.floor!=null&&F.floor<=5&&t!=='c')||(t==='p'&&/planta baja|\bun bajo\b|piso bajo/i.test(desc.slice(0,400)))){W('bajo');continue}
  const gar=F.parking!=null||F.community_parking!=null||/garaje|parking|plaza de aparcamiento|cochera/i.test(desc);
  const ter=F.terrace!=null||/terraza|solarium|solárium/i.test(desc);const jar=F.private_garden!=null||/jard[ií]n/i.test(desc);const pis=F.swimming_pool!=null||F.community_pool!=null||/piscina/i.test(desc);
  if(t!=='c'&&(!gar||!(ter||jar))){W('piso sin garaje/exterior');continue}
  if(p/m2<700){W('anomalo');continue}
  const fl=[];if(/a reformar|para reformar|necesita reforma|reforma integral|para actualizar/i.test(desc))fl.push('R');if(e.isNewConstruction||/obra nueva|sobre plano|en construcci[oó]n/i.test(desc))fl.push('N');if(/r[uú]stic/i.test(desc))fl.push('S');
  const cm=(desc.match(/comunidad[^0-9€.]{0,40}?(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)/i)||[])[1];const ibi=(desc.match(/\bI\.?B\.?I\.?\b[^0-9€]{0,30}?(\d{1,2}\.\d{3}|\d{2,4})(?:[.,]\d{1,2})?\s*(?:€|eur)?/i)||[])[1];
  const lu=/luminos|mucha luz|luz natural|muy soleado|exterior|orientaci[oó]n sur/i.test(desc)?1:0;
  const x=[];if(ter)x.push('T');if(jar)x.push('J');if(pis)x.push('P');
  NEW.push({id,c,t,la,lo,p,m2,h:F.rooms,b:F.bathrooms,gar:gar?1:0,x:x.join(''),fl:fl.join(''),cm:cm?Math.round(+cm.replace(',','.')):0,ibi:ibi?+ibi.replace('.',''):0,lu,ap:e.coordinates.accuracy?1:0,mun:e.address.municipality||'',z:e.address.neighborhood||e.address.district||'',path:e.detail['es-ES'].replace('/es/comprar/vivienda/','').replace('/d','')})}
 if(old===r.re.length||old>=20)break;await new Promise(z=>setTimeout(z,400))}}
window.__ns='overpass '+NEW.length;
async function q(body){for(let t=0;t<6;t++){try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(body)});if(r.ok)return await r.json()}catch(e){}await new Promise(r=>setTimeout(r,12000))}return null}
const ll=e=>e.lat!=null?[e.lat,e.lon]:e.center?[e.center.lat,e.center.lon]:e.bounds?[(e.bounds.minlat+e.bounds.maxlat)/2,(e.bounds.minlon+e.bounds.maxlon)/2]:null;
const dist=(a,b,c,d)=>Math.hypot((d-b)*111.32*Math.cos(a*Math.PI/180),(c-a)*111.2)*1000;
const P={};
for(const c of Object.keys(PROV)){const pts=NEW.filter(n=>n.c===c);if(!pts.length)continue;
 const bb=[Math.min(...pts.map(n=>n.la))-0.06,Math.min(...pts.map(n=>n.lo))-0.08,Math.max(...pts.map(n=>n.la))+0.06,Math.max(...pts.map(n=>n.lo))+0.08].map(v=>v.toFixed(3)).join(',');window.__ns='overpass '+c;
 const J=await q(`[out:json][timeout:240];(nwr[amenity~"^(clinic|doctors)$"](${bb});nwr[healthcare=centre](${bb});way[leisure=park](${bb});relation[leisure=park](${bb});node[railway=station](${bb});node[railway=halt](${bb});node[railway=tram_stop](${bb});node[station=subway](${bb});node[highway=bus_stop](${bb});nwr[shop=supermarket](${bb});nwr[amenity=school](${bb});nwr[amenity=kindergarten](${bb});${c==='madrid'?'':`nwr[natural=beach](${bb});`});out center bb tags;`);
 const o={cs:[],pk:[],tr:[],me:[],bu:[],su:[],sc:[],ki:[],be:[],ok:!!J};
 if(J)J.elements.forEach(e=>{const p=ll(e);if(!p)return;const t=e.tags||{};const n=t.name||'';
  if(t.amenity==='clinic'||t.amenity==='doctors'||t.healthcare==='centre'){if(/Centro de Salud|Centre de Salut|Consultorio|Ambulatori|Centro Sanitario|Centro de Especialidades|Centre Sanitari|\bC\.?\s?S\.?\b/i.test(n)||t.healthcare==='centre')o.cs.push([p[0],p[1]])}
  else if(t.leisure==='park'){const bb=e.bounds;if(!bb)return;const ha=((bb.maxlat-bb.minlat)*111200)*((bb.maxlon-bb.minlon)*111320*Math.cos(p[0]*Math.PI/180))/10000*0.6;if(ha>=0.3)o.pk.push([p[0],p[1],ha])}
  else if(t.station==='subway'||t.railway==='tram_stop'||t.station==='light_rail'||/metro|tram|ligero/i.test(t.network||'')&&t.railway==='station')o.me.push([p[0],p[1]]);
  else if(t.railway==='station'||t.railway==='halt'){if(!/^(funicular|miniature)$/.test(t.station||'')&&t.usage!=='tourism')o.tr.push([p[0],p[1]])}
  else if(t.highway==='bus_stop')o.bu.push([p[0],p[1]]);
  else if(t.shop==='supermarket')o.su.push([p[0],p[1],t.brand||n]);
  else if(t.amenity==='school')o.sc.push([p[0],p[1],n,/CEIP|C\.?E\.?I\.?P|Colegio P[uú]blico|Col[·.]?legi P[uú]blic|^C\.?P\.?\s|Escuela P[uú]blica|Educaci[oó] Infantil i Prim|Educaci[oó]n Infantil y Primaria|^CRA\b/i.test(n)||/public/i.test(t['operator:type']||'')?1:0]);
  else if(t.amenity==='kindergarten')o.ki.push([p[0],p[1],n]);
  else if(t.natural==='beach'&&(!t.surface||/sand|fine_gravel/.test(t.surface))){if(c==='valencia'&&p[1]<-0.36)return;if(c==='malaga'&&p[0]>36.77)return;o.be.push([p[0],p[1],n])}});
 P[c]=o}
const near=(arr,la,lo,f)=>{let best=null,bd=1e12;for(const x of arr){if(f&&!f(x))continue;const d=dist(la,lo,x[0],x[1]);if(d<bd){bd=d;best=x}}return[best,best?bd:null]};
const within=(arr,la,lo,r)=>{let n=0;for(const x of arr){if(Math.abs(x[0]-la)>r/111000+0.01)continue;if(dist(la,lo,x[0],x[1])<=r)n++}return n};
const short=s=>(s||'').replace(/Col[·.]?legi d'Educaci[oó] Infantil i Prim[aà]ria/i,'CEIP').replace(/Colegio de Educaci[oó]n Infantil y Primaria/i,'CEIP').replace(/Colegio P[uú]blico/i,'CP').replace(/\|/g,'/').slice(0,34);
window.__ns='osrm';const AM={},OM={};
for(const c of Object.keys(PROV)){const ch0=NEW.filter(n=>n.c===c);const dests=[...AIR[c],...(c==='madrid'?[OFF]:[])];
 for(let i=0;i<ch0.length;i+=80){const ch=ch0.slice(i,i+80);const coords=[...ch.map(n=>n.lo.toFixed(5)+','+n.la.toFixed(5)),...dests.map(d=>d[1]+','+d[0])].join(';');const di=dests.map((_,j)=>ch.length+j).join(';');let ok=false;
  for(let t=0;t<4&&!ok;t++){try{const r=await fetch(`https://router.project-osrm.org/table/v1/driving/${coords}?sources=${ch.map((_,j)=>j).join(';')}&destinations=${di}`);const j=await r.json();if(j.durations){ch.forEach((n,s)=>{const a=j.durations[s].slice(0,AIR[c].length).filter(v=>v!=null);AM[n.id]=a.length?Math.round(Math.min(...a)/60):-1;if(c==='madrid'){const v=j.durations[s][AIR[c].length];OM[n.id]=v==null?-1:Math.round(v/60)}});ok=true}}catch(e){}if(!ok)await new Promise(r=>setTimeout(r,3000))}
  await new Promise(r=>setTimeout(r,1100))}}
const B=v=>v==null||v<0?'':Math.round(v).toString(36);const CC={madrid:'m',valencia:'v',malaga:'M',alicante:'a'};
const rows=NEW.map(n=>{const o=P[n.c];const [,cd]=near(o.cs,n.la,n.lo);const [,pd]=near(o.pk,n.la,n.lo,x=>x[2]>=1);let pha=0;for(const x of o.pk){if(Math.abs(x[0]-n.la)>0.02)continue;if(dist(n.la,n.lo,x[0],x[1])<=1000)pha+=x[2]}
 const tr=near(o.tr,n.la,n.lo)[1],me=near(o.me,n.la,n.lo)[1],bu=within(o.bu,n.la,n.lo,400);
 const [s1,sd]=near(o.su,n.la,n.lo),[c1,cd2]=near(o.sc,n.la,n.lo,x=>x[3]),[,kd]=near(o.ki,n.la,n.lo);const n1=within(o.sc,n.la,n.lo,1000);const bd=n.c==='madrid'?null:near(o.be,n.la,n.lo)[1];
 const met=['','',cd==null?'':B(cd/10),pd==null?'':B(pd/10),B(pha),tr==null?'':B(tr/10),me==null?'':B(me/10),B(bu)].join(',');
 return [CC[n.c],(+n.id).toString(36),n.t,short(n.z),B(n.p/100),B(n.m2),n.h,n.b,B(n.la*1e4),B(-n.lo*1e4),n.ap,n.gar,n.x,n.fl,B(n.cm),B(n.ibi),short(s1&&s1[2]),sd==null?'':B(sd/10),short(c1&&c1[2]),cd2==null?'':B(cd2/10),kd==null?'':B(kd/10),n1,bd==null?'':B(bd/100),n.mun,met,B(AM[n.id]),B(OM[n.id]),n.lu,n.path].join('|')});
window.__nw={rows,why,poi:Object.fromEntries(Object.entries(P).map(([k,v])=>[k,[v.ok,v.cs.length,v.pk.length,v.su.length,v.sc.length].join('/')]))};window.__ns='done '+rows.length})();'ok'
