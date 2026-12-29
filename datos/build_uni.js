const fs=require('fs');
const R=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const A=R('all0.json'),U=R('fcupd.json'),PL=R('osm_pl.json'),CO=R('osm_co.json');
// 9 Nov recheck
const N9={dead:fs.readFileSync('m/fc_dead_nov9.txt','utf8').trim().split(',').map(x=>String(parseInt(x,36))),ch:Object.fromEntries(fs.readFileSync('m/fc_ch_nov9.txt','utf8').trim().split(',').map(x=>{const[a,b]=x.split(':');return[String(parseInt(a,36)),parseInt(b,36)]}))};
// live updates from the daily routine (update/RUNBOOK.md): m/live_dead.txt and m/live_price.txt, lines "YYYY-MM-DD|f|..." or "|t|"
const TODAY=process.env.HF_TODAY||new Date().toISOString().slice(0,10);
const LIVE={fdead:new Set(),tdead:new Set(),fprice:{},tprice:{},dead:new Set(),price:{},pdate:{},today:TODAY,nDead:0,nCh:0,nDown:0};
if(fs.existsSync('m/live_dead.txt'))fs.readFileSync('m/live_dead.txt','utf8').trim().split('\n').filter(Boolean).forEach(l=>{const[dt,src,ids]=l.split('|');(ids||'').split(',').filter(Boolean).forEach(x=>{const id=String(parseInt(x.split('-').pop(),36));LIVE.dead.add(src+id);if(src==='t')LIVE.tdead.add(id);if(src==='f')LIVE.fdead.add(id);if(dt===TODAY)LIVE.nDead++})});
if(fs.existsSync('m/live_price.txt'))fs.readFileSync('m/live_price.txt','utf8').trim().split('\n').filter(Boolean).forEach(l=>{const[dt,src,lst]=l.split('|');(lst||'').split(',').filter(Boolean).forEach(x=>{const[a,b]=x.split(':');const id=String(parseInt(a.split('-').pop(),36)),p=parseInt(b,36);const M=src==='t'?LIVE.tprice:src==='f'?LIVE.fprice:{};const prev=M[id];M[id]=p;LIVE.price[src+id]=p;LIVE.pdate[src+id]=dt;LIVE.pprev=LIVE.pprev||{};LIVE.pprev[src+id]=prev;if(dt===TODAY){LIVE.nCh++}})});
global.__LIVE=LIVE;
const dead9=new Set([...N9.dead,...LIVE.fdead]);Object.assign(U.ch,N9.ch,LIVE.fprice);let nDead9=0,nDrop9=0;
const TP=fs.existsSync('tp.json')?R('tp.json'):[];
const ID=fs.existsSync('idcheck.json')?R('idcheck.json'):{dead:[]};
const card=(h,p)=>[h,p];
const CITIES={
 Madrid:{itp:0.06,ajd:0.0075,office:[40.3955,-3.6780],air:[40.4915,-3.5936],center:[40.4168,-3.7038],bounds:[[40.17,-4.08],[40.68,-3.33]],
  refs:[["Oficina",40.3955,-3.6780],["T4",40.4915,-3.5936]],
  reg:{"Sur":[],"Suroeste":[],"Madrid capital":[],"Este y Henares":[],"Oeste":[],"Norte":[]},
  cards:[card("Sur · Leganés y Fuenlabrada",'<span class="chip c5">C-5</span> directo a Méndez Álvaro, unos 15–25 min. La mejor combinación de precio y trayecto.'),
   card("Aeropuerto (Barajas T4)","Lo más cómodo: Alcobendas, Sanse y Paracuellos (10–15 min por la M-12) y Coslada o San Fernando (13–17 min). Torrejón está a unos 20 min, pero la A-2 se atasca por la mañana; la M-21 es la alternativa."),
   card("Suroeste · Navalcarnero, Arroyomolinos, El Álamo",'<span class="chip bus">Bus</span> sin tren: coche por la A-5 o la A-42, 35–50 min a la oficina. A cambio, casas de 4–5 dormitorios con jardín por 380–480k.'),
   card("Impuestos","ITP del 6 %: el más bajo de las cuatro. Una casa de 400.000 € sale por unos 426.500 € con notaría y registro.")]},
 Valencia:{itp:0.09,ajd:0.014,center:[39.4699,-0.3763],air:[39.4893,-0.4816],bounds:[[39.31,-0.70],[39.71,-0.28]],refs:[["Aeropuerto",39.4893,-0.4816]],reg:{},
  cards:[card("Norte residencial · Bétera, La Pobla, L'Eliana, Náquera","Chalets con parcela y piscina por 280–450k. Mucho espacio, pero coche para todo y el colegio suele quedar a 1–2 km."),
   card("L'Horta Nord · Puçol, Massamagrell, El Puig","Adosados y casas de pueblo de 4–5 dormitorios por 300–430k, a 3–5 km de la playa y con tren a Valencia."),
   card("Horta Sud · Alfafar, Catarroja, Albal, Silla","Adosados de 4 dormitorios por 270–390k con súper y colegio cerca. <b>Ojo:</b> fue la zona más afectada por la DANA de 2024; consultad el mapa de zonas inundables."),
   card("Impuestos","ITP del 9 % en la Comunitat Valenciana: una casa de 400.000 € sale por unos 438.500 €.")]},
 "Málaga":{itp:0.07,ajd:0.012,center:[36.7202,-4.4203],air:[36.6749,-4.4991],bounds:[[36.50,-4.80],[36.90,-3.85]],refs:[["Aeropuerto",36.6749,-4.4991]],reg:{},
  cards:[card("Málaga ciudad","Pocas casas: adosados de 4 dormitorios por 300–400k en Churriana o El Molinillo, y pisos grandes con terraza por 330–440k."),
   card("Costa del Sol oeste · Benalmádena, Fuengirola, Mijas","Casas de 4 dormitorios a menos de 2 km de la playa por 420–500k. Lo más caro y turístico, con colegios internacionales."),
   card("Axarquía · Vélez-Málaga, Rincón, Torrox","Lo más barato para una casa grande: 220–400k en Vélez, a 4 km del mar. A 30–40 min del aeropuerto."),
   card("Impuestos","ITP del 7 % en Andalucía: una casa de 400.000 € sale por unos 430.500 €.")]},
 Alicante:{itp:0.09,ajd:0.014,center:[38.3452,-0.4810],air:[38.2822,-0.5582],bounds:[[38.17,-0.76],[38.55,-0.22]],refs:[["Aeropuerto",38.2822,-0.5582]],reg:{},
  cards:[card("Santa Pola y Gran Alacant","Adosados y bungalows de 4–5 dormitorios por 230–380k a 1 km de la playa. En invierno es tranquilo: mucha segunda residencia."),
   card("Sant Joan, Mutxamel, El Campello","La zona más familiar: casas de 4–5 dormitorios por 300–450k, cerca de la playa de San Juan, con colegios y TRAM."),
   card("Elche y su campo","Lo más barato: chalets con parcela y piscina por 250–400k cerca del aeropuerto. La playa queda a 5–15 km."),
   card("Impuestos","ITP del 9 %: una casa de 400.000 € sale por unos 438.500 €.")]}};
