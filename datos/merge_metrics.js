// Adds OSM/OSRM metrics to Fotocasa rows and appends Todopisos rows. L must be the 1048 base rows in fixed order.
module.exports=function(L,CITIES,R){
 const fs=require('fs');const D='m/';
 const H=R(D+'H.json');const HL=H.ll.split(';').map(s=>s.split(',').map(Number));const bad=new Set(H.bad);
 const HV=H.names.map((n,i)=>({n,lat:HL[i][0],lng:HL[i][1],i})).filter(h=>!bad.has(h.i));
 const b=v=>v===''||v==null?-1:parseInt(v,36);
 const kmB=(a,b,c,d)=>Math.hypot((d-b)*111.32*Math.cos(a*Math.PI/180),(c-a)*111.2);
 const TF={lo:1.15,mid:1.3,hi:1.45};const CTF={Valencia:1.15,"Málaga":1.25,Alicante:1.1};
 const CEN={Madrid:[40.4169,-3.7035],Valencia:[39.4699,-0.3763],"Málaga":[36.7202,-4.4203],Alicante:[38.3452,-0.4810]};
 const put=(d,v)=>{let best=null,bd=1e9;for(const h of HV){const k=kmB(d.lat,d.lng,h.lat,h.lng);if(k<bd){bd=k;best=h}}
  d.hn=best.n;d.hd=Math.round(bd*10)/10;d.csd=v[2]>=0?v[2]*10:-1;d.pkd=v[3]>=0?v[3]*10:-1;d.pha=Math.max(0,v[4]);d.tr=v[5]>=0?v[5]*10:-1;d.me=v[6]>=0?v[6]*10:-1;d.bu=Math.max(0,v[7]);d.afm=v[8];d.ofm=v[9]};
 const EM=fs.readFileSync(D+'em.txt','utf8').trim().split(';').map(r=>r.split(',').map(b));
 if(EM.length!==L.length)throw 'EM len '+EM.length+' vs '+L.length;
 L.forEach((d,i)=>put(d,EM[i]));
 let nDrop9=0;for(let i=L.length-1;i>=0;i--)if(L[i]._drop){L.splice(i,1);nDrop9++}
 // merge Todopisos links into Fotocasa rows that are the same home: DISABLED 9 Dec 2026. An audit of the 122 pairs still online found only 2 right;
 // the rest pointed to another home (often another city) because the dups.txt indexes no longer match L. Kept for reference only.
 let nMerge=0;if(process.env.HF_USE_DUPS)fs.readFileSync(D+'dups.txt','utf8').trim().split(',').forEach(p=>{const[i,id]=p.split(':');const d=L[+i];if(d&&!d.s.some(s=>s[0]==='Todopisos')){d.s.push(['Todopisos','https://www.todopisos.es/inmueble/'+id]);nMerge++}});
 // homes whose ads were withdrawn after 21 Nov: removed only now so that the dups.txt indexes above stay aligned
 for(let i=L.length-1;i>=0;i--)if(L[i]._drop2){const d=L[i];delete d._drop2;d.s=d.s.filter(x=>{const m=x[1].match(/fotocasa.*\/(\d{8,9})\/d/);return !(m&&(global.__LIVE||{fdead:new Set()}).fdead.has(m[1]))});if(!d.s.length){L.splice(i,1);nDrop9++}}
 const base=L.slice();const CM={a:'Alicante',v:'Valencia',M:'Málaga',m:'Madrid'};let nAdd=0;
 const rows=(fs.readFileSync(D+'k1.txt','utf8')+fs.readFileSync(D+'k2.txt','utf8')+(fs.existsSync(D+'k3.txt')?'\n'+fs.readFileSync(D+'k3.txt','utf8'):'')+(fs.existsSync(D+'k_live.txt')?'\n'+fs.readFileSync(D+'k_live.txt','utf8'):'')).split('\n').filter(Boolean);
 const LV=global.__LIVE||{fdead:new Set(),tdead:new Set(),fprice:{},tprice:{},pdate:{},today:'2026-11-21'};const dAge=s=>(Date.parse(LV.today)-Date.parse(s))/864e5;const seenK=new Set();
 let nNew=0,nTpCh=0,nTpDead=0;const TPX={dead:new Set(),ch:{}};if(fs.existsSync(D+'tp_nov9.txt')){const [dd,cc]=fs.readFileSync(D+'tp_nov9.txt','utf8').trim().split('\n');(dd||'').split(',').filter(Boolean).forEach(x=>TPX.dead.add(String(parseInt(x,36))));(cc||'').split(',').filter(Boolean).forEach(x=>{const[a,v]=x.split(':');TPX.ch[parseInt(a,36)]=parseInt(v,36)})}
 // todopisos links that are gone: drop link (and the row if nothing remains)
 LV.tdead.forEach(x=>TPX.dead.add(x));Object.entries(LV.tprice).forEach(([k,v])=>TPX.ch[k]=v);
 for(let i=base.length-1;i>=0;i--){const d=base[i];const k=d.s.length;d.s=d.s.filter(s=>{const m=s[0]==='Todopisos'&&s[1].match(/inmueble\/(\d+)/);return !(m&&TPX.dead.has(m[1]))});if(d.s.length<k)nTpDead++;
  // price changes found by the Todopisos check also apply to older rows whose price comes from Todopisos (no Fotocasa link)
  const tl=!d.s.some(s=>/fotocasa/.test(s[1]))&&d.s.find(s=>s[0]==='Todopisos');const tm=tl&&tl[1].match(/inmueble\/(\d+)/);const np=tm&&TPX.ch[tm[1]];if(np&&np!==d.p){if(np<d.p){d.pd=d.p;if(LV.pdate)d.pdd=LV.pdate['t'+tm[1]]}d.p=np;nTpCh++}}
 for(const line of rows){const f=line.split('|');const city=CM[f[0]];const id=parseInt(f[1],36);const t={c:'casa',a:'atico',p:'piso'}[f[2]];
  const p=b(f[4])*100,a=b(f[5]),beds=+f[6],baths=+f[7],lat=b(f[8])/1e4,lng=-b(f[9])/1e4;
  let best=null,bd=1e9;for(const d of base){if(d.c!==city)continue;const k=kmB(d.lat,d.lng,lat,lng);if(k<bd){bd=k;best=d}}
  let mu=best.mun,rg=best.reg;const mun=f[23];if((city!=='Madrid'||f.length>27)&&mun){const same=base.find(d=>d.c===city&&d.mun===mun);if(same){mu=mun;rg=same.reg}}
  const xs=[];if(f[12].includes('T'))xs.push('Terraza');if(f[12].includes('J'))xs.push('Jardín');if(f[12].includes('P'))xs.push('Piscina');
  const w=[];if(f[13].includes('R'))w.push('Para reformar');if(f[13].includes('N'))w.push('Obra nueva');if(f[13].includes('S'))w.push('Suelo rústico, confirmar');
  const zz=f[3].replace(/^(Casa con terreno en|Casas de pueblo en|Ático duplex en|Urbanización Privada ·)\s*/,'').replace(/,\s*$/,'');
  const o={c:city,src:'t',mun:mu,z:zz&&zz!==mu?zz:'',t,n:`${t==='casa'?'Casa':t==='atico'?'Ático / dúplex':'Piso'} de ${beds} dormitorios`,p,a,h:beds,b:baths,g:f[11]==='1'?'sí':'?',x:xs,w:w.join(' · '),
   s:[['Todopisos','https://www.todopisos.es/inmueble/'+id]],note:'',lat,lng,su:[f[16],b(f[17])*10],cp:[f[18],b(f[19])>=0?b(f[19])*10:null],ki:[null,b(f[20])>=0?b(f[20])*10:null],n1:+f[21],reg:rg};
  if(f[10]==='1')o.ap=1;const cm=b(f[14]),ibi=b(f[15]);if(cm>=20&&cm<=300)o.cm=cm;if(ibi>=80&&ibi<=3000)o.ibi=ibi;
  if(city==='Madrid'){o.com=best.com;o.trf=best.trf}else o.beach=b(f[22])>=0?b(f[22])/10:null;
  const met=f[24].split(',').map(b);put(o,[...met,b(f[25]),b(f[26])]);
  if(f.length>27){const sr=f[31]||'f';if(seenK.has(sr+id))continue;seenK.add(sr+id);if(sr==='f'?LV.fdead.has(String(id)):(LV.dead&&LV.dead.has(sr+id)))continue;o.src='f';o.nd=f[29]||'2026-11-09';o.nu=dAge(o.nd)<=7?1:0;o.lu=+f[27]||0;o._vk=sr+id;
   o.s=[sr==='f'?['Fotocasa','https://www.fotocasa.es/es/comprar/vivienda/'+f[28]+'/x/'+id+'/d']:[{i:'Idealista',y:'yaencontre',t:'Todopisos'}[sr]||sr,f[28]]];nNew++;
   if(f[13].includes('V'))o.w=(o.w?o.w+' · ':'')+'Vivienda protegida: requisitos de compra';
   if(f[30]){const q=f[30].split(',');o._tz={fl:parseInt(q[0],36),tm:+q[1]||0,sur:+q[2]||0,floor:q[3]===''?null:+q[3],Lin:q[4]===''?null:+q[4],out:q[5]===''?null:q[5]/100,sky:q[6]===''?null:q[6]/100}}
   const lp=sr==='f'?LV.fprice[String(id)]:(LV.price||{})[sr+id];if(lp&&lp!==o.p){if(lp<o.p){o.pd=o.p;o.pdd=LV.pdate[sr+id]}o.p=lp}}
  if(TPX.dead.has(String(id))&&o.src==='t'){nTpDead++;continue}if(o.src==='t'&&TPX.ch[id]&&TPX.ch[id]!==o.p){if(TPX.ch[id]<o.p)o.pd=o.p;o.p=TPX.ch[id];nTpCh++}
  L.push(o);nAdd++}
 for(let i=L.length-1;i>=0;i--)if(!L[i].s.length)L.splice(i,1);
 for(const d of L){d.tf=d.c==='Madrid'?TF[(d.trf||['hi'])[0]]:CTF[d.c];d.cen=Math.round(kmB(d.lat,d.lng,...CEN[d.c])*10)/10;delete d.air}
 const before=L.length;for(let i=L.length-1;i>=0;i--)if(L[i].a<100)L.splice(i,1);
 // same home listed twice (two ads, or Fotocasa + Todopisos): merge
 let nDup=0;const rank=d=>d.cur?0:d.src==='t'?2:1;L.sort((x,y)=>rank(x)-rank(y));
 for(let i=0;i<L.length;i++){const a=L[i];if(a._x)continue;for(let j=i+1;j<L.length;j++){const c=L[j];if(c._x||c.c!==a.c||c.h!==a.h||Math.abs(c.a-a.a)>3||Math.abs(c.p-a.p)>a.p*0.06||kmB(a.lat,a.lng,c.lat,c.lng)>0.4)continue;
  c._x=1;nDup++;c.s.forEach(s=>{if(!a.s.some(t=>t[1]===s[1]))a.s.push([a.s.some(t=>t[0]===s[0])?s[0]+' (2)':s[0],s[1]])});if(c.p!==a.p)a.note=(a.note?a.note+' ':'')+`También anunciada a ${c.p.toLocaleString('es-ES')} €.`}}
 for(let i=L.length-1;i>=0;i--)if(L[i]._x)L.splice(i,1);
 // price per m2 far below the municipality median: usually occupied, auction or wrong data
 const med=v=>{v=[...v].sort((x,y)=>x-y);return v[v.length>>1]};const byM={};L.forEach(d=>{const k=d.c+'|'+d.mun;(byM[k]=byM[k]||[]).push(d.p/d.a)});
 let nAn=0;L.forEach(d=>{const v=byM[d.c+'|'+d.mun];if(v.length>=4&&d.p/d.a<0.5*med(v)){d.anom=1;nAn++;d.w=(d.w?d.w+' · ':'')+'Precio anómalo para la zona'}});
 // airport times for Málaga and Alicante recomputed to the terminal (the first point snapped to an airside road)
 {const pts=fs.readFileSync(D+'ma_pts.txt','utf8').trim().split(';'),air=fs.readFileSync(D+'ma_air.txt','utf8').trim().split(',');
  const key=(c,la,lo)=>c+(-lo).toFixed(4)+','+la.toFixed(4);const M={};pts.forEach((p,i)=>{if(air[i]!=='')M[p]=parseInt(air[i],36)});
  let n=0,m=0;L.forEach(d=>{if(d.c!=='Málaga'&&d.c!=='Alicante'||d.nu)return;m++;const v=M[key(d.c==='Málaga'?'M':'A',d.lat,d.lng)];if(v!=null){d.afm=v;n++}});
  // 22 Dec: was a fixed 'n<500' check; withdrawn ads took n to 496 on 18 Dec and every build failed for 5 days. Now it only catches a broken file.
  // the file only covers the homes of the first build, so the share falls as new homes arrive: stop only if it matches (almost) nothing
  if(n<50)throw 'air override '+n+' of '+m}
 // nature: distance to the nearest river or the sea (OSM lines used for the map)
 const lines=[];const dec=(str,x0,y0,div)=>{const v=str.split(' ').map(Number);let x=0,y=0;const pts=[];for(let i=0;i<v.length;i+=2){x+=v[i];y+=v[i+1];pts.push([y0+y/div,x0+x/div])}return pts};
 const G=[R('geo.json'),R('geo2.json')];G.forEach(g=>g.w.forEach(s=>lines.push(dec(s,-3.98,40.15,1000))));
 [['geoV.json',-0.72,39.30],['geoM.json',-4.80,36.48],['geoA.json',-0.78,38.15]].forEach(([f,x0,y0])=>R(f).w.forEach(s=>lines.push(dec(s,x0,y0,1000))));
 const CO=R('osm_co.json');Object.values(CO).forEach(a=>a.forEach(s=>lines.push(dec(s,0,0,1000))));
 const segD=(la,lo,p,q)=>{const k=Math.cos(la*Math.PI/180)*111.32,m=111.2;const ax=(p[1]-lo)*k,ay=(p[0]-la)*m,bx=(q[1]-lo)*k,by=(q[0]-la)*m;const dx=bx-ax,dy=by-ay;const L2=dx*dx+dy*dy;let t=L2?-(ax*dx+ay*dy)/L2:0;t=Math.max(0,Math.min(1,t));return Math.hypot(ax+t*dx,ay+t*dy)};
 L.forEach(d=>{let best=1e9;for(const ln of lines){if(Math.abs(ln[0][0]-d.lat)>1)continue;for(let i=1;i<ln.length;i++){const v=segD(d.lat,d.lng,ln[i-1],ln[i]);if(v<best)best=v}}d.rv=Math.round(best*1000)});
 return {nDrop9,nNew,nTpCh,nTpDead,notes:[`Todopisos: ${nAdd-nNew} viviendas que no estaban en Fotocasa; otras ${nMerge} eran las mismas y llevan ahora también su enlace de Todopisos.`,
  `${before-L.length-nDup} quitadas por tener menos de 100 m² (vuestro mínimo) y ${nDup} unidas por ser la misma vivienda anunciada dos veces.`,`${nAn} tienen un precio por m² de menos de la mitad de lo normal en su municipio: casi siempre es una vivienda ocupada, una subasta o un error del anuncio. Aparecen marcadas y fuera del ranking.`]}};
