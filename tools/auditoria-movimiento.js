// Auditoría del 2D en partidos completos: amontonamiento, apoyos al que la tiene, distancias en los saques y offside.
// Uso: node tools/auditoria-movimiento.js [--n 24] [--semilla 1] [--raiz carpeta] [--online] [--json]
const path=require('path'),arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]},has=k=>process.argv.includes('--'+k);
const ROOT=path.resolve(arg('raiz',path.join(__dirname,'..'))),N=+arg('n',24),SEED=+arg('semilla',1),ON=has('online'),KN=JSON.parse(process.env.AUD_2D||'null');
const E=require(path.join(ROOT,'public/engine')),{Sim}=require(path.join(ROOT,'public/sim2d')),D=require(path.join(ROOT,'public/data'));
let seed=SEED*7919+13;const lcg=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;Math.random=lcg;
Object.assign(E.CFG,{offline:false,externalClock:true,auth2dServer:true,srvMax:99,sj:false});if(!ON)E.CFG.spmO=E.CFG.spm=120;
const X0=20,Y0=20,FW=680,FH=400,W=720,H=440,M915=57,ds=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const seg=(a,b,p)=>{const vx=b.x-a.x,vy=b.y-a.y,l=vx*vx+vy*vy||1,t=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.y-a.y)*vy)/l));return Math.hypot(p.x-a.x-vx*t,p.y-a.y-vy*t)};
const A={m:0,cerca:0,rac:0,mis3:0,corre:0,corre3:0,par:0,sep:0,ow:0,op:0,op0:0,ad:0,pas:0,pasOk:0,pj:0,g:0,sh:0,con:0,conD:0,dist:{},of:{ok:0,mal:0,no:0,noM:[],malM:[],fkAd:0,fkN:0},ej:[],bw:0,golAd:0};
const dst=(k,S,s,pt,lim=M915)=>{const o=S.P.filter(p=>p.s!==s&&!p.off&&p.k>0);if(!o.length)return;const v=Math.min(...o.map(p=>ds(p,pt))),q=A.dist[k]||(A.dist[k]={n:0,mal:0,min:1e9,s:0,lim});q.n++;q.s+=v;if(v<lim-1){q.mal++}if(v<q.min)q.min=v;return v};
const cnt=(k,bad)=>{const q=A.dist[k]||(A.dist[k]={n:0,mal:0});q.n++;if(bad)q.mal++};
class M extends Sim{
 // línea real: penúltimo rival y pelota, solo en campo contrario
 __lin(as){const u=x=>as?W-x:x,df=this.P.filter(z=>z.s!==as&&!z.off).map(z=>u(z.x)).sort((a,b)=>b-a);return{u,l:Math.max(df[1]||0,u(this.B.x),W/2)}}
 kick(...a){const S=this,o=S.B.own,sc=S.sc,n0=S.passes;const koP=S.koP;let L=null;if(o&&S.free){const q=S.__lin(o.s);L={s:o.s,n:S.n,l:q.l,u:new Map(S.P.filter(p=>p.s===o.s&&p!==o&&!p.off).map(p=>[p,q.u(p.x)-q.l]))}}
  const foul=S.__fl&&S.__fl.c===o?S.__fl:null,vf=foul?S.P.filter(p=>p.s!==o.s&&!p.off&&p.k>0).map(p=>ds(p,S.B)):null,ko=koP&&koP===o?{r:Math.min(...S.P.filter(p=>p.s!==o.s&&!p.off).map(p=>ds(p,{x:W/2,y:H/2}))),c:S.P.some(p=>!p.off&&p!==o&&(p.s?p.x<W/2-6:p.x>W/2+6))}:null;
  const r=super.kick(...a);if(S.passes>n0){if(S.free&&!sc){S.__of=L;if(a[3])A.pas++}if(foul){S.__fl=null;const v=Math.min(...vf);const q=A.dist.falta||(A.dist.falta={n:0,mal:0,min:1e9,s:0});q.n++;q.s+=v;if(v<M915-1)q.mal++;q.min=Math.min(q.min,v)}if(ko&&S.free){cnt('medio_circulo',ko.r<M915-1);cnt('medio_campo',ko.c)}}return r}
 offCall(p){const o=this.__of,m=o&&o.u.get(p);if(m!=null&&m>0)A.of.ok++;else{A.of.mal++;A.of.malM.push(m==null?null:+m.toFixed(1))}this.__of=null;return super.offCall(p)}
 step(){const S=this,B=S.B,P=S.P;if(!P.length||!S.free)return super.step();if(!S.__i){S.__i=1;if(!ON)for(const k of['gkR','gkD','gkT','shA','shV','shC','shH'])S[k]=undefined;if(KN)Object.assign(S,KN)}
  const sc0=S.sc,ph0=sc0&&sc0.ph,o0=B.own;super.step();const sc=S.sc,o=B.own;
  if(sc0&&sc===sc0&&sc.ph!==ph0){const ph=sc.ph;
   if(sc.k==='gk'&&ph==='go'){dst('arco',S,sc.side,sc.sp);const gx=sc.side?X0+FW:X0;cnt('arco_area',P.some(p=>p.s!==sc.side&&!p.off&&Math.abs(p.x-gx)<106&&Math.abs(p.y-H/2)<130))}
   if(sc.k==='lat'&&ph==='lt')dst('lateral',S,sc.side,B,13);
   if(sc.k==='cor'&&(ph==='ru'||ph==='sh'))dst(sc.fkd?'libre_lejano':'corner',S,sc.side,{x:S.fx?S.fx.x:B.x,y:S.fx?S.fx.y:B.y});
   if(sc.k==='cor'&&ph==='cx'&&sc.fkd){A.of.fkN++;const L=S.__lin(sc.side);const u=P.filter(p=>p.s===sc.side&&!p.off&&p!==sc.taker&&p.k>0&&L.u(p.x)>L.l+4);if(u.length)A.of.fkAd++}
   if(sc.k==='fk'&&ph==='run')dst('libre_directo',S,sc.side,sc.ba);
   if(sc.k==='pen'&&ph==='run'&&!S.pso){const gx=S.geo(sc.side).gx;cnt('penal_area',P.some(p=>p!==sc.taker&&p.k>0&&!p.off&&((Math.abs(p.x-gx)<106&&Math.abs(p.y-H/2)<130)||ds(p,sc.ba||B)<M915-1)))}}
  if(sc0&&sc0.k==='foul'&&!sc&&o)S.__fl={c:o,n:S.n};if(S.__fl&&(o!==S.__fl.c)&&S.n-S.__fl.n>2)S.__fl=null;
  if(o&&o!==o0&&S.__of&&!sc){const L=S.__of,m=o.s===L.s?L.u.get(o):null;if(o.s===L.s)A.pasOk++;if(m!=null&&m>0){A.of.no++;A.of.noM.push(+m.toFixed(1))}S.__of=null}
  if(sc||S.rp||S.ko||S.koP||S.pre)return;if(S.n%3)return;
  A.m++;const f=P.filter(p=>!p.off&&p.k>0),c=f.filter(p=>ds(p,B)<60);A.cerca+=c.length;if(c.length>=5)A.rac++;if(c.filter(p=>p.s).length>=3||c.filter(p=>!p.s).length>=3)A.mis3++;
  let pr=0;for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++)if(f[i].s===f[j].s&&ds(f[i],f[j])<40)pr++;A.par+=pr;
  const run=s=>f.filter(p=>{if(p.s!==s||p===o)return false;const d=ds(p,B),v=Math.hypot(p.vx,p.vy);return d>18&&d<170&&v>1.1&&((B.x-p.x)*p.vx+(B.y-p.y)*p.vy)/(d*v)>.88}).length;
  if(o&&o.k>0){const r=run(1-o.s);A.corre+=r;A.conD++;if(r>=3)A.corre3++;const dir=o.s?-1:1,op=f.filter(p=>p.s!==o.s);let n=0,ad=0;for(const q of f){if(q.s!==o.s||q===o)continue;const d=ds(q,o);if(d<50||d>230)continue;if(Math.min(...op.map(z=>ds(z,q)))<34)continue;/* el que presiona pegado solo tapa si está del lado del pase */if(op.some(z=>{const e=ds(z,o);if(e<42&&((z.x-o.x)*(q.x-o.x)+(z.y-o.y)*(q.y-o.y))/(e*d||1)<.72)return false;return seg(o,q,z)<24}))continue;n++;if(dir*(q.x-o.x)>15)ad++}A.ow++;A.op+=n;if(!n)A.op0++;if(ad)A.ad++;if(Math.hypot(o.vx,o.vy)>1.3)A.con++}
 }}
