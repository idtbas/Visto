import fs from 'fs'; import { Sinn } from '../js/funk.js'; import { Sinne } from '../js/sinne.js';
const D='./pod/', acts=['still','nod','shake','tilt','walking','running','speaking','chewing','swallowing','lip-puller','mouth-stretch','eyes-ud','brow-raiser'], ev=['ja','nein','hm','schritt','gehen','sprung','tanz','schlag','schwindel','tock','lage'], T={}, H=[];
for(let p=0;p<30;p++){const m=JSON.parse(fs.readFileSync(D+p+'.json')),b=fs.readFileSync(D+p+'.bin'),f=new Float32Array(b.buffer,b.byteOffset,b.length/4);
 for(const a of acts){const k=a+'|left';if(!m[k])continue;const [o,n]=m[k],s=new Sinn(),c=Object.fromEntries(ev.map(e=>[e,0])),S=new Sinne(Object.fromEntries(ev.map(e=>[e,(x)=>{if(e==='gehen'||e==='tanz')c[e]+=x?1:0;else c[e]++;}])));let geh=0,tan=0,lauf=0,her=0,bp=[];
  for(let i=0;i<n;i++){const v=f.subarray(o+i*13,o+i*13+13),d=s.take({yaw:v[1],pitch:v[2],roll:v[3],accelerationX:v[4],accelerationY:v[5],accelerationZ:v[6],rotationRateX:v[7],rotationRateY:v[8],rotationRateZ:v[9],gravityX:v[10],gravityY:v[11],gravityZ:v[12],devicelocation:'left'},v[0]+1e6);if(d){S.nimm(d);geh+=S.schr.an;tan+=S.takt.an;lauf+=S.schr.lauf>.5;her+=S.herz.da;if(S.herz.da)bp.push(S.herz.bpm);}}
  const mi=n/25/60,r=(T[a]??=[]);r.push({...Object.fromEntries(ev.map(e=>[e,c[e]/mi])),geh:geh/n*100,lauf:lauf/n*100,tan:tan/n*100,herz:her/n*100,t:mi});}}
const med=(a)=>{a=a.slice().sort((x,y)=>x-y);return a[a.length>>1]},mw=(a)=>a.reduce((x,y)=>x+y,0)/a.length;
console.log('Mittel je Minute; geh/lauf/tan/herz in % der Zeit'.padEnd(12));console.log('            '+[...ev,'geh','lauf','tan','herz'].map(e=>e.slice(0,7).padStart(8)).join(''));
for(const a in T)console.log(a.padEnd(12)+[...ev,'geh','lauf','tan','herz'].map(e=>mw(T[a].map(x=>x[e])).toFixed(1).padStart(8)).join(''));
