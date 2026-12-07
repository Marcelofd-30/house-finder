// Taste scores v2 (21 Nov 2026), calibrated on the family's 9 favourite listings:
// 5 from 14 Nov (4 áticos with big terraces + 1 piso with a big terrace, all in urbanizaciones with pool)
// and 4 from 21 Nov (chalets adosados of 165–247 m² with private garden/patio, porch, barbecue, garage in the basement).
// On 21 Nov Marcelo said he now prefers the chalet kind, even above budget: those examples weigh more.
// Location is NOT part of the taste (he liked the houses, not Navalcarnero itself).
const B={big:0,atico:1,urb:2,pis:3,ver:4,por:5,dep:6,tr:7,gar:8,lu:9,ext:10,vis:11,sur:12,ref:13,arf:14,bar:15,ofi:16,ter:17,jar:18,pp:19,porche:20,gar2:21,cen:22};
const has=(fl,k)=>!!(fl&(1<<B[k]));
const cl=(v,a,b)=>Math.max(0,Math.min(1,(v-a)/(b-a)));
function parts(x){ // x:{fl,tm,floor,sur,t,a(m2),h(beds),b(baths),Lin,out,sky}
 const f=x.fl;const atico=x.t==='atico'||has(f,'atico');const big=has(f,'big')||x.tm>=15;const casa=x.t==='casa';
 // 1. private outdoor space
 let ext=0;const et=[];
 if(casa){ext=(has(f,'jar')?50:has(f,'ter')?35:25)+(has(f,'porche')?15:0)+(has(f,'bar')?10:0)+(has(f,'pp')?25:0)+(has(f,'ter')?10:0);
  et.push(has(f,'jar')?'jardín o patio propio':'casa',has(f,'porche')?'porche o pérgola':null,has(f,'bar')?'barbacoa o chill-out':null,has(f,'pp')?'piscina privada':null,has(f,'ter')?'terraza':null)}
 else{if(has(f,'ter')||x.tm>0){ext=40+(big?30:x.tm>=8?15:0)+(x.tm>=25?10:0)+(atico?15:0);et.push(big?'terraza grande':'terraza',atico?'ático':null)}else if(has(f,'jar')){ext=40;et.push('jardín')}
  if(has(f,'bar'))ext+=5}
 if(x.tm>0)et.push(`${x.tm} m² de terraza según el anuncio`);
 ext=Math.min(100,ext);
 // 2. family space: size, 4th bedroom, 3rd bathroom, basement / 2-car garage, storage
 const esp=Math.min(100,Math.round(50*cl(x.a||0,120,220))+(x.h>=4?15:0)+(x.b>=3?15:0)+(has(f,'gar2')?10:0)+(has(f,'tr')?10:0));
 const st=[`${x.a} m²`,x.h>=4?`${x.h} dormitorios`:null,x.b>=3?`${x.b} baños`:null,has(f,'gar2')?'sótano o garaje para 2+ coches':null,has(f,'tr')?'trastero':null];
 // 3. urbanización
 const urb=Math.min(100,(has(f,'urb')?30:0)+(has(f,'pis')||has(f,'pp')?30:0)+(has(f,'ver')?20:0)+(has(f,'por')?10:0)+(has(f,'dep')||has(f,'bar')?10:0));
 const ut=[has(f,'urb')?'urbanización':null,has(f,'pp')?'piscina privada':has(f,'pis')?'piscina':null,has(f,'ver')?'zonas verdes o infantiles':null,has(f,'por')?'portería':null,has(f,'dep')?'pistas o gimnasio':has(f,'bar')?'barbacoa o chill-out':null];
 // 4. light and views
 const high=atico||(x.floor!=null&&x.floor>=4);
 const luz=Math.min(100,(has(f,'lu')?25:0)+(has(f,'ext')?15:0)+(has(f,'vis')?25:0)+(x.sur||has(f,'sur')?15:0)+(high?20:casa?15:0));
 const lt=[has(f,'lu')?'luminosa':null,has(f,'ext')?'exterior':null,has(f,'vis')?'vistas':null,x.sur||has(f,'sur')?'orientación sur':null,high?(atico?'ático':`planta ${x.floor}`):casa?'casa con varias fachadas':null];
 // 5. photos (brightness of the interior, outdoor photos, sky)
 const foto=x.Lin==null?null:Math.round(40*cl(x.Lin,110,160)+30*cl(x.out,0,0.3)+30*cl(x.sky,0,0.4));
 const fotoTxt=x.Lin==null?'':`brillo interior ${x.Lin}/255 (vuestros ejemplos: 130–182) · ${Math.round(x.out*100)} % fotos de exterior · cielo en ${Math.round(x.sky*100)} % de la mejor foto`;
 // 6. type: the chalets are the favourite kind now
 const tipo=casa?100:atico?75:35;
 const j=a=>a.filter(Boolean).join(', ')||'nada indicado';
 return {ext,esp,urb,luz,foto,tipo,tr:has(f,'tr')?1:0,arf:has(f,'arf')?1:0,ref:has(f,'ref')?1:0,cen:has(f,'cen')?1:0,
  extTxt:j(et),espTxt:j(st),urbTxt:j(ut),luzTxt:j(lt),fotoTxt}}
