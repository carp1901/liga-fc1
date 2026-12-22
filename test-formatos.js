// Formatos «grupos y playoffs» y «liga y playoffs» (siembra), offline y validación online: node test-formatos.js
const E=require('./public/engine');E.CFG.offline=true;E.CFG.fastWaits=true;
let fails=0;const ok=(c,m)=>{console.log((c?'OK  ':'FALLA ')+m);if(!c)fails++},sleep=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,ms=240000)=>{const t=Date.now();while(!f()&&Date.now()-t<ms)await sleep(10);return f()};
async function jugar(room,fmt,n,extra,div){let last=null;const pid='yo';
 const e=E.act({a:'create',off:1,speed:100,room,pid,name:'Yo',cfg:{div:div||'ar1',fmt,n,...extra}});if(e)return{e};
 E.listen(room,pid,v=>last=v);E.act({a:'pick',room,pid,team:'boca'});E.act({a:'rivals',room,pid,random:true});
 const r=E.rooms[room],snap={};let ko=false;
 const iv=setInterval(()=>{if(!last)return;
  if(!ko&&r.cfg.fmt=='copa'&&r.br){ko=true;snap.grp=r.grp&&r.grp.map(g=>g.slice());snap.table=JSON.parse(JSON.stringify(r.table));snap.seed=r.seedOrder.slice();snap.total=r.total;snap.br0=r.br[0].map(m=>[m.a,m.b]);snap.t=r.t;snap.sigo=r.alive.includes('boca')}
  if(['pre','lobby'].includes(last.phase))E.act({a:'ready',room,pid,v:true})},5);
 await until(()=>last&&last.phase=='end');clearInterval(iv);clearInterval(r.timer);return{r,last,snap}}
(async()=>{
 // 1) grupos de 8: 2 grupos, 3 fechas, 1.º A vs 2.º B
 {const {e,r,last,snap}=await jugar('grp8','grupos',8);ok(!e,'crea grupos+playoffs de 8 '+(e||''));
  ok(snap.grp&&snap.grp.length==2&&snap.grp.every(g=>g.length==4),'2 grupos de 4');
  const all=snap.grp.flat();ok(new Set(all).size==8,'los 8 clubes, sin repetir');
  const rk=g=>g.map(id=>({id,...snap.table[id]})).sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||b.g-a.g).map(x=>x.id);
  const A=rk(snap.grp[0]),B=rk(snap.grp[1]);
  ok(snap.br0.length==2,'semifinales: 2 cruces');
  ok(JSON.stringify(snap.br0)==JSON.stringify([[A[0],B[1]],[B[0],A[1]]]),'cruces 1.ºA–2.ºB y 1.ºB–2.ºA');
  ok(Object.values(snap.table).every(t=>t.pj==3||t.pj===undefined),'fase de grupos: 3 partidos por club');
  ok(last.champ&&[A[0],A[1],B[0],B[1]].includes(last.champ),'campeón entre los clasificados: '+last.champ);
  ok(/grupos y playoffs/.test(E.titleName(r.cfg)),'título: '+E.titleName(r.cfg))}
 // 2) grupos de 12: 3 grupos + 2 mejores terceros = cuartos
 {const {e,last,snap}=await jugar('grp12','grupos',12);ok(!e,'crea grupos+playoffs de 12 '+(e||''));
  ok(snap.grp&&snap.grp.length==3,'3 grupos');ok(snap.br0&&snap.br0.length==4&&snap.br0.every(m=>m[0]&&m[1]),'cuartos de final: 4 cruces sin pases libres');ok(!!last.champ,'termina con campeón')}
 // 2b) copas de 12: en cuartos no se repite un cruce de la fase de grupos; y si el jugador quedó afuera, la llave arranca en 15 s y no en 60
 {const L=await Promise.all(Array.from({length:12},(_,i)=>jugar('g12b'+i,'grupos',12))),g=(s,id)=>s.grp.findIndex(z=>z.includes(id));
  ok(L.every(x=>x.snap.br0.every(([a,b])=>g(x.snap,a)!=g(x.snap,b))),'12 copas de 12: ningún cruce de cuartos repite grupo');
  ok(L.every(x=>new Set(x.snap.br0.flat()).size==8),'los 8 clasificados están una sola vez');
  ok(L.every(x=>x.snap.sigo?x.snap.t>15:x.snap.t<=15),'espera antes de la llave: 60 s si seguís, 15 s si quedaste afuera ('+L.filter(x=>!x.snap.sigo).length+' de 12 afuera)')}
 // 3) liga y playoffs con 4 clasificados: 1.º vs 4.º, 2.º vs 3.º
 {const {e,last,snap}=await jugar('mix6','mixto',6,{playoff:4});ok(!e,'crea liga+playoffs de 6 '+(e||''));
  const rk=Object.entries(snap.table).map(([id,q])=>({id,...q})).sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||b.g-a.g).map(x=>x.id);
  ok(JSON.stringify(snap.br0)==JSON.stringify([[rk[0],rk[3]],[rk[1],rk[2]]]),'semis 1.º–4.º y 2.º–3.º');ok(!!last.champ,'termina con campeón')}
 // 4) validación
 ok(/8, 12, 16 o 32/.test(E.act({a:'create',off:1,room:'grpx',pid:'yo',name:'Yo',cfg:{div:'ar1',fmt:'grupos',n:10}})||''),'grupos con 10 equipos: no se permite');
 E.CFG.offline=false;const eo=E.act({a:'create',room:'mxo',pid:'yo',name:'Yo',cfg:{div:'ar1',fmt:'mixto',n:8,playoff:4}});ok(!eo,'liga+playoffs online se puede crear '+(eo||''));
 const eg=E.act({a:'create',room:'gro',pid:'yo',name:'Yo',cfg:{div:'ar1',fmt:'grupos',n:8}});ok(!eg,'grupos+playoffs online se puede crear '+(eg||''));
 Object.values(E.rooms).forEach(r=>clearInterval(r.timer));
 console.log(fails?'FALLAS: '+fails:'Todo OK');process.exit(fails?1:0)})();
