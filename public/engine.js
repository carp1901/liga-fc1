(function(){
const D=typeof require!=='undefined'?require('./data'):window.DATA,DEV=typeof require!=='undefined'?require('./player-development'):window.PLAYERDEV,REG=typeof require!=='undefined'?require('./player-regens'):window.PLAYERREG,CL=typeof require!=='undefined'?require('./clasicos'):(window.CLASICOS||{RIV:{},nivel:()=>null,nombre:()=>null,clasico:()=>null}),DTP=typeof require!=='undefined'?require('./dt'):window.DTP,{DIVS,CUPS,TM,FM,slots,autoXI,exactSlots,roleFit,squad,setMix,roleOvr,squadMode,loadSquads,PHIL,phOff,phDelta,validPhil}=D,AV=(x,a)=>x.at?x.at[a]:x.r,avg=(arr,f)=>arr.length?arr.reduce((s,x)=>s+f(x),0)/arr.length:60,rnd=Math.random,rooms={},CFG={randN:D.RANDOM_N,rVoteT:15,rGraceV:10000,rGraceP:30000,rankMin:D.MIN_HUMANOS,rankMinN:D.MIN_EQUIPOS,tick:1000,base:1,auth2d:false,auth2dServer:false,Sim:null,shotN:.42,spm:120,atkK:1.22,offline:typeof window!=='undefined',fastWaits:false,realK:D.NORMAL.K,realC:D.NORMAL.C,externalClock:false,onlineSpd:1.5,waitMaxS:5,spDl:6000,spReach:12000,free2d:true,mmWait:120000,mmPick:20000,mmDraw:6000,mmPhil:20000,mmDif:5000,mmRev:3000,mmLost:10000,mmReconn:30000,mmXh:5};   // mm*: plazos del mano a mano al azar (ms, hora real): espera de rival, club, sorteo de estadio, filosofía y alargue, tiempo extra si no coinciden en el alargue, revelación, desconexión antes de la pretemporada y desde ella; mmXh: pausa del alargue (s)   // free2d: el 2D alojado decide remates, atajadas y goles (modo autónomo, auditoría 10/12/2026); false vuelve al motor que tira dados por jugada   // onlineSpd: ritmo del reloj online (1,5 min de partido por segundo: liga de 8 a una rueda en ~10-13 min) · waitMaxS: tope de espera por tiempo al 2D lento · spDl: tope de una decisión de pelota parada   // externalClock: el reloj lo maneja quien aloja el motor (Worker) con tickRoom; sin setInterval propios
// Fuerza efectiva por modo: equilibrado = plantel normalizado (data.js); normal = diferencias reales atenuadas (CFG.realK) para que la calidad no decida de antemano.
const cmpV=v=>CFG.realC+(v-CFG.realC)*CFG.realK;
const sqOf=(r,team)=>{const c=r.sqc||(r.sqc={});if(c[team])return c[team];const mix=!!(r.cfg&&r.cfg.mix)||r.offline===false,raw=squadMode(team,mix);let base=raw;if(r.offline&&r.cfg&&r.cfg.real&&DEV){r.dev=r.dev||cl(r.cfg.dev||{});const dm=r.dev[team]||(r.dev[team]={});base=raw.map((x,i)=>{const player={...x,age:(Number(x.age)||24)+(r.cfg.ros?0:Math.max(0,(Number(r.cfg.season)||2026)-2026))/* en las carreras los planteles propios ya cumplen años en cada cierre (ros): sumar además las temporadas los envejecía el doble */},key=String(x.uid||x.id||'legacy:'+i);let d=dm[key]||(dm[i]||null);if(!d){const seed=team+':'+key+':'+(x.n||'');d={profile:DEV.createProfile(player,seed),r:x.r,at:{...(x.at||{})}}}dm[key]=d;if(Object.prototype.hasOwnProperty.call(dm,i))delete dm[i];return{...player,r:d.r??x.r,pt:d.profile.pot,s0:d.profile.s0,at:{...(x.at||{}),...(d.at||{})}}})}return c[team]=mix?base:base.map(x=>({...x,ro:x.r/* media real, la que se muestra */,r:cmpV(x.r),at:Object.fromEntries(Object.keys(x.at||{}).map(a=>[a,cmpV(x.at[a])]))}))};
const INTL=D.INTL||[],cupOf=div=>CUPS.find(x=>'cup:'+x.id==div)||INTL.find(x=>'cup:'+x.id==div)||null;   // copas regionales (CUPS) e internacionales (INTL: Libertadores), las dos con prefijo 'cup:'
const poolOf=r=>r.cfg.mm?DIVS.flatMap(d=>d.teams):r.cfg.grp?r.cfg.grp.flat().map(i=>TM[i]):r.cfg.teams?r.cfg.teams.map(i=>TM[i]):r.cfg.div=='all'?DIVS.filter(d=>d.country!='Uruguay').flatMap(d=>d.teams):r.cfg.cup?(cupOf(r.cfg.div)||{clubs:[]}).clubs.map(i=>TM[i]):(DIVS.find(d=>d.id==r.cfg.div)||{teams:[]}).teams;
const cl=o=>JSON.parse(JSON.stringify(o)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),txt=(s,n)=>String(s||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,n);
const shuf=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function bestInitialXI(sq){let best={f:0,xi:autoXI(sq,0,null,1),score:-Infinity};for(let f=0;f<FM.length;f++){const sl=slots(f),roles=exactSlots(f,1),xi=autoXI(sq,f,null,1),score=xi.reduce((s,i,k)=>s+(i>=0?roleOvr(sq[i],sl[k],roles[k])*(sq[i].p==sl[k]?1:.8)+roleFit(sq[i],roles[k]):0),0);if(score>best.score+1e-7)best={f,xi,score}}return best}
// El once inicial solo depende del plantel (squad devuelve siempre el mismo arreglo hasta que cambia con loadSquads): se calcula una vez por plantel.
const XI0=new WeakMap(),xiDe=sq=>{let p=XI0.get(sq);if(!p)XI0.set(sq,p=bestInitialXI(sq));return p};
function newTac(team){const sq=squad(team),pick=xiDe(sq),xi=pick.xi.slice(),best=p=>xi.reduce((b,i)=>sq[i].p==p&&(b<0||AV(sq[i],'rem')>AV(sq[b],'rem'))?i:b,-1);
 return{f:pick.f,st:1,pr:1,wing:0,sal:0,mk:0,auto:0,xi,cap:xi.reduce((b,i)=>(sq[i].at?.lea||50)*.65+sq[i].r*.35>(sq[b].at?.lea||50)*.65+sq[b].r*.35?i:b,xi[0]),pk:best('DEL'),k1:TM[team].c1,k2:TM[team].c2}}
const COPA_C=60,COPA_K=.65;   // sin el +10 las categorías quedaron más cerca: antes 64 y .5 (medido con simGame: Primera–B Metro gana el grande 55 %, antes 61 %; Primera–Nacional 46 %, igual que antes)
// Energía. P.ft = cansancio con el que cada jugador llega al partido (0 = entero). En los 90' se gasta EN90 (más con presión alta, poca
// resistencia para su nivel o edad; el arquero, un tercio) y entre fechas se recupera la mitad: el titular fijo se estabiliza cerca de 70 %.
// El cansancio previo pesa en el rendimiento (ftK): alrededor de ±2 % entre uno fundido y uno descansado.
const EN90=28,FT_REC=.5,ftK=f=>clamp(1-.14*((f||0)-24)/100,.92,1.03),
 ftDe=(r,team)=>{if(!r.order||!r.pl)return null;const p=r.order.find(q=>r.pl[q].team==team),f=p!=null&&r.pl[p].ft;if(!f)return null;for(const k in f)return f;return null},
 gasto90=(x,tc)=>x.p=='POR'?EN90*.33:EN90*clamp(1-((Number(x.at&&x.at.res)||60)-(Number(x.r)||60)+2)*.018,.75,1.3)*clamp(1+((Number(x.age)||26)-27)*.015,.88,1.2)*[.92,1,1.14][tc.pr??1],
 minJug=(m,s,i,xi,min)=>{const a=m.en&&m.en[s][i]!=null?m.en[s][i]:0,out=m.ex&&m.ex[s][i];if(out!=null)return Math.max(0,out-a);return xi.includes(i)?Math.max(0,min-a):0},   // minutos en cancha (entró en m.en, salió o lo echaron en m.ex)
 energia=(P,m,s,i,min)=>{const f=(P.ft&&P.ft[i])||0,x=squad(P.team)[i];return clamp(100-f-(m&&x?gasto90(x,P.tac)*minJug(m,s,i,P.tac.xi,min)/90:0),0,100)};
function strength(r,team,tc,off,ph){const sq=sqOf(r,team),ft=ftDe(r,team),sl=slots(tc.f),roles=exactSlots(tc.f,tc.st),n=k=>sl.filter(s=>s==k).length,o={a:0,m:0,d:0};
 tc.xi.forEach((i,k)=>{const x=sq[i],s=sl[k],v=off&&off.has(i)?0:(roleOvr(x,s,roles[k])+phDelta(ph,s))*(x.p==s?1:.8)*(ft?ftK(ft[i]):1)*(i==tc.cap?1.01+Math.max(0,Math.min(92,Number(x.at?.lea)||50))*.00025:1);if(s=='POR'||s=='DEF')o.d+=v/(1+n('DEF'));else if(s=='MED')o.m+=v/n('MED');else o.a+=v/n('DEL')});
 o.a*=[.97,1,1.04][tc.st];o.d*=[1.04,1,.97][tc.st];o.m*=[.99,1,1.02][tc.pr];o.d*=[1.02,1,.99][tc.pr];{const ld=tc.ld??1;o.m*=[.988,1,1.012][ld];o.d*=[1.012,1,.988][ld]}if(r.cfg&&r.cfg.fmt=='copa'&&!r.cfg.mix){for(const k of['a','m','d'])o[k]=COPA_C+(o[k]-COPA_C)*COPA_K}const adj=Number(r.cfg&&r.cfg.teamAdj&&r.cfg.teamAdj[team]);if(adj>0&&adj!==1)for(const k of['a','m','d'])o[k]*=adj;return o}   // Copa: las diferencias entre divisiones se acortan (el ascenso puede dar pelea)
function chain(tc,wing,off){const[d,m,a]=FM[tc.f],ln0=[[0],[...Array(d).keys()].map(i=>1+i),[...Array(m).keys()].map(i=>1+d+i),[...Array(a).keys()].map(i=>1+d+m+i)],ln=ln0.map(x=>{const y=off?x.filter(s=>!off.has(tc.xi[s])):x;return y.length?y:x}),
 yOf=(l,s)=>(ln[l].indexOf(s)+1)/(ln[l].length+1),pick=(l,ty)=>ln[l].reduce((b,s)=>Math.abs(yOf(l,s)-ty)<Math.abs(yOf(l,b)-ty)?s:b,ln[l][0]);
 const side=rnd()<.5?.12:.88;let l=rnd()<.3?0:1,cur=pick(l,.5),ch=[cur];
 while(l<3){const nl=rnd()<.35&&l>0&&ch.length<7?l:l+1,ty=wing&&nl>=2?side:.5+(rnd()-.5)*.35;cur=pick(nl,nl==l?1-yOf(l,cur):(yOf(l,cur)+ty*2)/3);if(nl==l&&ch.includes(cur))continue;ch.push(cur);l=nl}
  if(ch.length>=3&&(wing||rnd()<.2)&&ln[1].length>=4&&rnd()<.6){const fb=side<.5?ln[1][0]:ln[1][ln[1].length-1];if(!ch.includes(fb)&&!(off&&off.has(tc.xi[fb])))ch.splice(ch.length-1,0,fb)}return ch}
const wx=f=>{if(CFG.wxForce)return JSON.parse(JSON.stringify(CFG.wxForce));   /* solo para el banco de pruebas: clima fijo */if(f==null)f=.15;const z=(f-.5)/.2,w=Math.exp(-z*z),b=30-27*w+(rnd()-.5)*10;let k=rnd()<.22+.1*w?2:rnd()<.45?1:0,t=Math.round(b-(k==2?3:0));if(w>.5&&b<=5&&rnd()<.4){k=3;t=Math.round(-2+rnd()*5)}const o={k,t};if(k==2)o.ri=rnd()<.35?2:1;const ws=rnd()<.12+.22*w+(k==2?.15:0)?(rnd()<.3?2:1):0;if(ws)o.wd={a:Math.round(rnd()*628)/100,s:ws};return o}   /* clima ampliado (pruebas del dueño): intensidad de lluvia (ri 1 ligera, 2 intensa) y viento (wd: dirección y fuerza 1 moderado, 2 fuerte). La nieve y su estacionalidad quedan iguales */,newMatch=(a,b,f)=>({a,b,w:wx(f),spv:Math.min(1.35,Math.max(.7,.88*Math.exp((rnd()+rnd()+rnd()-1.5)*.95)))/* pruebas del dueño: severidad del árbitro acotada; antes iba de x0,2 a x3,7 y algunos partidos tenían 40 faltas */,ga:0,gb:0,xg:[0,0],clock:0,pace:.96+rnd()*.08,acc:0,replayHold:0,busyGrace:2,finishWait:0,halfDone:false,finished:false,limit:0,evs:[],gl:[],fl:null,st:[[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]],pg:[{},{}],pas:[{},{}],pr:[{},{}],yc:[{},{}],off:[new Set(),new Set()],used:[new Set(),new Set()],sb:[0,0],of:[0,0],fc:[{},{}],lf:[-9,-9]});
const rate=(m,s,i,d)=>{if(i>=0)m.pr[s][i]=clamp((m.pr[s][i]??6)+d,3,10)},eid=r=>r.eid=(r.eid||0)+1;
const nm=(r,m,s,i)=>squad(r.pl[s?m.b:m.a].team)[i].n;   // nombre del jugador i del lado s
function scoreOG(r,m,s,j,min){s?m.gb++:m.ga++;m.st[s][2]++;rate(m,1-s,j,-.9);m.gl.push({t:s,n:nm(r,m,1-s,j),m:min,k:'og'})}   // gol en contra: suma para el que ataca, pero el nombre es el del defensor y no entra en la tabla de goleadores
function scoreG(r,m,s,i,min,k,as){s?m.gb++:m.ga++;if(!((k=='pen'||k=='fk'||k=='cor')&&m.hosted&&m.sim&&m.sim.free))m.st[s][2]++;   /* gol de pelota parada con el 2D libre: el remate al arco se suma cuando se ve (spShot/hostSpShot) */
 m.pg[s][i]=(m.pg[s][i]||0)+1;if(as>=0)m.pas[s][as]=(m.pas[s][as]||0)+1;rate(m,s,i,.9);rate(m,s,as,.35);const D=r.pl[s?m.a:m.b].tac;rate(m,1-s,D.xi[0],-.25);D.xi.forEach((j,q)=>{if(q&&q<=FM[D.f][0])rate(m,1-s,j,-.08)});m.gl.push({t:s,n:nm(r,m,s,i),m:min,k})}
const penP=(rem,ref)=>clamp(.76+(rem-ref)/300,.6,.88),penX=(rem,ref)=>rnd()<penP(rem,ref)?'g':rnd()<.6?'s':'o';   // definición de un penal (g=gol, s=atajado, o=afuera): la usan el penal de los 90' y la tanda
// Suspensiones: P.sus = índices del plantel expulsados en su último partido. Se pierden el siguiente y entra solo el mejor reemplazante (misma lógica de eficacia por puesto que autoXI).
const susOf=P=>new Set([...((P&&P.sus)||[]),...Object.keys((P&&P.inj)||{}).map(Number)]);
function fixSus(P){if(!P||!P.tac||!P.team||!susOf(P).size)return;const sq=squad(P.team),t=P.tac,ban=susOf(P);const auto=autoXI(sq,t.f,ban,t.st);if(Array.isArray(t.xi)&&t.xi.length==auto.length&&t.xi.every(i=>i>=0)){   // solo se reemplaza a los suspendidos/lesionados: el resto del once que armó el DT se respeta (antes se pisaba todo con el once automático)
  const keep=new Set(t.xi.filter(i=>!ban.has(i))),nx=t.xi.map((i,k)=>{if(!ban.has(i))return i;let c=auto[k];if(c==null||c<0||keep.has(c)||ban.has(c))c=auto.find(j=>j>=0&&!keep.has(j)&&!ban.has(j));if(c==null)return-1;keep.add(c);return c});t.xi=nx.every(i=>i>=0)?nx:auto}else t.xi=auto;if(t.xi.every(i=>i>=0)){if(ban.has(t.cap)||!t.xi.includes(t.cap))t.cap=t.xi.reduce((q,i)=>sq[i].r>sq[q].r?i:q,t.xi[0]);if(ban.has(t.pk)||!t.xi.includes(t.pk))t.pk=t.xi.reduce((q,i)=>sq[i].p=='DEL'&&(q<0||sq[i].r>sq[q].r)?i:q,-1)}}
function pickTaker(r,m,s){const P=r.pl[s?m.b:m.a],tc=P.tac,sq=sqOf(r,P.team);let i=tc.pk;if(!tc.xi.includes(i)||m.off[s].has(i))i=tc.xi.filter((x,k)=>k&&!m.off[s].has(x)).reduce((b,x)=>b<0||AV(sq[x],'rem')>AV(sq[b],'rem')?x:b,-1);return i}
const tSlot=(r,m,s)=>r.pl[s?m.b:m.a].tac.xi.indexOf(pickTaker(r,m,s));   // puesto (en el once) del ejecutor designado: el 2D lo usa para que cobre él y no el más cercano
// faltas: la presión alta genera más; tarjetas; el expulsado deja al equipo con uno menos. Cada falta puede ser penal, tiro libre peligroso o falta simple.
function foul(r,m,s,min,fx){const XE=ev=>fx&&fx.e?Object.assign(fx.e,ev,{ask:1}):ev;   // con el 2D como origen (fx) el evento es el mismo objeto de la jugada que ya está en pantalla: se completa en lugar de crear otro
 const P=r.pl[s?m.b:m.a],tc=P.tac,sq=sqOf(r,P.team),sl=slots(tc.f),c=[],avA=avg(tc.xi.filter((i,k)=>k).map(i=>sq[i]),x=>AV(x,'ant'));tc.xi.forEach((i,k)=>{if(k&&!m.off[s].has(i))for(let w=0;w<Math.max(1,Math.round(({DEF:9,MED:10,DEL:6}[sl[k]]||5)*(m.yc[s][i]>0?.35:1)/(1+((m.fc&&m.fc[s][i])||0)*.6)*clamp(1+(avA-AV(sq[i],'ant'))/120,.7,1.4)));w++)c.push(i)});if(!c.length)return;
 const i=fx&&fx.fo!=null&&tc.xi[fx.fo]!=null?tc.xi[fx.fo]:c[Math.floor(rnd()*c.length)];if(m.fc)m.fc[s][i]=(m.fc[s][i]||0)+1;if(m.lf)m.lf[s]=min;rate(m,s,i,-.15);m.fl={id:eid(r),m:min,x:'f',s,n:sq[i].n};const o=1-s,z=fx?{pen:.01,fkd:.1,fkl:.2,plain:.9}[fx.z]:rnd(),q=rnd(),yP=.265*[.9,1,1.15][tc.pr]*(s==1&&!(r.cfg&&r.cfg.mm)?1.08:1)*(m.yc[s][i]>0?.85:1),rP=.006*[.6,1,1.3][tc.pr]*(s==1&&!(r.cfg&&r.cfg.mm)?1.08:1);const fcn=(m.fc&&m.fc[s][i])||1,hasY=m.yc[s][i]>0,kk=tc.xi.indexOf(i),lastMan=kk>0&&sl[kk]!='POR'&&m.cnt&&m.cnt.s==o&&m.cnt.min>=min-1&&rnd()<.12;   // tarjetas con motivo: 1.ª falta sin tarjeta (salvo penal), 2.ª amarilla, 3.ª (2.ª amarilla) expulsión; el último hombre que derriba en contraataque es roja
 let red=lastMan||q<rP*.4;
 if(red&&lastMan)m.fl.lm=1;
 if(!red&&(hasY?q<.25:fcn>=2?q<.45:q<yP*.6||(z<.03&&q<.5))){   /* pruebas del dueño: tarjetas por probabilidad (antes: amarilla segura a la 2.ª falta y expulsión segura del amonestado que volvía a pegar, con decenas de amarillas por partido) */m.yc[s][i]=(m.yc[s][i]||0)+1;m.st[s][5]++;rate(m,s,i,-.3);m.fl.x='y';(m.cl||(m.cl=[])).push([min,s,sq[i].n,'y']);if(m.yc[s][i]>=2){red=true;m.fl.x='r2'}}
 if(red){m.off[s].add(i);(m.ex=m.ex||[{},{}])[s][i]=min;(m.rj=m.rj||[[],[]])[s].push({i,min});m.st[s][6]++;rate(m,s,i,-1.5);if(m.fl.x!='r2')m.fl.x='r';(m.cl||(m.cl=[])).push([min,s,sq[i].n,'r'])}   // registro de tarjetas con minuto (fixture: carta del partido)
 const CD=m.fl.x=='f'?{}:{cd:m.fl.x,cs:s,ck:kk},tk=pickTaker(r,m,o),gk=tc.xi[0];
 if(z<.03){const rm=AV(sqOf(r,r.pl[o?m.b:m.a].team)[tk],'rem'),rf=AV(sq[gk],'ref');penStart(r,m,o,tk,gk,rm,rf,XE({id:eid(r),k:'pen',m:min,t:o,n:nm(r,m,o,tk),si:tk,ts:tSlot(r,m,o),fn:sq[i].n,...CD}))}
 else if(z<.17){const dm=fx&&fx.e&&fx.e.dm?clamp(fx.e.dm,16,32):16+Math.floor(rnd()*17);spStart(r,m,'fkd',o,tk,gk,XE({id:eid(r),k:'fk',m:min,t:o,n:nm(r,m,o,tk),si:tk,ts:tSlot(r,m,o),fn:sq[i].n,dm,...CD}))}
 else if(z<.27){spStart(r,m,'fkl',o,tk,gk,XE({id:eid(r),k:'fk',ft:'l',m:min,t:o,n:nm(r,m,o,tk),si:tk,ts:tSlot(r,m,o),fn:sq[i].n,...CD}))}
 else m.evs.push(fx&&fx.e?Object.assign(fx.e,{id:eid(r),k:'foul',m:min,t:o,fn:sq[i].n,...CD}):{id:eid(r),k:'foul',m:min,t:o,fn:sq[i].n,...CD})}
// Cambios. entra(): registra un cambio (el que sale de xi[w], el que entra) igual para lesiones, automáticos y los del DT.
const MAXSB=5;
// m.sm: desde qué minuto juega el que ocupa cada puesto (0 = de arranque). Se rearma cuando cambian los puestos: el descanso es del jugador.
const smSync=(m,s,tc)=>{(m.sm=m.sm||[{},{}])[s]=Object.fromEntries(tc.xi.map((i,k)=>[k,(m.en&&m.en[s][i])||0]))};
// Capitán y ejecutor: se respetan los elegidos mientras estén en cancha; si salieron, toma la cinta el de más liderazgo y patea el mejor definidor.
const capPk=(t,sq,off)=>{const on=t.xi.filter(i=>i>=0&&!(off&&off.has(i)));if(!on.length)return;const li=i=>(sq[i].at?.lea||50)*.65+sq[i].r*.35;if(!on.includes(t.cap))t.cap=on.reduce((q,i)=>li(i)>li(q)?i:q);if(!on.includes(t.pk)){const d=on.filter(i=>sq[i].p!='POR');t.pk=(d.length?d:on).reduce((q,i)=>AV(sq[i],'rem')>AV(sq[q],'rem')?i:q)}};
function entra(m,s,tc,w,inn,min){const out=tc.xi[w];tc.xi[w]=inn;(m.en=m.en||[{},{}])[s][inn]=min;(m.ex=m.ex||[{},{}])[s][out]=min;m.used[s].add(out);(m.subIn=m.subIn||[new Set(),new Set()])[s].add(inn);m.sb[s]++;m.pr[s][inn]=6;smSync(m,s,tc);return out}
const libre=(m,s,P,i)=>!P.tac.xi.includes(i)&&!m.off[s].has(i)&&!m.used[s].has(i)&&!susOf(P).has(i),capOk=(P,sq,m,s)=>capPk(P.tac,sq,m.off[s]);
const vale=(x,g,want)=>(x.p==g?x.r:x.r*.7+roleOvr(x,g,want)*.3-14)+roleFit(x,want);   // cuánto rinde x en ese puesto, en puntos de media
function injury(r,m,min){if(min<3||min>88)return;for(let s=0;s<2;s++){if(m.sb[s]>=MAXSB||rnd()>.0015)continue;const P=r.pl[s?m.b:m.a],tc=P.tac,sq=squad(P.team),sl=slots(tc.f),xi=tc.xi,c=xi.map((i,k)=>k).filter(k=>k&&!m.off[s].has(xi[k]));if(!c.length)continue;const w=c[Math.floor(rnd()*c.length)],out=xi[w];let b=-1;sq.forEach((x,i)=>{if(libre(m,s,P,i)&&x.p==sl[w]&&(b<0||x.r>sq[b].r))b=i});if(b<0)continue;const gm=rnd()<.6?1:rnd()<.7?2:3;(m.injd=m.injd||[[],[]])[s].push([out,gm]);entra(m,s,tc,w,b,min);capOk(P,sq,m,s);m.fl={id:eid(r),m:min,x:'inj',s,n:sq[out].n+' ➜ '+sq[b].n}}}
// Cambios automáticos (tc.auto): hasta 5 en tres ventanas (alrededor de los 58', 70' y 80'). En la primera salen el que peor está jugando
// y el más cansado; en las otras manda el resultado: perdiendo entran delanteros frescos, ganando defensores frescos, y empatando
// vuelve a salir el de peor nota o menos energía. Si echan a un arquero, a un defensor o a un volante se cubre su puesto (cubrirRoja).
const VENT=[[56,5,['nota','energia']],[68,5,['res','energia']],[79,4,['res']],[99,4,['energia']]];
function autoSub(r,m,min){injury(r,m,min);for(let s=0;s<2;s++){const P=r.pl[s?m.b:m.a];if(!P||!P.tac||!P.tac.auto)continue;if(cubrirRoja(r,m,s,min))continue;
 const V=(m.av=m.av||[null,null])[s]||(m.av[s]={t:VENT.map(v=>v[0]+Math.floor(rnd()*v[1])),n:0});let k=-1;while(V.n<V.t.length&&min>=V.t[V.n])k=V.n++;
 if(k<0||m.sb[s]>=MAXSB)continue;const sq=squad(P.team),dif=s?m.gb-m.ga:m.ga-m.gb,hechos=[];
 for(const c of VENT[k][2]){if(m.sb[s]>=MAXSB)break;const q=elegirCambio(P,m,s,min,c,dif,sq);if(!q)continue;const out=entra(m,s,P.tac,q.w,q.b,min);hechos.push([out,q.b,q.por])}
 if(hechos.length){capOk(P,sq,m,s);m.fl={id:eid(r),m:min,x:'sub',s,n:hechos.map(h=>sq[h[0]].n+' ➜ '+sq[h[1]].n).join(' · '),q:hechos.map(h=>[sq[h[0]].n,sq[h[1]].n,h[2]])}}}}
// Quién sale y quién entra según el criterio c ('nota', 'energia' o 'res' = según el resultado). null si ningún cambio mejora al equipo.
function elegirCambio(P,m,s,min,c,dif,sq){const tc=P.tac,sl=slots(tc.f),ex=exactSlots(tc.f,tc.st),xi=tc.xi,vivos=xi.filter((i,k)=>k&&!m.off[s].has(i)),enM=avg(vivos,i=>energia(P,m,s,i,min)),margen=min<65?5:min<77?7:9;let mejor=null;   // margen: cuánto peor puede ser el que entra; crece con los minutos, porque las piernas frescas valen más
 xi.forEach((i,k)=>{if(!k||m.off[s].has(i)||(m.subIn&&m.subIn[s].has(i)))return;const x=sq[i],v=m.pr[s][i]??6,en=energia(P,m,s,i,min),g=sl[k];if(v>=7.6&&en>30)return;   // la figura no sale salvo que esté fundida
  const mal=clamp((6.4-v)*1.6,-1.5,4),can=clamp((62-en)/12+(enM-en)/6,-1.5,4),am=m.yc[s][i]>0?(g=='DEL'?.4:.9):0;
  let pide=c=='nota'?mal*2+can*.5:c=='energia'?can*2+mal*.5:mal*.8+can*.8;pide+=am;
  if(dif&&min>=65){const T=dif<0?{DEL:3.5,MED:g=='MED'&&/^(MO|MD|MI|SD|ED|EI)$/.test(ex[k])?1.8:.6,DEF:-4}:{DEF:3.5,MED:/^(MCD|MC)$/.test(ex[k])?1.2:.4,DEL:-2.5};pide+=T[g]*(c=='res'?1:.6)}   // desde la segunda ventana manda el resultado
  const linRes=min>=65&&(dif<0&&g=='DEL'||dif>0&&g=='DEF');   // la línea que pide el resultado: se acepta un suplente algo inferior con tal de que entre fresco
  const pasa=x.r+roleFit(x,ex[k])-(margen+(linRes?3:0)+Math.max(0,mal)*2.2+Math.max(0,can)*1.6);   // lo que rinde hoy: su media menos lo que perdió por cansancio o mala tarde
  let b=-1,vb=-1e9;sq.forEach((y,j)=>{if(y.p!=g||!libre(m,s,P,j))return;const u=vale(y,g,ex[k])+(energia(P,m,s,j,min)-85)*.06;if(u>vb){vb=u;b=j}});
  if(b<0||vb<pasa)return;const t=pide+clamp((vb-pasa)*.12,0,1.5);if(t<(min<65?.8:.3))return;if(!mejor||t>mejor.t)mejor={t,w:k,b,por:min>=65&&dif<0&&g=='DEL'?'ataque fresco':min>=65&&dif>0&&g=='DEF'?'defensa fresca':mal*1.1>=can?'bajo nivel':'cansado'}});
 return mejor}
// Expulsión: a los dos minutos el equipo se rearma. El puesto del expulsado lo toma un suplente de ese puesto y sale un jugador de más
// arriba (ganando o empatando, un delantero; perdiendo, un volante). Sin cambios o sin suplentes, lo cubre el que mejor se adapta de los que
// están en cancha. El expulsado pasa a ocupar el lugar que quedó vacío, así el 2D y el motor siguen con diez.
function cubrirRoja(r,m,s,min){const L=m.rj&&m.rj[s];if(!L)return 0;const z=L.find(q=>!q.ok&&min>=q.min+2);if(!z)return 0;z.ok=1;const P=r.pl[s?m.b:m.a],tc=P.tac,sq=squad(P.team),sl=slots(tc.f),ex=exactSlots(tc.f,tc.st),xi=tc.xi,k=xi.indexOf(z.i);capOk(P,sq,m,s);if(k<0)return 0;
 const g=sl[k],viv=l=>xi.map((i,q)=>q).filter(q=>sl[q]==l&&!m.off[s].has(xi[q])),dif=s?m.gb-m.ga:m.ga-m.gb,nD=viv('DEF').length,nM=viv('MED').length,nA=viv('DEL').length;
 if(g=='DEL'||(g=='DEF'&&nD>=4)||(g=='MED'&&(nM>=3||nA<2||dif<0)))return 0;
 const orden=g=='MED'?['DEL']:(dif<0&&nM>=3)||nA<2?['MED','DEL']:['DEL','MED'],de=orden.map(viv).find(a=>a.length>0);if(!de)return 0;
 const val=q=>sq[xi[q]].r+((m.pr[s][xi[q]]??6)-6)*4+energia(P,m,s,xi[q],min)*.08-(m.subIn&&m.subIn[s].has(xi[q])?-8:0);
 let b=-1,vb=-1e9;if(m.sb[s]<MAXSB)sq.forEach((y,j)=>{if(y.p!=g||!libre(m,s,P,j))return;const u=vale(y,g,ex[k]);if(u>vb){vb=u;b=j}});
 if(b>=0){const w=de.reduce((a,q)=>val(q)<val(a)?q:a),out=xi[w];xi[k]=b;/* el que entra va al puesto del expulsado; el lugar libre queda arriba */{const pz=m.pr[s][z.i],xz=m.ex[s][z.i];entra(m,s,tc,w,z.i,min);m.pr[s][z.i]=pz;m.ex[s][z.i]=xz}delete m.en[s][z.i];m.subIn[s].delete(z.i);m.en[s][b]=min;m.subIn[s].add(b);m.pr[s][b]=6;smSync(m,s,tc);capOk(P,sq,m,s);m.fl={id:eid(r),m:min,x:'sub',s,n:sq[out].n+' ➜ '+sq[b].n,q:[[sq[out].n,sq[b].n,'cubre la expulsión']]};return 1}
 const w=(g=='POR'?viv('DEF').concat(viv('MED'),viv('DEL')):de).reduce((a,q)=>vale(sq[xi[q]],g,ex[k])>vale(sq[xi[a]],g,ex[k])?q:a);[xi[k],xi[w]]=[xi[w],xi[k]];smSync(m,s,tc);return 1}
// probabilidad de falta por minuto: baja respecto de antes (los contactos leves no son infracción); la comete más el que defiende que el que tiene la pelota; no se encadenan faltas seguidas del mismo equipo; la presión alta y el estilo ofensivo siguen sumando
// Tiempo de descuento: depende de lo que pasó en cada tiempo (goles, cambios, tarjetas, faltas). Se juega como minutos extra del reloj (1 s cada uno), con jugadas.
const hcnt=m=>[m.gl.length,m.sb[0]+m.sb[1],m.st[0][5]+m.st[0][6]+m.st[1][5]+m.st[1][6],m.st[0][4]+m.st[1][4]];
function stopAdd(r,lim){let sum=0;r.ms.forEach(m=>{const c=hcnt(m),b=lim==45?[0,0,0,0]:(m.h0||[0,0,0,0]);sum+=.5+.5*(c[0]-b[0])+.4*(c[1]-b[1])+.25*(c[2]-b[2])+.05*(c[3]-b[3])});return clamp(Math.round(sum/Math.max(1,r.ms.length)+rnd()*.8),1,lim==45?3:5)}
function stopAddMatch(m,lim){const c=hcnt(m),b=lim==45?[0,0,0,0]:(m.h0||[0,0,0,0]);return clamp(Math.round(.5+.5*(c[0]-b[0])+.4*(c[1]-b[1])+.25*(c[2]-b[2])+.05*(c[3]-b[3])+rnd()*.8),1,lim==45?3:lim>90?2:5)}
// Tiempos del partido: 1 y 2 (los 90) y, solo en el mano a mano al azar y si los dos lo votaron, 3 y 4 (alargue de 30: 90-105 y 105-120).
// Ritmo online: el 2D del servidor avanza CFG.sps pasos por segundo real y por velocidad, igual que el offline (60 × 1,1), y el reloj del partido sale del 2D.
// r.tk = cuánto tiempo real representa este tick (1 = lo que dura un tick a esa velocidad): lo mide el Worker, así el atraso de las alarmas no frena el partido.
CFG.sps=CFG.sps||66;const tkN=r=>r.offline?1:r.tk||1,tkS=r=>CFG.fastWaits?1:tkN(r)/r.spd,rit2d=r=>!r.offline&&!r.rand&&!!CFG.auth2dServer&&!!CFG.Sim&&!CFG.fastWaits;
// Online y offline se ven y se juegan igual (pedido del dueño, 26/12/2026): la misma física y la misma velocidad. El minuto online dura 105 pasos (1,6 s a x1; offline 120): el dueño pidió partidos un poco más cortos.
// El reloj online (S.clkC) va al 40% en córners, tiros libres y penales, y no se detiene mientras se decide (offline se detiene). Antes el minuto duraba 75 pasos y, para compensar, el remate salía más fuerte, el arquero llegaba menos y la pelota parada se armaba 1,8 veces más rápido.
CFG.spmO=CFG.spmO||105;CFG.deadV=CFG.deadV||1;const spmR=r=>rit2d(r)?CFG.spmO:CFG.spm;
// repetición del gol: la página la muestra mientras el partido espera (en segundos reales); a velocidades altas primero se va el cartel de gol
const rpEsp=r=>{const s=Number(r.spd)||1;return Math.max(1.2,2.6/s)+Math.max(0,2-5.6/s)};
// el descuento es el mismo en todos los partidos de la fecha: nadie se queda esperando porque a otro le dieron más
const addOf=(r,m,lim)=>{if(!rit2d(r))return stopAddMatch(m,lim);const A=r.adC||(r.adC={});return A[lim]||(A[lim]=stopAddMatch(m,lim))};
// tope para que el 2D llegue a la pelota parada: 12 s a x1; más rápido, en proporción (antes a x5 también eran 12 s y toda la sala esperaba el entretiempo)
const spLleg=r=>{const t=CFG.spReach||12000;return rit2d(r)?Math.max(Math.min(t,4500),t/Math.max(1,Number(r.spd)||1)):t};
const HBASE=[0,0,45,90,105],HFIN=[0,45,90,105,120],HPH={m1:1,m2:2,x1:3,x2:4},halfNo=r=>HPH[r.phase]||0,halfOdd=h=>h%2==1,limB=l=>l>120?120:l>105?105:l>90?90:45;
// Tope de espera por tiempo: el reloj de un partido espera a la pizarra (2D) y a las decisiones de pelota parada, pero en total como mucho CFG.waitMaxS segundos por tiempo
// (medidos en ticks del reloj: la sala hace spd ticks por segundo). Agotado el tope, ese partido sigue sin esperar y las decisiones pendientes vencen en 1 s (decide la IA):
// un celular lento o un jugador ausente no frena al resto de la sala. Sin jugadores lentos no cambia nada.
const waitOk=(r,m)=>(m.wt||0)<(CFG.waitMaxS||5)*Math.max(.5,Math.min(5,Number(r.spd)||1));
const isBusy=(p,lv)=>!!p&&!p.bot&&(p.busy||0)>=lv&&Date.now()-(p.busyAt||0)<5000;   // la pizarra avisa cada ~1,5 s mientras sigue ocupada: si deja de avisar (pestaña en segundo plano, celular bloqueado, sin conexión) el reloj no se queda esperándola
// ===== 2D como origen del partido (modo anfitrión, solo partidos con persona en juego local) =====
// El 2D lleva el reloj y genera las faltas, tarjetas y córners a partir de lo que pasa en la cancha; el motor los completa (quién, tarjeta, decisión) y genera las jugadas de ataque minuto a minuto, que se le entregan al 2D en el momento. El marcador solo muestra.
const hostable=(r,m)=>!!(CFG.auth2d&&r.offline&&!r.pub&&!CFG.fastWaits&&[m.a,m.b].some(p=>r.pl[p]&&!r.pl[p].bot));
let SJN=0;   // fase E: número de grabación del 2D del servidor
const hostDef=(o,k,v)=>Object.defineProperty(o,k,{value:v,writable:true,enumerable:false,configurable:true});
function hostDetach(m){if(m.spg){for(const id in m.spg){const q=m.spg[id];hostSpGoal(q.r||Object.values(rooms).find(x=>(x.ms||[]).includes(m)),m,id,!(m.halfDone||m.finished))}m.spg=null}if(m.spq){for(const id in m.spq){const q=m.spq[id];if(q.g){m.st[q.o][1]++;m.st[q.o][2]++}}m.spq=null}   /* el gol de pelota parada que no llegó a verse igual cuenta como remate al arco */
if(m.headless){m.srvTried=false;m.headless=false}if(m.sim){m.sim.onFact=null;m.sim.onAttack=null;m.sim.onShot=null;m.sim.onShot2=null;m.sim.onSpShot=null;m.sim.onSpGoal=null;m.sim.isOver=null;m.sim.free=0;m.sim.auto=0;m.sim.hosted=0;if(m.halfDone||m.finished){const S=m.sim;S.q=[];S.gq=[];S.pre=null;S.isOver=()=>true}}   /* auditoría 15/12: con el tiempo cerrado, al 2D no le queda nada por mostrar (antes podía reproducir de la cola un gol que el motor ya no contaba: 5-2 en pantalla, 5-1 al entretiempo) */hostDef(m,'sim',null);hostDef(m,'hp',null);m.hosted=false}
function hostAttach(sim,ta,tb,home){let found=null;for(const code in rooms){const r=rooms[code];if(!r||!r.ms||!r.pl)continue;for(const m of r.ms){const mine=!m.finished&&r.pl[m.a]&&r.pl[m.b]&&r.pl[m.a].team==ta&&r.pl[m.b].team==tb;if(m.sim===sim&&!mine)hostDetach(m);if(mine&&hostable(r,m))found={r,m}}}
 if(!found)return null;const{r,m}=found;if(m.sim!==sim){hostDef(m,'sim',sim);hostDef(m,'hq',[]);m.hosted=true;m.simHome=!!home;sim.auto=1;sim.hosted=1;sim.spm=CFG.spm;sim.onFact=(f,ev)=>hostFact(r,m,f,ev);sim.onAttack=sd=>hostAttack(r,m,sd);sim.onShot=(e,c)=>hostShot(r,m,e,c);sim.free=CFG.free2d!==false?1:0;sim.onShot2=d=>hostShotFree(r,m,d);sim.onSpShot=id=>hostSpShot(r,m,id);sim.onSpGoal=(id,ok)=>hostSpGoal(r,m,id,ok);sim.isOver=()=>!!(m.finished||m.halfDone);const half=r.phase=='m2'?2:1,base=half==2?45:0;sim.clk=Math.max(0,((m.clock||0)-base))*CFG.spm;sim.mn=Math.floor(sim.clk/CFG.spm)}return m}
function hostFeed(m,e){if(!m.hosted||!m.sim||e.sf||!(e.k=='att'||e.ak!=null))return;e.sf=1;if(!m.hq)hostDef(m,'hq',[]);m.hq.push(e)}
function hostFlush(m){const q=m.hq;if(!q||!q.length||!m.sim)return;while(q.length){const e=q.shift();m.sim.event({...e},(e.t==0)==m.simHome?0:1)}}
function hostFact(r,m,f,ev){if(!m.hosted||m.finished)return;const tOf=sd=>(sd==0)==m.simHome?0:1,min=m.clock||0,n0=(m.evs||(m.evs=[])).length;hostFactIn(r,m,f,ev,tOf,min);m.late=(m.late||[]).concat(m.evs.slice(n0))}
function hostFactIn(r,m,f,ev,tOf,min){
 if(f.k=='foul'){const s=tOf(f.fs);m.st[s][4]++;foul(r,m,s,min,{fo:f.fo,z:f.z,e:ev})}
 else if(f.k=='off'){const t=tOf(f.t),P=r.pl[t?m.b:m.a],si=P.tac.xi[f.p];(m.of||(m.of=[0,0]))[t]++;if(si!=null){rate(m,t,si,-.08);m.evs.push({id:eid(r),k:'att',m:Math.max(1,min),t,x:'f',ch:[f.p],n:nm(r,m,t,si),si,ai:-1,fr:1})}}   // fase D: offside real del 2D (antes salía del dado de simMin)
 else if(f.k=='cor'){const t=tOf(f.t),dfc=r.pl[t?m.a:m.b].tac;m.st[t][3]++;m.xg[t]+=.06;spStart(r,m,'cor',t,pickTaker(r,m,t),dfc.xi[0],Object.assign(ev,{id:eid(r),k:'cor',m:min,t,ts:tSlot(r,m,t),ask:1}))}}
// El 2D llega al remate (o al centro) y entrega el contexto real: distancia, marca, bloqueos y posición del arquero. El motor pondera su probabilidad base (jugadores y táctica) con eso y define gol/atajada/afuera.
function hostShot(r,m,es,c){const h=m.hp&&m.hp[es.id];if(!h||!m.hosted||m.finished)return false;delete m.hp[es.id];const{ev,fin}=h;if(ev.m!=null&&(m.clock||0)>ev.m){ev.m=m.clock;es.m=m.clock}/* pruebas del dueño: el remate se anota en el minuto en que ocurre en la cancha, no en el que el 2D pidió el ataque (a veces 5 minutos antes) */const dm=clamp(c.dm,3,45),pr=Math.min(c.pr,6),
 f=clamp(Math.pow(14/Math.max(5,dm),1.15)*clamp(.68+.11*pr,.68,1.25)*Math.pow(.74,Math.min(c.bl,3))*(c.go>6?1.2:c.go>3.5?1.08:1)*(c.gc>2.5?1.12:1)/(CFG.shotN||1),.25,2.6),q=clamp((dm-14)*.011+(3-pr)*.014,-.06,.12),n0=(m.evs||(m.evs=[])).length;
 fin(f,q,c.sw);const g=m.gev||(m.gev=[]);if(ev.x=='g'&&!g.some(y=>y.id==ev.id))g.push(ev);Object.assign(es,{x:ev.x,n:ev.n,si:ev.si,ai:ev.ai,og:ev.og,pp:ev.pp,df:ev.df,hd:ev.hd,cr:ev.cr});m.late=(m.late||[]).concat(m.evs.slice(n0));return true}
// Modo autónomo: el 2D informa cada remate ya resuelto en la cancha (gol, atajada 's', afuera 'o', bloqueado 'b') y cada gol en contra. El motor solo lo anota:
// remates, al arco, xG, puntajes y goles con el minuto en que pasó. No decide nada ni tira dados.
function hostShotFree(r,m,d){if(!m.hosted||m.finished)return;const t=(d.s==0)==m.simHome?0:1,P=r.pl[t?m.b:m.a],tc=P.tac,D=r.pl[t?m.a:m.b].tac,min=Math.max(1,m.clock||1),n0=(m.evs||(m.evs=[])).length,
 ev={id:eid(r),k:'att',m:min,t,x:d.x,ch:d.k>=0&&!d.og?(d.as>=0?[d.as,d.k]:[d.k]):[],fr:1};
 if(d.og){const dj=D.xi[d.k];if(dj==null)return;ev.og=1;ev.n=nm(r,m,1-t,dj);ev.ai=-1;scoreOG(r,m,t,dj,min)}
 else{const si=tc.xi[d.k];if(si==null)return;const ai=d.as>=0&&tc.xi[d.as]!=null?tc.xi[d.as]:-1;ev.n=nm(r,m,t,si);ev.si=si;ev.ai=ai;m.st[t][1]++;m.xg[t]+=d.xg||0;
  if(d.sp)ev.sp=d.sp;   /* gol de cabeza tras un córner o un tiro libre */if(d.x=='g')scoreG(r,m,t,si,min,'att',ai);else if(d.x=='s'){m.st[t][2]++;rate(m,t,si,.12);rate(m,1-t,D.xi[0],.45)}else if(d.x=='b')rate(m,t,si,-.05);else rate(m,t,si,-.12)}
 if(d.e)Object.assign(d.e,{id:ev.id,n:ev.n,si:ev.si,ai:ev.ai,og:ev.og,sp:ev.sp});   /* el gol del 2D y el del motor son el mismo evento (mismo id): la página no lo suma dos veces */
 m.evs.push(ev);if(ev.x=='g')(m.gev||(m.gev=[])).push(ev);m.late=(m.late||[]).concat(m.evs.slice(n0))}
// El 2D detecta que un equipo llega con la pelota a zona de ataque y pide la jugada: el motor decide quién la termina y cómo (jugadores y táctica) y se la devuelve al 2D en el momento.
let PEND=null;
function hostAttack(r,m,sd){if(!m.hosted||m.finished)return null;const t=(sd==0)==m.simHome?0:1,n0=(m.evs||(m.evs=[])).length;PEND=null;simMin(r,m,Math.max(1,m.clock||1),t);const mine=m.evs.slice(n0),out=[],g=m.gev||(m.gev=[]);if(PEND){const{ev,fin}=PEND;PEND=null;ev.sf=1;if(!m.hp)hostDef(m,'hp',{});m.hp[ev.id]={ev,fin,at:m.clock||0};out.push({e:{...ev},side:(ev.t==0)==m.simHome?0:1})}for(const x of mine){if(x.x=='g'&&!g.some(y=>y.id==x.id))g.push(x);if(x.k=='att'){x.sf=1;out.push({e:{...x},side:(x.t==0)==m.simHome?0:1})}}m.late=(m.late||[]).concat(mine);return out}
// ----- Anfitrión en el servidor (online): el 2D corre sin pantalla dentro del motor y de ahí salen faltas, corners, ataques y remates. Los clientes los reciben como eventos de siempre (no cambia nada de su lado). Requiere CFG.auth2dServer y CFG.Sim.
const srvCount=r=>{let n=0;for(const x of (r.rand?Object.values(rooms).filter(q=>q.rand):[r]))for(const m of x.ms||[])if(m.hosted&&m.headless&&!m.finished)n++;return n};   // plan gratuito: partidos con 2D alojado que comparten la misma alarma (la sala, o todas las aleatorias, que van en un solo Durable Object)
// Velocidad máxima según cuántos partidos con 2D lleva la sala a la vez: con muchos, el servidor no llega a terminar un minuto de partido antes de que empiece el siguiente (medido: tools/AUDITORIA_MOTOR_2D.md, 18.26).
// r.spdW es la que eligió el anfitrión y r.spd la que corre: en un mata-mata la velocidad sube sola a medida que quedan menos partidos.
const SPDS=[.5,1,1.5,2,3,5],srvLoad=r=>{const al=r.cfg.fmt=='copa'&&r.alive&&r.alive.length?r.alive:null,hm=r.order.filter(p=>!r.pl[p].bot&&(!al||al.includes(r.pl[p].team))).length;return Math.min(CFG.srvMax||Infinity,hm,Math.floor((al?al.length:r.cfg.n)/2))},
 spdMax=r=>{if(r.offline||r.rand||!CFG.auth2dServer||!CFG.Sim)return 5;const k=srvLoad(r);return k<=3?5:k<=6?3:k<=10?2:1},
 fitSpd=r=>{if(r.offline||r.rand)return;const w=r.spdW||r.spd||1,x=Math.min(w,spdMax(r));if(x===r.spd)return;r.spdW=w;r.spd=x;if(!CFG.externalClock){clearInterval(r.timer);r.timer=setInterval(()=>safeTick(r),CFG.tick/r.spd)}};
const hostableSrv=(r,m)=>!!(CFG.auth2dServer&&CFG.Sim&&!r.offline&&!CFG.fastWaits&&r.pl[m.a]&&r.pl[m.b]&&[m.a,m.b].some(p=>!r.pl[p].bot)&&(srvCount(r)<((r.rand&&CFG.srvMaxR)||CFG.srvMax||Infinity)||(m.srvTried=1,false)));   // CFG.srvMax: tope de partidos con 2D por alarma (límite de CPU del plan gratuito); los que sobran usan el motor minuto a minuto todo el partido (srvTried: no se cambia de motor a mitad de partido)
function hostSyncSrv(r,m){const S=m.sim,A=r.pl[m.a],B=r.pl[m.b],sqA=sqOf(r,A.team),sqB=sqOf(r,B.team),sa=slots(A.tac.f),sb=slots(B.tac.f),fis=(at,s,k,inf)=>({...at,ft:inf.ft[k],sm:m.sm&&m.sm[s][k]||0});   // fis: con qué cansancio llega y desde qué minuto juega (el que entra está fresco también online)
 S.setTac(0,[A.tac.st,A.tac.pr,A.tac.wing,A.tac.sal,A.tac.mk,A.tac.ld??1]);S.setTac(1,[B.tac.st,B.tac.pr,B.tac.wing,B.tac.sal,B.tac.mk,B.tac.ld??1]);S.setPh(0,A.phil);S.setPh(1,B.phil);
 const ia=pInfo(m,0,A),ib=pInfo(m,1,B),key=ia.x.join()+'|'+ib.x.join()+'|'+A.tac.f+'|'+B.tac.f;
 if(m.skk!==key){m.skk=key;S.setSk(0,ia.x.map((i,k)=>fis(D.phApply(sqA[i].at,sa[k],A.phil||'equilibrada'),0,k,ia)));S.setSk(1,ib.x.map((i,k)=>fis(D.phApply(sqB[i].at,sb[k],B.phil||'equilibrada'),1,k,ib)));S.setFoot(0,ia.x.map(i=>sqA[i]&&sqA[i].foot));S.setFoot(1,ib.x.map(i=>sqB[i]&&sqB[i].foot))}
 S.setOff(0,offKs(m,0,A));S.setOff(1,offKs(m,1,B));S.setYel(0,ia.y);S.setYel(1,ib.y);S.setCtx(m.clock||0,[m.ga,m.gb]);S.setWx(m.w||null);S.setHalf(halfNo(r)>2?r.phase=='x2':r.phase=='m2'||(m.clock||0)>45)}
// El 2D del servidor nace con el tiempo: la primera vista ya trae su grabación y la página no saca por su cuenta (se veía el saque del medio dos veces).
function hostIni(r){(r.ms||[]).forEach(m=>{if(!m.hosted&&!m.finished&&!m.srvTried&&hostableSrv(r,m)){m.srvTried=1;try{hostHeadless(r,m)}catch(x){m.hosted=false;m.headless=false;hostDef(m,'sim',null)}}})}
function hostHeadless(r,m){const A=r.pl[m.a],B=r.pl[m.b],hx=halfNo(r)>2?halfNo(r):0,S0=new CFG.Sim(),key=m.a+m.b+(r.round||0)+(hx?'x'+hx:''),J=CFG.Sim.rec&&CFG.sj!==false?{ep:(SJN=(SJN+1)%1e6)+'.'+(Date.now()%1e8),ops:[]}:null,S=J?CFG.Sim.rec(S0,J):S0;if(J)hostDef(m,'sj',J);   /* fase E (online, una sola simulación): el 2D del servidor queda grabado (m.sj) y el navegador lo reproduce igual */let h=0;for(const c of key)h=(h*31+c.charCodeAt(0))>>>0;
 m.rh=0;m.sa=0;S.mseed=h;S.noRp=1;if(rit2d(r)){S.clkC=1;S.deadV=CFG.deadV}S0.onRp=()=>{m.rh=rpEsp(r)};S.atkCd=CFG.srvAtkCd||20;hostDef(m,'sim',S);hostDef(m,'hq',[]);hostDef(m,'skk',null);m.hosted=true;m.headless=true;m.simHome=true;
 const base=hx?HBASE[hx]:(r.phase=='m2'||(m.clock||0)>45)?45:0;S.setup(A.tac.f,B.tac.f,key);/* fase 2: el tiempo sale de la fase del partido, como en hostAttach. Antes, con clock>45, al empezar el 2.º tiempo (reloj en 45) el 2D se creaba como 1.er tiempo y volvía a sacar el lado 0: el lado 0 sacaba los dos tiempos (sesgo a favor del local) */S.frozen=false;hostSyncSrv(r,m);S.kickoff(hx?(hx==4?1:0):base?1:0);S.auto=1;S.hosted=1;S.spm=spmR(r);S.onFact=(f,ev)=>hostFact(r,m,f,ev);S.onAttack=sd=>hostAttack(r,m,sd);S.onShot=(e,c)=>hostShot(r,m,e,c);S.free=CFG.free2d!==false?1:0;S.onShot2=d=>hostShotFree(r,m,d);S.onSpShot=id=>hostSpShot(r,m,id);S.onSpGoal=(id,ok)=>hostSpGoal(r,m,id,ok);S.isOver=()=>!!(m.finished||m.halfDone);
 S.clk=Math.max(0,(m.clock||0)-base)*spmR(r);S.mn=Math.floor(S.clk/spmR(r));m.hh=hx||(base?2:1);return S}
// Con el tiempo cumplido se termina la última jugada (pedido del dueño, 26/12/2026): el árbitro no pita con una pelota parada, un remate o un ataque en marcha. Pita cuando la pelota se va al lateral o al arco,
// cambia de dueño fuera de zona de peligro o vuelve a campo propio. Topes en pasos del 2D (66 por segundo a x1): 20 s de juego abierto y 75 s en total.
function pitazo(r,m,S){const u=m.ult&&m.ult.S===S?m.ult:(hostDef(m,'ult',{S,n:S.n,s:null}),m.ult),el=S.n-u.n,c=S.sc,o=S.B.own,CW=720;if(el>5000)return true;if(m.rh>0||S.rp||S.q.length||S.pre)return false;
 if(c)return c.k=='lat'||c.k=='gk'||(c.k=='oob'&&!(c.edge!='t'&&c.edge!='b'&&c.side===(c.edge=='l'?0:1)));/* salió por el fondo tocada por un defensor: falta patear el córner */if(m.spg&&Object.keys(m.spg).length)return false;if(el>1320)return true;if(!o)return false;
 const av=o.s?CW-S.B.x:S.B.x;if(u.s==null)u.s=o.s;return av<CW*.5||(o.s!==u.s&&av<CW*.62)}
function hostedAdvance(r,m,half,force){const S=m.sim,base=HBASE[half];hostFlush(m);spgCheck(r,m);if(m.hp)for(const id in m.hp){if((m.clock||0)-m.hp[id].at<1)continue;const live=(S.sc&&S.sc.e&&S.sc.e.id==id)||S.q.some(z=>z.e&&z.e.id==id)||(S.pre&&S.pre.e&&S.pre.e.id==id);if(!live)delete m.hp[id]}   // la jugada se cortó antes del remate (pérdida, falta, etc.): no hubo remate
 if(m.hh!==half){m.hh=half;S.clk=Math.max(0,(m.clock||0)-base)*spmR(r);S.mn=Math.floor(S.clk/spmR(r))}   // el reloj del 2D arranca de nuevo en cada tiempo
 if(m.limit){S.clkMax=(m.limit-base)*spmR(r)}else S.clkMax=null;
 if(m.headless){hostSyncSrv(r,m);if(m.rh>0)m.rh-=tkS(r);else{m.sa=(m.sa||0)+CFG.sps*Math.min(3,tkN(r));const n=Math.floor(m.sa);m.sa-=n;m.sim.steps(n);if(m.sj&&m.sj.mark)m.sj.mark()}}   // sin pantalla: el motor avanza el 2D lo que corresponde al tiempo del tick; durante la repetición de un gol espera (m.rh)
 if(m.limit&&m.clock>=m.limit){if(!m.pend&&pitazo(r,m,S)){if(halfOdd(half))m.halfDone=true;else m.finished=true;m.ult=null;hostDetach(m)}return}   // con una pelota parada recién cobrada (m.pend) no se cierra: se resuelve primero en advanceMatch, que tiene su propio plazo
 const tgt=base+S.mn;let n=0;
 while(m.clock<tgt&&n++<3){m.clock++;const min=m.clock;
  {const pa=simMin(r,m,min,-1);if(typeof pa=='number'){const a0=m.simHome?pa:1-pa;S.atkMul=[2*a0,2*(1-a0)]}if(S.poss===0||S.poss===1)m.st[(S.poss==0)==m.simHome?0:1][0]++}   // el 2D decide cuándo hay jugada de ataque; acá solo se le informa la fuerza relativa de cada equipo y se cuenta la posesión
  autoSub(r,m,min);if(min==45){m.h0=hcnt(m);m.limit=45+addOf(r,m,45)}else if(min==90||min==105||min==120)m.limit=min+addOf(r,m,min)}
 hostFlush(m)}
// auditoría 15/12: a x0,25 el 2D se mueve 4 veces más lento y armar un tiro libre lateral o un córner tardaba más que la espera (12 s reales): se resolvía sin mostrar el cartel. Las esperas a que el 2D llegue a la jugada se estiran con la lentitud del 2D más lento de los humanos (nunca se acortan).
const spK=(r,m)=>{const v=[m.a,m.b].map(x=>r.pl[x]).filter(q=>q&&!q.bot).map(q=>Math.max(.25,Math.min(Number(q.bd)||Number(r.spd)||1,Number(r.spd)||1)));return v.length?Math.max(1,1/Math.min(...v)):1};
function advanceMatch(r,m,half,force){if(!force){m.evs=m.late||[];m.late=null}if(m.finished||m.halfDone)return;if(m.wh!==half){m.wh=half;m.wt=0}const wOk=waitOk(r,m);if(m.pend){const pd=m.pend,rk=m.hosted&&m.sim&&spLive(m.sim,pd.id)?spK(r,m):1;const wait2d=!pd.rdy&&Date.now()<pd.t0+(wOk||(m.hosted&&m.sim&&spLive(m.sim,pd.id))?spLleg(r)*rk:CFG.spDl*rk)&&[m.a,m.b].some(x=>{const q=r.pl[x];return q&&!q.bot&&Date.now()-(q.busyAt||0)<5000});if(!wOk&&!force&&!wait2d&&!pd.rdy&&pd.dl>Date.now()+1000)pd.dl=Date.now()+1000;   /* auditoría 10/12: penales y pelotas paradas esperan a que el 2D del humano llegue a la jugada (hasta spReach; con el presupuesto de espera del tiempo agotado, hasta spDl) y, una vez que avisa, le dan su plazo completo para decidir. Antes el penal no esperaba al 2D (solo los que tenían kind), el tope duro era 6 s desde el cobro y, agotado el presupuesto de espera del tiempo, vencía en 1 s: la decisión se tomaba sola sin abrir el panel */;if(force||(Date.now()>pd.dl&&!wait2d)||(pd.sh&&pd.dv)||(pd.t0&&!pd.rdy&&Date.now()>pd.t0+spLleg(r)*rk))resPen(r,m);else{if(force)return;const sigue=rit2d(r)&&m.hosted&&m.headless&&!!m.sim&&(!(m.limit&&m.clock>=m.limit)||spLive(m.sim,pd.id));/* online: el 2D del servidor sigue corriendo mientras se decide, y con el tiempo cumplido solo para terminar de armar esa misma pelota parada, sin seguir jugando (antes se quedaba quieto y el tiro libre no se terminaba de armar hasta vencer el plazo); el tiempo no se cierra con una decisión pendiente (hostedAdvance) */if(sigue){}else if(m.limit&&m.clock>=m.limit){if(!wOk&&!pd.rdy&&!(m.hosted&&m.sim&&spLive(m.sim,pd.id))){resPen(r,m);if(m.pend)return}else{m.wt=(m.wt||0)+1;return}}   /* auditoría 15/12: con el presupuesto de espera agotado (goles y repeticiones del tiempo), el córner o tiro libre del humano tenía 6 s (o 1 s al final del tiempo) para que el 2D lo armara; si no, decidía la IA sin mostrar el cartel. Ahora, si el 2D tiene esa jugada en pantalla, se espera al cartel aunque el presupuesto esté gastado (tope spReach); si nadie la está mostrando, sigue el plazo corto */   /* fin del tiempo con una pelota parada pendiente: se espera dentro del margen; agotado, decide la IA (nunca se pierde) */if(!sigue&&wOk){m.pslow=(m.pslow||0)+1;if(m.pslow%3==0){m.wt=(m.wt||0)+1;return}}}}   // mientras se espera una decisión el reloj no se frena del todo: corre a 2/3 de velocidad (en el final del tiempo sí espera)   // tope de seguridad: ninguna decisión puede frenar el partido más de 90 s
  if(m.hosted&&m.headless&&!m.sim){m.hosted=false;m.headless=false;m.srvTried=false}   // se perdió el 2D (reinicio del servidor): se vuelve a crear desde el minuto en que estaba (unificación online/offline: antes seguía con el motor minuto a minuto hasta el final)
  if(!m.hosted&&!force&&!m.finished&&hostableSrv(r,m)&&m.clock>=0&&!m.srvTried){m.srvTried=1;try{hostHeadless(r,m)}catch(x){m.hosted=false;m.headless=false;hostDef(m,'sim',null)}}
  if(m.hosted&&m.sim&&!force)return hostedAdvance(r,m,half,force);
   const busy=wOk&&[m.a,m.b].some(p=>isBusy(r.pl[p],2)),gbz=wOk&&[m.a,m.b].some(p=>isBusy(r.pl[p],3)),sp=r.spd||1,d2=Math.min(sp,...[m.a,m.b].filter(p=>isBusy(r.pl[p],2)).map(p=>r.pl[p].bd||sp)),rat=sp/Math.max(.25,d2),hold2=rat<=1.001?0:Math.min(Math.ceil(sp)-1,Math.ceil(rat*(1+.5*Math.min(1,rat-1)))-1),hmax=gbz?Math.max(hold2,Math.ceil(sp)):hold2;   // si el marcador va más rápido que el 2D, mientras éste reproduce cualquier jugada (gol o no) el reloj baja a la velocidad del 2D (nunca más lento que 1 minuto de reloj por segundo real, para que un partido no pase de ~2 min; con velocidades iguales o 2D más rápido no se frena nunca), y vuelve a la del marcador cuando no hay jugada: nada anticipa un gol. Solo la repetición (ya visto el gol) lo frena más
  if(m.gslow>0)m.gslow--;if(force)m.replayHold=0;if(m.replayHold>0){m.replayHold--;return}if(m.limit&&m.clock>=m.limit){if(m.replayHold>0&&m.clock<m.limit+3)return;if(m.clock>=m.limit+3){if(halfOdd(half))m.halfDone=true;else m.finished=true;return}if(!force&&!CFG.fastWaits&&busy&&(m.finishWait||0)<(gbz?hmax:Math.max(16,hold2))){m.finishWait=(m.finishWait||0)+1;m.wt=(m.wt||0)+1;return}if(halfOdd(half))m.halfDone=true;else m.finished=true;return}if(!force&&!CFG.fastWaits&&busy&&(m.busyHold||0)<hmax){m.busyHold=(m.busyHold||0)+1;m.wt=(m.wt||0)+1;return}m.busyHold=0;   // el reloj de un partido con persona espera a que la pizarra termine las jugadas en cola (en cualquier velocidad), con tope para no trabarse
  if(force)m.acc=1;else{m.acc=(m.acc||0)+(m.pace||1);if(m.acc<1)return}m.acc-=1;m.clock=(m.clock||0)+1;const min=m.clock;if(!force)m.evs=[];simMin(r,m,min);{const g=m.gev||(m.gev=[]);let nuevo=false;for(const x of m.evs)if(x.x=='g'&&!g.some(y=>y.id==x.id)){g.push(x);if(x.k!='pso')nuevo=true}if(nuevo&&!force&&!CFG.fastWaits&&[m.a,m.b].some(p=>r.pl[p]&&!r.pl[p].bot))m.gslow=0}   // gol en un partido con persona: el reloj pasa a cámara lenta (no se pausa) para que se vea la jugada y la repetición   // los goles quedan registrados: 'evs' se vacía cada minuto y, con el marcador rápido, el cliente podía no enterarse de un gol y no animarlo
 autoSub(r,m,min);if(min==45){m.h0=hcnt(m);m.limit=45+addOf(r,m,45)}else if(min==90||min==105||min==120)m.limit=min+addOf(r,m,min);if(m.limit&&min>=m.limit&&m.replayHold<=0&&!m.pend){if(halfOdd(half))m.halfDone=true;else m.finished=true}}
const wideCache={},wideOf=f=>{if(wideCache[f])return wideCache[f];try{const Q=typeof require!=='undefined'?require('./sim2d'):window.SIM2D,w=Q.wideSlots(f);if(w.length)wideCache[f]=w;return w}catch(e){return[]}};   // laterales/extremos de cada formación (los define el 2D)
const HOMEF=1.05;   // localía: ventaja leve del local (m.a); el visitante además recibe algo más de tarjetas
function foulP(m,s,t,min,tc,ph){const gap=min-((m.lf&&m.lf[s])??-9);return .106*(m.spv||1)*[.9,1,1.25][tc.pr]*[.95,1,1.05][tc.st]*((ph||{ev:{foul:1}}).ev.foul)*(s==t?.62:1.3)*(tc.mk?1.15:.93)*(gap<3?.3:gap<6?.7:1)}
function fatS(o,tc,sb,min,sq){const ps=(tc.xi||[]).map(i=>sq&&sq[i]).filter(Boolean),age=avg(ps,x=>Number(x.age)||25),res=avg(ps,x=>AV(x,'res')),ageFactor=clamp(1+(age-27)*.018,.82,1.22),resFactor=clamp(1+(70-res)*.006,.85,1.15),f=Math.min(1,Math.max(0,(min-55)/35))*[.9,1,1.2][tc.pr||0]*(1-.07*sb)/* con hasta 5 cambios pesa parecido a los 3 de antes */,q=1-.06*f*ageFactor*resFactor;return{...o,a:o.a*q,m:o.m*q,d:o.d*q}}
// Penal con decisión en vivo: el servidor es la única autoridad. El penal queda pendiente (m.pend) hasta que eligen el que patea (sh) y el que ataja (dv) o vence el plazo; ahí se resuelve UNA vez y el mismo evento (con dirección del tiro y del arquero) llega a los dos clientes.
const PDIR='LCR',mir=d=>d=='L'?'R':d=='R'?'L':d,pick3=()=>PDIR[Math.floor(rnd()*3)];
const penOut=(rm,rf,sd,dd)=>{const pOff=clamp(.07-(rm-60)/700,.03,.12),pS=sd==dd?clamp(.58+(rf-rm)/180,.35,.8):clamp(.03+(rf-rm)/900,.01,.07);return rnd()<pOff?'o':rnd()<pS?'s':'g'};
function penStart(r,m,o,tk,gk,rm,rf,ev){const pa=r.pl[o?m.b:m.a],pd=r.pl[o?m.a:m.b],ha=decH(r,pa),hd=decH(r,pd);const pp={id:ev.id,o,tk,gk,rm,rf,ev,sh:ha?null:pick3(),dv:hd?null:pick3(),dl:Date.now()+CFG.spDl,rdy:0,win:spWin(r),t0:Date.now()};if(CFG.fastWaits||(!ha&&!hd)){pp.sh=pp.sh||pick3();pp.dv=pp.dv||pick3();resPen(r,m,pp)}else if(m.pend)(m.pq=m.pq||[]).push(pp);else m.pend=pp}
// resPen(r,m): resuelve la decisión en curso y pasa a la siguiente de la cola (m.pq); resPen(r,m,pp): resuelve ese pedido suelto
function resPen(r,m,pp){resPen0(r,m,pp);if(!pp&&!m.pend&&m.pq&&m.pq.length){m.pend=m.pq.shift();m.pend.dl=Date.now()+CFG.spDl;m.pend.t0=Date.now()}}
function resPen0(r,m,pp){const p=pp||m.pend;if(!p)return;if(!pp)m.pend=null;if(p.kind)return resSp(r,m,p);const{o,tk,gk,rm,rf,ev}=p,s=1-o,sd=p.sh||pick3(),dd=p.dv||pick3(),x=penOut(rm,rf,sd,dd),pid=eid(r);m.xg[o]+=penP(rm,rf);spShot(m,o,x,pid);const dg=x=='g'&&spFree(m);if(x=='g'&&!dg)scoreG(r,m,o,tk,Math.max(ev.m||0,m.clock||0),'pen',-1);else if(x=='s'){rate(m,o,tk,-.15);rate(m,s,gk,.8)}else rate(m,o,tk,-.3);
 const e={...ev,id:pid,ak:ev.id,x,sd,dd,m:Math.max(ev.m||0,m.clock||0)};   /* el resultado lleva el minuto en que se patea (el cartel puede llevar un par de minutos): el relato no vuelve atrás */if(dg){spDefer(r,m,e,o,tk,'pen');return}m.evs.push(e);m.pv=(m.pv||[]).concat([e]).slice(-8);if(x=='g')(m.gev||(m.gev=[])).push(e);hostFeed(m,e)}
const penView=(m,pid)=>{const p=m.pend;if(!p)return undefined;const pr=pid==(p.o?m.b:m.a)?'a':pid==(p.o?m.a:m.b)?'d':undefined;return{id:p.id,kind:p.kind,win:p.win,ask:p.ev,pr,done:pr=='a'?p.sh!=null:pr=='d'?p.dv!=null:undefined,left:Math.max(0,p.dl-Date.now())}};
// ===== Pelotas paradas con decisión en vivo (tiro libre directo 'fkd', tiro libre lateral/lejano 'fkl', córner 'cor') =====
// Reusan m.pend/pdec/prdy del penal: el servidor resuelve UNA vez, con la decisión de cada lado (o una al azar si es bot / vence el plazo), y el evento resuelto (ak=id del pedido) lleva x, sd/dd (L/R en perspectiva del que patea), cc/dc (decisión de ataque/defensa).
// fkd: ataque L/R, defensa L/R | fkl: ataque C(entro)/P(reparada), sin decisión defensiva | cor: ataque S(corto)/1/2 (palo), defensa 1/2/P(resionar el corto)
const SPA={fkd:'LR',fkl:'CP',cor:'S12'},SPD={fkd:'LR',fkl:'ZP',cor:'12P'},spOK=(p,att,d)=>p.kind?typeof d=='string'&&d.length==1&&(att?SPA:SPD)[p.kind].includes(d)&&d!='-':PDIR.includes(d),spBot=(k,att)=>{const s=(att?SPA:SPD)[k];return s[Math.floor(rnd()*s.length)]};
const phF=(P,k)=>(({rustica:{cor:1.3},lirica:{fkl:1.4},ofensiva:{fkd:1.3}}[P.phil]||{})[k]||1)*((P.tac&&P.tac.st==0)?({cor:1.4,fkl:1.3,fkd:1.15}[k]||1):1);   // filosofía: rústicos más gol de córner, líricos de tiro libre lateral/lejano, ofensivos de tiro libre directo; el estilo defensivo trabaja más la pelota parada (córner y tiro libre)
const tAv=(r,m,s,a,n)=>{const P=r.pl[s?m.b:m.a],sq=sqOf(r,P.team),v=P.tac.xi.filter((x,k)=>k&&!m.off[s].has(x)).map(x=>AV(sq[x],a)).sort((p,q)=>q-p).slice(0,n);return v.length?v.reduce((a,b)=>a+b,0)/v.length:60};
function spHead(r,m,s,min){const P=r.pl[s?m.b:m.a],atc=P.tac,sl=slots(atc.f),w=[];atc.xi.forEach((x,k)=>{if(k&&!m.off[s].has(x))for(let n=0;n<({DEF:2,MED:1,DEL:3}[sl[k]]||1);n++)w.push(x)});return w.length?w[Math.floor(rnd()*w.length)]:atc.xi[1]}
const spWin=r=>5000;   // pelota parada: 4 s para elegir desde que el pateador está en posición + 1 s de margen; si no, decide la IA   // plazo de decisión (ms reales) tras avisar el 2D: más corto cuando el marcador corre rápido, para que decidir no frene el partido
const decH=(r,p)=>!!p&&!p.bot&&!(rit2d(r)&&p.lost&&!p.cb)&&/* online, si está desconectado decide la IA al instante */!(r.cfg&&r.cfg.nodec);   // decide el humano solo con las decisiones activadas (Ajustes offline; online lo define la sala antes de arrancar)
function spStart(r,m,kind,o,tk,gk,ev){const pa=r.pl[o?m.b:m.a],pd=r.pl[o?m.a:m.b],ha=decH(r,pa),hd=decH(r,pd),p={id:ev.id,kind,o,tk,gk,ev,sh:ha?null:spBot(kind,1),dv:hd?null:spBot(kind,0),dl:Date.now()+CFG.spDl,rdy:0,win:spWin(r)};
 p.t0=Date.now();if(CFG.fastWaits||(!ha&&!hd)){p.sh=p.sh||spBot(kind,1);p.dv=p.dv||spBot(kind,0);resSp(r,m,p)}else if(m.pend)(m.pq=m.pq||[]).push(p);else m.pend=p}
// Auditoría 10/12 (remates fantasmas): con el 2D en modo libre, todo remate de pelota parada (atajado, afuera, barrera o gol) se suma cuando el 2D lo patea en pantalla (onSpShot), no cuando el motor lo resuelve: antes el gol y la barrera se sumaban al decidir y la pizarra adelantaba el remate. Si la jugada no llega a verse, no se cuenta (salvo el gol, que se suma al cerrar).
function spShot(m,o,x,id){if(m.hosted&&m.sim&&m.sim.free&&(x=='s'||x=='o'||x=='g'||x=='w')){(m.spq||(m.spq={}))[id]={o,on:x=='s'||x=='g',g:x=='g',gi:m.gl.length};return}m.st[o][1]++;if(x=='s')m.st[o][2]++}   // sin 2D libre: el gol suma su remate al arco en scoreG
function hostSpShot(r,m,id){const q=m.spq&&m.spq[id];if(!q||m.finished)return;delete m.spq[id];m.st[q.o][1]++;if(q.on)m.st[q.o][2]++}   /* el gol de pelota parada ya no se anota acá: lo anota hostSpGoal cuando la pelota entra en el 2D */
// Auditoría 15/12 (gol fantasma de pelota parada): con el 2D libre, el motor sorteaba el gol del penal/tiro libre/córner y lo sumaba al marcador en ese momento, antes de que el 2D lo pateara (hasta 2,5 minutos antes en los tiros libres laterales); si la jugada se cortaba en pantalla, el gol quedaba sumado sin verse y el reloj esperaba un festejo que no llegaba.
// Ahora el resultado viaja al 2D y el gol se suma recién cuando la pelota cruza la línea (onSpGoal). Si la jugada termina sin que entre, no hay gol (el relato la cuenta como remate afuera).
const spFree=m=>!!(m.hosted&&m.sim&&m.sim.free);
function spDefer(r,m,e,o,si,k){const q={e,o,si,k,n:m.sim?m.sim.n:0};Object.defineProperty(q,'r',{value:r,enumerable:false,writable:true});(m.spg||(m.spg={}))[e.id]=q;hostFeed(m,e)}   // la sala va oculta: el estado guardado (roomClone/JSON) no la recorre (era un ciclo)
function hostSpGoal(r,m,id,ok){const q=m.spg&&m.spg[id];if(!q)return;delete m.spg[id];const e=q.e,n0=(m.evs||(m.evs=[])).length;
 if(ok&&!m.finished&&!m.halfDone){const mn=Math.max(1,m.clock||1);e.m=mn;scoreG(r,m,q.o,q.si,mn,q.k,-1);(m.gev||(m.gev=[])).push(e)}else{e.x='o';delete e.n;delete e.si}
 m.evs.push(e);m.pv=(m.pv||[]).concat([e]).slice(-8);m.late=(m.late||[]).concat(m.evs.slice(n0))}
// la jugada del gol ya no está en el 2D (se cortó, terminó sin entrar o se descartó): no hay gol
const spLive=(S,id)=>{const f=e=>!!e&&(e.id==id||(e.cor&&e.cor.id==id));return!!S&&(f(S.sc&&S.sc.e)||S.q.some(z=>f(z.e))||(S.gq||[]).some(z=>f(z.e))||f(S.pre&&S.pre.e))};
function spgCheck(r,m){if(!m.spg||!m.sim)return;for(const id in m.spg){const q=m.spg[id];if(m.sim.n-q.n>24&&!spLive(m.sim,id))hostSpGoal(r,m,id,false)}}
function resSp(r,m,p){const{kind,o,tk,gk,ev}=p,s=1-o,P=r.pl[o?m.b:m.a],sq=sqOf(r,P.team),sq2=sqOf(r,r.pl[s?m.b:m.a].team),A=a=>AV(sq[tk],a),cc=p.sh&&p.sh!='-'?p.sh:spBot(kind,1),dc=p.dv&&p.dv!='-'?p.dv:spBot(kind,0),ph=phF(P,kind),e={...ev,id:eid(r),ak:ev.id,sd:cc,dd:dc,cc,dc,m:Math.max(ev.m||0,m.clock||0)};let x='c',pg=0,hd=-1;
 // pruebas del dueño (17/12): el directo iba al arco solo 4 de cada 10 (17% a la barrera, 42% afuera) y el centro de tiro libre terminaba en gol el 3%. Ahora el directo va al arco ~7 de cada 10 (el arquero ataja más; los goles, parecidos) y el centro rinde más del doble
 if(kind=='fkd'){const ts=A('rem')*.6+A('pot')*.2+A('pas')*.2,rf=AV(sq2[gk],'ref'),dm=ev.dm||24,guess=cc==dc,pW=clamp(.11-(dm-16)*.004,.05,.11),pO=clamp(.40-(ts-60)/250+(dm-16)*.004,.25,.55)*.5,on=1-pW-pO,gv=clamp((guess?.05:.40)*.85*clamp(1+(ts-rf)/100,.6,1.5)*clamp(1.3-(dm-16)*.02,.7,1.3)*ph,.02,.8),y=rnd();pg=on*gv;
  // el tiro al arco que no es gol lo ataja el arquero (en el 2D va a la estirada del lado del remate); antes, si no adivinaba, se iba afuera y el directo casi nunca iba al arco
  x=y<pW?'w':y<pW+pO?'o':y<pW+pO+pg?'g':'s';spShot(m,o,x,e.id);m.xg[o]+=pg;if(x=='g')hd=tk;else if(x=='s')rate(m,s,gk,.3)}
 else if(kind=='fkl'){const dfn=(tAv(r,m,s,'cab',4)+tAv(r,m,s,'mar',4))/2,y=rnd();
  const dk=cc=='C'?(dc=='Z'?.7:1.2):(dc=='P'?.7:1.2);   // el defensor elige: cerrar el área (mejor contra el centro) o salir a presionar (mejor contra la preparada)
  if(cc=='C'){const rc=tAv(r,m,o,'cab',4);pg=clamp((spFree(m)?.06:.07)*dk*(1+(A('cen')-60)/120)*clamp(1+(rc-dfn)/100,.6,1.6)*ph,.01,.16);x=y<pg?'g':y<pg+.12?'s':y<pg+.22?'o':'c'}
  else{const pl=clamp((.30-((A('pas')+A('des'))/2-60)/200)*(dc=='P'?1.35:1),.12,.5);pg=clamp((spFree(m)?.035:.04)*dk*(1+(A('pas')-60)/120)*clamp(1+(tAv(r,m,o,'rem',4)-dfn)/140,.7,1.4)*ph,.008,.12);x=y<pl?'l':y<pl+pg?'g':y<pl+pg+.06?'s':y<pl+pg+.12?'o':'c'}
  if(spFree(m)&&(x=='s'||x=='o')){x='c';e.hv=1}   /* 18.30: el cabezazo que no es gol lo define el 2D (gana el atacante más seguido); antes se perdía y siempre despejaba un defensor */
  if(x=='g'||x=='s'||x=='o'){spShot(m,o,x,e.id);m.xg[o]+=pg;if(x=='s')rate(m,s,gk,.3)}if(x=='g')hd=cc=='C'?spHead(r,m,o,ev.m):tk}
 else{const dfn=(tAv(r,m,s,'cab',4)+tAv(r,m,s,'mar',4))/2,rc=tAv(r,m,o,'cab',4),y=rnd();let adv=1,pl=0;
  if(cc=='S'){adv=dc=='P'?.8:1.15;pl=dc=='P'?clamp(.26-(A('pas')-60)/250,.12,.4):.06}else adv=cc==dc?.75:dc=='P'?1.05:1.2;
  pg=clamp((cc=='S'?.07:.10)*adv*clamp(1+(rc-dfn)/100,.6,1.6)*clamp(1+((cc=='S'?A('pas'):A('cen'))-60)/150,.8,1.25)*ph,.01,.4);
  x=y<pl?'l':y<pl+pg&&!m.evs.some(z=>z.x=='g')?'g':'c';if(x=='g'){spShot(m,o,'g',e.id);hd=spHead(r,m,o,ev.m)}m.xg[o]+=pg}
 e.x=x;if(hd>=0){e.n=nm(r,m,o,hd);e.si=hd;if(spFree(m)){spDefer(r,m,e,o,hd,kind=='cor'?'cor':'fk');return}scoreG(r,m,o,hd,e.m,kind=='cor'?'cor':'fk',-1)}else if(kind=='fkd'&&x=='o')rate(m,o,tk,-.1);
 m.evs.push(e);m.pv=(m.pv||[]).concat([e]).slice(-8);if(x=='g')(m.gev||(m.gev=[])).push(e);hostFeed(m,e)}

function simMin(r,m,min,tf){const A=r.pl[m.a],B=r.pl[m.b];if(!A||!B)return;const HF=r.cfg&&r.cfg.mm?1:HOMEF,P=[A,B],sa=fatS(strength(r,A.team,A.tac,m.off[0],A.phil),A.tac,m.sb[0],min,sqOf(r,A.team)),sb=fatS(strength(r,B.team,B.tac,m.off[1],B.phil),B.tac,m.sb[1],min,sqOf(r,B.team)),pa=(sa.m*HF*[.98,1,1.02][A.tac.st]*[.99,1,1.01][A.tac.pr]*([1.02,1.01,.99][A.tac.sal||0]))**2/((sa.m*HF*[.98,1,1.02][A.tac.st]*[.99,1,1.01][A.tac.pr]*([1.02,1.01,.99][A.tac.sal||0]))**2+(sb.m*[.98,1,1.02][B.tac.st]*[.99,1,1.01][B.tac.pr]*([1.02,1.01,.99][B.tac.sal||0]))**2),t=tf>=0?tf:tf===-1?0:(m.cnt&&m.cnt.min==min-1&&rnd()<(m.cnt.f||.3))?m.cnt.s:(rnd()<pa?0:1);if(tf===-1)return pa;if(!(tf>=0))m.st[t][0]++;
 for(let s=0;s<2;s++){const tc=P[s].tac;if(!m.hosted&&rnd()<foulP(m,s,t,min,tc,PHIL[P[s].phil])){m.st[s][4]++;foul(r,m,s,min)}}
  const pfA=PHIL[P[t].phil],pfD=PHIL[P[1-t].phil];if(!(tf>=0)&&rnd()>[.30,.33,.37][P[t].tac.st]+(P[1-t].tac.st==2?.02:0)+(pfA?pfA.ev.atk:0)+(pfD?pfD.ev.oppAtk:0))return;const at=t?sb:sa,df=t?sa:sb,atc=P[t].tac,dfc=P[1-t].tac,wing=atc.wing,mod=wing?clamp(1+(4-FM[dfc.f][0])*.02,.96,1.04):clamp(1+(4-FM[dfc.f][1])*.02,.96,1.04),
 lead=t?m.gb-m.ga:m.ga-m.gb,ch=chain(atc,wing,m.off[t]),ev={id:eid(r),k:'att',m:min,t,ch,x:'l'};
 const sqA=sqOf(r,P[t].team),sqD=sqOf(r,P[1-t].team),slA=slots(atc.f),slD=slots(dfc.f),ea=(s,x,k,a)=>AV(x,a)+phOff(P[s].phil,(s==t?slA:slD)[k],a);   // atributo efectivo = dato del jugador + ajuste de la filosofía según la línea (se recalcula limpio, no se acumula)
 if(ch.length>3&&rnd()<((pfA?pfA.ev.direct||0:0)+((atc.sal||0)==2?.35:0)))ch.splice(1,ch.length-3);   // juego directo
 {const lk=ch[ch.length-1],ln=slA[lk];if(ln=='DEL'||ln=='MED'){const cand=atc.xi.map((i,k)=>k).filter(k=>slA[k]==ln&&!m.off[t].has(atc.xi[k])&&(k==lk||!ch.includes(k)));
  if(cand.length>1&&rnd()<.55){const w=cand.map(k=>{const x=sqA[atc.xi[k]];return Math.pow(Math.max(20,ea(t,x,k,'rem'))/60,3)*(ea(t,x,k,'des')/60)});let u=rnd()*w.reduce((a,b)=>a+b,0),pk=cand[0];for(let j=0;j<cand.length;j++){u-=w[j];if(u<=0){pk=cand[j];break}}ch[ch.length-1]=pk}}}   // los que mejor definen y se desmarcan reciben más remates
 let cx=-1;{const wk=wideOf(atc.f).filter(k=>!m.off[t].has(atc.xi[k])&&k!==ch[ch.length-1]);if(wk.length&&rnd()<clamp(.2+(atc.wing?.18:0)+(wk.length>=4?.04:0)+((atc.sal||0)==1&&!dfc.mk?.05:0)+((atc.sal||0)==2?.03:0),0,.45)){cx=wk[Math.floor(rnd()*wk.length)];const i0=ch.indexOf(cx);if(i0>=0)ch.splice(i0,1);ch.splice(ch.length-1,0,cx)}}   // centro desde la banda (lateral/extremo): más frecuente con táctica de bandas
  let mkSp=1;if(ch.length>1&&cx<0&&(dfc.mk||0)==1){const stI=atc.xi.reduce((b,i,k)=>k&&!m.off[t].has(i)&&(b<0||sqA[i].r>sqA[b].r)?i:b,-1);if(atc.xi[ch[ch.length-1]]===stI){if(rnd()<.5){const q=ch.length-2,tmp=ch[q];ch[q]=ch[ch.length-1];ch[ch.length-1]=tmp;mkSp=1.03}else mkSp=.9}else mkSp=1.03}   // marcaje al hombre: la figura rival remata menos (la mitad de las veces lo hace otro y, si remata, lo hace peor) pero los demás tienen más espacio
  const lk2=ch[ch.length-1],shx=sqA[atc.xi[lk2]],defs=dfc.xi.map((i,k)=>({x:sqD[i],k,i})).filter(o=>slD[o.k]=='DEF'&&!m.off[1-t].has(o.i)),passers=ch.slice(0,-1),
  pq=passers.length?avg(passers,k=>ea(t,sqA[atc.xi[k]],k,'pas')):ea(t,shx,lk2,'pas'),carry=(ea(t,shx,lk2,'ctl')+ea(t,shx,lk2,'reg'))/2,dq=avg(defs,o=>ea(1-t,o.x,o.k,'mar')*(dfc.mk?.6:.4)+ea(1-t,o.x,o.k,'ant')*(dfc.mk?.4:.6))*(dfc.mk?1-clamp((min-60)/30,0,1)*.05:1),dAnt=avg(defs,o=>ea(1-t,o.x,o.k,'ant')),aDes=avg(ch.slice(-3),k=>ea(t,sqA[atc.xi[k]],k,'des')),
  offF=clamp(1-(aDes-dAnt)/150,.7,1.4),sal0=(atc.sal||0)==0,bq=sal0?(()=>{const sl=slots(atc.f);let s=0,n=0;atc.xi.forEach((i,k)=>{if(sl[k]=='POR'){s+=ea(t,sqA[i],k,'pas')*2;n+=2}else if(sl[k]=='DEF'&&!m.off[t].has(i)){s+=ea(t,sqA[i],k,'pas')+ea(t,sqA[i],k,'ctl');n+=2}});return n?s/n:70})():70,sal1=(atc.sal||0)==1,mq=sal1?(()=>{const sl=slots(atc.f);let s=0,n=0;atc.xi.forEach((i,k)=>{if(sl[k]=='MED'&&!m.off[t].has(i)){s+=ea(t,sqA[i],k,'pas')+ea(t,sqA[i],k,'ctl');n+=2}});return n?s/n:70})():70,sal2=(atc.sal||0)==2,sbq=sal2?(()=>{const sl=slots(atc.f);let s=0,n=0;atc.xi.forEach((i,k)=>{if((sl[k]=='DEL'||sl[k]=='MED')&&!m.off[t].has(i)){s+=ea(t,sqA[i],k,'des')+ea(t,sqA[i],k,'ant');n+=2}});return n?s/n:70})():70,
   lostP=clamp(.30*(1-((pq+carry)/2-dq)/150)+(pfD?pfD.ev.lostDef:0)+(pfA?pfA.ev.lostAtk:0)+(sal0?((dfc.pr==2?.035:dfc.pr==0?-.02:0)-clamp((bq-70)/330,-.05,.05)):0)+(sal1?((dfc.pr==2?.012:dfc.pr==0?-.012:0)-clamp((mq-70)/330,-.04,.04)):0)+(sal2?(.02-(dfc.mk==1&&dfc.pr>=1?.025:0)-(dfc.pr==2?.01:0)-clamp((sbq-70)/330,-.04,.04)):0)+(sal2?((dfc.ld??1)==2?-.02:(dfc.ld??1)==0?.015:0):0),.2,.46);   // salida desde abajo: si el rival presiona alto se pierde más, salvo que arquero y defensa pasen muy bien   // pase y conducción vs marca y anticipación; desmarque vs anticipación
 ch.forEach(k=>rate(m,t,atc.xi[k],.025));
 const offP=clamp(.05+((dfc.ld??1)==2?.03:(dfc.ld??1)==0?-.02:0)+(dfc.pr==2?.04:dfc.pr==0?-.015:0)+(dfc.st==2?.03:dfc.st==0?-.02:0)+(atc.st==2?.025:0)+((atc.sal||0)==2?.012:0)+(dfc.mk?-.012:.018)+clamp((at.a*mod/df.d-1)*.2,0,.06),.02,.16);   // fuera de juego: más si la defensa rival sube la línea o si se ataca al límite
 if(rnd()<clamp(offP*offF,.02,.2)){ev.x='f';rate(m,t,atc.xi[ch[ch.length-1]],-.08);m.of[t]++;m.evs.push(ev);return}
 if(rnd()<lostP*(m.hosted&&tf>=0?.5:1)){rate(m,t,atc.xi[ch[ch.length-1]],-.12);const dl=dfc.xi.filter((i,k)=>k&&!m.off[1-t].has(i));rate(m,1-t,dl[Math.floor(rnd()*dl.length)],.08);m.evs.push(ev);if(sal0&&rnd()<.3+(dfc.pr==2?.2:dfc.pr==0?-.15:0)-clamp((bq-70)/150,-.18,.18))m.cnt={s:1-t,min,f:.6,b:1.2};else if(!dfc.mk&&rnd()<.5)m.cnt={s:1-t,min};return}
 let p=clamp(.079*CFG.atkK*Math.pow(at.a*mod*[.95,1,1.07][dfc.st]/df.d,2.2),.02,.35);if(lead>=2)p*=Math.pow(.55,lead-1);if(lead>=4)p=.01;
 const sh=atc.xi[ch[ch.length-1]],as=ch.length>1?atc.xi[ch[ch.length-2]]:-1,gk=dfc.xi[0],duel=(ea(t,shx,lk2,'rem')*.7+ea(t,shx,lk2,'des')*.3)-(ea(1-t,sqD[gk],0,'ref')*.55+dq*.45);p=clamp(p*clamp(1+duel/120,.75,1.3)*((pfD&&pfD.ev.guard)||1)*(dfc.mk?1:clamp(1+(aDes-66)/260,.97,1.06))*mkSp*((m.cnt&&m.cnt.min==min-1&&m.cnt.s==t&&m.cnt.b)||1)*((sal0&&dfc.pr==2)?clamp(1+(bq-70)/180,1,1.14):1)*(sal1?clamp(1+(mq-70)/400,.97,1.04):1)*(sal2?clamp(1+(sbq-70)/400,.97,1.05):1),.01,.4);   // definición y desmarque del que remata vs reflejos del arquero y defensa
 if(cx>=0){const tw=slA[ch[ch.length-1]]=='DEL';p=clamp(p*(tw?1.2:.95)*clamp(1+(ea(t,sqA[atc.xi[cx]],cx,'pas')-60)/250,.85,1.15),.01,.4);ev.cr=1;if(tw)ev.hd=1}const fin=(f,q,sw)=>{const sh1=sw&&as>=0?as:sh,as1=sw?-1:as;if(sw){ev.cr=0;ev.hd=0}m.st[t][1]++;p=clamp(p*f,.01,.6);m.xg[t]+=p;if(rnd()<p&&!m.evs.some(z=>z.x=='g')){ev.x='g';const dl=dfc.xi.filter((i,k)=>k&&!m.off[1-t].has(i));if(dl.length&&rnd()<.03){const dj=dl[Math.floor(rnd()*dl.length)];ev.og=1;ev.n=nm(r,m,1-t,dj);ev.ai=-1;scoreOG(r,m,t,dj,ev.m)}else{ev.n=nm(r,m,t,sh1);ev.si=sh1;ev.ai=as1;scoreG(r,m,t,sh1,ev.m,'att',as1)/* auditoría 10/12: el gol se anota en el minuto del remate (ev.m, que hostShot corrige), no en el que el 2D pidió la jugada; antes el marcador mostraba 38' para un gol a los 45' */}}
 else if(rnd()>=clamp(.65-(ea(t,shx,lk2,'rem')-50)/100-duel/600,.15,.56)+q){ev.x='s';m.st[t][2]++;rate(m,t,sh,.12);rate(m,1-t,gk,.45)}
 else{ev.x='o';rate(m,t,sh,-.12);if(rnd()<.16)ev.pp=1}
 m.evs.push(ev)};
 if(m.hosted&&tf>=0&&CFG.shot2d!==false){ev.x='p';ev.pe=1;PEND={ev,fin};return}   // modo anfitrión: el resultado del remate se define en el 2D, en el momento del disparo (hostShot)
 fin(1,0);
 if(!m.hosted&&ev.x!='g'&&rnd()<(ev.x=='s'?.22:.085)*(m.spv||1)*[.95,1,1.05][atc.st]){if(ev.x=='o'&&!ev.pp)ev.df=1;m.st[t][3]++;m.xg[t]+=.06;spStart(r,m,'cor',t,pickTaker(r,m,t),dfc.xi[0],{id:eid(r),k:'cor',m:min,t,ts:tSlot(r,m,t)})}}
const zonesOk=c=>Array.isArray(c.zones)&&(c.zones.length==2||c.zones.length==4||(Array.isArray(c.zn)&&c.zn.length==c.zones.length&&c.zones.length<=10))&&c.zones.every(a=>Array.isArray(a)&&a.length>=4)&&c.zones.flat().length==c.teams.length&&new Set(c.zones.flat()).size==c.teams.length&&c.zones.flat().every(id=>c.teams.includes(id));
// Interzonales de la primera rueda: de 1 a 3 fechas y, en cada una, todos los clubes de las dos zonas una sola vez.
const izpOk=c=>zonesOk(c)&&c.zones.length==2&&Array.isArray(c.izp)&&c.izp.length>=1&&c.izp.length<=3&&c.izp.every(f=>Array.isArray(f)&&f.length*2==c.teams.length&&f.every(q=>Array.isArray(q)&&q.length==2&&c.zones[0].includes(q[0])!=c.zones[0].includes(q[1]))&&new Set(f.flat()).size==c.teams.length&&f.flat().every(id=>c.teams.includes(id)));
function mkFixtures(r){if(r.cfg.prv)return prvBuild(r);const ids=r.cfg.fixed&&r.cfg.teams&&r.cfg.teams.length==r.order.length?r.cfg.teams.slice():shuf(r.order.map(p=>r.pl[p].team));if(r.cfg.fmt=='copa'){r.alive=ids;r.seedOrder=[...ids];r.rd=0;r.leg=0;koBuild(r);return}
 if(r.cfg.fmt=='grupos'){const fx=r.cfg.grp?{grupos:r.cfg.grp}:cupOf(r.cfg.div),fix=fx&&fx.grupos&&fx.grupos.flat().length==ids.length&&fx.grupos.flat().every(id=>ids.includes(id)),g=fix?fx.grupos.map(z=>z.slice()):Array.from({length:Math.floor(ids.length/4)},(_,i)=>ids.slice(i*4,i*4+4)),R=g.map(z=>{const x=rrRounds(z);return r.cfg.gl2?[...x,...x.map(rd=>rd.map(([p,q])=>[q,p]))]:x});if(r.cfg.reg)g.forEach((z,i)=>{if(z.length==2)R[i]=[null,null,R[i][0],null,null,R[i][1]].map(x=>x||z.map(id=>[id,null]))});/* zona de dos: ida en la fecha 3 y vuelta en la 6 */r.grp=g;r.fx=R[0].map((_,k)=>R.flatMap(x=>x[k]||[]));r.total=r.fx.length;return}
 if(r.cfg.uy==2&&ids.length==16){const s=r.cfg.teams&&r.cfg.teams.length==16?r.cfg.teams:ids,g=uySeries(s),G=g.map(z=>rrRounds(shuf(z.slice()))),R=rrRounds(ids);r.uyG=g;r.fx=[...G[0].map((x,k)=>[...x,...G[1][k]]),[],...R,...R.map(x=>x.map(([p,q])=>[q,p]))];r.total=r.fx.length;return}
 if(r.cfg.uy&&ids.length==16){const R=rrRounds(ids);r.fx=[...R,...Array.from({length:UYF-UYI+1},()=>[]),...R.map(x=>x.map(([p,q])=>[q,p]))];r.total=UYC+15;return}
 if(r.cfg.uy2&&ids.length==14){const g=[ids.filter((_,i)=>i%2==0),ids.filter((_,i)=>i%2==1)],G=g.map(z=>rrRounds(z)),R=rrRounds(ids);r.uyG=g;r.fx=[...G[0].map((x,k)=>[...x,...G[1][k]]),[],...R,...R.map(x=>x.map(([p,q])=>[q,p]))];r.total=r.fx.length;return}
 if(r.cfg.prim==2){r.fx=primFx27(ids);r.total=r.fx.length;return}
 if(r.cfg.zones){r.fx=zoneFx(r);r.total=r.fx.length;return}
 const a=[...ids],R=[];if(a.length%2)a.push(null);const n=a.length;for(let k=0;k<n-1;k++){const x=[];for(let i=0;i<n/2;i++)x.push(k%2?[a[n-1-i],a[i]]:[a[i],a[n-1-i]]);R.push(x);a.splice(1,0,a.pop())}
 const doble=r.cfg.fmt=='liga2'||(r.cfg.fmt=='mixto'&&r.cfg.mixLegs==2);r.fx=doble?[...R,...R.map(x=>x.map(([p,q])=>[q,p]))]:R;r.total=r.fx.length}
// ---- Mata-mata: llave fija (ganador del cruce 2j vs ganador del 2j+1). Cada ronda se juega a 1 partido o ida y vuelta (cfg.legs); si el global empata, penales.
const koSize=n=>{let p=1;while(p<n)p*=2;return p};
// partidos por cruce en la ronda rd de n: cfg.legs (1 o 2); con cfg.fu (Libertadores) la final es a partido único
const legsAt=(cfg,rd,n)=>cfg&&cfg.prv?cfg.prv.legs:cfg&&cfg.fu&&rd==n-1?1:((cfg&&cfg.legs)||1);
// siembra de llave: con potencia de 2, 1.º vs último y 1.º/2.º en mitades opuestas (orden 1,8,4,5,2,7,3,6); si no, queda como estaba (los primeros reciben pase libre)
const bracketOrd=ids=>{const n=ids.length;if(n<4||n&(n-1))return ids.slice();let o=[1,2];while(o.length<n){const m=o.length*2;o=o.flatMap(x=>[x,m+1-x])}return o.map(k=>ids[k-1])};
// grupos + playoffs: pasan 1.º y 2.º de cada grupo (con grupos impares se completan con los mejores terceros); 1.º de un grupo vs 2.º del vecino, y los de un mismo grupo en mitades opuestas
// Sudamericana (cfg.l3): los 8 primeros pasan directo a octavos y los 8 segundos juegan un playoff contra los 8 terceros de la Libertadores (cfg.l3), que entran a la sala como IA.
// Orden de la siembra, de a tres: [3.º Libertadores i, 2.º del grupo i+1, 1.º del grupo i] (el 2.º nunca cruza en octavos con el 1.º de su grupo).
function l3Seed(r){const G=(r.grp||[]).map(z=>z.map(id=>tabSub(r.table,null,id)).sort(cmpT)),W=G.map(z=>z[0].id),U=G.map(z=>z[1].id);
 r.cfg.l3.forEach(id=>{if(r.order.some(p=>r.pl[p].team==id))return;let k=1;while(r.pl['bot'+k])k++;const bp='bot'+k;r.pl[bp]={name:'CPU '+k,team:id,ready:true,tac:{...newTac(id),auto:1},res:null,bot:true};r.order.push(bp)});r.cfg.n=r.order.length;
 return W.flatMap((w,i)=>[r.cfg.l3[i],U[(i+1)%U.length],w])}
const l3Ok=(a,G)=>Array.isArray(a)&&a.length==8&&new Set(a).size==8&&a.every(id=>TM[id]&&!G.flat().includes(id));
function grpSeed(r){const G=(r.grp||[]).map(z=>z.map(id=>tabSub(r.table,null,id)).sort(cmpT)),W=G.map(z=>z[0].id),U=G.map(z=>z[1].id);
 if(G.length%2==0){const P=G.map((_,i)=>[W[i],U[i^1]]),ord=[...P.filter((_,i)=>i%2==0),...P.filter((_,i)=>i%2==1)];return ord.flat()}
 const th=G.map(z=>z[2]).filter(Boolean).sort(cmpT),need=koSize(G.length*2)-G.length*2,q=[...G.map(z=>z[0]).sort(cmpT),...G.map(z=>z[1]).sort(cmpT),...th.slice(0,need)].map(x=>x.id);return sinRevancha(bracketOrd(q),r.grp)}
// Con grupos impares (12 equipos) la siembra puede cruzar a dos del mismo grupo en la primera ronda: se cambian los rivales (el segundo de cada cruce) moviendo la siembra lo menos posible.
function sinRevancha(o,grp){const g=id=>grp.findIndex(z=>z.includes(id)),A=o.filter((_,i)=>i%2==0),B=o.filter((_,i)=>i%2);if(A.every((a,i)=>g(a)!=g(B[i])))return o;
 let best=null,bc=1/0;const rec=(i,used,c)=>{if(c>=bc)return;if(i==A.length){bc=c;best=used.slice();return}B.forEach((b,j)=>{if(!used.includes(j)&&g(b)!=g(A[i])){used.push(j);rec(i+1,used,c+(j!=i));used.pop()}})};rec(0,[],0);
 return best?A.flatMap((a,i)=>[a,B[best[i]]]):o}
// Espera antes de la primera ronda de la llave (después de los grupos o la liga): si ya no queda ninguna persona en la copa, arranca antes (15 s: alcanza para ver el sorteo).
function koLobby(r){r.phase='lobby';r.t=60;r.ms=[];r.order.forEach(p=>r.pl[p].ready=!!r.pl[p].bot);if(r.order.every(p=>r.pl[p].bot||!r.alive.includes(r.pl[p].team)))r.t=15}
function koBuild(r){const t=[...r.seedOrder],P=koSize(t.length),nb=P-t.length,R=Math.log2(P),mk=(a,b,by)=>({a,b,l:[],g:null,w:by?a:null,pen:null,bye:!!by});
 let r0=[];if(r.cfg.l3&&t.length==24){for(let i=0;i<8;i++){const[x,y,w]=t.slice(3*i,3*i+3);r0.push(mk(x,y),mk(w,null,1))}}   // Sudamericana: playoff (3.º de la Libertadores vs 2.º, que define de local) y el 1.º del grupo espera en octavos
 else{for(let i=0;i<nb;i++)r0.push(mk(t.shift(),null,1));while(t.length)r0.push(mk(t.shift(),t.shift()))}
 if(r.cfg.uyc&&nb==2){const by=r0.splice(0,2),h=r0.length/2;r0=[by[0],...r0.slice(0,h),by[1],...r0.slice(h)]}   // Copa AUF: los 2 pases libres en mitades opuestas (lugares 0 y 8 de 16): solo pueden cruzarse en la final
 r.br=[r0];for(let k=1;k<R;k++)r.br.push(Array.from({length:r.br[k-1].length/2},()=>mk(null,null)));r.total=r.br.reduce((s,_,k)=>s+legsAt(r.cfg,k,R),0)}
const copaPairs=r=>r.br&&r.br[r.rd]?r.br[r.rd].map(t=>r.leg?[t.b,t.a]:[t.a,t.b]):[];
// ---- Tanda de penales (mata-mata): si el cruce queda igualado al cierre (partido único o global de la vuelta), cada humano elige 5 pateadores (cada uno solo los suyos), se juega con la misma definición de penal y gana quien no puede ser alcanzado; si sigue igualado, muerte súbita.
// Finales de liga uruguayas (Intermedio de Primera, Competencia de Segunda): partido único que, empatado, se define por penales.
const uyFinalRound=r=>!!((r.cfg.uy&&r.round==uyFin(r))||(r.cfg.uy2&&r.round==UY2F));
const psoWin=(r,a,b)=>((r.psoItems||[]).find(i=>(i.ta==a&&i.tb==b)||(i.ta==b&&i.tb==a))||{}).w||null;
function psoNeed(r){if(regDos(r).length)return regPso(r);if(uyFinalRound(r))return r.ms.filter(m=>m.ga==m.gb).map(m=>({m,key:r.pl[m.a].team+'|'+r.pl[m.b].team}));const L=legsAt(r.cfg,r.rd,(r.br||[]).length);if(r.leg<L-1)return[];const rd=(r.br&&r.br[r.rd])||[],out=[];
 r.ms.forEach(m=>{const A=r.pl[m.a].team,B=r.pl[m.b].team,t=rd.find(t=>!t.bye&&((t.a==A&&t.b==B)||(t.a==B&&t.b==A)));if(!t)return;const g=A==t.a?[m.ga,m.gb]:[m.gb,m.ga],sA=t.l.reduce((x,q)=>x+q[0],0)+g[0],sB=t.l.reduce((x,q)=>x+q[1],0)+g[1];if(sA==sB)out.push({m,key:t.a+'|'+t.b})});return out}
function psoDef(r,pid,m,s){const P=r.pl[pid],sq=sqOf(r,P.team),gk=P.tac.xi[0],el=P.tac.xi.filter(i=>!m.off[s].has(i)),sc=i=>(i==P.tac.pk?1e6:0)+(i==gk?-1e5:0)+AV(sq[i],'rem');return{el,def:el.slice().sort((x,y)=>sc(y)-sc(x))}}
function startPso(r,need){r.ps={step:0,items:need.map(({m,key})=>{const ia=psoDef(r,m.a,m,0),ib=psoDef(r,m.b,m,1);return{key,ta:r.pl[m.a].team,tb:r.pl[m.b].team,pa:m.a,pb:m.b,f:rnd()<.5?0:1,el:[ia.el,ib.el],def:[ia.def,ib.def],sel:[ia.def.slice(0,5),ib.def.slice(0,5)],gk:[r.pl[m.a].tac.xi[0],r.pl[m.b].tac.xi[0]],ok:[!!r.pl[m.a].bot,!!r.pl[m.b].bot],kicks:null,w:null,gF:[0,0]}})};
 r.phase='psel';r.t=45;r.order.forEach(p=>r.pl[p].busy=false);if(r.ps.items.every(it=>it.ok[0]&&it.ok[1]))startShoot(r)}
const psoClean=(it,s,arr)=>{const seen=new Set(),sel=[];(Array.isArray(arr)?arr:[]).forEach(v=>{v=Math.floor(+v);if(it.el[s].includes(v)&&!seen.has(v)&&sel.length<5){seen.add(v);sel.push(v)}});it.def[s].forEach(i=>{if(sel.length<5&&!seen.has(i)){seen.add(i);sel.push(i)}});return sel};
function startShoot(r){const ps=r.ps;ps.items.forEach(it=>{it.ord=[0,1].map(s=>[...it.sel[s],...it.def[s].filter(i=>!it.sel[s].includes(i))]);it.kicks=[];it.sc=[0,0];it.n=[0,0];it.turn=0;it.fin=false;it.pend=null;it.gF=[0,0];it.w=null});
 ps.step=0;ps.end=null;r.phase='pso';r.pt=2;r.hold=0;r.t=0;r.order.forEach(p=>r.pl[p].busy=false)}
// Tanda con decisión en vivo: cada disparo se genera cuando le toca (it.pend espera la elección de quien patea y de quien ataja, igual que el penal del partido) y se revela a ambos clientes con el mismo evento
function psoAsk(r,it){const s=it.turn%2==0?it.f:1-it.f,d=1-s,tk=it.ord[s][it.n[s]%it.ord[s].length],sq=[sqOf(r,it.ta),sqOf(r,it.tb)],ha=!r.pl[s?it.pb:it.pa].bot,hd=!r.pl[d?it.pb:it.pa].bot;it.pend={n:it.kicks.length,s,d,tk,rm:AV(sq[s][tk],'rem'),rf:AV(sq[d][it.gk[d]],'ref'),sh:ha?null:pick3(),dv:hd?null:pick3(),dl:Date.now()+60000,rdy:0};if(CFG.fastWaits||(!ha&&!hd))psoRes(r,it)}
function psoRes(r,it){const p=it.pend;if(!p)return;it.pend=null;const{s,tk}=p,sd=p.sh||pick3(),dd=p.dv||pick3(),x=penOut(p.rm,p.rf,sd,dd);it.n[s]++;if(x=='g')it.sc[s]++;it.kicks.push({s,i:tk,x,sd,dd});it.turn++;
 const sc=it.sc,n=it.n,r0=Math.max(0,5-n[0]),r1=Math.max(0,5-n[1]);let done=false;if(n[0]<5||n[1]<5){if(sc[0]>sc[1]+r1||sc[1]>sc[0]+r0)done=true}else if(n[0]==n[1]&&sc[0]!=sc[1])done=true;
 if(done||it.turn>200){it.fin=true;it.gF=sc.slice();it.w=sc[0]>sc[1]?it.ta:sc[1]>sc[0]?it.tb:(rnd()<.5?it.ta:it.tb)}}
function psoGo(r){const ps=r.ps;let wait=false;ps.items.forEach(it=>{if(it.fin||it.kicks.length>ps.step)return;if(!it.pend)psoAsk(r,it);const p=it.pend;if(p){if(Date.now()>p.dl||(p.sh&&p.dv))psoRes(r,it);else wait=true}});return!wait}
// Cuando ya terminaron las tandas en las que patea una persona, las que quedan (entre equipos de la IA) se resuelven en el momento: antes se esperaba penal por penal
// (hasta casi un minuto) con el cartel del ganador en pantalla. Si nadie está pateando, se siguen viendo a su ritmo y offline se pueden saltear con «Continuar» (psofin).
const psoHum=(r,it)=>[it.pa,it.pb].some(p=>r.pl[p]&&!r.pl[p].bot),psoOpen=(r,it)=>!it.fin||it.kicks.length>r.ps.step;
function psoRest(r){const ps=r.ps;ps.items.forEach(it=>{for(let k=0;k<999&&!it.fin;k++)if(it.pend)psoRes(r,it);else psoAsk(r,it)});ps.step=Math.max(...ps.items.map(it=>it.kicks.length))}
function finishPso(r){r.order.forEach(p=>r.pl[p].busy=false);r.psoItems=r.ps.items;r.pw={};r.ps.items.forEach(it=>r.pw[it.key]=it.w);r.ps=null;r.psoOK=true;endRound(r)}
const psoMine=(r,pid)=>r.ps&&r.ps.items.find(it=>it.pa==pid||it.pb==pid);
function psView(r,pid){if(!r.ps)return null;const ps=r.ps,on=r.phase=='pso';
 return{ph:r.phase,t:Math.ceil(r.t||0),items:ps.items.map(it=>{const ks=on?it.kicks.slice(0,ps.step):[],g=[0,0],n=[0,0];ks.forEach(k=>{n[k.s]++;if(k.x=='g')g[k.s]++});const done=on&&it.fin&&ps.step>=it.kicks.length,s=ks.length%2==0?it.f:1-it.f,p=on&&it.pend,pr=p?(pid==(p.s?it.pb:it.pa)?'a':pid==(p.s?it.pa:it.pb)?'d':undefined):undefined;
   return{a:it.ta,b:it.tb,f:it.f,ok:it.ok,k:ks,g,done,pd:p?{id:'ps'+p.n,s:p.s,i:p.tk,pr,done:pr=='a'?p.sh!=null:pr=='d'?p.dv!=null:undefined,left:Math.max(0,p.dl-Date.now())}:undefined,w:done?it.w:null,nx:done||!it.ord?null:{s,i:it.ord[s][n[s]%it.ord[s].length]}}}),
  me:(()=>{const it=psoMine(r,pid);if(!it)return null;const s=it.pa==pid?0:1;return{a:it.ta,b:it.tb,s,el:it.el[s],sel:it.sel[s],ok:it.ok[s],okOpp:it.ok[1-s]}})()}}
function koResolve(r,res){const L=legsAt(r.cfg,r.rd,r.br.length),rd=r.br[r.rd],last=r.leg>=L-1;
 res.forEach(x=>{const t=rd.find(t=>(t.a==x.a&&t.b==x.b)||(t.a==x.b&&t.b==x.a));if(!t)return;const g=x.a==t.a?[x.ga,x.gb]:[x.gb,x.ga];t.l.push(g);t.g=[t.l.reduce((s,q)=>s+q[0],0),t.l.reduce((s,q)=>s+q[1],0)];x.leg=r.leg;x.agg=x.a==t.a?[t.g[0],t.g[1]]:[t.g[1],t.g[0]];
  if(last){if(t.g[0]!=t.g[1])t.w=t.g[0]>t.g[1]?t.a:t.b;else{const it=(r.psoItems||[]).find(i=>(i.ta==t.a&&i.tb==t.b)||(i.ta==t.b&&i.tb==t.a));t.w=it?it.w:(rnd()<.5?t.a:t.b);t.pen=t.w;if(it){const sw=it.ta==t.a;t.ps={g:sw?[it.gF[0],it.gF[1]]:[it.gF[1],it.gF[0]]};x.ps=sw==(x.a==t.a)?[it.gF[0],it.gF[1]]:[it.gF[1],it.gF[0]]}x.pen=t.pen}}});
 if(!last){r.leg++;return false}
 const w=rd.map(t=>t.w);r.alive=w;r.rd++;r.leg=0;if(w.length==1||r.rd>=r.br.length)return true;
 const pk=r.cfg.prv&&r.rd==2&&r.cfg.prv.rk;   // última fase previa de la Libertadores: define de local el mejor del ranking
 r.br[r.rd].forEach((t,j)=>{const x=w[2*j],y=w[2*j+1],rk=r.cfg.rk;if(pk?pk[x]<pk[y]:rk&&rk[y]<rk[x]){t.a=y;t.b=x}else{t.a=x;t.b=y}});return false}
const koView=r=>r.br?r.br.map(rd=>rd.map(t=>({a:t.a,b:t.b,l:t.l,g:t.g,w:t.w,pen:t.pen,ps:t.ps||null,bye:t.bye}))):null;
function customPlayoffPreview(teams,qualifiers){const n=Math.max(2,Math.min(teams.length,Math.floor(+qualifiers)||teams.length)),r={cfg:{legs:1},seedOrder:teams.slice(0,n)};koBuild(r);return{qualifiers:r.seedOrder.slice(),bracket:koView(r),rounds:r.br.length}}
const isOut=(r,P)=>!!(P&&P.team&&r.cfg.fmt=='copa'&&r.alive&&!r.alive.includes(P.team)),playing=(r,p)=>(r.ms||[]).some(m=>m.a==p||m.b==p);
const byTeam=(r,t)=>r.order.find(p=>r.pl[p].team==t);
function developRound(r){if(!r.offline||!r.cfg||!r.cfg.real||!DEV)return;r.dev=r.dev||{};(r.ms||[]).forEach(m=>[0,1].forEach(s=>{const P=r.pl[s?m.b:m.a];if(!P||!P.team||!P.tac)return;const sq=sqOf(r,P.team),dm=r.dev[P.team]||(r.dev[P.team]={}),mj=(m.mj&&m.mj[s])||{};sq.forEach((x,i)=>{const minutes=mj[i]||0;/* minutos reales */if(minutes<15)return;const key=String(x.uid||x.id||'legacy:'+i),d=dm[key]||(dm[key]={profile:DEV.createProfile(x,P.team+':'+key+':'+(x.n||'')),r:x.r,at:{...(x.at||{})}}),out=DEV.recordAppearance(d.profile,{...x,r:d.r,at:{...(x.at||{}),...(d.at||{})}},{minutes,performance:m.pr[s][i]??6});d.profile=out.profile;d.r=out.player.r;d.at=out.player.at})}));r.sqc={}}
function startRound(r){sanaXI(r);philFill(r);const pairs=r.cfg.fmt=='copa'?copaPairs(r):r.fx[r.round];r.byes=[];r.ms=[];r.award=null;
 pairs.forEach(([x,y])=>{if(!x||!y)r.byes.push(x||y);else r.ms.push(newMatch(byTeam(r,x),byTeam(r,y),(r.round+.5)/Math.max(1,r.total||1)))});
 {const sd=r.cfg.sede,yr=r.cfg.sy||2026,fin=r.cfg.fmt=='copa'&&r.ms.length==1&&!(r.byes||[]).length;const semi=r.cfg.fmt=='copa'&&r.ms.length==2&&!(r.byes||[]).length;if(sd&&D.venueFor)r.ms.forEach((m,i)=>{const vn=sd=='copa'?D.venueFor('copa',yr,r.pl[m.a].team+'|'+r.pl[m.b].team+'|'+r.round):sd=='uy:def'?D.venueFor('uy:copa',yr,'final'):sd=='uy:copa'?(fin?D.venueFor(sd,yr,'final'):semi?D.venueFor(sd,yr,i):null):fin?D.venueFor(sd,yr):semi&&yr>=2027&&/^ar1:/.test(sd)&&D.sedesPara?shuf(D.sedesPara(r.pl[m.a].team,r.pl[m.b].team))[0]||null:null;if(vn)m.vn={n:vn.n,o:vn.o||null}});if(r.mm&&r.mm.vn)r.ms.forEach(m=>{m.vn={n:r.mm.vn.n,o:r.mm.vn.o||null}})}   // Copa AUF (uy:copa): semifinales y final en cancha neutral; antes, localía   // sede neutral (Copa Argentina y finales): el escudo del centro es el del dueño del estadio, no el del local administrativo
 r.order.forEach(p=>{r.pl[p].ready=!!r.pl[p].bot;r.pl[p].skip=false;fixSus(r.pl[p])});r.phase='cer';r.min=0;r.t=9/* ceremonia: 8,5 s de animación (index.html, ceremony) */;if(r.offline)botTune(r,0)}
function maybeStart(r){if(r.order.length==r.cfg.n&&r.order.every(p=>r.pl[p].team)){philFill(r);r.order.forEach(p=>r.table[r.pl[p].team]={pj:0,gf:0,ga:0,pts:0,g:0,e:0,p:0});mkFixtures(r);r.part=r.order.filter(p=>!r.pl[p].bot).map(p=>r.pl[p].uid||p);r.partU=[...new Set(r.order.filter(p=>!r.pl[p].bot&&r.pl[p].uid).map(p=>String(r.pl[p].uid)))];r.phase='pre';r.t=120}}
function begin1(r){r.phase='m1';r.adC={};r.t=0;r.ad=0;r.sx=0;r.stp=false;r.hb=2;r.ms.forEach(m=>{m.h0=[0,0,0,0]});r.order.forEach(p=>{const P=r.pl[p];P.skip=false;if(P.tac)P.base=cl(P.tac)});hostIni(r)}
// Nota del equipo en el partido (public/dt.js) y su acumulado del torneo: r.dn[club]=[partidos, suma de notas ×10, mejor nota ×10]. Va por club, así quien reemplaza a otro hereda el recorrido.
const fzXI=(r,P)=>{const sq=sqOf(r,P.team),v=((P.tac&&P.tac.xi)||[]).filter(i=>sq[i]).map(i=>+sq[i].r||60);return v.length?v.reduce((a,b)=>a+b,0)/v.length:60};
function notaDe(r,m,s){const P=r.pl[s?m.b:m.a],O=r.pl[s?m.a:m.b];if(!P||!P.team||!P.tac||!O||!O.team||!O.tac)return null;const pr=(m.pr&&m.pr[s])||{},on=new Set([...(P.tac.xi||[]),...((m.used&&m.used[s])||[]),...((m.subIn&&m.subIn[s])||[])]),v=[...on].map(i=>pr[i]??6),w=m.ga==m.gb?psoWin(r,P.team,O.team):null;
 return DTP.nota({gf:s?m.gb:m.ga,gc:s?m.ga:m.gb,pen:w?(w==P.team?1:-1):0,dif:fzXI(r,O)-fzXI(r,P),jug:v.reduce((a,b)=>a+b,0)/(v.length||1)})}
// La nota queda fija la primera vez que se pide con el partido terminado: después cambian la formación, las lesiones o las suspensiones.
const notaFin=(r,m,s)=>(m.nt||(m.nt=[notaDe(r,m,0),notaDe(r,m,1)]))[s];
const anotaDT=(r,m)=>[0,1].forEach(s=>{const x=notaFin(r,m,s),t=(r.pl[s?m.b:m.a]||{}).team;if(x==null||!t)return;const q=Math.round(x*10),e=(r.dn=r.dn||{})[t]||(r.dn[t]=[0,0,0]);e[0]++;e[1]+=q;e[2]=Math.max(e[2],q)});
// Lo que se guarda del torneo para los puntos y el nivel de DT: notas (si el torneo empezó antes de que existieran, se completa con el promedio) y lo que se esperaba del club.
function dtDe(r,t){const e=(r.dn||{})[t],tp=Math.max((r.ptp||{})[t]||0,e?e[0]:0),P=r.order.map(p=>r.pl[p]).filter(q=>q&&q.team&&TM[q.team]),yo=P.find(q=>q.team==t);
 return{dtn:e?tp:null,dts:e?Math.round(e[1]*tp/e[0])/10:null,dtm:e?e[2]/10:null,dte:yo?Math.round(1000*DTP.esperado(fzXI(r,yo),P.filter(q=>q!==yo).map(q=>fzXI(r,q))))/1000:null}}
const tally=(r,m)=>{r.sc=r.sc||{};anotaDT(r,m);played(r,m);[0,1].forEach(s=>{const t=r.pl[s?m.b:m.a].team,sq=squad(t);[['g',m.pg[s]],['a',m.pas[s]]].forEach(([k,o])=>Object.keys(o||{}).forEach(i=>{if(!o[i]||!sq[i])return;const e=r.sc[t+':'+i]||(r.sc[t+':'+i]={t,n:sq[i].n,g:0,a:0});e[k]+=o[i]}))})},
 topSc=(r,k,o)=>Object.values(r.sc||{}).filter(e=>e[k]>0).sort((x,y)=>y[k]-x[k]||y[o]-x[o]||x.n.localeCompare(y.n)).slice(0,10).map(e=>({t:e.t,n:e.n,v:e[k]}));
// Premios del torneo: r.pst["club:i"]=[pj, suma de notas ×10, goles recibidos, vallas invictas] (los dos últimos solo del arquero titular) y r.ptp[club]=partidos del club (r.ps es la tanda de penales). Compacto: va en el estado que guarda el servidor.
const played=(r,m)=>{const ps=r.pst||(r.pst={}),tp=r.ptp||(r.ptp={});[0,1].forEach(s=>{const P=r.pl[s?m.b:m.a];if(!P||!P.team||!P.tac)return;const t=P.team,sq=squad(t),xi=P.tac.xi||[],pr=(m.pr&&m.pr[s])||{},rec=s?m.ga:m.gb,on=new Set([...xi,...(m.used?[...m.used[s]]:[]),...(m.subIn?[...m.subIn[s]]:[])]);tp[t]=(tp[t]||0)+1;
 on.forEach(i=>{if(!sq[i])return;const k=t+':'+i,e=ps[k]||(ps[k]=[0,0]);e[0]++;e[1]+=Math.round((pr[i]??6)*10);if(i===xi[0]&&sq[i].p=='POR'){e[2]=(e[2]||0)+rec;e[3]=(e[3]||0)+(rec?0:1)}})})};
// Reglas (determinista, sin azar). La participación se mide contra el club que MÁS partidos jugó (mx), no contra el propio: en una copa, el que quedó eliminado en el primer partido no compite. mejor jugador (no arquero) = mejor nota promedio respecto de su posición con ≥50 % de mx (desempate: goles+asistencias, después nombre); arquero = menos goles recibidos por partido con ≥50 % de mx (desempate: vallas invictas, después partidos); revelación = mejor nota respecto de su posición entre los de 21 años o menos con edad conocida y ≥30 %. En los tres, el promedio pesa por participación: se le suman mx/2 partidos «normales», así 5 partidos muy buenos valen más que 2; DT = el campeón, salvo que fuera el favorito en una liga: entonces el que más puestos ganó respecto de lo esperado por la fuerza del plantel.
function awards(r){const ps=r.pst||{},tp=r.ptp||{},L=[];Object.entries(ps).forEach(([k,e])=>{const c=k.lastIndexOf(':'),t=k.slice(0,c),i=+k.slice(c+1),x=squad(t)[i];if(!x)return;const sc=(r.sc||{})[k]||{};L.push({t,i,n:x.n,p:x.p,age:x.age,pj:e[0],nota:e[1]/e[0]/10,ga:(sc.g||0)+(sc.a||0),gr:e[2],vi:e[3]||0})});const mx=Math.max(1,...Object.values(tp),...L.map(x=>x.pj)),K=mx/2;
 {const pm={};L.forEach(x=>{const q=pm[x.p]||(pm[x.p]=[0,0]);q[0]+=x.nota*x.pj;q[1]+=x.pj});L.forEach(x=>{const d=x.nota-pm[x.p][0]/pm[x.p][1];x.rel=Math.round((d>0?d*x.pj/(x.pj+K):d)*1000)/1000})}   // las notas de cada posición tienen otra escala (el arquero suma por atajadas): se compara contra el promedio de su posición
 const by=(a,b)=>a.n.localeCompare(b.n),r1=x=>Math.round(x*100)/100,top=(arr,cmp)=>arr.slice().sort((a,b)=>cmp(a,b)||by(a,b))[0],out=[],
  card=(k,x,v)=>x&&out.push({k,t:x.t,n:x.n,v}),gs=topSc(r,'g','a')[0],as=topSc(r,'a','g')[0];
 {const x=top(L.filter(x=>x.p!='POR'&&x.pj*2>=mx),(a,b)=>b.rel-a.rel||b.ga-a.ga);card('mvp',x,x&&{nota:r1(x.nota),pj:x.pj})}
 if(gs)out.push({k:'gol',t:gs.t,n:gs.n,v:gs.v});if(as)out.push({k:'asi',t:as.t,n:as.n,v:as.v});
 {const A=L.filter(x=>x.gr!=null),md=A.reduce((s,x)=>s+x.gr,0)/Math.max(1,A.reduce((s,x)=>s+x.pj,0)),q=x=>Math.round((x.gr+K*md)/(x.pj+K)*1e6),x=top(A.filter(x=>x.pj*2>=mx),(a,b)=>q(a)-q(b)||b.vi-a.vi||b.pj-a.pj);card('arq',x,x&&{gr:x.gr,pj:x.pj,vi:x.vi})}
 {const x=top(L.filter(x=>Number.isFinite(x.age)&&x.age<=21&&x.pj*10>=mx*3),(a,b)=>b.rel-a.rel||b.ga-a.ga);card('rev',x,x&&{nota:r1(x.nota),age:x.age})}
 if(r.champ){let t=r.champ,v=null;if(r.cfg.fmt!='copa'&&r.table&&Object.keys(r.table).length>2){const ids=Object.keys(r.table),adj=r.cfg.teamAdj,exp={};ids.slice().sort((a,b)=>preNum(b,adj)-preNum(a,adj)||a.localeCompare(b)).forEach((id,j)=>exp[id]=j+1);const rk=rankOf(r);if(exp[r.champ]==1){const g=ids.map(id=>({id,d:exp[id]-rk[id]})).sort((a,b)=>b.d-a.d||rk[a.id]-rk[b.id])[0];if(g&&g.d>0){t=g.id;v={pos:rk[t],esp:exp[t]}}}}
  const P=r.order.map(p=>r.pl[p]).find(P=>P&&!P.bot&&P.team==t);out.push({k:'dt',t,n:P?P.name:null,v})}
 return out}
// Resumen chico de cada partido (fixture: carta al tocarlo): estadísticas, xG, offsides e incidentes [minuto, lado, tipo, nombre, asistencia]. Tipo: g gol, p penal, og en contra, y amarilla, r roja.
const mdet=(r,m)=>{const ev=[];(m.gev||[]).forEach(e=>{if(!e||e.x!='g'||e.k=='pso')return;const as=!e.og&&e.ai!=null&&e.ai>=0?(nm(r,m,e.t?1:0,e.ai)||''):'';ev.push([e.m|0,e.t?1:0,e.og?'og':e.k=='pen'?'p':'g',e.n||'',as])});(m.cl||[]).forEach(c=>ev.push([c[0]|0,c[1]?1:0,c[3],c[2]||'','']));ev.sort((x,y)=>x[0]-y[0]);return{st:(m.st||[[],[]]).map(x=>x.slice(0,8)),xg:(m.xg||[0,0]).map(x=>Math.round(x*100)/100),of:m.of?[m.of[0]|0,m.of[1]|0]:[0,0],ev}};
// Titulares de prensa (tono pasional, sin insultos ni estadios). titCode: situación del partido desde el marcador y los goles de mdet ([min, lado que suma, tipo, nombre, asist.]; un gol en contra suma para el rival del que lo hace). Prioridad: r remontada · f<min> gol decisivo desde el 85' · g goleada (3+) · p penales · c 0-0 · e empate · v gana el visitante · l gana el local.
function titCode(ga,gb,pen,ev){const d=(ga|0)-(gb|0),w=d>0?0:d<0?1:-1,gl=(ev||[]).filter(e=>e&&(e[2]=='g'||e[2]=='p'||e[2]=='og')).sort((x,y)=>x[0]-y[0]),sc=[0,0];let atras=false,prev=null;
 gl.forEach(e=>{prev=[sc[0],sc[1]];sc[e[1]?1:0]++;if(w>=0&&sc[1-w]>sc[w])atras=true});const fiel=gl.length==(ga|0)+(gb|0)&&sc[0]==(ga|0)&&sc[1]==(gb|0),last=gl[gl.length-1];
 if(fiel&&w>=0&&atras)return'r';
 if(fiel&&last&&last[0]>=85&&prev&&(w>=0?(last[1]?1:0)==w&&prev[0]==prev[1]:prev[0]!=prev[1]))return'f'+Math.min(130,last[0]|0);
 if(Math.abs(d)>=3)return'g';if(pen)return'p';if(!(ga|0)&&!(gb|0))return'c';if(!d)return'e';return w?'v':'l'}
const TIT={r:['¡Qué remontada! {G} estaba abajo y se lo dio vuelta a {P}: {S}','{G}, de atrás y con el corazón: lo dio vuelta ante {P} ({S})','Partido para el recuerdo: {G} se levantó y le ganó {S} a {P}','{G} no bajó los brazos nunca y dio vuelta el partido contra {P}'],
 f:['¡Sobre la hora! {G} le ganó {S} a {P} con un gol al {M}\'','Agónico: {G} lo gritó al {M}\' y se quedó con todo ante {P}','{G} lo ganó en el final: grito al {M}\' para el {S} ante {P}'],
 fe:['¡Lo empató sobre la hora! {X} lo igualó al {M}\' ante {Y} ({S})','Al {M}\', cuando no quedaba nada: {X} igualó con {Y}','Empate agónico entre {A} y {B}: el {S} llegó al {M}\''],
 g:['¡Baile! {G} goleó {S} a {P}','{G} le pasó por encima a {P}: {S} y fiesta','Paliza de {G}: {S} ante un {P} que nunca encontró respuestas','Noche soñada para {G}, que aplastó {S} a {P}'],
 p:['¡Infarto! {G} se lo llevó por penales ante {P}','Desde los doce pasos: {G} venció a {P} en los penales','{G} tuvo la serenidad en los penales y dejó en el camino a {P}'],
 c:['Mucho roce y pocas emociones: {A} y {B} no se sacaron diferencias','Cero a cero entre {A} y {B}: los arcos quedaron en deuda','Pierna fuerte y nada de gol: {A} y {B} igualaron sin goles'],
 e:['Igualdad: {A} y {B} empataron {S}','Ida y vuelta entre {A} y {B}, que se repartieron todo ({S})','{A} y {B} no se sacaron ventaja en un {S} entretenido'],
 v:['¡Golpe de visitante! {G} ganó {S} en casa de {P}','{G} fue de visita y se trajo la victoria ante {P} ({S})','Triunfazo de {G}, que silenció a la gente de {P}: {S}'],
 l:['{G} hizo valer la localía y le ganó {S} a {P}','Con su gente, {G} venció {S} a {P}','{G} cumplió en casa: {S} ante {P}','Fiesta en casa: {G} se impuso {S} a {P}'],
 kw:['¡{G} se quedó con el {N}! Le ganó {S} a {P}','El {N} es de {G}: {S} ante {P} y fiesta en las tribunas','{G} ganó el {N} y se ganó el derecho a cargar: {S} a {P}','Clásico con dueño: {G} le ganó el {N} a {P} ({S})'],
 kr:['¡{G} lo dio vuelta y se quedó con el {N}! {S} a {P}','Remontada en el {N}: {G} estaba abajo y le ganó {S} a {P}'],
 kf:['¡Sobre la hora! {G} ganó el {N} con un grito al {M}\'','El {N} se definió al {M}\': {G} le ganó {S} a {P}'],
 kp:['¡{G} ganó el {N} por penales ante {P}!','El {N} se definió desde los doce pasos y fue para {G}'],
 pw:['Se jugaba con pica y ganó {G}: {S} a {P}','Partido con pica: {G} le ganó {S} a {P} y ya tiene para cargar','Hubo pica y fue para {G}, que venció {S} a {P}'],
 pe:['Partido con pica y sin ganador: {A} y {B} igualaron {S}','Había pica, pero nadie la ganó: {S} entre {A} y {B}'],
 ke:['El {N} quedó sin dueño: {A} y {B} igualaron {S}','Tablas en el {N}: {A} y {B} empataron {S}','Nadie se llevó el {N}: {S} entre {A} y {B}']},
 TPRI={k:-1,r:0,f:1,g:2,p:3,v:4,l:5,e:6,c:7},thash=s=>{let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h};
// x=[a,b,ga,gb,pen,code] (como v.fh); k=índice de la fecha (elige la variante: igual para toda la sala); usados: plantillas ya usadas en la fecha
function titText(x,k,usados){const[a,b,ga,gb,pen]=x,code=String(x[5]||titCode(ga,gb,pen,null)),t=code[0],mn=code.slice(1),N=id=>TM[id]?TM[id].name:String(id||''),d=(ga|0)-(gb|0);
 let G=a,P=b;if(d<0||(t=='p'&&pen==b)){G=b;P=a}   // pen = id del club que ganó la tanda
 const nv=CL.nivel(a,b),cl=nv=='c'?CL.clasico(a,b):null,key=cl?(!d&&t!='p'?'ke':t=='r'||t=='p'?'k'+t:t=='f'?'kf':'kw'):nv=='p'&&d&&t!='p'?'pw':nv=='p'&&!d&&t!='p'?'pe':t=='f'&&!d?'fe':t,L=TIT[key]||TIT.e;let i=thash(a+'|'+b+'|'+k)%L.length;if(usados){for(let n=0;n<L.length&&usados.has(key+i);n++)i=(i+1)%L.length;usados.add(key+i)}
 const hi=Math.max(ga|0,gb|0),lo=Math.min(ga|0,gb|0),X=d?G:null;
 return L[i].replace(/\{G\}/g,N(G)).replace(/\{P\}/g,N(P)).replace(/\{A\}/g,N(a)).replace(/\{B\}/g,N(b)).replace(/\{S\}/g,hi+'-'+lo).replace(/\{M\}/g,mn).replace(/\{X\}/g,N(X||a)).replace(/\{Y\}/g,N(X?(X==a?b:a):b)).replace(/\{N\}/g,clName(cl))}
// nombre del clásico para escribir «el {N}»: «El Clásico» → «Clásico»; sin nombre propio → «clásico»
function clName(cl){const n=cl&&cl.n;return n?n.replace(/^El /,''):'clásico'}
// titulares de una fecha (filas de v.fh), del más importante al menos: [{i, t}]. El mismo partido siempre da el mismo texto.
function titRound(rd,k){const u=new Set();return(rd||[]).map((x,i)=>({x,i,c:String(x[5]||titCode(x[2],x[3],x[4],null)),k:{c:-2,p:-1}[CL.nivel(x[0],x[1])]||0})).sort((p,q)=>p.k-q.k||TPRI[p.c[0]]-TPRI[q.c[0]]||Math.abs(q.x[2]-q.x[3])-Math.abs(p.x[2]-p.x[3])||p.i-q.i).map(o=>({i:o.i,t:titText([...o.x.slice(0,5),o.c],k,u)}))}
function endRound(r){if((r.cfg.fmt=='copa'||uyFinalRound(r)||regDos(r).length)&&!r.psoOK){const need=psoNeed(r);if(need.length){startPso(r,need);return}}
 if(CFG.onRound)try{CFG.onRound(r,(r.ms||[]).filter(m=>!(r.pl[m.a]||{}).bot||!(r.pl[m.b]||{}).bot).length)}catch(e){}   // métricas del servidor: partidos con al menos una persona
 (r.ms||[]).forEach(m=>{m.mj=[0,1].map(s=>{const P=r.pl[s?m.b:m.a],o={};if(P&&P.team&&P.tac)squad(P.team).forEach((_,i)=>{const j=minJug(m,s,i,P.tac.xi,90);if(j>0)o[i]=j});return o})});developRound(r);r.order.forEach(p=>{const P=r.pl[p];if(P.base){P.tac=P.bot&&!P.base.auto?{...P.base,auto:1}:P.base;P.base=null}});/* también la IA: antes el suplente que entraba le quedaba de titular para siempre */   // lo que cambiaste durante el partido no queda para los siguientes
 const res=[];if(r.cfg.fmt!='copa')r.prevRank=rankOf(r);r.ms.forEach(m=>{const A=r.pl[m.a].team,B=r.pl[m.b].team;let pen=(uyFinalRound(r)&&m.ga==m.gb)||(r.cfg.reg&&r.cfg.fmt=='grupos')?(psoWin(r,A,B)||''):'';
 if(r.cfg.fmt=='copa'||(r.cfg.uy&&r.round==uyFin(r))||(r.cfg.uy2&&r.round==UY2F)){}else{const s=r.table;[[A,m.ga,m.gb],[B,m.gb,m.ga]].forEach(([t,f,c])=>{const q=s[t];q.pj++;q.gf+=f;q.ga+=c;q.pts+=f>c?3:f==c?1:0;q.g+=+(f>c);q.e+=+(f==c);q.p+=+(f<c)})}
 res.push({a:A,b:B,ga:m.ga,gb:m.gb,pen,d:mdet(r,m)});tally(r,m);r.pl[m.a].sus=[...m.off[0]];r.pl[m.b].sus=[...m.off[1]];[0,1].forEach(s=>{const P=r.pl[s?m.b:m.a];if(!P)return;P.inj=P.inj||{};Object.keys(P.inj).forEach(k=>{if(--P.inj[k]<=0)delete P.inj[k]});((m.injd||[[],[]])[s]).forEach(([i,g])=>{P.inj[i]=g});P.ft=P.ft||{};const psq=P.team?squad(P.team):[],mj=(m.mj&&m.mj[s])||{};P.gp={};psq.forEach((x,i)=>{const g=gasto90(x,P.tac)*(mj[i]||0)/90;if(g>0)P.gp[i]=Math.round(g*10)/10;P.ft[i]=Math.round(clamp(((P.ft[i]||0)+g)*(1-FT_REC),0,100))});P.fk=psq.map(x=>x.uid||x.n)})});(r.byes||[]).forEach(p=>{const P=r.pl[p];if(P&&P.ft)for(const k in P.ft)P.ft[k]=Math.round(P.ft[k]*(1-FT_REC))});r.order.forEach(p=>fixSus(r.pl[p]));r.res=res;r.ms=[];(r.hist=r.hist||[]).push(res);r.round++;
 if(r.cfg.seg){let c=0;if(r.cfg.seg.some(x=>(c+=x)==r.round))(r.segT=r.segT||[]).push(JSON.parse(JSON.stringify(r.table)))}
 if(r.cfg.uy||r.cfg.uy2){uyStep(r,res);if(r.psoOK){r.psoItems=null;r.psoOK=false;r.pw=null}}
 if(r.cfg.fmt=='copa'){const fin=koResolve(r,res);r.psoItems=null;r.psoOK=false;r.pw=null;if(fin&&r.cfg.prv){prvFin(r);return}if(fin){r.phase='end';r.champ=r.alive[0];regTitle(r);recCareer(r);return}}
 else if(r.cfg.fmt=='grupos'&&r.cfg.reg&&r.round>=r.total){r.psoItems=null;r.psoOK=false;r.pw=null;regLlave(r);return}
 else if(r.cfg.fmt=='grupos'&&r.round>=r.total){r.cfg.displayFmt='grupos';r.cfg.fmt='copa';r.seedOrder=r.cfg.l3?l3Seed(r):grpSeed(r);r.alive=r.seedOrder.slice();r.rd=0;r.leg=0;r.round=0;koBuild(r);koLobby(r);return}
 else if(r.cfg.fmt=='mixto'&&r.round>=r.total){const ranked=Object.entries(r.table).map(([id,q])=>({id,...q})).sort(cmpT),q=Math.max(2,Math.min(ranked.length,r.cfg.playoff||4));r.cfg.displayFmt='mixto';r.cfg.fmt='copa';r.seedOrder=bracketOrd(ranked.slice(0,q).map(x=>x.id));r.alive=r.seedOrder.slice();r.rd=0;r.leg=0;r.round=0;koBuild(r);koLobby(r);return}
 else if(r.round>=r.total){r.phase='end';{const mt=(r.order.map(p=>r.pl[p]).find(P=>!P.bot)||{}).team,zz=r.cfg.zone&&r.cfg.zones&&(r.cfg.zones.find(a=>a.includes(mt))||r.cfg.zones[0]);r.champ=Object.entries(r.table).filter(([id])=>!zz||zz.includes(id)).map(([id,q])=>({id,...q})).sort(cmpT)[0].id;if(r.cfg.uy&&r.segT&&r.segT[1])r.champ=uyEnd(r)}regTitle(r);recCareer(r);return}
 r.phase='lobby';r.t=r.cfg.fmt=='copa'&&r.alive&&r.order.every(p=>r.pl[p].bot||!r.alive.includes(r.pl[p].team))?6:r.offline?60:30;r.ms=[];r.order.forEach(p=>r.pl[p].ready=!!r.pl[p].bot);applyClaims(r)}
// Equipo de la fecha: más goles; si empatan, mejor diferencia; si siguen igualados, mejores estadísticas (posesión, remates, a puerta, córners, menos faltas y tarjetas)
const cmpT=(a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||b.g-a.g;
const rankOf=r=>{const o={};Object.entries(r.table).map(([id,q])=>({id,...q})).sort(cmpT).forEach((q,i)=>o[q.id]=i+1);return o};
function awardOf(r){let best=null;r.ms.forEach(m=>[0,1].forEach(s=>{const o=1-s,gf=s?m.gb:m.ga,ga=s?m.ga:m.gb,st=m.st[s],tot=(m.st[0][0]+m.st[1][0])||1,comp=st[0]/tot*40+st[1]*1.2+st[2]*2+st[3]*.5-st[4]*.2-st[5]*.5-st[6]*3+rnd()*.01,sc=[gf,gf-ga,comp];
  if(!best||sc[0]>best.sc[0]||(sc[0]==best.sc[0]&&(sc[1]>best.sc[1]||(sc[1]==best.sc[1]&&sc[2]>best.sc[2]))))best={sc,team:r.pl[s?m.b:m.a].team,rival:r.pl[o?m.b:m.a].team,gf,ga}}));
 if(best){r.award={team:best.team,rival:best.rival,gf:best.gf,ga:best.ga};r.aw=r.aw||{};r.aw[best.team]=(r.aw[best.team]||0)+1}}
// Los partidos en los que juega una persona mandan: cuando todos terminaron el tiempo, el resto (bots/espectados) se pone al día a ritmo acelerado (4 min por tick, sin esperar repeticiones) para no hacer esperar a nadie.
function catchUp(r,half){const hum=r.ms.filter(m=>[m.a,m.b].some(p=>r.pl[p]&&!r.pl[p].bot));if(!hum.length||!hum.every(m=>half==1?m.halfDone:m.finished))return;r.ms.forEach(m=>{if(hum.includes(m))return;for(let i=0;i<4&&!(m.finished||m.halfDone);i++)advanceMatch(r,m,half,true)})}
// Alargue (mano a mano al azar): pausa y tiempo de 15. Lo que no cambia de un tiempo a otro (tarjetas, cambios, cansancio, goles) sigue igual.
const xtNeed=r=>!!(r.cfg.mm&&r.ext&&(r.ms||[]).length&&r.ms.some(m=>m.ga==m.gb));
function startExtra(r,h){r.phase=h==3?'x1':'x2';r.xt=h;r.t=0;r.min=HBASE[h];r.ad=0;r.sx=0;r.stp=false;r.hb=2;r.ms.forEach(m=>{m.h0=hcnt(m);m.halfDone=false;m.finished=false;m.limit=0;m.clock=HBASE[h];m.acc=0;m.replayHold=0;m.busyGrace=2;m.finishWait=0;m.evs=[]});hostIni(r)}
function startSecondHalf(r){r.phase='m2';r.t=0;r.min=45;r.ad=0;r.sx=0;r.stp=false;r.hb=2;(r.ms||[]).forEach(m=>{m.halfDone=false;m.finished=false;m.limit=0;m.clock=45;m.acc=0;m.replayHold=0;m.busyGrace=2;m.finishWait=0;m.evs=[]});hostIni(r)}
// SRV-06: un error en el reloj de una sala queda aislado en esa sala. Se registra con su pila; a los 3 errores seguidos se
// detiene solo esa sala (los demás siguen) y sus jugadores ven el aviso en lugar de un estado inconsistente.
function safeTick(r){try{tick(r);r.tkErr=0}catch(e){r.tkErr=(r.tkErr||0)+1;console.error('sala '+r.code+': error en el reloj ('+r.tkErr+'/3)',e&&e.stack||e);if(r.tkErr>=3){clearInterval(r.timer);r.timer=null;r.broken=String(e&&e.message||e).slice(0,200);try{push(r)}catch(x){}}}}
function tick(r){setMix(!!(r.cfg&&r.cfg.mix)||r.offline===false);if(r.paused)return;fitSpd(r);abandonTick(r);if(r.pub){if(r.closed)return pubClosedTick(r);if(r.phase=='pick'){pubTick(r);if(r.closed)return pubClosedTick(r);return push(r)}}if(r.rand&&RLIVE.includes(r.phase))return randTick(r);if(r.mm){if(r.closed)return pubClosedTick(r);if(manoTick(r))return}if(r.phase=='pre'){r.t-=tkS(r);if(r.t<=0)startRound(r)}else if(r.phase=='cer'){r.t-=tkS(r);if(r.t<=0)begin1(r)}else if(HPH[r.phase]){const half=HPH[r.phase];if(r.hb>0)r.hb--;r.ms.forEach(m=>{m.bx=(m.bx||0)+(CFG.fastWaits?1:rit2d(r)&&!m.headless?CFG.sps/CFG.spmO*tkN(r):CFG.base);while(m.bx>=.999){m.bx-=1;advanceMatch(r,m,half)}});/* Los demás partidos siguen su ritmo normal para que puedan espectarse. */r.min=Math.max(0,...r.ms.map(m=>m.clock||0));if(half==1&&r.ms.length&&r.ms.every(m=>m.halfDone)){r.phase='ht';r.min=45;r.t=10;/* vestuario ~2 s + cartel ~7 s: siempre dura lo mismo */r.order.forEach(p=>r.pl[p].skip=false);if(r.offline)botTune(r,1)}else if(half==3&&r.ms.length&&r.ms.every(m=>m.halfDone)){r.phase='xh';r.xn=4;r.min=105;r.t=CFG.mmXh}else if(half==2&&r.ms.length&&r.ms.every(m=>m.finished)&&xtNeed(r)){r.phase='xh';r.xn=3;r.min=90;r.t=CFG.mmXh}else if((half==2||half==4)&&r.ms.length&&r.ms.every(m=>m.finished)){r.phase='fin';r.min=Math.max(...r.ms.map(m=>m.clock||90));r.t=r.offline?6:8/* salida al vestuario y cartel final */}}
  
 
 else if(r.phase=='fin'){r.t-=tkS(r);if(r.t<=0||(r.offline&&r.skipEnd)){awardOf(r);if(r.offline&&r.skipEnd)endRound(r);else{r.phase='awd';r.t=3}}}else if(r.phase=='awd'){r.t-=tkS(r);if(r.t<=0)endRound(r)}else if(r.phase=='ht'){r.t-=tkS(r);if(r.t<=0)startSecondHalf(r)}else if(r.phase=='xh'){r.t-=tkS(r);if(r.t<=0)startExtra(r,r.xn||3)}else if(r.phase=='lobby'){r.t-=tkS(r);if(r.t<=0)startRound(r)}else if(r.phase=='psel'){r.t-=tkS(r);if(r.t<=0){r.ps.items.forEach(it=>{it.ok=[true,true]});startShoot(r)}}
 else if(r.phase=='pso'){const ps=r.ps,hi=ps.items.filter(it=>psoHum(r,it));if(hi.length&&hi.every(it=>!psoOpen(r,it))&&ps.items.some(it=>psoOpen(r,it)))psoRest(r);const mx=Math.max(...ps.items.map(it=>it.fin?it.kicks.length:1e9));
  if(ps.step<mx){const asked=ps.items.some(it=>it.pend||it.kicks.length>ps.step);if(asked){if(psoGo(r)){r.hold=0;ps.step++;r.pt=CFG.fastWaits?0:2}}else if(r.pt>0)r.pt--;else if(!CFG.fastWaits&&(r.hold=(r.hold||0)+1)<=30&&r.order.some(p=>isBusy(r.pl[p],1))){}else if(psoGo(r)){r.hold=0;ps.step++;r.pt=CFG.fastWaits?0:2}}
  else{if(ps.end==null)ps.end=CFG.fastWaits?1:6;const bz=!CFG.fastWaits&&r.order.some(p=>isBusy(r.pl[p],1))&&(r.hold=(r.hold||0)+1)<=60;if(!bz){ps.end-=tkS(r);if(ps.end<=0)finishPso(r)}}}
 else return;push(r)}
function nextOf(r,team){if(r.phase=='pick'||r.phase=='end')return null;const pr=r.cfg.fmt=='copa'?copaPairs(r):r.fx&&r.fx[r.round],p=pr&&pr.find(x=>x.includes(team));return p?(p[0]&&p[1]?{o:p[0]==team?p[1]:p[0],h:p[0]==team}:{o:null}):null}
// Estadísticas de los jugadores de un club en la sala (para los ídolos de la carrera): partidos de r.pst, goles y asistencias de r.sc.
function meStats(r,t){const sq=squad(t),o=[];Object.entries(r.pst||{}).forEach(([k,e])=>{const j=k.lastIndexOf(':');if(k.slice(0,j)!=t)return;const i=+k.slice(j+1),x=(r.sc||{})[k]||{};if(sq[i])o.push({n:sq[i].n,pj:e[0]||0,g:x.g||0,a:x.a||0})});return o}
function calOf(r,team){const c=[],H=r.hist||[],sc=(x,h)=>(h?x.ga:x.gb)+'-'+(h?x.gb:x.ga);
 if(r.cfg.fmt!='copa'){(r.fx||[]).forEach((pr,i)=>{const p=pr.find(x=>x.includes(team));if(!p)return;const h=p[0]==team,x=H[i]&&H[i].find(q=>q.a==p[0]&&q.b==p[1]);c.push({r:i+1,o:h?p[1]:p[0],h,s:x?sc(x,h):null})})}
 else H.forEach((hs,i)=>{const x=hs.find(q=>q.a==team||q.b==team);if(x){const h=x.a==team;c.push({r:i+1,o:h?x.b:x.a,h,s:sc(x,h)+(x.pen?(x.pen==team?' (ganó x pen.)':' (perdió x pen.)'):'')})}});return c}
const hx=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),cd=(a,b)=>{const x=hx(a),y=hx(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])},lmn=c=>{const x=hx(c);return(.299*x[0]+.587*x[1]+.114*x[2])/255};
const kitsOf=(A,B)=>{const ka=[A.tac.k1,A.tac.k2];let kb=[B.tac.k1,B.tac.k2];if(cd(ka[0],kb[0])<110){kb=[B.tac.k2,B.tac.k1];if(cd(ka[0],kb[0])<110)kb=[lmn(ka[0])>.55?'#1b1b1b':'#f4f4f4',B.tac.k1]}return[ka,kb]};   // camiseta alternativa para el visitante
const DORS=[1,12,2,3,4,5,13,15,6,8,10,14,16,20,9,7,11,19];
const pInfo=(m,s,P)=>{const tc=P.tac;return{x:tc.xi.slice(),n:tc.xi.slice(),y:tc.xi.map((i,k)=>m.yc[s][i]>0&&!m.off[s].has(i)?k:-1).filter(k=>k>=0),g:tc.xi.map(i=>m.pg[s][i]||0),a:tc.xi.map(i=>m.pas[s][i]||0),c:tc.xi.indexOf(tc.cap),ft:tc.xi.map(i=>(P.ft&&P.ft[i])||0)}};
const offKs=(m,s,P)=>P.tac.xi.map((i,k)=>m.off[s].has(i)?k:-1).filter(k=>k>=0);
function mdView(r,pid){const q=r.pl[pid]&&r.pl[pid].md;if(!q)return null;let x=null;if(q.k<0){const m=(r.ms||[])[q.i];if(m&&m.finished&&r.pl[m.a]&&r.pl[m.b])x={a:r.pl[m.a].team,b:r.pl[m.b].team,ga:m.ga,gb:m.gb,pen:'',d:mdet(r,m)}}else x=r.hist&&r.hist[q.k]&&r.hist[q.k][q.i];if(!x)return null;return{k:q.k,i:q.i,a:x.a,b:x.b,ga:x.ga,gb:x.gb,pen:x.pen||'',d:x.d||null}}
function view(r,pid){setMix(!!(r.cfg&&r.cfg.mix)||r.offline===false);const me=r.pl[pid]||(r.spec&&r.spec[pid]?SPECME:undefined),own={};r.order.forEach(p=>{if(r.pl[p].team)own[r.pl[p].team]=r.pl[p].name});
 // al terminar su primer tiempo cada uno pasa al entretiempo sin esperar a los otros partidos (hw); en liga, lo mismo con el final
 const mio=r.offline||r.rand||r.mm?null:(r.ms||[]).find(m=>m.a==pid||m.b==pid),mira=me&&me.sjW,otro=mira&&mio&&mira!=sjK(r,mio)&&r.ms.some(m=>sjK(r,m)==mira),hw=otro?null:mio&&r.phase=='m1'&&mio.halfDone?'ht':mio&&r.phase=='m2'&&mio.finished&&r.cfg.fmt!='copa'&&!r.cfg.uy?'fin':null,vph=hw||r.phase;
 const v={nom:r.nom||undefined,d2:r.d2||'auto',hs:!r.offline&&!r.rand&&!r.mm&&r.order[0]==pid,code:r.code,cl:!!(r.claims||[]).find(c=>c.pid==pid),rq:rView(r,pid),rk:rankInfo(r),pb:pbOf(r),closed:r.mm&&r.closed=='rival'&&r.mm.gone==pid?'vos':r.closed||null,mm:manoView(r,pid),wo:r.wo||undefined,xt:r.xt,xn:r.phase=='xh'?r.xn:undefined,sp:!!(r.spec&&r.spec[pid]&&!r.pl[pid]),ns:Object.keys(r.spec||{}).filter(q=>r.spec[q].cb).length,rm:esMano(r)&&r.phase=='end'?{yo:!!(r.rm&&r.rm[pid]),otro:!!(r.rm&&Object.keys(r.rm).some(p=>p!=pid&&r.rm[p])),fue:!!(r.rmx&&r.rmx!=pid)}:undefined,rmn:r.rmn||0,tit:r.tit||null,ct:r.phase=='end'?(r.tid||r.code+'|'+r.champ):undefined,broken:r.broken||null,cfg:r.cfg,rn:r.cfg.prv&&r.br?(r.cfg.prv.nom[r.rd]||''):r.cfg.fmt=='copa'&&r.alive?(()=>{const k=r.alive.length;return k==2?'Final':k==4?'Semifinales':k==8?'Cuartos de final':k==16?'Octavos de final':(k&(k-1))?(r.cfg.l3?'Playoffs':'Ronda preliminar'):''})():'',elim:!!(me&&isOut(r,me)),ps:psView(r,pid),se:!!r.skipEnd,gs:topSc(r,'g','a'),as:topSc(r,'a','g'),host:!r.mm&&r.order[0]==pid,br:koView(r),segT:r.segT||null,rd:r.rd||0,leg:r.leg||0,needRiv:!!r.needRiv,ho:!r.offline&&!r.mm&&r.order[0]===pid,fr:(!r.offline&&r.phase=='pick'&&r.order[0]===pid)?poolOf(r).map(t=>t.id).filter(id=>!r.order.some(q=>r.pl[q].team==id)):undefined,spd:r.spd||1,smax:r.offline?undefined:spdMax(r),hw:hw?1:undefined,phase:vph,round:r.round,total:r.total,t:Math.ceil(r.t),min:r.min,own,champ:r.champ,res:r.res,byes:r.byes,prev:r.prevRank||null,award:r.award||null,aw:r.aw||{},pz:r.phase=='end'?(r.pz||(r.pz=awards(r))):undefined,
 table:Object.entries(r.table).map(([id,q])=>({id,...q})),chat:r.chat.slice(-40).map(c=>({id:c.id,n:c.n,t:c.t,u:c.u.length,d:c.d.length,me:c.pid===pid,my:c.u.includes(pid)?1:c.d.includes(pid)?-1:0})),
 ms:(r.ms||[]).map(m=>{const A=r.pl[m.a],B=r.pl[m.b],kt=kitsOf(A,B),hh=r.xt||(['m2','fin','xh'].includes(r.phase)?2:1);for(const e of [...(m.evs||[]),...(m.gev||[]),...(m.gl||[])])if(e&&e.h==null)e.h=hh;   /* cada jugada lleva su tiempo: el 1.º puede terminar en 45+3 y el 2.º arranca en 45, el relato no los mezcla */return{a:A.team,b:B.team,pha:A.phil||'equilibrada',phb:B.phil||'equilibrada',min:m.clock||0,ad:m.limit?(m.limit-limB(m.limit)):0,sx:m.limit?(m.limit-limB(m.limit)):0,addMin:r.xt?Math.max(0,(m.clock||0)-HFIN[r.xt]):m.clock>(m.limit>90?90:45)?m.clock-(m.limit>90?90:45):0,finished:!!m.finished,halfDone:!!m.halfDone,hs:!!(m.hosted&&m.sim&&!m.headless),w:m.w,vn:m.vn,ra:[A.tac.k1,A.tac.k2],rb:[B.tac.k1,B.tac.k2],ga:m.ga,gb:m.gb,fa:A.tac.f,fb:B.tac.f,ka:kt[0],kb:kt[1],evs:m.evs,gev:m.gev,pv:m.pv,pend:penView(m,pid),gl:m.gl,ta:[A.tac.st,A.tac.pr,A.tac.wing,A.tac.sal,A.tac.mk,A.tac.ld??1],tb:[B.tac.st,B.tac.pr,B.tac.wing,B.tac.sal,B.tac.mk,B.tac.ld??1],fl:m.fl,of:m.of,xg:m.xg.map(x=>Math.round(x*100)/100),st:m.st.map(x=>[...x]),oa:offKs(m,0,A),ob:offKs(m,1,B),pa:pInfo(m,0,A),pb:pInfo(m,1,B),sj:m.sj?(sjF(r,pid)===m?sjView(r,pid,m):{ep:m.sj.ep}):undefined}}),
 ready:r.order.map(p=>r.pl[p].ready),n:r.order.length,rdy:r.cfg.fmt=='copa'&&r.alive?(o=>[o.filter(p=>r.pl[p].ready).length,o.length])(r.order.filter(p=>!isOut(r,r.pl[p]))):undefined,pr:privRoom(r)?1:0,pls:r.order.map(p=>({bt:r.pl[p].bot?p:undefined,me:p===pid?1:undefined,n:r.pl[p].name,t:r.pl[p].team,b:!!r.pl[p].bot,f:r.mm&&p!==pid&&r.phase=='mmf'&&!r.mm.rev?undefined:r.pl[p].phil||'equilibrada',o:isOut(r,r.pl[p])})),off:!!r.offline,ug:uyStage(r)||undefined,uyd:r.uyD,uyG:r.uyG,uyF:r.uyF,grp:r.grp,prv:r.prv,reg:r.reg,paused:!!r.paused,ad:HPH[r.phase]&&r.min>=HFIN[HPH[r.phase]]?(r.ad||0):0,sx:HPH[r.phase]&&r.min>=HFIN[HPH[r.phase]]?(r.sx||0):0,hx:r.hb>0?0:1,sk:(()=>{const hs=r.order.filter(p=>!r.pl[p].bot&&playing(r,p));return{n:hs.filter(p=>r.pl[p].skip).length,of:hs.length,me:!!(me&&me.skip),pl:!!(me&&playing(r,pid))}})(),fxl:r.cfg.fmt!='copa'&&Array.isArray(r.fx)?r.fx:undefined,fh:(r.hist||[]).map(rd=>rd.map(x=>[x.a,x.b,x.ga,x.gb,x.pen||'',titCode(x.ga,x.gb,x.pen,x.d&&x.d.ev)])),md:mdView(r,pid),nf:(r.phase=='pre'||r.phase=='lobby')?((r.cfg.fmt=='copa'?copaPairs(r):(r.fx&&r.fx[r.round]))||null):null};
 if(me){v.me={st:r.offline&&me.team&&r.phase=='end'?meStats(r,me.team):undefined,team:me.team,ready:me.ready,tac:me.tac,phil:me.phil||'equilibrada',sus:me.sus||[],inj:me.inj||{},ft:me.ft||{}};if(me.team){v.me.devSq=sqOf(r,me.team);v.me.sq=v.me.devSq.map(({at,...q})=>q);v.me.sl=slots(me.tac.f);const mm=(r.ms||[]).find(x=>x.a==pid||x.b==pid);if(mm){const s=mm.a==pid?0:1;v.me.rt=v.me.sq.map((_,i)=>mm.pr[s][i]!==undefined?+mm.pr[s][i].toFixed(1):(me.tac.xi.includes(i)?6:null));v.me.cd=v.me.sq.map((_,i)=>[mm.yc[s][i]||0,mm.off[s].has(i)?1:0]);v.me.sb=mm.sb[s];v.me.used=[...mm.used[s]];/* nota del partido y suma del torneo (con penales por delante, todavía no) */if(['fin','awd'].includes(r.phase)&&!esMano(r)&&!((r.cfg.fmt=='copa'||uyFinalRound(r))&&mm.ga==mm.gb)){const x=notaFin(r,mm,s);if(x!=null)v.me.nota=[x,Math.round((((r.dn||{})[me.team]||[0,0])[1]/10+x)*10)/10]}}if(r.phase=='end'&&!esMano(r)&&!me.bot){const c=r.dtv||(r.dtv={});v.me.dt=c[me.team]||(c[me.team]=recDe(r,pid))}{const s=mm&&mm.a==pid?0:1;v.me.en=v.me.sq.map((_,i)=>Math.round(energia(me,mm,s,i,mm?mm.clock||0:0)))}v.next=nextOf(r,me.team);if(!['cer','m1','ht','m2','xh','x1','x2','fin','awd',...MMPH].includes(r.phase))v.cal=calOf(r,me.team)}if(me.team&&['pre','lobby'].includes(r.phase)){const nx=nextOf(r,me.team),pairs=r.cfg.fmt=='copa'?copaPairs(r):((r.fx&&r.fx[r.round])||[]),pair=pairs.find(x=>x&&x.includes(me.team)),oid=(nx&&nx.o)||(pair&&pair.find(x=>x&&x!==me.team)),op=oid&&byTeam(r,oid);if(op){const tc=op.tac||newTac(oid),sq=sqOf(r,oid),xi=Array.isArray(tc.xi)&&tc.xi.length==11?tc.xi.slice():autoXI(sq,tc.f||0,susOf(op),tc.st);v.preOpp={team:oid,f:tc.f||0,xi,k1:tc.k1||'#ffffff',k2:tc.k2||'#222222',st:tc.st??1,pr:tc.pr??1,wing:tc.wing??1,sal:tc.sal??0,mk:tc.mk??0}}}}return v}
// Fase E: a cada jugador le llega la grabación del 2D del servidor desde lo último que se le mandó (al conectarse, o si avisa que perdió algo, desde el principio del tiempo)
// la grabación completa va para un solo partido por persona: el que está mirando (c.sjW, club|club) o, si no, el suyo; de los demás solo se avisa que existe (ep)
const sjK=(r,m)=>(r.pl[m.a]||{}).team+'|'+(r.pl[m.b]||{}).team;
function sjF(r,pid){const c=r.pl[pid]||(r.spec&&r.spec[pid]);return(c&&c.sjW&&(r.ms||[]).find(m=>m.sj&&sjK(r,m)===c.sjW))||(r.ms||[]).find(m=>m.a==pid||m.b==pid)}
function sjView(r,pid,m){const c=r.pl[pid]||(r.spec&&r.spec[pid]);if(!c)return undefined;if(!c.sjS)hostDef(c,'sjS',{});const J=m.sj,k=m.a+'|'+m.b,st=c.sjS[k],i0=st&&st.ep===J.ep?st.n:0;c.sjS[k]={ep:J.ep,n:J.ops.length};return{ep:J.ep,i0,ops:J.ops.slice(i0)}}
function push(r){r.order.forEach(p=>{const c=r.pl[p];if(c.cb)try{c.cb(view(r,p))}catch(e){}});if(r.spec)for(const p in r.spec){const c=r.spec[p];if(c.cb)try{c.cb(view(r,p))}catch(e){}}}
function addBots(r,div,ids){const free=ids?[...ids].reverse():shuf(div.teams.map(t=>t.id).filter(id=>!r.order.some(p=>r.pl[p].team==id)));
 for(let i=1;r.order.length<r.cfg.n;i++){const id=free.pop(),bp='bot'+i;r.pl[bp]={name:'CPU '+i,team:id,ready:true,tac:{...newTac(id),auto:1},res:null,bot:true};r.order.push(bp)}}
// IA: elige formación, estilo, presión y ataque según el rival; en el entretiempo reacciona al marcador.
function botTune(r,half){r.ms.forEach(m=>[[m.a,m.b,m.ga-m.gb],[m.b,m.a,m.gb-m.ga]].forEach(([p,o,d])=>{const P=r.pl[p],O=r.pl[o];if(!P.bot)return;const t=P.tac,sq=squad(P.team);
 if(!half){const ot=O.tac,os=strength(r,O.team,ot,undefined,O.phil);let best=null;
  for(let f=0;f<FM.length;f++){const c={...t,f,xi:autoXI(sq,f,susOf(P),t.st,sq.map((_,i)=>-.1*((P.ft&&P.ft[i])||0)))},s=strength(r,P.team,c,undefined,P.phil),sc=s.a+s.m+s.d+(FM[f][1]>=5&&os.m>s.m?3:0)+rnd()*2;if(!best||sc>best.sc)best={sc,f,xi:c.xi}}
  if(best.f!=t.f||best.xi.join()!=t.xi.join()){t.f=best.f;t.xi=best.xi;t.cap=t.xi.reduce((q,i)=>sq[i].r>sq[q].r?i:q,t.xi[0]);t.pk=t.xi.reduce((q,i)=>sq[i].p=='DEL'&&(q<0||sq[i].r>sq[q].r)?i:q,-1)}
  const me=strength(r,P.team,t,undefined,P.phil),df=me.a+me.m+me.d-(os.a+os.m+os.d);t.st=df>4?2:df<-4?0:1;t.pr=me.m>os.m?2:1;t.wing=FM[ot.f][0]>=5?0:FM[ot.f][1]>=5?1:rnd()<.5?1:0;t.sal=ot.pr==2?(rnd()<.5?2:1):0;t.mk=rnd()<.5?1:0}
 else if(d<0){t.st=2;t.pr=2}else if(d>=2){t.st=0;t.pr=0}else if(d==1)t.st=1}))}
const SPEC_TTL=30000;
function listen(code,pid,cb){if(cb)reclaim(code,pid);const r=rooms[code],c=r&&(r.pl[pid]||(r.spec&&r.spec[pid]));if(!c||c.ai)return false;if(c.sjS)c.sjS={};if(!r.pl[pid]&&!cb){delete r.spec[pid];return true}c.cb=cb;c.lost=cb?0:Date.now();if(cb)try{cb(view(r,pid))}catch(e){}return true}
// cambia de formación en pleno partido sin cambiar jugadores: reubica a los mismos 11 en las nuevas posiciones
function reslot(sq,f,xi){const sl=slots(f),u=new Set();return sl.map(p=>{let b=-1;xi.forEach(i=>{if(u.has(i))return;const ok=sq[i].p==p;if(b<0||(ok&&sq[b].p!=p)||(ok==(sq[b].p==p)&&sq[i].r>sq[b].r))b=i});u.add(b);return b})}
function act(b){const a=b.a,pid=txt(b.pid,40),name=txt(b.name,16)||'Invitado';if(!pid)return'Falta id';let r=rooms[txt(b.room,12).toLowerCase()];
 if(r&&r.spec&&r.spec[pid]&&!r.pl[pid]&&a!='join')return'Estás mirando esta sala';
 if(a=='create'){const c=Object.assign({},b.cfg&&typeof b.cfg=='object'?b.cfg:{}),isAll=c.div=='all',cus=c.div=='custom'&&!!(b.off&&CFG.offline)&&Array.isArray(c.teams)&&c.teams.length==+c.n&&c.n>=(c.uyx&&c.fmt=='copa'?2:4)&&(c.real?c.n<=40:c.fmt=='copa'?c.n<=64:c.n<=30&&c.n%2==0)&&new Set(c.teams).size==c.teams.length&&c.teams.every(i=>TM[i])&&(['liga1','liga2'].includes(c.fmt)||(c.fmt=='copa'&&([16,32,64].includes(+c.n)||(c.uyc&&+c.n==30)||(c.uyx&&[2,3,4].includes(+c.n))||(c.kr&&+c.n==8)))),cup=cupOf(c.div),intl=cup&&cup.intl?cup:null,_ix=intl?(c.fmt='grupos',c.n=intl.clubs.length):0,grp=intl&&b.off&&CFG.offline&&libGrpOk(c.grp)?c.grp.map(z=>z.slice()):undefined,l3=intl&&intl.l3?(b.off&&CFG.offline&&l3Ok(c.l3,grp||intl.grupos)?c.l3.slice():sudL3(grp||intl.grupos)):undefined,div=isAll?{id:'all',ok:1}:cus?{id:'custom',ok:1,teams:c.teams.map(i=>TM[i])}:cup?{id:'cup:'+cup.id,ok:1,teams:cup.clubs.map(i=>TM[i])}:DIVS.find(d=>d.id==c.div&&d.ok),code=txt(b.room,12).toLowerCase(),nn=cup?Math.max(2,Math.min(cup.clubs.length,Math.floor(+c.n)||cup.clubs.length)):+c.n;
  if(!/^[a-z0-9]{3,12}$/.test(code))return'Código: 3-12 letras o números';if(rooms[code])return'Ese código ya existe';if(!CFG.externalClock&&Object.keys(rooms).length>=60)return'Servidor lleno';   // con reloj externo cada sala vive aislada (Durable Object): el tope es del proceso Node
  if(!div||(!cup&&!cus&&c.fmt!='grupos'&&!((b.off?(c.fmt=='copa'?D.CUSTOM_KO_SIZES:D.CUSTOM_LIGA_SIZES):(c.fmt=='copa'?D.KO_SIZES:D.LIGA_SIZES)).includes(nn)))||!['liga1','liga2','copa','mixto','grupos'].includes(c.fmt))return'Configuración inválida';if(c.fmt=='grupos'&&![8,12,16,32].includes(nn))return'Grupos y playoffs: 8, 12, 16 o 32 equipos (grupos de 4)';if(c.fmt=='copa'&&!((b.off?D.CUSTOM_KO_SIZES:D.KO_SIZES).includes(nn)||(cus&&(nn==64||(c.uyc&&nn==30)||(c.uyx&&[2,3,4].includes(nn))))))return'Mata-mata: solo 4, 8, 16 o 32 equipos (llaves completas, sin pases libres)';if(!isAll&&div.teams.length<nn)return'Esa división tiene solo '+div.teams.length+' clubes: elegí menos jugadores';
  r=rooms[code]={code,esc:2,tid:newTid(),cfg:{nodec:c.nodec?1:undefined,div:div.id,fmt:c.fmt,n:nn,mix:(isAll||(cup&&(c.mix||!(b.off&&CFG.offline)))||(!cup&&!cus&&b.off&&CFG.offline&&c.mix))?1:0,cup:cup?(grp&&c.lbl?txt(c.lbl,60):cup.title):undefined,grp,teams:cus?c.teams.slice():undefined,real:cus&&c.real?1:undefined,uy:cus&&c.real&&c.uy&&+c.n==16?(+c.uy==2?2:1):undefined,uy2:cus&&c.real&&c.uy2&&+c.n==14?1:undefined,uyc:cus&&c.fmt=='copa'&&c.uyc&&+c.n==30?1:undefined,uyx:cus&&c.fmt=='copa'&&c.uyx&&[2,3,4].includes(+c.n)?1:undefined,lbl:cus?txt(c.lbl,60):undefined,sede:cus&&/^(copa|uy:copa|uy:def|ar1:apertura|ar1:clausura|ar2:final)$/.test(String(c.sede||''))?c.sede:undefined,sy:cus&&+c.sy>=2000&&+c.sy<3000?Math.floor(+c.sy):undefined,zone:cus&&c.real&&c.zone?1:undefined,zones:cus&&c.real&&zonesOk(c)?c.zones.map(a=>a.slice()):undefined,zn:cus&&c.real&&Array.isArray(c.zn)&&zonesOk(c)?c.zn.map(x=>txt(x,40)):undefined,kr:cus&&c.fmt=='copa'&&c.kr&&[8,16].includes(+c.n)?1:undefined,iz:cus&&c.real&&zonesOk(c)&&c.iz&&c.zones.length==2?(+c.iz==2&&izpOk(c)?2:1):undefined,izp:cus&&c.real&&+c.iz==2&&izpOk(c)?c.izp.map(f=>f.map(q=>q.slice())):undefined,prim:cus&&c.real&&+c.prim==2&&+c.n==30&&c.fmt=='liga1'?2:undefined,seg:cus&&c.real&&+c.prim==2&&+c.n==30&&c.fmt=='liga1'?[15,15]:cus&&c.real&&zonesOk(c)&&Array.isArray(c.seg)&&c.seg.length==2&&c.seg.every(x=>x==16)?[16,16]:undefined,zl:cus&&c.real&&Array.isArray(c.zl)?c.zl.slice(0,6).map(x=>({a:Math.floor(+x.a)||1,b:Math.floor(+x.b)||1,k:['F','R','D'].includes(x.k)?x.k:'R',w:x.w=='a'?'a':'z',t:txt(x.t,70)})):undefined,rk:(cus&&c.fmt=='copa'&&c.rk&&typeof c.rk=='object')?Object.fromEntries(Object.entries(c.rk).filter(([k,v])=>c.teams.includes(k)&&Number.isFinite(+v)).map(([k,v])=>[k,+v])):undefined,legs:(c.fmt=='copa'&&+c.legs==2)||intl?2:1,fu:intl?1:undefined,gl2:intl?1:undefined,l3,seed:c.fmt=='copa'&&c.seed=='pick'?'pick':'rand',displayFmt:c.fmt=='mixto'?'mixto':c.fmt=='grupos'?'grupos':undefined,playoff:c.fmt=='mixto'?Math.max(2,Math.min(nn,Math.floor(+c.playoff)||Math.min(nn,nn>20?16:nn>10?8:4))):undefined,mixLegs:c.fmt=='mixto'&&+c.mixLegs==2?2:1,fixed:cus&&c.fmt=='copa'&&c.fixed?1:undefined,dev:cus&&c.real&&b.off?cl(c.dev||{}):undefined,season:cus&&c.real?Math.floor(+c.season)||2026:undefined,ros:cus&&c.real&&c.ros?1:undefined},pl:{},order:[],chat:[],phase:'pick',round:0,t:0,min:0,table:{},ms:[],touched:Date.now(),offline:!!(b.off&&CFG.offline)};r.spd=r.offline?clamp(+b.speed||1,.25,100):CFG.onlineSpd;if(!CFG.externalClock)r.timer=setInterval(()=>safeTick(r),r.offline?1000/clamp(+b.speed||1,.25,100):CFG.tick)}
 else if(!r)return'No existe esa sala';
 if(r.closed)return'La sala está cerrada';
 if(r.pl[pid]&&r.pl[pid].ai)return r.pl[pid].aiWhy=='expulsado'?'El anfitrión te sacó de esta sala':'Perdiste tu lugar en esta sala: la IA tomó tu club por desconexión';
 if(!r.pl[pid]&&isKicked(r,pid,b.uid))return'El anfitrión te sacó de esta sala';
 if(a=='quit'&&r.mm&&r.pl[pid]&&r.phase!='end'){if(MMPH.includes(r.phase)||r.phase=='pre')manoFuera(r,pid);else walkover(r,pid,'salio');return null}
 if(a=='quit'){if(r.pub&&r.pub.oficial&&r.phase=='pick'&&r.pl[pid]){ofBaja(r,pid);if(!r.closed)push(r);return null}if(r.phase=='end'&&r.pl[pid]&&esMano(r)){r.rm={};r.rmx=pid;push(r)}if(!r.offline&&r.pl[pid]&&!['pick','end','queue','vote1','vote2'].includes(r.phase))giveToAI(r,pid,'salio');return null}
 if(a=='rematch'){if(!esMano(r))return'La revancha es solo para el mano a mano';if(r.phase!='end')return'El partido no terminó';if(r.wo)return'No hay revancha tras un abandono';if(!r.pl[pid]||r.pl[pid].bot||r.pl[pid].ai)return'Jugador inválido';if(r.rmx&&r.rmx!=pid)return'Tu rival se fue de la sala';
  r.rm=r.rm||{};if(b.v===false)delete r.rm[pid];else{r.rm[pid]=1;const H=r.order.filter(p=>!r.pl[p].bot&&!r.pl[p].ai);if(H.length==2&&H.every(p=>r.rm[p]))rematch(r)}r.touched=Date.now();push(r);return null}
 if(!r.pl[pid]){if(r.order.length>=r.cfg.n||r.phase!='pick')return'Sala llena o ya empezó';r.pl[pid]={name,team:null,ready:false,tac:null,res:null,phil:r.offline?'equilibrada':validPhil(b.phil),uid:b.uid};r.order.push(pid)}
 const me=r.pl[pid];if(b.uid&&!me.uid)me.uid=b.uid;r.touched=Date.now();let err=null;if(b.phil!==undefined&&!r.offline&&!r.mm&&['pick','pre'].includes(r.phase)&&D.PHIL_OPTS.includes(b.phil))me.phil=b.phil;
 setMix(!!(r.cfg&&r.cfg.mix)||r.offline===false);if(a=='pick'&&r.phase=='pick'){const div={teams:poolOf(r)};if(!div.teams.some(t=>t.id==b.team)||r.order.some(p=>r.pl[p].team==b.team))return'Equipo ocupado';
  me.team=b.team;me.tac=newTac(b.team);if(r.offline){if((r.cfg.cup||r.cfg.teams)&&r.cfg.n>=div.teams.length)addBots(r,null,div.teams.map(t=>t.id).filter(id=>id!=b.team));else r.needRiv=1}maybeStart(r)}
 else if(a=='addai'&&!r.offline&&r.phase=='pick'){if(r.pub&&r.pub.oficial)return'En las salas oficiales la IA completa los lugares al arrancar';if(r.order[0]!==pid)return'Solo el anfitrión puede agregar IA';if(r.order.length>=r.cfg.n)return'La sala ya está completa';const free=poolOf(r).map(t=>t.id).filter(id=>!r.order.some(p=>r.pl[p].team==id));const id=b.team&&free.includes(b.team)?b.team:free[Math.floor(rnd()*free.length)];if(!id)return'No quedan equipos libres';let k=1;while(r.pl['bot'+k])k++;const bp='bot'+k;r.pl[bp]={name:'CPU '+k,team:id,ready:true,tac:{...newTac(id),auto:1},res:null,bot:true};r.order.push(bp);maybeStart(r)}
 else if(a=='startnow'){if(!privRoom(r))return'Solo en salas privadas';if(r.order[0]!==pid)return'Solo el anfitrión puede arrancar';if(r.phase!='pick')return'La partida ya empezó';if(r.order.some(p=>!r.pl[p].team))return'Esperá a que todos elijan club';
  const k=r.order.length,n=b.mode=='fit'?fitN(r,k):r.cfg.n;if(n<k)return'Hay más jugadores que lugares';if(n!==r.cfg.n){r.cfg.n=n;if(r.cfg.playoff)r.cfg.playoff=Math.max(2,[16,8,4,2].find(x=>x<=n&&x<=r.cfg.playoff)||2)}
  llenarIA(r,n);if(r.order.length<n)return'No quedan clubes libres para completar';maybeStart(r)}
 else if(a=='rname'){if(!privRoom(r))return'Solo en salas privadas';if(r.order[0]!==pid)return'Solo el anfitrión puede cambiar el nombre';if(r.phase=='end')return'El torneo ya terminó';r.nom=txt(b.v,24)||undefined}
 else if(a=='kick'){if(!privRoom(r))return'Solo en salas privadas';if(r.order[0]!==pid)return'Solo el anfitrión puede sacar jugadores';const i=Math.floor(+b.i),tp=r.order[i],T=tp&&r.pl[tp];if(!T||i==0||T.bot||T.name!==b.n)return'Ese jugador ya no está';if(r.phase=='end')return'El torneo ya terminó';
  r.kick=r.kick||{p:[],u:[]};r.kick.p.push(tp);if(T.uid!=null)r.kick.u.push(String(T.uid));const cb=T.cb,kv=cb?view(r,tp):null;
  if(r.phase=='pick'){delete r.pl[tp];r.order.splice(i,1)}else{T.cb=null;giveToAI(r,tp,'expulsado')}
  if(cb)try{cb({...kv,closed:'expulsado'})}catch(e){}}
 else if(a=='rmai'&&!r.offline&&r.phase=='pick'){if(r.order[0]!==pid)return'Solo el anfitrión puede quitar IA';const bp=b.bot;if(bp&&r.pl[bp]&&r.pl[bp].bot){delete r.pl[bp];r.order=r.order.filter(p=>p!==bp)}}
 else if(a=='rivals'&&r.offline&&r.phase=='pick'&&me.team&&r.order.length<r.cfg.n){const pool=poolOf(r).map(t=>t.id).filter(id=>id!=me.team),need=r.cfg.n-1,ids=b.random?D.rivalesAlAzar(pool,need,cupOf(r.cfg.div)):[...new Set(Array.isArray(b.teams)?b.teams:[])].filter(id=>pool.includes(id));if(ids.length!=need)return'Elegí exactamente '+need+' rivales';addBots(r,null,ids);r.needRiv=0;maybeStart(r)}
 else if(a=='sj'){const c=r.pl[pid]||(r.spec&&r.spec[pid]);if(c){hostDef(c,'sjS',{});hostDef(c,'sjW',typeof b.w=='string'?txt(b.w,80):'')}}   // fase E: el navegador perdió parte de la grabación del 2D; la vista siguiente la trae completa
 else if(a=='mdet'){if(r.pl[pid])r.pl[pid].md={k:b.k==null?-1:Math.max(-1,Math.min(999,b.k|0)),i:Math.max(0,Math.min(99,b.i|0))}}   // fixture: el jugador tocó un partido; la vista siguiente trae su resumen (v.md)
 else if(a=='ready'&&me.team&&['pre','lobby'].includes(r.phase)){if(isOut(r,me))return'Estás eliminado';me.ready=!!b.v;if(r.order.every(p=>r.pl[p].ready||isOut(r,r.pl[p])))startRound(r)}
 else if(a=='seedswap'&&r.cfg.fmt=='copa'&&r.cfg.seed=='pick'&&r.phase=='pre'&&!r.rd&&!r.leg&&r.order[0]==pid){const i=Math.floor(+b.i),j=Math.floor(+b.j),o=r.seedOrder;if(!(i>=0&&j>=0&&i<o.length&&j<o.length&&i!=j))return'Cruce inválido';[o[i],o[j]]=[o[j],o[i]];koBuild(r)}
 else if(a=='psel'||a=='pready'){if(r.phase!='psel')return'La tanda no está en selección';const it=psoMine(r,pid);if(!it)return'No participás de esta tanda';const s=it.pa==pid?0:1;if(it.ok[s])return'Ya confirmaste tus pateadores';if(Array.isArray(b.sel))it.sel[s]=psoClean(it,s,b.sel);if(a=='pready'){it.sel[s]=psoClean(it,s,it.sel[s]);it.ok[s]=true;if(r.ps.items.every(i=>i.ok[0]&&i.ok[1]))startShoot(r)}}
 else if(a=='pause'){if(r.offline)r.paused=!!b.v}
 else if(a=='psofin'){if(r.offline&&r.phase=='pso'&&!r.ps.items.some(it=>psoHum(r,it)&&psoOpen(r,it))){psoRest(r);finishPso(r)}}
 else if(a=='skipend'){if(r.offline){if(b.auto!==undefined)r.skipEnd=!!b.auto;if(b.now){if(r.phase=='fin'){awardOf(r);endRound(r)}else if(r.phase=='awd')endRound(r)}}}
 else if(a=='skip'){if(!playing(r,pid))return'No estás jugando este partido';const all=()=>r.order.every(p=>r.pl[p].bot||r.pl[p].skip||!playing(r,p));if(r.phase=='cer'){me.skip=true;if(all())begin1(r)}else if(r.phase=='ht'){me.skip=true;if(all())startSecondHalf(r)}}
 else if(a=='phil'){if(r.mm)return'La filosofía ya quedó elegida';if(!r.offline&&r.phase!='pick')return'La filosofía se elige en la sala de espera';if(!r.offline&&D.PHIL_OPTS.includes(b.v))me.phil=b.v}
 else if(a=='mmclub'||a=='mmfil'||a=='mmalg'){const e=manoAct(r,pid,a,b);if(e)return e}
 else if(a=='nodec'){const v=!!b.v;if(r.offline||(!r.mm&&r.order[0]==pid&&['lobby','pick','pre'].includes(r.phase)&&!r.round)){if(v)r.cfg.nodec=1;else delete r.cfg.nodec;if(v)(r.ms||[]).forEach(m=>[m.pend,...(m.pq||[])].forEach(q=>{if(!q)return;if(q.sh==null)q.sh=q.kind?spBot(q.kind,1):pick3();if(q.dv==null)q.dv=q.kind?spBot(q.kind,0):pick3()}))}else err='Las decisiones se eligen antes de arrancar el torneo'}   // jugar solo con la simulación: lo pendiente se completa como lo haría un bot
  else if(a=='speed'){if(r.offline){r.spd=clamp(+b.v||1,.25,100);clearInterval(r.timer);if(!CFG.externalClock)r.timer=setInterval(()=>safeTick(r),1000/r.spd)}
  else if(!r.rand&&!r.mm&&r.order[0]==pid){const x=+b.v;if(SPDS.includes(x)){r.spdW=x;fitSpd(r)}}else err='Solo el anfitrión cambia la velocidad del marcador'}   // velocidad del marcador (reloj del torneo): offline la elige el jugador y online solo el anfitrión; la del 2D es de cada uno
 else if(a=='d2'){if(!r.rand&&!r.mm&&!r.offline&&r.order[0]==pid){const x=b.v=='auto'?'auto':+b.v;if(x=='auto'||[.5,1,2,3,5].includes(x))r.d2=x}else err='Solo el anfitrión cambia la velocidad del 2D'}
 else if(a=='prdy'){const it=r.phase=='pso'&&r.ps?psoMine(r,pid):null,m=it?null:(r.ms||[]).find(x=>x.a==pid||x.b==pid),p=it?it.pend:m&&m.pend;if(p&&!p.rdy&&(it?'ps'+p.n:p.id)==b.id){p.rdy=1;p.dl=Date.now()+(p.win||3000)}}   // el 2D avisa que el pateador ya está en posición: recién ahí empieza la cuenta de 3 s
 else if(a=='pdec'&&r.phase=='pso'&&r.ps){const it=psoMine(r,pid),p=it&&it.pend;if(p&&('ps'+p.n)==b.id&&PDIR.includes(b.d)){if(pid==(p.s?it.pb:it.pa)){if(p.sh==null)p.sh=b.d}else if(p.dv==null)p.dv=mir(b.d);if(p.sh&&p.dv)psoRes(r,it)}}
 else if(a=='pdec'){const m=(r.ms||[]).find(x=>x.a==pid||x.b==pid),p=m&&m.pend;if(p&&p.id==b.id){const at=pid==(p.o?m.b:m.a),df=pid==(p.o?m.a:m.b);if((at||df)&&spOK(p,at,b.d)){if(at){if(p.sh==null)p.sh=b.d}else if(p.dv==null)p.dv=mir(b.d);if(p.sh&&p.dv)resPen(r,m)}}}   // elección del penal: se ignora si llega tarde, repetida o de quien no corresponde
 else if(a=='busy'){me.busy=Math.max(0,Math.min(3,+b.v||0));me.busyAt=Date.now();me.bd=Math.max(.25,Math.min(5,+b.d||0))||undefined}
 else if(a=='rv'){if(!r.rand||!['vote1','vote2'].includes(r.phase))return'No se está votando';const o=rOpts(r).find(x=>x.id==b.v);if(!o)return'Opción inválida';r.rand.votes[pid]=o.id}
 else if(a=='chat'){const s=txt(b.text,140);if(s&&Date.now()-(me.lc||0)>400){me.lc=Date.now();r.chat.push({id:(r.cid=(r.cid||0)+1),n:me.name,pid,t:s,tm:Date.now(),u:[],d:[]});if(r.chat.length>200)r.chat.shift()}}
 else if(a=='vote'){const c=r.chat.find(x=>x.id==b.id),v=+b.v;if(c&&c.pid!==pid&&(v==1||v==-1)){const had=c.u.includes(pid)?1:c.d.includes(pid)?-1:0;c.u=c.u.filter(x=>x!=pid);c.d=c.d.filter(x=>x!=pid);if(had!=v)(v==1?c.u:c.d).push(pid)}}
 else if(a=='tac'&&me.tac){const t=me.tac,x=b.p||{},sq=squad(me.team),mm=['m1','ht','m2','xh','x1','x2'].includes(r.phase)?(r.ms||[]).find(q=>q.a==pid||q.b==pid):null,ms=mm?(mm.a==pid?0:1):0;
  if(Number.isInteger(x.f)&&x.f>=0&&x.f<FM.length&&x.f!=t.f){t.f=x.f;t.xi=mm?reslot(sq,x.f,t.xi):autoXI(sq,x.f,susOf(me),t.st,sq.map((_,i)=>-.1*((me.ft&&me.ft[i])||0)))}
  if([0,1,2].includes(x.st))t.st=x.st;if([0,1,2].includes(x.pr))t.pr=x.pr;if([0,1].includes(x.wing))t.wing=x.wing;if([0,1,2].includes(x.sal))t.sal=x.sal;if([0,1].includes(x.mk))t.mk=x.mk;if([0,1,2].includes(x.ld))t.ld=x.ld;
  if(Number.isInteger(x.cap)&&x.cap>=0&&x.cap<sq.length)t.cap=x.cap;if(Number.isInteger(x.pk)&&x.pk>=0&&x.pk<sq.length)t.pk=x.pk;
  if([0,1].includes(x.auto)){t.auto=x.auto;if(me.base)me.base.auto=x.auto}   // la preferencia queda aunque se cambie en pleno partido
  if(x.fill){if(mm)err='Formar automático solo se usa antes del partido';else{const ft=me.ft||{},fm=x.fill,adj=sq.map((_,i)=>fm=='e'?-3*(ft[i]||0):fm=='f'?0:-.1*(ft[i]||0));   // 'e' por energía (domina el cansancio), 'f' por fuerza (ignora el cansancio), otro: automático (cansancio leve)
   t.xi=autoXI(sq,t.f,susOf(me),t.st,adj)}}
  for(const k of['k1','k2'])if(/^#[0-9a-f]{6}$/i.test(x[k]))t[k]=x[k];
  if(Array.isArray(x.sw)&&x.sw.length==2&&x.sw.every(i=>Number.isInteger(i)&&i>=0&&i<sq.length)){const[i,j]=x.sw,a1=t.xi.indexOf(i),b1=t.xi.indexOf(j);if(a1>=0&&b1>=0)[t.xi[a1],t.xi[b1]]=[j,i];else if(a1>=0||b1>=0){const st=a1>=0?a1:b1,out=a1>=0?i:j,inn=a1>=0?j:i;
   if(susOf(me).has(inn))err=(me.inj&&me.inj[inn])?'Está lesionado':'Está suspendido: lo expulsaron en el partido anterior';else if(!mm)t.xi[st]=inn;else if(mm.sb[ms]>=MAXSB)err='Ya hiciste los 5 cambios del partido';else if(mm.used[ms].has(inn))err='Ese jugador ya salió y no puede volver';else if(mm.off[ms].has(out))err='Un expulsado no se puede reemplazar';else entra(mm,ms,t,st,inn,mm.min||mm.clock||r.min||0)}}
  capPk(t,sq,mm&&mm.off[ms]);if(mm&&mm.en)smSync(mm,ms,t)}
 push(r);return err}

function simGame(ta,tb,o){o=o||{};setMix(!!o.mix);const r={pl:{A:{name:'A',team:ta,tac:o.tacA||newTac(ta),phil:o.philA},B:{name:'B',team:tb,tac:o.tacB||newTac(tb),phil:o.philB}},order:['A','B'],cfg:{mix:!!o.mix,fmt:o.fmt,teamAdj:o.teamAdj||{}},offline:true,eid:0},m=newMatch('A','B');for(let min=1;min<=90;min++){m.evs=[];simMin(r,m,min)}return m}   // simula 90 minutos sin sala (para pruebas)
function teamStrength(team,o){o=o||{};setMix(!!o.mix);const r={cfg:{mix:!!o.mix,teamAdj:o.teamAdj||{}},offline:true};return strength(r,team,newTac(team),undefined,o.phil)}
// Mínimo de personas para que un torneo ONLINE sea elegible para ranking. Cuenta jugadores humanos distintos (pid) de la sala; los equipos de la IA no cuentan y los torneos offline nunca son elegibles.
// OJO: el pid es un id que genera el navegador (no hay cuentas), así que esto cuenta navegadores distintos, no personas verificadas.
// Ranking online: min = personas reales (CFG.rankMin), minN = equipos del torneo (CFG.rankMinN); se cuentan por separado.
// SEG-06: para el ranking cuentan CUENTAS distintas (uid verificado por el servidor), no conexiones: un invitado o una segunda
// pestaña de la misma cuenta no suman. partU guarda los uid de quienes participaron (aunque luego se hayan ido).
function cuentasDe(r){const s=new Set((r.partU||[]).map(String));r.order.forEach(p=>{const P=r.pl[p];if(P&&!P.bot&&P.uid)s.add(String(P.uid))});return s.size}
function rankInfo(r){const min=CFG.rankMin,minN=CFG.rankMinN,h=cuentasDe(r),n=Number(r.cfg.n);return{min,minN,h,n,off:!!r.offline,ok:!r.offline&&n>=minN&&(r.phase=='pick'||h>=min)}}
function competitivoInfo(r){const competidores=cuentasDe(r);return{competidores,competitivo:!r.offline&&competidores>=CFG.rankMin&&Number(r.cfg.n)>=CFG.rankMinN}}
// ---- Registro de títulos (Bloque 4). Solo en el servidor: server.js define CFG.onTitle (guarda en PostgreSQL). En el navegador (offline) no se registra nada.
// Se llama UNA vez por torneo, cuando termina de forma normal (fase 'end' con campeón). El servidor vuelve a validar mínimo de personas y que el campeón sea un club de un jugador de la sala.
const newTid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,8);
// Nombre de la competición tal como se guarda en el palmarés (también lo usa la escena de campeón en el navegador).
function compName(cfg){cfg=cfg||{};const cup=cfg.cup?cupOf(cfg.div):null,dv=cup?null:DIVS.find(d=>d.id==cfg.div);return cup?(cfg.grp&&cfg.cup?cfg.cup:cup.title):dv?dv.name:(cfg.div=='all'?'Todas las divisiones':cfg.div=='custom'?(cfg.fixed?'Copa Argentina':cfg.real?'Clásico realista':'Clásico personalizado'):String(cfg.div))}
// Título conseguido, para la escena de campeón y su tarjeta. k: 'tor0' | 'tor1' | 'anual' | undefined (según el formato de la sala).
function titleName(cfg,k,comp){cfg=cfg||{};if(cfg.reg)return'Ascenso al Federal A';if(k=='tor0')return'Campeón del Apertura';if(k=='tor1')return'Campeón del Clausura';if(k=='anual')return'Campeón de la Tabla Anual';const c=String(comp||compName(cfg)),de=/^(Copa|Liga|Supercopa|Tabla|Región)(?=\s)/.test(c)?'de la ':/^(Clásico|Torneo|Campeonato|Federal|Argentino|Regional)\b/.test(c)?'del ':'de ';return'Campeón '+de+c+((cfg.displayFmt||cfg.fmt)=='mixto'?' (liga y playoffs)':(cfg.displayFmt||cfg.fmt)=='grupos'?' (grupos y playoffs)':'')}
function regTitle(r){if(r.titled||r.cfg.zone||r.cfg.kr)return;r.titled=1;if(!CFG.onTitle)return;
 const k=rankInfo(r),dt=r.order.find(p=>!r.pl[p].bot&&r.pl[p].team==r.champ);
 // OFFLINE: el torneo se juega en el dispositivo y el servidor no puede comprobar los partidos: se informa solo si ganó el club del jugador y se guarda aparte (modalidad 'offline', sin verificar).
 if(r.offline){if(!dt||!TM[r.champ])return}
 else{if(!r.champ||!dt||!TM[r.champ]){r.tit={st:'no',why:'campeon'};return}
  if(!k.ok||k.h<k.min){r.tit={st:'no',why:'minimo'};return}}
 const cup=r.cfg.cup?cupOf(r.cfg.div):null,dv=cup?null:DIVS.find(d=>d.id==r.cfg.div);
 const rec={tid:r.tid,club:r.champ,clubNombre:TM[r.champ].name,dt:r.pl[dt].name,mod:r.offline?'offline':cup?'barrial':'clasico',comp:cup?cup.id:r.cfg.div=='custom'?(r.cfg.fixed?'copaarg':r.cfg.real?'real':'pers'):r.cfg.div,compNombre:compName(r.cfg),fmt:r.cfg.displayFmt||r.cfg.fmt,n:r.offline?r.cfg.n:k.h,at:Date.now()};
 r.tit={st:'pend'};let p;try{p=Promise.resolve(CFG.onTitle(rec))}catch(e){p=Promise.reject(e)}
 p.then(x=>{r.tit=x&&x.status=='disabled'?{st:'no',why:'sin_db'}:{st:'ok',dup:!!(x&&x.status=='duplicate'),tid:r.tid};push(r)},e=>{r.tit={st:'err'};push(r);console.error('título no registrado:',e&&e.message)})}
// ---- Partida aleatoria (Bloque 2): cola global de CFG.randN personas -> votación de categoría (15 s) -> votación de competición (15 s) -> elección de clubes (la fase 'pick' de siempre). Formato fijo: liga de 1 rueda.
// Todo se valida en el servidor: votos, cupos, club libre (ya lo hace 'pick'), baja con tiempo de gracia (10 s en cola/votación, 30 s eligiendo club) y vacantes que se ofrecen con confirmación.
const RLIVE=['queue','vote1','vote2','pick'],MMPH=['mmq','mmc','mms','mmf'];let qOpen=null;
const rOpts=r=>r.phase=='vote1'?[{id:'clasico',label:'Clásico',sub:'Divisiones del fútbol argentino'},{id:'barrial',label:'Barrial / Regional',sub:'Copas de fantasía por región (no son torneos oficiales)'}]:D.catalog().filter(e=>e.cat==r.rand.cat&&e.random).map(e=>({id:e.key,label:e.cat=='barrial'?e.title:e.name,sub:(e.region?e.region+' · ':'')+e.clubs+' clubes'}));
const vacOf=()=>Object.values(rooms).filter(r=>r.rand&&['vote1','vote2','pick'].includes(r.phase)&&r.order.length<CFG.randN).sort((a,b)=>RLIVE.indexOf(b.phase)-RLIVE.indexOf(a.phase)||b.order.length-a.order.length)[0];
const vacInfo=r=>r&&{room:r.code,fase:r.phase=='pick'?'elección de clubes':r.phase=='vote1'?'votación de categoría':'votación de competición',comp:r.phase=='pick'?(r.cfg.cup||(DIVS.find(d=>d.id==r.cfg.div)||{}).name||''):'',cat:r.rand.cat,libres:CFG.randN-r.order.length};
const rView=(r,pid)=>{if(!r.rand)return null;const cnt={};Object.values(r.rand.votes).forEach(x=>cnt[x]=(cnt[x]||0)+1);const vt=r.phase=='vote1'||r.phase=='vote2';
 return{need:CFG.randN,n:r.order.length,names:r.order.map(p=>r.pl[p].name),opts:vt?rOpts(r):[],cnt,mine:r.rand.votes[pid]||null,cat:r.rand.cat,t:Math.ceil(r.t),vac:r.phase=='queue'?vacInfo(vacOf()):null}};
function dropP(r,p){if(!r.pl[p])return;delete r.rand.votes[p];delete r.pl[p];const i=r.order.indexOf(p);if(i>=0)r.order.splice(i,1);
 if(!r.order.length){clearInterval(r.timer);delete rooms[r.code];if(qOpen==r.code)qOpen=null}}
function addRand(r,pid,b){r.pl[pid]={name:txt(b.name,16)||'Invitado',team:null,ready:false,tac:null,res:null,phil:validPhil(b.phil),lost:Date.now(),uid:b.uid};r.order.push(pid);r.touched=Date.now()}
function newQueue(){let code;do code='rnd'+rnd().toString(36).slice(2,7);while(rooms[code]||code.length<8);
 const r=rooms[code]={code,tid:newTid(),cfg:{div:'ar1',fmt:'liga1',n:CFG.randN,mix:0,legs:1,seed:'rand'},pl:{},order:[],chat:[],phase:'queue',round:0,t:0,min:0,table:{},ms:[],touched:Date.now(),offline:false,spd:CFG.onlineSpd,rand:{votes:{},cat:null}};
 if(!CFG.externalClock)r.timer=setInterval(()=>safeTick(r),CFG.tick);qOpen=code;return r}
function rResolve(r){const o=rOpts(r),cnt={};o.forEach(x=>cnt[x.id]=0);r.order.forEach(p=>{const x=r.rand.votes[p];if(x in cnt)cnt[x]++});
 const mx=Math.max(...Object.values(cnt)),win=shuf(o.filter(x=>cnt[x.id]==mx))[0].id;   // empate (o nadie votó): al azar entre las opciones empatadas
 if(r.phase=='vote1'){r.rand.cat=win;r.phase='vote2';r.t=CFG.rVoteT;r.rand.votes={}}
 else{const cup=CUPS.find(x=>'cup:'+x.id==win);r.cfg={div:win,fmt:'liga1',n:CFG.randN,mix:0,cup:cup?cup.title:undefined,legs:1,seed:'rand'};r.rand.comp=win;r.phase='pick';r.t=0;r.order.forEach(p=>r.pl[p].ready=false)}}
function randTick(r){const now=Date.now();r.order.slice().forEach(p=>{const c=r.pl[p];if(c&&c.lost&&now-c.lost>(r.phase=='pick'?CFG.rGraceP:CFG.rGraceV))dropP(r,p)});
 if(!rooms[r.code])return;if(r.phase=='vote1'||r.phase=='vote2'){if(--r.t<=0)rResolve(r)}push(r)}
// Entrar a "Partida aleatoria". b.mode: undefined (ofrece vacante si hay) | 'join' (acepta la vacante b.room) | 'queue' (rechaza la oferta y va a la cola)
function rJoin(b){const pid=txt(b.pid,40);if(!pid)return{error:'Falta id'};
 {const m=abMsg(b.uid);if(m&&!Object.values(rooms).some(r=>r.rand&&r.pl[pid]&&r.phase!='end'))return{error:m}}
 for(const k in rooms){const r=rooms[k];if(r.rand&&r.pl[pid]&&r.phase!='end'){if(b.mode=='join'&&r.phase=='queue'){dropP(r,pid);break}const c=r.pl[pid];if(!c.cb&&!c.lost)c.lost=Date.now();return{room:k}}}   // ya estabas en una: volvés a esa
 if(b.mode=='join'){const r=rooms[txt(b.room,12)];if(r&&r.rand&&['vote1','vote2','pick'].includes(r.phase)&&r.order.length<CFG.randN&&!r.pl[pid]){addRand(r,pid,b);push(r);return{room:r.code}}}
 else if(b.mode!='queue'){const v=vacOf();if(v)return{offer:vacInfo(v)}}
 let q=rooms[qOpen]||(CFG.externalClock?Object.values(rooms).find(x=>x.rand&&x.phase=='queue'&&x.order.length<CFG.randN):null);if(!q||q.phase!='queue'||q.order.length>=CFG.randN){if(Object.keys(rooms).length>=60)return{error:'Servidor lleno'};q=newQueue()}
 addRand(q,pid,b);if(q.order.length>=CFG.randN){q.phase='vote1';q.t=CFG.rVoteT;q.rand.votes={}}
 push(q);return{room:q.code}}
// ---- Mano a mano contra un rival al azar: buscar rival -> club (20 s) -> sorteo del estadio neutral (6 s) -> filosofía y voto del alargue (20 s) -> pretemporada -> partido único.
// La sala es una más (n:2, cfg.mm); quién espera y quién entra lo decide quien aloja (el emparejador del Worker o manoJoin en Node). Los plazos van con la hora real: el reloj de la sala corre a otra velocidad.
const manoCfg=()=>({div:'all',fmt:'copa',n:2,mix:1,legs:1,seed:'rand',mm:1}),manoTo=(r,ph,ms)=>{r.phase=ph;r.mm.until=Date.now()+ms;r.touched=Date.now()};
const manoLibre=(r,now=Date.now())=>!!(r&&r.mm&&!r.closed&&r.phase=='mmq'&&r.order.length==1&&now<r.mm.until&&(()=>{const P=r.pl[r.order[0]];return!!P&&(!P.lost||now-P.lost<5000)})());
function manoAdd(r,pid,b){r.pl[pid]={name:txt(b.name,16)||'Invitado',team:null,ready:false,tac:null,res:null,phil:null,lost:Date.now(),uid:b.uid,elo:Number.isFinite(b.elo)?b.elo:null};r.order.push(pid)}
// op 'create' (abre una sala que espera rival) | 'join' (entra a la que espera). Devuelve {room} o {error}.
// Invitación a un amigo: 'create' con inv:{uid,n} reserva la sala para esa cuenta (r.mm.inv) y espera CFG.mmInv; 'rechazo' (solo esa cuenta) la cierra. La vista lleva solo el nombre.
CFG.mmInv=CFG.mmInv||180000;const manoInvOk=(r,b)=>!r.mm.inv||(b.uid!=null&&String(b.uid)==String(r.mm.inv.uid));
function mano(b){const pid=txt(b.pid,40),code=txt(b.room,12).toLowerCase();if(!pid)return{error:'Falta id'};if(!/^[a-z0-9]{3,12}$/.test(code))return{error:'Código inválido'};let r=rooms[code];
 if(b.op=='create'){if(r)return{error:'Código de sala ocupado'};
  r=rooms[code]={code,tid:newTid(),cfg:manoCfg(),pl:{},order:[],chat:[],phase:'mmq',round:0,t:0,min:0,table:{},ms:[],touched:Date.now(),offline:false,spd:CFG.onlineSpd,mm:b.inv&&b.inv.uid!=null?{until:Date.now()+CFG.mmInv,inv:{uid:b.inv.uid,n:txt(b.inv.n,16)}}:{until:Date.now()+CFG.mmWait,t0:Date.now()}};manoAdd(r,pid,b);
  if(!CFG.externalClock)r.timer=setInterval(()=>safeTick(r),CFG.tick);return{room:code}}
 if(b.op=='rechazo'){if(!r||!r.mm||!r.mm.inv||!manoInvOk(r,b))return{error:'Esa invitación no es tuya'};if(!r.closed&&r.phase=='mmq')closePub(r,'rechazo');return{ok:1}}
 if(b.op=='cambio'){if(manoLibre(r)&&!r.mm.inv&&r.order[0]==pid)closePub(r,'cambio');return{ok:1}}   // quien esperaba acá encontró rival en otra sala
 if(!manoLibre(r))return{error:'Esa sala ya no espera rival'};if(!manoInvOk(r,b))return{error:'Esa sala es para otra persona'};const h=r.order[0];
 if(h==pid||(b.uid!=null&&r.pl[h].uid!=null&&String(r.pl[h].uid)==String(b.uid)))return{error:'No podés jugar contra vos',propio:1,pid:h};
 manoAdd(r,pid,b);manoTo(r,'mmc',CFG.mmPick);push(r);return{room:code}}
// Un solo proceso (server.js y pruebas): busca la sala que espera o abre una.
// Se empareja por nivel: primero el más parecido, dentro de una diferencia que crece con la espera (DTP.brecha). Quien espera vuelve a preguntar cada tanto y puede pasar a la sala de otro.
function manoJoin(b){const pid=txt(b.pid,40);if(!pid)return{error:'Falta id'};let mia=null;const now=Date.now(),lv=Number.isFinite(b.elo)?b.elo:DTP.BASE,esp=r=>(now-(r.mm.t0||0))/1000;
 for(const k in rooms){const r=rooms[k];if(r.mm&&r.pl[pid]&&!r.closed&&r.phase!='end'){if(manoLibre(r,now)&&!r.mm.inv){mia=r;break}if(!r.pl[pid].cb&&!r.pl[pid].lost)r.pl[pid].lost=Date.now();return{room:k}}}   // ya estabas en una: volvés a esa
 const er=abMsg(b.uid);if(er)return{error:er};
 const dif=r=>Math.abs((r.pl[r.order[0]].elo??DTP.BASE)-lv);
 for(const r of Object.values(rooms).filter(r=>r!==mia&&manoLibre(r,now)&&!r.mm.inv&&dif(r)<=DTP.brecha(Math.max(esp(r),mia?esp(mia):0))).sort((x,y)=>dif(x)-dif(y))){const x=mano({...b,op:'join',room:r.code});if(x.room){if(mia)closePub(mia,'cambio');return x}}
 if(mia)return{room:mia.code};
 if(Object.keys(rooms).length>=60)return{error:'Servidor lleno'};let code;do code='mm'+rnd().toString(36).slice(2,10);while(rooms[code]||code.length<8);return mano({...b,op:'create',room:code})}
const manoTomado=(r,pid,t)=>r.order.some(p=>p!==pid&&r.pl[p].team==t);
function manoClub(r,pid,t){const P=r.pl[pid];P.team=t;P.tac=newTac(t)}
function manoSorteo(r){const[a,b]=r.order.map(p=>r.pl[p].team),L=D.sedesPara(a,b),vn=L[Math.floor(rnd()*L.length)];delete r.ext;
 r.mm={until:0,inv:r.mm.inv,vn,rl:shuf(L.filter(x=>x!==vn)).slice(0,12).map(x=>x.n),alg:{}};r.order.forEach(p=>{r.pl[p].phil=null;r.pl[p].ready=false});manoTo(r,'mms',CFG.mmDraw)}
const manoListo=r=>r.order.every(p=>D.PHIL_OPTS.includes(r.pl[p].phil)&&r.mm.alg[p]!=null);
function manoRevela(r){philFill(r);r.ext=r.order.every(p=>r.mm.alg[p]===1);r.mm.rev=1;r.mm.until=Date.now()+CFG.mmRev}
function manoAct(r,pid,a,b){if(!r.mm)return'Esa acción es del mano a mano';const P=r.pl[pid],now=Date.now();
 if(a=='mmclub'){if(r.phase!='mmc'||now>r.mm.until)return'Ya no se puede elegir club';const t=String(b.team||'');if(!poolOf(r).some(x=>x.id==t))return'Club inválido';if(manoTomado(r,pid,t))return'Equipo ocupado';
  if(P.team!=t)manoClub(r,pid,t);if(r.order.every(p=>r.pl[p].team))manoSorteo(r);return null}
 if(r.phase!='mmf'||r.mm.rev||now>r.mm.until)return'Ya no se puede cambiar';
 if(a=='mmfil'){if(!D.PHIL_OPTS.includes(b.v))return'Filosofía inválida';P.phil=b.v}else r.mm.alg[pid]=+b.v?1:0;
 // con todo elegido se revela; si no coincidieron en el alargue, quedan unos segundos (una sola vez) para que alguno cambie su voto
 if(manoListo(r)){const v=r.order.map(p=>r.mm.alg[p]);if(v[0]===v[1])manoRevela(r);else if(!r.mm.dif){r.mm.dif=1;r.mm.until=Math.min(r.mm.until,now+CFG.mmDif)}}return null}
// Alguien se fue antes del partido: la sala se cierra (sin abandono) y la página del que queda vuelve a buscar rival.
function manoFuera(r,pid){r.mm.gone=pid;closePub(r,r.order.length<2?'cancelada':'rival')}
// Abandono con el partido empezado: gana el rival y termina ahí. Queda en el historial de los dos y cuenta para el bloqueo por abandonos.
function walkover(r,pid,why){const O=r.order.find(p=>p!==pid);if(!r.pl[pid]||!O||r.phase=='end'||r.closed)return;const P=r.pl[pid],W=r.pl[O].team;
 if(P.uid&&CFG.onAbandon)try{CFG.onAbandon(P.uid,r.code)}catch(e){}
 r.res=(r.ms||[]).map(m=>{m.finished=true;m.pend=null;m.pq=null;hostDetach(m);return{a:r.pl[m.a].team,b:r.pl[m.b].team,ga:m.ga,gb:m.gb,pen:'',d:mdet(r,m)}});
 r.ms=[];r.ps=null;r.wo={t:P.team,why};r.champ=W;r.alive=[W];if(r.br&&r.br[0]&&r.br[0][0])r.br[0][0].w=W;r.rm={};r.rmx=pid;r.titled=1;r.phase='end';r.touched=Date.now();recCareer(r);push(r)}
// Devuelve true si en este paso ya no hay nada más que hacer con el reloj de siempre.
function manoTick(r){const now=Date.now();r.order.forEach(p=>{const P=r.pl[p];if(!P.cb&&!P.lost)P.lost=now});   // sala restaurada: quien no volvió a conectarse cuenta desde ahora
 const lost=p=>r.pl[p].lost?now-r.pl[p].lost:0;if(r.phase=='end')return false;
 if(MMPH.includes(r.phase)||r.phase=='pre'){const g=r.order.find(p=>lost(p)>(r.phase=='pre'?CFG.mmReconn:CFG.mmLost));if(g){manoFuera(r,g);return true}if(r.phase=='pre')return false}
 else{const g=r.order.filter(p=>lost(p)>CFG.mmReconn);if(g.length==2){closePub(r,'anulada');return true}if(g.length==1&&!lost(r.order.find(p=>p!==g[0]))){walkover(r,g[0],'tiempo');return true}return false}
 if(now>=r.mm.until){
  if(r.phase=='mmq'){closePub(r,'sinrival');return true}
  if(r.phase=='mmc'){r.order.forEach(p=>{if(r.pl[p].team)return;const L=poolOf(r).filter(t=>!manoTomado(r,p,t.id));manoClub(r,p,L[Math.floor(rnd()*L.length)].id)});manoSorteo(r)}
  else if(r.phase=='mms')manoTo(r,'mmf',CFG.mmPhil);
  else if(r.phase=='mmf'){if(!r.mm.rev)manoRevela(r);else maybeStart(r)}}
 push(r);return true}
function manoView(r,pid){if(!r.mm)return undefined;const q=r.mm,o=r.order.find(p=>p!==pid),O=o&&r.pl[o],P=r.pl[pid]||{},A=q.alg||{};
 return{inv:q.inv?q.inv.n:undefined,l:MMPH.includes(r.phase)?Math.max(0,q.until-Date.now()):0,vn:q.vn,rl:r.phase=='mms'?q.rl:undefined,riv:O?{n:O.name,t:O.team,e:O.elo??undefined}:null,yo:{e:P.elo??undefined,f:P.phil||null,a:A[pid]??null},otro:O?{f:q.rev?O.phil:null,e:!!O.phil,a:A[o]??null}:null,rev:q.rev?1:0,dif:q.dif?1:0,ext:r.ext}}
// ---- Salas públicas: salas online sin código que aparecen en un listado. Se crean, se entra mientras esperan jugadores y se pueden mirar.
CFG.pubWait=CFG.pubWait||300;   // segundos (TIEMPO REAL, se mide con la hora del servidor) que espera jugadores una sala pública; si no se completa, se cierra
const SPECTAC={f:0,xi:[0,1,2,3,4,5,6,7,8,9,10],cap:0,pk:-1,st:1,pr:1,wing:0,sal:0,mk:0,k1:'#999999',k2:'#ffffff',auto:0},SPECME={name:'Espectador',team:null,ready:true,phil:'equilibrada',spec:true,tac:SPECTAC};
const pubInfo=r=>{const e=D.catalog().find(x=>x.key==r.cfg.div)||{},bar=e.cat=='barrial';return{comp:bar?e.title:e.name,region:bar?e.region:'',cat:bar?'barrial':'clasico'}};
const pbOf=r=>r.pub?{name:r.pub.title||('Sala de '+r.pub.host),...pubInfo(r),left:r.phase=='pick'&&!r.closed&&isFinite(r.pub.closeAt)?Math.max(0,r.pub.closeAt-Date.now()):null,of:r.pub.oficial?1:undefined,arr:ofFalta(r)}:null;
// r.closed = motivo del cierre ('tiempo' | 'anfitrion'). Los jugadores ven "Sala cerrada" y a los 20 s la sala se elimina.
function closePub(r,why){if(r.closed)return;r.closed=why;r.closedAt=Date.now();push(r)}
function pubTick(r){if(r.phase=='pick'&&!r.closed&&Date.now()>=r.pub.closeAt)closePub(r,'tiempo');else if(r.pub.oficial&&!r.closed)ofTick(r)}
// ---- Salas oficiales: no las cierra nadie y no esperan a llenarse. Con OF_MIN personas empieza la cuenta (CFG.ofWait segundos); al terminar, la IA ocupa los lugares libres.
// Si quedan menos personas, la cuenta se frena. Quien sale, o pierde la conexión OF_GRACIA segundos, libera su lugar; si no queda nadie, la sala se borra y vuelve la entrada vacía.
const OF_MIN=2,OF_GRACIA=45;CFG.ofWait=CFG.ofWait||180;
const ofFalta=r=>r.pub&&r.pub.oficial&&r.phase=='pick'&&!r.closed&&r.pub.arrAt?Math.max(0,r.pub.arrAt-Date.now()):null;
function ofBaja(r,pid){delete r.pl[pid];r.order=r.order.filter(p=>p!==pid);ofCuenta(r);if(!r.order.length)closePub(r,'vacia')}
function ofCuenta(r){if(r.order.length<OF_MIN)r.pub.arrAt=null;else if(!r.pub.arrAt)r.pub.arrAt=Date.now()+CFG.ofWait*1000}
function ofTick(r){const now=Date.now();r.order.slice().forEach(p=>{const c=r.pl[p];if(c&&!c.cb&&!c.lost)c.lost=now;if(c&&c.lost&&now-c.lost>OF_GRACIA*1000)ofBaja(r,p)});if(r.closed)return;ofCuenta(r);
 if(r.pub.arrAt&&r.order.length>(r.pub.k||0)&&r.pub.arrAt-now<30000)r.pub.arrAt=now+30000;r.pub.k=r.order.length;   // el que entra sobre la hora tiene 30 s para elegir club
 if(!r.pub.arrAt||now<r.pub.arrAt)return;
 const libres=shuf(poolOf(r).map(t=>t.id).filter(id=>!r.order.some(p=>r.pl[p].team==id)));
 r.order.forEach(p=>{const c=r.pl[p];if(!c.team){c.team=libres.pop();c.tac=newTac(c.team)}});llenarIA(r,r.cfg.n);maybeStart(r)}
// Completa la sala con clubes de la IA (sorteados entre los libres) hasta n equipos.
function llenarIA(r,n){const free=shuf(poolOf(r).map(t=>t.id).filter(id=>!r.order.some(p=>r.pl[p].team==id)));for(let i=r.order.length;i<n&&free.length;i++){let j=1;while(r.pl['bot'+j])j++;const bp='bot'+j,id=free.pop();r.pl[bp]={name:'CPU '+j,team:id,ready:true,tac:{...newTac(id),auto:1},res:null,bot:true};r.order.push(bp)}}
function pubClosedTick(r){push(r);if(Date.now()-r.closedAt>20000){clearInterval(r.timer);delete rooms[r.code]}}
// "viva" = existe, no se cerró y no terminó. Si venció el tiempo se cierra acá mismo (aunque el reloj interno no haya corrido), así nunca se lista ni se entra a una sala vencida.
const pubAlive=r=>{if(r.pub&&r.phase=='pick'&&!r.closed&&Date.now()>=r.pub.closeAt)closePub(r,'tiempo');return !!(r.pub&&!r.closed&&r.phase!='end')};
// ---- Abandonos y reemplazos (online). Si un jugador se desconecta más de CFG.reconn segundos (o toca «Salir» en pleno torneo) la IA toma su club y el torneo sigue.
// Si falta más de la mitad del torneo, el club queda como vacante: alguien puede reemplazarlo (confirmando antes), hereda puesto, puntos y recorrido pero no la identidad ni el ranking del anterior.
// El reemplazo entra entre fechas (se queda mirando hasta entonces). Los plazos se miden con la hora del servidor.
CFG.reconn=CFG.reconn||120;
const NOLIVE=['pick','end','queue','vote1','vote2',...MMPH];
const leftFrac=r=>{if(r.cfg.fmt=='copa'){const R=r.br?r.br.length:0;return R?(R-(r.rd||0))/R:0}return r.total?(r.total-(r.round||0))/r.total:0};
// Online todos juegan con una filosofía: a quien no eligió se le asigna una al azar (la interfaz lo pide como un paso más, sin decir que es obligatorio).
function philFill(r){if(r.offline)return;r.order.forEach(p=>{const P=r.pl[p];if(P&&!P.bot&&!D.PHIL_OPTS.includes(P.phil))P.phil=D.PHIL_OPTS[Math.floor(rnd()*D.PHIL_OPTS.length)]})}
const privRoom=r=>!r.offline&&!r.pub&&!r.rand&&!r.mm;
const isKicked=(r,pid,uid)=>!!(r.kick&&(r.kick.p.includes(pid)||(uid!=null&&r.kick.u.includes(String(uid)))));
// Tamaño válido más chico que entra a los que ya están (para «Arrancar ahora · jugar con los que están»)
function fitN(r,k){const f=r.cfg.fmt,L=f=='copa'?D.KO_SIZES:f=='grupos'?[8,12,16,32]:D.LIGA_SIZES;return L.filter(x=>x>=Math.max(2,k)&&x<=r.cfg.n).sort((a,b)=>a-b)[0]||r.cfg.n}
// ---- Mano a mano: revancha. Cuando los dos la piden, la misma sala vuelve a empezar como un torneo nuevo (tid nuevo para el historial),
// con los mismos clubes, tácticas y filosofías, y la localía invertida.
const esMano=r=>!!r&&!r.offline&&Number(r.cfg&&r.cfg.n)==2;
const RM_KEEP=new Set(['code','cfg','pl','order','chat','spec','offline','spd','timer','pub','rand','mm','kick','d2','touched']);
function homeOf(r){return r.cfg.fmt=='copa'?(r.br&&r.br[0]&&r.br[0][0]&&r.br[0][0].a)||null:(r.fx&&r.fx[0]&&r.fx[0][0]&&r.fx[0][0][0])||null}
function rematch(r){const h=homeOf(r),n=(r.rmn||0)+1;Object.keys(r).forEach(k=>{if(!RM_KEEP.has(k))delete r[k]});
 Object.assign(r,{tid:newTid(),phase:'pick',round:0,t:0,min:0,table:{},ms:[],rmn:n,touched:Date.now()});
 r.order.forEach(p=>{const P=r.pl[p];P.sus=[];P.inj={};P.ft={};P.ready=false;P.skip=false});
 if(r.mm){manoSorteo(r);return}
 maybeStart(r);if(homeOf(r)==h){if(r.cfg.fmt=='copa'){const t=r.br[0][0];[t.a,t.b]=[t.b,t.a];r.seedOrder=[t.a,t.b];r.alive=[t.a,t.b]}else r.fx=r.fx.map(rd=>rd.map(([a,b])=>[b,a]))}}
function giveToAI(r,p,why){const P=r.pl[p];if(!P||P.bot||P.ai)return;if(P.uid&&CFG.onAbandon&&why!='expulsado')try{CFG.onAbandon(P.uid,r.code)}catch(e){}
 P.tac0=P.tac;P.aiWhy=why;P.ai=1;P.bot=true;P.nm0=P.name;P.ouid=P.uid;P.uid=undefined;P.name='IA ('+P.name+')';P.ready=true;P.cb=null;P.tac={...P.tac,auto:1};(r.abn=r.abn||[]).push({p,at:Date.now(),why});push(r)}
// Volver a entrar: si el jugador se desconectó (o recargó la página) y la IA tomó su club, puede recuperarlo mientras nadie lo haya reclamado (mismo pid = mismo navegador).
function reclaim(code,pid){const r=rooms[code],P=r&&r.pl[pid];if(!P||!P.ai||!P.nm0||P.aiWhy!='tiempo'||r.offline||r.closed)return false;if((r.claims||[]).some(c=>c.team==P.team))return false;
 P.ai=undefined;P.bot=false;P.name=P.nm0;P.uid=P.ouid;P.tac={...P.tac,auto:P.tac0?P.tac0.auto:0};P.cb=null;P.lost=Date.now();P.ready=!['lobby','pre'].includes(r.phase);P.busy=0;
 r.abn=(r.abn||[]).filter(a=>a.p!==pid);r.touched=Date.now();push(r);return true}
const vacList=r=>{if(r.offline||r.closed||NOLIVE.includes(r.phase)||leftFrac(r)<=.5)return[];const cl=(r.claims||[]).map(c=>c.team);
 return r.order.filter(p=>{const P=r.pl[p];return P&&P.ai&&!cl.includes(P.team)&&(r.cfg.fmt!='copa'||!r.alive||r.alive.includes(P.team))})};
function vacInfo2(code){const r=rooms[code];if(!r)return null;const L=vacList(r);if(!L.length)return null;const T=Object.entries(r.table||{}).map(([id,q])=>({id,...q})).sort(cmpT).map(q=>q.id),e=D.catalog().find(x=>x.key==r.cfg.div)||{};
 return{room:r.code,comp:e.cat=='barrial'?e.title:(e.name||r.cfg.cup||(DIVS.find(d=>d.id==r.cfg.div)||{}).name||''),fmt:r.cfg.fmt,round:r.round||0,total:r.total||0,rd:r.rd||0,rounds:r.br?r.br.length:0,
  clubs:L.map(p=>{const t=r.pl[p].team,q=(r.table||{})[t]||{};return{team:t,club:TM[t].name,pos:T.indexOf(t)+1,pts:q.pts||0,pj:q.pj||0}})}}
function claim(code,pid,name,uid,phil,team){const r=rooms[code];if(!r||r.offline||r.closed)return{error:'Esa sala ya no existe o se cerró'};
 if(r.pl[pid]&&r.pl[pid].ai)return{error:'Perdiste tu lugar en esta sala: la IA tomó tu club por desconexión'};if(r.pl[pid])return{error:'Ya estás en esta sala'};
 if((r.claims||[]).some(c=>c.pid==pid))return{error:'Ya reservaste un club en esta sala'};if(isKicked(r,pid,uid))return{error:'El anfitrión te sacó de esta sala'};
 const v=vacList(r).find(p=>r.pl[p].team==team);if(!v)return{error:'Ese club ya no está disponible'};
 r.spec=r.spec||{};const sp=r.spec[pid]=r.spec[pid]||{name,cb:null,lost:0};sp.name=name;(r.claims=r.claims||[]).push({pid,team,name,uid,phil});applyClaims(r);push(r);
 return{ok:1,room:r.code,now:!!r.pl[pid]}}
function applyClaims(r){if(!r.claims||!r.claims.length||!['lobby','pre'].includes(r.phase))return;const cs=r.claims;r.claims=[];
 cs.forEach(c=>{const sp=r.spec&&r.spec[c.pid],p0=r.order.find(p=>r.pl[p]&&r.pl[p].ai&&r.pl[p].team==c.team);if(!sp||!p0||leftFrac(r)<=.5||(r.cfg.fmt=='copa'&&r.alive&&!r.alive.includes(c.team)))return;
  const old=r.pl[p0],P=Object.assign(sp,{team:c.team,tac:{...old.tac,auto:0},ready:false,bot:false,ai:undefined,phil:validPhil(c.phil),uid:c.uid,lost:0,name:c.name,sus:old.sus,res:sp.res||null});delete P.claim;
  r.order[r.order.indexOf(p0)]=c.pid;delete r.pl[p0];r.pl[c.pid]=P;delete r.spec[c.pid];if(!(r.part||(r.part=[])).includes(c.uid||c.pid))r.part.push(c.uid||c.pid);if(c.uid&&!(r.partU||(r.partU=[])).includes(String(c.uid)))r.partU.push(String(c.uid));r.touched=Date.now()});push(r)}
function abandonTick(r){if(r.mm)return;if(r.offline||r.closed||NOLIVE.includes(r.phase))return;const now=Date.now();r.order.slice().forEach(p=>{const P=r.pl[p];if(P&&!P.bot&&!P.ai&&P.lost&&now-P.lost>CFG.reconn*1000)giveToAI(r,p,'tiempo')});applyClaims(r)}
function pubList(){return Object.values(rooms).filter(pubAlive).map(r=>{const i=pubInfo(r),pick=r.phase=='pick',free=pick?Math.max(0,r.cfg.n-r.order.length):0;
 const vac=pick?0:vacList(r).length;
 return{code:r.code,oficial:r.pub.oficial?1:0,tpl:r.pub.oficial||undefined,name:r.pub.title||('Sala de '+r.pub.host),cat:i.cat,comp:i.comp,region:i.region,fmt:r.cfg.displayFmt||r.cfg.fmt,n:r.cfg.n,h:r.order.filter(p=>!r.pl[p].bot).length,free:pick?free:vac,vac,status:pick?(free>0?'esperando':'completa'):(vac>0?'juego':'completa'),left:pick&&isFinite(r.pub.closeAt)?Math.max(0,r.pub.closeAt-Date.now()):0,arr:ofFalta(r),phase:r.phase,round:r.round||0,total:r.total||0,rd:r.rd||0,spec:Object.keys(r.spec||{}).length}}).sort((a,b)=>(b.vac>0)-(a.vac>0)||b.h-a.h)}
// Cierra la sala el anfitrión (el primero en entrar) mientras espera jugadores.
function pubClose(b,pid){const r=rooms[txt(b.room,12).toLowerCase()];if(!r||!pubAlive(r))return{error:'Esa sala ya no existe o se cerró'};if(r.pub.oficial)return{error:'Las salas oficiales no se pueden cerrar'};if(r.phase!='pick')return{error:'Solo se puede cerrar mientras espera jugadores'};if(r.order[0]!=pid)return{error:'Solo el anfitrión puede cerrar la sala'};closePub(r,'anfitrion');return{ok:1}}
// op: 'create' (div,fmt,n,title) | 'play' (room) | 'watch' (room) | 'close' (room). Devuelve {room} o {error}.
const abMsg=u=>{const t=CFG.abBlock&&u&&CFG.abBlock(u);return t?'Estás bloqueado por abandonos reiterados hasta las '+new Date(t).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Argentina/Buenos_Aires'})+'. Podés volver a jugar entonces.':null};
function pubApi(b){const pid=txt(b.pid,40),op=b.op;if(['create','play','take'].includes(op)){const m=abMsg(b.uid);if(m)return{error:m}}const r0=pubApi0(b);if(r0&&r0.room&&!r0.error&&['create','play','take'].includes(op)&&b.uid&&CFG.abWarn){const w=CFG.abWarn(b.uid);if(w)r0.aviso=w}return r0}
function pubApi0(b){const pid=txt(b.pid,40),name=txt(b.name,16)||'Invitado';if(!pid)return{error:'Falta id'};
 if(b.op=='close')return pubClose(b,pid);
 if(b.op=='vacinfo'){const i=vacInfo2(txt(b.room,12).toLowerCase());return i?{vac:i}:{error:'Esa sala no tiene vacantes'}}
 if(b.op=='take'){const code=txt(b.room,12).toLowerCase(),r=claim(code,pid,name,b.uid,b.phil,String(b.team||''));return r.error?r:{room:r.room,esperando:!r.now}}
 for(const k in rooms){const r=rooms[k];if(r.pub&&pubAlive(r)&&r.pl[pid]&&!r.pl[pid].ai&&b.op!='watch')return{room:k}}   // ya estabas en una: volvés a esa
 if(b.op=='create'){const e=D.catalog().find(x=>x.key==b.div),fmt=b.fmt,n=Math.floor(+b.n);
  if(!e||!e.fmts.includes(fmt)||!(e.sizes[fmt]||[]).includes(n)||n<D.MIN_HUMANOS)return{error:'Configuración inválida: las salas públicas son de '+D.MIN_HUMANOS+' jugadores o más'};
  const fixed=CFG.externalClock?txt(b.room,12).toLowerCase():'';   // con reloj externo el código lo asigna quien aloja la sala (Worker); en Node lo elige el motor
  if(!fixed&&Object.keys(rooms).length>=60)return{error:'Servidor lleno'};
  let code=fixed;if(code){if(rooms[code])return{error:'Código de sala ocupado'}}else{do code='pub'+rnd().toString(36).slice(2,7);while(rooms[code]||code.length<8)}
  const er=act({a:'create',pid,name,room:code,phil:b.phil,uid:b.uid,cfg:{div:e.key,fmt,n}});if(er)return{error:er};
  rooms[code].pub={title:txt(b.title,b.oficial?60:28),host:name,closeAt:b.oficial?Infinity:Date.now()+CFG.pubWait*1000,created:Date.now(),oficial:b.oficial?txt(b.oficial,12):undefined};return{room:code}}
 const r=rooms[txt(b.room,12).toLowerCase()];if(!r||!pubAlive(r))return{error:'Esa sala ya no existe o se cerró'};
 if(b.op=='play'){if(r.phase!='pick'){const i=vacInfo2(r.code);return i?{vac:i}:{error:'La sala se llenó o ya empezó. Podés mirarla.'}}if(r.order.length>=r.cfg.n)return{error:'La sala se llenó o ya empezó. Podés mirarla.'};
  if(r.spec&&r.spec[pid])delete r.spec[pid];const er=act({a:'join',pid,name,room:r.code,phil:b.phil,uid:b.uid});return er?{error:er}:{room:r.code}}
 if(b.op=='watch'){if(r.pl[pid])return{room:r.code};r.spec=r.spec||{};
  // SRV-03: un espectador que pidió entrar pero nunca conectó su SSE (cb nulo) se descarta a los 30 s para no ocupar el cupo de 60.
  const now=Date.now();for(const q in r.spec){const s=r.spec[q];if(!s.cb&&!s.lost&&now-(s.made||0)>SPEC_TTL)delete r.spec[q]}
  if(!r.spec[pid]&&Object.keys(r.spec).length>=60)return{error:'La sala tiene demasiados espectadores'};
  r.spec[pid]=r.spec[pid]||{name,cb:null,lost:0,made:now};return{room:r.code}}
 return{error:'Pedido inválido'}}
// ---- Carreras offline (guardar/cargar). Solo se guarda en momentos seguros: pretemporada, entre fechas o torneo terminado (nunca con partidos en juego).
// snapshot() devuelve el torneo como texto; restore() lo vuelve a poner a andar. Los planteles no se guardan: salen de data.js y son siempre los mismos.
const SAVEPH=['pre','lobby','end'];
function snapshot(code){const r=rooms[code];if(!r||!r.offline||!SAVEPH.includes(r.phase)||(r.ms&&r.ms.length))return null;
 const {timer,sqc,ps,...rest}=r,pl={};Object.keys(r.pl).forEach(p=>{const {cb,res,lost,...q}=r.pl[p];pl[p]=q});return JSON.stringify({v:1,room:{...rest,pl}})}
// El once guardado apunta a los jugadores por su lugar en el plantel. Si el plantel cambió desde el guardado (pases, juveniles, actualización de
// datos), un puesto puede señalar a alguien que ya no está: se rearma con la misma formación y táctica. al: también si el arquero quedó cambiado.
function sanaXI(r,al){(r.order||[]).forEach(p=>{const P=r.pl[p],t=P&&P.tac;if(!P||!P.team||!t)return;const sq=squad(P.team),n=sq.length,xi=t.xi,hay=i=>Number.isInteger(+i)&&+i>=0&&+i<n;
  if(P.sus)P.sus=P.sus.filter(hay);['inj','ft'].forEach(k=>{for(const i in P[k]||{})if(!hay(i))delete P[k][i]});
  if(Array.isArray(xi)&&xi.length==11&&xi.every(hay)&&new Set(xi).size==11&&!(al&&sq[xi[0]].p!='POR'))return;
  t.xi=autoXI(sq,t.f,susOf(P),t.st);if(t.xi.some(i=>i<0))t.xi=autoXI(sq,t.f,null,t.st);capPk(t,sq)})}
// Abre una carrera guardada: primero carga los planteles propios de la carrera (sin eso se jugaba con los originales del juego) y después la sala.
// Las carreras viejas de Uruguay y las personalizadas no los guardaban: se crean acá, así una actualización de planteles no las toca más.
function careerOpen(car,state,o){car=careerEscala(car)||null;if(car&&REG&&!car.rosters&&Array.isArray(car.cats))car.rosters=REG.init(car.cats,id=>squadMode(id,false));
 if(car&&car.rosters)loadSquads(car.rosters);const r=restore(state,o);return r.error?r:{...r,car}}
function restore(json,o){o=o||{};if(!CFG.offline)return{error:'Cargar carreras solo funciona en modo offline'};let s;try{s=typeof json=='string'?JSON.parse(json):json}catch(x){return{error:'La carrera guardada está dañada'}}
 const r=s&&s.v==1&&s.room,pid=txt(o.pid,40);
 if(!r||!pid||!r.cfg||!r.pl||!Array.isArray(r.order)||!r.table||!SAVEPH.includes(r.phase)||!r.order.length||!r.order.every(p=>r.pl[p]&&(!r.pl[p].team||TM[r.pl[p].team])))return{error:'La carrera guardada es inválida o usa clubes que ya no existen'};
 const hum=r.order.filter(p=>!r.pl[p].bot);if(hum.length!=1)return{error:'La carrera guardada es inválida'};
 if(hum[0]!=pid){r.pl[pid]=r.pl[hum[0]];delete r.pl[hum[0]];r.order[r.order.indexOf(hum[0])]=pid}   // misma carrera aunque cambie el id del navegador
 let code=txt(r.code,12).toLowerCase();if(!/^[a-z0-9]{3,12}$/.test(code)||rooms[code])code='cpu'+rnd().toString(36).slice(2,7);
 escRoom(r);r.code=code;r.offline=true;r.touched=Date.now();r.ms=[];r.paused=false;r.spd=clamp(+o.speed||+r.spd||1,.25,100);if(!CFG.externalClock)r.timer=setInterval(()=>safeTick(r),1000/r.spd);rooms[code]=r;sanaXI(r,1);return{code}}
// ---- Historial de carreras: al terminar un torneo se informa el resultado de cada jugador con cuenta (CFG.onCareer lo define el servidor; en el navegador, el cliente).
// Online: solo jugadores con cuenta (uid, puesto por el servidor). Offline: el único jugador humano; el cliente envía el registro solo si tiene sesión iniciada.
function copaRes(r,t){if(r.cfg.reg)return regRes(r,t);let last=0,k=0;(r.br||[]).forEach((rd,i)=>{if(rd.some(x=>x.a==t||x.b==t)){last=rd.length;k=i}});if(r.cfg.prv)return'Eliminado en la '+r.cfg.prv.nom[k].toLowerCase();
 if(r.cfg.displayFmt=='grupos'&&(!last||(last==16&&r.cfg.l3)))return last?'Eliminado en los playoffs':'Eliminado en la fase de grupos';
 return last==1?'Finalista':last==2?'Eliminado en semifinales':last==4?'Eliminado en cuartos de final':last==8?'Eliminado en octavos de final':last==16?'Eliminado en dieciseisavos de final':last==32?'Eliminado en 32avos de final':'Eliminado en la ronda previa'}
// Clásicos ganados por un club en el torneo (nivel 'c' de la lista del dueño): gana por goles o por penales.
function clasicosGanados(r,t){let n=0;(r.hist||[]).forEach(rd=>(rd||[]).forEach(x=>{if(!x||(x.a!=t&&x.b!=t)||CL.nivel(x.a,x.b)!='c')return;const h=x.a==t,gf=h?x.ga:x.gb,gc=h?x.gb:x.ga;if(gf>gc||(gf==gc&&x.pen==t))n++}));return Math.min(n,99)}
// Resultado de un jugador en el torneo terminado: lo que se guarda en su historial y con lo que se calculan sus puntos y su nivel de DT.
function recDe(r,p){const P=r.pl[p];if(!P||P.bot||!P.team||!TM[P.team])return null;const cup=r.cfg.cup?cupOf(r.cfg.div):null,dv=cup?null:DIVS.find(d=>d.id==r.cfg.div),copa=r.cfg.fmt=='copa',rk=copa?null:rankOf(r),
  t=P.team,q=r.table[t]||{},champ=r.champ==t,pos=rk?(rk[t]||null):null;
 return{club:t,clubNombre:TM[t].name,comp:cup?cup.id:r.cfg.div,compNombre:cup?cup.title:dv?dv.name:(r.cfg.div=='all'?'Todas las divisiones':r.cfg.fixed?'Copa Argentina':String(r.cfg.div)),fmt:r.cfg.displayFmt||r.cfg.fmt,n:r.cfg.n,
   pos,resultado:!r.offline&&Number(r.cfg.n)==2?(r.wo?(champ?'Ganó por abandono':'Perdió por abandono'):champ?'Ganó el mano a mano':'Perdió el mano a mano'):champ?'Campeón':copa?copaRes(r,t):(pos?pos+'.º de '+r.cfg.n:'—'),campeon:champ,pj:copa?null:q.pj,g:copa?null:q.g,e:copa?null:q.e,p:copa?null:q.p,gf:copa?null:q.gf,gc:copa?null:q.ga,pts:copa?null:q.pts,clw:clasicosGanados(r,t),...(esMano(r)?{}:dtDe(r,t))}}
function recCareer(r){if(r.careered)return;r.careered=1;if(CFG.onEnd)try{CFG.onEnd(r)}catch(e){}if(!CFG.onCareer)return;
 const origen=r.offline?'offline':r.pub?'publica':r.rand||r.mm?'aleatoria':'privada',recs=[];
 r.order.forEach(p=>{const P=r.pl[p];if(!r.offline&&P&&!P.uid)return;const x=recDe(r,p);if(!x)return;const{competidores,competitivo}=competitivoInfo(r);
  recs.push({uid:P.uid,tid:r.tid,...x,mod:r.offline?'offline':r.cfg.cup&&cupOf(r.cfg.div)?'barrial':'clasico',origen,mix:r.cfg.mix?1:0,competitivo,humanos:competidores,fil:r.offline?null:(P.phil||'equilibrada'),
   ...(esMano(r)?(()=>{const o=r.order.map(q=>r.pl[q]).find(Q=>Q&&Q!==P&&Q.team);return{rivalUid:o&&!o.bot&&o.uid?o.uid:null,rivalClub:o?o.team:null}})():{}),at:Date.now()})});
 if(recs.length)try{CFG.onCareer(recs)}catch(e){console.error('carrera:',e.message)}}
// ---- Clásico personalizado: temporadas con ascensos y descensos.
// Una carrera = k categorías con n clubes cada una y ud ascensos/descensos entre categorías vecinas. La categoría del jugador se juega en una sala normal
// (cfg.div='custom', cfg.teams); las demás se simulan con simGame al cerrar la temporada. El estado es un objeto JSON simple que el navegador guarda en la ranura de carrera.
function simTab(teams,fmt,adj){const T={};teams.forEach(id=>T[id]={id,pts:0,g:0,gf:0,ga:0});
 const play=(a,b)=>{const m=simGame(a,b,{mix:false,teamAdj:adj}),A=T[a],B=T[b];A.gf+=m.ga;A.ga+=m.gb;B.gf+=m.gb;B.ga+=m.ga;if(m.ga>m.gb){A.pts+=3;A.g++}else if(m.ga<m.gb){B.pts+=3;B.g++}else{A.pts++;B.pts++}};
 for(let i=0;i<teams.length;i++)for(let j=i+1;j<teams.length;j++){const h=rnd()<.5,a=h?teams[i]:teams[j],b=h?teams[j]:teams[i];play(a,b);if(fmt=='liga2')play(b,a)}
 return Object.values(T).sort(cmpT)}
const simSeason=(t,f,adj)=>simTab(t,f,adj).map(q=>q.id);
const CXORD=['ar1','ar2','ar3','ar5','ar4','ar6'],CXLVL=[0,1,2,2,3,4,3,4],CXKS=[1,2,4,5,6,8],METRO=new Set(['sur','oeste','norte','caba'].flatMap(id=>(CUPS.find(c=>c.id==id)||{clubs:[]}).clubs).filter(id=>!TM[id].ra));   // los del Regional juegan esas copas, pero dependen del Consejo Federal (interior)
const isMetro=id=>METRO.has(id);
function careerNew(o){o=o||{};const lg=o.lg=='uy'?'uy':'ar',divs=(lg=='uy'?['uy1','uy2']:CXORD).map(id=>DIVS.find(d=>d.id==id)).filter(d=>d&&d.ok),lgSet=new Set(divs.flatMap(d=>d.teams.map(t=>t.id))),k=Math.floor(+o.k),n=Math.floor(+o.n),ud=Math.floor(+o.ud),fmt=o.fmt,me=o.me||{};
 if(!CXKS.includes(k)||k>divs.length)return{error:'Cantidad de categorías inválida'};
 if(!D.CUSTOM_LIGA_SIZES.includes(n))return{error:'Equipos por categoría: número par, de 4 a 30'};
 if(!['liga1','liga2','mixto'].includes(fmt))return{error:'Formato inválido'};
 if(k>1&&!(ud>=1&&ud*2<=n))return{error:'Ascensos y descensos inválidos para '+n+' equipos'};
 const mc=Math.floor(+me.cat);if(!TM[me.club])return{error:'Elegí tu club'};if(!(mc>=0&&mc<k))return{error:'Categoría de tu club inválida'};
 const picks=Array.from({length:k},(_,i)=>{const a=o.picks&&o.picks[i];return Array.isArray(a)?a.filter(id=>id!==me.club):[]});picks[mc].unshift(me.club);
 const used=new Set();for(const a of picks){if(a.length>n)return{error:'Elegiste más clubes de los que entran en una categoría'};for(const id of a){if(!TM[id])return{error:'Club inexistente: '+id};if(used.has(id))return{error:'Un club está elegido en dos lugares'};used.add(id)}}
 const cats=[];for(let i=0;i<k;i++){const need=n-picks[i].length;   // lo que falta se completa al azar: primero con clubes de esa categoría real y, si no alcanzan, con cualquier club libre (B Metro prefiere metropolitanos, Federal A del interior)
  let add=shuf(divs[i].teams.map(t=>t.id).filter(id=>!used.has(id))).slice(0,need);add.forEach(id=>used.add(id));
  if(add.length<need){const tr=divs[i].id=='ar3'?true:divs[i].id=='ar5'?false:null,fr=Object.keys(TM).filter(id=>!used.has(id)&&!TM[id].hid&&(lg=='ar'||lgSet.has(id))),pf=tr===null?[]:fr.filter(id=>isMetro(id)===tr),rest=[...shuf(pf),...shuf(fr.filter(id=>!pf.includes(id)))].slice(0,need-add.length);rest.forEach(id=>used.add(id));add=add.concat(rest)}
  cats.push({div:divs[i].id,name:divs[i].name,teams:[...picks[i],...add]})}
 const playoff=Math.max(2,Math.min(n,Math.floor(+o.playoff)||Math.min(n,n>=16?8:n>=8?4:2))),mixLegs=+o.mixLegs==2?2:1;const car={v:2,esc:2,lg,mode:'pers',season:2027,k,n,ud:k>1?ud:0,fmt,playoff:fmt=='mixto'?playoff:undefined,mixLegs:fmt=='mixto'?mixLegs:undefined,cats,me:{club:me.club,cat:mc},hist:[],last:null,spd:clamp(+o.spd||1,.25,100)};if(REG){car.rosters=REG.init(cats,id=>squadMode(id,false));loadSquads(car.rosters)}car.pre=preGen(car);return car}   // la personalizada también lleva sus planteles: mercado, edades y retiros funcionan igual que en la realista
// ---- Modo realista (bloque 1): las 6 divisiones con sus clubes y tamaños reales del juego, una tabla por categoría, vías metro/federal y cupos configurables por temporada.
// Cupos [Primera↔Nacional, Nacional↔3.ª categoría (total), B Metro↔C, C↔Promocional]. Para otra temporada se agrega una entrada: RCUP[2027]=[...]. (Pendiente de confirmar con reglamento.)
const RCUP={2026:[2,4,2,1],2027:[2,4,2,1]},RFMT={ar1:'liga1',ar2:'liga1',ar3:'liga2',ar5:'liga1',ar4:'liga1',ar6:'liga2',ar7:'liga2',ar8:'liga2'};
function realNew(o){o=o||{};if(o.lg=='uy')return uyNew(o);const divs=CXORD.map(id=>DIVS.find(d=>d.id==id)),club=o.me&&o.me.club;if(!TM[club])return{error:'Elegí tu club'};
 const cats=divs.map(d=>({div:d.id,name:d.name,teams:d.teams.map(t=>t.id)}));cats.push(...catsInter(cats));const mc=cats.findIndex(c=>c.teams.includes(club));if(mc<0)return{error:'Ese club no está en ninguna división'};
 const car={v:3,esc:2,mode:'real',season:2027,k:8,n:0,ud:0,cup:RCUP[2027].slice(),fmts:cats.map(c=>RFMT[c.div]),...zonas27(cats,d=>!(o.zonas=='azar'&&cats[mc].div==d)),prom:Object.fromEntries(cats[0].teams.map(id=>[id,((D.AR_PROM_PREV||{})[id]||[]).filter(x=>x!=null).map(x=>[x,32])])),adapt:{},cats,me:{club,cat:mc},hist:[],last:null,spd:clamp(+o.spd||1,.25,100)};if(REG){car.rosters=REG.init(cats,id=>squadMode(id,false));loadSquads(car.rosters)}/* La pretemporada de las otras cinco divisiones se calcula al cerrar la primera temporada, no al elegir club. Evita bloquear la interfaz antes de mostrar el primer partido. careerClose conserva el cálculo de respaldo cuando car.pre aún no existe. */car.cq=copaQual(cats[0].teams,Object.fromEntries(cats.map(c=>[c.div,c.teams])));car.cp=copaInit(car);car.lib=libInit(car,libG0(car));car.sud=sudInit(car,sudG0(car),car.lib);return car}
// ---- Realista bloque 2: Primera Nacional, Primera C y Promocional Amateur se juegan por zonas (2 ruedas) + final y reducido.
// La zona del jugador se juega en una sala normal (liga de 2 ruedas, cfg.zone/cfg.zl); la otra zona y las fases finales se simulan al cerrar la temporada.
// Cada formato es un dato (RZ): zs = tamaños de zona, red = puestos que van al reducido. Reducidos de C (2.º a 7.º) y Promocional (2.º a 4.º): ida y vuelta, define el mejor ubicado (local la vuelta). Pendiente: interzonales.
const RZ={ar1:{zs:[15,15]},ar5:{zs:[9,9,9,9]},ar2:{zs:[18,18],red:[2,8]},ar4:{zs:[14,14],red:[2,7]},ar6:{zs:[8,8],red:[2,4]}};
const RZL={
 ar1u:[{a:1,b:16,k:'R',t:'Clasifica a los playoffs',w:'z'},{a:30,b:30,k:'D',t:'Descenso a Primera Nacional (tabla anual)',w:'a'}],
 ar1:[{a:1,b:8,k:'R',t:'Clasifica a los playoffs (8 por zona)',w:'z'},{a:29,b:30,k:'D',t:'Descenso a Primera Nacional (tabla anual)',w:'a'}],
 ar3:[{a:1,b:1,k:'F',t:'Ascenso directo a Primera Nacional'},{a:2,b:9,k:'R',t:'Reducido por el 2.º ascenso'},{a:22,b:23,k:'D',t:'Descenso a Primera C'}],
 ar2:[{a:1,b:1,k:'F',t:'Final por el 1.er ascenso'},{a:2,b:8,k:'R',t:'Reducido por el 2.º ascenso'},{a:17,b:18,k:'D',t:'Descenso directo'}],
 ar5:[{a:1,b:4,k:'F',t:'Zona Campeonato (por el 1.er ascenso)'},{a:5,b:9,k:'R',t:'Zona Reválida (por el 2.º ascenso)'}],
 ar4:[{a:1,b:1,k:'F',t:'Final por el 1.er ascenso'},{a:2,b:7,k:'R',t:'Reducido por el 2.º ascenso'},{a:14,b:14,k:'D',t:'Último de zona: juega por no descender'}],
 ar6:[{a:1,b:1,k:'F',t:'Final por el ascenso'},{a:2,b:4,k:'R',t:'Reducido (el ganador juega la promoción con Primera C)'}],
 ar7:[{a:1,b:2,k:'R',t:'Octavos de final: los que pasan cuartos suben al Federal A'},{a:7,b:8,k:'D',t:'Descenso al Regional Amateur'}],
 ar8:[{a:1,b:1,k:'F',t:'Clasifica a la fase final de su región'},{a:2,b:2,k:'R',t:'Clasifican los mejores segundos'}]};
// Las carreras guardadas conservan sus tamaños de 2026 (B Metro 22, Federal A 37, Promocional 17): las zonas y la leyenda salen de la cantidad real de clubes.
const rzs=(div,n)=>{const zs=RZ[div].zs;if(zs.reduce((a,b)=>a+b,0)==n)return zs;const k=zs.length,b=Math.floor(n/k),x=n%k;return zs.map((_,i)=>b+(i>=k-x?1:0))};
// Leyenda de una categoría de la carrera. En el Federal A avisa el descenso si existe el Argentino del Interior; en el Regional, cuántos puestos clasifican en la región r.
const rzlCar=(car,i,r)=>{const c=car.cats[i],L=rzlOf(c.div,c.teams.length,car.f27);if(c.div=='ar5'&&car.cats.length==8)return L.map((z,j)=>j==L.length-1?{...z,t:'Zona Reválida (por el 2.º ascenso; los 2 últimos de cada grupo bajan al Argentino del Interior)'}:z);
 if(c.div=='ar8'&&r!=null){const g=grRegion(car,r).length,q=regCupo(g),d=Math.floor(q/g),x=q%g;return[...(d?[{a:1,b:d,k:'F',t:'Clasifica a la fase final de su región'}]:[]),...(x?[{a:d+1,b:d+1,k:'R',t:d?'Clasifican los '+x+' mejores '+(d==1?'segundos':'terceros'):'Clasifican los '+x+' mejores'}]:[])]}return L};
const rzlOf=(div,n,f27)=>div=='ar1'&&f27?RZL.ar1u:div=='ar3'?RZL.ar3.map(z=>z.k=='D'?{...z,a:n-1,b:n}:z):div=='ar5'&&n>36?[RZL.ar5[0],{a:5,b:5,k:'F',t:'Zona Campeonato solo en las zonas de 10; en las de 9 va a Reválida'},{...RZL.ar5[1],a:6,b:10}]:RZL[div];
// Clásicos reales (lista del usuario): cada par se separa en zonas distintas para poder jugarse en las fechas interzonales.
const CLAS={ar1:'boca-river,independiente-racing,sanlorenzo-huracan,estudiantes-gimnasia,rosario-newells,banfield-lanus,belgrano-talleres,argentinos-platense,tigre-velez,union-sarmiento,atletico-centralcba,aldosivi-defensa,barracas-riestra,estudiantesrc-instituto,gimnasiamza-rivadavia',
 ar2:'allboys-nuevachicago,ferro-defensoresbelgrano,madryn-santelmo,sanmartinsj-racingcba,chaco-rafaela,sanmartintuc-gimnasiajujuy,moron-almirantebrown,estudiantesba-almagro,losandes-temperley,mitre-guemes,tristansuarez-quilmes,ciudadbolivar-agropecuario,colon-patronato,centralnorte-gimnasiatiro,godoycruz-maipu,sanmiguel-midland,colegiales-acassuso,atlanta-chacarita'};
const CLP=Object.values(CLAS).flatMap(x=>x.split(',').map(p=>p.split('-')));
/* Federal A: 4 zonas regionales (Centro, Norte, Oeste, Sur) de 9 con los 36 clubes de 2027 (en 2026 fueron 37: una de 10 y tres de 9).
   «club:región/alternativa» (c, n, o, s). La pertenencia no es al azar: cada club va a su región; si una región supera su tope
   (p. ej. por descensos del Nacional), los que sobran pasan a su región alternativa (limítrofe), primero los recién llegados.
   Las primeras 36 claves son los clubes 2027 (FA_BASE); los demás son clubes del interior que pueden bajar, ubicados por su ciudad.
   E5: Ciudad de Bolívar pasa a Oeste, la zona oficial que jugó en el Federal A 2023 y 2024 (con Atenas, Monte Maíz,
   Huracán Las Heras y San Martín de Mendoza). Los otros 7 dudosos no tienen una temporada oficial comparable: sin cambios. */
const FA_REG=Object.fromEntries(('nuevejulio:c/n defbelgranovr:c/s douglashaig:c/s linqueno:c/o escobar:c/s gimcdu:c/n gimchivilcoy:c/s indchivilcoy:c/s juventudunidag:c/n sportivobelgrano:c/o '+
 'lasparejas:c/o zapla:n/o bmitre:n/c bocaunidos:n/c vilelas:n/c guemes:n/o antoniana:n/o sarmientolb:n/o soldeamerica:n/c argmontemaiz:o/c '+
 'atenas:o/c atsanmartinmza:o/n costabrava:o/s rincon:o/s fadep:o/n huracanlh:o/n juventudsl:o/c pacificoga:o/s alvarado:s/c circulo:s/c '+
 'germinal:s/o gbrown:s/o huracaniw:s/c kimberley:s/c olimpo:s/o villamitre:s/o '+
 'sanmartinformosa:n/c tucumancentral:n/o sarmientores:n/c cipolletti:o/s soldemayo:s/o santamarina:s/c agropecuario:c/s rafaela:c/n ciudadbolivar:o/c colon:c/n '+
 'patronato:c/n union:c/n newells:c/o rosario:c/o estudiantes:c/s gimnasia:c/s sarmiento:c/o atletico:n/o centralcba:n/o centralnorte:n/o '+
 'chaco:n/c gimnasiajujuy:n/o gimnasiatiro:n/o mitre:n/o sanmartintuc:n/o gimnasiamza:o/n rivadavia:o/n maipu:o/n godoycruz:o/n sanmartinsj:o/n '+
 'estudiantesrc:o/c belgrano:o/c talleres:o/c instituto:o/c racingcba:o/c aldosivi:s/c madryn:s/o').split(' ').map(x=>{const[id,r]=x.split(':');return[id,r.split('/')]})),FA_BASE=new Set(Object.keys(FA_REG).slice(0,36));
// Los clubes del Argentino del Interior y del Regional que pueden subir: la zona del Federal A sale de su región (en Centro, los de Santiago, Catamarca y La Rioja van al Norte).
{const F=['n/o','n/c','c/n','o/c','o/n','c/s','s/c','s/o'],noa=new Set((CUPS.find(c=>c.id=='noa')||{clubs:[]}).clubs);Object.entries(D.REGDE).forEach(([id,r])=>{if(!FA_REG[id])FA_REG[id]=(r==3&&noa.has(id)?'n/o':F[r]).split('/')})}
function fedZones(ids){const R=['c','n','o','s'],N=ids.length,base=Math.floor(N/4),nat=R.map(r=>ids.filter(id=>(FA_REG[id]||[])[0]==r).length),
 ord=R.map((r,i)=>i).sort((x,y)=>nat[y]-nat[x]||x-y),cap=R.map((r,i)=>base+(ord.indexOf(i)<N%4?1:0)),Z=R.map(()=>[]),sin=[];
 ids.forEach(id=>{const g=FA_REG[id];if(g)Z[R.indexOf(g[0])].push(id);else sin.push(id)});
 const libre=()=>{let b=-1;Z.forEach((z,i)=>{if(cap[i]-z.length>0&&(b<0||cap[i]-z.length>cap[b]-Z[b].length))b=i});return b};
 Z.forEach((z,i)=>{const cand=[...z.filter(id=>!FA_BASE.has(id)),...z.filter(id=>FA_BASE.has(id)).reverse()];for(const id of cand){if(z.length<=cap[i])break;const alt=R.indexOf(FA_REG[id][1]),j=Z[alt].length<cap[alt]?alt:libre();if(j<0)break;z.splice(z.indexOf(id),1);Z[j].push(id)}});
 sin.forEach(id=>{const j=libre();Z[j<0?0:j].push(id)});return Z}
const zsplit=(ids,zs,div)=>{if(div=='ar5')return fedZones(ids).map(z=>shuf(z));const set=new Set(ids),Z=zs.map(()=>[]),pr=div&&CLAS[div]&&zs.length==2?shuf(CLAS[div].split(',').map(p=>p.split('-')).filter(p=>p.every(t=>set.has(t)))):[],used=new Set();
 pr.forEach(([a,b])=>{const i=Z[0].length<zs[0]&&(Z[1].length>=zs[1]||rnd()<.5)?0:1,j=1-i;if(Z[i].length<zs[i]&&Z[j].length<zs[j]){Z[i].push(a);Z[j].push(b);used.add(a);used.add(b)}});
 const rest=shuf(ids.filter(t=>!used.has(t)));Z.forEach((z,i)=>{while(z.length<zs[i]&&rest.length)z.push(rest.pop())});return Z.map(z=>shuf(z))};
// ---- Formatos 2027 (car.f27): Primera en tabla única; Primera Nacional y Primera C con interzonales (car.izp) y zonas reales (car.zr) o sorteadas.
// Parejas de una división: en Primera, los cruces de 2027 y después los clásicos de CLAS; en las otras, primero los clásicos. Los que quedan sin pareja se cruzan por región y el resto al azar.
const enPares=t=>t.split(',').map(p=>p.split('-'));
function pares27(ids,div){const set=new Set(ids),used=new Set(),out=[],add=([a,b])=>{if(a!=b&&set.has(a)&&set.has(b)&&!used.has(a)&&!used.has(b)){used.add(a);used.add(b);out.push([a,b])}},cl=CLAS[div]?enPares(CLAS[div]):[],
  rv=k=>ids.flatMap(id=>((CL.RIV&&CL.RIV[id])||[]).filter(x=>x[1]=='p'&&(!k||CL.nivel(id,x[0])=='c')).map(x=>[id,x[0]]));
 if(div=='ar1'){enPares(D.AR27.prim).forEach(add);cl.forEach(add)}else{cl.forEach(add);rv(1).forEach(add);rv(0).forEach(add);if(div=='ar2')D.AR27.iz.ar2.flatMap(enPares).forEach(add)}
 const L=shuf(ids.filter(id=>!used.has(id)));while(L.length>1){const a=L.pop(),j=L.findIndex(b=>(RGN[a]||[]).some(g=>(RGN[b]||[]).includes(g)));out.push([a,L.splice(j<0?L.length-1:j,1)[0]])}return out}
// Zonas de la temporada. real(div): usar las del sorteo 2027 (solo si los clubes son exactamente esos). Por sorteo, cada pareja se reparte en zonas distintas y se cruza en la primera fecha interzonal.
const IZN={ar2:1,ar4:3};
function zonas27(cats,real){const zones={},izp={},zr={};let zn,zg;cats.forEach(c=>{if(c.div=='ar7'){zones.ar7=zonInter(c.teams);return}if(c.div=='ar8'){const x=zonReg(c.teams);zones.ar8=x.Z;zn=x.N;zg=x.G;return}if(!RZ[c.div]||c.div=='ar1')return;const zs=rzs(c.div,c.teams.length),n=IZN[c.div],Z=n&&D.AR27.zonas[c.div].map(z=>z.split(','));
  if(!n||zs[0]!=zs[1]){zones[c.div]=zsplit(c.teams,zs,c.div);return}
  if(real&&real(c.div)&&Z.flat().length==c.teams.length&&Z.flat().every(id=>c.teams.includes(id))){zones[c.div]=Z;izp[c.div]=D.AR27.iz[c.div].map(enPares);zr[c.div]=1;return}
  const P=shuf(pares27(c.teams,c.div)).map(([a,b])=>rnd()<.5?[a,b]:[b,a]),m=P.length;zones[c.div]=[P.map(q=>q[0]),P.map(q=>q[1])];
  izp[c.div]=Array.from({length:n},(_,k)=>{const d=k*Math.floor(m/n);return P.map((q,i)=>{const b=P[(i+d)%m][1];return(i+k)%2?[b,q[0]]:[q[0],b]})})});return{zones,izp,zr,zn,zg,f27:1}}
// ---- Argentino del Interior (ar7) y Regional Amateur (ar8), las dos categorías que siguen al Federal A en las carreras realistas (27/12/2026).
// Interior: 64 clubes, 8 regiones de 8, dos ruedas; los 2 primeros van a octavos (partido único) y los 4 que ganan cuartos suben. Bajan los 2 últimos de cada región.
// Regional: los demás clubes, por región, en grupos de 4 o 5 a dos ruedas; después, llave regional a ida y vuelta: los dos finalistas de cada región suben.
// Las cantidades del Interior son las anunciadas para 2027; la fase final y los cupos con el Federal A son una adaptación (el reglamento no salió).
const VEC8=[[1,3,4],[0,2,3],[1,5,3],[0,4,2,5,1],[3,0,7,6],[2,6,3],[5,7,4],[6,4]],reg8=id=>D.REGDE[id]!=null?D.REGDE[id]:3,regIx=(()=>{const m={};D.RREG.forEach(g=>g[1].forEach((id,i)=>m[id]=i));return m})();
function catsInter(cats){const used=new Set(cats.flatMap(c=>c.teams)),pool=[...new Set([...D.INT27.flat(),...D.RREG.flatMap(g=>g[1]),'ra_9dejuliom'])].filter(id=>TM[id]&&!used.has(id)),en=new Set(),I=D.INT27.map((l,r)=>{const z=l.filter(id=>pool.includes(id)),f=pool.filter(id=>!z.includes(id)&&!D.INT27.flat().includes(id)&&reg8(id)==r).sort((a,b)=>TM[b].r-TM[a].r);while(z.length<8&&f.length)z.push(f.shift());z.forEach(id=>en.add(id));return z}).flat();
 return[{div:'ar7',name:'Argentino del Interior',teams:I},{div:'ar8',name:'Regional Amateur',teams:pool.filter(id=>!en.has(id))}]}
// Reparte por región con un mínimo y un máximo: lo que sobra pasa a la región vecina más cercana con lugar, de a un club por tramo del camino (así nadie cruza el país).
function porRegion(ids,lo,hi){const Z=D.REG8.map(()=>[]);ids.forEach(id=>Z[reg8(id)].push(id));
 const cam=(a,ok)=>{const pv={[a]:-1},q=[a];for(const u of q){if(u!=a&&ok(u)){const p=[u];while(pv[p[0]]!=-1)p.unshift(pv[p[0]]);return p}for(const v of VEC8[u])if(pv[v]==null){pv[v]=u;q.push(v)}}return null},
  mueve=p=>{for(let i=p.length-2;i>=0;i--){const u=p[i],v=p[i+1],L=Z[u],j=L.map((id,k)=>[reg8(id)==v?0:reg8(id)==u?1:2,-k,k]).sort((x,y)=>x[0]-y[0]||x[1]-y[1])[0][2];Z[v].push(L.splice(j,1)[0])}};
 for(let t=0;t<999;t++){const s=Z.findIndex(z=>z.length>hi);if(s<0)break;const p=cam(s,u=>Z[u].length<hi);if(!p)break;mueve(p)}
 for(let t=0;t<999;t++){const s=Z.findIndex(z=>z.length<lo);if(s<0)break;const p=cam(s,u=>Z[u].length>lo);if(!p)break;mueve(p.reverse())}return Z}
const zonInter=ids=>porRegion(ids,8,8).map(z=>shuf(z));
// Grupos del Regional: clubes vecinos (el orden de RREG sigue las zonas reales), con un corte distinto cada temporada.
function zonReg(ids){const Z=[],N=[],G=[];porRegion(ids,12,40).forEach((l,r)=>{const L=l.map(id=>[regIx[id]!=null&&reg8(id)==r?regIx[id]:rnd()*l.length,id]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]),c=Math.floor(rnd()*5),o=[...L.slice(c),...L.slice(0,c)],g=Math.ceil(o.length/5);let i=0;for(let j=0;j<g;j++){const n=Math.floor(o.length/g)+(j<o.length%g?1:0);Z.push(o.slice(i,i+n));N.push(D.REG8[r]+' · Grupo '+(j+1));G.push(r);i+=n}});return{Z,N,G}}
const grRegion=(car,r)=>car.zg.map((x,j)=>x==r?j:-1).filter(j=>j>=0),regCupo=g=>g<=6?8:16;
// Nombre de una zona, para las tablas y el resumen
const znom=(car,div,j)=>div=='ar7'?'Región '+D.REG8[j]:div=='ar8'?(car.zn||[])[j]||'':'Zona '+'ABCD'[j];
// Zonas que se juegan en la sala del jugador: en el Interior, la suya; en el Regional, todas las de su región; en el resto, la categoría completa (null).
function misZonas(car){const d=car.cats[car.me.cat].div;if(d!='ar7'&&d!='ar8')return null;const Z=car.zones[d],j=Z.findIndex(z=>z.includes(car.me.club));return d=='ar7'?[j]:grRegion(car,car.zg[j])}
const misClubes=car=>{const m=misZonas(car),c=car.cats[car.me.cat];return m?m.flatMap(j=>car.zones[c.div][j]):c.teams};
const pjDe=(q,z)=>q.pj||2*(z.length-1),cmpProm=(x,y)=>y.v-x.v||y.d-x.d||y.f-x.f;
// Tablas de todas las zonas de la categoría i: la sala del jugador (table) para las suyas y la simulación (car.pre) para las demás.
const tabsInter=(car,i,table)=>car.zones[car.cats[i].div].map((z,j)=>{const p=car.pre&&car.pre[i]&&car.pre[i].z&&car.pre[i].z[j];return p?preTab(p,z):table&&i==car.me.cat?table.filter(q=>z.includes(q.id)).sort(cmpT):preTab(preZ(z,'liga2',careerTeamAdj(car)),z)});
// Siembra: primero los ganadores de zona, después los segundos, y así; dentro de cada puesto, por puntos, diferencia y goles por partido (los grupos no tienen todos la misma cantidad de clubes).
const siembra=(Ts,n)=>{const o=[];for(let k=0;o.length<n&&k<9;k++)o.push(...Ts.map(t=>t[k]&&{id:t[k].id,v:t[k].pts/pjDe(t[k],t),d:(t[k].gf-t[k].ga)/pjDe(t[k],t),f:t[k].gf/pjDe(t[k],t)}).filter(Boolean).sort(cmpProm).map(x=>x.id));return o.slice(0,n)};
// Fase final que le toca al club del jugador al terminar las zonas: {sd, pos, n, legs, name} o null si no clasificó. El motor la siembra; la interfaz la juega en una sala de copa.
function interDue(car,table){const c=car&&car.cats&&car.cats[car.me.cat];if(!c||(c.div!='ar7'&&c.div!='ar8')||!Array.isArray(table)||(car.kd&&car.kd.y==car.season))return null;const m=misZonas(car),i=car.me.cat,T=c.div=='ar7'?tabsInter(car,i,table):m.map(j=>table.filter(q=>car.zones.ar8[j].includes(q.id)).sort(cmpT)),n=c.div=='ar7'?16:regCupo(m.length),sd=siembra(T,n),pos=sd.indexOf(car.me.club)+1;
 return pos?{sd,pos,n,legs:c.div=='ar7'?1:2,name:c.div=='ar7'?'Fase final':'Región '+D.REG8[car.zg[m[0]]]}:null}
// Cierre de la categoría i. Devuelve el orden completo (los que suben, primero; los que bajan, al final), el campeón y las llaves para el resumen.
function interClose(car,i,table,adj){const d=car.cats[i].div,Z=car.zones[d],T=tabsInter(car,i,table),kd=car.kd&&car.kd.y==car.season&&i==car.me.cat?car.kd.r:null,pto={};T.forEach(t=>t.forEach((q,k)=>pto[q.id]={k,v:q.pts/pjDe(q,t),d:q.gf-q.ga,f:q.gf}));
 const por=l=>l.sort((x,y)=>pto[x].k-pto[y].k||cmpProm(pto[x],pto[y])),resto=ex=>{const s=new Set(ex);return por(Z.flat().filter(id=>!s.has(id)))};
 if(d=='ar7'){const K=kd||poSim(siembra(T,16),'Fase final',1,adj),up=K.rds[1].m.map(m=>m.w).sort((a,b)=>(b==K.champ)-(a==K.champ)),down=por(T.flatMap(t=>t.slice(-2).map(q=>q.id)));
  return{champ:K.champ,order:[...up,...resto([...up,...down]),...down],rep:{red:K.rds.map(r=>({n:'Fase final · '+r.n,m:r.m})),nota:'Los cuatro ganadores de cuartos suben al Federal A; semifinales y final definen al campeón.'}}}
 const mia=i==car.me.cat?car.zg[misZonas(car)[0]]:-1,up=[],ch=[],reg=D.REG8.map((n,r)=>{const g=grRegion(car,r),K=r==mia&&kd?kd:poSim(siembra(g.map(j=>T[j]),regCupo(g.length)),'Región '+n,2,adj),f=K.rds[K.rds.length-1].m[0];ch.push(K.champ);up.push(f.a,f.b);return{n:'Región '+n,champ:K.champ,rds:K.rds}});
 return{champ:mia>=0?ch[mia]:ch[0],champs:ch,order:[...up,...resto(up)],rep:{reg,mia:mia>=0?mia:undefined}}}
// Interzonales: la única de la rueda va en la fecha 7; si son tres, en la 4, la 8 y la 12.
const izMix=(R,I)=>{const o=R.slice();(I.length==1?[7]:[4,8,12]).forEach((p,k)=>{if(I[k])o.splice(p-1,0,I[k])});return o},izInv=F=>F.map(([a,b])=>[b,a]);
const primZ=car=>car.zones&&car.zones.ar1||[car.cats.find(c=>c.div=='ar1').teams];
// Fixture de Primera 2027: 15 + 15 fechas. Se juega una vez con los otros 29 y otra más con el rival emparejado: ese cruce cae una vez en cada torneo, con la localía invertida.
function primFx27(ids){const n=ids.length,m=n/2,M=shuf(pares27(ids,'ar1')).map(q=>rnd()<.5?q:[q[1],q[0]]),a=[...M.map(q=>q[0]),...M.map(q=>q[1])],ent=(x,y,p)=>{p[x]=y;p[y]=x;return p},N=m;   // el club i y el i+m son la pareja i
 // base: dos mitades que juegan entre sí y contra la otra (se puede remezclar; con el fixture circular, los clásicos quedarían todos en una sola fecha)
 const R=[];for(let k=0;k<m;k++){const p=Array(n);for(let i=0;i<m;i++){const j=((2*k-i)%m+m)%m;if(i<j){ent(i,j,p);ent((i+1)%m+m,(j+1)%m+m,p)}}ent(k,(k+1)%m+m,p);R.push(p)}
 for(let d=2;d<m;d++){const p=Array(n);for(let i=0;i<m;i++)ent(i,(i+d)%m+m,p);R.push(p)}
 const cl=()=>{const p=Array(n);for(let i=0;i<m;i++)ent(i,i+m,p);return p},rest=shuf(R),T=[[cl(),...rest.slice(0,m-1)],[cl(),...rest.slice(m-1)]];
 // reparto en las fechas: entre dos fechas del mismo torneo se intercambian grupos cerrados de clubes, sin cambiar los rivales de cada torneo
 T.forEach(t=>{for(let k=0;k<400;k++){const i=Math.floor(rnd()*N),j=Math.floor(rnd()*N);if(i==j)continue;const v=new Set();for(let u=0;u<n;u++){if(v.has(u))continue;const g=[];let x=u;do{g.push(x,t[i][x]);x=t[j][t[i][x]]}while(x!=u);g.forEach(y=>v.add(y));if(rnd()<.5)g.forEach(y=>{const q=t[i][y];t[i][y]=t[j][y];t[j][y]=q})}}});
 // localías: mitad y mitad en cada torneo, sin rachas largas y con el clásico invertido en el Clausura
 for(let tr=0;;tr++){const F=[...T[0],...T[1]],L=F.map(()=>Array(n).fill(0)),E=[],cla={},pone=(f,u,v,o)=>{L[f][u]=o;L[f][v]=1-o};
 F.forEach((p,f)=>p.forEach((v,u)=>{if(u>v)return;if(v-u==m&&cla[u]){cla[u].f2=f;pone(f,u,v,1-L[cla[u].f][u]);return}const e={u,v,f};pone(f,u,v,rnd()<.5?1:0);E.push(e);if(v-u==m)cla[u]=e}));
 const costo=u=>{let c=0,s=0,run=0,ap=0;for(let f=0;f<2*N;f++){const x=L[f][u];s+=x;if(f==N-1)ap=s;run=f&&x==L[f-1][u]?run+1:1;if(run==2)c+=.3;else if(run>2)c+=run*run/2}return c+(Math.max(0,Math.abs(ap-N/2)-.5)+Math.max(0,Math.abs(s-ap-N/2)-.5)+Math.abs(s-N))*6},C=a.map((_,u)=>costo(u)),
  gira=e=>{pone(e.f,e.u,e.v,1-L[e.f][e.u]);if(e.f2!=null)pone(e.f2,e.u,e.v,1-L[e.f2][e.u])},K=45000;
 for(let k=0;k<K;k++){const e=E[Math.floor(rnd()*E.length)];gira(e);const x=costo(e.u),y=costo(e.v),d=x+y-C[e.u]-C[e.v];if(d<=0||rnd()<Math.exp(-d/(3*(1-k/K)+.02))){C[e.u]=x;C[e.v]=y}else gira(e)}
 if(tr<8&&a.some((_,u)=>{const q=L.map(f=>f[u]).join(''),ap=q.slice(0,N).split('1').length-1,s=q.split('1').length-1;return s!=N||ap<(N-1)/2||ap>(N+1)/2||/0000|1111/.test(q)}))continue;   // un club con cuatro seguidos en la misma condición o localías desparejas: se vuelve a armar
 return F.map((p,f)=>shuf(p.map((v,u)=>L[f][u]?[a[u],a[v]]:null).filter(Boolean)))}}
// Descensos de Primera 2027: el último de la tabla anual y el último del promedio (temporadas anteriores en prom + la actual). Si es el mismo club, baja también el penúltimo de la anual.
function primDesc(AN,prom){const pm=AN.map(q=>{const h=(prom&&prom[q.id])||[],pts=h.reduce((s,x)=>s+x[0],q.pts),pj=h.reduce((s,x)=>s+x[1],q.pj);return{id:q.id,pts,pj,v:pj?pts/pj:0,q}}).sort((x,y)=>y.v-x.v||cmpT(x.q,y.q)),n=AN.length,a=AN[n-1].id,p=pm[n-1].id;return{prom:pm,anual:a,ultimo:p,desc:p==a?[AN[n-2].id,a]:[p,a]}}
function prim27(x,AN,prom){const d=primDesc(AN,prom),champ=AN[0].id;x.an=AN;x.champ=champ;x.order=[...AN.map(q=>q.id).filter(id=>!d.desc.includes(id)),...d.desc];x.rep.desc=d.anual==d.ultimo?[[d.anual,'último de la tabla anual y del promedio'],[d.desc[0],'penúltimo de la tabla anual']]:[[d.anual,'último de la tabla anual'],[d.ultimo,'último del promedio']];return x}
const pdl=(a,b,adj)=>{const m=simGame(a,b,{mix:false,teamAdj:adj});return[m.ga,m.gb]};
// Partido único: local el primero; si empatan gana el primero (mejor ubicado) o, en cancha neutral, penales.
// KL: mientras se cierra una temporada, anota el resultado de cada cruce simulado para mostrarlo en el resumen (t: 'p' penales, 'v' ventaja deportiva).
let KL=null;const klog=(a,b,w,x,y,t,iv)=>{if(KL)KL.push({a,b,w,g:[x,y],t:x!=y?undefined:t,iv});return w};
const kt=(a,b,pen,adj)=>{const[x,y]=pdl(a,b,adj);return klog(a,b,x!=y?(x>y?a:b):pen?(rnd()<.5?a:b):a,x,y,pen?'p':'v')};
// Agrega a cada cruce {a,b,w} del resumen su resultado, en el orden en que se jugaron.
const klPut=(sum,L,ju)=>{const put=m=>{if(!m||m.g)return;const i=L.findIndex(x=>x.w==m.w&&((x.a==m.a&&x.b==m.b)||(x.a==m.b&&x.b==m.a)));if(i<0)return;const x=L.splice(i,1)[0];m.g=x.a==m.a?x.g:[x.g[1],x.g[0]];if(x.t)m.t=x.t;if(x.iv)m.iv=1},R=l=>(l||[]).forEach(q=>q.m.forEach(put));
 sum.cats.forEach(c=>{const p=c.po;if(!p)return;(p.tor||[]).forEach(t=>{if(!ju.includes(t))R(t.rds)});put(p.final);R(p.red);(p.reg||[]).forEach(t=>R(t.rds));put(p.last);put(p.promo)});[sum.uy&&sum.uy.def,sum.uy2].forEach(u=>u&&(u.rds||[]).forEach(put))};
// Ida y vuelta: a = mejor ubicado (cierra de local); suma de goles y, si empatan, avanza a.
const k2=(a,b,adj)=>{const[x1,y1]=pdl(b,a,adj),[x2,y2]=pdl(a,b,adj);return klog(a,b,y1+x2>=x1+y2?a:b,y1+x2,x1+y2,'v',1)};
// Llave por siembra (con pases libres a los mejores sembrados si no es potencia de 2); devuelve {w, rds:[{n,m:[{a,b,w}]}]}.
function zKO(seeds,two,adj){let al=seeds.slice();const rds=[],P=2**Math.ceil(Math.log2(al.length)),by=P-al.length;
 const rd=(ent,first)=>{const m=[];for(let i=0;i<ent.length/2;i++){const a=ent[i],b=ent[ent.length-1-i];m.push({a,b,w:two=='pen'?kt(a,b,1,adj):two?k2(a,b,adj):kt(a,b,undefined,adj)})}return m};
 const nm=n=>n==2?'Final':n==4?'Semifinales':n==8?'Cuartos de final':n==16?'Octavos de final':'1.ª fase';
 if(by){const ent=al.slice(by),m=rd(ent),ws=m.map(x=>x.w);rds.push({n:'1.ª fase',m});al=[...al.slice(0,by),...ws].sort((x,y)=>seeds.indexOf(x)-seeds.indexOf(y))}
 while(al.length>1){const m=rd(al);rds.push({n:nm(al.length),m});al=m.map(x=>x.w).sort((x,y)=>seeds.indexOf(x)-seeds.indexOf(y))}
 return{w:al[0],rds}}
const zKey=(zA,zB)=>t=>{const i=zA.indexOf(t);return i>=0?(i+1)*10:(zB.indexOf(t)+1)*10+1};
const zOrder=(zA,zB,first,last)=>{const key=zKey(zA,zB),ex=new Set([...first,...last]);return[...first,...[...zA,...zB].filter(t=>!ex.has(t)).sort((x,y)=>key(x)-key(y)),...last]};
// ---- Primera División: Apertura y Clausura (2 zonas de 15, 16 fechas cada uno); los 8 primeros de cada zona juegan playoffs (partido único, penales); campeón anual y descensos por la suma de puntos de los dos torneos.
const RGN=(()=>{const m={};CUPS.forEach(c=>c.nac||c.clubs.forEach(id=>{(m[id]=m[id]||[]).push(c.id)}));return m})();   // los torneos nacionales (nac) no son una región
const rrRounds=ids=>{const a=[...ids],R=[];if(a.length%2)a.push(null);const n=a.length;for(let k=0;k<n-1;k++){const x=[];for(let i=0;i<n/2;i++)x.push(k%2?[a[n-1-i],a[i]]:[a[i],a[n-1-i]]);R.push(x);a.splice(1,0,a.pop())}return R};
// Clásico interzonal: cada club se empareja con uno de la otra zona de su misma región (copas regionales); el resto, al azar.
function clasicos(zA,zB){const fb=shuf(zB),out=[],used=new Set(),sA=new Set(zA),sB=new Set(zB),real=new Map();CLP.forEach(([x,y])=>{if(sA.has(x)&&sB.has(y))real.set(x,y);else if(sA.has(y)&&sB.has(x))real.set(y,x)});
 shuf(zA).forEach(a=>{const rv=real.get(a);if(rv&&!used.has(rv)){used.add(rv);out.push([a,rv]);return}const j=fb.findIndex(b=>!used.has(b)&&!CLP.some(([x,y])=>x==b||y==b)&&(RGN[a]||[]).some(g=>(RGN[b]||[]).includes(g)));if(j>=0){used.add(fb[j]);out.push([a,fb[j]])}else out.push([a,null])});
 const free=fb.filter(b=>!used.has(b));out.forEach(p=>{if(!p[1])p[1]=free.pop()});return out}
function primFx(zA,zB,rev){for(let tr=0;tr<60;tr++){const RA=rrRounds(shuf(zA)),RB=rrRounds(shuf(zB)),cl=clasicos(zA,zB),key=new Set(cl.map(([a,b])=>a+'|'+b)),fx=[];let ok=true;
  for(let k=0;k<RA.length;k++){const pa=RA[k].find(q=>!q[0]||!q[1]),pb=RB[k].find(q=>!q[0]||!q[1]),ta=pa[0]||pa[1],tb=pb[0]||pb[1];if(key.has(ta+'|'+tb))ok=false;
   fx.push([...RA[k].filter(q=>q!=pa),...RB[k].filter(q=>q!=pb),rnd()<.5?[ta,tb]:[tb,ta]])}
  if(!ok&&tr<59)continue;fx.push(cl.map(([a,b])=>rnd()<.5?[a,b]:[b,a]));return rev?fx.map(f=>f.map(([a,b])=>[b,a])):fx}}
function zoneFx(r){const Z=r.cfg.zones;if(r.cfg.seg&&Z.length==2)return[...primFx(Z[0],Z[1],false),...primFx(Z[0],Z[1],true)];
 const RR=Z.map(z=>{const R=rrRounds(z);return r.cfg.fmt=='liga2'?[...R,...R.map(x=>x.map(([p,q])=>[q,p]))]:R}),n=Math.max(...RR.map(x=>x.length)),fx=Array.from({length:n},(_,k)=>RR.flatMap(x=>r.cfg.zn&&x.length<n?x.find((_,q)=>Math.floor(q*n/x.length)==k)||[]:x[k]||[]));   // Regional: un grupo de 4 reparte sus 6 fechas entre las 10 de los de 5
 if(r.cfg.iz==2&&r.cfg.izp){const h=fx.length/2,I=r.cfg.izp;return[...izMix(fx.slice(0,h),I),...izMix(fx.slice(h),I.map(izInv))]}
 if(r.cfg.iz&&Z.length==2){const cl=clasicos(Z[0],Z[1]).map(([a,b])=>rnd()<.5?[a,b]:[b,a]);fx.push(cl,cl.map(([a,b])=>[b,a]))}return fx}
const tabSub=(T,S0,id)=>({id,pts:T[id].pts-(S0?S0[id].pts:0),g:T[id].g-(S0?S0[id].g:0),gf:T[id].gf-(S0?S0[id].gf:0),ga:T[id].ga-(S0?S0[id].ga:0)});
function primPO(oA,oC,annual,res,adj){const mk=(n,o)=>{const sd=o.length==1?o[0].slice(0,16):[...o[0].slice(0,8).map((id,i)=>({id,k:(i+1)*10})),...o[1].slice(0,8).map((id,i)=>({id,k:(i+1)*10+1}))].sort((x,y)=>x.k-y.k).map(x=>x.id),ko=zKO(sd,'pen',adj);return{n,champ:ko.w,rds:ko.rds}};return{order:annual,rep:{tor:[(res&&res[0])||mk('Apertura',oA),(res&&res[1])||mk('Clausura',oC)]}}}

// ---- Uruguay realista 2027 (cfg.uy=2): Torneo Inicial (2 grupos de 8 según la Tabla Anual anterior: 1.º, 4.º, 5.º, 8.º, 9.º, 12.º, 13.º y 16.º contra el resto; 1 rueda + final) · Apertura (16, 1 rueda) · Clausura (mismos cruces, localías invertidas). La Tabla Anual suma los tres.
// Rondas (índice): 0-6 Inicial · 7 final del Inicial (no suma a la tabla) · 8-22 Apertura · 23-37 Clausura. segT[0] = tabla al terminar el Inicial; segT[1] = al terminar el Apertura.
// Formato anterior (cfg.uy=1), solo para terminar las temporadas ya empezadas: Apertura (16, 1 rueda) · Intermedio (2 series de 8 según el Apertura: impares/pares; 1 rueda + final) · Clausura (mismos cruces, localías invertidas) · Tabla Anual (suma las tres) · definición del campeonato · 3 descensos por promedio de 2 temporadas.
// Rondas (índice): 0-14 Apertura · 15-21 Intermedio · 22 final del Intermedio (no suma a la tabla) · 23-37 Clausura. Cada club juega 37 partidos por temporada.
const uyFin=r=>r.cfg.uy==2?7:UYF,uyCl0=23,uySeries=s=>[s.filter((_,i)=>i%4==0||i%4==3),s.filter((_,i)=>i%4==1||i%4==2)];
// Los 16 de Primera en el orden de la Tabla Anual anterior; cada ascendido ocupa el lugar de un descendido (campeón, vice y 3.er ascenso, en ese orden).
function uySeed(car){const P=car.cats[0].teams,prev=car.uyPrev||D.UY_ANUAL_PREV||[],asc=car.uyAsc||D.UY_ASC_PREV||[],rk=id=>{const i=asc.indexOf(id);return i<0?99:i},nu=P.filter(id=>!prev.includes(id)).sort((a,b)=>rk(a)-rk(b));return[...prev.map(id=>P.includes(id)?id:nu.shift()).filter(Boolean),...nu]}
const UYI=15,UYF=22,UYC=23,UYPJ=37,UY2F=7;   // Segunda: 0-6 Torneo Competencia (2 series de 7) · 7 final · 8-33 Fase Regular (2 ruedas); los puntos de Competencia y Regular forman la Tabla Anual
const uyStage=r=>r.cfg.uy2&&r.fx?(r.phase=='end'?'Final de temporada':r.round<UY2F?'Torneo Competencia':r.round==UY2F?'Final del Competencia':'Fase Regular'):!r.cfg.uy||!r.fx?null:r.phase=='end'?'Final de temporada':r.cfg.uy==2?(r.round<7?'Torneo Inicial':r.round==7?'Final del Torneo Inicial':r.round<uyCl0?'Apertura':'Clausura'):r.round<UYI?'Apertura':r.round<UYF?'Intermedio':r.round==UYF?'Final del Intermedio':'Clausura';
function uyStep(r,res){const cl=()=>JSON.parse(JSON.stringify(r.table));
 if(r.cfg.uy2){if(r.round==UY2F){(r.segT=r.segT||[]).push(cl());const w=r.uyG.map(z=>z.map(id=>tabSub(r.table,null,id)).sort(cmpT)[0].id);r.fx[UY2F]=[[w[0],w[1]]]}
  else if(r.round==UY2F+1){const f=res&&res[0];if(f)(r.segT=r.segT||[]).push({cw:f.ga>f.gb?f.a:f.gb>f.ga?f.b:(f.pen||(rnd()<.5?f.a:f.b))})}return}
 if(r.cfg.uy==2){const w=()=>{const f=res&&res[0];if(f)r.uyF={a:f.a,b:f.b,ga:f.ga,gb:f.gb,pen:f.pen||'',w:f.ga>f.gb?f.a:f.gb>f.ga?f.b:(f.pen||(rnd()<.5?f.a:f.b))}};
  if(r.round==7){(r.segT=r.segT||[]).push(cl());const q=r.uyG.map(z=>z.map(id=>tabSub(r.table,null,id)).sort(cmpT)[0].id);r.fx[7]=[[q[0],q[1]]]}else if(r.round==8)w();else if(r.round==uyCl0)(r.segT=r.segT||[]).push(cl());return}
 if(r.round==UYI){(r.segT=r.segT||[]).push(cl());const o=Object.entries(r.table).map(([id,q])=>({id,...q})).sort(cmpT).map(q=>q.id),g=[o.filter((_,i)=>i%2==0),o.filter((_,i)=>i%2==1)],R=g.map(z=>rrRounds(z));r.uyG=g;for(let k=0;k<UYF-UYI;k++)r.fx[UYI+k]=R.flatMap(x=>x[k]||[])}
 else if(r.round==UYF){const S0=r.segT[0],w=r.uyG.map(z=>z.map(id=>tabSub(r.table,S0,id)).sort(cmpT)[0].id);r.fx[UYF]=[[w[0],w[1]]]}
 else if(r.round==UYC){(r.segT=r.segT||[]).push(cl());const f=res&&res[0];if(f)r.uyF={a:f.a,b:f.b,ga:f.ga,gb:f.gb,pen:f.pen||'',w:f.ga>f.gb?f.a:f.gb>f.ga?f.b:(f.pen||(rnd()<.5?f.a:f.b))}}}
// Campeonato Uruguayo: ca = campeón del Apertura, cc = del Clausura, ta = 1.º de la Tabla Anual.
// Mismo club en Apertura y Clausura: campeón directo. Si el 1.º de la Anual es uno de los dos campeones: final entre ambos. Si no: semifinal entre los campeones y su ganador juega la final contra el 1.º de la Anual.
function uyDef(ca,cc,ta){const rds=[];if(ca==cc)return{champ:ca,rds,why:'Ganó Apertura y Clausura'};
 if(ta==ca||ta==cc){const o=ta==ca?cc:ca,w=kt(o,ta,1);rds.push({n:'Final',a:o,b:ta,w});return{champ:w,rds,why:'Final entre los campeones de Apertura y Clausura'}}
 const s=kt(ca,cc,1);rds.push({n:'Semifinal',a:ca,b:cc,w:s});const w=kt(s,ta,1);rds.push({n:'Final',a:s,b:ta,w});return{champ:w,rds,why:'Semifinal entre campeones y final contra el 1.º de la Anual'}}
function uyResolve(A,C,AN,iw,prev,def0,f){const ca=A[0].id,cc=C[0].id,ta=AN[0].id,def=def0||uyDef(ca,cc,ta),pm=q=>{const p=prev&&prev[q.id]||[0,0];return(q.pts+p[0])/(UYPJ+p[1])},
 pr=AN.map(q=>({id:q.id,v:pm(q),q})).sort((x,y)=>y.v-x.v||cmpT(x.q,y.q)),desc=pr.slice(-3).map(x=>x.id),
 order=[...(desc.includes(def.champ)?[]:[def.champ]),...AN.map(q=>q.id).filter(id=>id!=def.champ&&!desc.includes(id)),...desc];   // el campeón puede descender por promedio: queda solo entre los que bajan (el título sale de def.champ)
 return{order,nextH:Object.fromEntries(AN.map(q=>[q.id,[q.pts,UYPJ]])),info:{ini:f==2?1:undefined,ap:ca,int:iw,cl:cc,anual:ta,def,desc,prom:pr.slice(-5).map(x=>({id:x.id,v:+x.v.toFixed(3)}))}}}
function uyEnd(r){const ids=Object.keys(r.table),S0=r.segT[0],S1=r.segT[1],iw=r.uyF&&r.uyF.w,f=r.cfg.uy==2?2:undefined,A=ids.map(id=>f?tabSub(S1,S0,id):tabSub(S0,null,id)).sort(cmpT),C=ids.map(id=>tabSub(r.table,S1,id)).sort(cmpT),AN=ids.map(id=>tabSub(r.table,null,id)).sort(cmpT),x=uyResolve(A,C,AN,iw,null,null,f);r.uyD=x.info;const d=x.info.def,hum=r.order.map(p=>r.pl[p]).filter(P=>!P.bot).map(P=>P.team),part=new Set(d.rds.flatMap(q=>[q.a,q.b]));
 if(r.cfg.real&&d.rds.length&&hum.some(t=>part.has(t))){r.uyDefPend={ca:x.info.ap,cc:x.info.cl,ta:x.info.anual};r.segT.push({iw,def:d,pend:1,f});return null}   // el club del jugador juega la definición: se juega (sala de copa) y el campeón se fija al cerrar la temporada
 r.segT.push({iw,def:d,f});return d.champ}
function uySim(ids,ap,seed){const A=ap||preTab(preZ(ids,'liga1'),ids),g=uySeries(seed||ids),gt=g.map(z=>preTab(preZ(z,'liga1'),z)),iw=kt(gt[0][0].id,gt[1][0].id,1),C=preTab(preZ(ids,'liga1'),ids),T={};
 [A,gt[0],gt[1],C].forEach(t=>t.forEach(q=>{const x=T[q.id]=T[q.id]||{id:q.id,pts:0,g:0,gf:0,ga:0};x.pts+=q.pts;x.g+=q.g;x.gf+=q.gf;x.ga+=q.ga}));return{A,C,iw,AN:Object.values(T).sort(cmpT)}}
function uyClose(car,table,segT,mc){const ids=car.cats[0].teams;let A,C,AN,iw,f=2;
 if(mc==0){const S0=segT&&segT[0],S1=segT&&segT[1];if(!S0||!S1)throw new Error('falta la tabla del Apertura');const T={};table.forEach(q=>T[q.id]=q);f=segT[2]&&segT[2].f;A=ids.map(id=>f==2?tabSub(S1,S0,id):tabSub(S0,null,id)).sort(cmpT);C=ids.map(id=>tabSub(T,S1,id)).sort(cmpT);AN=ids.map(id=>tabSub(T,null,id)).sort(cmpT);iw=segT[2]&&segT[2].iw;var d0=(car.uyd&&car.uyd.def)||(segT[2]&&segT[2].def)}
 else{const p=car.pre&&car.pre[0]&&car.pre[0].z?preTab(car.pre[0].z[0],ids):null,x=uySim(ids,p,uySeed(car));A=x.A;C=x.C;AN=x.AN;iw=x.iw}
 const out=uyResolve(A,C,AN,iw,car.uyh,d0,f);out.info.played=!!(car.uyd&&car.uyd.def);return out}
function uySim2(ids,pre){const g=[ids.filter((_,i)=>i%2==0),ids.filter((_,i)=>i%2==1)],gt=g.map(z=>preTab(preZ(z,'liga1'),z)),cw=kt(gt[0][0].id,gt[1][0].id,1),R=pre?preTab(pre,ids):preTab(preZ(ids,'liga2'),ids),T={};
 [gt[0],gt[1],R].forEach(t=>t.forEach(q=>{const x=T[q.id]=T[q.id]||{id:q.id,pts:0,g:0,gf:0,ga:0};x.pts+=q.pts;x.g+=q.g;x.gf+=q.gf;x.ga+=q.ga}));return{cw,AN:Object.values(T).sort(cmpT)}}
// Segunda: 1.º y 2.º de la Anual suben directo; 3.º a 6.º juegan los playoffs por el 3.er ascenso (semifinales 3.º-6.º y 4.º-5.º, final). Si el campeón del Competencia no está entre los 6 primeros, entra y desplaza al 6.º.
// Playoffs del 3.er ascenso de Segunda: 3.º a 6.º de la Tabla Anual (el campeón del Competencia entra como 4.º cabeza si no quedó entre los 6 primeros)
const uy2Pool=(an,cw)=>{const pool=an.slice(2,6);if(cw&&!an.slice(0,6).includes(cw))pool[3]=cw;return pool};
function uy2Seeds(table,segT){const an=(table||[]).slice().sort(cmpT).map(q=>q.id),cw=((segT||[]).find(x=>x&&x.cw)||{}).cw;return{an,cw,pool:uy2Pool(an,cw)}}
// Resultado de una sala de copa uruguaya (definición o playoff jugados): campeón y cruces con nombre
function uyFromRoom(code){const r=rooms[code];if(!r||r.phase!='end'||!r.br)return null;const R=r.br.length,rds=[];
 r.br.forEach((rd,k)=>rd.forEach(t=>{if(t.bye||!t.a||!t.b)return;rds.push({n:k==R-1?'Final':'Semifinal',a:t.a,b:t.b,w:t.w})}));return{champ:r.champ,rds}}
function uy2Close(car,mine,segT,mc){const ids=car.cats[1].teams;let an,cw;
 if(mc==1){an=mine;cw=((segT||[]).find(x=>x&&x.cw)||{}).cw}else{const p=car.pre&&car.pre[1]&&car.pre[1].z?car.pre[1].z[0]:null,x=uySim2(ids,p);an=x.AN.map(q=>q.id);cw=x.cw}
 const pool=uy2Pool(an,cw);
 // adaptación del juego: sin descensos desde Segunda (no hay Divisional C)
 const P2=car.uy2po;if(P2&&P2.third&&P2.rds){const w=P2.third;return{order:[an[0],an[1],w,...an.filter(id=>id!=an[0]&&id!=an[1]&&id!=w)],info:{cw,pool:P2.pool||pool,rds:P2.rds,third:w,played:true}}}   // playoff jugado por el club del jugador
 const s1=kt(pool[0],pool[3],1),s2=kt(pool[1],pool[2],1),w=kt(s1,s2,1),rds=[{n:'Semifinal',a:pool[0],b:pool[3],w:s1},{n:'Semifinal',a:pool[1],b:pool[2],w:s2},{n:'Final',a:s1,b:s2,w}];
 return{order:[an[0],an[1],w,...an.filter(id=>id!=an[0]&&id!=an[1]&&id!=w)],info:{cw,pool,rds,third:w}}}
// Copa AUF Uruguay: 30 clubes (16 de Primera y 14 de Segunda), llave de 32 con 2 pases libres: la ronda preliminar (14 cruces Segunda-Primera, local Segunda) deja 16. Los 2 pases libres van a los 2 Primera de mayor nivel.
// Participantes: los 16 de Primera y los 14 de Segunda de la carrera (o de las divisiones del juego en la Copa suelta). Pases libres: los 2 mejores
// de la Tabla Anual de la temporada anterior (car.uyPrev; en la 1.ª temporada la real 2026, D.UY_ANUAL_PREV), nunca por valoración interna.
// Orden devuelto: [pase libre 1, pase libre 2, Segunda, Primera, Segunda, Primera…]; koBuild ubica los 2 pases libres en mitades opuestas del cuadro.
function uyCopaDraw(car){const g=id=>(DIVS.find(d=>d.id==id)||{teams:[]}).teams.map(t=>t.id),P=car&&car.cats?car.cats[0].teams.slice():g('uy1'),S=shuf(car&&car.cats?car.cats[1].teams.slice():g('uy2')),prev=(car&&car.uyPrev)||D.UY_ANUAL_PREV||[],rk=id=>{const i=prev.indexOf(id);return i<0?999:i},B=P.slice().sort((a,b)=>rk(a)-rk(b)||a.localeCompare(b)).slice(0,2),R=shuf(P.filter(id=>!B.includes(id))),o=[B[0],B[1]];S.forEach((x,i)=>o.push(x,R[i]));return o}
function uyNew(o){const club=o.me&&o.me.club,divs=['uy1','uy2'].map(id=>DIVS.find(d=>d.id==id)),cats=divs.map(d=>({div:d.id,name:d.name,teams:d.teams.map(t=>t.id)})),mc=cats.findIndex(c=>c.teams.includes(club));if(!TM[club]||mc<0)return{error:'Elegí tu club'};
 const car={v:3,esc:2,lg:'uy',mode:'real',season:2027,k:2,n:0,ud:3,fmts:['liga1','liga2'],cats,me:{club,cat:mc},hist:[],last:null,spd:clamp(+o.spd||1,.25,100)};if(REG){car.rosters=REG.init(cats,id=>squadMode(id,false));loadSquads(car.rosters)}/* planteles de la carrera desde el arranque, como en Argentina */car.pre=preGen(car);car.uyh=Object.fromEntries(cats[0].teams.filter(id=>(D.UY_PROM_PREV||{})[id]!=null).map(id=>[id,[D.UY_PROM_PREV[id],UYPJ]]));car.cp=copaInit(car);car.lib=libInit(car,libG0(car));car.sud=sudInit(car,sudG0(car),car.lib);return car}   // promedio del descenso: arrastra los puntos reales de 2026 (los ascendidos, solo la temporada en juego); desde la 2.ª temporada, la anterior (nextH)
function primFrom(Z,table,seg,res,adj,prom){const S0=seg&&seg[0];if(!S0)return null;const T={};table.forEach(q=>T[q.id]=q);const zo=f=>Z.map(zz=>zz.map(f).sort(cmpT).map(q=>q.id));
 const AN=table.slice().sort(cmpT),x=primPO(zo(id=>tabSub(S0,null,id)),zo(id=>tabSub(T,S0,id)),AN.map(q=>q.id),res,adj);if(Z.length==1)return prim27(x,AN,prom);x.an=AN;return x}
// Playoffs jugables del Apertura/Clausura: los 16 primeros de la tabla única (1.º-16.º, 2.º-15.º…) o, en las temporadas con zonas, 8 por zona en cruces 1A-8B, 2A-7B…, partido único, local el mejor ubicado, penales si empatan.
function poSeeds(Z,table,seg,i){const S0=seg&&seg[0];if(!S0||!Z||Z.length>2)return null;const T={};table.forEach(q=>T[q.id]=q);const o=Z.map(zz=>zz.map(id=>i==0?tabSub(S0,null,id):tabSub(T,S0,id)).sort(cmpT).map(q=>q.id));if(o.length==1)return o[0].slice(0,16);return[...o[0].slice(0,8).map((id,j)=>({id,k:(j+1)*10})),...o[1].slice(0,8).map((id,j)=>({id,k:(j+1)*10+1}))].sort((x,y)=>x.k-y.k).map(x=>x.id)}
function poBracket(sd){const n=sd.length,pr=Array.from({length:n/2},(_,i)=>[sd[i],sd[n-1-i]]),ord=(n==8?[0,3,1,2]:[0,6,2,4,1,7,3,5]).map(i=>pr[i]),rk={};sd.forEach((id,i)=>rk[id]=i);return{teams:ord.flat(),rk}}
// liv: 1 (partido único) o 2 (ida y vuelta) con la simulación ligera de las divisiones de fondo; las fases finales del interior son unos 150 partidos por temporada
const liv=(a,b,n,adj)=>{const g=([x,y])=>{const q=preFx([[[x,y]]],[x,y],adj)[0][0];return[q[2],q[3]]},[x,y]=n==2?g([b,a]):[0,0],[p,q]=g([a,b]),ga=p+y,gb=q+x;return klog(a,b,ga!=gb?(ga>gb?a:b):rnd()<.5?a:b,ga,gb,'p',n==2?1:undefined)};
function poSim(sd,name,lv,adj){const b=poBracket(sd);let al=b.teams.slice();const rds=[],nm=n=>n==2?'Final':n==4?'Semifinales':n==8?'Cuartos de final':'Octavos de final';while(al.length>1){const m=[],w=[];for(let i=0;i<al.length;i+=2){let x=al[i],y=al[i+1];if(b.rk[y]<b.rk[x])[x,y]=[y,x];const ww=lv?liv(x,y,lv,adj):kt(x,y,1,adj);m.push({a:x,b:y,w:ww});w.push(ww)}rds.push({n:nm(al.length),m});al=w}return{n:name,champ:al[0],rds}}
function poFromRoom(code,name){const r=rooms[code];if(!r||!r.br)return null;if(r.phase!='end')copaFast(code);const nm=n=>n==1?'Final':n==2?'Semifinales':n==4?'Cuartos de final':'Octavos de final';return{n:name,champ:r.champ,rds:r.br.map(rd=>({n:nm(rd.length),m:rd.map(t=>({a:t.a,b:t.b,w:t.w,iv:r.cfg.legs==2?1:undefined,g:t.l&&t.l.length?[t.g[0],t.g[1]]:t.fg?t.fg.g:undefined,t:t.pen?'p':t.fg?t.fg.t:undefined}))}))}}
// Bloque 6: las demás divisiones se juegan por adelantado (resultados guardados en car.pre) para poder verlas durante la temporada; al cerrar se usan esas mismas tablas.
// Las tablas de divisiones ajenas a la del jugador son de consulta: usar una simulación estadística ligera evita ejecutar 90 pasos completos por partido.
// Fuerza de cada equipo para las divisiones simuladas. Se invalida cuando cambian los planteles (D.squadsRev): antes se
// conservaba la de la primera vez y las divisiones de fondo se simulaban con planteles viejos (otra temporada u otra carrera).
let preStrengthCache={},preStrengthRev=-1;
// Fuerza total (ataque + medio + defensa) para ordenar clubes: preRate devuelve {a,m,d}, no un número.
const preNum=(id,adj)=>{const s=preRate(id,adj);return s.a+s.m+s.d};
const preRate=(id,adj)=>{const rev=D.squadsRev?D.squadsRev():0;if(rev!==preStrengthRev){preStrengthCache={};preStrengthRev=rev}const f=Number(adj&&adj[id])||1,k=id+'|'+f;return preStrengthCache[k]||(preStrengthCache[k]=teamStrength(id,{mix:false,teamAdj:adj}))};
const preGoals=lambda=>{const lim=Math.exp(-lambda);let p=1,k=0;do{k++;p*=rnd()}while(p>lim&&k<9);return k-1};
// Cuánto pesa la diferencia de nivel en las divisiones simuladas. En Uruguay está calibrado contra partidos completos del motor (22/12/2026, test-uruguay-reglas.js):
// con 1,18 los puntos por club se separaban 3 veces menos y Nacional descendía el 6 % de las temporadas. Argentina conserva el valor de siempre.
const preK=ids=>ids.some(id=>id&&String(id).startsWith('uy_'))?3.5:1.18;
const preZ=(ids,fmt,adj)=>{const R=rrRounds(shuf(ids.slice()));return preFx(fmt=='liga2'?[...R,...R.map(izInv)]:R,ids,adj)};
const preFx=(RR,ids,adj)=>{const K=preK(ids),KM=.22*K/1.18,rate={};ids.forEach(id=>rate[id]=preRate(id,adj));return RR.map(f=>f.filter(p=>p[0]&&p[1]).map(([a,b])=>{const A=rate[a],B=rate[b],mid=clamp(Math.pow((A.m||65)/(B.m||65),KM),.9,1.1),ga=preGoals(clamp(1.08*Math.pow((A.a||65)/(B.d||65),K)*mid*1.045,.16,3.1)),gb=preGoals(clamp(1.08*Math.pow((B.a||65)/(A.d||65),K)/mid*.96,.14,2.85));return[a,b,ga,gb]}))};
function preTab(res,ids,k){const T={};ids.forEach(id=>T[id]={id,pj:0,g:0,e:0,p:0,gf:0,ga:0,pts:0});(k==null?res:res.slice(0,k)).forEach(f=>f.forEach(([a,b,x,y])=>{const A=T[a]||{},B=T[b]||{};/* interzonal: el rival no está en esta tabla */A.pj++;B.pj++;A.gf+=x;A.ga+=y;B.gf+=y;B.ga+=x;if(x>y){A.pts+=3;A.g++;B.p++}else if(x<y){B.pts+=3;B.g++;A.p++}else{A.pts++;B.pts++;A.e++;B.e++}}));return Object.values(T).sort(cmpT)}
function preGen(car){const o={},adj=careerTeamAdj(car);car.cats.forEach((c,i)=>{const Z=car.zones&&car.zones[c.div];if(i==car.me.cat){const m=misZonas(car);if(m)o[i]={z:Z.map((z,j)=>m.includes(j)?null:preZ(z,'liga2',adj))};return}if(c.div=='ar1'&&car.f27){const R=preFx(primFx27(c.teams),c.teams,adj);o[i]={a:[R.slice(0,15)],c:[R.slice(15)]}}else if(car.izp&&car.izp[c.div]&&Z){const I=car.izp[c.div],J=[...I,...I.map(izInv)],R=preFx(J,c.teams,adj),k=I.length;o[i]={z:Z.map(z=>{const x=preZ(z,'liga2',adj),h=x.length/2;return[...izMix(x.slice(0,h),R.slice(0,k)),...izMix(x.slice(h),R.slice(k))]})}}else if(c.div=='ar1'&&Z)o[i]={a:Z.map(z=>preZ(z,'liga1',adj)),c:Z.map(z=>preZ(z,'liga1',adj))};else if(Z)o[i]={z:Z.map(z=>preZ(z,'liga2',adj))};else o[i]={z:[preZ(c.teams,car.fmts?car.fmts[i]:car.fmt,adj)]}});return o}
const preZone=(car,i,j,z,fmt)=>{const p=car.pre&&car.pre[i];return p&&p.z&&p.z[j]?preTab(p.z[j],z).map(q=>q.id):simSeason(z,fmt,careerTeamAdj(car))};
function primSim(Z,pre,adj,prom){const a=pre&&pre.a?pre.a.map((r,j)=>preTab(r,Z[j])):Z.map(zz=>simTab(zz,'liga1',adj)),c=pre&&pre.c?pre.c.map((r,j)=>preTab(r,Z[j])):Z.map(zz=>simTab(zz,'liga1',adj)),ann={};[...a,...c].flat().forEach(q=>{const x=ann[q.id]=ann[q.id]||{id:q.id,pj:0,pts:0,g:0,gf:0,ga:0};x.pj+=q.pj||0;x.pts+=q.pts;x.g+=q.g;x.gf+=q.gf;x.ga+=q.ga});
 const AN=Object.values(ann).sort(cmpT),r=primPO(a.map(t=>t.map(q=>q.id)),c.map(t=>t.map(q=>q.id)),AN.map(q=>q.id),undefined,adj);if(Z.length==1)return prim27(r,AN,prom);r.an=AN;return r}
function fedGroup(ids,two,key,adj){return simTab(ids,'liga1',adj).map(q=>q.id)}
// Primera C 2027: final por el 1.er ascenso a doble partido (penales si empatan); el que la pierde entra en las semifinales del reducido (2.º a 7.º de cada zona).
function ar4b(zA,zB,adj){const key=zKey(zA,zB),a=zA[0],b=zB[0],[x1,y1]=pdl(b,a,adj),[x2,y2]=pdl(a,b,adj),ga=y1+x2,gb=x1+y2,f=ga>gb?a:gb>ga?b:rnd()<.5?a:b,L=klog(a,b,f,ga,gb,'p',1)==a?b:a,ord=l=>l.sort((x,y)=>key(x)-key(y)),rds=[];let q=ord([...zA.slice(1,7),...zB.slice(1,7)]);
 ['1.ª fase','2.ª fase'].forEach(n=>{const m=[];for(let i=0;i<q.length/2;i++){const x=q[i],y=q[q.length-1-i];m.push({a:x,b:y,w:k2(x,y,adj)})}rds.push({n,m});q=ord(m.map(x=>x.w))});
 const ko=zKO([L,...q],true,adj),n=zA.length-1,dA=zA[n],dB=zB[n],def=kt(dA,dB,1,adj),drop=def==dA?dB:dA;return{def,drop,order:zOrder(zA,zB,[f,ko.w],[]),rep:{final:{a,b,w:f},red:[...rds,...ko.rds],last:{a:dA,b:dB,w:def}}}}
const ZF={
 ar5(z1,z2,z3,z4,adj,f27,baja){const Z=[z1,z2,z3,z4],q=z=>z.length>=10?5:4,camp=[[...z1.slice(0,q(z1)),...z3.slice(0,q(z3))],[...z2.slice(0,q(z2)),...z4.slice(0,q(z4))]],rev=[[...z1.slice(q(z1)),...z3.slice(q(z3))],[...z2.slice(q(z2)),...z4.slice(q(z4))]];
  const zk=t=>{for(let i=0;i<4;i++){const j=Z[i].indexOf(t);if(j>=0)return(j+1)*10+i}return 999};
  const gc=camp.map(g=>fedGroup(g,undefined,undefined,adj)),gr=rev.map(g=>fedGroup(g,undefined,undefined,adj)),sd=(gs,n)=>[...gs[0].slice(0,n).map((id,i)=>({id,k:(i+1)*10})),...gs[1].slice(0,n).map((id,i)=>({id,k:(i+1)*10+1}))].sort((x,y)=>x.k-y.k).map(x=>x.id);
  const kc=zKO(sd(gc,4),true,adj),kr=zKO(sd(gr,5),true,adj),dn=baja?gr.flatMap(g=>g.slice(-2)).sort((x,y)=>zk(x)-zk(y)):[],used=new Set([kc.w,kr.w,...dn]),rest=[...gc[0].concat(gc[1]).sort((x,y)=>zk(x)-zk(y)),...gr[0].concat(gr[1]).sort((x,y)=>zk(x)-zk(y))].filter(t=>!used.has(t));
  return{order:[kc.w,kr.w,...rest,...dn],rep:{pre:'',desc:dn.length?dn.map(id=>[id,'Al Argentino del Interior']):undefined,red:[...kc.rds.map(r=>({n:'Zona Campeonato · '+r.n,m:r.m})),...kr.rds.map(r=>({n:'Zona Reválida · '+r.n+(r==kr.rds[0]?' (por el 2.º ascenso)':''),m:r.m}))]}}},
 ar2(zA,zB,adj){const key=zKey(zA,zB),f=kt(zA[0],zB[0],1,adj),L=f==zA[0]?zB[0]:zA[0],m1=[];
  for(let k=2;k<=8;k++){const x=zA[k-1],y=zB[9-k],[a,b]=key(x)<=key(y)?[x,y]:[y,x];m1.push({a,b,w:kt(a,b,undefined,adj)})}
  const q=[L,...m1.map(x=>x.w).sort((x,y)=>key(x)-key(y))],ko=zKO(q,true,adj);
  return{order:zOrder(zA,zB,[f,ko.w],[zA[16],zA[17],zB[16],zB[17]]),rep:{final:{a:zA[0],b:zB[0],w:f},red:[{n:'1.ª fase (puestos 2.º a 8.º de cada zona, partido único)',m:m1},...ko.rds]}}},
 ar4(zA,zB,adj,f27){if(f27)return ar4b(zA,zB,adj);const key=zKey(zA,zB),f=kt(zA[0],zB[0],1,adj),q=[...zA.slice(1,7),...zB.slice(1,7)].sort((x,y)=>key(x)-key(y)),ko=zKO(q,true,adj),dA=zA[13],dB=zB[13],def=kt(dA,dB,1,adj),drop=def==dA?dB:dA;
  return{def,drop,order:zOrder(zA,zB,[f,ko.w],[]),rep:{final:{a:zA[0],b:zB[0],w:f},red:ko.rds,last:{a:dA,b:dB,w:def}}}},
 ar6(zA,zB,adj){const key=zKey(zA,zB),f=kt(zA[0],zB[0],1,adj),q=[...zA.slice(1,4),...zB.slice(1,4)].sort((x,y)=>key(x)-key(y)),ko=zKO(q,true,adj);
  return{red:ko.w,order:zOrder(zA,zB,[f],[]),rep:{final:{a:zA[0],b:zB[0],w:f},red:ko.rds}}}};
const careerTeamAdj=car=>Object.fromEntries(Object.entries(car&&car.adapt||{}).filter(([id,a])=>a&&a.remaining>0&&Number(a.delta)).map(([id,a])=>[id,clamp(1+clamp(Number(a.delta)||0,-2,2)*.035*(a.remaining>=2?1:.5),.93,1.07)]));
const careerNextAdapt=(car,teams)=>{const next={};if(car&&car.mode=='real'&&car.lg!='uy'){Object.entries(car.adapt||{}).forEach(([id,a])=>{if(a&&a.remaining>1)next[id]={...a,remaining:a.remaining-1}});const newCat={};teams.forEach((list,i)=>list.forEach(id=>newCat[id]=i));car.cats.forEach((c,old)=>c.teams.forEach(id=>{const now=newCat[id];if(now!==undefined&&now!==old){const delta=CXLVL[old]-CXLVL[now];if(delta)next[id]={delta:clamp(delta,-2,2),remaining:2}}}))}return next};
// Escala de medias (22/12/2026): las carreras guardadas antes traen el +10 en los planteles y en la evolución. Se convierten al abrirlas, una sola vez (esc:2).
// Cada jugador baja 10 según su club de origen (el uid empieza con él); los juveniles y regenerados nacieron en la escala real y no cambian.
// Con el ajuste por cambio de categoría ya aplicado (salió unas horas antes), los 8 clubes de CRUZA10 van al revés: se reconoce comparando las medias guardadas con las de hoy (difieren unos 15 puntos).
const escAj=L=>{let n=0;L.forEach(([u,r])=>{const m=/^(.+)-(\d+)$/.exec(String(u||'')),a=m&&D.CRUZA10[m[1]],q=a&&(D.squad(m[1])||[])[+m[2]];if(!q||typeof r!='number')return;const con=q.r+(a>0?10:0),sin=q.r-a+(a>0?0:10);n+=Math.abs(r-con)<Math.abs(r-sin)?1:-1});return n>0},
 escBaja=(team,uid,aj)=>{const u=String(uid||'');if(/-(regen|juvenil|reserva)-/.test(u))return 0;const m=/^(.+)-\d+$/.exec(u),o=m&&TM[m[1]]?m[1]:team;return(aj&&D.CRUZA10[o]?D.CRUZA10[o]>0:D.MAS10.has(o))?10:0},
 escAt=(at,d)=>{const o={...at};['pas','ctl','reg','rem','des','mar','ant','ref','vel','ace','res','fue','cab','cen','pot','agr','par','man','sal','pie'].forEach(k=>{if(typeof o[k]=='number'&&o[k]>15)o[k]=Math.max(15,o[k]-d)});return o},
 escUids=dv=>Object.values(dv||{}).flatMap(m=>Object.entries(m||{}).map(([u,x])=>[u,x&&x.r])),
 escDev=(dv,aj)=>{Object.entries(dv||{}).forEach(([t,m])=>Object.entries(m||{}).forEach(([u,x])=>{const d=x&&escBaja(t,u,aj);if(!d)return;if(typeof x.r=='number')x.r-=d;if(x.at)x.at=escAt(x.at,d);if(x.profile){x.profile.ca-=d;x.profile.pot-=d}}));return dv},
 escRoom=r=>{if(!r||r.esc)return r;r.esc=2;const c=r.cfg&&r.cfg.dev!==r.dev?r.cfg.dev:null,aj=escAj([...escUids(r.dev),...escUids(c)]);escDev(r.dev,aj);escDev(c,aj);return r},
 careerEscala=car=>{if(!car||car.esc)return car;car.esc=2;const aj=escAj(Object.values(car.rosters||{}).flatMap(q=>q.map(p=>[p.regen?'':p.uid,p.r])));Object.entries(car.rosters||{}).forEach(([t,sq])=>sq.forEach(p=>{if(p.p=='DEL'&&D.normalizeRole(p.specificRole)=='MO')p.p='MED';const d=p.regen?0:escBaja(t,p.uid,aj);if(!d)return;p.r-=d;if(p.at)p.at=escAt(p.at,d)}));escDev(car.dev,aj);return car};
// Evolución en las carreras. car.rosters guarda la media, los atributos y el potencial (pt) al día de cada jugador; car.dev solo existe durante
// la temporada (perfil de los que juegan tu división). evoCfg: lo que necesita la sala de liga (Uruguay no lo pasaba y perdía la evolución).
const evoCfg=car=>{evoIni(car);return{dev:car.dev||{},season:car.season,ros:car.rosters?1:undefined}},evoKey=(p,i)=>String(p.uid||p.id||'legacy:'+i);
function evoIni(car){if(!DEV||!car||!car.rosters)return;for(const id in car.rosters){const dv=car.dev&&car.dev[id];car.rosters[id].forEach((p,i)=>{if(p.pt!=null)return;const d=dv&&dv[evoKey(p,i)];p.pt=d&&d.profile?Math.max(d.profile.pot,Math.round(p.r)):DEV.potentialFor(p,id+':'+evoKey(p,i)+':'+(p.n||''))})}loadSquads(car.rosters)}
// Durante la temporada: pasa a los planteles de la carrera lo que cambió en la sala de liga (así lo ven las copas y el mercado). Devuelve cuántos cambiaron.
function evoSync(car,code){const r=rooms[code],o={};let n=0;if(!car||!car.rosters||!r||!r.dev||!r.cfg.real)return 0;if(!r.cfg.ros){r.cfg.ros=1;r.sqc={}}
 for(const id in r.dev){const q=car.rosters[id];if(q)q.forEach((p,i)=>{const d=r.dev[id][evoKey(p,i)];if(!d)return;if(p.pt==null)p.pt=d.profile.pot;if(d.r!=null&&d.r!==p.r){p.r=d.r;p.at={...d.at};o[id]=q;n++}})}if(n)loadSquads(o);return n}
// Cierre: todos los clubes de la carrera cambian por edad y entrenamiento (los de tu división, solo lo que no cambiaron jugando).
function evoCierre(car){if(!DEV)return car.rosters;const out={};for(const id in car.rosters){const dv=(car.dev&&car.dev[id])||null,q=car.rosters[id],rk=q.map((p,i)=>i).sort((a,b)=>q[b].r-q[a].r);
 out[id]=q.map((p,i)=>{const d=dv&&dv[evoKey(p,i)],f=d&&d.profile,x=f?{...p,r:d.r??p.r,at:{...(p.at||{}),...(d.at||{})},pt:f.pot}:{...p,pt:p.pt??DEV.potentialFor(p,id+':'+evoKey(p,i)+':'+(p.n||''))};
  return DEV.seasonStep(x,{seed:evoKey(p,i)+'|'+p.n+'|'+car.season,uso:f?clamp((f.minutes||0)/1800,0,1):clamp(1.35-rk.indexOf(i)/16,0,1),hecho:f&&f.s0!=null?x.r-f.s0:0})})}return out}
const careerCfg=car=>{if(car&&car.rosters)loadSquads(car.rosters);if(car.lg=='uy'&&car.mode=='real'&&car.cats[car.me.cat].div=='uy1')return{div:'custom',real:1,...evoCfg(car),uy:2,teams:uySeed(car),n:16,fmt:'liga1',lbl:car.cats[0].name+' · Temporada '+car.season,teamAdj:careerTeamAdj(car)};if(car.lg=='uy'&&car.mode=='real'&&car.cats[car.me.cat].div=='uy2')return{div:'custom',real:1,...evoCfg(car),uy2:1,teams:car.cats[1].teams.slice(),n:14,fmt:'liga2',lbl:car.cats[1].name+' · Temporada '+car.season,teamAdj:careerTeamAdj(car)};const c0=car.cats[car.me.cat],Z=car.zones&&car.zones[c0.div];if(c0.div=='ar1'&&car.f27)return{div:'custom',real:1,dev:car.dev||{},season:car.season,prim:2,seg:[15,15],zl:rzlOf('ar1',30,1),teams:c0.teams.slice(),n:c0.teams.length,fmt:'liga1',lbl:c0.name+' · Temporada '+car.season,teamAdj:careerTeamAdj(car)};const mz=misZonas(car);if(mz){const t=misClubes(car),r=c0.div=='ar7'?mz[0]:car.zg[mz[0]];return{div:'custom',real:1,...evoCfg(car),zone:1,zones:mz.length>1?mz.map(j=>Z[j].slice()):undefined,zn:mz.length>1?mz.map(j=>'Grupo '+(mz.indexOf(j)+1)):undefined,zl:rzlCar(car,car.me.cat,r),teams:t,n:t.length,fmt:'liga2',lbl:c0.name+' · Región '+D.REG8[r]+' · Temporada '+car.season,teamAdj:careerTeamAdj(car)}}if(Z){const I=car.izp&&car.izp[c0.div];const pr=c0.div=='ar1';return{div:'custom',real:1,...evoCfg(car),zone:pr?undefined:1,iz:I?2:c0.div=='ar2'?1:undefined,izp:I?I.map(f=>f.map(q=>q.slice())):undefined,zones:Z.map(a=>a.slice()),seg:pr?[16,16]:undefined,zl:rzlCar(car,car.me.cat),teams:Z.flat(),n:Z.flat().length,fmt:pr?'liga1':'liga2',lbl:c0.name+' · Temporada '+car.season,teamAdj:careerTeamAdj(car)}}const cc=careerCfg0(car);if(car.mode=='real'&&rzlOf(c0.div,c0.teams.length))cc.zl=rzlOf(c0.div,c0.teams.length);return cc};
const careerCfg0=car=>({div:'custom',playoff:car.fmt=='mixto'?car.playoff:undefined,mixLegs:car.fmt=='mixto'?car.mixLegs:undefined,real:car.mode=='real'?1:undefined,...(car.mode=='real'?evoCfg(car):{}),teams:car.cats[car.me.cat].teams.slice(),n:car.cats[car.me.cat].teams.length,fmt:car.fmts?car.fmts[car.me.cat]:car.fmt,lbl:car.cats[car.me.cat].name+' · Temporada '+car.season,teamAdj:car.mode=='real'?careerTeamAdj(car):undefined});
// Cierra la temporada: table = tabla final de la categoría del jugador (la sala ya terminó). Devuelve {car: carrera de la temporada siguiente, summary} o {error}.
// ---- Hinchada (carrera): confianza de 0 a 100 que se mueve con cada partido propio. Clásico y pica pesan más; de local se exige más.
function hinchaUpd(conf,gf,gc,nivel,local){const c=+conf||0,w=gf>gc,l=gf<gc,cl=nivel=='c',pi=nivel=='p';
 const d=w?(cl?12:pi?9:6):l?(cl?-15:pi?-11:-8)-(local?2:0):(local?-3:0);return clamp(Math.round(c+d),0,100)}
const hinchaIni=conf=>conf==null?60:clamp(Math.round((+conf+60)/2),0,100);   // al empezar la temporada vuelve a mitad de camino hacia 60
// Fechas del calendario del juego (no el fixture oficial): la temporada arranca el último domingo de enero y cada fecha cae el domingo siguiente; la copa, el miércoles anterior.
function calDia(season,n,cup){const y=+season||2026,d=new Date(Date.UTC(y,0,31));d.setUTCDate(31-d.getUTCDay());d.setUTCDate(d.getUTCDate()+7*(Math.max(1,+n||1)-1)-(cup?4:0));return d.toISOString().slice(0,10)}
// Despido de la hinchada a mitad de temporada: el DT pasa a dirigir `club` (de la IA) en la misma sala; la IA toma el club viejo.
function swapTeam(code,pid,club){const r=rooms[code];if(!r)return'Sala inexistente';if(!['lobby','pre'].includes(r.phase))return'Solo entre fechas';const H=r.pl[pid];if(!H||H.bot||!H.team)return'Jugador inválido';
 const b=r.order.find(p=>r.pl[p].bot&&r.pl[p].team==club);if(!b)return'Ese club no está en la sala';const B=r.pl[b],old=H.team;
 ['sus','inj','ft'].forEach(k=>{const x=H[k];H[k]=B[k];B[k]=x});H.team=club;H.tac=newTac(club);B.team=old;B.tac={...newTac(old),auto:1};r.touched=Date.now();return null}
// Ofertas a mitad de temporada: clubes más chicos de la misma categoría (la liga está en juego).
function hinchaOffers(car,club){const adj=careerTeamAdj(car),mine=preNum(club,adj),t=car.cats[car.me.cat].teams.filter(id=>id!=club);const weak=shuf(t.filter(id=>preNum(id,adj)<mine));return[...weak,...t.filter(id=>!weak.includes(id)).sort((a,b)=>preNum(a,adj)-preNum(b,adj))].slice(0,3)}
// ---- Objetivos de la directiva (carreras, salvo la temporada suelta). La directiva fija un objetivo según la fuerza del club en su grupo
// (zona o categoría, por preRate). Al cerrar la temporada: cumplido suma confianza; no cumplido resta y es una advertencia; dos seguidas
// sin cumplir = despido, con 3 ofertas de clubes más chicos (misma categoría o una abajo). Carreras viejas sin `dir`: se crea sola.
const DIRK={tit:'Pelear el campeonato',asc:'Pelear el ascenso',mit:'Terminar en la mitad de arriba',sal:'Salvarse del descenso',ult:'No terminar último'};
const dirGrp=car=>{const c=car.cats[car.me.cat],Z=c.div!='ar1'&&car.zones&&car.zones[c.div],z=Z&&Z.find(a=>a.includes(car.me.club));return z||c.teams};
const dirAsc=car=>car.cats.length>1&&CXLVL[car.me.cat]>0;
const dirDesc=car=>{const i=car.me.cat;if(car.mode=='real'&&car.lg!='uy'&&car.cats[i].div=='ar4')return false;if(car.mode!='real'&&!(car.ud>0))return false;return car.cats.some((c,j)=>abajo(car,i,j))};
// ¿la categoría j es la de abajo de i? En las carreras de 8, el Federal A y el Interior siguen por el Regional; la B Metro y la C, por la vía de AFA.
const abajo=(car,i,j)=>CXLVL[j]==CXLVL[i]+1&&(car.cats.length!=8||i<2||[3,6,7].includes(i)==[3,6,7].includes(j));
function dirObj(car){const g=dirGrp(car),adj=careerTeamAdj(car),N=g.length,o=g.slice().sort((a,b)=>preNum(b,adj)-preNum(a,adj)||(a<b?-1:1)),rk=o.indexOf(car.me.club)+1,t=Math.ceil(N/3);
 const k=rk<=t?(dirAsc(car)?'asc':'tit'):rk<=N-t?'mit':dirDesc(car)?'sal':'ult';return{k,txt:DIRK[k],club:car.me.club,season:car.season,rk,n:N}}
function dirEnsure(car){if(!car||car.single||!Array.isArray(car.cats)||!car.me)return null;car.dir=car.dir||{conf:50,strikes:0};const d=car.dir;
 if(!d.ofertas&&(!d.obj||d.obj.season!=car.season||d.obj.club!=car.me.club))d.obj=dirObj(car);return d}
function dirOk(k,m,N){const top=m.champ||m.res=='sube',t3=N<6?2:3;return k=='tit'?top||m.pos<=t3:k=='asc'?top||m.pos<=t3:k=='mit'?top||m.pos<=Math.ceil(N/2):k=='sal'?m.res!='baja':m.pos<N}
function dirOffers(car,club){const adj=careerTeamAdj(car),i=car.me.cat,mine=preNum(club,adj),pool=[];car.cats.forEach((c,j)=>{if(j==i||abajo(car,i,j))c.teams.forEach(id=>{if(id!=club)pool.push(id)})});
 const weak=shuf(pool.filter(id=>preNum(id,adj)<mine)),rest=pool.filter(id=>!weak.includes(id)).sort((a,b)=>preNum(a,adj)-preNum(b,adj));return[...weak,...rest].slice(0,3)}
// Al cerrar: evalúa el objetivo de `car` (temporada que termina) y prepara el de `nc` (la siguiente).
function dirClose(car,nc,m){if(car.single)return null;const d=car.dir&&car.dir.obj&&car.dir.obj.season==car.season&&car.dir.obj.club==m.club?car.dir:null,conf0=car.dir?car.dir.conf:50,st0=car.dir?car.dir.strikes:0;
 if(!d){nc.dir={conf:conf0,strikes:st0};dirEnsure(nc);return null}   // carrera vieja o objetivo de otro club: esta temporada no se juzga
 const ok=dirOk(d.obj.k,m,d.obj.n),conf=clamp(conf0+(ok?(m.champ?25:15):-25),0,100),strikes=ok?0:st0+1,despido=strikes>=2;
 nc.dir={conf:despido?50:conf,strikes:despido?0:strikes};if(despido)nc.dir.ofertas=dirOffers(nc,m.club);else dirEnsure(nc);
 return{obj:d.obj,ok,conf,strikes,despido,ofertas:nc.dir.ofertas}}
// Despedido: el DT elige una de las ofertas. Cambia el club (y la categoría si la oferta es de una abajo) antes de empezar la temporada.
function careerMove(car,club){const d=car&&car.dir;if(!d||!Array.isArray(d.ofertas)||!d.ofertas.includes(club))return{error:'Oferta inválida'};const cat=car.cats.findIndex(c=>c.teams.includes(club));if(cat<0)return{error:'Oferta inválida'};
 car.me={club,cat};d.ofertas=null;d.obj=null;const h=car.hist&&car.hist[car.hist.length-1];if(h)h.desp=club;car.pre=preGen(car);if(car.cp&&!car.cp.rd&&!car.cp.in)car.cp=copaInit(car);if(car.lib&&!car.lib.rd&&!car.lib.in)car.lib=libInit(car,car.lib.grupos);if(car.sud&&!car.sud.rd&&!car.sud.in)car.sud=sudInit(car,car.sud.grupos,car.lib);dirEnsure(car);return{car}}
// Extras de la carrera: tabla histórica por división (car.ht) y todos los títulos del mundo simulado (car.tit).
// ht[div] = {n: nombre, t: {club: [temporadas, pj, g, e, p, gf, gc, pts]}}; tit = [[año, competición, club, tipo]] con tipo liga | torneo | copa | intl.
function xtClose(car,nc,o){const ht={},tit=(car.tit||[]).slice(),y=car.season;
 for(const[k,v]of Object.entries(car.ht||{}))ht[k]={n:v.n,t:{...v.t},r:v.r};
 const add=(c,rows)=>{const k=c.div||c.name,H=(ht[k]=ht[k]||{n:c.name,t:{}});H.n=c.name;rows.forEach(q=>{if(!q||!TM[q.id]||!q.pj)return;const r=(H.t[q.id]=(H.t[q.id]||[0,0,0,0,0,0,0,0]).slice());r[0]++;r[1]+=q.pj|0;r[2]+=q.g|0;r[3]+=q.e|0;r[4]+=q.p|0;r[5]+=q.gf|0;r[6]+=q.ga|0;r[7]+=q.pts|0;H.t[q.id]=r;if(!H.r||(q.pts|0)>H.r[2])H.r=[car.season,q.id,q.pts|0,q.pj|0]})};   // r: récord de puntos en una temporada [año, club, pts, pj]
 car.cats.forEach((c,i)=>{try{if(c.div=='ar7'||c.div=='ar8'){add(c,tabsInter(car,i,o.table).flat());return}if(i==o.mc){add(c,Array.isArray(o.table)?o.table:[]);return}const p=car.pre&&car.pre[i];if(!p)return;const Z=car.izp&&car.izp[c.div]&&car.zones[c.div];if(Z&&p.z){add(c,p.z.flatMap((r,j)=>preTab(r,Z[j])));return}const fx=[...(p.a||[]),...(p.c||[]),...(p.z||[])].flat(1);if(fx.length)add(c,preTab(fx,c.teams))}catch(e){}});
 const T=(comp,id,tp)=>{if(id&&TM[id])tit.push([y,comp,id,tp])};
 car.cats.forEach((c,i)=>{const z=o.zr&&o.zr[i];if(c.div=='ar1'&&z&&z.rep&&z.rep.tor){z.rep.tor.forEach(t=>T(c.name+' · '+t.n,t.champ,'torneo'));T(c.name+' · Tabla Anual',o.champs[i],'liga');return}
  if(i==0&&o.uyr){const I=o.uyr.info||{};T(c.name+' · Apertura',I.ap,'torneo');T(c.name+(I.ini?' · Torneo Inicial':' · Intermedio'),I.int,'torneo');T(c.name+' · Clausura',I.cl,'torneo');T('Campeonato Uruguayo',o.champs[i],'liga');return}
  if(z&&z.champs){z.champs.forEach((id,r)=>T(c.name+' · Región '+D.REG8[r],id,'liga'));return}
  T(c.name,o.champs[i],'liga')});
 if(car.cp&&car.cp.champ)T(car.lg=='uy'?'Copa AUF Uruguay':'Copa Argentina',car.cp.champ,'copa');
 if(car.lib&&car.lib.y==y&&car.lib.champ)T('Copa Libertadores',car.lib.champ,'intl');
 if(car.sud&&car.sud.y==y&&car.sud.champ)T('Copa Sudamericana',car.sud.champ,'intl');
 nc.ht=ht;nc.tit=tit}
// ---- Mercado de pases (Extras, versión base). Precio por media y edad (millones de US$); caja por club según división y nivel;
// ventanas en la pretemporada (antes de la fecha 1) y el receso (entre torneos en Primera, o a mitad de la liga). Sin préstamos ni contratos.
// car.mk = {caja:{club:M}, ven:{y,t,altas}, venta:[uid], log:[[año,uid,nombre,de,a,precio]]}.
const MKB={ar1:[4,25],ar2:[1,5],ar3:[.3,1.5],ar5:[.3,1.5],ar4:[.1,.5],ar6:[.05,.2],ar7:[.05,.2],ar8:[.02,.08],uy1:[.8,6],uy2:[.1,.6]},MKMIN={POR:2,DEF:6,MED:6,DEL:3},MKCAP={POR:3,DEF:9,MED:9,DEL:7};
const mkR=x=>x>0?Number(x.toPrecision(2)):0,mkC=x=>Math.round(x*100)/100;
// el precio se calibró cuando Primera tenía +10: se lleva la media a aquella escala (59 o más: +10; 53 o menos: igual; en el medio, lineal) para que los precios no cambien
const mkEsc=r=>r>=59?r+10:r<=53?r:53+(r-53)*16/6;
function mkPrice(p){const r=mkEsc(Number(p&&p.r)||50),a=Number(p&&p.age)||25,f=a<=21?1.4:a<=27?1.15-(a-22)*.03:a<=30?.85:a<=33?.55:.3;return mkR(.25*Math.exp((r-60)/7.2)*f)}
function mkBase(id,div){const B=MKB[div]||[.1,.5],d=DIVS.find(x=>x.id==div),rs=d?d.teams.map(t=>TM[t.id]?TM[t.id].r:50):div=='ar7'||div=='ar8'?[40,50]:[50],lo=Math.min(...rs),hi=Math.max(...rs),r=TM[id]?TM[id].r:lo;return Math.max(B[0]*.25,B[0]+(B[1]-B[0])*(hi>lo?(r-lo)/(hi-lo):.5))}   // con piso: un club muy por debajo de la división (personalizada) no puede tener ingreso negativo
const mkModo=car=>car.mode=='real'||(car.mode=='pers'&&!car.single),mkOrig=(car,id,div)=>{if(car.mode!='pers')return div;const d=DIVS.find(x=>x.ok&&x.teams.some(t=>t.id==id));return d?d.id:div};   // personalizada: categorías mezcladas, la caja sale de la división de origen del club
function mkInit(car){if(!car||!Array.isArray(car.cats)||!mkModo(car))return null;if(!car.rosters&&REG){car.rosters=REG.init(car.cats,id=>squadMode(id,false));loadSquads(car.rosters)}if(!car.rosters)return null;if(!car.mk)car.mk={caja:{},ven:null,venta:[],log:[]};const C=car.mk.caja;car.cats.forEach(c=>c.teams.forEach(id=>{if(C[id]==null)C[id]=mkR(mkBase(id,mkOrig(car,id,c.div)))}));return car.mk}
function mkWindow(v){if(!v||!['pre','lobby'].includes(v.phase)||!v.total||(v.cfg&&v.cfg.fmt=='copa'&&v.cfg.displayFmt=='mixto'))return null;/* playoffs de la personalizada: la ronda vuelve a 0, pero el mercado ya cerró */if(v.round==0)return'pre';const s=v.cfg&&v.cfg.seg,mid=v.cfg&&v.cfg.uy==2?uyCl0:Array.isArray(s)&&s.length>1?s[0]:Math.floor(v.total/2);return v.round==mid?'rec':null}
const mkDiv=(car,id)=>{const c=car.cats.find(c=>c.teams.includes(id));return c?c.div:null};
function mkAsk(car,from,uid){const sq=car.rosters[from]||[],p=sq.find(x=>x.uid==uid);if(!p)return 0;const mej=sq.filter(x=>(Number(x.r)||0)>(Number(p.r)||0)).length;return mkR(mkPrice(p)*(mej<11?1.3:1))}   // los 11 de mejor media del club piden 30 % más
function mkCuenta(sq){const n={POR:0,DEF:0,MED:0,DEL:0};sq.forEach(p=>n[p.p]=(n[p.p]||0)+1);return n}
function mkPuedeSoltar(sq,p,min){const n=mkCuenta(sq);return sq.length-1>=min&&n[p.p]-1>=(MKMIN[p.p]||0)}
function mkVen(car,w){const mk=mkInit(car);if(!mk.ven||mk.ven.y!=car.season||mk.ven.t!=w)mk.ven={y:car.season,t:w,altas:0};return mk.ven}
function mkMove(car,p,from,to,price,w){const a=car.rosters[from],b=car.rosters[to],mk=car.mk;a.splice(a.indexOf(p),1);b.push(p);mk.caja[to]=mkC((mk.caja[to]||0)-price);mk.caja[from]=mkC((mk.caja[from]||0)+price);mk.venta=mk.venta.filter(u=>u!=p.uid);mk.log.push([car.season,p.uid,p.n,from,to,price,p.p,w||'',p.specificRole||'']);if(mk.log.length>300)mk.log.splice(0,mk.log.length-300);loadSquads(car.rosters)}
// Interés del jugador en venir (lo cuenta su representante): figura de su club = difícil; suplente = quiere jugar; bajar de categoría resta, subir suma.
// La respuesta a una oferta es fija en cada ventana (h01), así que insistir no cambia nada.
const MKFR={alta:['Está con pocos minutos y quiere jugar. Le interesa venir.','Su representante dice que le encantaría sumarse.','Busca continuidad: si lo llamás, viene.'],media:['Lo va a pensar. Sabe que acá tendría minutos.','Le gusta la idea, pero no está apurado por irse.','Está cómodo en su club. Puede salir bien o no.'],baja:['Es una de las figuras de su club. Difícil que quiera irse.','No le interesa bajar de categoría.','Está muy firme donde está. Pocas chances.']};
function mkInteres(car,from,uid){const sq=(car.rosters||{})[from]||[],p=sq.find(x=>x.uid==uid);if(!p)return null;const to=car.me.club,mej=sq.filter(x=>(Number(x.r)||0)>(Number(p.r)||0)).length,iA=car.cats.findIndex(c=>c.teams.includes(from)),iB=car.cats.findIndex(c=>c.teams.includes(to)),dl=(iA<0||iB<0)?0:(CXLVL[iA]||0)-(CXLVL[iB]||0);
 const rol=mej<3?'fig':mej<11?'tit':'sup';let x=.55+(rol=='fig'?-.3:rol=='tit'?-.1:.2)+dl*.25+(dl==0?((TM[to]?TM[to].r:60)-(TM[from]?TM[from].r:60))/40:0)+((Number(p.age)||25)>=32?.1:0);x=Math.max(.05,Math.min(.95,x));
 const nv=x>=.65?'alta':x>=.35?'media':'baja',L=MKFR[nv],k=nv=='baja'?(rol=='fig'?0:dl<0?1:2):nv=='alta'?(rol=='sup'?0:Math.floor(h01(uid+'|fr')*2)+1):Math.floor(h01(uid+'|fr')*3);return{s:Math.round(x*100)/100,nv,txt:L[k]}}
function mkBuy(car,o){o=o||{};if(!o.w)return'El mercado está cerrado';const mk=mkInit(car);if(!mk)return'Solo en el modo carrera';const to=car.me.club,from=o.from,a=car.rosters[from],b=car.rosters[to];if(!a||!b||from==to||!mkDiv(car,from))return'Ese club no vende';
 const p=a.find(x=>x.uid==o.uid);if(!p)return'Ese jugador ya no está en el club';const ven=mkVen(car,o.w);if(ven.altas>=5)return'Ya hiciste 5 compras en esta ventana';if(b.length>=32)return'Tu plantel está completo (32)';
 if(!mkPuedeSoltar(a,p,20))return TM[from].name+' no vende: se quedaría corto en ese puesto';const price=mkAsk(car,from,o.uid);if((mk.caja[to]||0)<price)return'No te alcanza la plata';
 const it=mkInteres(car,from,o.uid);if(ven.no&&ven.no.includes(o.uid))return p.n+' ya te dijo que no en esta ventana';if(it&&h01(car.season+'|si|'+ven.t+'|'+o.uid)>it.s){(ven.no=ven.no||[]).push(o.uid);return p.n+' no quiso venir. Su representante: «'+(it.nv=='baja'?'Ya te había avisado.':'Prefiere quedarse.')+'»'}
 mkMove(car,p,from,to,price,o.w);ven.altas++;return{ok:1,price,n:p.n}}
function mkOffers(car,uid){const mk=mkInit(car),me=car.me.club,sq=(car.rosters||{})[me]||[],p=sq.find(x=>x.uid==uid);if(!mk||!p)return[];const val=mkPrice(p),out=[];
 car.cats.forEach(c=>c.teams.forEach(id=>{if(id==me)return;const r=car.rosters[id];if(!r||r.length>=32)return;const n=mkCuenta(r);if(n[p.p]>=(MKCAP[p.p]||9))return;const avg=r.reduce((s,x)=>s+(Number(x.r)||0),0)/r.length;if(p.r<avg-2)return;
  const of=mkR(val*(.7+.3*h01(car.season+'|of|'+uid+'|'+id+'|'+((mk.ven&&mk.ven.t)||''))));if((mk.caja[id]||0)>=of&&of>0)out.push({club:id,price:of})}));
 return out.sort((a,b)=>b.price-a.price||(a.club<b.club?-1:1)).slice(0,3)}
// Pases entre clubes de la IA: una vez por ventana (car.mk.ia = 'año|ventana'). Cada club compra con 35 % de chance (hasta 2 en la pretemporada, 1 en el receso):
// busca el puesto donde está más corto, un jugador de nivel parecido de su división o de la de al lado que el vendedor pueda soltar, que no sea figura
// (salvo que suba de categoría) y que pueda pagar con hasta el 60 % de su caja. Devuelve los clubes que cambiaron (para rearmar sus tácticas).
// Ofertas de la IA por tus jugadores (sin ponerlos en venta): una vez por ventana (car.mk.pk), hasta 3, de clubes de tu división o de una más arriba
// que pueden pagar, tienen lugar y no están llenos en ese puesto. Pagan del 90 % al 130 % del precio. Vencen al cerrar la ventana.
// car.mk.pro = [{uid,club,price,y,w,c}] (c: ya pediste más).
function mkPropuestas(car,w){const mk=mkInit(car);if(!mk||!w)return[];const key=car.season+'|'+w;if(mk.pk==key)return mkProAct(car,w);mk.pk=key;mk.pro=[];
 const yo=car.me.club,sq=car.rosters[yo]||[],lv=id=>{const i=car.cats.findIndex(c=>c.teams.includes(id));return i<0?9:CXLVL[i]||0},lY=lv(yo);
 const cand=sq.filter(p=>!mk.venta.includes(p.uid)&&mkPuedeSoltar(sq,p,18)).map(p=>[p,(Number(p.r)||0)+((Number(p.age)||30)<=24?4:0)+h01(key+'|pc|'+p.uid)*10]).sort((a,b)=>b[1]-a[1]).slice(0,8);
 const clubs=car.cats.flatMap(c=>c.teams).filter(id=>id!=yo&&car.rosters[id]&&lv(id)<=lY&&lv(id)>=lY-1);
 const q=h01(key+'|nq|'+yo),obj=q<.2?0:q<.55?1:q<.85?2:3;   // cuántas ofertas llegan: 0 (20 %), 1 (35 %), 2 (30 %) o 3 (15 %)
 for(const[p]of cand){if(mk.pro.length>=obj)break;let best=null,bs=-1;
  for(const id of clubs){const r=car.rosters[id];if(r.length>=32||mkCuenta(r)[p.p]>=(MKCAP[p.p]||9))continue;const m=r.reduce((a,x)=>a+(Number(x.r)||0),0)/r.length;if(p.r<m-6)continue;
   const pr=mkR(mkPrice(p)*(.9+.4*h01(key+'|pp|'+p.uid+'|'+id)));if(!(pr>0)||(mk.caja[id]||0)<pr)continue;const sc=h01(key+'|pb|'+p.uid+'|'+id);if(sc>bs){bs=sc;best={uid:p.uid,club:id,price:pr,y:car.season,w,c:0}}}
  if(best)mk.pro.push(best)}
 return mk.pro}
const mkProAct=(car,w)=>((car.mk&&car.mk.pro)||[]).filter(o=>o.y==car.season&&o.w==w);
// Qué quiere tu jugador ante una oferta: suplente o club más grande = quiere irse; figura o club más chico = prefiere quedarse a pelearla.
const MKGA={irse:['Quiere irse: lo ve como un paso adelante.','Tiene pocos minutos y quiere jugar.'],abierto:['Está abierto a escuchar.','No lo descarta, depende de vos.'],quedarse:['Prefiere quedarse a pelearla.','Está cómodo acá y no quiere irse.']};
function mkGanas(car,uid,club){const yo=car.me.club,sq=(car.rosters||{})[yo]||[],p=sq.find(x=>x.uid==uid);if(!p||!TM[club])return null;const mej=sq.filter(x=>(Number(x.r)||0)>(Number(p.r)||0)).length,lv=id=>{const i=car.cats.findIndex(c=>c.teams.includes(id));return i<0?9:CXLVL[i]||0},dl=lv(yo)-lv(club);
 let x=.5+(mej<3?-.15:mej<11?0:.25)+dl*.25+(dl==0?((TM[club].r||60)-(TM[yo]?TM[yo].r:60))/40:0)+((Number(p.age)||25)>=31?.1:0);const k=x>=.65?'irse':x>=.4?'abierto':'quedarse';return{k,txt:MKGA[k][Math.floor(h01(uid+'|ga|'+club)*2)]}}
function mkResponder(car,o){o=o||{};const mk=mkInit(car),L=mk&&mk.pro||[],of=L[o.i];if(!of||!o.w||of.y!=car.season||of.w!=o.w)return'Esa oferta ya venció';const yo=car.me.club,sq=car.rosters[yo]||[],p=sq.find(x=>x.uid==of.uid);
 if(!p){L.splice(o.i,1);return'Ese jugador ya no está en tu plantel'}
 if(o.a=='no'){L.splice(o.i,1);return{ok:1,r:'no'}}
 if(o.a=='mas'){if(of.c)return'Ya pediste más por esta oferta';of.c=1;const sube=mkR(of.price*1.15);if(h01(car.season+'|'+o.w+'|mas|'+of.uid+'|'+of.club)<.55&&(mk.caja[of.club]||0)>=sube){of.price=sube;return{ok:1,r:'sube',price:sube}}L.splice(o.i,1);return{ok:1,r:'retira'}}
 if(!mkPuedeSoltar(sq,p,18))return'No podés quedarte con menos de 18 jugadores ni sin '+({POR:'2 arqueros',DEF:'6 defensores',MED:'6 mediocampistas',DEL:'3 delanteros'}[p.p]||'ese puesto');
 const b=car.rosters[of.club];if(!b||b.length>=32||(mk.caja[of.club]||0)<of.price){L.splice(o.i,1);return TM[of.club].name+' ya no puede pagarlo'}
 mkMove(car,p,yo,of.club,of.price,o.w);mk.pro=L.filter(x=>x.uid!=of.uid);return{ok:1,r:'si',price:of.price,n:p.n,club:of.club}}
function mkIA(car,w){const mk=mkInit(car);if(!mk||!w)return[];const key=car.season+'|'+w;if(mk.ia==key)return[];mk.ia=key;const yo=car.me.club,lv=id=>{const i=car.cats.findIndex(c=>c.teams.includes(id));return i<0?9:CXLVL[i]||0},avg=sq=>sq.reduce((a,x)=>a+(Number(x.r)||0),0)/Math.max(1,sq.length);
 const all=car.cats.flatMap(c=>c.teams).filter(id=>id!=yo&&car.rosters[id]),ord=all.slice().sort((a,b)=>h01(key+'|o|'+a)-h01(key+'|o|'+b)),cambio=new Set,max=w=='pre'?2:1;
 for(const B of ord){let n=0;for(let t=0;t<max;t++){if(h01(key+'|q|'+B+'|'+t)>.35)continue;const sb=car.rosters[B];if(sb.length>=30)break;const cn=mkCuenta(sb),ID={POR:3,DEF:9,MED:9,DEL:6},rk=['POR','DEF','MED','DEL'].map(k=>[k,cn[k]/ID[k]]).sort((a,b)=>a[1]-b[1]),need=rk[0][1]<1?rk[0][0]:['DEF','MED','DEL'][Math.floor(h01(key+'|n|'+B+'|'+t)*3)],m=avg(sb),lB=lv(B),caja=mk.caja[B]||0;let best=null,bs=-1;
  for(const A of all){if(A==B||Math.abs(lv(A)-lB)>1)continue;const sa=car.rosters[A],srt=sa.map(x=>Number(x.r)||0).sort((a,b)=>b-a);for(const p of sa){if(p.p!=need||p.r<m-3||p.r>m+7)continue;const fig=(Number(p.r)||0)>=srt[2];if(fig&&lv(A)<=lB)continue;const pr=mkAsk(car,A,p.uid);if(pr>caja*.6||!mkPuedeSoltar(sa,p,20))continue;const sc=h01(key+'|c|'+B+'|'+p.uid);if(sc>bs){bs=sc;best=[A,p,pr]}}}
  if(best){mkMove(car,best[1],best[0],B,best[2],w);cambio.add(B);cambio.add(best[0]);n++}}}
 return[...cambio]}
function mkSell(car,o){o=o||{};if(!o.w)return'El mercado está cerrado';const mk=mkInit(car),me=car.me.club,a=car.rosters[me],p=a&&a.find(x=>x.uid==o.uid);if(!p)return'Ese jugador ya no está en tu plantel';
 if(!mkPuedeSoltar(a,p,18))return'No podés quedarte con menos de 18 jugadores ni sin '+({POR:'2 arqueros',DEF:'6 defensores',MED:'6 mediocampistas',DEL:'3 delanteros'}[p.p]||'ese puesto');
 const of=mkOffers(car,o.uid).find(x=>x.club==o.to);if(!of)return'Esa oferta ya no está';mkVen(car,o.w);mkMove(car,p,me,o.to,of.price,o.w);return{ok:1,price:of.price,n:p.n,club:o.to}}
function mkClose(car,nc){if(!car.mk)return;const mk={caja:{...car.mk.caja},ven:null,venta:[],log:(car.mk.log||[]).slice(-300),ia:''},y=car.season,tit=new Set((nc.tit||[]).filter(x=>x[0]==y).map(x=>x[2]+'|'+x[3]));
 nc.cats.forEach((c,i)=>c.teams.forEach(id=>{const b=mkBase(id,c.div),antes=mkDiv(car,id),sube=antes&&CXLVL&&CXLVL[car.cats.findIndex(x=>x.div==antes)]>CXLVL[i];let ing=.6*b;if(tit.has(id+'|liga')||tit.has(id+'|torneo'))ing+=.3*b;if(tit.has(id+'|copa'))ing+=.15*b;if(tit.has(id+'|intl'))ing+=.5*b;if(sube)ing+=.2*b;mk.caja[id]=mkC((mk.caja[id]||0)+ing)}));
 const mio=new Set(((nc.rosters||car.rosters||{})[nc.me.club]||[]).map(p=>p.uid));mk.venta=(car.mk.venta||[]).filter(u=>mio.has(u));nc.mk=mk}
// ---- Cantera (Extras): la reserva del club del usuario. car.res = {club, l:[jugadores], nov:{y,libres,altas}}. Reales de public/reservas.js y,
// lo que falta, juveniles generados (REG.canteraIni). Se sube o se baja a cualquiera entre fechas; al cerrar la temporada evolucionan y se renuevan.
const RESV=()=>typeof window!=='undefined'?window.RESERVAS||{}:typeof require!=='undefined'?require('./reservas'):{},resUsados=car=>Object.values(car.rosters||{}).flatMap(q=>q.map(p=>REG.nomN(p.n)));
function resInit(car){if(!REG||!mkInit(car))return null;const id=car.me.club,sq=car.rosters[id];if(!sq)return null;if(!car.res||car.res.club!=id)car.res={club:id,l:REG.canteraIni(id,sq,RESV()[id],car.season,resUsados(car))};return car.res}
const resAbierto=v=>!!(v&&v.off&&['pre','lobby'].includes(v.phase)&&v.total);
function resSubir(car,uid){const R=resInit(car),i=R?R.l.findIndex(p=>p.uid==uid):-1;if(i<0)return'Ese jugador ya no está en la reserva';const sq=car.rosters[R.club];if(sq.length>=32)return'Tu plantel está completo (32). Vendé o bajá a alguien para hacer lugar';
 const p=R.l.splice(i,1)[0];sq.push(p);loadSquads({[R.club]:sq});return{ok:1,n:p.n}}
function resPuedeBajar(car,p){const sq=car.rosters[car.me.club]||[];return(Number(p.age)||99)<=REG.RSV.edad-1&&mkPuedeSoltar(sq,p,18)&&resInit(car).l.length<REG.RSV.max}
function resBajar(car,uid){const R=resInit(car),sq=R&&car.rosters[R.club],p=sq&&sq.find(x=>x.uid==uid);if(!p)return'Ese jugador ya no está en tu plantel';if((Number(p.age)||99)>REG.RSV.edad-1)return'A la reserva solo pueden bajar jugadores de hasta '+(REG.RSV.edad-1)+' años';if(R.l.length>=REG.RSV.max)return'La reserva está completa ('+REG.RSV.max+')';
 if(!mkPuedeSoltar(sq,p,18))return'No podés quedarte con menos de 18 jugadores ni corto en ese puesto';sq.splice(sq.indexOf(p),1);R.l.push(p);const mk=car.mk;mk.venta=mk.venta.filter(u=>u!=uid);if(mk.pro)mk.pro=mk.pro.filter(o=>o.uid!=uid);loadSquads({[R.club]:sq});return{ok:1,n:p.n}}
function resClose(car,nc){if(!car.res||!REG||!nc.rosters)return;const id=nc.me.club;if(car.res.club!=id){delete nc.res;return}const c=REG.canteraCierre(id,car.res.l,nc.rosters[id],nc.season,p=>DEV?DEV.seasonStep({...p},{seed:p.uid+'|'+car.season,uso:0,hecho:0}):p,resUsados(nc));nc.res={club:id,l:c.l,nov:{y:nc.season,libres:c.libres,altas:c.altas}}}
// Los índices del plantel cambian con un pase: cansancio, lesiones y suspensiones se vuelven a asignar por jugador (P.fk = plantel con el que se anotaron).
const mkTac=X=>{const t=X.tac||{},n=newTac(X.team);if(X.bot||X.ai)return{...n,auto:1};['st','pr','wing','sal','mk','ld','auto','k1','k2'].forEach(k=>{if(t[k]!=null)n[k]=t[k]});if(t.f!=null&&t.f!=n.f){n.f=t.f;n.xi=autoXI(squad(X.team),t.f,susOf(X),t.st)}return n};   // un pase rearma el once, pero respeta la formación, la táctica y las opciones del DT
function mkFisico(X){const k=X.fk;if(!k||!X.team)return;const nu=squad(X.team).map(x=>x.uid||x.n),ix=i=>nu.indexOf(k[i]),mv=o=>{const n={};for(const i in o||{}){const j=ix(+i);if(j>=0)n[j]=o[i]}return n};X.ft=mv(X.ft);X.inj=mv(X.inj);X.sus=(X.sus||[]).map(ix).filter(j=>j>=0);X.fk=nu}
// Después de un pase: rearma la táctica de tu equipo (los índices del XI cambian) y mueve el desarrollo del jugador de club.
function mkRetacAll(code,clubs,suave){const r=rooms[code];if(!r||!clubs||!clubs.length)return;const C=new Set(clubs);if(r.sqc)C.forEach(id=>delete r.sqc[id]);r.order.forEach(q=>{const X=r.pl[q];if(X&&X.team&&C.has(X.team)){mkFisico(X);if(!suave)X.tac=mkTac(X)}});r.touched=Date.now();push(r)}   // suave: solo se sumó un jugador al final del plantel, el once del DT queda como estaba
function mkRetac(code,pid,mv){const r=rooms[code];if(!r)return'Sala inexistente';const P=r.pl[pid];if(!P||!P.team)return'Jugador inválido';if(mv&&r.sqc){delete r.sqc[mv.from];delete r.sqc[mv.to]}if(mv&&r.dev&&r.dev[mv.from]&&r.dev[mv.from][mv.uid]){const d=r.dev[mv.from][mv.uid];delete r.dev[mv.from][mv.uid];(r.dev[mv.to]=r.dev[mv.to]||{})[mv.uid]=d}
 r.order.forEach(q=>{const X=r.pl[q];if(!X||!X.team)return;if(q==pid||(mv&&(X.team==mv.from||X.team==mv.to))){mkFisico(X);X.tac=mkTac(X)}});r.touched=Date.now();push(r);return null}
// Ranking de técnicos (Extras). car.dt: DT actual de cada club de la carrera (null = sin DT); car.dtr: ranking acumulado
// {clave:[nombre,temporadas,puntos,títulos,ascensos,club,puntaje de la última,año de la última,esUsuario]}; car.dtl: libres;
// car.dtm: movimientos del último cierre. Puntaje por temporada: rendimiento (puesto esperado por fuerza del plantel − real,
// de −10 a +10) + liga/torneo 5, copa nacional 3, copa internacional 8, ascenso 4, descenso −3. El usuario suma con su nombre
// de DT (car.dtn, lo pone la interfaz). La IA despide con puntaje ≤ −4 (60 %) o descenso (80 %) y contrata entre los libres.
const h01=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0)/4294967296};
function dtInit(car){if(!car||!Array.isArray(car.cats))return car;if(!car.dt){const dt={},usados=new Set();car.cats.forEach(c=>c.teams.forEach(id=>{const n=D.DTS&&D.DTS[id];dt[id]=n&&!usados.has(n)?n:null;if(n)usados.add(n)}));car.dt=dt;car.dtl=car.dtl||[];car.dtr=car.dtr||{};const m=car.me&&car.me.club;if(m&&dt[m]){car.dtl.push(dt[m]);dt[m]=null}}return car}
// Puntos del ranking (car.dtv=2). Por temporada: % de los puntos de liga ganados (0 a 100, así no pesa cuántas fechas tiene cada categoría), hasta 30 por terminar mejor de
// lo esperado, 40 por la liga, 25 por cada torneo y 30 por ascender, todo por el valor de la categoría; más 40 por la copa nacional y 80 por la internacional. Solo suman.
const DTK={ar1:1,uy1:1,ar2:.8,uy2:.7,ar3:.65,ar5:.65,ar4:.5,ar6:.4,ar7:.5,ar8:.35},dtCat=(c,i)=>DTK[c&&c.div]||[1,.8,.65,.65,.5,.4,.5,.35][i]||.4;
function dtPuntos(k,q){return Math.round(k*(100*(q.pj?q.pts/(3*q.pj):0)+3*Math.max(0,q.rend||0)+40*(q.liga||0)+25*(q.torneo||0)+30*(q.asc||0))+40*(q.copa||0)+80*(q.intl||0))}
// Carreras con el puntaje anterior (rendimiento, títulos ×5, ascensos ×4): se pasan a la escala nueva con lo que guarda cada fila, tomando la mitad de los puntos en juego por temporada.
function dtFilas(car){const R=car.dtr||{};if(car.dtv==2)return R;const k={},out={};car.cats.forEach((c,i)=>c.teams.forEach(id=>k[id]=dtCat(c,i)));
 for(const[n,v]of Object.entries(R)){const r=v.slice(),c=k[r[5]]||.5;r[2]=Math.round(c*(50*r[1]+3*Math.max(0,r[2]-5*r[3]-4*r[4])+40*r[3]+30*r[4]));r[6]=Math.round(c*(50+3*Math.max(0,Math.min(10,r[6]))));out[n]=r}return out}
function dtClose(car,nc,o){dtInit(car);const y=car.season,dt={...car.dt},dtl=(car.dtl||[]).slice(),dtr={},mov=[],me=car.me.club,yo='yo:'+(String(car.dtn||'').trim().slice(0,24)||'Vos');
 for(const[k,v]of Object.entries(dtFilas(car)))dtr[k]=v.slice();
 const pts={},tit={},asc={},np={},tp0={},rd0={};   // pts: rendimiento (decide los despidos); np: puntos del ranking
 o.st.forEach((ord,i)=>{const n=ord.length;if(n<2)return;const fz=o.fz;
  const esp=ord.slice().sort((a,b)=>fz[b]-fz[a]||(a<b?-1:1));ord.forEach((id,real)=>{rd0[id]=pts[id]=Math.max(-10,Math.min(10,(esp.indexOf(id)-real)/(n-1)*20))});
  (o.up[i]||[]).forEach(id=>{if(i>0){pts[id]=(pts[id]||0)+4;asc[id]=1}});(o.down[i]||[]).forEach(id=>pts[id]=(pts[id]||0)-3)});
 (nc.tit||[]).forEach(([yy,,id,tp])=>{if(yy!=y||pts[id]==null)return;(tp0[id]=tp0[id]||{})[tp]=(tp0[id][tp]||0)+1;pts[id]+=tp=='intl'?8:tp=='copa'?3:5;tit[id]=(tit[id]||0)+1});
 car.cats.forEach((c,i)=>{const h=c.div||c.name,A=((nc.ht||{})[h]||{t:{}}).t,B=((car.ht||{})[h]||{t:{}}).t;c.teams.forEach(id=>{const a=A[id]||[],b=B[id]||[];np[id]=dtPuntos(dtCat(c,i),{pj:(a[1]||0)-(b[1]||0),pts:(a[7]||0)-(b[7]||0),rend:rd0[id],asc:asc[id],...tp0[id]})})});
 const bajo=new Set(o.down.flat());
 for(const id of Object.keys(pts)){const nom=id==me?yo.slice(3):dt[id];if(!nom)continue;const k=id==me?yo:nom,p=Math.round(pts[id]*10)/10,r=dtr[k]||[nom,0,0,0,0,id,0,y,id==me?1:0];
  r[1]++;r[2]+=np[id]||0;r[3]+=tit[id]||0;r[4]+=asc[id]||0;r[5]=id;r[6]=np[id]||0;r[7]=y;dtr[k]=r;
  if(id!=me&&(p<=-4||bajo.has(id))&&h01(y+'|d|'+id)<(bajo.has(id)?.8:.6)){mov.push(['d',nom,id]);dtl.push(nom);dt[id]=null}}
 const nme=nc.me&&nc.me.club,echados=new Set(mov.map(m=>m[2]));
 if(nme&&dt[nme]){mov.push(['l',dt[nme],nme]);dtl.push(dt[nme]);dt[nme]=null}
 if(me!=nme&&dt[me]===undefined)dt[me]=null;
 nc.cats.forEach(c=>c.teams.forEach(id=>{if(dt[id]===undefined)dt[id]=null;if(id==nme||dt[id]||!dtl.length)return;const ok=dtl.filter(n=>!(echados.has(id)&&mov.some(m=>m[0]=='d'&&m[1]==n&&m[2]==id)));if(!ok.length)return;const n=ok[Math.floor(h01(y+'|c|'+id)*ok.length)];dtl.splice(dtl.indexOf(n),1);dt[id]=n;mov.push(['c',n,id])}));
 nc.dt=dt;nc.dtl=dtl;nc.dtr=dtr;nc.dtv=2;nc.dtm={y,l:mov}}
function dtView(car){dtInit(car);return{dt:car.dt,dtr:dtFilas(car),dtm:car.dtm||null,dtl:car.dtl||[]}}
function careerClose(car,table,segT,winner){const L=KL=[];try{const r=cierreTemp(car,table,segT,winner);if(r.summary)klPut(r.summary,L,(car.po&&car.po.res)||[]);   /* los playoffs jugados ya traen su resultado */ return r}finally{KL=null}}
function cierreTemp(car,table,segT,winner){
 car={...car};   // copia superficial: el cierre completa datos (técnicos) sin tocar la carrera recibida
 if(!car||!Array.isArray(car.cats)||!car.cats.length||!CXKS.includes(car.cats.length))return{error:'Carrera inválida'};
 car={...car,cats:car.cats.map(c=>({...c,teams:c.teams.slice()})),zones:car.zones&&Object.fromEntries(Object.entries(car.zones).map(([k,z])=>[k,z.map(a=>a.slice())]))};   // copia de lo que el cierre reordena o completa: la carrera recibida no se toca
 if(!car.pre)car={...car,pre:preGen(car)};   // las otras divisiones se simulan partido a partido (sus puntos van a la tabla histórica)
 const adj=careerTeamAdj(car);
 const k=car.cats.length,ud=k>1?car.ud:0,cp=car.cup||[ud,ud,ud,ud],sz=car.cats.map(c=>c.teams.length),mc=car.me.cat,club=car.me.club,zc=car.zones&&car.zones[car.cats[mc].div],zi=zc?zc.findIndex(a=>a.includes(club)):-1;
 const mine=(Array.isArray(table)?table:[]).slice().sort(cmpT).map(q=>q.id);
 const mios=misClubes(car);if(mine.length!=mios.length||!mine.every(id=>mios.includes(id)))return{error:'La tabla de la temporada no coincide con tu categoría'};
 const uyr=car.lg=='uy'&&car.mode=='real'?uyClose(car,table,segT,mc):null,uy2r=uyr?uy2Close(car,mine,segT,mc):null,zr={};if(car.zones)car.cats.forEach((c,i)=>{const Z=c.div=='ar1'?primZ(car):car.zones[c.div];if(!Z)return;if(c.div=='ar7'||c.div=='ar8'){zr[i]=interClose(car,i,table,adj);return}if(c.div=='ar1'){zr[i]=i==mc?primFrom(Z,table,segT,car.po&&car.po.res,adj,car.prom):primSim(Z,car.pre&&car.pre[i],adj,car.prom);if(!zr[i])throw new Error('falta la tabla del Apertura');return}const zt=Z.map((zz,j)=>i==mc?mine.filter(id=>zz.includes(id)):preZone(car,i,j,zz,'liga2'));zr[i]=ZF[c.div](...zt,adj,car.f27,k==8)});
 let xP=cp[3];if(zr[4]&&zr[5]){const C=zr[4],E=zr[5],w=kt(C.def,E.red,1,adj),won=w==E.red;E.promo={a:E.red,b:C.def,w};xP=won?2:1;C.order=[...C.order.filter(t=>t!=C.def&&t!=C.drop),C.def,C.drop];if(won)E.order=[E.order[0],E.red,...E.order.slice(1).filter(t=>t!=E.red)]}
 const st=car.cats.map((c,i)=>uyr&&i==0?uyr.order:uy2r&&i==1?uy2r.order:zr[i]?zr[i].order:i==mc?mine:preZone(car,i,0,c.teams,car.fmts?car.fmts[i]:car.fmt)),stay=[],up=st.map(()=>[]),down=st.map(()=>[]),inc=st.map(()=>[]);
 // Estructura: 0 Primera · 1 Nacional · 2 B Metro y 3 Federal A (vías paralelas) · 4 Primera C · 5 Promocional.
 // Nacional baja a cada club a B Metro (metropolitanos) o a Federal A (interior); las dos vías suben a Nacional tantos como recibieron. Federal A no tiene descenso.
 if(car.mode=='real'&&k>=3){const t=st[2],ko=zKO(t.slice(1,9),false,adj);zr[2]={rep:{red:ko.rds}};st[2]=[t[0],ko.w,...t.slice(1).filter(x=>x!=ko.w)]}   // B Metro: el campeón sube directo; el reducido (puestos 2.º a 9.º, partido único) da el 2.º ascenso. Pendiente de confirmar con reglamento.
 st.forEach((s,i)=>{const t=s.slice();stay[i]=t});
 const take=(i,c,top)=>{const t=stay[i];return top?t.splice(0,c):t.splice(t.length-c,c)};
 if(k>1){down[0]=take(0,cp[0],0);up[1]=take(1,cp[0],1);
  // En las carreras argentinas con las dos vías habilitadas, B Metro y Federal A son paralelas:
  // Nacional reparte sus descensos por región y cada vía devuelve a Nacional la misma cantidad de ascendidos.
  // Solo B Metro conecta hacia abajo con Primera C y Promocional; Federal A no desciende a esa vía.
  if(car.lg!='uy'&&k>=4){down[1]=take(1,cp[1],0);const dm=down[1].filter(isMetro),df=down[1].filter(id=>!isMetro(id));up[2]=take(2,dm.length,1);up[3]=take(3,df.length,1);
   if(k>=5){down[2]=take(2,cp[2],0);up[4]=take(4,cp[2],1);down[4]=k>=6?take(4,xP,0):[];if(k>=6)up[5]=take(5,xP,1)}
   if(k==8){down[3]=take(3,4,0);up[6]=take(6,4,1);down[6]=take(6,16,0);up[7]=take(7,16,1)}   // Federal A ↔ Argentino del Interior ↔ Regional
   inc[1]=[...down[0],...up[2],...up[3]];inc[0]=up[1];inc[2]=[...dm,...(k>=5?up[4]:[])];inc[3]=[...df,...(up[6]||[])];if(k==8){inc[6]=[...down[3],...up[7]];inc[7]=down[6]}if(k>=5){inc[4]=[...down[2],...(k>=6?up[5]:[])];if(k>=6)inc[5]=down[4]}}
  else{inc[0]=up[1];inc[1]=down[0]}}
 const teams=stay.map((t,i)=>[...t,...inc[i]]),to=teams.findIndex(t=>t.includes(club)),careerChamps=st.map((order,i)=>uyr&&i==0?uyr.info.def.champ:car.fmt=='mixto'?(i==mc?(winner||order[0]):zKO(order.slice(0,car.playoff||4),false,adj).w):zr[i]&&zr[i].champ||order[0]),pos=(zi>=0&&car.cats[mc].div!='ar1'?mine.filter(id=>zc[zi].includes(id)):mine).indexOf(club)+1,champ=careerChamps[mc]==club,res=CXLVL[to]<CXLVL[mc]?'sube':CXLVL[to]>CXLVL[mc]?'baja':'sigue';
 const nextAdapt=careerNextAdapt(car,teams);
 if(teams.some((t,i)=>t.length!=sz[i]))return{error:'Error interno: cantidad de equipos desbalanceada'};
 const fz={},fzA=careerTeamAdj(car);st.flat().forEach(id=>{try{fz[id]=preNum(id,fzA)}catch(e){fz[id]=0}});   // con los planteles que jugaron: loadSquads, más abajo, ya carga los de la temporada siguiente
 const nc={...car,adapt:nextAdapt,season:car.season+1,cup:car.cup?(RCUP[car.season+1]||car.cup):undefined,cats:car.cats.map((c,i)=>({...c,teams:teams[i]})),me:{club,cat:to},last:null,po:undefined,uyd:undefined,uy2po:undefined,hist:[...(car.hist||[]),{y:car.season,cat:car.cats[mc].name,pos,champ,res,club}]};if(REG&&car.rosters){nc.dev={};const gen=REG.next(evoCierre(car),nc.season),tam=REG.ajustarTamano?REG.ajustarTamano(gen.rosters,nc.season):{rosters:gen.rosters,events:[]};nc.rosters=tam.rosters;if(car.mode=='real'&&car.lg!='uy'&&!car.single&&k==6){const x=catsInter(nc.cats);nc.cats=[...nc.cats,...x];nc.k=8;nc.fmts=[...(nc.fmts||[]),'liga2','liga2'];Object.assign(nc.rosters,REG.init(x,id=>squadMode(id,false)))}/* las carreras empezadas antes suman las dos categorías nuevas al cerrar la temporada */nc.regenLog=[...(car.regenLog||[]),...gen.events,...tam.events];loadSquads(nc.rosters)}
 if(car.zones){nc.kd=undefined;Object.assign(nc,zonas27(nc.cats));const an=Object.fromEntries((zr[0]&&zr[0].an||[]).map(q=>[q.id,[q.pts,q.pj]]));nc.prom=Object.fromEntries(teams[0].map(id=>[id,an[id]?[...((car.prom||{})[id]||[]).slice(-1),an[id]]:[]]))}   // promedios: la temporada que termina y la anterior
 nc.pre=preGen(nc);if(uyr){nc.uyh=uyr.nextH;nc.uyPrev=Object.keys(uyr.nextH);nc.uyAsc=uy2r?uy2r.order.slice(0,3):undefined;nc.cp=copaInit(nc)}   // uyPrev: Tabla Anual de Primera de la temporada que termina (orden de nextH), para los pases libres de la Copa siguiente
 if(car.mode=='real'&&car.lg!='uy'){const L={};car.cats.forEach((c,i)=>L[c.div]=st[i]);const iA=car.cats.findIndex(c=>c.div=='ar2');
  if(iA>=0&&car.zones&&car.zones.ar2){const tb=car.zones.ar2.map((zz,j)=>iA==mc?(table||[]).filter(q=>zz.includes(q.id)).sort(cmpT):(car.pre&&car.pre[iA]&&car.pre[iA].z?preTab(car.pre[iA].z[j],zz):null));
   if(tb.every(Boolean)){const a=tb[0].map(q=>q.id),b=tb[1].map(q=>q.id),o=[];for(let i=0;i<7;i++)o.push(a[i],b[i]);o.push(...(cmpT(tb[0][7],tb[1][7])<=0?[a[7],b[7]]:[b[7],a[7]]));for(let i=8;i<a.length;i++)o.push(a[i],b[i]);L.ar2=o.filter(Boolean)}}
  nc.cq=copaQual(teams[0],L);nc.cp=copaInit(nc)}
 {const oq={uyr,tor:zr[0]&&zr[0].rep&&zr[0].rep.tor,anual:st[0],prim:teams[0]},lq=libQual(car,oq);nc.lib=libInit(nc,libGrupos(nc,lq,car.lib&&car.lib.champ));nc.sud=sudInit(nc,intlGrupos(nc,'sudamericana',sudQual(car,oq,lq),car.sud&&car.sud.champ),nc.lib)}if(car.sud&&car.sud.y==car.season&&nc.hist.length){const h=nc.hist[nc.hist.length-1];h.sud={res:car.sud.res||null,champ:car.sud.champ||null}}if(car.lib&&car.lib.y==car.season&&nc.hist.length){const h=nc.hist[nc.hist.length-1];h.lib={res:car.lib.res||null,champ:car.lib.champ||null}}
 xtClose(car,nc,{table,mc,champs:careerChamps,zr,uyr});
 try{dtClose(car,nc,{st,up,down,fz})}catch(e){}
 try{mkClose(car,nc)}catch(e){}
 try{resClose(car,nc)}catch(e){console.error('cantera:',e)}
   // mercado: ingreso de la temporada para cada club   // ranking de técnicos: si falla, la temporada se cierra igual
 const dirR=dirClose(car,nc,{club,pos,champ,res});
 return{car:nc,summary:{uy:uyr?uyr.info:undefined,uy2:uy2r?uy2r.info:undefined,season:car.season,cats:car.cats.map((c,i)=>({name:c.name,champ:careerChamps[i],up:up[i],down:down[i],champs:zr[i]&&zr[i].champs,po:zr[i]?{...zr[i].rep,promo:zr[i].promo}:undefined})),me:{club,from:mc,to,pos,champ,res,zone:zi>=0&&car.cats[mc].div!='ar1'?znom(car,car.cats[mc].div,zi).replace(/^Zona /,''):undefined,tor:car.cats[mc].div=='ar1'&&zr[mc]?zr[mc].rep.tor.filter(t=>t.champ==club).map(t=>t.n):undefined,n:car.cats[mc].teams.length,dir:dirR||undefined}}}}
function careerTitle(sum,dt){if(!CFG.onTitle||!sum||!sum.me||!TM[sum.me.club])return;const m=sum.me,w=[];if(m.champ&&(m.zone||m.tor))w.push('liga2');if(m.champ&&sum.uy&&sum.uy.played)w.push('liga1');/* Uruguay: la definición jugada ya no la registra la sala de la liga */(m.tor||[]).forEach(()=>w.push('liga1'));w.forEach(fmt=>{const rec={tid:newTid(),club:m.club,clubNombre:TM[m.club].name,dt:String(dt||'DT').replace(/[<>&"]/g,'').slice(0,16)||'DT',mod:'offline',comp:'real',compNombre:'Clásico realista',fmt,n:m.n,at:Date.now()};try{Promise.resolve(CFG.onTitle(rec)).catch(()=>{})}catch(e){}})}
// ---- Copa Argentina: 64 clubes (todos los de Primera + 34 del ascenso), partido único desde 32avos. En la 1.ª ronda cada club de Primera juega contra uno del ascenso; los 4 del ascenso que sobran se cruzan entre sí.
const COPA_Q={ar2:15,ar3:5,ar5:8,ar4:4,ar6:2};
// rand=true (Copa suelta): cada categoría aporta su cupo al azar. Sin rand (modo realista): entran los mejor ubicados de cada lista (la lista viene ordenada por posición final).
function copaQual(prim,lists,rand,must){const used=new Set(prim),low=[];Object.entries(COPA_Q).forEach(([d,n])=>{let c=0;(rand?(()=>{const L=shuf((lists[d]||[]).slice()),i=must?L.indexOf(must):-1;if(i>0){L.splice(i,1);L.unshift(must)}return L})():(lists[d]||[])).forEach(id=>{if(c<n&&!used.has(id)){used.add(id);low.push(id);c++}})});return{prim:[...prim],low}}
function copaDraw(q){const L=shuf(q.low),P=shuf(q.prim),pr=[];P.forEach((p,i)=>pr.push(rnd()<.5?[p,L[i]]:[L[i],p]));for(let i=P.length;i+1<L.length;i+=2)pr.push([L[i],L[i+1]]);return shuf(pr).flat()}
function copaLiga(lg,must){if(lg=='uy')return{teams:uyCopaDraw(null)};const t=(DIVS.find(d=>d.id==(lg=='uy'?'uy1':'ar1'))||{teams:[]}).teams.map(x=>x.id);let a=shuf([...t]).slice(0,16);if(must&&!a.includes(must))a[a.length-1]=must;return{teams:shuf(a)}}
function copaSuelta(must){const g=id=>(DIVS.find(d=>d.id==id)||{teams:[]}).teams.map(t=>t.id),lists={};Object.keys(COPA_Q).forEach(d=>lists[d]=g(d));const q=copaQual(g('ar1'),lists,true,must);return{q,teams:copaDraw(q)}}
function copaSimFin(teams,adj){let a=teams.slice();while(a.length>2){const n=[];for(let i=0;i<a.length;i+=2)n.push(kt(a[i],a[i+1],1,adj));a=n}const w=kt(a[0],a[1],1,adj);return[w,w==a[0]?a[1]:a[0]]}
function copaSimAll(teams,adj){let a=teams.slice();while(a.length>1){const n=[];for(let i=0;i<a.length;i+=2)n.push(kt(a[i],a[i+1],1,adj));a=n}return a[0]}
function copaInit(car){if(car.lg=='uy')return{teams:uyCopaDraw(car),rd:0,st:'live',in:0,snap:null,lg:null,champ:null,res:null,P:32,R:5,nm:'Copa AUF Uruguay'};const q=car.cq;if(!q)return null;const teams=copaDraw(q),inn=teams.includes(car.me.club),fin=inn?null:copaSimFin(teams,careerTeamAdj(car));return{teams,rd:0,st:inn?'live':'done',in:0,snap:null,lg:null,champ:fin?fin[0]:null,sub:fin?fin[1]:undefined,res:inn?null:'No clasificó'}}
// ---- Copa Libertadores en la carrera realista (PR 9b). Cupos: planteles/fuentes/libertadores-cupos.md.
// Primera temporada de la carrera (2027): los 32 y los grupos reales de 2026, hasta cargar la edición 2027. Desde la segunda: los 24 extranjeros (y los AR/UY de la otra liga) como en 2026 más los clasificados
// del país de la carrera, con grupos sorteados por bombos (libGrupos). 13 fechas: 6 de grupos (ida y vuelta) + 3 rondas a ida y vuelta + final.
const LIBR=13,libCup=()=>INTL.find(c=>c.id=='libertadores'),libPais=car=>car.lg=='uy'?'Uruguay':'Argentina',libPaisDe=id=>TM[id]&&TM[id].intl?TM[id].country:/^uy_/.test(id)?'Uruguay':'Argentina';
function libGrpOk(g){if(!Array.isArray(g)||g.length!=8||!g.every(z=>Array.isArray(z)&&z.length==4))return false;const f=g.flat();return new Set(f).size==32&&f.every(id=>TM[id]&&!TM[id].hist)}
function libG0(car){const c=libCup();return c?c.grupos.map(z=>z.slice()):null}   // solo al crear la carrera
// Clasificados del país de la carrera (o=info del cierre). Si alguien ya clasificó por otra vía, el cupo pasa al siguiente de la tabla general (en la Copa Argentina, primero al subcampeón).
function libQual(car,o){const prim=new Set(o.prim||[]),out=[],ok=id=>id&&prim.has(id)&&!out.includes(id),next=()=>(o.anual||[]).find(ok),lch=car.lib&&car.lib.champ&&TM[car.lib.champ]&&libPaisDe(car.lib.champ)==libPais(car)?car.lib.champ:null;
 if(ok(lch))out.push(lch);
 {const sch=car.lg!='uy'&&car.sud&&car.sud.champ&&TM[car.sud.champ]&&libPaisDe(car.sud.champ)=='Argentina'?car.sud.champ:null;if(ok(sch))out.push(sch)}   // Argentina: el campeón argentino de la Sudamericana también tiene lugar en la Libertadores (sudamericana-cupos.md)
 if(car.lg=='uy'){const u=o.uyr;if(!u)return out;const ch=u.info&&u.info.def&&u.info.def.champ||u.order[0],f=u.info&&u.info.def&&u.info.def.rds?u.info.def.rds.find(r=>r.n=='Final'):null,vice=f?(f.w==f.a?f.b:f.a):u.order.find(id=>id!=ch);const nx=()=>((o.anual&&o.anual.length?o.anual:u.order)||[]).find(ok);[ch,vice].forEach(id=>out.push(ok(id)?id:nx()));while(out.length<3){const n=nx();if(!n)break;out.push(n)}return out.filter(Boolean).slice(0,3)}   // Uruguay 3 (fase previa en la realidad): en el juego entra directo a los grupos (decisión del dueño, 17/12)
 const tor=o.tor||[];[tor[0]&&tor[0].champ,tor[1]&&tor[1].champ].forEach(id=>out.push(ok(id)?id:next()));
 const cp=car.cp||{},fin=cp.br&&cp.br.length?cp.br[cp.br.length-1][0]:null,sub=cp.sub||(fin&&fin.w?(fin.w==fin.a?fin.b:fin.a):null);out.push(ok(cp.champ)?cp.champ:ok(sub)?sub:next());
 while(out.length<6){const n=next();if(!n)break;out.push(n)}return out.filter(Boolean).slice(0,6)}
// Grupos de la temporada (desde 2027): sorteo como el real, con la temporada como semilla. Los 32 (extranjeros y AR/UY de la otra liga como en 2026,
// más los clasificados del país de la carrera) van a 4 bombos de 8 por fuerza (el ranking CONMEBOL no está en el juego); el campeón vigente, al bombo 1.
// Un club de cada bombo por grupo y, cuando se puede, sin dos clubes del mismo país en un grupo.
const intlCup=id=>INTL.find(c=>c.id==id),libGrupos=(car,q,ch)=>intlGrupos(car,'libertadores',q,ch);
function intlGrupos(car,cid,q,ch){const c=intlCup(cid);if(!c)return null;const P=libPais(car),base=c.grupos.flat();let keep=base.filter(id=>libPaisDe(id)!=P);const need0=base.length-keep.length;
 // más clasificados del país que en 2026 (Uruguay 3 en la Libertadores): sale el extranjero más flojo (nunca un argentino o uruguayo, ni el campeón vigente)
 if(q&&q.length>need0&&q.length-need0<=2){const sale=keep.filter(id=>id!=ch&&!['Argentina','Uruguay'].includes(libPaisDe(id))).sort((a,b)=>((TM[a]&&TM[a].r)||0)-((TM[b]&&TM[b].r)||0)||(a<b?-1:1)).slice(0,q.length-need0);keep=keep.filter(id=>!sale.includes(id))}
 const need=base.length-keep.length;
 if(!q||q.length!=need||new Set(q).size!=q.length||q.some(id=>!TM[id]||keep.includes(id)))return null;
 let h=((car.season*2654435761)^(cid=='libertadores'?0:0x5bd1e995))>>>0;const rr=()=>(h=(h*1103515245+12345)>>>0)/4294967296,str=id=>(id==ch?1e3:0)+((TM[id]&&TM[id].r)||0);
 const ord=keep.concat(q).sort((a,b)=>str(b)-str(a)||(a<b?-1:1)),G=Array.from({length:8},()=>[]);
 for(let k=0;k<4;k++){const L=ord.slice(k*8,k*8+8);for(let i=L.length-1;i>0;i--){const j=Math.floor(rr()*(i+1));[L[i],L[j]]=[L[j],L[i]]}
  const cl=(g,id)=>G[g].filter(x=>libPaisDe(x)==libPaisDe(id)).length,as=[],used=[];let best=null,bc=1e9;
  const bt=(i,cost)=>{if(cost>=bc)return;if(i==8){bc=cost;best=as.slice();return}for(let g=0;g<8&&bc>0;g++)if(!used[g]){used[g]=1;as[i]=g;bt(i+1,cost+cl(g,L[i]));used[g]=0}};bt(0,0);
  L.forEach((id,i)=>G[best[i]].push(id))}
 return G}
// Fechas de liga tras las que toca cada ronda de copa: la Libertadores reparte sus fechas parejo y la copa nacional, si cae en la misma semana, se corre a la libre más cercana.
function copaFechas(total,nCp,nLib){total=Math.max(1,total|0);const f=(n,k)=>Math.max(1,Math.floor(total*(k+1)/(n+1))),lib=Array.from({length:nLib||0},(_,k)=>f(nLib,k)),L=new Set(lib),cp=[];
 for(let k=0;k<(nCp||0);k++){let d=f(nCp,k);if(L.has(d)){const lo=k?cp[k-1]+1:1,hi=k<nCp-1?f(nCp,k+1)-1:total,x=[1,-1,2,-2,3,-3].map(o=>d+o).find(x=>x>=lo&&x<=hi&&!L.has(x));if(x!=null)d=x}cp.push(d)}return{cp,lib}}
// Cansancio del DT en una sala (para llevarlo entre la liga y la copa en la carrera).
// ftGasto: lo que gastó cada uno en el último partido de esa sala (P.gp).
const ftGasto=(code,pid)=>{const r=rooms[code],P=r&&r.pl[pid];return P?{...(P.gp||{})}:{}};
const ftGet=(code,pid)=>{const r=rooms[code],P=r&&r.pl[pid];return P?{...(P.ft||{})}:{}},ftSet=(code,pid,ft)=>{const r=rooms[code],P=r&&r.pl[pid];if(!P)return false;P.ft={};for(const k in ft||{}){const n=Number(ft[k]);if(isFinite(n))P.ft[k]=Math.max(0,Math.min(100,n))}return true};
// Sin el club del jugador: grupos simulados (ida y vuelta), octavos 1.º vs 2.º del grupo vecino, llaves con kt (global de dos partidos aproximado por uno).
// Terceros de los grupos de la Libertadores para el playoff de la Sudamericana suelta: se simulan sus grupos (ida y vuelta).
// G: grupos de la Sudamericana que se juega (con otro equipo adentro, puede coincidir con uno de la Libertadores: entra el que sigue de ese grupo). L: grupos de esa Libertadores.
const sudL3=(G,L)=>{const f=new Set(G.flat()),t=(L||(libCup()||{grupos:[]}).grupos).map(z=>{const o=simTab(z,'liga2',{}).map(q=>q.id);return[o[2],o[3],o[1],o[0]].find(id=>!f.has(id))}).filter(Boolean);return t.length==8?t:undefined};
function libSimAll(G,adj){return libSimT(G,adj).champ}
function libSimT(G,adj){const t=G.map(z=>simTab(z,'liga2',adj).map(q=>q.id)),r16=[];for(let i=0;i<8;i+=2){r16.push(t[i][0],t[i+1][1],t[i+1][0],t[i][1])}let a=r16;while(a.length>1){const n=[];for(let i=0;i<a.length;i+=2)n.push(kt(a[i],a[i+1],1,adj));a=n}return{champ:a[0],l3:t.map(x=>x[2])}}
function libInit(car,G){if(!G||car.single)return null;const inn=G.flat().includes(car.me.club),x=inn?null:libSimT(G,careerTeamAdj(car));return{y:car.season,grupos:G,rd:0,R:LIBR,st:inn?'live':'done',in:0,snap:null,lg:null,champ:x?x.champ:null,l3:x?x.l3:null,res:inn?null:'No clasificó',nm:'Copa Libertadores'}}
// ---- Copa Sudamericana en la carrera realista (PR 9c-2). Cupos: planteles/fuentes/sudamericana-cupos.md.
// 15 fechas: 6 de grupos (ida y vuelta), playoff contra los 3.º de la Libertadores, octavos, cuartos y semis a ida y vuelta, y final.
const SUDR=15,sudCup=()=>intlCup('sudamericana');
// Clasificados del país de la carrera (o: info del cierre, como libQual; lib: los que van a la Libertadores). Tantos como clubes de ese país en los grupos de 2026.
function sudQual(car,o,lib){const c=sudCup();if(!c)return[];const P=libPais(car),need=c.grupos.flat().filter(id=>libPaisDe(id)==P).length,prim=new Set(o.prim||[]),ex=new Set(lib||[]),out=[],
 ok=id=>id&&prim.has(id)&&!ex.has(id)&&!out.includes(id),add=id=>{if(ok(id))out.push(id)};
 if(car.lg=='uy'){const u=o.uyr;if(u){const an=Object.keys(u.nextH||{}),ch=u.info&&u.info.def&&u.info.def.champ||u.order[0],f=u.info&&u.info.def&&u.info.def.rds?u.info.def.rds.find(r=>r.n=='Final'):null,vice=f?(f.w==f.a?f.b:f.a):u.order.find(id=>id!=ch),u3=an.find(id=>id!=ch&&id!=vice);[ch,vice,u3].forEach(id=>id&&ex.add(id));
   const I=u.info||{};add(ok(I.ap)?I.ap:I.cl);add(I.int);add(an[2]);add(an[3]);while(out.length<need){const n=an.find(ok);if(!n)break;out.push(n)}}return out.slice(0,need)}
 const an=o.anual||[];while(out.length<need){const n=an.find(ok);if(!n)break;out.push(n)}return out}
// Sin el club del jugador: grupos, playoff 2.º del grupo i+1 vs 3.º i de la Libertadores (como l3Seed), octavos contra el 1.º del grupo i, y la llave.
function sudSimAll(G,l3,adj){const t=G.map(z=>simTab(z,'liga2',adj).map(q=>q.id));let a=[];t.forEach((x,i)=>{const L=l3&&l3[i]||t[(i+2)%8][2];a.push(kt(L,t[(i+1)%8][1],1,adj),x[0])});while(a.length>1){const n=[];for(let i=0;i<a.length;i+=2)n.push(kt(a[i],a[i+1],1,adj));a=n}return a[0]}
// st: 'live' (juega los grupos), 'wait' (está en la Libertadores: si sale 3.º entra al playoff), 'done' (resuelta).
function sudInit(car,G,L){if(!G||car.single)return null;const club=car.me.club,inn=G.flat().includes(club),wait=!inn&&L&&L.st=='live'&&L.grupos&&L.grupos.flat().includes(club),adj=careerTeamAdj(car);
 let l3=null,champ=null;if(!inn&&!wait){l3=L&&L.l3||((L&&L.grupos)?libSimT(L.grupos,adj).l3:null);champ=sudSimAll(G,l3,adj)}
 return{y:car.season,grupos:G,rd:0,R:SUDR,st:inn?'live':wait?'wait':'done',in:0,snap:null,lg:null,champ,l3,res:inn||wait?null:'No clasificó',nm:'Copa Sudamericana'}}
function sudG0(car){const c=sudCup();return c?c.grupos.map(z=>z.slice()):null}   // solo al crear la carrera
// Terminaron los grupos de la Libertadores del jugador (l3 = los 8 terceros): si su club es 3.º, entra al playoff (rd 6); si no, la Sudamericana se resuelve sola.
function sudTrasLib(car,l3){const S=car.sud;if(!S||S.st!='wait'||!Array.isArray(l3)||l3.length!=8)return S;S.l3=l3.slice();if(l3.includes(car.me.club)){S.st='live';S.rd=6;S.po=1}else{S.st='done';S.champ=sudSimAll(S.grupos,l3,careerTeamAdj(car));S.res='No clasificó'}return S}
// Terceros de cada grupo de una sala de copa con grupos (después de la fase de grupos).
function grpThirds(code){const r=rooms[code];if(!r||!Array.isArray(r.grp))return null;return r.grp.map(z=>z.map(id=>tabSub(r.table,null,id)).sort(cmpT)[2].id)}
// Sala de la Sudamericana que arranca en el playoff: los grupos se simulan (ida y vuelta, con resultados en el historial) y el club del jugador entra entre los terceros.
function copaPlayoff(o){const code=txt(o.room,12).toLowerCase();if(!l3Ok(o.l3,o.grp||sudCup().grupos)||!o.l3.includes(o.team))return'Playoff inválido';
 let e=act({a:'create',room:code,pid:o.pid,name:o.name,off:1,speed:o.speed,cfg:{div:'cup:sudamericana',grp:o.grp,l3:o.l3,lbl:o.lbl}});if(e)return e;const r=rooms[code],me=r.pl[o.pid];
 delete r.pl[o.pid];r.order=r.order.filter(p=>p!=o.pid);addBots(r,null,r.cfg.grp.flat());maybeStart(r);if(r.phase!='pre')return'No se pudo armar la fase de grupos';
 const res=r.cfg.grp.map(z=>preZ(z,'liga2',o.adj));r.hist=[];for(let k=0;k<6;k++)r.hist.push(res.flatMap(g=>(g[k]||[]).map(([a,b,ga,gb])=>({a,b,ga,gb,pen:''}))));
 r.cfg.grp.forEach((z,i)=>preTab(res[i],z).forEach(q=>{r.table[q.id]={pj:q.pj,g:q.g,e:q.e,p:q.p,gf:q.gf,ga:q.ga,pts:q.pts}}));
 r.pl[o.pid]={...me,team:o.team,tac:newTac(o.team),ready:false,res:null};r.order.push(o.pid);r.part=[o.pid];
 r.round=r.total;r.cfg.displayFmt='grupos';r.cfg.fmt='copa';r.seedOrder=l3Seed(r);r.alive=r.seedOrder.slice();r.rd=0;r.leg=0;r.round=0;koBuild(r);r.phase='lobby';r.t=60;r.ms=[];r.order.forEach(p=>r.pl[p].ready=!!r.pl[p].bot);push(r);return null}

// ---- Copas internacionales sueltas: jugar con otro equipo y desde las fases previas (DATA.PREVIAS). Solo offline.
// Las dos copas con sus grupos y sus previas; si `club` reemplaza a `sale`, se permutan en todos lados: los grupos no cambian y nadie queda repetido.
function intlMundo(club,sale){const s=sale&&TM[sale]&&TM[club]&&sale!=club?id=>id==club?sale:id==sale?club:id:id=>id,o={g:{},p:{}};
 INTL.filter(c=>c.grupos&&!c.hist).forEach(c=>o.g[c.id]=c.grupos.map(z=>z.map(s)));
 Object.entries(D.PREVIAS||{}).forEach(([k,p])=>o.p[k]={...p,llave:p.llave.map(z=>z.map(s)),rk:p.rk&&Object.fromEntries(Object.entries(p.rk).map(([id,n])=>[s(id),n]))});return o}
// Configuración de la sala que arranca en los grupos con otro equipo.
function intlGrp(cid,club,sale){const M=intlMundo(club,sale),c=intlCup(cid),grp=M.g[cid];return{grp,l3:c.l3?sudL3(grp,M.g.libertadores):undefined,lbl:c.title}}
// Clubes que pueden salir de cada cruce de la última fase previa.
const prvSets=p=>{const n=p.llave.length/Math.pow(2,p.nom.length-1),k=p.llave.length/n;return Array.from({length:n},(_,i)=>p.llave.slice(i*k,i*k+k).flat())},
 prvGrupos=(G,S,w)=>G.map(z=>z.map(id=>{const i=S.findIndex(s=>s.includes(id));return i<0?id:w[i]}));   // cada clasificado ocupa el lugar del que pasó de verdad por ese cruce
// Sala que arranca en la fase previa.
function copaPrevia(o){const code=txt(o.room,12).toLowerCase(),c=intlCup(o.cup),M=intlMundo(o.team,o.sale),p=M.p[o.cup];if(!c||!p)return'Copa inválida';const ids=p.llave.flat();if(!ids.includes(o.team))return'Ese club no juega la fase previa';
 const e=act({a:'create',room:code,pid:o.pid,name:o.name,off:1,speed:o.speed,cfg:{div:'cup:'+c.id,mix:1,...intlGrp(c.id,o.team,o.sale)}});if(e)return e;const r=rooms[code],P=r.pl[o.pid];
 r.cfg.fmt='copa';r.cfg.displayFmt='grupos';r.cfg.n=ids.length;r.cfg.prv={c:c.id,legs:p.legs,nom:p.nom,llave:p.llave,rk:p.rk,baja:p.baja,g:p.baja&&M.g[p.baja]};
 P.team=o.team;P.tac=newTac(o.team);addBots(r,null,ids.filter(id=>id!=o.team));maybeStart(r);push(r);return null}
// ---- Regional Amateur con su formato real (solo offline): tu zona a dos ruedas, la llave de tu región a ida y vuelta y la final por el ascenso a partido único.
// Clasificados por región, en el orden de DATA.RREG: [cuántos pasan directo a la tercera ronda, de dónde salen, cuántos juegan la segunda, de dónde salen].
// '24' = los segundos de las zonas de 4, del mejor al peor. Las zonas de dos clubes las gana uno solo ('12').
const REGQ=[[0,'',16,'14 13 24 23'],[0,'',16,'14 13 24 23 34'],[0,'',16,'14 13 12 24 23 34 33'],[12,'14 13 24',8,'24 23'],[4,'14',8,'14 13 12 24 23 34'],[12,'14 13 12 24',8,'24 23'],[4,'14 13',8,'24 13 12 23'],[10,'14 24 13',12,'13 23']],
 REGF=[[6,7],[3,0],[4,5],[1,2]],REGR=['Segunda','Tercera','Cuarta','Quinta','Sexta'].map(x=>x+' ronda');   // cruces de la etapa final, por región
// T: las zonas ya ordenadas. Devuelve [directos, segunda ronda]: [{id, z: zona}], del mejor al peor.
function regClasif(i,T){const C={},us=new Set(),q=REGQ[i];T.forEach((z,k)=>z.forEach((x,p)=>{const c=(p+1)+''+z.length;(C[c]=C[c]||[]).push({...x,z:k})}));Object.values(C).forEach(l=>l.sort(cmpT));
 const saca=(n,cs)=>{const o=[];cs.split(' ').forEach(c=>(C[c]||[]).forEach(x=>{if(o.length<n&&!us.has(x.id)){us.add(x.id);o.push({id:x.id,z:x.z})}}));return o};return[saca(q[0],q[1]),saca(q[2],q[3])]}
// Cruces: los mejores contra los peores, entre zonas cercanas y nunca dos de la misma zona. A y B: listas del mejor al peor, con la zona (o las zonas) de cada uno.
function regPares(A,B){const n=A.length,zs=x=>x.zs||[x.z],c=(i,j)=>{const a=zs(A[i]),b=zs(B[j]);return(a.some(z=>b.includes(z))?1e3:0)+Math.abs(regMed(a)-regMed(b))*2+Math.abs(i+j-n+1)*.5},p=B.map((_,i)=>n-1-i);
 for(let v=1;v;){v=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(c(i,p[j])+c(j,p[i])<c(i,p[i])+c(j,p[j])-1e-9){[p[i],p[j]]=[p[j],p[i]];v=1}}return p.map((j,i)=>[A[i],B[j]])}
const regMed=l=>l.reduce((a,b)=>a+b,0)/l.length,regZs=P=>P.flatMap(x=>x.zs||[x.z]);
// Llave de la región en el orden del cuadro ([a,b], o [a] si entra en la tercera ronda). El mejor ubicado va segundo: define de local. Las zonas vecinas quedan en la misma parte del cuadro.
function regCruces([D,S]){const h=S.length/2,M=regPares(S.slice(0,h),S.slice(h)).map(([a,b])=>({p:[b.id,a.id],zs:[a.z,b.z]})),ord=l=>l.sort((a,b)=>regMed(a.zs)-regMed(b.zs));if(!D.length)return ord(M).map(m=>m.p);
 const R=D.slice(h),k=R.length/2,U=x=>x.p?x.p:[x.id];return ord([...regPares(D.slice(0,h),M),...regPares(R.slice(0,k),R.slice(k))].map(([a,b])=>({t:[U(b),U(a)],zs:regZs([a,b])}))).flatMap(x=>x.t)}
// Las otras siete regiones se resuelven con goles al azar según la fuerza de cada club, sin jugar los partidos: no se traba el celular.
function regRapida(i){const F={},f=id=>F[id]??(F[id]=squad(id).map(x=>x.r).sort((a,b)=>b-a).slice(0,11).reduce((a,b)=>a+b,0)/11),pois=l=>{const L=Math.exp(-l);let k=0,p=1;do{k++;p*=rnd()}while(p>L);return k-1},gol=(a,b)=>[pois(1.35*Math.exp((f(a)-f(b))*.05)),pois(1.1*Math.exp((f(b)-f(a))*.05))],
  duelo=(a,b)=>{const x=gol(a,b),y=gol(b,a),d=x[0]+y[1]-x[1]-y[0];return d>0||(!d&&rnd()<.5)?a:b};
 const T=D.RREG[i][2].map(z=>{if(z.length==2){const w=duelo(z[0],z[1]);return[w,z.find(x=>x!=w)].map((id,k)=>({id,pts:k?0:3,gf:0,ga:0,g:0}))}const t=Object.fromEntries(z.map(id=>[id,{id,pts:0,gf:0,ga:0,g:0}]));z.forEach(a=>z.forEach(b=>{if(a==b)return;const[x,y]=gol(a,b),A=t[a],B=t[b];A.gf+=x;A.ga+=y;B.gf+=y;B.ga+=x;if(x>y){A.pts+=3;A.g++}else if(x<y){B.pts+=3;B.g++}else{A.pts++;B.pts++}}));return Object.values(t).sort(cmpT)});
 let L=regCruces(regClasif(i,T)).map(p=>p[1]?duelo(p[0],p[1]):p[0]);while(L.length>1)L=Array.from({length:L.length/2},(_,j)=>duelo(L[2*j],L[2*j+1]));return L[0]}
function regionalReal(o){const i=(D.RREG||[]).findIndex(g=>g[1].includes(o.team));if(i<0)return'Ese club no juega el Regional';const[reg,ids,Z]=D.RREG[i],code=txt(o.room,12).toLowerCase(),e=act({a:'create',room:code,pid:o.pid,name:o.name,off:1,speed:o.speed,cfg:{div:'cup:regional',fmt:'copa',n:32,legs:2}});if(e)return e;
 const r=rooms[code],P=r.pl[o.pid];Object.assign(r.cfg,{fmt:'grupos',displayFmt:'grupos',n:ids.length,grp:Z.map(z=>z.slice()),gl2:1,reg:{i,n:reg}});P.team=o.team;P.tac=newTac(o.team);addBots(r,null,ids.filter(id=>id!=o.team));maybeStart(r);push(r);return null}
// Zonas de dos clubes en su partido de vuelta: si el global termina igualado, penales.
const regDos=r=>r.cfg.reg&&r.cfg.fmt=='grupos'&&r.round==r.total-1?(r.grp||[]).filter(z=>z.length==2):[];
function regPso(r){return regDos(r).flatMap(z=>{const m=(r.ms||[]).find(m=>r.pl[m.a].team==z[0]||r.pl[m.b].team==z[0]),i=((r.hist||[])[2]||[]).find(x=>x.a==z[0]||x.b==z[0]);if(!m||!i)return[];const A=r.pl[m.a].team,d=m.ga-m.gb+(i.a==A?i.ga-i.gb:i.gb-i.ga);return d?[]:[{m,key:A+'|'+r.pl[m.b].team}]})}
const regZona=(r,z)=>{const u=(r.hist||[])[5]||[],w=z.length==2&&(u.find(x=>x.pen&&z.includes(x.pen))||{}).pen;return z.map(id=>tabSub(r.table,null,id)).sort((a,b)=>w?(b.id==w)-(a.id==w):cmpT(a,b))};
function regLlave(r){const i=r.cfg.reg.i,L=regCruces(regClasif(i,r.grp.map(z=>regZona(r,z))));r.reg={i,n:r.cfg.reg.n,w:(D.RREG||[]).map((_,k)=>k==i?null:regRapida(k))};
 r.cfg.fmt='copa';r.cfg.prv={reg:1,legs:2,nom:REGR.slice(0,Math.log2(L.length)+1),llave:L};r.round=0;prvBuild(r);koLobby(r)}
// Terminó la llave de la región: los ocho ganadores juegan la final por el ascenso en cancha neutral. Terminada la final, ascienden los cuatro ganadores.
function regFin(r){const p=r.cfg.prv,w=r.br[r.br.length-1].map(t=>t.w),me=r.order.find(q=>!r.pl[q].bot),T=me&&r.pl[me].team;
 if(p.reg==2){r.reg.asc=w;r.champ=w.includes(T)?T:w.find(id=>D.RREG[r.reg.i][1].includes(id))||w[0];r.phase='end';regTitle(r);recCareer(r);return}
 r.reg.w[r.reg.i]=w[0];r.reg.br=koView(r);r.reg.nom=p.nom;r.reg.w.forEach(id=>{if(byTeam(r,id))return;let k=1;while(r.pl['bot'+k])k++;const b='bot'+k;r.pl[b]={name:'CPU '+k,team:id,ready:true,tac:{...newTac(id),auto:1},res:null,bot:true};r.order.push(b)});
 r.cfg.prv={reg:2,legs:1,nom:['Final por el ascenso'],llave:REGF.map(q=>q.map(k=>r.reg.w[k]))};r.cfg.sede='copa';r.round=0;prvBuild(r);koLobby(r)}
function regRes(r,t){const R=r.reg||{};if((R.w||[]).includes(t))return'Finalista';const B=R.br||(r.cfg.prv&&r.br)||[],k=B.reduce((a,rd,i)=>rd.some(x=>x.a==t||x.b==t)?i:a,-1);
 return k<0?'Eliminado en la zona':['Perdió la final de su región','Eliminado en semifinales de su región','Eliminado en cuartos de final de su región','Eliminado en octavos de final de su región'][B.length-1-k]||'Eliminado en la segunda ronda'}
function prvBuild(r){const p=r.cfg.prv,mk=(a,b,by)=>({a,b,l:[],g:null,w:by?a:null,pen:null,bye:!!by});r.br=[p.llave.map(z=>mk(z[0],z[1]||null,z[1]?0:1))];
 for(let k=1;k<p.nom.length;k++)r.br.push(Array.from({length:r.br[k-1].length/2},()=>mk(null,null)));r.alive=p.llave.flat();r.seedOrder=r.alive.slice();r.rd=0;r.leg=0;r.total=r.br.length*p.legs;
 const me=r.order.find(q=>!r.pl[q].bot),T=me&&r.pl[me].team;if(p.nom.length>1&&T&&!r.br[0].some(t=>!t.bye&&(t.a==T||t.b==T)))prvSim(r)}
// La fase que tu club no juega (entra en la siguiente) se resuelve sola, con sus resultados.
function prvSim(r){for(let k=0;k<r.cfg.prv.legs;k++){const res=copaPairs(r).filter(x=>x[0]&&x[1]).map(([a,b])=>{const m=simGame(a,b,{mix:!!r.cfg.mix});return{a,b,ga:m.ga,gb:m.gb,pen:''}});koResolve(r,res);(r.hist=r.hist||[]).push(res);r.round++}}
// Terminó la fase previa: a los grupos con los que ganaron. Si tu club perdió la última fase de la Libertadores, sigue en la Sudamericana; si ya había quedado afuera, la copa se resuelve sola.
function prvFin(r){if(r.cfg.reg)return regFin(r);const p=r.cfg.prv,S=prvSets(p),u=r.br[r.br.length-1],w=u.map(t=>t.w),l=u.map(t=>t.w==t.a?t.b:t.a),me=r.order.find(q=>!r.pl[q].bot),T=me&&r.pl[me].team,G=prvGrupos(r.cfg.grp,S,w),baja=!!p.baja&&l.includes(T);
 if(!w.includes(T)&&!baja){r.cfg.n=32;r.champ=p.c=='sudamericana'?sudSimAll(G,r.cfg.l3,{}):libSimAll(G,{});r.phase='end';regTitle(r);recCareer(r);return}
 r.prv={c:p.c,nom:p.nom,legs:p.legs,br:koView(r),baja:baja?1:undefined};
 if(baja){const c=intlCup(p.baja);r.cfg.div='cup:'+c.id;r.cfg.cup=c.title;r.cfg.grp=prvGrupos(p.g,S,l);r.cfg.l3=sudL3(r.cfg.grp,G)}else r.cfg.grp=G;
 delete r.cfg.prv;const P=r.pl[me];r.pl={[me]:P};r.order=[me];r.cfg.n=32;r.cfg.fmt='grupos';r.br=null;r.alive=null;r.seedOrder=null;r.rd=0;r.leg=0;r.round=0;r.hist=[];r.table={};r.prevRank=null;r.ms=[];P.ready=false;
 addBots(r,null,r.cfg.grp.flat().filter(id=>id!=T));maybeStart(r)}

// Resuelve de golpe lo que falta de una sala de copa (cuando el jugador ya quedó eliminado).
function copaFast(code){const r=rooms[code];if(!r||r.cfg.fmt!='copa'||!r.br)return null;if(r.phase=='end')return r.champ;
 while(r.rd<r.br.length){const rd=r.br[r.rd];rd.forEach(t=>{if(t.w==null){const K=KL;KL=[];t.w=kt(t.a,t.b,1,r.cfg.teamAdj);if(!(t.l&&t.l.length))t.fg=KL[0];KL=K}});   /* fg: resultado del cruce resuelto solo */const w=rd.map(t=>t.w);r.alive=w;r.rd++;r.leg=0;if(w.length==1){r.phase='end';r.champ=w[0];break}r.br[r.rd].forEach((t,j)=>{const x=w[2*j],y=w[2*j+1],rk=r.cfg.rk;if(rk&&rk[y]<rk[x]){t.a=y;t.b=x}else{t.a=x;t.b=y}})}return r.champ}
const copaResult=(code,t)=>{const r=rooms[code];return r?(r.champ==t?'Campeón':copaRes(r,t)):''};

function realSingleNew(o){o=o||{};const base=realNew({lg:o.lg,me:o.me,spd:o.spd,zonas:o.zonas});if(base.error)return base;const div=o.div,ix=base.cats.findIndex(c=>c.div==div);if(ix<0)return{error:'La división elegida no está disponible'};if(base.me.cat!==ix)return{error:'El club no pertenece a esa división'};base.single=1;base.singleDiv=div;base.cp=undefined;base.cq=undefined;base.po=null;base.last=null;
 if(base.lg=='uy')return base;
 const cat=base.cats[ix];base.cats=[cat];base.me={...base.me,cat:0};base.k=1;base.n=cat.teams.length;base.ud=0;base.fmt=base.fmts&&base.fmts[ix]||RFMT[div];base.fmts=[base.fmt];base.zones=base.zones&&base.zones[div]?{[div]:base.zones[div]}:{};base.adapt=Object.fromEntries(Object.entries(base.adapt||{}).filter(([id])=>cat.teams.includes(id)));if(base.rosters){const keep=new Set(cat.teams);Object.keys(base.rosters).forEach(id=>{if(!keep.has(id))delete base.rosters[id]})}base.pre={};return base}
function realSingleClose(car,table,segT,winner){if(!car||!car.single)return{error:'Torneo suelto inválido'};if(car.lg=='uy'){const mc=car.me.cat;if(mc==0){const u=uyClose(car,table,segT,0);return{summary:{season:car.season,me:{club:car.me.club,pos:(table||[]).slice().sort(cmpT).findIndex(q=>q.id==car.me.club)+1,champ:u.info.def.champ==car.me.club,res:u.info.def.champ==car.me.club?'campeón':'finalizado'},uy:u.info}}}const mine=(table||[]).slice().sort(cmpT).map(q=>q.id),u=uy2Close(car,mine,segT,1);return{summary:{season:car.season,me:{club:car.me.club,pos:mine.indexOf(car.me.club)+1,champ:u.order[0]==car.me.club,res:u.order[0]==car.me.club?'1.º anual':'finalizado'},uy2:u.info}}}const r=careerClose({...car,rosters:null},table,segT,winner);if(r.error)return r;return{summary:r.summary}}
// Reloj externo (Worker/Durable Object): guardar y restaurar salas, avanzar un tick a demanda y quitarlas. Inerte si CFG.externalClock es false.
function roomClone(v){
 if(v instanceof Set)return{__cfRoomSet:[...v].map(roomClone)};
 if(Array.isArray(v))return v.map(roomClone);
 // 'res' solo se descarta si es la conexión del jugador (objeto no plano). Es también la resistencia (at.res) y los resultados de la fecha (r.res).
 if(v&&typeof v==='object'){const o={};for(const[k,x]of Object.entries(v)){if(k==='timer'||k==='cb'||typeof x==='function'||(k==='res'&&x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)!==Object.prototype))continue;o[k]=roomClone(x)}return o}
 return v
}
function roomRevive(v){
 if(Array.isArray(v))return v.map(roomRevive);
 if(v&&typeof v==='object'){if(Array.isArray(v.__cfRoomSet))return new Set(v.__cfRoomSet.map(roomRevive));const o={};for(const[k,x]of Object.entries(v))o[k]=roomRevive(x);return o}
 return v
}
// sqc es una caché de planteles que sqOf rearma igual (test-guardado-sala): no se guarda, así el estado pesa un 70 % menos.
function saveRoom(code){const r=rooms[String(code||'').toLowerCase()];if(!r)return null;const{sqc,...rest}=r;return roomClone(rest)}
function loadRoom(code,snapshot){if(!snapshot||typeof snapshot!=='object')return false;const r=roomRevive(snapshot);r.code=String(code||r.code||'').toLowerCase();r.timer=null;r.touched=Number(r.touched)||Date.now();rooms[r.code]=r;return true}
function tickRoom(code){const r=rooms[String(code||'').toLowerCase()];if(!r||r.broken)return false;setMix(!!(r.cfg&&r.cfg.mix)||r.offline===false);safeTick(r);return true}
function removeRoom(code){const key=String(code||'').toLowerCase(),r=rooms[key];if(!r)return false;if(r.timer)clearInterval(r.timer);delete rooms[key];return true}
// SRV-08 (E6): cada punto de entrada restaura al salir la mezcla de planteles que había al entrar.
const keepMix=f=>function(...a){const prev=D.getMix();try{return f.apply(this,a)}finally{setMix(prev)}};
tick=keepMix(tick);view=keepMix(view);act=keepMix(act);simGame=keepMix(simGame);teamStrength=keepMix(teamStrength);tickRoom=keepMix(tickRoom);
// Fase 1 (P0-7): atributos con los que el motor juega un equipo en una sala (normalización, compresión y, en carrera realista,
// la evolución de los jugadores). El 2D de la página los usa para no ver jugadores distintos de los que ve el motor.
const squadOf=(code,team)=>{const r=rooms[String(code||'').toLowerCase()];return r&&TM[team]?sqOf(r,team):null};
const API={_dtDe:dtDe,_notaDe:notaDe,zonas27,primDesc,primZ,primFx27,pares27,uyClose,uySeed,uySeries,_wx:wx,newTac,FA_REG,dtInit,dtView,mkPrice,mkInteres,mkIA,mkRetacAll,resInit,resAbierto,resSubir,resBajar,resPuedeBajar,resClose,mkPropuestas,mkResponder,mkGanas,mkBase,mkInit,mkWindow,mkAsk,mkBuy,mkOffers,mkSell,mkRetac,evoSync,_evoCierre:evoCierre,_autoSub:autoSub,_strength:strength,_simMin:simMin,_newMatch:newMatch,energia,legsAt,cupOf,libQual,libGrupos,libInit,libSimAll,libSimT,intlGrupos,sudQual,sudInit,sudSimAll,sudTrasLib,grpThirds,copaPlayoff,copaPrevia,regionalReal,_reg:{REGQ,REGF,regClasif,regCruces,regRapida},intlMundo,intlGrp,SUDR,LIBR,copaFechas,ftGet,ftGasto,ftSet,preNum,hinchaUpd,hinchaIni,calDia,swapTeam:(c,p,t)=>swapTeam(c,p,t),hinchaOffers,dirOffers,awards,clasicosGanados,dirEnsure,dirObj,dirOk,careerMove,DIRK,titCode,titText,titRound,clasico:CL.clasico,nivel:CL.nivel,nombreClasico:CL.nombre,RIV:CL.RIV,compName,titleName,squadOf,preRate,hostAttach,hostDetach,saveRoom,loadRoom,tickRoom,removeRoom,mano,abMsg,manoJoin,manoLibre,randomQueueCode:()=>qOpen,setRandomQueueCode:code=>{qOpen=code&&rooms[code]&&rooms[code].rand&&rooms[code].phase=='queue'?code:null},competitivoInfo,realSingleNew,realSingleClose,development:code=>{const r=rooms[code];return r&&r.dev?cl(r.dev):{}},copaBr:code=>{const r=rooms[code];return r&&r.br?koView(r):null},customPlayoffPreview,interDue,misZonas,misClubes,znom,rzlCar,catsInter,zonInter,zonReg,regCupo,poSeeds,poBracket,poSim,poFromRoom,uy2Seeds,uyFromRoom,_uyEnd:uyEnd,copaLiga,copaInit,copaFast,copaResult,copaQual,copaDraw,copaSuelta,RZL,rzlOf,preTab,act,listen,rooms,CFG,rJoin,pubList,pubApi,snapshot,restore,careerOpen,careerNew,realNew,preparePre:car=>{if(car&&!car.pre)car.pre=preGen(car);return car&&car.pre},careerCfg,careerEscala,careerClose,careerTeamAdj,careerNextAdapt,careerTitle,vacInfo2,claim,reclaim,simSeason,isMetro,simGame,teamStrength,rankInfo};if(typeof module!=='undefined')module.exports=API;else window.ENG=API;
})();
