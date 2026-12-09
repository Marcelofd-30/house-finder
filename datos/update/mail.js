// Builds the daily email from the built dashboard (casas-unificado.html) + Marcelo's 👍/👎 votes (MAIL v2, 22 Nov 2026).
// Usage: node update/mail.js YYYY-MM-DD [--since] [--log]
//   --since  covers every home added after the date in state/last_mail.txt (else only today's)
//   --log    appends the new homes to nuevas_log.csv
// Reads:  casas-unificado.html, state/votes.json ({hk: vote doc} exported from the dashboard database),
//         state/fav_snap.json (what the favourites looked like in the last email), state/last_mail.txt
// Writes: state/mail.html, state/mail.txt, state/mail_subject.txt, state/mail.json, state/fav_snap.next.json
//         (rename fav_snap.next.json → fav_snap.json ONLY after the email was sent)
const fs=require('fs');const {chromium}=require('playwright');
const rd=(f,def)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){return def}};
(async()=>{const TODAY=process.argv.find(a=>/^\d{4}-\d{2}-\d{2}$/.test(a))||process.env.HF_TODAY||new Date().toISOString().slice(0,10);
 const SINCE=process.argv.includes('--since')&&fs.existsSync('state/last_mail.txt')?fs.readFileSync('state/last_mail.txt','utf8').trim():null;
 const VOTES=rd('state/votes.json',{}),SNAP=rd('state/fav_snap.json',{});
 // Cities included in the email (update/mail_config.json, e.g. {"cities":["Madrid"]}); empty list = all cities. The dashboard always keeps every city.
 const CITIES=(rd('update/mail_config.json',{cities:['Madrid']}).cities||[]).filter(Boolean); // file missing → Madrid only; {"cities":[]} → all cities
 const RECENT_DAYS=7; // «Recientes sin votar»: homes from the last 7 days with no 👍/👎 yet
 const exe=process.env.HF_CHROME?{executablePath:process.env.HF_CHROME}:{};
 const b=await chromium.launch(exe);const p=await b.newPage();
 await p.addInitScript(v=>{window.__HF_VOTES=v},VOTES);
 await p.route('https://cdnjs.cloudflare.com/**',r=>{const f=['lf/package/dist/leaflet.js','lf/leaflet.js'].find(x=>fs.existsSync(x));return f?r.fulfill({path:f,contentType:'application/javascript'}):r.fulfill({body:'window.L={map(){return{setView(){return this},on(){},addLayer(){},removeLayer(){},fitBounds(){},invalidateSize(){}}},tileLayer(){return{addTo(){}}}}',contentType:'application/javascript'})});
 await p.route('https://*.basemaps.cartocdn.com/**',r=>r.abort());
 await p.goto('file://'+process.cwd()+'/casas-unificado.html');await p.waitForTimeout(800);
 const R=await p.evaluate(([T,SINCE,CITIES,RECENT_DAYS])=>{const inC=d=>!CITIES.length||CITIES.includes(d.c);const pick=d=>{const f=d.s[0];return {hk:d.hk,c:d.c,mun:d.mun,z:d.z,t:d.t,p:d.p,pd:d.pd,tot:d.tot,a:d.a,h:d.h,b:d.b,air:d.airAvg,ofi:d.c==='Madrid'&&d.ofm?Math.round(d.ofm*1.4):null,x:d.x,tr:d.tz&&d.tz.tr,idx:d.tz?d.tz.idx:null,vv:d.vv,vn:d.vn,cp:d.cp,su:d.su,pkd:d.pkd,pha:d.pha,w:d.w,url:f[1],src:f[0],rk:d.rkg,sc:Math.round(d.sc),ps:d.ps,pwhy:d.pwhy,vote:d.vote,ok:d.ok,miss:d.miss,ph:d.ph,first:d.first,nd:d.nd}};
  const isNew=d=>{const dt=d.nd||d.first;return SINCE?dt>SINCE&&dt<=T:dt===T};
  const nw=A.filter(d=>inC(d)&&d.ok&&isNew(d)&&d.vote===0).sort((a,b)=>b.ps-a.ps||a.p-b.p);
  const drops=A.filter(d=>inC(d)&&d.ok&&d.pdd&&(SINCE?d.pdd>SINCE&&d.pdd<=T:d.pdd===T)&&!isNew(d)&&d.vote===0).sort((a,b)=>b.ps-a.ps);
  const newAll=A.filter(d=>inC(d)&&isNew(d)).length;
  // recent homes (last RECENT_DAYS days) that meet everything, not new in this email and not voted yet: they stay until 👍/👎 or until they get older
  const cut=new Date(Date.parse(T)-RECENT_DAYS*864e5).toISOString().slice(0,10);
  const pend=A.filter(d=>{const dt=d.nd||d.first;return inC(d)&&d.ok&&d.vote===0&&!isNew(d)&&dt>cut&&dt<=T}).sort((a,b)=>b.ps-a.ps||a.p-b.p);
  const byHk={};A.forEach(d=>byHk[d.hk]=d);const hist={};(D.hist||[]).forEach(h=>[h.k,...(h.al||[])].forEach(a=>{if(a)hist[a]=h}));
  const favs=Object.values(window.__HF_VOTES||{}).filter(v=>v.v===1&&inC(v)).map(v=>{const d=byHk[v.k];if(d)return {...pick(d),state:'activa',vdoc:v};const h=hist[v.k];return {hk:v.k,vdoc:v,state:h?'retirada':'desaparecida',gone:h?h.gone:null,c:v.c,mun:v.mun,t:v.t,p:h?h.ph[h.ph.length-1][1]:v.p,a:v.a,h:v.h,url:v.url||(h&&h.url),src:h?h.src:'anuncio'}});
  return {nw:nw.map(pick),pend:pend.map(pick),drops:drops.map(pick),newAll,ok:A.filter(d=>inC(d)&&d.ok).length,favs,PINFO,disl:Object.values(window.__HF_VOTES||{}).filter(v=>v.v===-1).length}},[TODAY,SINCE,CITIES,RECENT_DAYS]);
 await b.close();
 const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const eur=v=>Math.round(v).toLocaleString('es-ES')+' €';const keur=v=>Math.round(v/1000).toLocaleString('es-ES')+'k';
 const m=v=>v==null||v<0?'—':v>=1000?(v/1000).toLocaleString('es-ES',{maximumFractionDigits:1})+' km':v+' m';const T={atico:'Ático',casa:'Casa',piso:'Piso'};
 const MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];const fd=s=>{const[y,mo,d]=s.split('-');return `${+d} ${MES[+mo-1]}`};const [Y,M,D]=TODAY.split('-');const fecha=`${+D} ${MES[+M-1]} ${Y}`;
 const BIG=60,MAXBIG=8,MAXSMALL=30;
 const prefBox=d=>`<div style="margin:10px 0 0;padding:8px 10px;background:#e8f1f5;border-radius:8px;font-size:14px"><b style="color:#1f6f8b;font-size:17px">${d.ps}</b>/100 te gustará${d.pwhy?` · <span style="color:#2c3a46">${esc(d.pwhy)}</span>`:''}</div>`;
 const card=(d,i)=>`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dfe3e8;border-radius:10px;margin:0 0 14px;border-collapse:separate">
<tr><td style="padding:14px 16px;font-family:Arial,Helvetica,sans-serif;color:#1d2733">
<div style="font-size:12px;color:#5b6773;text-transform:uppercase;letter-spacing:.04em">${i+1} · ${esc(d.c)} · ${esc(d.mun)}${d.z?' · '+esc(d.z):''}</div>
<div style="font-size:18px;font-weight:bold;margin:4px 0 2px">${T[d.t]} de ${d.h} dormitorios · ${eur(d.p)}${d.pd?` <span style="font-size:13px;color:#17694a">(antes ${eur(d.pd)})</span>`:''}</div>
<div style="font-size:13px;color:#5b6773">Total con impuestos y gastos: <b style="color:#1d2733">${eur(d.tot)}</b> · puesto ${d.rk} del ranking (${d.sc}/100)</div>
${prefBox(d)}
<div style="margin:8px 0 10px;padding:8px 10px;background:#e7f4ee;border-radius:8px;font-size:14px"><b style="color:#17694a;font-size:17px">${d.idx??'—'}</b>/100 parecido a vuestros favoritos${d.vv!=null?` · mis fotos: <b>${d.vv}/5</b><br><span style="color:#2c3a46">${esc(d.vn)}</span>`:''}</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.6;color:#1d2733">
<tr><td style="color:#5b6773;padding-right:12px">Superficie</td><td>${d.a} m² · ${d.h} dorm. · ${d.b} baños</td></tr>
<tr><td style="color:#5b6773;padding-right:12px">Aeropuerto</td><td>~${d.air} min de media${d.ofi?` · oficina ~${d.ofi} min en hora punta`:''}</td></tr>
<tr><td style="color:#5b6773;padding-right:12px">Exterior</td><td>${esc((d.x||[]).join(', ')||'—')}${d.tr?' · trastero':''} · garaje</td></tr>
<tr><td style="color:#5b6773;padding-right:12px">Colegio</td><td>${d.cp&&d.cp[0]?esc(d.cp[0])+' · '+m(d.cp[1]):'—'}</td></tr>
<tr><td style="color:#5b6773;padding-right:12px">Súper</td><td>${d.su&&d.su[0]?esc(d.su[0])+' · '+m(d.su[1]):'—'}</td></tr>
<tr><td style="color:#5b6773;padding-right:12px">Parque</td><td>${m(d.pkd)} · ${d.pha||0} ha de parques a 1 km</td></tr>
${d.w?`<tr><td style="color:#5b6773;padding-right:12px">Ojo</td><td>${esc(d.w)}</td></tr>`:''}
</table>
<div style="margin-top:10px"><a href="${esc(d.url)}" style="background:#1f6f8b;color:#fff;text-decoration:none;padding:8px 14px;border-radius:6px;font-size:14px;display:inline-block">Ver anuncio en ${esc(d.src)}</a></div>
</td></tr></table>`;
 const row=d=>`<tr><td style="padding:6px 8px 6px 0;border-bottom:1px solid #eef1f4;vertical-align:top;white-space:nowrap"><b style="color:${d.ps>=BIG?'#1f6f8b':'#8a96a3'}">${d.ps}</b></td><td style="padding:6px 0;border-bottom:1px solid #eef1f4;font-size:13px;line-height:1.45;color:#1d2733">${T[d.t]} · ${d.h} dorm. · ${d.a} m² · <b>${eur(d.p)}</b>${d.pd?` <span style="color:#17694a">(antes ${keur(d.pd)})</span>`:''}<br><span style="color:#5b6773">${esc(d.c)} · ${esc(d.mun)} · aeropuerto ~${d.air} min${d.pwhy?' · '+esc(d.pwhy):''}</span> · <a href="${esc(d.url)}" style="color:#1f6f8b">ver</a></td></tr>`;
 const small=list=>`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family:Arial,Helvetica,sans-serif;border-collapse:collapse;margin:0 0 8px">${list.map(row).join('')}</table>`;
 const h2=(t,sub)=>`<h2 style="font-size:18px;margin:24px 0 4px">${t}</h2>${sub?`<p style="font-size:13px;color:#5b6773;margin:0 0 10px">${sub}</p>`:''}`;
 // ---- favourites: what changed since the last email ----
 const NEXT={};const favRows=[];
 for(const f of R.favs){const s=SNAP[f.hk]||{};
  if(f.state!=='activa'){if(s.goneShown){NEXT[f.hk]=s;continue}   // already shown once as sold → drop
   NEXT[f.hk]={...s,goneShown:TODAY};favRows.push({f,ch:`<b style="color:#9b2c2c">${f.state==='retirada'?'Vendida o retirada':'Ya no está anunciada'}${f.gone?' el '+fd(f.gone):''}</b> · último precio ${eur(f.p)}. No volverá a aparecer.`,ord:0});continue}
  const ch=[];if(!s.since)ch.push('<b>Nueva en tus favoritas</b>');
  const lastP=s.p!=null?s.p:(f.ph&&f.ph.length>1?f.ph[f.ph.length-2][1]:null);const ref=s.p!=null?s.p:(f.ph&&f.ph.length>1&&f.ph[f.ph.length-1][0]===TODAY?lastP:null);
  if(ref!=null&&ref!==f.p)ch.push(f.p<ref?`<b style="color:#17694a">Ha bajado ${eur(ref-f.p)}</b> (antes ${eur(ref)})`:`<b style="color:#9b2c2c">Ha subido ${eur(f.p-ref)}</b> (antes ${eur(ref)})`);
  if(s.ok===1&&!f.ok)ch.push(`ya no cumple: ${esc((f.miss||[]).join(', '))}`);
  if(s.ok===0&&f.ok)ch.push('ahora cumple todos los requisitos');
  if(s.src&&s.src!==f.src)ch.push(`ahora anunciada en ${esc(f.src)}`);
  NEXT[f.hk]={p:f.p,ok:f.ok?1:0,src:f.src,since:s.since||TODAY};
  favRows.push({f,ch:ch.length?ch.join(' · '):'<span style="color:#5b6773">Sin cambios</span>',ord:ch.length?1:2})}
 favRows.sort((a,b)=>a.ord-b.ord||(a.f.p-b.f.p));
 const favRow=({f,ch})=>`<tr><td style="padding:8px 0;border-bottom:1px solid #eef1f4;font-size:13px;line-height:1.5;color:#1d2733">👍 <b>${T[f.t]||'Vivienda'}${f.h?' de '+f.h+' dorm.':''}${f.a?' · '+f.a+' m²':''} · ${esc(f.mun)}</b> · ${eur(f.p)}<br>${ch}${f.url?` · <a href="${esc(f.url)}" style="color:#1f6f8b">ver</a>`:''}</td></tr>`;
 // ---- which sites were checked today (state/pi_run.json = morning, state/pi_run2.json = slow checks during the day) ----
 const R1=rd('state/pi_run.json',{}),R2=rd('state/pi_run2.json',{});const S1=R1.today===TODAY?R1.steps||{}:null,S2=R2.today===TODAY?R2.steps||{}:{};
 let sites={ok:[],bad:[]};
 if(S1){for(const [name,nw,ck,rest] of [['Fotocasa','fc_new','fc_check',null],['Idealista','idealista','id_check','id_rest'],['yaencontre','yaencontre','ye_check','ye_rest'],['Todopisos','todopisos','tp_check','tp_rest']]){
   const n=S1[nw],c=S1[ck],r2=rest&&S2[rest],why=[];
   if(!n||!n.ok)why.push('falló la búsqueda de anuncios nuevos');else if(n.listed===0)why.push('la búsqueda de nuevos no devolvió ningún anuncio');
   if(!c||!c.ok)why.push('falló la comprobación de los anuncios ya guardados');
   else{const left=r2&&r2.ok?(r2.left||0):(c.rest||0)+(c.fail||0);if(left)why.push(`quedan ${left}${c.of?' de '+c.of:''} anuncios por comprobar${r2?'':', se siguen comprobando durante el día'}`)}
   (why.length?sites.bad:sites.ok).push(why.length?`${name} (${why.join('; ')})`:name)}}
 const sitesTxt=!S1?'Hoy la actualización de las webs no llegó a hacerse: los datos son los de ayer.'
  :`Webs revisadas hoy: ${sites.ok.length?'bien en '+sites.ok.join(', '):'ninguna sin problemas'}.${sites.bad.length?' Con problemas: '+sites.bad.join('; ')+'.':''}`;
 // ---- assemble ----
 const big=R.nw.filter(d=>d.ps>=BIG).slice(0,MAXBIG),bigSet=new Set(big),rest=R.nw.filter(d=>!bigSet.has(d));
 const N=R.nw.length,P=R.PINFO;const enC=CITIES.length?` en ${CITIES.join(', ')}`:'';
 const subject=`Casas nuevas${enC} · ${fecha} · ${big.length} para ti${rest.length?` + ${rest.length} más`:''}`;
 const per=SINCE&&SINCE<TODAY?`desde el ${fd(SINCE)}`:'hoy';
 let html=`<div style="max-width:640px;margin:0 auto;font-family:Arial,Helvetica,sans-serif;color:#1d2733">
<h1 style="font-size:22px;margin:0 0 4px">${subject}</h1>
<p style="font-size:14px;color:#5b6773;margin:0 0 16px">Anuncios nuevos${enC} ${per} en Fotocasa, Idealista, yaencontre y Todopisos que cumplen todos vuestros requisitos. Arriba, las que probablemente te gustarán (nota «te gustará» de ${BIG} o más); debajo, en pequeño, el resto. La nota aprende de tus 👍/👎 en el dashboard: ahora tienes ${P.likes} 👍 y ${P.dislikes} 👎, que pesan un ${P.weight} %${P.trends&&P.trends.length?` (aprendido: ${P.trends.join(', ')})`:''}.</p>`;
html+=`<p style="font-size:13px;margin:0 0 16px;padding:8px 10px;border-radius:8px;background:${S1&&!sites.bad.length?'#e7f4ee':'#fdf3e1'}">${esc(sitesTxt)}</p>`;
 if(!N)html+=`<p style="font-size:15px">No hay casas nuevas que cumplan todo ${per}. Se revisaron ${R.newAll} anuncios nuevos.</p>`;
 if(big.length)html+=h2('Para ti')+big.map(card).join('');
 else if(N)html+=`<p style="font-size:15px">Ninguna de las nuevas llega a ${BIG} en «te gustará».</p>`;
 const rs=rest.slice(0,MAXSMALL);
 if(rs.length)html+=h2(big.length?'También cumplen todo':'Nuevas que cumplen todo',big.length?'El resto, de más a menos parecidas a lo que te gusta (número = nota «te gustará»).':'Número = nota «te gustará».')+small(rs)+(rest.length>MAXSMALL?`<p style="font-size:13px;color:#5b6773">Y ${rest.length-MAXSMALL} más en el dashboard (filtro «Solo nuevas»).</p>`:'');
 const pend=R.pend.slice(0,MAXSMALL);
 if(pend.length)html+=h2(`Recientes sin votar (últimos ${RECENT_DAYS} días)`,'Salieron en emails anteriores y aún no tienen 👍 ni 👎. Siguen aquí hasta que las votes en el dashboard o pasen 7 días.')+small(pend)+(R.pend.length>MAXSMALL?`<p style="font-size:13px;color:#5b6773">Y ${R.pend.length-MAXSMALL} más en el dashboard.</p>`:'');
 if(R.drops.length)html+=h2('Han bajado de precio')+small(R.drops.slice(0,10));
 html+=h2('Tus favoritas',favRows.length?'Las que marcaste con 👍 y qué ha cambiado desde el último email.':'Todavía no has marcado ninguna con 👍 en el dashboard.')+(favRows.length?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family:Arial,Helvetica,sans-serif;border-collapse:collapse">${favRows.map(favRow).join('')}</table>`:'');
 html+=`<p style="font-size:13px;color:#5b6773;margin-top:16px">Hay ${R.ok} viviendas que cumplen todo${enC} en el dashboard${CITIES.length?' (el dashboard sigue teniendo también las demás ciudades)':''}.<br>Dashboard completo, con 👍/👎 para afinar las recomendaciones: <a href="http://kitchen.local:8090">Casas para teletrabajar</a> (en el wifi de casa: http://kitchen.local:8090 o http://192.168.1.67:8090).</p></div>`;
 const strip=s=>String(s).replace(/<[^>]+>/g,'');
 const line=(d,i)=>`${i+1}. [${d.ps}] ${d.c} · ${d.mun}${d.z?' · '+d.z:''} — ${T[d.t]} de ${d.h} dorm. · ${eur(d.p)} (total ${eur(d.tot)}). ${d.a} m², aeropuerto ~${d.air} min.${d.pwhy?' '+d.pwhy+'.':''} ${d.url}`;
 const txt=[subject,sitesTxt,'',N?'':`No hay casas nuevas que cumplan todo ${per}. Se revisaron ${R.newAll} anuncios nuevos.`,
  big.length?'PARA TI\n'+big.map(line).join('\n'):'',rs.length?'\nTAMBIÉN CUMPLEN TODO\n'+rs.map(line).join('\n'):'',
  pend.length?`\nRECIENTES SIN VOTAR (ÚLTIMOS ${RECENT_DAYS} DÍAS)\n`+pend.map(line).join('\n'):'',
  R.drops.length?'\nHAN BAJADO DE PRECIO\n'+R.drops.slice(0,10).map(line).join('\n'):'',
  '\nTUS FAVORITAS\n'+(favRows.length?favRows.map(({f,ch})=>`- ${T[f.t]||'Vivienda'} · ${f.mun} · ${eur(f.p)}: ${strip(ch)} ${f.url||''}`).join('\n'):'Todavía no has marcado ninguna con 👍.'),
  '',`Dashboard (wifi de casa): http://kitchen.local:8090 · http://192.168.1.67:8090`].filter(x=>x!=='').join('\n');
 if(process.argv.includes('--log')&&N){const TT={atico:'atico',casa:'casa',piso:'piso'};const prev=fs.existsSync('nuevas_log.csv')?fs.readFileSync('nuevas_log.csv','utf8'):'﻿date,city,municipality,type,price,m2,bedrooms,baths,airport_min,taste_index,my_note,url\n';
  const have=new Set(prev.split('\n').map(l=>l.split(',').pop()));const add=R.nw.filter(d=>!have.has(d.url)).map(d=>[TODAY,d.c,d.mun.replace(/,/g,' '),TT[d.t],d.p,d.a,d.h,d.b,d.air,d.idx??'',d.vv??'',d.url].join(','));
  if(add.length)fs.writeFileSync('nuevas_log.csv',prev.replace(/\n?$/,'\n')+add.join('\n')+'\n')}
 fs.mkdirSync('state',{recursive:true});fs.writeFileSync('state/mail.html',html);fs.writeFileSync('state/mail.txt',txt);fs.writeFileSync('state/mail_subject.txt',subject);
 fs.writeFileSync('state/fav_snap.next.json',JSON.stringify(NEXT));
 fs.writeFileSync('state/mail.json',JSON.stringify({today:TODAY,since:SINCE,new:N,big:big.length,small:rest.length,newAll:R.newAll,drops:R.drops.length,ok:R.ok,favs:favRows.length,pend:R.pend.length,sites:sitesTxt,likes:P.likes,dislikes:P.dislikes}));
 console.log(JSON.stringify({subject,pend:R.pend.length,new:N,big:big.length,small:rest.length,drops:R.drops.length,favs:favRows.length,ok:R.ok}))})();