// regions from data order
const regOrder={Madrid:["Sur","Suroeste","Madrid capital","Este y Henares","Oeste","Norte"],
 Valencia:["València ciudad","Horta Nord (costa norte)","Norte residencial","Oeste","Horta Sud"],
 "Málaga":["Málaga ciudad","Costa del Sol oeste","Guadalhorce e interior","Axarquía (costa este)"],
 Alicante:["Alicante ciudad","Sant Joan, Mutxamel y El Campello","San Vicente del Raspeig","Santa Pola y Gran Alacant","Elche","Villajoyosa"]};
const dead=new Set(U.dead);const idDead=new Set(ID.dead||[]);
const fcId=u=>(u.match(/fotocasa.*\/(\d{8,9})(\/d)?$/)||[])[1];
const L=[];let nDead=0,nDrop=0,nCh=0,nDown=0;const stats={};
for(const d0 of A){const d={...d0};
 let s=d.s?d.s.map(x=>[...x]):[["Fotocasa",d.url]];
 let fid=null;s=s.filter(x=>{const id=fcId(x[1]);if(id){fid=id;if(dead.has(id)){nDead++;return false}}if(/idealista/.test(x[1])&&idDead.has((x[1].match(/(\d+)\/?$/)||[])[1]))return false;return true});
 if(!s.length){nDrop++;(stats[d.c]=stats[d.c]||{gone:0}).gone++;continue}
 const s9=s.filter(x=>{const id=fcId(x[1]);if(id&&dead9.has(id)){nDead9++;return false}return true});const n9only=new Set(N9.dead);const drop9o=!s.filter(x=>{const id=fcId(x[1]);return !(id&&n9only.has(id))}).length;const drop9=!s9.length;if(!drop9)s=s9;
 const o={c:d.c,src:d.cur?"c":"f",mun:d.mun,z:d.z||"",t:d.t,n:d.n,p:d.p,a:d.a,h:d.h,b:d.b,g:d.g,x:d.x,w:d.w||"",s,note:d.note||"",lat:d.lat,lng:d.lng,su:d.su,cp:d.cp,ki:d.ki,n1:d.n1,reg:d.reg};
 if(d.cur)o.cur=1;if(d.ap)o.ap=1;
 if(d.c==="Madrid"){o.com=d.com;o.air=d.air;o.trf=d.trf}else o.beach=d.beach;
 if(fid&&U.ch[fid]&&U.ch[fid]!==d.p){nCh++;if(U.ch[fid]<d.p){o.pd=d.p;nDown++;if(LIVE.fprice[fid]===U.ch[fid])o.pdd=LIVE.pdate['f'+fid]}o.p=U.ch[fid]}
 if(fid&&U.ex[fid]){const [c,ibi,res]=U.ex[fid];if(c>=20&&c<=300)o.cm=c;if(ibi>=80&&ibi<=3000)o.ibi=ibi;if(res)o.w=(o.w?o.w+" · ":"")+"Posible reserva: confírmalo"}
 if(s.every(x=>/pisos\.com|habitaclia/.test(x[1])))o.w=(o.w?o.w+" · ":"")+"Sin comprobar hoy";
 if(o.mun==="Otros")o.mun=d.mun;
 if(drop9o)o._drop=1;else if(drop9)o._drop2=1;L.push(o)}