E.CFG.Sim=M;const TE=D.DIVS.find(d=>d.id==='ar1').teams.map(t=>t.id);let k=0;
while(A.pj<N){const room='q'+(k++)+'z',X='x'+room,pids=[X,'b1'+room,'b2'+room,'b3'+room],a=TE.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(lcg()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 E.act({a:'create',pid:X,name:'X',room,uid:'u'+room,cfg:{div:'ar1',fmt:'liga1',n:4}});for(let i=1;i<4;i++)E.act({a:'join',pid:pids[i],name:'B'+i,room,uid:'u'+i+room});pids.forEach(p=>E.listen(room,p,()=>{}));pids.forEach((p,i)=>E.act({a:'pick',room,pid:p,team:a[i]}));const r=E.rooms[room];let t=0;
 while(t++<4000){if(['pre','lobby'].includes(r.phase))pids.forEach(p=>E.act({a:'ready',room,pid:p,v:true}));for(const m of r.ms||[]){const p=m.pend;if(p&&p.id!=null){if(p.sh==null)p.sh=p.kind?'-':'C';if(p.dv==null)p.dv=p.kind?'-':'L'}}
  E.tickRoom(room);if((r.ms||[]).length&&r.ms.every(m=>m.finished))for(const m of r.ms){if(m.__d)continue;m.__d=1;A.pj++;A.g+=m.ga+m.gb;A.sh+=m.st[0][1]+m.st[1][1]}
  if(['end','fin'].includes(r.phase)||A.pj>=N)break}E.removeRoom&&E.removeRoom(room)}
const pc=(a,b)=>b?+(100*a/b).toFixed(1):0,md=(a,b)=>b?+(a/b).toFixed(2):0;
const R={pj:A.pj,goles:md(A.g,A.pj),remates:md(A.sh,A.pj),pases:md(A.pas,A.pj),pasesOk:pc(A.pasOk,A.pas),
 amontonamiento:{cercaDeLaPelota:md(A.cerca,A.m),racimo5:pc(A.rac,A.m),mismoEquipo3:pc(A.mis3,A.m),correnALaPelota:md(A.corre,A.conD),corren3omas:pc(A.corre3,A.conD),paresEncima:md(A.par,A.m)},
 apoyos:{opciones:md(A.op,A.ow),sinOpcion:pc(A.op0,A.ow),haciaAdelante:pc(A.ad,A.ow),conduce:pc(A.con,A.ow)},
 distancias:Object.fromEntries(Object.entries(A.dist).map(([k,q])=>[k,{n:q.n,mal:q.mal,...(q.min<1e9?{min:+q.min.toFixed(0),media:md(q.s,q.n)}:{})}])),
 offside:{bienCobrados:A.of.ok,malCobrados:A.of.mal,noCobrados:A.of.no,margenNo:A.of.noM.sort((a,b)=>b-a).slice(0,12),margenMal:A.of.malM.slice(0,12),libreConAdelantado:A.of.fkAd+'/'+A.of.fkN}};
console.log(has('json')?JSON.stringify(R):JSON.stringify(R,null,1).replace(/\n {2,}/g,' '));
