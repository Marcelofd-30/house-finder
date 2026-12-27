// House finder · new listings on Idealista, yaencontre and Todopisos (v3, 21 Nov 2026).
// Paste the whole file into a tab of the portal (www.idealista.com / www.yaencontre.com / www.todopisos.es), then run
//   __PT.start('<portal>') → poll __PT.status until 'done', then read __PT.out; the candidates are kept in window.name (JSON) so that the same tab
//   can then be navigated to https://www.fotocasa.es/es/ where browser_lib.js imports them (__HF.importNew()) for metrics + encode.
// The state (ids already reviewed, last maximum id) lives in the browser's localStorage of each portal ('hf_state'), so nothing has to be copied.
// Use __PT.start('<portal>') and poll __PT.status / __PT.out (runs take minutes).
(()=>{const PT=window.__PT={v:3};const sleep=t=>new Promise(r=>setTimeout(r,t));
const H=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%1000003;return h};PT.hash=H;
const BOX={madrid:[40.10,-4.15,40.70,-3.30],valencia:[39.31,-0.70,39.71,-0.28],malaga:[36.50,-4.80,36.90,-3.85],alicante:[38.17,-0.76,38.55,-0.22]};const MAXP=620000;
const BAD=/ocupad|okupa|nuda propiedad|subasta|alquilad[oa]|inquilino|para inversores|en rentabilidad|rentabilidad (?:del|anual|bruta|neta)|cesi[oó]n de remate|derechos de socio|cooperativ|sin posesi/i;
const num=s=>s==null?null:+String(s).replace(/\./g,'').replace(',','.').replace(/[^\d.]/g,'')||null;
const typ=s=>/chalet|casa|adosad|pareado|villa|finca|bungalow|cortijo|masia|torre|house|row_house|semi|detached/i.test(s)?'c':/[aá]tico|d[uú]plex|penthouse|attic|duplex/i.test(s)?'a':'p';
PT.why={};const W=k=>PT.why[k]=(PT.why[k]||0)+1;
// shared requirement filter on a normalised listing n
PT.keep=n=>{const b=BOX[n.c];if(!n.la||n.la<b[0]||n.la>b[2]||n.lo<b[1]||n.lo>b[3]){W('fuera de las zonas');return false}
 if(!n.p||n.p>MAXP||n.p<50000){W('precio');return false}if((n.m2||0)<100){W('menos de 100 m²');return false}if((n.h||0)<3||(n.b||0)<2){W('dormitorios o baños');return false}
 if(BAD.test(n.desc||'')){W('ocupada, subasta o alquilada');return false}
 if(n.t!=='c'&&((n.floor!=null&&n.floor<=0)||/planta baja|\bun bajo\b|piso bajo|\bbajo con/i.test((n.title||'')+' '+(n.desc||'').slice(0,400)))){W('planta baja');return false}
 if(n.t!=='c'&&(!n.gar||!(n.ter||n.jar))){W('piso sin garaje o sin exterior');return false}if(n.p/n.m2<700){W('precio anómalo');return false}return true};
PT.extra=n=>{const d=n.desc||'';n.gar=n.gar||/garaje|parking|plaza de aparcamiento|cochera/i.test(d);n.ter=n.ter||/terraza|solarium|solárium|azotea/i.test(d);n.jar=n.jar||/jard[ií]n|patio|parcela/i.test(d);n.pis=n.pis||/piscina/i.test(d);n.tr=n.tr||/trastero/i.test(d);
 const fl=[];if(/a reformar|para reformar|necesita reforma|reforma integral|para actualizar/i.test(d))fl.push('R');if(n.nw||/obra nueva|sobre plano|en construcci[oó]n/i.test(d))fl.push('N');if(/r[uú]stic/i.test(d))fl.push('S');if(/\bVP[OPL]+\b|protecci[oó]n oficial|vivienda protegida|precio limitado/i.test(d))fl.push('V');n.fl=fl.join('');
 const cm=(d.match(/comunidad[^0-9€.]{0,40}?(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)/i)||[])[1];n.cm=cm?Math.round(+cm.replace(',','.')):0;const ibi=(d.match(/\bI\.?B\.?I\.?\b[^0-9€]{0,30}?(\d{1,2}\.\d{3}|\d{2,4})(?:[.,]\d{1,2})?\s*(?:€|eur)?/i)||[])[1];n.ibi=ibi?+ibi.replace('.',''):0;
 const x=[];if(n.ter)x.push('T');if(n.jar)x.push('J');if(n.pis)x.push('P');n.x=x.join('');n.desc=d.slice(0,4000);return n};
PT.imf=async urls=>{const R=[];for(const u of urls){try{const r=await fetch(u);if(!r.ok)continue;const bm=await createImageBitmap(await r.blob());const W=48,Hh=48;const c=new OffscreenCanvas(W,Hh);const x=c.getContext('2d');x.drawImage(bm,0,0,W,Hh);const d=x.getImageData(0,0,W,Hh).data;let L=0,sky=0,top=0,gr=0;
 for(let y=0;y<Hh;y++)for(let k=0;k<W;k++){const i=(y*W+k)*4,rr=d[i],g=d[i+1],b=d[i+2];const l=0.299*rr+0.587*g+0.114*b;L+=l;if(y<Hh*0.4){top++;if(b>rr+20&&b>=g&&l>110)sky++}if(g>rr+8&&g>b+8)gr++}R.push([L/(W*Hh),sky/top,gr/(W*Hh)])}catch(e){}}
 if(!R.length)return null;const out=R.filter(f=>f[1]>0.08||f[2]>0.25),ins=R.filter(f=>!(f[1]>0.08||f[2]>0.25));const avg=(a,i)=>a.length?a.reduce((s,f)=>s+f[i],0)/a.length:0;
 return {Lin:Math.round(avg(ins.length?ins:R,0)),out:+(out.length/R.length).toFixed(2),sky:+Math.max(...R.map(f=>f[1])).toFixed(2),gr:+Math.max(...R.map(f=>f[2])).toFixed(2)}};
const get=async(u,tries=4)=>{if(window.__GET)return window.__GET(u,tries);for(let t=0;t<tries;t++){try{const r=await fetch(u);if(r.status===404||r.status===410)return {gone:1,status:r.status};if(r.ok)return {t:await r.text(),url:r.url};}catch(e){}await sleep(2500+t*2500)}return null};
// ---------------- full sweep (pi/sweep.js): every results page, every ad not in the dashboard, slowly ----------------
// o={full:true, until:<ms>, known:[ids already in the dashboard], batch:20, pause:60} · slowGet counts requests, pauses every `batch`
// requests, and when the site stops answering waits 5–8 min (up to 12 times) instead of giving up.
PT.late=o=>o&&o.until&&Date.now()>o.until;
PT.slowGet=async(u,o)=>{PT.nreq=(PT.nreq||0)+1;if(PT.nreq%(o.batch||20)===0)await sleep((o.pause||60)*1000*(0.8+Math.random()*0.4));
 for(let w=0;w<12;w++){const g=await get(u,2);if(g)return g;if(PT.late(o))return null;PT.waits=(PT.waits||0)+1;PT.status='waiting (site slowing down)';await sleep((5+Math.random()*3)*6e4);PT.status='running'}return null};
// ---------------- Idealista ----------------
PT.ID={madrid:'madrid-provincia',valencia:'valencia-provincia',malaga:'malaga-provincia',alicante:'alicante'};
PT.idealistaOneG=async(id,c,G)=>PT.idealistaOne(id,c,G);
PT.idealistaOne=async(id,c,G)=>{const g=await (G||get)(`/inmueble/${id}/`);if(!g||g.gone)return null;const t=g.t;const d=new DOMParser().parseFromString(t,'text/html');
 const cen=(t.match(/center=(-?[\d.]+)%2C(-?[\d.]+)/)||[]);const F=[...d.querySelectorAll('.details-property_features li, .details-property-feature-one li, .details-property-feature-two li')].map(l=>l.textContent.replace(/\s+/g,' ').trim());const fs=F.join(' · ');
 const title=(d.querySelector('.main-info__title-main')||{}).textContent||'';const loc=[...d.querySelectorAll('.header-map-list')].map(l=>l.textContent.trim());
 const pl=(fs.match(/(Bajo|Entreplanta|Planta (\d+)ª|(\d+)ª planta|Sótano|Semisótano)/i)||[]);let floor=null;if(pl[0]){floor=/bajo|s[oó]tano|entreplanta/i.test(pl[0])?0:+(pl[2]||pl[3])}
 const ims=[...new Set((t.match(/https:\/\/img\d*\.idealista\.com\/blur\/WEB_DETAIL[^\/]*\/[^"'\s]+?\.jpg/g)||[]).map(u=>u.replace(/WEB_DETAIL[^\/]*/,'WEB_DETAIL-M-L')))];
 return PT.extra({src:'i',id:String(id),url:`https://www.idealista.com/inmueble/${id}/`,c,t:typ(title.split(/ en venta| en /)[0]),title,la:+cen[1]||null,lo:+cen[2]||null,ap:0,
  p:num((d.querySelector('.info-data-price')||{}).textContent),m2:num((fs.match(/([\d.]+)\s*m² construidos/)||[])[1]),h:num((fs.match(/(\d+) habitaci/)||[])[1]),b:num((fs.match(/(\d+) baños?/)||[])[1]),
  gar:/garaje/i.test(fs),ter:/terraza|balc[oó]n/i.test(fs),jar:/jard[ií]n/i.test(fs),pis:/piscina/i.test(fs),tr:/trastero/i.test(fs),sur:/orientaci[oó]n sur/i.test(fs)?1:0,floor,nw:/obra nueva/i.test(fs),
  mun:loc.length>=2?loc[loc.length-2]:'',z:loc.length>2?loc[0]:'',desc:((d.querySelector('.comment')||{}).textContent||'').replace(/\s+/g,' ').trim(),media:ims})};
PT.idealista=async(S,o)=>{const full=o&&o.full,maxPages=full?500:(+o||25),G=full?(u=>PT.slowGet(u,o)):get;const known=new Set(((o&&o.known)||[]).map(String));const st=S.idealista||{};const seen=new Set((st.seen||[]).map(String));PT.opened=seen;let max=st.max||0;const NEW=[];PT.NEW=NEW;let curMax=0,listed=0;
 for(const [c,slug] of Object.entries(PT.ID)){const base=`/venta-viviendas/${slug}/con-precio-hasta_600000,metros-cuadrados-mas-de_100,de-tres-dormitorios,de-cuatro-cinco-habitaciones-o-mas,dos-banos,tres-banos-o-mas,garaje/`;
  for(let pg=1;pg<=maxPages;pg++){if(PT.late(o))break;const g=await G(base+(pg>1?`pagina-${pg}.htm`:'')+'?ordenado-por=fecha-publicacion-desc');if(!g||g.gone)break;const d=new DOMParser().parseFromString(g.t,'text/html');
   const ids=[...d.querySelectorAll('article.item[data-element-id]')].map(a=>+a.dataset.elementId).filter(Boolean);if(!ids.length)break;listed+=ids.length;ids.forEach(i=>{if(i>curMax)curMax=i});
   const thr=full?0:max||(Math.max(...ids)-50000);let old=0;
   for(const id of ids){if(PT.late(o))break;if(id<=thr){old++;continue}if(seen.has(String(id))||known.has(String(id))){W('ya vista');continue}
    await sleep(900);const n=full?await PT.idealistaOneG(id,c,G):await PT.idealistaOne(id,c);if(!n){W('no se pudo leer');continue}seen.add(String(id));if(PT.keep(n)){n.im=await PT.imf(n.media.slice(0,10));NEW.push(n)}}
   if(!full&&old>=ids.length*0.7)break;await sleep(700)}}
 S.idealista={max:Math.max(max,curMax),seen:[...seen].slice(full?-30000:-6000)};return {NEW,listed}};
// Idealista availability from the RESULTS pages (27 Dec 2026): one page = ~30 ads with their price, so the daily check needs
// ~30–60 requests instead of ~900 ad pages (Idealista slows us down after ~60). Ads not in the results are checked one by one.
// o={maxPages:80, pause:[3,6] s, cities:['madrid',…]} → {P:{id:price}, cities:{c:{pages,ads,ok,why}}}
PT.idList=async o=>{o=o||{};const P={},C={},mp=o.maxPages||80,[pa,pb]=o.pause||[3,6];
 const blocked=t=>/captcha|geo\.captcha-delivery|Un momento|Just a moment|attention required/i.test(t);
 for(const c of (o.cities||Object.keys(PT.ID))){const slug=PT.ID[c];if(!slug)continue;const base=`/venta-viviendas/${slug}/con-precio-hasta_600000,metros-cuadrados-mas-de_100,de-tres-dormitorios,de-cuatro-cinco-habitaciones-o-mas,dos-banos,tres-banos-o-mas,garaje/`;
  const R=C[c]={pages:0,ads:0,ok:false};let prevFirst=null;const n0=Object.keys(P).length;
  for(let pg=1;pg<=mp;pg++){let g=null,d=null,arts=[];
   for(let t=0;t<3;t++){g=await get(base+(pg>1?`pagina-${pg}.htm`:''),2);if(g&&!g.gone){d=new DOMParser().parseFromString(g.t,'text/html');arts=[...d.querySelectorAll('article.item[data-element-id]')];if(arts.length||!blocked(g.t))break}
    PT.status=`id_list ${c} p${pg}: bloqueado, espero`;await sleep(60000*(t+1))}
   if(!g||g.gone){R.why='no se pudo leer la página '+pg;break}
   if(!arts.length){if(blocked(g.t)){R.why='bloqueado en la página '+pg;break}R.ok=true;break}      // past the last page
   const first=arts[0].dataset.elementId;if(first===prevFirst){R.ok=true;break}prevFirst=first;   // Idealista repeats the last page
   for(const a of arts){const id=a.dataset.elementId;const pr=a.querySelector('.item-price');const p=pr?num(pr.firstChild?pr.firstChild.textContent:pr.textContent):null;if(id&&p)P[id]=p}
   R.pages=pg;R.ads=Object.keys(P).length-n0;PT.status=`id_list ${c} p${pg} (${R.ads})`;
   if(arts.length<20){R.ok=true;break}
   await sleep((pa+Math.random()*(pb-pa))*1000)}}
 return {P,cities:C}};
// ---------------- yaencontre ----------------
PT.YE={madrid:'madrid-provincia',valencia:'valencia-valencia-provincia',malaga:'malaga-provincia',alicante:'alicante-alacant-provincia'};
const yState=t=>{const m=t.match(/__INITIAL_STATE__ = JSON\.parse\(atob\("([^"]+)"/);return m?JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]),c=>c.charCodeAt(0)))):null};
const yFind=(o,k,d=0)=>{if(!o||typeof o!=='object'||d>8)return null;if(k in o&&o.reference)return o;for(const x in o){const r=yFind(o[x],k,d+1);if(r)return r}return null};
PT.yaencontreOne=async(it,c,G)=>{let x=it;const g=await (G||get)(it.url);if(g&&!g.gone){const S=yState(g.t);const full=S&&yFind(S.details||S,'businessFeatures');if(full)x={...it,...full}}
 const ch=(x.characteristics||[]).join(' · ');const bf=JSON.stringify(x.businessFeatures||{});const has=k=>new RegExp(k,'i').test(bf)||new RegExp(k,'i').test(ch);
 const fm=(ch.match(/Planta (\d+)|Planta baja|Bajo/i)||[]);const floor=fm[0]?(/baja|bajo/i.test(fm[0])?0:+fm[1]):null;const id=String(x.reference).split('-').pop();
 return PT.extra({src:'y',id,ref:x.reference,url:'https://www.yaencontre.com'+x.url,c,t:x.family==='HOUSE'?'c':/PENTHOUSE|DUPLEX|ATTIC/i.test(x.subfamily||x.title||'')?'a':typ((x.title||'').split(' en ')[0]),title:x.title||'',la:x.address&&x.address.geoLocation&&x.address.geoLocation.lat,lo:x.address&&x.address.geoLocation&&x.address.geoLocation.lon,ap:x.address&&x.address.addressVisibility==='SPECIFIC'?1:0,
  p:x.price,m2:x.area,h:x.rooms,b:x.bathrooms,gar:has('GARAGE|Garaje'),ter:has('TERRACE|Terraza'),jar:has('GARDEN|Jard'),pis:has('POOL|Piscina'),tr:has('STORAGE|Trastero'),floor,nw:!!x.isNewConstruction,
  mun:((x.address&&x.address.qualifiedName)||'').split(',').slice(-2,-1)[0]?.trim()||'',z:((x.address&&x.address.qualifiedName)||'').split(',')[0]||'',desc:(x.description||'').replace(/\s+/g,' '),media:(x.images||[]).map(i=>'https://media.yaencontre.com/img/photo/w1024/'+i.slug+'.webp')})};
PT.yaencontre=async(S,o)=>{const full=o&&o.full,maxPages=full?400:(+o||12),G=full?(u=>PT.slowGet(u,o)):get;const known=new Set(((o&&o.known)||[]).map(String));const st=S.yaencontre||{};const seen=new Set(st.seen||[]);PT.opened=seen;const first=!full&&!(st.seen&&st.seen.length);const NEW=[];PT.NEW=NEW;let listed=0;
 const idSeen=new Set(((S.idealista||{}).seen||[]).map(String));
 for(const [c,slug] of Object.entries(PT.YE))for(const fam of ['casas','pisos']){
  for(let pg=1;pg<=(first?3:maxPages);pg++){if(PT.late(o))break;const u=`/venta/${fam}/${slug}/f-garaje${pg>1?'/pag-'+pg:''}/o-recientes`;const g=await G(u);if(!g||g.gone)break;const Sx=yState(g.t);if(!Sx)break;const it=Sx.results.currentPageItems;const items=it.sortedItems.map(k=>it.byId[k]&&it.byId[k].item).filter(Boolean);if(!items.length)break;listed+=items.length;let old=0;
   for(const x of items){if(PT.late(o))break;const yid=String(x.reference).split('-').pop();if(full?known.has(yid):seen.has(x.reference)){old++;continue}seen.add(x.reference);if(first){W('primera vez: solo se registra');continue}
    if(idSeen.has(String(x.reference).split('-').pop())){W('ya vista en Idealista');continue}
    const pre={c,la:x.address&&x.address.geoLocation&&x.address.geoLocation.lat,lo:x.address&&x.address.geoLocation&&x.address.geoLocation.lon,p:x.price,m2:x.area,h:x.rooms,b:x.bathrooms,t:fam==='casas'?'c':'p',gar:1,ter:1,desc:x.description||''};if(!PT.keep(pre))continue;
    await sleep(800);const n=await PT.yaencontreOne(x,c,full?G:null);if(n&&PT.keep(n)){n.im=await PT.imf(n.media.slice(0,10));NEW.push(n)}}
   if(!full&&old>=items.length*0.7)break;await sleep(600)}}
 S.yaencontre={seen:[...seen].slice(-12000)};return {NEW,listed}};
// ---------------- Todopisos (no date order: sweeps every result page and opens only ids above the last maximum) ----------------
PT.TP={madrid:'madrid',valencia:'valencia',malaga:'malaga',alicante:'alicante'};
PT.todopisosOne=async(id,c)=>{const g=await get('/inmueble/'+id,6);if(!g||g.gone)return null;const h=g.t;if(!/block-caracteristicas/.test(h))return null;const d=new DOMParser().parseFromString(h,'text/html');
 const title=(h.match(/<title>([^<]*)/)||[])[1]||'';const info=(d.querySelector('.block-info')||{}).innerText||'';const car=((d.querySelector('.block-caracteristicas')||{}).innerText||'').replace(/\s+/g,' ');
 const pm=(h.match(/"params":\{"latitude":"(-?[\d.]+)","longitude":"(-?[\d.]+)"(?:,"precision":"(\w+)")?/)||[]);const iv=info.replace(/\s+/g,' ').match(/([\d.]+) € .*?([\d.]+) m² (\d+) (\d+)/)||[];
 const desc=[...d.querySelectorAll('p,div')].map(e=>e.childElementCount<3?e.textContent.replace(/\s+/g,' ').trim():'').filter(s=>s.length>150&&!/\{|adsbygoogle|cookies/i.test(s)).sort((a,b)=>b.length-a.length)[0]||'';
 const fm=(car.match(/Planta: (\w+)/i)||[])[1];const floor=fm==null?null:/baj/i.test(fm)?0:(+fm||null);
 return PT.extra({src:'t',id:String(id),url:'https://www.todopisos.es/inmueble/'+id,c,t:typ(title.split(' en ')[0]),title,la:+pm[1]||null,lo:+pm[2]||null,ap:pm[3]==='moved'?0:1,p:num((title.match(/por ([\d.]+)\s*€/)||[])[1])||num(iv[1]),m2:num(iv[2]),h:+iv[3]||null,b:+iv[4]||null,
  gar:/Garaje: Si/i.test(car),ter:/Terraza: Si|Balc[oó]n: Si/i.test(car),jar:/Jard[ií]n: Si|Parcela/i.test(car),pis:/Piscina: Si/i.test(car),tr:/Trastero: Si/i.test(car),floor,mun:(title.match(/ en (.+?) por /)||[])[1]||'',z:'',desc,media:[]})};
PT.todopisos=async(S,o)=>{const full=o&&o.full,minutes=full?600:(+o||25);const known=new Set(((o&&o.known)||[]).map(String));const st=S.todopisos||{};const seen=new Set((st.seen||[]).map(String));PT.opened=seen;const max=st.max||0;const T0=Date.now();const NEW=[];PT.NEW=NEW;let listed=0,curMax=0;const cand=[];
 for(const [c,slug] of Object.entries(PT.TP)){for(let start=0;start<6000;start+=30){if(Date.now()-T0>minutes*6e4){W('tiempo agotado en el listado');break}
  const g=await get(`/comprar/vivienda/${slug}/todas-las-zonas/f-garaje,-600000euros,100-m2,3-habitaciones,2-banos${start?'?start='+start:''}`,6);if(!g||g.gone)break;
  const ids=[...new Set([...g.t.matchAll(/\/inmueble\/(\d+)/g)].map(m=>+m[1]))];if(!ids.length)break;listed+=ids.length;ids.forEach(i=>{if(i>curMax)curMax=i});
  ids.forEach(i=>{if(full?(!known.has(String(i))&&!seen.has(String(i))):(max&&i>max&&!seen.has(String(i))))cand.push([i,c])});if(ids.length<30)break;if(PT.late(o))break;await sleep(1800)}}
 if(full)PT.status='opening '+cand.length+' ads';
 for(const [id,c] of cand){if(PT.late(o))break;if(seen.has(String(id)))continue;seen.add(String(id));await sleep(1800);const n=await PT.todopisosOne(id,c);if(n&&PT.keep(n))NEW.push(n)}
 S.todopisos={max:Math.max(max,curMax),seen:[...seen].slice(full?-30000:-6000)};if(!max)W('primera vez: solo se registra el máximo');return {NEW,listed}};
// ---------------- availability + price of listings already in the dashboard (state/id_check.txt, state/ye_check.txt) ----------------
// photo of each checked ad (the page is already open for the check: no extra visit); read and emptied by pi/update.js after each batch
PT.ph={};PT.og=(k,h)=>{const m=h.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/)||h.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/);if(m)PT.ph[k]=[m[1].replace(/&amp;/g,'&')]};
PT.check=async(portal,list,conc=3)=>{const items=list.split(',').filter(Boolean).map(s=>[s.slice(0,-2),s.slice(-2)]);const dead=[],ch=[],fail=[];let i=0;PT.cs={done:0,n:items.length};
 async function one(key){if(portal==='idealista'){const id=parseInt(key,36);const g=await get(`/inmueble/${id}/`);if(!g)throw 'x';if(g.gone||!g.url.includes(String(id)))return {g:1};const d=new DOMParser().parseFromString(g.t,'text/html');const pr=d.querySelector('.info-data-price');if(!pr){if(/desactivad|ya no est[aá]|no est[aá] disponible/i.test(g.t))return {g:1};throw 'x'}PT.og('i'+id,g.t);return {p:num(pr.textContent)}}
  const [a,b]=key.split('-').map(v=>parseInt(v,36));const g=await get(`/venta/piso/inmueble-${a}-${b}`);if(!g)throw 'x';if(g.gone)return {g:1};const S=yState(g.t);const x=S&&yFind(S.details||S,'businessFeatures');if(!x)return {g:1};PT.og('y'+b,g.t);return {p:x.price}}
 async function w(){while(i<items.length){const [k,cc]=items[i++];let ok=0;for(let t=0;t<3&&!ok;t++){try{const x=await one(k);ok=1;if(x.g)dead.push(k);else if(x.p&&(x.p%1296).toString(36).padStart(2,'0')!==cc)ch.push(k+':'+x.p.toString(36))}catch(e){await sleep(3000)}}if(!ok)fail.push(k);PT.cs.done++;await sleep(700)}}
 await Promise.all(Array.from({length:conc},w));PT.checkOut={dead:dead.join(','),ch:ch.join(','),fail:fail.length,h:H(dead.join(',')+'|'+ch.join(','))};PT.failIds=fail;return PT.checkOut};
// ---------------- runner ----------------
PT.run=async(portal,o)=>{PT.why={};PT.nreq=0;PT.waits=0;let S={};try{S=JSON.parse(localStorage.getItem('hf_state')||'{}')}catch(e){}PT.status='running '+portal;
 const r=await PT[portal](S,o);try{localStorage.setItem('hf_state',JSON.stringify(S))}catch(e){}PT.NEW=r.NEW;let prev=[];try{const w=JSON.parse(window.name||'{}');if(Array.isArray(w.NEW))prev=w.NEW}catch(e){}
 window.name=JSON.stringify({NEW:[...prev.filter(p=>!r.NEW.some(n=>n.src===p.src&&n.id===p.id)),...r.NEW]});PT.status='done';PT.out={portal,listed:r.listed,new:r.NEW.length,why:PT.why,max:(S[portal]||{}).max||null,seen:((S[portal]||{}).seen||[]).length};return PT.out};
PT.start=(portal,o)=>{PT.status='starting';PT.out=null;PT.NEW=[];PT.run(portal,o).catch(e=>{PT.status='error '+e})};
return 'PT v3 ready'})();