// todopisos rows + metrics
const MM=require('./merge_metrics.js')(L,CITIES,R);
nDrop9=MM.nDrop9;
// 14 Nov: taste scores calibrated on the family's 5 favourite listings; drop ads gone since 9 Nov
const TS=require('./taste.js');const TM=R(fs.existsSync('m/taste2.json')?'m/taste2.json':'m/taste.json');const VV=fs.existsSync('m/vis.json')?R('m/vis.json'):{};let nGone14=0,nTz=0;
for(let i=L.length-1;i>=0;i--){const d=L[i];const fcl=d.s.find(x=>/fotocasa/.test(x[1]));const tpl=d.s.find(x=>/todopisos/.test(x[1]));
 const fid=fcl&&fcId(fcl[1]);const key=fid?'f'+fid:tpl?'t'+(tpl[1].match(/inmueble\/(\d+)/)||[])[1]:null;const m=(key&&TM[key])||d._tz;const vk=d._vk;delete d._tz;delete d._vk;
 if(m&&m.gone){if(d.s.length===1){L.splice(i,1);nGone14++;continue}d.s=d.s.filter(x=>x!==fcl)}
 if(m&&!m.gone){const x={...m,t:d.t};const xs=d.x.join(' ');if(/Terraza|Solárium|Azotea/.test(xs))x.fl|=1<<TS.B.ter;if(/Jardín|Patio|Huerto/.test(xs))x.fl|=1<<TS.B.jar;if(/Piscina/.test(xs))x.fl|=1<<TS.B.pis;if(d.g==='sí')x.fl|=1<<TS.B.gar;if(x.floor==null&&d.t==='atico')x.floor=9;x.a=d.a;x.h=d.h;x.b=d.b;const p=TS.parts(x);d.tz={ext:p.ext,esp:p.esp,urb:p.urb,luz:p.luz,foto:p.foto,tipo:p.tipo,tr:p.tr,extTxt:p.extTxt,espTxt:p.espTxt,urbTxt:p.urbTxt,luzTxt:p.luzTxt,fotoTxt:p.fotoTxt,idx:TS.idx(p)};nTz++;
  if(p.arf&&!/reform/i.test(d.w||''))d.w=(d.w?d.w+' · ':'')+'Para reformar';}
 const kv=key&&VV[key]?key:vk&&VV[vk]?vk:null;if(kv){d.vv=VV[kv][0];d.vn=VV[kv][1]}}