const W={ext:26,esp:22,tipo:18,urb:12,luz:11,foto:11};
function raw(p){let s=0,w=0;for(const k in W){if(p[k]==null)continue;s+=W[k]*p[k];w+=W[k]}return s/w}
const b=k=>1<<B[k];
// [name, flags36, tm, floor, sur, type, m2, beds, baths, Lin, out, sky, extra flags from the listing's feature list, group]
const EX=[
 ['Valdemoro (ático)','2tum',17,5,0,'atico',142,3,3,130,.42,.71,b('ter')|b('gar')|b('tr')|b('pis'),'A'],
 ['Arroyomolinos (ático)','3j5r',0,2,0,'atico',166,3,2,164,.17,.34,b('ter')|b('gar')|b('tr')|b('pis'),'A'],
 ['Móstoles (ático)','3l13',0,10,0,'atico',110,3,2,139,.42,.77,b('ter')|b('gar'),'A'],
 ['Orcasitas (ático)','by',0,7,1,'atico',127,3,2,143,.08,.085,b('ter')|b('gar')|b('tr')|b('pis'),'A'],
 ['Collado Mediano (piso)','3kr1',0,3,0,'piso',103,3,2,145,.25,.43,b('ter')|b('gar')|b('tr')|b('pis'),'A'],
 ['Navalcarnero 480k (chalet)','2129s',0,null,0,'casa',218,3,3,162,.10,.13,b('jar')|b('tr')|b('gar'),'B'],
 ['Navalcarnero 475k (chalet con piscina)','2blje',0,null,1,'casa',224,4,3,171,.60,.50,b('ter')|b('pis')|b('jar')|b('tr')|b('gar'),'B'],
 ['Navalcarnero 410k (chalet esquina)','1he6k',0,null,1,'casa',247,4,4,182,.10,.33,b('ter')|b('pis')|b('jar')|b('gar'),'B'],
 ['Navalcarnero 460k (chalet 2023)','8fpc',0,null,0,'casa',165,4,4,178,.10,.18,b('ter')|b('jar')|b('tr')|b('gar'),'B']]
 .map(([n,f,tm,floor,sur,t,a,h,bb,Lin,out,sky,extra,g])=>{const p=parts({fl:parseInt(f,36)|extra,tm,floor,sur,t,a,h,b:bb,Lin,out,sky});return {n,g,p,raw:raw(p)}});
// scale: the chalets (group B, the preferred kind) average 92
const EXM=EX.filter(e=>e.g==='B').reduce((s,e)=>s+e.raw,0)/EX.filter(e=>e.g==='B').length;
const idx=p=>Math.min(100,Math.round(raw(p)/EXM*92));
module.exports={B,parts,raw,W,EX,EXM,idx};
