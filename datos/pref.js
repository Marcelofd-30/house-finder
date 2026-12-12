// pref.js · "Te gustará" score learned from Marcelo's 👍/👎 votes (v1, 22 Nov 2026).
// Shared by the dashboard (inlined by build_uni.js) and the daily email (mail.js runs the dashboard page).
// Input: the dashboard rows A (with d.hk, d.sc, d.tz …) and votes {hk: 1 | -1}.
// Output on every row: d.ps (0–100), d.vote (1, -1 or 0), d.pwhy (short reason).
//
// How it works, in plain words:
// 1. Prior: before there are enough votes, the score is the existing taste index (similar to the 9 favourites)
//    mixed with the dashboard score.
// 2. Similarity: each home is compared with every voted home on price, €/m², size, rooms, type, garden/terrace/pool,
//    urbanización, light, photos, airport/office time, schools, parks and location. Homes close to your 👍 go up,
//    homes close to your 👎 go down.
// 3. Trends: once there are at least 3 👍 and 3 👎, a small logistic model also learns general trends
//    (e.g. "dislikes flats", "likes big gardens") that apply even to homes far from any vote.
// 4. The votes' weight grows with their number: w = n / (n + 15) → 5 votes 25 %, 15 votes 50 %, 45 votes 75 %.
// v2 (12 Dec 2026, Marcelo: "a house over my target budget cannot be 100/100; the rating should consider all factors and my votes"):
// 5. Prior = 50 % criteria score (all factors, price included) + 50 % taste index (was 40/60).
// 6. A voted home is no longer fixed at 100 or 0: 👍 moves its score 60 % of the way up to 100, 👎 keeps 35 % of it.
// 7. Price cap for every home over the 425.000 € target: 450k → max 85, 475k → 70, 500k → 55, 540k or more → 30.
(function(root){
const FN=["precio","€/m²","m²","dormitorios","baños","casa","ático/dúplex","piso","jardín/patio","terraza","piscina",
 "exterior privado","espacio","urbanización","luz","fotos","aeropuerto","oficina","cole y súper","parques","centro","obra nueva","a reformar"];
function feats(d){const x=(d.x||[]).join(" ");const tz=d.tz||{};const g=(v,def)=>v==null||isNaN(v)?def:v;
 return [d.p/100000,d.p/Math.max(d.a,1)/1000,d.a/50,d.h,d.b,d.t==="casa"?1:0,d.t==="atico"?1:0,d.t==="piso"?1:0,
  /Jardín|Patio|Huerto/.test(x)?1:0,/Terraza|Azotea|Solárium/.test(x)?1:0,/Piscina/.test(x)?1:0,
  g(tz.ext,40)/25,g(tz.esp,40)/25,g(tz.urb,30)/25,g(tz.luz,40)/25,g(tz.foto,40)/25,
  g(d.airAvg,50)/15,d.c==="Madrid"?g(d.offAvg,45)/15:3,Math.min(g(d.kid,800),2500)/500,Math.min(d.pha||0,60)/15,Math.min(g(d.cen,20),60)/10,
  /Obra nueva/.test(d.w||"")?1:0,/reform|adecu/i.test(d.w||"")?1:0]}
const kmB=(a,b,c,e)=>Math.hypot((e-b)*111.32*Math.cos(a*Math.PI/180),(c-a)*111.2);
const sig=z=>1/(1+Math.exp(-z));
function prior(d){const t=d.tz?d.tz.idx:null,s=d.sc==null?50:d.sc;return Math.max(0,Math.min(100,t==null?s:0.5*t+0.5*s))/100}
const TARGET=425000;
function priceCap(p){return !p||p<=TARGET?100:Math.max(30,Math.round(100-(p-TARGET)*0.0006))}
const label=d=>`${d.t==="casa"?"casa":d.t==="atico"?"ático":"piso"} en ${d.mun}`;
function run(A,votes){votes=votes||{};
 const F=A.map(feats),m=F[0].map((_,j)=>F.reduce((s,f)=>s+f[j],0)/F.length),
  sd=F[0].map((_,j)=>Math.sqrt(F.reduce((s,f)=>s+(f[j]-m[j])**2,0)/F.length)||1);
 const Z=F.map(f=>f.map((v,j)=>(v-m[j])/sd[j]));
 const V=[];A.forEach((d,i)=>{d.vote=votes[d.hk]===1?1:votes[d.hk]===-1?-1:0;if(d.vote)V.push(i)});
 const nL=V.filter(i=>A[i].vote>0).length,nD=V.length-nL;
 // logistic regression (L2) on the standardized features, only with both classes present
 let W=null;if(nL>=3&&nD>=3){const k=Z[0].length;W=new Array(k+1).fill(0);const lam=1.5,lr=0.15;
  for(let it=0;it<400;it++){const gr=new Array(k+1).fill(0);
   for(const i of V){const y=A[i].vote>0?1:0;const z=W[k]+Z[i].reduce((s,v,j)=>s+v*W[j],0);const e=sig(z)-y;for(let j=0;j<k;j++)gr[j]+=e*Z[i][j];gr[k]+=e}
   for(let j=0;j<k;j++)W[j]-=lr*(gr[j]/V.length+lam*W[j]/V.length);W[k]-=lr*gr[k]/V.length}}
 const w=V.length/(V.length+15),nf=Z[0].length;
 A.forEach((d,i)=>{const pr=prior(d);
  let sl=0,sa=0,best=null,bs=0;
  for(const j of V){const o=A[j];let d2=0;for(let q=0;q<nf;q++){const t=Z[i][q]-Z[j][q];d2+=t*t}
   const geo=d.c===o.c?0.35+0.65*Math.exp(-(kmB(d.lat,d.lng,o.lat,o.lng)**2)/(2*12*12)):0.35;
   const s=Math.exp(-d2/nf/0.6)*geo;sa+=s;if(o.vote>0)sl+=s;if(s>bs){bs=s;best=o}}
  const alpha=1.2;const kern=(alpha*pr+sl)/(alpha+sa);
  let model=kern,lrP=null;if(W){lrP=sig(W[nf]+Z[i].reduce((s,v,j)=>s+v*W[j],0));model=0.5*kern+0.5*lrP}
  let raw=100*((1-w)*pr+w*model);const why=[];
  if(d.vote>0){raw=raw+(100-raw)*0.6;why.push("te gusta")}else if(d.vote<0){raw=raw*0.35;why.push("descartada")}
  else{const up=raw>=100*pr;if(best&&bs>0.25&&(best.vote>0)===up&&V.length>=2)why.push(`${best.vote>0?"se parece a una que te gustó":"se parece a una que descartaste"} (${label(best)})`)}
  const cap=priceCap(d.p);if(raw>cap){raw=cap;why.push(`máximo ${cap} por precio (más de ${TARGET.toLocaleString("es-ES")} €)`)}
  d.ps=Math.round(raw);d.pwhy=why.join("; ")});
 // feature trends the model learned, for the dashboard note
 const trends=W?W.slice(0,nf).map((v,j)=>[v,FN[j]]).filter(x=>Math.abs(x[0])>0.15).sort((a,b)=>Math.abs(b[0])-Math.abs(a[0])).slice(0,4).map(x=>(x[0]>0?"+ ":"− ")+x[1]):[];
 return {likes:nL,dislikes:nD,weight:Math.round(w*100),trends}}
root.PREF={run,feats,prior,priceCap};if(typeof module!=="undefined")module.exports=root.PREF})(typeof window!=="undefined"?window:globalThis);