console.log('taste',nTz,'gone14',nGone14);
for(const c of Object.keys(CITIES)){const ks=regOrder[c];CITIES[c].reg=Object.fromEntries(ks.map(k=>[k,[]]));
 L.filter(d=>d.c===c&&!ks.includes(d.reg)).forEach(d=>{console.log('noreg',c,d.reg,d.mun)})}
// base
const MAD=R('muni.json'),G=R('geo.json'),G2=R('geo2.json');
const enc=(mp)=>mp.p.map(([city,s])=>s);
const B={Madrid:{o:[-3.98,40.15,1000],mp:enc(MAD),m:[...G.m,...G2.m],t:[...G.t,...G2.t],w:[...G.w,...G2.w]}};
const bbs={Valencia:[-0.72,39.30],"Málaga":[-4.80,36.48],Alicante:[-0.78,38.15]};const fk={Valencia:'V',"Málaga":'M',Alicante:'A'};
for(const c of Object.keys(bbs)){const mp=R('muni'+fk[c]+'.json'),g=R('geo'+fk[c]+'.json');B[c]={o:[...bbs[c],1000],mp:enc(mp),m:g.m,t:g.t,w:g.w,co:CO[c],oc:[0,0,1000]}}
for(const c of Object.keys(B))B[c].pl=PL[c].split('^').map(s=>{const[n,r,x,y]=s.split('~');return[n,+r,+x,+y]});
const n=c=>L.filter(d=>d.c===c).length;
const drop=[
 `Revisión del 9 de noviembre: ${N9.dead.length} anuncios de Fotocasa ya no están publicados y ${Object.keys(N9.ch).length} han cambiado de precio; de Todopisos, ${MM.nTpDead} han desaparecido y ${MM.nTpCh} han cambiado de precio.`,
 `Revisiones del 14 y 21 de noviembre: ${nGone14} anuncios más ya no están publicados. ${nTz} viviendas tienen su análisis de texto y fotos para la puntuación «parecido a vuestros favoritos» (recalibrada el 21 con los 4 chalets).`,
 `${MM.nNew} viviendas nuevas publicadas en Fotocasa desde el 3 de noviembre (marcadas como «Nueva»).`,
 `${nCh} tienen hoy un precio distinto al de la primera revisión (${nDown} han bajado; lo verás marcado en la tarjeta).`,
 ...MM.notes,
 `En todas las ciudades se descartan plantas bajas, pisos sin garaje o sin terraza/jardín, pisos de menos de 110 m², anuncios ocupados, en nuda propiedad, subasta, alquilados o de cooperativa, y precios por m² anormalmente bajos.`];
