window.__F={};window.__Fs={done:0,n:0};
(async()=>{const IDS=__IDS__.split(',');window.__Fs.n=IDS.length;
const RX=[/amplia terraza|gran terraza|enorme terraza|espectacular terraza|terraza de gran|terrazas? de m[aá]s de|solarium|solárium|azotea|terraza.{0,25}(?:20|25|30|40|50|60)\s*m/i,
/[aá]tico|[uú]ltima planta|penthouse/i,/urbanizaci[oó]n (?:privada|cerrada)|complejo residencial|zonas comunes|zona comunitaria|urbanizaci[oó]n con/i,/piscina/i,
/zonas? verdes?|ajardinad|jardines comunitarios|parque infantil|zona infantil|juegos infantiles|[aá]rea infantil/i,/porter[oí]a?|conserje|vigilancia|seguridad 24/i,/p[aá]del|tenis|gimnasio|pista deportiva|polideportiva/i,
/trastero/i,/garaje|plaza de aparcamiento|parking|cochera/i,/luminos|mucha luz|luz natural|soleado|much[ií]sima luz/i,/todo exterior|totalmente exterior|muy exterior|vivienda exterior|piso exterior/i,
/vistas (?:despejadas|panor[aá]micas|a la sierra|al mar|a la monta|espectaculares|abiertas|incre)/i,/orientaci[oó]n sur|orientad[oa] al sur|orientaci[oó]n sureste|orientaci[oó]n suroeste|cara sur/i,
/reformad[oa]|reforma integral reciente|a estrenar|reci[eé]n reformad|totalmente reformad/i,/a reformar|para reformar|necesita reforma|para actualizar|a actualizar/i,/barbacoa|chill|zona de relax/i,/despacho|teletrabajo|estudio independiente/i,
/terraza/i,/jard[ií]n privado|parcela|jard[ií]n propio/i];
const tmRx=/terrazas?[^.\d]{0,40}?(\d{1,3}(?:[.,]\d+)?)\s*(?:m2|m²|metros)|(\d{1,3}(?:[.,]\d+)?)\s*(?:m2|m²|metros)[^.\d]{0,25}terraza/gi;
const AN=[[/menos de 1/i,0],[/1 a 5/i,1],[/5 a 10/i,2],[/10 a 20/i,3],[/20 a 30/i,4],[/30 a 50/i,5],[/50 a 70/i,6],[/70 a 100/i,7],[/100/i,8]];
async function one(id){const r=await fetch(`/es/comprar/vivienda/x/x/${id}/d`);const h=await r.text();
 if(!r.url.includes(String(id))||r.url.includes('propertyNotFound'))return {g:1};
 const slug=(r.url.match(/\/vivienda\/[^/]+\/([^/]+)\/\d+\/d/)||[])[1]||'';
 const dm=h.match(/"description":"((?:[^"\\]|\\.){20,8000})"/);const desc=dm?JSON.parse('"'+dm[1]+'"'):'';
 const fv=k=>{const m=h.match(new RegExp('"label":"'+k+'","literal":"[^"]*","value":"([^"]*)"'));return m?m[1]:''};
 const txt=desc+' '+slug.replace(/-/g,' ');let fl=0;RX.forEach((x,i)=>{if(x.test(txt))fl|=1<<i});
 let tm=0;for(const m of desc.matchAll(tmRx)){const v=parseFloat((m[1]||m[2]).replace(',','.'));if(v>=4&&v<=300&&v>tm)tm=v}
 const ori=fv('orientation');const cs=fv('conservationState');const an=fv('antiquity');const flo=fv('floor');const ty=fv('typology');
 const media=[...new Set((h.match(/"src":"(https:\/\/static\.fotocasa\.es\/images\/ads\/[^"?]+)/g)||[]).map(s=>s.slice(7)))];
 const im=media.length?await window.__imf(media.slice(0,10).map(u=>u+'?rule=original')):null;
 const anc=(AN.find(a=>a[0].test(an))||[0,'x'])[1];
 return {fl,tm:Math.round(tm),o:/sur/i.test(ori)?2:ori?1:0,cs:/estrenar/i.test(cs)?4:/muy bien/i.test(cs)?3:/reformar/i.test(cs)?0:cs?2:'x',an:anc,flo:/bajo/i.test(flo)?0:/(\d+)/.test(flo)?+flo.match(/(\d+)/)[1]:'x',ty:(ty||'x')[0],nm:media.length,im,desc}}
let i=0;async function w(){while(i<IDS.length){const b=IDS[i++];const id=parseInt(b,36);for(let t=0;t<3;t++){try{window.__F[b]=await one(id);break}catch(e){await new Promise(z=>setTimeout(z,1500))}}window.__Fs.done++}}
await Promise.all([1,2,3,4,5].map(w));window.__Fs.fin=1})();'started'
