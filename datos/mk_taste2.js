const fs=require('fs');const R=f=>fs.readFileSync(f,'utf8');
const M=JSON.parse(R('m/taste.json'));const n=v=>v===''||v==='x'||v==null?null:+v;let gone=0,upd=0,add=0;
const oldF=R('ids_fc_old_sorted.txt').split(','),bf=R('m/bits_fc.txt');
oldF.forEach((b,i)=>{const k='f'+parseInt(b,36);const c=bf[i];if(c==='g'){M[k]={gone:1};gone++;return}if(c==='?'||!M[k]||M[k].gone)return;M[k].fl|=parseInt(c,16)<<19;upd++});
const newF=R('ids_fc2.txt').split(','),fr=R('m/fc_taste_new.txt').trim().split('\n');
newF.forEach((b,i)=>{const k='f'+parseInt(b,36);const f=fr[i].split('|');if(f[0]==='g'){M[k]={gone:1};gone++;return}
 M[k]={fl:parseInt(f[0],36),tm:+f[1],sur:f[2]==='2'?1:0,cs:n(f[3]),an:n(f[4]),floor:n(f[5]),ty:f[6],nm:+f[7],Lin:n(f[8]),out:f[9]===''?null:f[9]/100,sky:f[10]===''?null:f[10]/100,gr:f[11]===''?null:f[11]/100};add++});
if(fs.existsSync('m/bits_tp.txt')){const oldT=R('ids_tp_old_sorted.txt').split(','),bt=R('m/bits_tp.txt');oldT.forEach((b,i)=>{const k='t'+parseInt(b,36);const c=bt[i];if(c==='g'){M[k]={gone:1};gone++;return}if(c==='?'||c==='f'||!M[k])return;M[k].fl|=parseInt(c,16)<<19;upd++})}
if(fs.existsSync('m/tp_taste_new.txt')){const newT=R('ids_tp2.txt').split(','),tr=R('m/tp_taste_new.txt').trim().split('\n');newT.forEach((b,i)=>{const f=tr[i].split('|');if(f[0]==='f'||f[0]==='?')return;if(f[0]==='g'){M['t'+parseInt(b,36)]={gone:1};gone++;return}const fl=f[3];
 M['t'+parseInt(b,36)]={fl:parseInt(f[0],36),tm:+f[1],yr:n(f[2]),floor:/bajo/i.test(fl)?0:/^-?\d+$/.test(fl)?+fl:null,Lin:n(f[4]),out:f[5]===''?null:f[5]/100,sky:f[6]===''?null:f[6]/100,gr:f[7]===''?null:f[7]/100};add++})}
fs.writeFileSync('m/taste2.json',JSON.stringify(M));console.log('gone',gone,'upd',upd,'add',add,'total',Object.keys(M).length);