function D_TP_NOTES(){try{return R('tp_notes.json')}catch(e){return[]}}
// ---- history ledger (m/historico.json): every home ever listed, first/last seen, price changes, date retired ----
const HIS=fs.existsSync('m/historico.json')?R('m/historico.json'):{};const hk=d=>{const u=d.s[0][1];const m=u.match(/fotocasa.*\/(\d{8,9})\/d|todopisos\.es\/inmueble\/(\d+)|idealista\.com\/inmueble\/(\d+)|yaencontre\.com.*inmueble-\d+-(\d+)/);return m?(m[1]?'f'+m[1]:m[2]?'t'+m[2]:m[3]?'i'+m[3]:'y'+m[4]):u};
const liveDate={};if(fs.existsSync('m/live_dead.txt'))fs.readFileSync('m/live_dead.txt','utf8').trim().split('\n').filter(Boolean).forEach(l=>{const[dt,src,ids]=l.split('|');(ids||'').split(',').filter(Boolean).forEach(x=>{liveDate[src+parseInt(x.split('-').pop(),36)]=dt})});
const act=new Set();let nHisNew=0,nHisGone=0;
const AL={};for(const [k,h] of Object.entries(HIS))(h.al||[k]).forEach(a=>{if(!AL[a])AL[a]=k});
for(const d of L){const al=d.s.map(x=>hk({s:[x]}));const k=al.map(a=>HIS[a]?a:AL[a]).find(Boolean)||hk(d);act.add(k);d.hk=k;let h=HIS[k];
 if(!h){h=HIS[k]={first:d.nd&&d.nd<TODAY?d.nd:TODAY,c:d.c,mun:d.mun,z:d.z,t:d.t,a:d.a,h:d.h,b:d.b,url:d.s[0][1],src:d.s[0][0],ph:d.pd?[['',d.pd],[TODAY,d.p]]:[[TODAY,d.p]]};nHisNew++}
 h.last=TODAY;h.st='activa';delete h.gone;h.al=[...new Set([...(h.al||[]),...al])];h.ok=d.ok?1:0;const lp=h.ph[h.ph.length-1][1];if(lp!==d.p)h.ph.push([TODAY,d.p]);d.ph=h.ph;d.first=h.first}
for(const [k,h] of Object.entries(HIS)){if(act.has(k)||h.st!=='activa')continue;const dk=(h.al||[k]).map(x=>liveDate[x]).filter(Boolean).sort().pop();h.st=dk?'retirada':'fuera';h.gone=dk||TODAY;nHisGone++}
fs.writeFileSync('m/historico.json',JSON.stringify(HIS));
// 29 Dec: only the cities in cities.json go to the dashboard and the daily checks (the other cities' data is kept untouched)
const KEEP=(fs.existsSync('cities.json')?R('cities.json').cities:null)||Object.keys(CITIES);
for(const c of Object.keys(CITIES))if(!KEEP.includes(c))delete CITIES[c];
for(let i=L.length-1;i>=0;i--)if(!KEEP.includes(L[i].c))L.splice(i,1);
const HIST=Object.entries(HIS).filter(([k,h])=>h.st==='retirada'&&KEEP.includes(h.c)).map(([k,h])=>({k,al:h.al,c:h.c,mun:h.mun,t:h.t,a:h.a,h:h.h,url:h.url,src:h.src,first:h.first,gone:h.gone,ph:h.ph})).sort((x,y)=>y.gone.localeCompare(x.gone));
console.log('historico',Object.keys(HIS).length,'new',nHisNew,'retired now',nHisGone,'retired total',HIST.length);
// state for the next daily check (update/RUNBOOK.md)
fs.mkdirSync('state',{recursive:true});
{const LM=[...L.filter(d=>d.c==='Madrid'),...L.filter(d=>d.c!=='Madrid')]; // Madrid first: the daily check always covers Madrid first
 const fc=[],tp=[];for(const d of LM){const fl=d.s.find(x=>fcId(x[1]));if(fl){fc.push((+fcId(fl[1])).toString(36)+(Math.round(d.p)%1296).toString(36).padStart(2,'0'));continue}const t=d.s.find(x=>/todopisos/.test(x[1]));if(t)tp.push((+t[1].match(/inmueble\/(\d+)/)[1]).toString(36)+(Math.round(d.p)%1296).toString(36).padStart(2,'0'))}
 const oth={i:[],y:[]},nm={i:0,y:0};for(const d of LM){const n0=[oth.i.length,oth.y.length];for(const x of d.s){const m=x[1].match(/idealista\.com\/inmueble\/(\d+)/);if(m)oth.i.push((+m[1]).toString(36)+(Math.round(d.p)%1296).toString(36).padStart(2,'0'));const y=x[1].match(/yaencontre\.com(\/venta\/[^\s]+?inmueble-(\d+)-(\d+))$/);if(y)oth.y.push((+y[2]).toString(36)+'-'+(+y[3]).toString(36)+(Math.round(d.p)%1296).toString(36).padStart(2,'0'))}if(d.c==='Madrid'){nm.i+=oth.i.length-n0[0];nm.y+=oth.y.length-n0[1]}}
 fs.writeFileSync('state/check_madrid.json',JSON.stringify(nm));
 fs.writeFileSync('state/id_check.txt',oth.i.join(','));fs.writeFileSync('state/ye_check.txt',oth.y.join(','));
 fs.writeFileSync('state/fc_check.txt',fc.join(','));fs.writeFileSync('state/tp_check.txt',tp.join(','));
 fs.writeFileSync('state/build.json',JSON.stringify({today:TODAY,rows:L.length,fc:fc.length,tp:tp.length,liveDeadToday:LIVE.nDead,livePriceToday:LIVE.nCh}))}
drop.unshift(`Última actualización: ${TODAY}.`);
// photo links (m/photos.json from update/photos.js, m/photos_iy.json from the Idealista/yaencontre checks): d.fo=[key, ref, ...]
{const P=fs.existsSync('m/photos.json')?R('m/photos.json'):{},IY=fs.existsSync('m/photos_iy.json')?R('m/photos_iy.json'):{};let nf=0;
 for(const d of L){for(const x of d.s){const k=hk({s:[x]});const r=(P[k]&&P[k].length?P[k]:IY[k]&&IY[k].length?IY[k]:null);if(r){d.fo=[k,...r.slice(0,6)];nf++;break}}}
 console.log('photos',nf,'of',L.length)}
const RUN=require('./update/site_status.js')(TODAY);
const DATA={cities:CITIES,L,drop,today:TODAY,hist:HIST,run:RUN,ex:TS.EX.map(e=>({n:e.n,idx:TS.idx(e.p)}))};fs.writeFileSync("L.json",JSON.stringify(L));
const body=fs.readFileSync('uni_body.html','utf8').replace('/*LEAFLETCSS*/',fs.readFileSync(fs.existsSync('lf/leaflet.css')?'lf/leaflet.css':'lf/package/dist/leaflet.css','utf8').replace(/url\([^)]*\)/g,'none'))
 .replace('/*PREF*/',()=>fs.readFileSync('pref.js','utf8')).replace('/*DATA*/',()=>JSON.stringify(DATA)).replace('/*BASE*/',()=>JSON.stringify(B));
const head=fs.readFileSync('tpl.html','utf8').split('<style>')[0].replace('<title>Casas Sur Madrid</title>','<title>Casas para teletrabajar</title>');
const css=fs.readFileSync('city_css.txt','utf8');
fs.writeFileSync('casas-unificado.html',head+css+body);
console.log('rows',L.length,Object.keys(CITIES).map(c=>c+':'+n(c)).join(' '),'dead',nDead,'drop',nDrop,'chg',nCh,'size',(head+css+body).length);
