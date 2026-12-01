// Física 2D tipo Haxball: fichas con aceleración y fricción, pelota con rebotes, pases lógicos (pared, entre líneas) y formación que se mueve en bloque.
// El servidor decide qué pasa; acá se "actúan" sus jugadas (ataques, tiros libres, penales, córners, faltas) sobre la física.
(function(){
function sdRng(n){let a=(n>>>0)||1;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
let RNG=Math.random;
// Matemática determinista: el 2D corre igual en el servidor y en cada navegador (mismos pasos, mismos resultados). Solo + - * / y raíz cuadrada (exactas en IEEE 754), sin Math.sin/cos/atan2/hypot que varían entre motores.
const DPI=3.141592653589793,DTP=6.283185307179586,dsin=x=>{x=x-DTP*Math.floor((x+DPI)/DTP);if(x>DPI/2)x=DPI-x;else if(x<-DPI/2)x=-DPI-x;const q=x*x;return x*(1+q*(-1/6+q*(1/120+q*(-1/5040+q*(1/362880+q*(-1/39916800+q*(1/6227020800+q*(-1/1307674368000))))))))},dcos=x=>dsin(x+DPI/2),
datn=x=>{let n=x<0?-1:1,v=x<0?-x:x,inv=false;if(v>1){v=1/v;inv=true}v=v/(1+Math.sqrt(1+v*v));v=v/(1+Math.sqrt(1+v*v));const q=v*v,r=v*(1+q*(-1/3+q*(1/5+q*(-1/7+q*(1/9+q*(-1/11+q*(1/13)))))))*4;return n*(inv?DPI/2-r:r)},
datan2=(y,x)=>{if(x===0&&y===0)return 0;if(x>0)return datn(y/x);if(x<0)return y>=0?datn(y/x)+DPI:datn(y/x)-DPI;return y>0?DPI/2:-DPI/2},dhyp=(a,b)=>Math.sqrt(a*a+b*b);
const sid=e=>{let h=2166136261;for(const c of String(e.id))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h%1000003+1};   /* fase 1 (P0-6): hash del id completo; antes se borraban las letras (d123, c123 y cz123 daban la misma semilla) */
const W=720,H=440,X0=20,Y0=20,FW=W-40,FH=H-40,GY0=H/2-48,GY1=H/2+48,R=13,BR=6,rnd=()=>RNG(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),
GEO=[[[1,.06,0],[4,.21,.5],[4,.37,.85],[2,.49,1]],[[1,.06,0],[4,.21,.5],[3,.37,.85],[3,.49,1]],[[1,.06,0],[3,.21,.5],[5,.37,.85],[2,.49,1]],[[1,.06,0],[4,.21,.5],[5,.37,.85],[1,.49,1]],[[1,.06,0],[5,.21,.5],[3,.37,.85],[2,.49,1]],
 [[1,.06,0],[4,.21,.5],[2,.32,.7],[3,.43,.9],[1,.49,1]],[[1,.06,0],[4,.21,.5],[2,.32,.7],[2,.43,.9],[2,.49,1]],[[1,.06,0],[3,.21,.5],[4,.37,.85],[3,.49,1]],[[1,.06,0],[5,.21,.5],[4,.37,.85],[1,.49,1]],
 [[1,.06,0],[4,.21,.5],[3,.36,.8],[1,.43,.95],[2,.49,1]],[[1,.06,0],[4,.21,.5],[1,.31,.65],[4,.42,.9],[1,.49,1]],[[1,.06,0],[4,.21,.5],[4,.36,.85],[1,.44,.95],[1,.49,1]],[[1,.06,0],[3,.21,.5],[4,.34,.8],[2,.43,.95],[1,.49,1]],[[1,.06,0],[5,.21,.5],[2,.35,.75],[3,.49,1]]];

// Roles tácticos por formación y mentalidad. Cada formación tiene 3 variantes (0 defensiva, 1 equilibrada, 2 ofensiva). Una letra por jugador, de arriba hacia abajo en cada línea:
// L lateral · D central · X mediocentro defensivo (MCD) · C mediocampista central (MC) · M volante de banda (MI/MD) · O mediocampista ofensivo (MO) · E extremo (EXI/EXD) · S segundo delantero (SD) · 9 delantero centro (DC)
const RS={0:{e:['MCCM','S9'],d:['MXCM','S9'],o:['MCOM','S9']},1:{e:['CCC','E9E'],d:['CXC','E9E'],o:['OCO','E9E']},2:{e:['MCCCM','S9'],d:['MXCXM','S9'],o:['MOCOM','S9']},3:{e:['MCXCM','9'],d:['MXCXM','9'],o:['ECOCE','9']},4:{e:['CCC','S9'],d:['CXC','S9'],o:['COC','S9']},
 5:{e:['XC','EOE','9'],d:['XX','ECE','9'],o:['XC','EOE','9']},6:{e:['XC','OO','S9'],d:['XX','MM','S9'],o:['XC','OO','S9']},7:{e:['MCCM','E9E'],d:['MXCM','E9E'],o:['MCOM','E9E']},8:{e:['MCCM','9'],d:['MXXM','9'],o:['MCOM','9']},
 9:{e:['CXC','O','S9'],d:['XCX','O','S9'],o:['OCO','O','S9']},10:{e:['X','MCCM','9'],d:['X','MCCM','9'],o:['X','EOCE','9']},11:{e:['MCCM','S','9'],d:['MXCM','S','9'],o:['MCCM','S','9']},12:{e:['MCCM','OO','9'],d:['MXCM','OO','9'],o:['MCCM','OO','9']},13:{e:['CC','E9E'],d:['XC','E9E'],o:['CC','E9E']}};
const RDX={L:[-.02,0,.03],D:[-.02,0,.02],X:[-.03,-.03,0],C:[-.03,0,.02],M:[-.04,0,.025],O:[-.05,0,.05],E:[-.06,0,.025],S:[-.07,-.03,0],9:[-.03,0,.01]},RNM={L:'L',D:'DEF',X:'MCD',C:'MC',M:'M',O:'MO',E:'EX',S:'SD','9':'DC'};
const roleLayout=(f,st)=>{const G=GEO[f],out=[{r:'ARQ',rl:'ARQ',rs:0,hx:[.05,.06,.12][st],hy:.5,l:0,wl:0,wide:false,fb:false,piv:false}],sp=RS[f][['d','e','o'][st]];
 G.forEach((g,gi)=>{if(gi==0)return;const[n,x,w]=g,dg=gi==1?(n==5?'LDDDL':n==4?'LDDL':'DDD'):sp[gi-2];if(dg.length!==n)throw new Error('rol '+f+' '+gi);
  const wide=[...dg].map(c=>c=='L'||c=='M'||c=='E'),cen=wide.map(v=>!v).reduce((a,b)=>a+b,0),m=cen,hw=m<=1?0:m==2?.13:m==3?.2:.27,ys=[];let ci=0;
  [...dg].forEach((c,i)=>{if(wide[i]){const top=i==0||(wide[0]===false&&i<n/2);ys.push(c=='E'?(top?.1:.9):c=='M'?(top?.13:.87):(top?.15:.85))}else{ys.push(m==1?.5:.5-hw+(2*hw)*ci/(m-1));ci++}});
  [...dg].forEach((c,i)=>{const hy=ys[i],lat=wide[i]?(hy<.5?-1:1):0,l=(c=='E'||c=='S'||c=='9')?3:gi==1?1:2,hx=clamp(x+RDX[c][st],.1,.49),fbk=c=='L'&&n>=4;
   out.push({r:c,rl:RNM[c],rs:lat,hx,hy,l,wl:w,wide:(c=='M'||c=='E'),fb:fbk,piv:c=='X'})})});return out};
const hom=(f,k)=>{const G=GEO[f];let c=0;for(let i=0;i<G.length;i++){const[n,x,w]=G[i];if(k<c+n){const l=i==0?0:i==G.length-1?3:i==1?1:2,hy=(k-c+1)/(n+1);return{l,wl:w,hx:x,hy,wide:l>=2&&Math.abs(hy-.5)>.22,fb:l==1&&G[1][0]>=4&&(hy<.3||hy>.7),piv:i==2&&G.length>=4&&(n<=2||Math.abs(hy-.5)<.12)}}c+=n}};
const segD=(a,b,c)=>{const dx=b.x-a.x,dy=b.y-a.y,L=dx*dx+dy*dy||1,t=clamp(((c.x-a.x)*dx+(c.y-a.y)*dy)/L,0,1);return dhyp(a.x+dx*t-c.x,a.y+dy*t-c.y)};
const dist=(a,b)=>dhyp(a.x-b.x,a.y-b.y);
class Sim{
 constructor(){this.P=[];this.B={x:W/2,y:H/2,vx:0,vy:0,own:null,recv:null,free:false};this.poss=0;this.sc=null;this.key=null;this.n=0;this.tr=[];this.passes=0;this.q=[];this.frozen=true;this.T=[[1,0,0],[1,0,0]];this.fx=null;this.goalN=0;this.onGoal=null;this.gap=0;this.fs=1;this.prev=null;this.runner=null;this.freeze=0;this.trail=[];this.ctx={min:0,sc:[0,0]};this.link=null;this.shot=null;this.run=null;this.vs=.9;this.refs=null;this.fbSide=[0,0];this.mkm=[new Map(),new Map()];this.thr=[0,0];this.latLock=null;this.secondHalf=false}
 setup(f0,f1,key){const k=key+'|'+f0+'|'+f1;if(k===this.key)return false;this.key=k;this.koN=0;RNG=sdRng((this.mseed||0)+11);this.gh=[];this.gq=[];this.F=[f0,f1];this.thr=[0,0];this.latLock=null;this.P=[];
  [f0,f1].forEach((f,s)=>{if(f==null)return;for(let i=0;i<11;i++){const h=hom(f,i);this.P.push({s,k:i,l:h.l,wl:h.wl,wide:h.wide,fb:h.fb,piv:h.piv,hy0:h.hy,hx:h.hx,hy:h.hy,x:0,y:0,vx:0,vy:0,fx:s?-1:1,fy:0,off:false,cool:0,hold:0,wait:20,tg:null})}});[0,1].forEach(s=>this.applyRoles(s));this.hardRest();return true}
 setTac(s,t){const o=this.T[s],ch=!o||o[0]!==t[0];this.T[s]=t;if(ch&&this.P.length){this.applyRoles(s);if(this.frozen&&!this.sc)this.P.forEach(p=>{if(p.s==s){const h=this.hp(p);p.x=h.x;p.y=h.y;p.vx=p.vy=0}})}}
 setHalf(second){const v=!!second;if(this.secondHalf===v)return;this.secondHalf=v;[0,1].forEach(s=>this.applyRoles(s))}
 hp(p){return{x:X0+(p.s?1-p.hx:p.hx)*FW,y:Y0+p.hy*FH}}
 applyRoles(s){const S=this,f=S.F&&S.F[s];if(f==null)return;const st=(S.T[s]&&S.T[s][0])??1,L=roleLayout(f,st),mirrorY=!!s!==!!S.secondHalf;S.P.forEach(p=>{if(p.s!==s)return;const q=L[p.k];p.hx=q.hx;p.hy=mirrorY?1-q.hy:q.hy;p.hy0=p.hy;p.l=q.l;p.wl=q.wl;p.wide=q.wide;p.fb=q.fb;p.piv=q.piv;p.rl=q.rl;p.rs=mirrorY?-q.rs:q.rs;p.rr=q.r;p.rst=st})}
 tg(p,x,y,o){if(p)p.tg=o?{x:clamp(x,X0-16,X0+FW+16),y:clamp(y,Y0-16,Y0+FH+16),out:1}:{x:clamp(x,X0+R,X0+FW-R),y:clamp(y,Y0+R,Y0+FH-R)}}
 clr(){this.P.forEach(p=>{p.tg=null;p.vmx=0})}
 rest(){const S=this,B=S.B;S.P.forEach(p=>{p.walk=0;p.pw=null});S.sc=null;S.ko=null;S.rp=null;S.pre=null;S.koP=null;S.fx=null;S.freeze=0;S.runner=null;S.prev=null;S.counter=null;S.build=null;S.third=null;S.sb=null;S.trail=[];S.link=null;S.shot=null;S.run=null;S.clr();S.offs=null;S.mkm=[new Map(),new Map()];S.refs=[{x:W/2,y:H/2+40,role:'ref'},{x:W/2,y:Y0-9,role:'l1'},{x:W/2,y:Y0+FH+9,role:'l2'}];S.P.forEach(p=>{p.hy=p.hy0;p.swpT=0;const h=S.hp(p);p.x=h.x;p.y=h.y;p.vx=p.vy=0;p.cool=0;p.hold=0});B.x=W/2;B.y=H/2;B.vx=B.vy=0;B.free=false;B.own=null;B.recv=null}
 hardRest(){this.q=[];this.gq=[];this.gap=0;this.endScene=null;this.rest()}
 kickoff(side,soft){const S=this,B=S.B,old=soft?S.P.map(p=>[p.x,p.y]):null;RNG=sdRng((S.mseed||0)+131*(S.koN=(S.koN||0)+1));S.rest();S.ko=null;const o=S.P.find(p=>p.s==side&&p.k==10&&!p.off)||S.P.filter(p=>p.s==side&&!p.off&&p.k>0).sort((a,c)=>c.k-a.k)[0]||S.P.find(p=>p.s==side&&!p.off);if(!o)return;o.x=W/2+(o.s?14:-14);o.y=H/2;B.own=o;S.poss=o.s;o.hold=0;o.wait=24;S.koP=o;S.koS=o.s;S.P.forEach(z=>{if(z.s===o.s||z.off)return;const dx=z.x-W/2,dy=z.y-H/2,d=dhyp(dx,dy)||1,hs=z.s?1:-1;if(d<88){z.x=W/2+(dx/d)*88;z.y=H/2+(dy/d)*88}if((z.x-W/2)*hs<0)z.x=W/2+hs*(Math.abs(z.x-W/2)+4)});   // los rivales arrancan fuera del círculo central y en su campo
  
  if(old){let md=0;S.P.forEach((p,i)=>{if(p.off)return;const hx=p.x,hy=p.y;p.x=old[i][0];p.y=old[i][1];md=Math.max(md,dhyp(hx-p.x,hy-p.y));S.tg(p,hx,hy);p.vmx=4.2});const w=clamp(Math.ceil(md/4.2)+18,30,170);S.P.forEach(p=>{p.cool=w+4});B.own=null;B.x=W/2;B.y=H/2;S.ko={t:S.n+w,o};S.gap=w+10}}   // después de un gol los jugadores vuelven caminando a sus posiciones (no aparecen de golpe) y recién ahí se saca del medio
 
 // jugadores cuya expulsión todavía no se mostró (su falta está en cola o en juego): siguen en cancha hasta que se vea la jugada
 pendRed(s){const o=new Set(),f=e=>{if(e&&(e.cd=='r'||e.cd=='r2')&&e.cs===s)o.add(e.ck)};this.q.forEach(it=>f(it.e));if(this.sc)f(this.sc.e);return o}
 setOff(s,list){this.P.forEach(p=>{if(p.s!==s)return;const off=!!(list&&list.includes(p.k));if(off&&this.B.own===p)this.B.own=null;if(off&&!p.off&&this.n>40&&!this.frozen){p.walk=1;p.vx=p.vy=0}if(!off)p.walk=0;p.off=off})}
 fq(p){const S=this,mp=(S.ctx?S.ctx.min:0)-(p.sm||0),f=clamp((mp-55)/35,0,1)*[.8,1,1.25][(S.T[p.s]||[0,1])[1]||0];const wk=S.wx?S.wx.k:0,tt=S.wx?S.wx.t:20;return(1-.1*f*(tt>28?1.3:tt<5?.9:1)*(p.k==0?.3:1))*[1,1,.975,.93][wk]}
 subAnim(s,k,num){const S=this,p=S.P.find(q=>q.s==s&&q.k==k);if(!p||p.off||S.frozen||S.n<40)return;(S.gh=S.gh||[]).push({x:p.x,y:p.y,s,num,n:S.n,top:p.y<H/2});if(S.B.own===p){S.B.own=null;S.B.free=true}const top=p.y<H/2;p.y=top?Y0+1:Y0+FH-1;p.vx=p.vy=0;p.sub=S.n;p.sm=S.ctx?S.ctx.min:0;p.cool=20;p.hold=0}
 walkStep(){const S=this;(S.gh=S.gh||[]).forEach(g=>{const ty=g.top?Y0-16:Y0+FH+16,dy=ty-g.y;if(Math.abs(dy)>1.5){const v=Math.min(1.9,Math.abs(dy));g.y+=Math.sign(dy)*v;g.x+=(g.s?-1:1)*.15}});S.gh=S.gh.filter(g=>S.n-g.n<170);S.P.forEach(p=>{if(!p.walk)return;const tx=W/2+(p.s?40:-40),ty=Y0+FH+26,dx=tx-p.x,dy=ty-p.y,d=dhyp(dx,dy);if(d<3||p.y>Y0+FH+14){p.walk=0;return}const v=Math.min(1.7,d);p.x+=dx/d*v;p.y+=dy/d*v;p.fx=dx/d;p.fy=dy/d;p.hd=datan2(dy,dx)})}
  endMatch(winner){if(this.endScene)return;this.endScene={winner,start:this.n};this.q=[];this.gq=[];this.sc=null;this.rp=null;this.B.own=null;this.B.recv=null;this.B.free=true;this.frozen=false;this.P.forEach(p=>{p.tg=null;p.vx=p.vy=0;p.walk=1;p.endWalk=1;p.cw=winner!=null&&p.s===winner?1:0;p.cheer=p.cw})}
  // Final: el perdedor se va rápido al vestuario; el ganador festeja ~2,5 s como mínimo y se va recién cuando el perdedor ya salió. Si empatan, todos se van a la vez.
  endWalkStep(){const S=this,E=S.endScene,el=S.n-E.start,gone=p=>p.y>Y0+FH+14||dhyp(p.x-(W/2+(p.s?40:-40)),p.y-(Y0+FH+26))<4;if(!E.go&&el>=150&&S.P.filter(p=>!p.cw).every(gone))E.go=el;if(!E.go&&el>=600)E.go=el;
   S.P.forEach(p=>{if(p.cw&&!E.go){p.walk=0;p.cheer=1;p.x+=dsin(S.n/5+p.k)*.18}else{p.cheer=0;p.walk=1}});S.walkStep();S.walkStep();if(S.P.every(gone)||el>=900){S.P.forEach(p=>{p.walk=0;p.cheer=0});E.done=1;S.frozen=true}}
 geo(as){const g=this.pso?0:as;return{gx:g?X0:X0+FW,dir:g?-1:1,ds:1-as}}   // en la tanda de penales todos se patean al mismo arco
 near(arr,pt){return arr.reduce((b,p)=>!b||dist(p,pt)<dist(b,pt)?p:b,null)}
 psp(d){return clamp(d/24,3.8,6.2)*this.fs}
 kick(tx,ty,sp,recv,cv){const S=this,B=S.B;if(S.cap&&S.cap===B.own&&!S.sc&&!S.cap.xk){const o=S.cap,an=datan2(ty-B.y,tx-B.x);if(o.hd==null)o.hd=datan2(o.fy||0,o.fx||(o.s?-1:1));let df=an-o.hd;df=datan2(dsin(df),dcos(df));if(Math.abs(df)>.5){S.pend={o,args:[tx,ty,sp,recv,cv],ang:an,t:S.n,hd0:o.hd,bx:B.x,by:B.y,sg:Math.sign(df)||1,wind:Math.abs(df)<.9?3:0,r0:recv?{x:recv.x,y:recv.y}:null};S.pendN=(S.pendN||0)+1;return}}sp*=S.vs;const dx=tx-B.x,dy=ty-B.y,d=dhyp(dx,dy)||1;S.tr.push({x0:B.x,y0:B.y,x1:tx,y1:ty,n:S.n});if(S.tr.length>6)S.tr.shift();S.passes++;S.link=B.own&&recv?{a:B.own,b:recv,n:S.n}:null;if(!S.crossD||S.n-S.crossT>S.crossD+4){S.crossD=0;if(d>=270){let v=sp,tot=0,T=0;while(tot<d&&T<220&&v>.6){tot+=v;v*=v>5?.989:v>2?.985:.972;T++}S.crossT=S.n;S.crossD=Math.max(14,T);S.airH=clamp(d/26,7,14)}}   // pelota larga (cambio de frente, despeje, pelotazo): viaja por el aire; las cortas ruedan por el césped
  
  {const kp=B.own||(S.sc&&S.sc.taker)||null;if(kp)kp.kk=S.n}if(B.own){B.own.cool=14;S.prev=B.own;if(!S.sc){const ko=B.own;S.P.forEach(z=>{if(z.s!==ko.s&&!z.off&&z.k!==0&&dist(z,ko)<R*2.6)z.cool=Math.max(z.cool||0,8)})}   // la pelota se va del pie: el rival pegado no la corta en el mismo instante
  const off0=Math.min(R+BR+1,d*.4);B.x+=dx/d*off0;B.y+=dy/d*off0}const c=cv===undefined?(d>90?(rnd()<.5?-1:1)*(.006+rnd()*.01):0):cv,ang=datan2(dy,dx)-c*(d/sp)/2+S.passErr(B.own,recv,d)+S.wkErr(B.own,dx,dy);B.vx=dcos(ang)*sp;B.vy=dsin(ang)*sp;B.cv=c;B.cs=sp;B.own=null;B.recv=recv||null}
 canShoot(o,as){const S=this,{gx,dir,ds}=S.geo(as),vx=gx-o.x,vy=H/2-o.y,dm=dhyp(vx,vy)/6.5;if(dm>27||Math.abs(o.y-H/2)>135||(o.x-gx)*dir>0)return false;const ln=Math.abs(vx)<1?1:vx;let bl=0;for(const d of S.P){if(d.s!==ds||d.off||d.k==0)continue;if(dist(d,o)<R*2.2)return false;if((d.x-o.x)*dir>0&&(gx-d.x)*dir>0&&Math.abs(d.y-(o.y+vy*((d.x-o.x)/ln)))<11)bl++}return bl<=1}
 juke(sc,o,dd){const S=this;S.jkN=(S.jkN||0)+1;const dir=sc.side?-1:1,sg=o.y>dd.y?1:-1;sc.jkd=1;sc.jk=18;sc.adv=true;sc.ph='adv';sc.shooter=o;sc.tk=sc.t;dd.cool=Math.max(dd.cool||0,16);S.tg(o,o.x+dir*8,clamp(o.y+sg*48,Y0+30,Y0+FH-30))}   // enganche: se saca al marcador de encima con un cambio de frente antes de rematar
 bounce(p){const S=this,B=S.B,dx=B.x-p.x,dy=B.y-p.y,d=dhyp(dx,dy)||1,nx=dx/d,ny=dy/d,vn=(B.vx-(p.vx||0))*nx+(B.vy-(p.vy||0))*ny;if(vn<0){B.vx-=1.5*vn*nx;B.vy-=1.5*vn*ny;B.vx+=(p.vx||0)*.3;B.vy+=(p.vy||0)*.3}const rr=R+BR+1.5;B.x=p.x+nx*rr;B.y=p.y+ny*rr;p.cool=Math.max(p.cool||0,5);B.recv=null;S.bnN=(S.bnN||0)+1}   // choque estilo haxball: la pelota rebota contra la ficha según el ángulo de contacto y la velocidad de ambos
 kickAt(q,sp,lead,cv){const B=this.B,d=dist(q,B),t=d/sp,l=lead||.7;this.kick(clamp(q.x+q.vx*t*l,X0+BR+4,X0+FW-BR-4),clamp(q.y+q.vy*t*l,Y0+BR+6,Y0+FH-BR-6),sp,q,cv)}   // el pase se adelanta al receptor, pero nunca hacia afuera de la cancha (antes pegaba en la línea como en una pared)
 setWx(w){this.wx=w||null}
 setCtx(min,sc){this.ctx={min,sc}}
 setYel(s,list){this.P.forEach(p=>{if(p.s===s)p.yel=!!(list&&list.includes(p.k))})}
 mode(s){const c=this.ctx,lead=c.sc[s]-c.sc[1-s];return c.min<=0?'normal':lead>0&&c.min>=70?'protect':((lead<0&&c.min>=65)||(lead==0&&c.min>=85))?'chase':'normal'}
 // ritmo de las reanudaciones según mentalidad: el defensivo que no pierde se toma su tiempo (más a partir del minuto 60), el ofensivo saca rápido, el que pierde apura
 rt(s){const c=this.ctx,T=this.T[s];if(!c||!T)return 1;const st=T[0],lead=c.sc[s]-c.sc[1-s],m=c.min;let k=1;if(st==0)k=lead>=0?(m>=60?2.1:1.6):1;else if(st==2)k=.5;else if(lead>0&&m>=75)k=1.5;if(lead<0&&m>=60)k=Math.min(k,.6);return k}
 hk(s){const c=this.ctx,T=this.T[s];if(!c||!T)return 1;const lead=c.sc[s]-c.sc[1-s];return T[0]==0&&lead>=0?1.2:T[0]==2?.85:1}
 // pausa: sin nadie encima, el que tiene la pelota se toma un instante para mirar y dar el mejor pase (el defensivo más, el ofensivo casi nada)
 thinks(o,dd){const S=this;if(S.sc||o.k==0||o.l<1)return false;if((dd&&dist(dd,o)<R*4.2)||(S.counter&&S.counter.s===o.s&&S.n<S.counter.t)||S.mode(o.s)=='chase'){o.pz=0;return false}
  if(!o.pzD){if(rnd()<clamp(.5*S.rt(o.s),.12,.85)){o.pzD=1;o.pz=S.n+Math.round((24+rnd()*38)*clamp(S.rt(o.s),.6,1.6)*(.7+S.sv(o,'pas')/160));S.pzN=(S.pzN||0)+1;o.thk=1}else{o.pzD=2;return false}}
  return o.pzD==1&&S.n<o.pz}
 // contexto para gambetear/acelerar: espacio a la espalda del rival, carrera lanzada, pelota de espaldas; no cerca del propio arco ni si el equipo cuida el resultado
 dbCtx(o,dd){const S=this,P=S.P,dir=o.s?-1:1,uo=o.s?1-(o.x-X0)/FW:(o.x-X0)/FW;if(uo<.25||S.mode(o.s)=='protect')return .3;let f=1;const bx=o.x+o.fx*R*5,by=o.y+o.fy*R*5;if(!P.some(z=>z.s!==o.s&&!z.off&&z!==dd&&z.k>0&&dhyp(z.x-bx,z.y-by)<85))f+=1.2;if(o.spr>S.n)f+=.8;if(o.fx*dir<-.2&&o.hold<40&&dist(dd,o)<R*3)f+=1.5;return Math.min(f,4)}
 gkMin(o){const t=this.T[o.s][0];return Math.round([86,52,28][t]*clamp(this.rt(o.s),.7,1.5))}
 hold(p){if(this.third&&this.third.p===p&&this.n<this.third.t)return 7+Math.floor(rnd()*6);const m=this.mode(p.s),k=[1.4,1,.75][this.T[p.s][0]]*this.hk(p.s);if(p.k==0&&m!='chase')return Math.round((55+Math.floor(rnd()*40))*clamp(this.rt(p.s),.6,1.8));return (this.build&&this.build.s===p.s&&(this.T[p.s][3]||0)==0&&p.l<=2?8:0)+Math.round((m=='protect'?48+Math.floor(rnd()*40):m=='chase'?12+Math.floor(rnd()*14):20+Math.floor(rnd()*24))*k)}   // el arquero se toma su tiempo; los equipos defensivos juegan más cortado
 markShot(k,x,y){const S=this,B=S.B;if(S.snd)S.snd('shot');S.shot={x0:B.x,y0:B.y,x1:x,y1:y,n:S.n,k};
  if(k=='g'||k=='s'){const ds=x<W/2?0:1,gk=S.sc&&S.sc.k=='pen'&&S.sc.gk?S.sc.gk:S.P.find(p=>p.s==ds&&p.k==0&&!p.off);if(gk&&!gk.dv&&Math.abs(y-gk.y)>12){const dy=y-gk.y,wrong=k=='g'&&rnd()<.22,ty=k=='s'?y:clamp(gk.y+(wrong?-dy*.5:dy*(.45+rnd()*.35)),GY0-6,GY1+6);S.dive(gk,gk.x+(ds?-6:6),clamp(ty,GY0-6,GY1+6),clamp(dhyp(ty-gk.y,6)/2.6,9,20))}}}
 dive(gk,tx,ty,dur){gk.dv={n:this.n,sx:gk.x,sy:gk.y,tx,ty,dur};gk.tg=null;this.diveN=(this.diveN||0)+1}
 won(d,o){const S=this,B=S.B;if(!S.sc&&d.k!==0&&o.k!==0&&d.x!=null&&rnd()<.35){const dx=o.x-d.x,dy=o.y-d.y,dl=dhyp(dx,dy)||1;d.sld={n:S.n,dur:20,fx:dx/dl,fy:dy/dl}}o.cool=50;B.own=d;B.recv=null;d.hold=0;d.wait=36+Math.floor(rnd()*22);S.P.forEach(z=>{if(z.s===o.s&&!z.off&&z!==o&&dist(z,d)<R*5)z.cool=Math.max(z.cool||0,26)});   // quien pierde la pelota no la recupera de inmediato (ni sus compañeros cercanos): sin ir y vuelta
  S.checkCounter(d)}
 checkCounter(p){const S=this,B=S.B;if(S.sc||(S.counter&&S.n<S.counter.t+120))return;const u=p.s?1-(B.x-X0)/FW:(B.x-X0)/FW,tt=S.T[p.s];if(u<.6&&S.P.some(q=>q.s==p.s&&q.wide&&!q.off)&&(tt[2]==1||(tt[0]>=1&&rnd()<.5)||rnd()<.25||(S.T[1-p.s][0]==2&&rnd()<.35))){S.counter={s:p.s,t:S.n+170};S.counterN=(S.counterN||0)+1}}
 // ----- atributos de los jugadores (los entrega el cliente/servidor: setSk(lado,[atributos por puesto del 11])) -----
 sv(p,a){const q=this.sk&&this.sk[p.s]&&this.sk[p.s][p.k];return q?q[a]:62}
 setSk(s,arr){if(!this.sk)this.sk=[null,null];this.sk[s]=arr}
 // ----- pie dominante: setFoot(lado,[pie por puesto del 11]) con 'D' (derecho), 'Z' (zurdo) o 'A' (ambidiestro); acepta 'derecho'/'zurdo'/'ambidiestro'. Sin dato se asigna uno razonable (zurdos más frecuentes en el perfil izquierdo)
 setFoot(s,arr){if(!this.fo)this.fo=[null,null];this.fo[s]=arr}
 ft(p){const S=this,v=S.fo&&S.fo[p.s]&&S.fo[p.s][p.k];if(v){const c=String(v)[0].toUpperCase();return c=='Z'||c=='I'||c=='L'?'Z':c=='A'||c=='B'?'A':'D'}
  const h=(p.k*7+p.s*13+((S.F&&S.F[p.s])||0)*5)%10,left=(p.hy0<.5)==(p.s==0);return(p.fb||p.wide)&&left?(h<6?'Z':'D'):(h<2?'Z':h==9?'A':'D')}
 weak(p,dx,dy){const f=this.ft(p);if(f=='A'||p.hd==null)return 0;const d=dhyp(dx,dy)||1,side=(dcos(p.hd)*dy-dsin(p.hd)*dx)/d;   // >0: la pelota va hacia su derecha
  const w=f=='D'?-side:side;return clamp((w-.35)/.65,0,1)}
 wkErr(o,dx,dy){if(!o||this.sc||o.k==0||!this.sk)return 0;const w=this.weak(o,dx,dy);return w?(rnd()-.5)*.24*w*(1.3-this.sv(o,'pas')/160):0}
 passErr(o,recv,d){if(!o||!recv||!this.sk||this.koSafe)return 0;const S=this,att=S.sc&&S.sc.k=='att';if(S.sc&&!att)return 0;let sg=.01+(100-S.sv(o,'pas'))*.0045;if(!S.sc){const pr=S.P.some(z=>z.s!==o.s&&!z.off&&dist(z,o)<34),mk=S.P.some(z=>z.s!==o.s&&!z.off&&dist(z,recv)<26);sg*=(pr?1.5:1)*(mk?1.2:1)*(d>230?1.25:1)}else sg*=.3;const e=(rnd()+rnd()+rnd()-1.5)*2*sg*(.6+d/260);if(!S.sc&&Math.abs(e)>.2)S.badN=(S.badN||0)+1;return e}   // pases: el error crece con la distancia, la presión y el marcaje, y baja con el atributo de pase   // pases: el error crece con la distancia y baja con el atributo de pase
 // Perfilarse: antes de dar un pase en juego abierto el que la tiene gira el cuerpo hacia donde va a jugar la pelota (máx. ~0,27 s) y recién ahí patea; el receptor se perfila hacia la pelota.
 pass(o){const S=this;if(S.pend&&S.pend.o===o)return;S.cap=o;try{if(!(S.koP===o&&S.koPass(o)))S.pass0(o)}finally{S.cap=null;if(S.koP===o&&!S.pend){S.koP=null;S.koUntil=S.n+50}}}
 koPass(o){const S=this,dir=o.s?-1:1,opp=S.P.filter(z=>z.s!==o.s&&!z.off);let b=null,bs=-1e9;for(const q of S.P){if(q.s!==o.s||q.off||q===o||q.k==0)continue;const d=dist(o,q);if(d<45||d>190||Math.abs(q.y-H/2)>FH*.3||dir*(q.x-o.x)>25)continue;const sc=Math.min(120,...opp.map(z=>dist(z,q)))*.6+Math.min(120,...opp.map(z=>segD(o,q,z)))-d*.3+rnd()*20;if(sc>bs){bs=sc;b=q}}
  if(!b){const mt=S.P.filter(q=>q.s===o.s&&!q.off&&q!==o&&q.k>0).sort((x,y)=>(dir*(x.x-o.x)>40?400:0)+dist(o,x)-((dir*(y.x-o.x)>40?400:0)+dist(o,y)));b=mt[0]||null}if(!b)return false;S.lp={from:o,to:b,n:S.n};S.koSafe=1;S.kickAt(b,clamp(dist(o,b)/30,3.2,4.6),.3);S.koSafe=0;return true}   // el primer toque del partido o de después de un gol es corto, hacia atrás o al costado
 pass0(o){const k0=(a,b)=>(a.fb&&b.l>=2&&!b.fb)||(b.fb&&a.l>=2&&!a.fb)||(a.l==2&&b.l==3&&b.wide)||(a.l==3&&a.wide&&b.l==2);const S=this,opp=S.P.filter(q=>q.s!==o.s&&!q.off),dir=o.s?-1:1,tt=S.T[o.s],fw0=[.5,.6,.85][tt[0]],press=opp.some(z=>dist(z,o)<32);const uo=o.s?1-(o.x-X0)/FW:(o.x-X0)/FW;
  if(!S.sc&&Math.abs(o.y-H/2)>FH*.25&&press&&o.l<=1&&uo<.3&&rnd()<.12){const up=o.y<H/2;S.kick(clamp(o.x+(o.s?-1:1)*(70+rnd()*70),X0+40,X0+FW-40),up?Y0-30:Y0+FH+30,7.5,null);return}   // pase que se va por la línea: saque de banda
  if(!S.sc&&S.clearOK(o,uo,press,tt)){S.clearBall(o);return}
   const sal=tt[3]||0,upf=q=>q.fb&&(tt[0]==2||(tt[0]==1&&((q.hy0<.5)==(S.fbSide[o.s]==0))));
  if(((o.fb&&upf(o))||(o.wide&&tt[0]>0))&&uo>.62&&Math.abs(o.y-H/2)>FH*.24&&rnd()<.9){const bx=S.P.filter(q=>q.s===o.s&&!q.off&&q!==o&&q.k>0&&(q.s?1-(q.x-X0)/FW:(q.x-X0)/FW)>.66&&Math.abs(q.y-H/2)<95);if(bx.length){S.cross(o,bx[Math.floor(rnd()*bx.length)]);return}}   // lateral llegador: centro al área
  if(o.k==0&&!(S.build&&S.build.s===o.s&&S.n<S.build.t)){S.build={s:o.s,t:S.n+280};S.buildN=(S.buildN||0)+1}
  const build=!!(S.build&&S.build.s===o.s&&S.n<S.build.t)&&!press,cnt=!!(S.counter&&S.counter.s===o.s&&S.n<S.counter.t),md=S.mode(o.s),outl=o.k==0||(build&&uo<.3),fwE=md=='protect'?-.12:md=='chase'?fw0*1.5:build?.45:cnt?fw0*1.5:fw0;let best=null,bs=-1e9,bl=0;const cong=sal==1?opp.filter(z=>Math.abs(z.y-H/2)<95&&dist(z,o)<170).length:0;
  if(sal==2&&(o.k==0||(uo<.3&&o.l<=1))&&(!press||rnd()<.85||S.T[1-o.s][4]==1)){const od=c=>Math.min(160,...opp.map(z=>dist(z,c))),tg=S.P.filter(q=>q.s==o.s&&!q.off&&q.l==3).sort((a,b)=>(od(b)*.6-Math.abs(b.y-H/2)*.4)-(od(a)*.6-Math.abs(a.y-H/2)*.4))[0];if(tg&&rnd()<(press?.95:.8)){S.longTo(o,tg);return}}   // salida directa: del arco o de la defensa en su zona, pelotazo al delantero mejor ubicado (también contra presión o marca al hombre)
  const dense=opp.filter(z=>dir*(z.x-o.x)>0&&dir*(z.x-o.x)<150&&Math.abs(z.y-o.y)<115).length;
  if(!S.sc&&o.fr&&o.k>0&&!press&&!outl&&uo<.8&&md!='protect'&&(o.nph||0)<6&&!(o.spr>S.n)&&rnd()<[.55,.75,.9][tt[0]]){o.spr=S.n+44;o.nph=(o.nph||0)+1;S.freeRun=(S.freeRun||0)+1;o.wait=o.hold+30;return}
  for(const q of S.P){if(q===o||q.s!==o.s||q.off)continue;const d=dist(q,o);if(d<45||d>(cnt||press?420:340))continue;
   const open=Math.min(220,...opp.map(z=>dist(z,q))),lane=Math.min(120,...opp.map(z=>segD(o,q,z))),fw=dir*(q.x-o.x);
   if(!S.sc&&fw<-25&&q.k>0){   // pase hacia atrás: solo con propósito (receptor libre, línea limpia, con ángulo para abrir el juego o seguir por otro lado, y hay una razón: presión, rivales adelante, cuidar el resultado o salida)
    const outlet=lane>=34&&open>=60&&S.P.some(r=>r.s===o.s&&!r.off&&r!==q&&r!==o&&dir*(r.x-q.x)>-10&&dist(r,q)>45&&dist(r,q)<300&&Math.min(...opp.map(z=>segD(q,r,z)))>34);
    if(!(outlet&&(press||dense>=2||md=='protect'||build||o.k==0)))continue}
   const crowd=opp.filter(z=>dist(z,q)<58).length;let sc=(!S.sc?(lane<26?-190:lane<36?-80:lane<44?-20:0)+(open<40?-25:0):0)+(crowd>=2&&fw>20?-38*crowd:0)+(dense>=3&&fw<=30&&lane>40?26+7*dense:0)+(dense>=3&&fw<-30&&!press?50:0)+fw*fwE+open*.5+lane*1.2-d*.2+(q.k==0?((sal==0&&uo<.35)?-40:-120):0)+(press?-fw*.25:0)+rnd()*(18+(100-S.sv(o,'pas'))*.45);
   if(o.l<=1&&!S.sc&&q.k>0){if(lane<42)sc-=120;if(open<55)sc-=50;if(crowd>=1&&d<170)sc-=30}   // un defensor no se la regala al rival: sin línea limpia o con receptor marcado prefiere el pase seguro, la salida lateral o el despeje
   if(!S.sc&&o.l<=1&&q.k>0&&(o.s?X0+FW-o.x:o.x-X0)<FW*.4&&lane>=40){   // salida desde abajo: arquero > centrales > laterales o el 5, que arrancan hacia adelante (no es la única opción, pero sí la típica)
    if(o.k==0){if(q.l==1&&!q.fb)sc+=26;else if(q.fb)sc+=14}
    else if(o.l==1){if(q.fb||(q.l==2&&q.wide))sc+=44;else if(q.piv&&q.l==2)sc+=38;else if(q.l==1&&!o.fb&&!q.fb)sc-=48}
    else if(o.fb&&(q.l==2||q.l==3)&&fw>20)sc+=30}
   {const adel=fw>25&&lane>38,cost=Math.abs(fw)<=25&&lane>38;if(md!='protect'){if(adel)sc+=38+Math.min(fw,160)*.18;else if(cost)sc+=14;if(fw<-30&&!press&&q.k>0)sc-=50}if(press&&fw<-20&&q.k>0&&lane>40)sc+=24}
   if(fw>110&&lane>45)sc+=30;if(q.runUntil>S.n&&fw>55&&lane>38&&!S.sc)sc+=70;   // el compañero que se lanza al espacio es opción de pase al hueco
                                       // pase entre líneas
   if(tt[2])sc+=Math.abs(q.y-H/2)*.12;if(build){if(d>200)sc-=(d-200)*1.3;sc+=q.l<=2?25:-25}else if(!cnt&&!press&&d>280)sc-=(d-280)*.9;if(cnt&&q.wide&&fw>80)sc+=55;if(q.fb&&(q.s?1-(q.x-X0)/FW:(q.x-X0)/FW)>.6&&lane>40)sc+=75;if(md=='protect'){sc+=lane*.6;if(d>200)sc-=(d-200)*.8}if(md=='chase'&&d>280)sc+=(d-280)*.3;if(q.k==0&&press&&(o.s?1-(o.x-X0)/FW:(o.x-X0)/FW)<.3)sc+=100;if(S.run&&q===S.run.p&&S.n<S.run.t&&lane>35)sc+=95;                          // juego por las bandas
   if(S.runner&&q===S.runner.p&&S.n<S.runner.t&&fw>15)sc+=60+tt[0]*30; // pared / triangulación
   if(outl&&sal==0){if(d>230)sc-=(d-230)*2;sc+=(q.l==1&&!q.fb)?55:q.piv?45:q.fb?20:-30}if(outl&&sal==1){sc+=(q.l==2&&Math.abs(q.y-H/2)<115)?60:q.piv?30:-10}if(q.piv&&(press||build||md=='protect'))sc+=35;if(!press&&!cnt&&!build&&md=='normal'&&Math.abs(q.y-o.y)>FH*.45&&d>250&&lane>45)sc+=42;   // salida, el 5 y cambio de frente
   if(S.lp&&S.lp.to===o&&q===S.lp.from&&S.n-S.lp.n<150&&!press)sc-=75;if(fw<-30&&uo>.6&&!press&&q.k>0)sc-=45;if(fw<-25&&!press&&md!='protect'&&q.k>0)sc-=30+(uo>.45?25:0);if(!press&&open<30&&fw<110)sc-=28;
   sc-=14*S.weak(o,q.x-o.x,q.y-o.y);if(o.thk&&lane>45)sc+=18+Math.max(0,fw)*.12;   // prefiere el pase con su pie hábil; el que se tomó su tiempo busca el pase profundo
   q.libB=q.cgB=false;q.soc=0;
    if(!S.sc&&k0(o,q)){const dy=Math.abs(o.y-q.y);if(((o.y<H/2)==(q.y<H/2))&&dy<150&&d<210&&fw>-15&&lane>(press?34:42)){q.soc=(o.fb&&q.l>=2)||(o.l==2&&q.l==3)?1:2;sc+=(press?26:40)+(q.soc==1?8:0)}}
   if(sal==1&&!S.sc&&uo<.5){   // salida al centro: el volante recibe perfilado; si lo presionan, el rival que lo marca deja libre a otro; si se cierran por el centro, cambio de orientación
    if(q.l==2&&!q.wide&&open>60&&dir*q.fx>.25)sc+=20;
    const lane2=Math.min(120,...opp.filter(z=>dist(z,o)>=40).map(z=>segD(o,q,z)));   // línea de pase sin contar al que lo está presionando
    if(o.l==2&&S.lp&&S.lp.to===o&&S.n-S.lp.n<90&&press&&(q.l<=1||q.fb||q.piv)&&open>65&&lane2>45){sc+=34;q.libB=true}
    if(cong>=4&&(q.wide||q.fb)&&Math.abs(q.y-H/2)>FH*.3&&(q.y<H/2)!==(o.y<H/2)&&lane2>45){sc+=26;q.cgB=true}}
   if(sal==0&&uo<.6&&q.k>0&&!S.sc){let tr=null;for(const r2 of S.P){if(r2.s!==o.s||r2.off||r2===q||r2===o||r2.k==0||dir*(r2.x-q.x)<70||dist(q,r2)>260)continue;if(Math.min(120,...opp.map(z=>segD(q,r2,z)))>40&&Math.min(160,...opp.map(z=>dist(z,r2)))>55){tr=r2;break}}if(tr){sc+=26;q.thR=tr}else q.thR=null}   // tercer hombre: se juega con el que tiene un compañero libre más adelante
   if(S.third&&S.third.p===o&&S.n<S.third.t&&q===S.third.r)sc+=75;
   if(sc>bs){bs=sc;best=q;bl=lane}}
  if(sal==0&&press&&uo<.28&&(o.l<=1||o.k==0)&&(!best||bl<14)&&rnd()<.25){const nine2=S.P.filter(q=>q.s==o.s&&q.l==3&&!q.off).sort((a,b)=>Math.abs(a.y-H/2)-Math.abs(b.y-H/2))[0];if(nine2){S.longTo(o,nine2);return}}   // presión muy fuerte y sin líneas de pase claras: pelotazo seguro al delantero
  if(!S.sc&&press&&uo<.3&&(o.l<=1||o.k==0||o.piv)&&o.k!=10&&(!best||bl<22)&&rnd()<.55){S.clearBall(o);return}   // salida complicada: la revienta arriba y el equipo sube
  if(best&&sal==1){if(best.libB)S.libN=(S.libN||0)+1;if(best.cgB)S.cgN=(S.cgN||0)+1}
  if(best&&best.soc&&best.k>0&&!S.sc){S.runner={p:o,t:S.n+(best.soc==1?110:85),ov:best.soc==1};S.socN=(S.socN||0)+1;if(best.soc==1)S.ovN=(S.ovN||0)+1}
   if(best&&sal==0&&best.thR&&best.k>0){S.third={p:best,r:best.thR,t:S.n+130};S.thirdN=(S.thirdN||0)+1}
  if(!S.sc&&(!best||(bl<30&&(o.nph||0)<(o.l<=1?3:7)&&!(sal==2&&uo<.3)))){o.nph=(o.nph||0)+1;S.nopass=(S.nopass||0)+1;return}   // sin pase con propósito: conserva la pelota y espera mejor opción (no la regala)
  if(!S.sc&&best&&(bl<18||(press&&bl<30))&&(o.l<=1||o.k==0)&&o.k!=10){S.clearBall(o);return}   // defensor sin línea limpia: despeja en vez de entregársela al rival
  if(!best){S.B.own=o;S.kick(clamp(o.x+dir*200,X0,X0+FW),clamp(o.y+(rnd()-.5)*200,Y0,Y0+FH),6,null);return}
  o.nph=0;
  if(!S.sc&&best.k>0&&S.throughOK(o,best,bl,press)){S.lp={from:o,to:best,n:S.n};S.through(o,best,press);return}
   S.lp={from:o,to:best,n:S.n};const dd2=dist(best,o),sp2=clamp(dd2/38,3.1,4.7)*(cnt?1.15:1)*[.9,1,1.08][tt[0]];if(Math.abs(best.y-o.y)>FH*.42&&dd2>240){S.crossT=S.n;S.crossD=dd2/(sp2*S.vs);S.switchN=(S.switchN||0)+1}
  S.kickAt(best,sp2,S.run&&S.run.p===best&&S.n<S.run.t?1.5:.7)}
 penRes(e){const S=this,sc=S.sc,c=[];if(sc&&sc.e){c.push(sc.e);if(sc.e.cor)c.push(sc.e.cor)}if(S.pre&&S.pre.e)c.push(S.pre.e);S.q.forEach(q=>{if(q.e){c.push(q.e);if(q.e.cor)c.push(q.e.cor)}});const f=c.find(x=>x.id==e.ak&&x.ask);if(!f)return false;Object.assign(f,e,{ask:0});if(sc&&sc.e===f){sc.x=e.x;sc.sd=e.sd;sc.dd=e.dd;sc.cc=e.cc;sc.dc=e.dc}return true}   // llegó el resultado de un penal que ya estaba en pantalla esperando la decisión: se completa esa misma jugada
 event(e,as){const S=this,n=S.q.length;if(e.ak!=null&&S.penRes(e))return;if(e.id)RNG=sdRng(sid(e)*2654435761+(S.mseed||0));if(e.x=='g'&&e.k!='pso'&&!S.pso&&(!S.P.length||S.frozen||S.P.length<22)){(S.gq=S.gq||[]).push({e,as});return}if(!S.P.length||S.frozen||(as==1&&S.P.length<22))return;
  const dn=S.dropN||1;if(n>=dn&&n<4&&e.k=='att'&&e.x=='l'&&as!=null&&rnd()<.6&&S.n-(S.lastLat||-999)>600){S.lastLat=S.n;S.latQ=(S.latQ||0)+1;S.q.push({e:{k:'lat'},as:1-as});return}   // la pérdida que se iba a descartar se convierte en saque lateral para el rival
  if(!(e.cd=='r'||e.cd=='r2')&&((n>=dn&&e.k=='lat')||(n>=dn&&(e.k=='foul'||(e.k=='att'&&(e.x=='l'||e.x=='f'))))||(n>=dn+2&&e.k=='att'&&e.x=='o')))return;   // las faltas con expulsión nunca se descartan: se tiene que ver el motivo
  if(n>=(S.qMax||7)&&e.x!='g'&&e.k!='pen'&&!e.ask)return;if(e.x=='g'&&e.k!='pso')S.q=S.q.filter(it=>it.e&&(it.e.x=='g'||it.e.k=='pso'||it.e.k=='pen'||it.e.ask||it.e.cd));   // un gol pasa delante de las jugadas pendientes: se ve cuando pasa, no 20 minutos después
  if(e.k=='cor'){const it=S.q[S.q.length-1],a=it&&it.e&&it.e.k=='att'&&it.as===as&&it.e.m===e.m&&!it.e.cor?it.e:(S.sc&&S.sc.k=='att'&&S.sc.side===as&&S.sc.e&&S.sc.e.m===e.m&&!S.sc.e.cor?S.sc.e:null);if(a&&a.x!='g'){a.cor=e;return}if(e.ask){S.q.push({e:{id:'cz'+e.id,k:'att',m:e.m,t:e.t,ch:[6,8],x:'s',n:e.n||'',si:9,ai:-1,cor:e},as});return}if(e.x!='g')return;S.q.push({e:S.corAtt(e),as});return}   // un córner va pegado a la jugada que lo provocó (mismo minuto); si esa jugada no se muestra, el córner tampoco: no aparecen córners sin causa
  S.q.push({e,as})}
 spApply(sc){const S=this,{gx,dir}=S.geo(sc.side),e=sc.e;sc.cd2=1;
  if(sc.shc&&(sc.cc=='S'||sc.cc=='P'))sc.sh=sc.shc;
  if(sc.fkd&&sc.cc=='P'&&sc.x!='l'&&rnd()<.3){sc.sh=null;sc.quick=1}   // centro rápido: la ejecuta enseguida, sin pase previo
  sc.label=sc.fkd?(sc.cc=='P'?(sc.quick?'CENTRO RÁPIDO':'JUGADA PREPARADA'):'TIRO LIBRE · CENTRO'):sc.cc=='S'?'CÓRNER CORTO':sc.cc=='1'?'CÓRNER · 1º PALO':'CÓRNER · 2º PALO';
  if(!sc.fkd&&(sc.cc=='1'||sc.cc=='2')){const sg=sc.tpos.y<H/2?-1:1,N=[[28,sg*40],[44,sg*14],[66,sg*30],[130,-sg*10]],F=[[40,-sg*40],[52,-sg*16],[84,-sg*32],[34,sg*46]],Q=sc.cc=='1'?N:F;   // el ataque se junta del lado elegido (1º palo: pegados al arco; 2º palo: atrás, con un señuelo adelante)
   sc.box.forEach((p,j)=>{const q=Q[j%4];S.tg(p,gx-dir*q[0],H/2+q[1]);p.vmx=2.2});
   const Z={x:gx-dir*Q[0][0],y:H/2+Q[0][1]},nD=sc.dc==sc.cc?3:1;S.P.filter(p=>p.s!==sc.side&&!p.off&&p.k>0).sort((a,b)=>dist(a,Z)-dist(b,Z)).slice(0,nD).forEach((p,j)=>{S.tg(p,Z.x+dir*(8+j*10),Z.y+(j-1)*16);p.vmx=2.2})}
  if(!sc.fkd){const bx=sc.box,q=sc.dc=='1'&&bx[0]?bx[0]:sc.dc=='2'?(bx[2]||bx[bx.length-1]):null,df=S.P.filter(p=>p.s!==sc.side&&!p.off&&p.k>0);
   if(q){const d=df.sort((a,b)=>dist(a,q)-dist(b,q))[0];if(d){S.tg(d,gx-dir*(sc.dc=='1'?30:36),q.y);d.vmx=2.4}}
   else if(sc.dc=='P'&&sc.shc){const d=df.sort((a,b)=>dist(a,sc.shc)-dist(b,sc.shc))[0];if(d){S.tg(d,sc.shc.x+dir*14,sc.shc.y);d.vmx=2.6}}}}
 corAtt(e){return{id:e.id,k:'att',m:e.m,t:e.t,ch:[],x:'g',n:e.n,si:e.si,ai:-1}}   // gol de córner cuyo remate previo no se ve: se muestra como jugada de gol normal, sin teletransportar la pelota a un córner
 begin(){const S=this,it=S.q.shift(),e=it.e,as=it.as;if(e.id)RNG=sdRng(sid(e)*2654435761+(S.mseed||0)+1);S.clr();S.B.free=false;S.poss=as;S.fs=1;
  if(e.k=='att')S.attSc(e,as);else if(e.k=='pso'){S.pso=true;S.psoN=(S.psoN||0)+1;S.penSc(e,as)}else if(e.k=='foul'||e.k=='fk'||e.k=='pen')S.incSc(e,as);else if(e.k=='cor'){if(!S.corPre(e,as)&&(e.x=='g'||e.ask||Math.abs(S.B.x-S.geo(as).gx)<120))S.corSc(e,as)}else if(e.k=='lat'){if(!S.latPre(e,as))S.latSc(e,as)}}
 psoLine(ex){const S=this;[0,1].forEach(s=>{const L=S.P.filter(p=>p.s==s&&!p.off&&p.k!=0&&p!==ex),n=L.length,sp=Math.min(34,(FH-50)/Math.max(1,n-1));L.forEach((p,j)=>S.tg(p,W/2+(s?22:-22),H/2+(j-(n-1)/2)*sp))})}
 pcel(sc,n){const S=this,tk=sc.taker,{gx,dir}=S.geo(sc.side);if(n>=6&&tk){const tx=gx-dir*40,ty=tk.y<H/2?Y0+30:Y0+FH-30,dx=tx-tk.x,dy=ty-tk.y,d=dhyp(dx,dy);tk.tg=null;if(d>1.5){const k=Math.min(2.6,d)/d;tk.vx=dx*k;tk.vy=dy*k;tk.x+=tk.vx;tk.y+=tk.vy;tk.fx=dx/d;tk.fy=dy/d;tk.hd=datan2(dy,dx)}else{tk.vx=tk.vy=0;if((n-6)%45==0)tk.jp=S.n}}if(n>=150)sc.cdone=1}   // gol en la tanda (no definitorio): el que convirtió corre a festejar hacia la esquina y salta, en vez de quedarse parado
 fcel(sc,n){const S=this,e=sc.e,goal=e.x=='g',ws=goal?sc.side:1-sc.side,{gx,dir}=S.geo(sc.side);
  if(!sc.fc){let sp;if(goal)sp=sc.taker;else sp=S.P.find(p=>p.s==ws&&p.k==0&&!p.off)||sc.taker;const tx=goal?gx-dir*30:sp.x,ty=goal?(sp.y<H/2?Y0+18:Y0+FH-18):sp.y;sc.fc={sp,tx,ty,m:S.P.filter(p=>p.s==ws&&!p.off&&p!==sp&&(p.k>0||goal))}}
  const c=sc.fc,sp=c.sp,mv=(p,tx,ty,v)=>{const dx=tx-p.x,dy=ty-p.y,d=dhyp(dx,dy);if(d<1.5){p.vx=p.vy=0;return true}const k=Math.min(v,d)/d;p.vx=dx*k;p.vy=dy*k;p.x=clamp(p.x+p.vx,X0+R,X0+FW-R);p.y=clamp(p.y+p.vy,Y0+R,Y0+FH-R);p.fx=dx/d;p.fy=dy/d;p.hd=datan2(dy,dx);return d<=v};
  sp.tg=null;
  if(n>=6){if(goal)mv(sp,c.tx,c.ty,3.8);if(!goal&&(n-6)%45==0)sp.jp=S.n;c.m.forEach((p,j)=>{p.tg=null;const a=j*.7+.3,rr=goal?26+(j%2)*10:17+(j%2)*8;mv(p,sp.x+dcos(a)*rr,sp.y+dsin(a)*rr,goal?(p.k==0?2.2:4):5.2);if(!goal&&n>40&&dist(p,sp)<rr+6&&(n+j*7)%50==0)p.jp=S.n})}
  if(n>=230)sc.cdone=1}
 endSc(){const S=this,c=S.sc;if(c&&c.k=='att'&&c.e&&c.e.x=='g'&&!c.in&&!c.e.rq&&!S.pso){c.e.rq=1;S.q.unshift({e:c.e,as:c.side});S.sc=null;S.clr();S.gap=20;return}if(S.pso&&c&&c.e&&c.e.fin&&c.ph!='fc'){c.ph='fc';c.t2=S.n;S.clr();return}S.sc=null;S.clr();if(S.pso)S.psoLine();S.gap=14;if(S.auto&&c&&c.k=='att'&&c.e&&!c.e.cor&&!c.e.fin&&!S.pso&&(c.e.x=='s'||c.e.x=='o')&&rnd()<(c.e.x=='s'?.22:.085)*(S.cornK||1)){c.e.cor={id:'c'+S.n,k:'cor',m:S.mn||0,t:c.side,auto:1};const fct={k:'cor',t:c.side,n:S.n,from:c.e.x};(S.facts=S.facts||[]).push(fct);if(S.onFact)S.onFact(fct,c.e.cor)}   // el córner sale de cómo termina la jugada (atajada con desvío / remate bloqueado), lo decide el 2D
 if(c&&c.k=='att'&&c.e&&c.e.cor){const ce=c.e.cor;c.e.cor=null;if(S.corPre(ce,c.side))S.gap=0;else if(Math.abs(S.B.x-S.geo(c.side).gx)<120)S.q.unshift({e:ce,as:c.side});else if(ce.ask)S.q.unshift({e:ce,as:c.side});else if(ce.x=='g')S.q.unshift({e:S.corAtt(ce),as:c.side})}}   // el córner nace de la jugada que acaba de terminar (atajada/desvío): la pelota sale por el fondo desde ahí, no aparece en el banderín

 attSc(e,as){const S=this,P=S.P,B=S.B,all=e.ch.map(k=>P.find(p=>p.s==as&&p.k==k)).filter(p=>p&&!p.off);if(!all.length&&e.x=='g')P.filter(p=>p.s==as&&!p.off&&p.k>0).sort((a,b)=>b.l-a.l).slice(0,2).reverse().forEach(p=>all.push(p));if(!all.length)return;
  const u=p=>as?1-(p.x-X0)/FW:(p.x-X0)/FW,mates=P.filter(p=>p.s==as&&!p.off&&p.k>0),own=B.own&&B.own.s==as?B.own:null,st=own||S.near(mates,B)||all[0],shooter=all[all.length-1];
  // la jugada arranca desde quien tiene la pelota (o desde el que la recupera) y va hacia adelante: no se la teletransporta ni se pasa para atrás desde cualquier lado
  const ch=all.slice(0,-1).filter(p=>p!==st&&p!==shooter&&u(p)>=u(st)-.03).slice(-3);if(e.cr&&all.length>1){const cr=all[all.length-2];if(cr!==shooter){const i0=ch.indexOf(cr);if(i0>=0)ch.splice(i0,1);ch.push(cr)}}ch.push(shooter);
  if(own&&!S.sc)S.socStart(own,ch,as);
   S.sc={k:'att',e,side:as,ch,i:0,x:e.x,t:0,tk:0,ph:own?'c':'rec',wait:own?ch[0]:st,st,in:false,cr:e.cr&&ch.length>=2&&ch[ch.length-2]!==shooter?1:0};if(S.sc.cr&&ch.length==2)S.crSet(S.sc);
  if(own&&ch[0]!==own)S.kickAt(ch[0],clamp(dist(ch[0],B)/30,4.4,7)*S.fs)}
 recStep(){const S=this,sc=S.sc,B=S.B,st=sc.st,o=B.own,go=()=>{st.tg=null;st.vmx=0;sc.ph='c';sc.wait=sc.ch[0];sc.tk=sc.t;if(sc.ch[0]!==st)S.kickAt(sc.ch[0],clamp(dist(sc.ch[0],B)/30,4.4,7)*S.fs)};
  S.tg(st,B.x+B.vx*4,B.y+B.vy*4);st.vmx=3.1;
  if(o===st||(!o&&dist(st,B)<R+BR+3)){B.own=st;B.recv=null;st.hold=0;B.vx=B.vy=0;go()}
  else if(o&&o.s!==st.s&&(dist(st,o)<R*2.1||sc.t>80)){S.won(st,o);go()}
  else if(sc.t>110){B.own=st;B.recv=null;st.hold=0;st.x=B.x;st.y=B.y;go()}}   // recupera la pelota corriendo hasta el que la tiene
 rsv(sc,o){const S=this,e=sc.e;e.rs=1;if(!S.onShot||!o||o.k==0){e.x='o';sc.x='o';return}   // define el resultado del remate con lo que hay en la cancha en este momento
  const{gx,dir,ds}=S.geo(sc.side),dg=S.P.filter(p=>p.s==ds&&!p.off),gk=dg.find(p=>p.k==0),ox=dg.filter(p=>p.k>0),vx=gx-o.x,vy=H/2-o.y,ln=Math.abs(vx)<1?1:vx,yl=x=>o.y+vy*((x-o.x)/ln);let pr=99,bl=0;
  for(const d of ox){const dd=dist(d,o)/6.5;if(dd<pr)pr=dd;if((d.x-o.x)*dir>0&&(gx-d.x)*dir>0&&Math.abs(d.y-yl(d.x))<11)bl++}
  S.onShot(e,{sw:sc.sw?1:0,dm:dhyp(vx,vy)/6.5,pr,bl,go:gk?Math.abs(gk.x-gx)/6.5:0,gc:gk?Math.abs(gk.y-yl(gk.x))/6.5:5});if(e.x!='g'&&e.x!='s'&&e.x!='o')e.x='o';sc.x=e.x}
 finish(){const S=this,sc=S.sc,B=S.B,as=sc.side,o0=B.own;
  if(sc.x=='f'){S.offsideEnd();return}
  // un remate solo sale del último cuarto de cancha: si el cierre de la jugada está más atrás, el jugador conduce hasta ahí
  if(sc.e.pe&&!sc.jkd&&o0&&sc.x!='l'&&sc.adv!=2){const dd=S.near(S.P.filter(z=>z.s!==o0.s&&!z.off&&z.k>0),o0);if(dd&&dist(dd,o0)<R*4.2&&S.shotOK(o0,as)&&rnd()<.12){S.juke(sc,o0,dd);return}}
  if(sc.x!='l'&&o0&&sc.adv!=2){const u=as?1-(o0.x-X0)/FW:(o0.x-X0)/FW,ok=S.shotOK(o0,as);if(u<.78||!ok){const g0=as?X0:X0+FW,dx0=Math.abs(g0-o0.x),dd=as?-1:1;sc.adv=true;sc.ph='adv';sc.shooter=o0;sc.tk=sc.t;const tx=u<.78?X0+(as?1-.9:.9)*FW:g0-dd*clamp(dx0<62?80:dx0,80,150);S.tg(o0,tx,H/2+clamp(o0.y-H/2,-70,70)*(u<.78?.55:.8));return}}
  const {gx,dir,ds}=S.geo(as),dg=S.P.filter(p=>p.s==ds&&!p.off),gk=dg.find(p=>p.k==0)||dg[0],fs=S.fs;sc.gk=gk;if(sc.e.pe&&!sc.e.rs)S.rsv(sc,o0);
  if(sc.x=='g'&&sc.e.og&&!sc.og){const dp={x:gx-dir*(46+rnd()*20),y:H/2+(rnd()-.5)*80},dd=S.near(dg.filter(p=>p.k>0),dp);if(dd&&dist(dd,dp)<110){sc.og={dd,dp};sc.ph='og';sc.wait=null;sc.t2=S.n;B.free=true;S.tg(dd,dp.x,dp.y);dd.vmx=3.8;S.kick(dp.x,dp.y,7*fs,null,0);return}}
  if(sc.x=='g'){const ty=H/2+(rnd()<.5?-1:1)*(18+rnd()*28);sc.ph='g';sc.wait=null;B.free=true;S.markShot('g',gx+dir*18,ty);S.kick(gx+dir*18,ty,8*fs,null,0);if(gk){S.tg(gk,gx-dir*8,ty-Math.sign(ty-H/2)*16);gk.vmx=2.6}}
  else if(sc.x=='s'){const far=Math.abs(gk.x-gx)>40||Math.abs(B.x-gx)<46,ty=far?gk.y+(rnd()<.5?-1:1)*8:clamp(gk.y+(rnd()<.5?-1:1)*(16+rnd()*14),GY0+8,GY1-8),tx=far?gk.x:gx-dir*10;   // si el arquero quedó adelantado, el remate va a su cuerpo (no rebota en el fondo y vuelve rodando)
  sc.ph='s';sc.wait=gk;S.markShot('s',tx,ty);S.kick(tx,ty,7.2*fs,gk,0);S.tg(gk,tx,ty);gk.vmx=3.8}
  else if(sc.x=='o'){const cl=o0&&Math.abs(gx-o0.x)<95&&Math.abs(o0.y-H/2)<60?6:34,pp=!!sc.e.pp,ty=pp?(rnd()<.5?GY0:GY1):(rnd()<.5?GY0-cl:GY1+cl);sc.pp=pp?1:0;
   if(sc.e.df&&!pp){const sg=rnd()<.5?-1:1,dp={x:gx-dir*(50+rnd()*20),y:H/2+sg*(30+rnd()*34)},dd=S.near(dg.filter(p=>p.k>0),dp);if(dd&&dist(dd,dp)<110){sc.og={dd,dp,df:sg};sc.df=1;sc.ph='og';sc.wait=null;sc.t2=S.n;B.free=true;S.tg(dd,dp.x,dp.y);dd.vmx=3.8;S.markShot('o',dp.x,dp.y);S.kick(dp.x,dp.y,7*fs,null,0);return}}
   sc.ph='o';sc.wait=null;sc.t2=S.n;S.markShot('o',gx,ty);S.kick(gx,ty,7.6*fs,null,0);B.free=true}
  else if(sc.x=='l'&&o0&&o0.k>0&&Math.abs(o0.y-H/2)>FH*.2&&rnd()<.5){const up=o0.y<H/2,ad=as?-1:1;S.prev=o0;S.endSc();S.kick(clamp(o0.x+ad*(50+rnd()*60),X0+30,X0+FW-30),up?Y0-30:Y0+FH+30,7,null);S.lostOut=(S.lostOut||0)+1}   // la jugada se pierde con la pelota afuera por la banda: saque lateral para el rival
   else{const z=dg.filter(p=>p.k).reduce((b,p)=>!b||dist(p,B)<dist(b,B)?p:b,null)||gk;sc.ph='l';sc.wait=z;const td=S.T[ds]||[1,0,0,0],md=S.mode(ds);sc.clrAfter=z&&z.k!=10&&rnd()<.1+(td[0]==0?.16:td[0]==1?.05:0)+((td[3]||0)==2?.12:0)+(md=='protect'?.12:0);S.kickAt(z,5.2*fs)}}
 socScene(sc,o){const S=this,ch=sc.ch,i=sc.i,w=sc.wait;if(!o||!w||o.k==0||sc.soc||(sc.cr&&i>=ch.length-2)||ch.length>=6||sc.x=='f'||rnd()>.95)return;
  if(!(o.fb||o.l==2||(o.l==3&&o.wide)))return;const dir=sc.side?-1:1,opp=S.P.filter(z=>z.s!==o.s&&!z.off);
  let b=null,bs=-1e9;for(const q of S.P){if(q.s!==o.s||q.off||q===o||q.k==0||ch.includes(q))continue;const ok=(o.fb&&q.l>=2&&!q.fb)||(q.fb&&o.l>=2&&!o.fb)||(o.l==2&&q.l==3&&q.wide)||(o.l==3&&o.wide&&q.l==2);if(!ok)continue;
   const d=dist(o,q);if((o.y<H/2)!=(q.y<H/2)||Math.abs(o.y-q.y)>200||d<50||d>250||dir*(q.x-o.x)<-45)continue;const lane=Math.min(120,...opp.map(z=>segD(o,q,z)));if(lane<22)continue;const s2=lane*.5-d*.2+dir*(q.x-o.x)*.2;if(s2>bs){bs=s2;b=q}}
  if(!b)return;sc.soc=1;ch.splice(i,0,b,o);sc.wait=b;S.runner={p:o,t:S.n+150,ov:!!(o.fb||(o.l==2&&b.l==3))};S.socN=(S.socN||0)+1;if(S.runner.ov)S.ovN=(S.ovN||0)+1}   // sociedad en plena jugada: pared / sobrepaso con el socio de banda y recién después sigue con la cadena
 socStart(o,ch,as){const S=this;if(o.k==0||o.s!==as||ch[0]===o||ch.length>=5||ch.includes(o)||rnd()>.55)return;const dir=as?-1:1,opp=S.P.filter(z=>z.s!==as&&!z.off);
  let b=null,bs=-1e9;for(const q of S.P){if(q.s!==as||q.off||q===o||q.k==0||ch.includes(q))continue;const ok=(o.fb&&q.l>=2&&!q.fb)||(q.fb&&o.l>=2&&!o.fb)||(o.l==2&&q.l==3&&q.wide)||(o.l==3&&o.wide&&q.l==2);if(!ok)continue;
   const d=dist(o,q);if((o.y<H/2)!=(q.y<H/2)||Math.abs(o.y-q.y)>150||d<55||d>210||dir*(q.x-o.x)<-15)continue;const lane=Math.min(120,...opp.map(z=>segD(o,q,z)));if(lane<38)continue;const sc=lane*.5-d*.2+dir*(q.x-o.x)*.2;if(sc>bs){bs=sc;b=q}}
  if(!b)return;ch.unshift(b,o);S.runner={p:o,t:S.n+150,ov:!!(o.fb||(o.l==2&&b.l==3))};S.socN=(S.socN||0)+1;if(S.runner.ov)S.ovN=(S.ovN||0)+1}   // sociedad al inicio de la jugada: pared / sobrepaso con el socio de banda y recién después sigue
 rollStep(){const S=this,B=S.B,r=S.sc.rt,dx=r.x-B.x,dy=r.y-B.y,d=dhyp(dx,dy);B.own=null;B.recv=null;if(d<=r.v){B.x=r.x;B.y=r.y;S.sc.rt=null}else{B.x+=dx/d*r.v;B.y+=dy/d*r.v}B.vx=B.vy=0}   // la pelota que se pidió reponer rueda hasta el lugar en lugar de aparecer ahí
 // Repetición de goles: se graba cada cuadro (últimos ~5 s) y, tras el festejo, se reproduce la jugada del gol más lenta antes del saque del medio (solo a velocidad normal)
 recF(){const S=this,P=S.P,NF=700,N=P.length*6+4;if(!S.rb||S.rb.length!==NF*N){S.rb=new Float32Array(NF*N);S.rbn=new Int32Array(NF).fill(-1)}const i=S.n%NF,o=i*N,B=S.B;S.rbn[i]=S.n;let k=o;for(const p of P){S.rb[k++]=p.x;S.rb[k++]=p.y;S.rb[k++]=p.vx;S.rb[k++]=p.vy;S.rb[k++]=p.fx||0;S.rb[k++]=p.fy||0}S.rb[k++]=B.x;S.rb[k++]=B.y;S.rb[k++]=B.vx;S.rb[k++]=B.vy}
 startReplay(sc){const S=this,B=S.B,NF=700;if(S.noRp){S.kickoff(1-sc.side,true);return}const f2=Math.min(S.n-1,(sc.t2||S.n)+45),f1=Math.max(f2-290,S.n-NF+2);if(f2-f1<60){S.kickoff(1-sc.side,true);return}
  S.rp={f1,f2,pos:f1,save:{P:S.P.map(p=>[p.x,p.y,p.vx,p.vy,p.fx,p.fy]),B:{x:B.x,y:B.y,vx:B.vx,vy:B.vy,own:B.own,recv:B.recv,free:B.free}}};S.rpN=(S.rpN||0)+1;S.fx=null;S.trail=[]}
 rpStep(){const S=this,r=S.rp,P=S.P,B=S.B,NF=700,N=P.length*6+4;r.pos+=.9;const f=Math.floor(r.pos);
  if(f>r.f2){P.forEach((p,i)=>{const a=r.save.P[i];p.x=a[0];p.y=a[1];p.vx=a[2];p.vy=a[3];p.fx=a[4];p.fy=a[5]});Object.assign(B,r.save.B);S.rp=null;return}
  const i=f%NF;if(S.rbn[i]!==f)return;let k=i*N;for(const p of P){p.x=S.rb[k++];p.y=S.rb[k++];p.vx=S.rb[k++];p.vy=S.rb[k++];p.fx=S.rb[k++];p.fy=S.rb[k++]}B.x=S.rb[k++];B.y=S.rb[k++];B.vx=S.rb[k++];B.vy=S.rb[k++];B.own=null;B.recv=null;S.trail=[]}
 corPre(e,as){const S=this,B=S.B;if(S.pso||B.own&&B.own.s===as&&0)return false;const {gx,dir,ds}=S.geo(as),top=rnd()<.5,ty=top?Y0+(GY0-Y0)*.5:GY1+(Y0+FH-GY1)*.5,tx=gx+dir*34;
  if(!(B.x>X0&&B.x<X0+FW&&B.y>Y0&&B.y<Y0+FH)||dhyp(B.x-gx,B.y-ty)<70)return false;   // lejos del fondo no se patea 40 m a propósito: el córner se arma directo
  {const ow=B.own;if(ow&&ow.s===ds&&ow.k!=0&&!S.P.some(z=>z.s!==ds&&!z.off&&dist(z,ow)<60))return false}   // un defensor con la pelota y sin nadie encima no la manda al córner: no se fuerza la salida
  const gk=S.P.find(p=>p.s==ds&&p.k==0&&!p.off)||S.P.find(p=>p.s==ds&&!p.off);if(!gk)return false;S.prev=gk;S.poss=as;B.free=false;const dd=dhyp(B.x-tx,B.y-ty);let v=clamp(dd/24,4.5,9);if(dd>170){const T=Math.ceil(dd/8);let lo=v,hi=22;for(let i=0;i<14;i++){const m=(lo+hi)/2;let u=m*S.vs,tot=0;for(let t=0;t<T;t++){tot+=u;u*=u>5?.989:u>2?.985:.972}if(tot<dd)lo=m;else hi=m}S.pre={e,as,t:S.n,tx,ty,v:6,lead:1};S.kick(tx,ty,hi,null,0);return true}S.pre={e,as,t:S.n,tx,ty,v};S.kick(tx,ty,v,null,0);return true}   // un córner nace de una pelota que sale por la línea de fondo (atajada, desvío o despeje)
 latPre(e,as){const S=this,B=S.B;if(S.pso||!(B.x>X0+10&&B.x<X0+FW-10&&B.y>Y0&&B.y<Y0+FH))return false;const top=B.y<H/2,ty=top?Y0-32:Y0+FH+32,d=Math.abs(B.y-ty);if(d<46)return false;
  const op=S.P.filter(p=>p.s!==as&&!p.off&&p.k>0).sort((a,b)=>dist(a,B)-dist(b,B))[0];if(!op)return false;S.prev=op;S.pre={e,as,t:S.n,lat:1,tx:B.x+(as?-1:1)*18,ty,v:clamp(d/22,4,8)};S.kick(S.pre.tx,ty,S.pre.v,null,0);return true}
 // Despeje: el defensor / el 5 / el arquero que está presionado cerca de su área la manda lejos sin buscar a nadie; más seguido en equipos defensivos, de salida directa o que protegen el resultado
 clearOK(o,uo,press,tt){const S=this;if(!(o.k==0||o.l<=1||o.piv)||uo>.3||o.k==10)return false;const md=S.mode(o.s),sal=tt[3]||0,two=S.P.filter(z=>z.s!==o.s&&!z.off&&dist(z,o)<44).length>=2;
  let p=press?.13+(tt[0]==0?.12:tt[0]==1?.04:0)+(sal==2?.16:0)+(md=='protect'?.18:0)+(two?.1:0)+(o.k==0?.04:0):(sal==2?.05:0)+(md=='protect'?.06:0)+(tt[0]==0&&o.k==0?.03:0);if(uo<.14)p+=.06;p*=1.3-S.sv(o,'reg')/200;return rnd()<p}
 clearBall(o){const S=this,dir=o.s?-1:1,side=rnd()<.55?(o.y<H/2?-1:1):(rnd()<.5?-1:1),tx=clamp(o.x+dir*(190+rnd()*130),X0+30,X0+FW-30),ty=clamp(H/2+side*(40+rnd()*(FH*.42)),Y0-20,Y0+FH+20);S.clrN=(S.clrN||0)+1;S.crossT=S.n;S.crossD=dist(o,{x:tx,y:ty})/7;S.kick(tx,ty,clamp(dist(o,{x:tx,y:ty})/22,6,8.2),null,0);S.counter={s:o.s,t:S.n+170}}   // el equipo sube la línea acompañando el pelotazo y busca el contraataque
 // Pase al hueco: la pelota va al espacio por delante de un compañero que se está lanzando; sale bien o mal según el atributo de pase y la presión (se pasa de largo, se queda corto o se abre)
 throughOK(o,q,lane,press){const S=this,dir=o.s?-1:1,fw=dir*(q.x-o.x),run=q.runUntil>S.n||(q.l>=2&&dir*q.vx>1.3);return run&&fw>55&&lane>40&&dist(o,q)>90&&rnd()<.75}
 through(o,q,press){const S=this,dir=o.s?-1:1,v=dhyp(q.vx,q.vy),L=clamp(v*24,60,115),px=clamp(q.x+dir*L,X0+10,X0+FW-10),py=clamp(q.y+(H/2-q.y)*.12,Y0+16,Y0+FH-16),ok=rnd()<clamp(.5+(S.sv(o,'pas')-60)/140-(press?.12:0),.22,.88);S.thrN=(S.thrN||0)+1;
  let tx=px,ty=py;if(!ok){S.thrBad=(S.thrBad||0)+1;if(rnd()<.55){tx=clamp(px+dir*(60+rnd()*50),X0+10,X0+FW-10)}else{ty=clamp(py+(rnd()<.5?-1:1)*(40+rnd()*40),Y0+10,Y0+FH-10);tx=px-dir*20}}else S.thrOk=(S.thrOk||0)+1;
  const d=dist(o,{x:tx,y:ty});S.crossT=S.n;S.crossD=d/(clamp(d/26,4.2,6.2)*S.vs);S.kick(tx,ty,clamp(d/26,4.2,6.2),q,0);if(ok){q.runUntil=Math.max(q.runUntil||0,S.n+60)}}
 // Festejos. Si el gol te deja arriba: el goleador corre a un córner y los compañeros lo abrazan. Si seguís abajo o empatado: el goleador busca la pelota en el arco y la lleva al medio, y todos vuelven rápido a su lugar
 celeb(sc){const S=this,B=S.B,n=S.n-sc.t2;if(S.pso){if(sc.e&&sc.e.fin)S.fcel(sc,n);else S.pcel(sc,n);return}
  if(!sc.cl){if(n<6)return;const {gx,dir}=S.geo(sc.side);let sp=S.prev&&S.prev.s===sc.side&&!S.prev.off&&S.prev.k>0?S.prev:null;if(!sp)sp=S.near(S.P.filter(p=>p.s===sc.side&&!p.off&&p.k>0),{x:gx,y:H/2});if(!sp){sc.cdone=1;return}
   const lead=S.ctx.sc[sc.side]-S.ctx.sc[1-sc.side];sc.cl={sp,run:lead>0,dir};
   if(sc.cl.run){const top=sp.y<H/2,r0=rnd(),ex=r0<.4?22:r0<.7?70+rnd()*110:r0<.9?180+rnd()*120:60;sc.cl.cx=gx-dir*ex;sc.cl.cy=r0<.9?(top?Y0+16:Y0+FH-16):(top?Y0+70:Y0+FH-70);sc.cl.mates=S.P.filter(p=>p.s===sc.side&&!p.off&&p!==sp&&p.k>0).sort((a,b)=>dist(a,sp)-dist(b,sp)).slice(0,7);S.celN=(S.celN||0)+1}else S.fetchN=(S.fetchN||0)+1}
  const c=sc.cl,sp=c.sp,mv=(p,tx,ty,v)=>{const dx=tx-p.x,dy=ty-p.y,d=dhyp(dx,dy);if(d<1.5){p.vx=p.vy=0;return true}const k=Math.min(v,d)/d;p.vx=dx*k;p.vy=dy*k;p.x=clamp(p.x+p.vx,X0+R,X0+FW-R);p.y=clamp(p.y+p.vy,Y0+R,Y0+FH-R);p.fx=dx/d;p.fy=dy/d;p.hd=datan2(dy,dx);return d<=v};
  if(c.run){const {gx,dir}=S.geo(sc.side),jit=(p,j,a)=>{p.x=clamp(p.x+dsin(S.n*.52+j*2.1)*a,X0+R,X0+FW-R);p.y=clamp(p.y+dcos(S.n*.43+j*1.7)*a,Y0+R,Y0+FH-R)};
   if(!c.w1){const ty=c.cy<H/2?c.cy+(rnd()<.5?0:80):c.cy-(rnd()<.5?0:80);c.w1={x:clamp(c.cx-dir*(110+rnd()*150),X0+40,X0+FW-40),y:ty};c.wd=new Map()}
   if(!c.arr){if(mv(sp,c.cx,c.cy,2.5))c.arr=S.n}
   else if(!c.arr2){if(S.n-c.arr<24)jit(sp,0,1.6);else if(mv(sp,c.w1.x,c.w1.y,1.9))c.arr2=S.n}
   else jit(sp,0,1.3);
   {const gw=S.P.find(p=>p.s===sc.side&&p.k==0&&!p.off);if(gw){gw.tg=null;const gl=gw.s?X0+FW:X0,d=dist(gw,sp),far=Math.abs(gw.x-gl)>110;if(d>46&&!far)mv(gw,gw.x+(sp.x-gw.x)/d*1.5,gw.y+(sp.y-gw.y)/d*1.5,1.5);else if(far&&Math.abs(sp.x-gl)>Math.abs(gw.x-gl))mv(gw,gl+(gw.s?-1:1)*60,H/2,1.6);else jit(gw,9,.9)}}
   c.mates.forEach((p,j)=>{const a=j*(6.283/c.mates.length)+S.n*.028*(j%2?1:-1),r=24+(j%3)*9;mv(p,sp.x+dcos(a)*r,sp.y+dsin(a)*r,3.1);jit(p,j+1,1.0)});
   S.P.forEach((p,j)=>{if(p===sp||p.off||p.k==0||c.mates.includes(p))return;if(p.s===sc.side){let w=c.wd.get(p);if(!w||dist(p,w)<4){const h=S.hp(p);w={x:clamp(h.x+(rnd()-.5)*90,X0+R,X0+FW-R),y:clamp(h.y+(rnd()-.5)*90,Y0+R,Y0+FH-R)};c.wd.set(p,w)}mv(p,w.x,w.y,1.3);jit(p,j,.8)}else{const h=S.hp(p);mv(p,h.x,h.y,1.1)}});
   if((c.arr2&&S.n-c.arr2>30)||n>=330)sc.cdone=1}
  else{if(!c.got){const bx=clamp(B.x,X0+R,X0+FW-R),by=clamp(B.y,Y0+R,Y0+FH-R);if(dist(sp,B)<R+BR+3||dist(sp,{x:bx,y:by})<4){c.got=1;B.free=false;B.own=sp;sp.hold=0}else mv(sp,bx,by,4.3)}
   else{const at=mv(sp,W/2,H/2,4);B.x=sp.x+sp.fx*(R+BR);B.y=sp.y+sp.fy*(R+BR);B.vx=B.vy=0;if(at&&!c.done)c.done=S.n}
   S.P.forEach(p=>{if(p===sp||p.off)return;const h=S.hp(p);mv(p,h.x,h.y,3.9)});
   if((c.done&&S.n-c.done>8)||n>165){B.own=null;B.x=W/2;B.y=H/2;B.vx=B.vy=0;sc.cdone=1}}}
 shotOK(o,as){const gx=as?X0:X0+FW,dx=Math.abs(gx-o.x),dy=Math.abs(o.y-H/2);return dy<=dx*1.05+34&&(dx>=55||dy<=Math.min(48,dx*1.3))}   // ángulo de remate razonable: ni pegado a la línea de fondo ni tan abierto que no vea el arco
 reach(p,pt,tol,t0,lim,sc){if(dist(p,pt)<=tol)return true;if(sc.t-t0>lim){p.x=pt.x;p.y=pt.y;p.vx=p.vy=0;return true}return false}   // el ejecutante tiene que estar en la pelota (si tarda de más, se lo ubica)
 offsideEnd(){const S=this,sc=S.sc,as=sc.side,ds=1-as,o=S.B.own||sc.wait,df=S.P.filter(p=>p.s==ds&&!p.off&&p.k>0),lx=df.length?(as?Math.min(...df.map(p=>p.x)):Math.max(...df.map(p=>p.x))):S.B.x;S.offs={x:lx,n:S.n,p:o};S.offN=(S.offN||0)+1;S.clr();S.foulSc({},ds,'FUERA DE JUEGO')}
 crSet(sc){const S=this,w=sc.ch[sc.ch.length-2],sh=sc.ch[sc.ch.length-1],{gx,dir}=S.geo(sc.side);sc.ws={x:gx-dir*FW*.1,y:w.hy0<.5?Y0+FH*.08:Y0+FH*.92};S.tg(w,sc.ws.x,sc.ws.y);w.vmx=3;S.tg(sh,gx-dir*(95+rnd()*20),H/2+(rnd()-.5)*44);sh.vmx=3}   // el que centra se abre a la banda y el rematador se planta en el área
 cross(o,q){const S=this,d=dist(o,q),sp=clamp(d/26,4,5.6);S.crossT=S.n;S.crossD=d/sp;S.crossN=(S.crossN||0)+1;S.kickAt(q,sp,1.1)}
 longTo(o,q){const S=this,d=dist(o,q),sp=clamp(d/24,4.6,6.4);S.crossT=S.n;S.crossD=d/(sp*S.vs);S.directN=(S.directN||0)+1;S.counter={s:o.s,t:S.n+150};S.kickAt(q,sp,1.1);S.setSB(o.s,q)}
 setSB(s,tg){const S=this;S.sb={s,x:tg.x,y:tg.y,t:S.n+140,tg,n0:S.n,def:S.P.filter(z=>z.s!==s&&!z.off&&z.k>0).sort((a,b)=>dist(a,tg)-dist(b,tg)).slice(0,2)}}   // zona de segunda pelota: los de arriba pelean el rechace y los dos rivales más cercanos salen a disputarla
 // marcaje: cada defensor/volante tiene UN solo par (así no se amontonan sobre el mismo rival). Hombre a hombre: persigue a su par. Zonal: solo toma al que entra en su zona.
 assignMarks(){const S=this,P=S.P;S.mkm=[0,1].map(s=>{const m=new Map(),man=(S.T[s][4]||0)==1,def=P.filter(p=>p.s==s&&!p.off&&p.k>0&&(p.l==1||(p.l==2&&!p.piv))),opp=P.filter(z=>z.s!==s&&!z.off&&z.k>0&&(man||z!==S.B.own)),ogx=s?X0+FW:X0;
  if(!man){   // ZONAL: a cada rival lo toma el dueño de la zona donde está; si sale de la zona, pasa al compañero de la zona vecina. Entre dos zonas, con la pelota: duda
   const own=new Map();
   opp.forEach(z=>{let b=null,b2=null,bd=1e9,bd2=1e9;def.forEach(d=>{const wd=dhyp((z.x-(d.zax==null?d.x:d.zax))*.8,(z.y-(d.zay==null?d.y:d.zay))*1.25);if(wd<bd){bd2=bd;b2=b;bd=wd;b=d}else if(wd<bd2){bd2=wd;b2=d}});
    if(!b)return;const Rz=b.l==1?(b.fb?105:92):(b.wide?118:112);if(bd>=Rz)return;
    if(b2&&bd2<bd*1.2&&(z===S.B.own||z===S.B.recv)){b.dub=b2.dub=S.n+16;S.dubN=(S.dubN||0)+1}
    const cur=own.get(b);if(!cur||Math.abs(z.x-ogx)<Math.abs(cur.x-ogx))own.set(b,z)});
   own.forEach((z,d)=>m.set(d,z));return m}
  // CUERPO A CUERPO: pares fijos que se mantienen aunque el rival se aleje; la figura rival la toma el mejor marcador
  const prev=S.mkm&&S.mkm[s] instanceof Map?S.mkm[s]:null,ud=new Set(),uz=new Set();
  if(prev)prev.forEach((z,d)=>{if(!d.off&&!z.off&&def.includes(d)&&z.s!==s&&dist(d,z)<520&&!uz.has(z)){m.set(d,z);ud.add(d);uz.add(z)}});
  const rt=z=>(S.sv(z,'pas')+S.sv(z,'reg')+S.sv(z,'des')+S.sv(z,'rem'))/4,star=opp.filter(z=>z.l>=2).sort((a,b)=>rt(b)-rt(a))[0];
  if(star&&!uz.has(star)){const bm=def.slice().sort((a,b)=>(S.sv(b,'mar')+S.sv(b,'ant'))-(S.sv(a,'mar')+S.sv(a,'ant')))[0];if(bm){const old=m.get(bm);if(old)uz.delete(old);m.set(bm,star);ud.add(bm);uz.add(star)}}
  const pairs=[];def.forEach(d=>{if(ud.has(d))return;opp.forEach(z=>{if(uz.has(z))return;const r=Math.abs((d.l==1?3:2)-z.l),c=dist(d,z)+38*r;if(c<340)pairs.push([c,d,z])})});
  pairs.sort((a,b)=>a[0]-b[0]);pairs.forEach(([c,d,z])=>{if(!ud.has(d)&&!uz.has(z)){ud.add(d);uz.add(z);m.set(d,z)}});return m})}
 // apoyos: los 2 compañeros más cercanos al que tiene la pelota se ofrecen a una distancia útil (80-150 px) y en un ángulo con la línea de pase libre; el resto mantiene su posición
 calcSup(){const S=this,B=S.B,o=B.own;S.sup=[new Set(),new Set()];if(!o||S.sc||o.off||S.frozen)return;S.sup[o.s]=new Set(S.P.filter(q=>q.s===o.s&&!q.off&&q.k>0&&q!==o&&q.l>=1&&dist(q,o)<240).sort((a,b)=>dist(a,o)-dist(b,o)).slice(0,2))}
 supPoint(o,p,tx,ty){const S=this,opp=S.P.filter(z=>z.s!==o.s&&!z.off&&z.k>0);let vx=tx-o.x,vy=ty-o.y,d0=dhyp(vx,vy)||1;const D=clamp(d0,85,150),a0=datan2(vy,vx);let best=null,bv=-1e9;
  for(const da of[0,.45,-.45,.9,-.9]){const a=a0+da,q={x:clamp(o.x+dcos(a)*D,X0+R,X0+FW-R),y:clamp(o.y+dsin(a)*D,Y0+R,Y0+FH-R)},lane=Math.min(110,...opp.map(z=>segD(o,q,z))),open=Math.min(110,...opp.map(z=>dist(z,q))),v=lane*1.2+open*.6-Math.abs(da)*18-dist(q,{x:tx,y:ty})*.12;if(v>bv){bv=v;best=q}}
  return best}
 stepRefs(){const S=this,B=S.B,P=S.P,lm=[0,1].map(s=>{const o=P.filter(z=>z.s===s&&!z.off&&z.k>0);return o.length?(s?Math.max(...o.map(z=>z.x)):Math.min(...o.map(z=>z.x))):W/2}),[r,l1,l2]=S.refs;
  {const sc=S.sc,dA=S.poss==1?-1:1,cen=B.y<H/2?1:-1;   // el árbitro se mueve en diagonal, un poco detrás de la jugada y del lado del centro de la cancha; en las pelotas paradas ocupa su lugar de siempre
   if(Math.abs(B.y-H/2)>45)r.sd=cen;else if(!r.sd)r.sd=cen;
   let tx=B.x-dA*70+B.vx*4,ty=B.y+r.sd*74+B.vy*4;
   if(sc){const gAt=sc.side!=null?S.geo(sc.side):null;
    if(sc.k=='pen'&&gAt){tx=gAt.gx-gAt.dir*150;ty=H/2+(r.sd||1)*120}
    else if(sc.k=='fk'){tx=B.x-dA*95;ty=B.y+r.sd*90}
    else if(sc.k=='gk'){const gx0=sc.side?X0+FW:X0,dg=sc.side?-1:1;tx=gx0+dg*135;ty=H/2+(sc.sp.y<H/2?1:-1)*80}
    else if(sc.k=='cor'&&gAt){tx=gAt.gx-gAt.dir*250;ty=H/2+(B.y<H/2?1:-1)*(FH*.41)}   // como en la cancha real: en el borde del área, fuera del racimo, del lado opuesto al que se cobra
    else if(sc.k=='inc'&&gAt&&sc.e&&sc.e.k=='pen'){tx=gAt.gx-gAt.dir*100;ty=H/2+(sc.spot.y<H/2?1:-1)*90}
    else if(sc.k=='inc'){const sp=sc.spot||B;tx=sp.x-dA*42;ty=sp.y+(sp.y<H/2?1:-1)*44}
    else if(sc.k=='card'&&sc.cp){const cp=sc.cp,ax=r.x-cp.x,ay=r.y-cp.y,ad=dhyp(ax,ay)||1;tx=cp.x+ax/ad*38;ty=cp.y+ay/ad*38}
    else if(sc.k=='lat'){tx=B.x-dA*30;ty=Y0+(B.y<H/2?1:-1)*0+(B.y<H/2?62:FH-62)}
    else if(sc.k=='att'&&sc.ph=='g'&&sc.in){tx=W/2;ty=H/2+48}}
   else if((S.koP&&B.own===S.koP)||S.ko){tx=W/2-(S.koP?(S.koP.s?-1:1)*10:0);ty=H/2+52}
   if(!(S.sc&&S.sc.k=='card'))for(let k=0;k<2;k++)for(const q of P){if(q.off)continue;const ex=tx-q.x,ey=ty-q.y,ed=dhyp(ex,ey);if(ed<R+42){if(ed>.1){tx+=ex/ed*(R+42-ed);ty+=ey/ed*(R+42-ed)}else ty+=R+42}}   // elige un lugar libre, no encima de un jugador
   if(S.sc&&S.sc.k=='cor'){/* MOT-07: en el córner elige, entre lugares cercanos al de siempre, el más despejado, y lo mantiene (si cambiara a cada paso, oscilaría entre dos lugares sin llegar a ninguno); solo lo cambia si un jugador se le mete encima */const sc=S.sc,libre=(cx,cy)=>{let md=1e9;for(const q of P)if(!q.off){const d=dhyp(cx-q.x,cy-q.y);if(d<md)md=d}return md};
    if(!sc.refSpot||libre(sc.refSpot.x,sc.refSpot.y)<R+30){let bx=tx,by=ty,bd=-1;for(const dx of[0,-45,45,-90,90])for(const dy of[0,-40,40,-80]){const cx=clamp(tx+dx,X0+40,X0+FW-40),cy=clamp(ty+dy*(B.y<H/2?1:-1),Y0+24,Y0+FH-24),v=Math.min(libre(cx,cy),R+60)-(Math.abs(dx)+Math.abs(dy))*.02;if(v>bd){bd=v;bx=cx;by=cy}}sc.refSpot={x:bx,y:by}}
    tx=sc.refSpot.x;ty=sc.refSpot.y}
   r.tx=clamp(tx,X0+40,X0+FW-40);r.ty=clamp(ty,Y0+24,Y0+FH-24)}
  l1.tx=clamp(lm[0],X0+20,W/2+90);l1.ty=Y0-3;l2.tx=clamp(lm[1],W/2-90,X0+FW-20);l2.ty=Y0+FH+3;if(S.pso){l1.tx=W/2-90;l2.tx=W/2+90}   // en la tanda los jueces de línea quedan quietos
  
  {if(r.gx==null||S.n%40==0||dhyp(r.tx-r.gx,r.ty-r.gy)>70||r.sk!==(S.sc?S.sc.k:null)){r.gx=r.tx;r.gy=r.ty;r.sk=S.sc?S.sc.k:null}   // el árbitro se decide cada tanto (no persigue cada micro-movimiento) y, cuando llegó, se queda parado
   const dx=r.gx-r.x,dy=r.gy-r.y,d=dhyp(dx,dy),want=d>24?clamp((d-16)*.035+.4,0,2.1):0,tvx=d>.1?dx/d*want:0,tvy=d>.1?dy/d*want:0;
   const lejos=!!(S.sc&&S.sc.k=='cor'&&d>60);   /* MOT-07: si el córner lo agarra dentro del racimo, el empuje de todos lados lo dejaba atrapado contra la línea de fondo; mientras va a su lugar, se abre paso */
   let ax=tvx,ay=tvy;for(const q of P){if(q.off||(S.sc&&S.sc.k=='card'&&q===S.sc.cp))continue;const qd=dhyp(r.x-q.x,r.y-q.y);if(qd<R+52&&qd>.1){const k=(R+52-qd)/(R+52)*(lejos?.2:2.4);ax+=(r.x-q.x)/qd*k;ay+=(r.y-q.y)/qd*k}}   // se hace a un lado de los jugadores en vez de pasar entre ellos
   r.vx=(r.vx||0)+(ax-(r.vx||0))*.14;r.vy=(r.vy||0)+(ay-(r.vy||0))*.14;r.x+=r.vx;r.y+=r.vy;
   const sep=(ox,oy,md,rodea)=>{const ddx=r.x-ox,ddy=r.y-oy,dd=dhyp(ddx,ddy);if(dd<md){if(dd>.1){r.x+=ddx/dd*(md-dd);r.y+=ddy/dd*(md-dd);if(rodea){let ux=-ddy/dd,uy=ddx/dd;if(ux*dx+uy*dy<0){ux=-ux;uy=-uy}r.x+=ux*1.8;r.y+=uy*1.8}}else r.x+=md}};   /* «rodea» (MOT-07): yendo a su lugar en el córner, si un jugador quieto le tapa el camino, lo rodea de costado en vez de quedar empujando contra él */   // separación dura: es una ficha más, no atraviesa a nadie
   if(lejos){const k=r.gx+','+r.gy,dn=dhyp(r.gx-r.x,r.gy-r.y);if(r.tk!==k||dn<r.best-5){r.tk=k;r.best=dn;r.trab=0}else r.trab++}else r.trab=0;   // si yendo a su lugar no se acerca en 20 pasos, está trabado contra una pared de jugadores: pasa entre ellos hasta llegar
   if(!(lejos&&r.trab>20))for(const q of P){if(!q.off)sep(q.x,q.y,S.sc&&S.sc.k=='cor'&&!lejos?48:R+13,lejos)}sep(B.x,B.y,34);
   const sp=dhyp(r.vx,r.vy);if(sp>.25){const fx=r.fx||1,fy=r.fy||0,nx=fx+(r.vx/sp-fx)*.12,ny=fy+(r.vy/sp-fy)*.12,nn=dhyp(nx,ny)||1;r.fx=nx/nn;r.fy=ny/nn}
   r.ph=(r.ph||0)+sp*.5;r.bob=dsin(r.ph)*clamp(sp-.3,0,1)*1.3;r.x=clamp(r.x,X0+10,X0+FW-10);r.y=clamp(r.y,Y0+12,Y0+FH-12)}   // el árbitro no corre detrás de la pelota: acompaña desde lejos, en diagonal
  [l1,l2].forEach(w=>{w.x+=clamp((w.tx-w.x)*.08,-1.8,1.8);w.y+=(w.ty-w.y)*.12})}   // árbitro cerca de la jugada; jueces de línea a la altura del último defensor
 cornerCross(){const S=this,sc=S.sc,B=S.B,{gx,dir}=S.geo(sc.side),bx=sc.box,nr=B.y<H/2?-1:1,zone=sc.cc=='1'?'n':sc.cc=='2'?'f':['n','p','f'][Math.floor(rnd()*3)],
  L=zone=='n'?{x:gx-dir*30,y:H/2+nr*30}:zone=='f'?{x:gx-dir*40,y:H/2-nr*32}:{x:gx-dir*66,y:H/2+(rnd()-.5)*34},
  tg=bx.length?bx.slice().sort((a,b)=>dist(a,L)-dist(b,L))[0]:sc.taker;let sp=(zone=='n'?7.4:zone=='f'?5.4:(sc.fkd?6.6:6))*S.fs;
  // 1º palo: pelota tensa y baja, desviada de cabeza; 2º palo: pelota alta y lenta que cae atrás; punto penal: intermedia. La pelota va a la zona (no al jugador): el rematador llega a ese punto
  {const dd=dist(L,B),cap=(zone=='n'?8.6:7.6)*S.fs,need=T=>{let lo=1,hi=40;for(let i=0;i<16;i++){const m=(lo+hi)/2;let v=m*S.vs,tot=0;for(let t=0;t<T;t++){tot+=v;v*=v>5?.989:v>2?.985:.972}if(tot<dd)lo=m;else hi=m}return hi};let T=Math.max(8,Math.round(dd/sp)),v=need(T);while(v>cap&&T<90){T+=3;v=need(T)}sp=v;S.crossFlight=T}   // la pelota llega a la zona en el tiempo previsto y nunca sale como un misil   // compensa la fricción: la pelota llega al punto de caída en el tiempo previsto
  S.airH=zone=='n'?5:zone=='f'?13:9;sc.zone=zone;sc.tgt=tg;sc.ph='cx';sc.wait=tg;sc.tk=sc.t;S.crossT=S.n;S.crossD=S.crossFlight;
  {const sg=Math.sign(-(L.y-B.y)*(Math.sign(gx-B.x)||1))||1,m=(zone=='n'?.006:zone=='f'?.02:.014)+rnd()*.006;sc.closed=zone=='f'?rnd()<.85:rnd()<.45;S.tg(tg,L.x,L.y);tg.vmx=3.3;S.kick(L.x,L.y,sp,tg,(sc.closed?sg:-sg)*m)}
  const dfs=S.P.filter(p=>p.s!==sc.side&&!p.off&&p.k>0).sort((a,b)=>dist(a,L)-dist(b,L)),dfn=dfs[0];if(dfn){S.tg(dfn,L.x+dir*(sc.x=='g'?22:6),L.y+(rnd()-.5)*10);dfn.vmx=3}   // el defensor también va a buscar el cabezazo (en el gol llega tarde)
  S.P.forEach(p=>{if(p.k==0||p===sc.taker||p===tg||p===dfn)return;if(sc.box.includes(p)||p.s!==sc.side){S.tg(p,L.x+(rnd()-.5)*50,L.y+(rnd()-.5)*50);p.vmx=2.6}else p.tg=null})}   // todos van a buscar la pelota a la zona de caída
 headTick(){const S=this,B=S.B;if(!S.crossD||S.crossJ===S.crossT||S.crossD<14)return;const el=S.n-S.crossT;if(el<S.crossD-7||el>S.crossD+4)return;S.crossJ=S.crossT;if(B.y<Y0+60&&Math.abs(B.x-W/2)>FW/2-20&&!S.sc)return;const c=S.P.filter(p=>!p.off&&p.k!=0&&!p.dv&&dist(p,B)<58).sort((a,b)=>dist(a,B)-dist(b,B)).slice(0,4);if(c.length<2)return;c.forEach((p,i)=>{p.jp=S.n+i*2;p.fx=B.x-p.x;p.fy=B.y-p.y;p.hd=datan2(p.fy,p.fx)})}
 air(){const d=this.crossD;if(!d||this.n-this.crossT>d+4)return 0;return(this.airH||9)*dsin(DPI*clamp((this.n-this.crossT)/d,0,1))}
 swapRoles(){const S=this;return;[0,1].forEach(s=>{if(rnd()<.5)return;const c=S.P.filter(p=>p.s==s&&!p.off&&p.l>=2&&!p.tg&&!(p.swpT>S.n));if(c.length<2)return;const a=c[Math.floor(rnd()*c.length)],cd=c.filter(q=>q!==a&&q.l===a.l&&Math.abs(q.hy0-a.hy0)>.3);if(!cd.length)return;const b=cd[Math.floor(rnd()*cd.length)],ta=a.hy0,tb=b.hy0;a.hy=tb;b.hy=ta;a.swpT=b.swpT=S.n+300;a.wide=Math.abs(a.hy-.5)>.22;b.wide=Math.abs(b.hy-.5)>.22;S.swapN=(S.swapN||0)+1})}   // intercambio de posiciones
 // incidente previo a una falta: el que la recibe lleva la pelota hasta el lugar y el rival lo derriba (la jugada detenida siempre tiene una causa visible)
 // Jugada de ataque que nace del juego: si un equipo llega con la pelota al último tercio, hay una probabilidad (según la fuerza relativa que informa el motor) de que se arme una jugada de remate; el motor elige quién la termina y cómo.
 attackCheck(){const S=this,B=S.B,o=B.own;if(!o||o.k==0||S.sc||S.pre||S.rp||S.pso||S.q.length||S.n<(S.atkC||0))return;const as=o.s,u=as?1-(o.x-X0)/FW:(o.x-X0)/FW;if(u<(S.atkU||.4)||Math.abs(o.y-H/2)>FH*.45)return;if(rnd()>=(S.atkP||.3)*((S.atkMul&&S.atkMul[as])||1))return;S.atkC=S.n+(S.atkCd||20);const L=S.onAttack(as);if(L)L.forEach(x=>S.event(x.e,x.side))}
// Reloj del partido (modo auto): el 2D es quien lleva el tiempo. Corre mientras se juega y se detiene en repeticiones y mientras se espera una decisión de pelota parada.
 clockStep(){const S=this,c=S.sc;if(S.rp||(c&&c.ph=='wait'&&(c.k=='pen'||(c.e&&c.e.ask))))return;if(S.clkMax!=null&&S.clk>=S.clkMax)return;S.clk=(S.clk||0)+1;S.mn=Math.floor(S.clk/(S.spm||95))}
// Falta que nace de un duelo real en juego libre (modo auto): el lugar, los protagonistas y el tipo (penal / tiro libre peligroso / lejano / simple) salen de lo que pasa en el 2D
 // Fase 1 (P0-2): jugador activo más cercano a la pelota. Antes, al cortar una escena por tiempo, la pelota iba siempre a
 // S.P.find(p=>!p.off), que es el arquero del equipo 0 (sesgo de posesión a favor del local).
 cerca(){const S=this,B=S.B;let b=null,bd=1e9;for(const p of S.P){if(p.off)continue;const d=dist(p,B);if(d<bd){bd=d;b=p}}return b}
 foulProb(dd,o){const S=this,t2=S.T[dd.s];return(S.foulBase||.02)*(.55+S.sv(dd,'agr')/100)*[.8,1,1.3][t2[1]]*[.9,1,1.1][t2[0]]*clamp(1+(S.sv(dd,'mar')-S.sv(o,'reg'))/220,.7,1.3)*(dd.yel?.6:1)*S.zoneK(dd,o)}
 zoneK(dd,o){const S=this,B=S.B,{gx}=S.geo(o.s),dg=Math.abs(B.x-gx),dy=Math.abs(B.y-H/2);const dm=dhyp(dg,dy)/6.5;return dg<108&&dy<135?.12:dm<=31?3:dm<=52?1.8:.75}   // en el área los defensores se cuidan más: el penal es raro
 duelFoul(dd,o){const S=this,B=S.B,as=o.s,{gx,dir}=S.geo(as),dg=Math.abs(B.x-gx),dy=Math.abs(B.y-H/2);S.foulC=S.n+240;
  const dmt=dhyp(dg,dy)/6.5,zone=dg<108&&dy<135?'pen':dmt<=31?'fkd':dmt<=52?'fkl':'plain',n1=(S.fouls=S.fouls||{})[dd.s+':'+dd.k]=((S.fouls||{})[dd.s+':'+dd.k]||0)+1;
  let cd=null;if(!S.onFact&&rnd()<(.14+(zone=='pen'?.15:0)+(n1>=2?.18:0))*(dd.yel?1.6:1)){cd=dd.yel||rnd()<.04?'r':'y';if(dd.yel&&cd=='r')cd='r2'}
  const e={id:'d'+S.n,k:zone=='pen'?'pen':zone=='plain'?'foul':'fk',m:S.mn||0,t:as,spot:{x:B.x,y:B.y},auto:1};if(zone=='fkl')e.ft='l';if(zone=='fkd')e.dm=Math.round(dmt);if(cd){e.cd=cd;e.cs=dd.s;e.ck=dd.k}
  const fct={k:'foul',z:zone,t:as,fs:dd.s,n:S.n,x:B.x,y:B.y,fo:dd.k,vic:o.k,cd};(S.facts=S.facts||[]).push(fct);if(S.onFact)S.onFact(fct,e);   // el anfitrión (motor) completa el evento: quién, tarjeta, decisión
  
  S.clr();B.own=null;B.vx=B.vy=0;B.recv=null;S.sc={k:'inc',e,side:as,t:0,ph:'hit',vic:o,fo:dd,spot:{x:B.x,y:B.y},tk:0,th:0};S.poss=as;if(S.snd)S.snd('foul')}
 incSc(e,as){const S=this,B=S.B,P=S.P;if(S.snd&&e.k=='foul')S.snd('foul');const {gx,dir,ds}=S.geo(as),at=P.filter(p=>p.s==as&&!p.off&&p.k>0),df=P.filter(p=>p.s==ds&&!p.off&&p.k>0),fw=at.filter(p=>p.k>=3),
  spot=e.k=='fk'?(e.ft?{x:clamp(gx-dir*(190+rnd()*150),X0+40,X0+FW-40),y:clamp(H/2+(rnd()<.5?-1:1)*(110+rnd()*70),Y0+70,Y0+FH-70)}:{x:clamp(gx-dir*(e.dm?e.dm*6.5:105+rnd()*110),X0+40,X0+FW-40),y:H/2+(rnd()-.5)*200}):e.k=='pen'?{x:gx-dir*(52+rnd()*16),y:H/2+(rnd()-.5)*80}:{x:B.x,y:B.y},
  vic=S.near(e.k=='foul'||!fw.length?at:fw,B),fo=S.near(df,spot);
  if(!vic||!fo){S.afterInc(e,as);return}
  if(e.k=='fk')e.spot=spot;S.sc={k:'inc',e,side:as,t:0,ph:'get',vic,fo,spot,tk:0};S.poss=as}
 cardStep(){const S=this,sc=S.sc,cp=sc.cp,r=S.refs[0];cp.tg=null;cp.vx=cp.vy=0;if(sc.ph=='call'){if(dist(r,cp)<46||sc.t>150){sc.ph='show';sc.ts=sc.t;r.card={c:sc.e.cd=='y'?'y':'r',n:S.n,dur:96};const a=datan2(r.y-cp.y,r.x-cp.x);cp.fx=dcos(a);cp.fy=dsin(a);cp.hd=a}}else{S.P.forEach(q=>{if(!q.off&&q!==r){q.vx*=.45;q.vy*=.45}});if(sc.t-sc.ts>=96){r.card=null;S.afterInc(sc.e,sc.side,null,true)}}}   // micropausa: mientras el árbitro muestra la tarjeta la cancha se frena
 afterInc(e,as,fo,noCard){const S=this;S.sc=null;S.clr();const cp=e.cd&&!noCard?(S.P.find(p=>p.s===e.cs&&p.k===e.ck&&!p.off)||(fo&&!fo.off?fo:null)):null;if(cp&&S.refs&&S.refs[0]){S.sc={k:'card',e,side:as,t:0,ph:'call',cp};S.poss=as;return}if(e.k=='fk'&&!e.ft)S.fkSc(e,as);else if(e.k=='pen')S.penSc(e,as);else S.foulSc(e,as)}
 incStep(){const S=this,sc=S.sc,B=S.B,vic=sc.vic,fo=sc.fo;
  if(sc.ph=='get'){if(dist(vic,B)>40&&!sc.k1){sc.k1=1;sc.tk=sc.t;sc.wait=vic;S.kickAt(vic,5)}
   if(dist(vic,B)<=40||B.own===vic||sc.t-sc.tk>55){B.own=vic;vic.hold=0;vic.wait=999;B.vx=B.vy=0;B.recv=null;sc.wait=null;sc.ph='run';sc.tr=sc.t;S.tg(vic,sc.spot.x,sc.spot.y);S.tg(fo,sc.spot.x,sc.spot.y)}}
  else if(sc.ph=='run'){if(dist(vic,sc.spot)<16||sc.t-sc.tr>(sc.e.k=='pen'?330:170)){if(sc.e.k=='pen'&&dist(vic,sc.spot)>=16){vic.x=sc.spot.x;vic.y=sc.spot.y;vic.vx=vic.vy=0}sc.ph='hit';sc.th=sc.t;vic.tg=null}else{S.tg(fo,vic.x+(sc.side?-1:1)*8,vic.y);const gd=S.geo(sc.side).dir;S.P.filter(z=>z.s!==sc.side&&!z.off&&z.k>0&&z!==fo).sort((p,q)=>dist(p,vic)-dist(q,vic)).slice(0,2).forEach((z,i)=>{S.tg(z,vic.x-gd*(24+i*30),vic.y+(i?1:-1)*16);z.vmx=2.9})}}
  else if(sc.ph=='hit'){S.tg(fo,vic.x,vic.y);if(!fo.sld&&dist(fo,vic)<R*4&&fo.k!==0&&dist(fo,vic)>1){const dl=dist(fo,vic);fo.sld={n:S.n,dur:20,fx:(vic.x-fo.x)/dl,fy:(vic.y-fo.y)/dl}}if(dist(fo,vic)<R*2.1||sc.t-sc.th>45){vic.fell=S.n;B.own=null;B.vx=B.vy=0;B.recv=null;S.fx={n:S.n,x:vic.x,y:vic.y};sc.ph='fall';sc.tf=sc.t}}
  else if(sc.ph=='fall'){if(sc.t-sc.tf>26)S.afterInc(sc.e,sc.side,fo)}}
 // falta en la propia mitad: tiro libre largo al área rival (con gente lista para cabecear) o jugada preparada con un toque corto antes
 deepFk(e,as){const S=this,B=S.B,P=S.P,{gx,dir,ds}=S.geo(as);if(S.pso||!(B.x>X0+30&&B.x<X0+FW-30&&B.y>Y0+30&&B.y<Y0+FH-30))return false;const og=gx==X0?X0+FW:X0,dp=Math.abs(B.x-og)/FW;if(dp>=.55&&!e.ft)return false;if(!e.ft&&!e.ask&&!e.x)return false;   // una falta común sin decisión no se convierte en un centro ejecutado solo
  
  const at=P.filter(p=>p.s==as&&!p.off&&p.k>0&&p.k<=8),taker=S.near(at.length?at:P.filter(p=>p.s==as&&!p.off),B);if(!taker)return false;const ba={x:B.x,y:B.y},sty=S.T[as][0],box=[];
  const el=P.filter(p=>p.s==as&&!p.off&&p!==taker&&(p.k>=5||(p.l==1&&p.k>=2&&p.k<=3))).sort((a,b)=>b.k-a.k).slice(0,sty==0?4:6);let i=0;
  P.forEach(p=>{if(p===taker||p.off||p.k==0)return;const j=i++;if(p.s==as&&el.includes(p)){S.tg(p,gx-dir*(45+(j%3)*26),H/2+((j%5)-2)*34);box.push(p)}else if(p.s==ds)S.tg(p,gx-dir*(40+(j%3)*24),H/2+((j%5)-2)*30);else S.tg(p,ba.x+dir*(50+(j%2)*30),clamp(ba.y+((j%5)-2)*42,Y0+R,Y0+FH-R))});
  const gk=P.find(p=>p.s==ds&&p.k==0&&!p.off);S.tg(gk,gx-dir*8,H/2);const gw=P.find(p=>p.s==as&&p.k==0&&!p.off);S.tg(gw,og+(og==X0?1:-1)*40,H/2);
  const tt=S.T[as],md=S.mode(as),pL=clamp([.15,.4,.8][tt[3]||0]+[-.05,0,.12][tt[0]||0]+(dp>.4?.2:0)-(dp<.18?.25:0)+(md=='chase'?.25:md=='protect'?-.2:0),.05,.92),build=e.ft?false:rnd()>=pL;let sh=null,shc=null,sh2=null;   // salir jugando o pelotazo: según la salida configurada, la mentalidad, la zona de la cancha y el marcador
  
  if(build){box.length=0;P.forEach(p=>{if(p!==taker&&!p.off&&p.k>0){const h=S.hp(p),sh2=(ba.x-W/2)*.55;S.tg(p,clamp(h.x+sh2+(p.s==as?dir*20:0),X0+R,X0+FW-R),clamp(h.y,Y0+R,Y0+FH-R))}});const op=P.filter(p=>p.s==as&&!p.off&&p!==taker&&p.k>0).sort((a,b)=>dist(a,{x:ba.x+dir*45,y:ba.y})-dist(b,{x:ba.x+dir*45,y:ba.y}));sh=op[0]||null;if(sh)S.tg(sh,ba.x+dir*50,clamp(ba.y+(ba.y<H/2?55:-55),Y0+R,Y0+FH-R))}
  else{const rest=P.filter(p=>p.s==as&&!p.off&&p!==taker&&p.k>0&&!box.includes(p));const c0=(rest.length&&box.length&&(e.ask||rnd()<.3))?S.near(rest,ba):null;if(e.ask)shc=c0;else sh=c0;if(c0)S.tg(c0,ba.x+dir*40,ba.y+(ba.y<H/2?42:-42));sh2=c0?S.near(rest.filter(p=>p!==c0),ba):null;if(sh2)S.tg(sh2,ba.x+dir*92,ba.y+(ba.y<H/2?78:-78))}
  B.vx=B.vy=0;B.own=null;B.recv=null;S.tg(taker,ba.x-dir*22,ba.y);taker.vmx=3.4;S.sc={k:'cor',e,side:as,ph:'set',t:0,x:e.x,taker,box,gk,sh,shc,sh2,fkd:1,build,tpos:{x:ba.x-dir*22,y:ba.y},label:build?'TIRO LIBRE · SALIDA':sh?'JUGADA PREPARADA':'TIRO LIBRE · PELOTAZO',tk:0};S.fx={n:S.n,x:ba.x,y:ba.y};return true}
 foulSc(e,as,label){const S=this,B=S.B;if(!label&&S.deepFk(e,as))return;B.own=null;B.vx=B.vy=0;B.recv=null;S.sc={k:'foul',e,side:as,t:0,ph:'f',label:label||'FALTA'};S.fx={n:S.n,x:B.x,y:B.y}}
 fkSc(e,as){const S=this,{gx,dir,ds}=S.geo(as),P=S.P,B=S.B,ba=e.spot||{x:clamp(gx-dir*(110+rnd()*60),X0+40,X0+FW-40),y:H/2+(rnd()-.5)*200},
  at=P.filter(p=>p.s==as&&!p.off&&p.k>=4),taker=S.dsg(e,as)||S.near(at.length?at:P.filter(p=>p.s==as&&!p.off),ba),u={x:gx-ba.x,y:H/2-ba.y},ul=dhyp(u.x,u.y)||1;u.x/=ul;u.y/=ul;
  // Barrera: a 9,15 m de la pelota, en línea recta perpendicular a la dirección del tiro (apuntando al palo más cercano) y con los jugadores hombro con hombro. Cuantos más metros al arco, menos hombres: 5 / 4 / 3 / 2 / 1 / ninguno.
  const dgm=dhyp(gx-ba.x,H/2-ba.y)/6.5,nfd=P.filter(p=>p.s==ds&&!p.off&&p.k>=1).length,nw=Math.min(Math.max(dgm<20?5:dgm<24?4:dgm<28?3:dgm<31?2:dgm<34?1:0,e.x=='w'?2:0),Math.max(0,nfd-5)),sgn=ba.y>=H/2?1:-1,
   aim={x:gx,y:H/2+sgn*Math.min(24,Math.abs(ba.y-H/2)*.3)},v={x:aim.x-ba.x,y:aim.y-ba.y},vl=dhyp(v.x,v.y)||1;v.x/=vl;v.y/=vl;
  const wc={x:ba.x+v.x*62,y:ba.y+v.y*62},pp={x:-v.y,y:v.x},gp=2*R+1,pr=p=>(p.x-wc.x)*pp.x+(p.y-wc.y)*pp.y,
   wall=P.filter(p=>p.s==ds&&!p.off&&p.k>=1&&p.k<=7).sort((a,b)=>dist(a,wc)-dist(b,wc)).slice(0,nw).sort((a,b)=>pr(a)-pr(b));
  const wt=wall.map((p,j)=>{const o=(j-(wall.length-1)/2)*gp,t={x:clamp(wc.x+pp.x*o,X0+R,X0+FW-R),y:clamp(wc.y+pp.y*o,Y0+R,Y0+FH-R)};S.tg(p,t.x,t.y);return t});S.tg(taker,ba.x-u.x*26,ba.y-u.y*26);
  const edge=wall.length?P.filter(p=>p.s==as&&!p.off&&p.k>=4&&p!==taker).sort((a,b)=>dist(a,wc)-dist(b,wc))[0]:null;
  if(edge){const o=(rnd()<.5?-1:1)*(wall.length*gp/2+R+6);S.tg(edge,wc.x+pp.x*o-v.x*8,wc.y+pp.y*o-v.y*8)}
  // El resto se ubica sin pisar la barrera, a la pelota ni a los demás: si el lugar está ocupado se corre a un costado.
  const placed=[...wt,{x:ba.x-u.x*26,y:ba.y-u.y*26},ba];if(edge){const q=edge.tg;if(q)placed.push(q)}
  const put=(p,x,y)=>{const y0=y;for(let a=0;a<14;a++){const yy=y0+(a%2?1:-1)*Math.ceil(a/2)*30,xx=x-dir*(a>=8?26:0);if(placed.every(q=>dhyp(q.x-xx,q.y-yy)>=2.3*R)){x=xx;y=yy;break}}placed.push({x,y});S.tg(p,x,y)};
  // Puestos: los atacantes más adelantados entran al área (1er palo, punto penal, 2do palo, rebote); cada defensor que no está en la barrera marca a uno (del lado del arco); los demás se ubican según su posición de formación, corridos hacia la pelota.
  {const nA=dgm<31?3:2,atk=P.filter(p=>p.s==as&&!p.off&&p.k>=4&&p!==taker&&p!==edge).sort((a,b)=>b.k-a.k).slice(0,nA),aq=[[74,sgn*24],[102,-sgn*12],[86,-sgn*54],[128,sgn*44]].map(q=>({x:gx-dir*q[0],y:H/2+q[1]})),free=P.filter(p=>p.s==ds&&!p.off&&p.k>=1&&!wall.includes(p)),mine=[];
   atk.forEach((p,j)=>{put(p,aq[j].x,aq[j].y);mine.push(p)});
   atk.forEach((p,j)=>{if(!free.length)return;const q=aq[j],d=free.sort((a,b)=>dist(a,q)-dist(b,q)).shift();put(d,q.x+dir*15,q.y+(H/2-q.y)*.18)});
   P.forEach(p=>{if(p===taker||wall.includes(p)||p===edge||p.off||p.k==0||mine.includes(p)||!(p.s==as||free.includes(p)))return;const h=S.hp(p),k=p.s==as?.6:.45;let tx=clamp(h.x+(ba.x-W/2)*k,X0+R,X0+FW-R),ty2=clamp(h.y+(ba.y-H/2)*.3,Y0+R,Y0+FH-R);
    if(p.s==ds&&dgm>=26&&Math.abs(tx-gx)<124&&Math.abs(ty2-H/2)<150)tx=gx-dir*(124+rnd()*30);   // tiro libre lejano: el que no marca ni está en la barrera se queda en el borde del área o afuera, no todos adentro
    put(p,tx,ty2)})}
  const gk=P.find(p=>p.s==ds&&p.k==0&&!p.off);S.tg(gk,gx-dir*10,H/2-(wall.length>=2?sgn*Math.min(24,Math.abs(ba.y-H/2)*.3):0)+(wall.length<2?clamp((ba.y-H/2)*.25,-30,30):0));
  const dcs=P.filter(p=>p.s==as&&!p.off&&p.k>=4&&p!==taker),decoy=dcs.length&&rnd()<.35?S.near(dcs,ba):null;if(decoy)S.tg(decoy,ba.x-u.x*8-u.y*32,ba.y-u.y*8+u.x*32);
  B.x=ba.x;B.y=ba.y;B.vx=B.vy=0;B.own=null;B.recv=null;S.sc={k:'fk',e,side:as,ph:'set',t:0,x:e.x,ba,taker,wall,wt,gk,u,decoy,tpos:{x:ba.x-u.x*26,y:ba.y-u.y*26},label:decoy?'TIRO LIBRE ENSAYADO':'TIRO LIBRE'};S.fx={n:S.n,x:ba.x,y:ba.y}}
 dsg(e,as,noGk){const p=e&&e.ts>=0?this.P.find(q=>q.s==as&&q.k==e.ts&&!q.off):null;return p&&!(noGk&&p.k==0)&&p.k>0?p:null}   // ejecutor designado de la pelota parada (el que eligió el motor)
 penSc(e,as){const S=this,{gx,dir,ds}=S.geo(as),P=S.P,B=S.B,ba={x:gx-dir*72,y:H/2},at=P.filter(p=>p.s==as&&!p.off&&p.k>=5),taker=(e.k=='pso'&&e.ti>=0&&P.find(p=>p.s==as&&p.k==e.ti&&!p.off))||S.dsg(e,as)||S.near(at.length?at:P.filter(p=>p.s==as&&!p.off),ba);
  S.tg(taker,ba.x-dir*24,ba.y);taker.vmx=3.4;let i=0;const ps=e.k=='pso';P.forEach(p=>{if(p===taker||p.off||p.k==0)return;if(ps){}else{}});if(!ps){const fld=P.filter(p=>p!==taker&&!p.off&&p.k>0),near=fld.sort((a,b)=>Math.abs(a.x-gx)-Math.abs(b.x-gx)).slice(0,9),ang=near.map((_,j)=>-1.15+2.3*((j*5+3)%9)/8+(rnd()-.5)*.25);near.forEach((p,j)=>{S.tg(p,gx-dir*(128+((j*37)%5)*11+rnd()*6),H/2-175+350*(((j*5+3)%9)/8))});   // todos fuera del área (borde a 107 px) y repartidos a lo largo del arco: nadie cerca del arquero ni del punto penal
  fld.filter(p=>!near.includes(p)).forEach(p=>{const h=S.hp(p);let tx=clamp(h.x+(ba.x-W/2)*.5,X0+R,X0+FW-R);if(Math.abs(tx-gx)<132&&Math.abs(h.y-H/2)<146)tx=gx-dir*132;S.tg(p,tx,h.y)})}
  if(ps)S.psoLine(taker);const gk=P.find(p=>p.s==ds&&p.k==0&&!p.off),gw=P.find(p=>p.s==as&&p.k==0&&!p.off);S.tg(gk,gx-dir*8,H/2);if(gk)gk.vmx=3.6;if(ps){S.tg(gw,gx-dir*6,GY0-30);if(gw){gw.vmx=3;gw.pw={x:gx-dir*6,y:GY0-30}}if(gk)gk.pw=null}else S.tg(gw,gx-dir*300,H/2);
  B.x=ba.x;B.y=ba.y;B.vx=B.vy=0;B.own=null;B.recv=null;S.sc={k:'pen',e,side:as,ph:'set',t:0,x:e.x,sd:e.sd,dd:e.dd,ba,taker,gk,gw:ps?gw:null,gwp:{x:gx-dir*6,y:GY0-30},tpos:{x:ba.x-dir*24,y:ba.y},label:'PENAL'};S.fx={n:S.n,x:ba.x,y:ba.y}}
 corSc(e,as){const S=this,{gx,dir,ds}=S.geo(as),P=S.P,B=S.B,top=rnd()<.5,fl={x:gx-dir*4,y:top?Y0+4:Y0+FH-4},at=P.filter(p=>p.s==as&&!p.off&&p.k>=3),taker=S.dsg(e,as,1)||S.near(at.length?at:P.filter(p=>p.s==as&&!p.off),fl),box=[];
  S.tg(taker,gx+dir*11,fl.y+(top?8:-8),1);const sty=S.T[as][0],el=P.filter(p=>p.s==as&&!p.off&&p!==taker&&p.k>0&&(p.k>=5||(p.l==1&&!p.fb&&p.k>=2&&p.k<=3)||(sty==2&&p.l>=1))).sort((a,b)=>b.k-a.k).slice(0,sty==0?3:sty==2?8:5);const sg=top?-1:1,slots=[[58,sg*50],[104,sg*18],[52,-sg*54],[165,-sg*52],[165,sg*68],[205,0],[104,-sg*112],[108,sg*108]].map(q=>({x:gx-dir*q[0],y:H/2+q[1]})),mk=[];el.forEach((p,j)=>{const q=slots[j%slots.length];S.tg(p,q.x,q.y);box.push(p);mk.push(q)});   // cada atacante tiene su sitio: primer palo, punto penal, segundo palo, borde del área (rebote)...
  {let i=0;P.forEach(p=>{if(p===taker||p.off||p.k==0||p.s!==as||el.includes(p))return;const j=i++;S.tg(p,W/2-dir*40,H/2+((j%5)-2)*40)});   // el resto del que ataca queda en la contención
   const df=P.filter(p=>p.s==ds&&!p.off&&p.k>0),take=(q,pri)=>{let b=null,bd=1e9;df.forEach(p=>{if(p.cs)return;const d=dist(p,q)-(pri?0:0);if(d<bd){bd=d;b=p}});if(b){b.cs=1;S.tg(b,q.x,q.y)}return b};
   df.forEach(p=>p.cs=0);take({x:gx-dir*3,y:GY0+4});take({x:gx-dir*3,y:GY1-4});   // dos hombres en los palos
   mk.slice(0,6).forEach(q=>take({x:gx-dir*Math.max(28,Math.abs(q.x-gx)-34),y:q.y-(q.y-H/2)*.1}));   // marca al hombre, del lado del arco
   if(mk.length>=3)take({x:gx-dir*134,y:H/2+sg*14});   // uno en el borde para el rechazo
   df.forEach(p=>{if(!p.cs){const h=S.hp(p);S.tg(p,clamp(h.x+(0),X0+R,X0+FW-R),h.y)}p.cs=0})}
  const gk=P.find(p=>p.s==ds&&p.k==0&&!p.off);S.tg(gk,gx-dir*8,H/2);const cx0=fl.x-dir*6,cy0=fl.y+(top?6:-6),cd=dhyp(B.x-cx0,B.y-cy0),rt=(cd>60&&B.x>X0&&B.x<X0+FW&&B.y>Y0&&B.y<Y0+FH)?{x:cx0,y:cy0,v:Math.max(5,cd/34)}:null;if(!rt){B.x=cx0;B.y=cy0}B.vx=B.vy=0;B.own=null;B.recv=null;
  const sh0=(box.length&&(e.ask||rnd()<.3))?S.near(box,fl):null,sh=e.ask?null:sh0;if(sh0)S.tg(sh0,fl.x-dir*55,fl.y+(top?45:-45));
  const sh20=sh0?S.near(P.filter(p=>p.s==as&&!p.off&&p!==taker&&p!==sh0&&p.k>0&&!box.includes(p)),fl):null;if(sh20)S.tg(sh20,fl.x-dir*108,fl.y+(top?96:-96));
  S.sc={k:'cor',e,side:as,ph:'set',t:0,x:e.x,taker,box,gk,sh,shc:e.ask?sh0:null,sh2:sh20,tpos:{x:gx+dir*11,y:fl.y+(top?8:-8)},label:sh?'CÓRNER CORTO':'CÓRNER',tk:0,rt};S.fx={n:S.n,x:cx0,y:cy0}}
 // la pelota salió: sigue rodando un instante afuera y se reanuda (lateral, saque de arco o córner según quién la tocó último)
 outBall(edge){const S=this,B=S.B;S.outN=(S.outN||0)+1;S.sc={k:'oob',t:0,edge,x:B.x,side:S.prev?S.prev.s:0};
  if(edge=='t'||edge=='b'){B.vx=B.vy=0;S.P.forEach(p=>{if(!p.off)S.tg(p,p.x+p.vx*6,p.y+p.vy*6)})}   // lateral: la pelota queda donde salió y todos frenan
  else{B.vx*=.45;B.vy*=.45}}
 oobStep(){const S=this,sc=S.sc;if(sc.t<24)return;S.sc=null;S.clr();
  if(S.pre&&!S.pre.lat){const p=S.pre;S.pre=null;S.cornerN=(S.cornerN||0)+1;S.corSc(p.e,p.as);return}if(S.pre)S.pre=null;
  if(sc.edge=='t'||sc.edge=='b'){S.outThrow(sc.x,sc.edge=='t');return}
  const ds=sc.edge=='l'?0:1;if(sc.side===ds){S.cornerN=(S.cornerN||0)+1;S.corSc({k:'cor',x:'c',t:1-ds},1-ds)}else S.gkSc(ds)}
 // saque de arco: el arquero la saca según la SALIDA (desde abajo: dos centrales al costado y laterales a la par; al centro: a los volantes; directo: pelotazo al 9)
 gkSc(ds){const S=this,B=S.B,P=S.P,sal=(S.T[ds][3])||0,gx0=ds?X0+FW:X0,dgx=ds?-1:1,gk=P.find(p=>p.s==ds&&p.k==0&&!p.off);
  if(!gk){B.own=P.find(p=>p.s==ds&&!p.off)||null;return}
  const sp={x:gx0+dgx*34,y:H/2+(rnd()<.5?-1:1)*14},mates=P.filter(p=>p.s==ds&&!p.off&&p.k>0),cbs=mates.filter(p=>p.l==1&&!p.fb),fbs=mates.filter(p=>p.fb),mids=mates.filter(p=>p.l==2),fws=mates.filter(p=>p.l==3),oy=p=>H/2+(p.hy0-.5)*300;
  S.tg(gk,sp.x-dgx*10,sp.y);
  if(sal==0){cbs.slice(0,2).forEach((p,j)=>S.tg(p,gx0+dgx*(j?62:42),H/2+(j?1:-1)*64));fbs.forEach(p=>S.tg(p,gx0+dgx*70,H/2+(p.hy0<.5?-1:1)*120));mids.forEach(p=>S.tg(p,gx0+dgx*(p.piv?125:180),oy(p)));fws.forEach(p=>S.tg(p,gx0+dgx*250,H/2+(p.hy0-.5)*220))}
  else if(sal==1){cbs.slice(0,2).forEach((p,j)=>S.tg(p,gx0+dgx*58,H/2+(j?1:-1)*80));fbs.forEach(p=>S.tg(p,gx0+dgx*105,H/2+(p.hy0<.5?-1:1)*140));mids.forEach(p=>S.tg(p,gx0+dgx*(p.piv?150:p.wide?260:190),H/2+(p.hy0-.5)*(p.wide?240:200)));fws.forEach(p=>S.tg(p,gx0+dgx*330,H/2+(p.hy0-.5)*200))}
  else{cbs.slice(0,2).forEach((p,j)=>S.tg(p,gx0+dgx*70,H/2+(j?1:-1)*90));fbs.forEach(p=>S.tg(p,gx0+dgx*150,H/2+(p.hy0<.5?-1:1)*150));mids.forEach(p=>S.tg(p,gx0+dgx*290,H/2+(p.hy0-.5)*250));fws.forEach(p=>S.tg(p,gx0+dgx*410,H/2+(p.hy0-.5)*180))}
  P.forEach(z=>{if(z.s!==ds&&!z.off&&z.k>0)S.tg(z,gx0+dgx*(z.l==3?(sal==0?150:240):300),H/2+(z.hy0-.5)*300)});   // los rivales esperan afuera del área
  B.x=sp.x;B.y=sp.y;B.vx=B.vy=0;B.own=null;B.recv=null;B.free=false;S.poss=ds;S.gkN=(S.gkN||0)+1;
  S.sc={k:'gk',side:ds,ph:'set',t:0,gk,sp,sal,label:'SAQUE DE ARCO',tpos:{x:sp.x-dgx*10,y:sp.y}};S.fx={n:S.n,x:sp.x,y:sp.y};S.gkClear(S.sc)}
 // zonas protegidas: el arquero con la pelota y el saque del medio (hasta que se juega el primer pase) no se pueden presionar ni atropellar
 keepClear(){const S=this,B=S.B,o=B.own;if(S.koP&&B.own!==S.koP&&!S.ko){S.koP=null;S.koUntil=S.n+50}let c=null,rr=0,side=-1;if(o&&o.k==0&&!o.off&&!S.pso&&!S.sc){c=o;rr=R*4.6;side=o.s}else if(!S.sc&&((S.koP&&S.koP===o)||S.n<(S.koUntil||0))){c={x:B.x,y:B.y};rr=R*6.8;side=S.koS}if(!c)return;S.P.forEach(z=>{if(z.s===side||z.off)return;const dx=z.x-c.x,dy=z.y-c.y,d=dhyp(dx,dy)||1;if(d<rr){const m=Math.min(rr-d,8);z.x=clamp(z.x+dx/d*m,X0+R,X0+FW-R);z.y=clamp(z.y+dy/d*m,Y0+R,Y0+FH-R);z.vx*=.5;z.vy*=.5}})}   // se corren de a poco (antes se teletransportaban al borde de la zona)
 // saque de arco: ningún rival se acerca a la pelota hasta que sale del pie del arquero (antes podían quedar encima o cortarla)
 gkClear(sc){const S=this;if(sc.ph=='go'&&S.n-(sc.tk||0)>=45)return;const RR=118;S.P.forEach(z=>{if(z.s===sc.side||z.off)return;const dx=z.x-sc.sp.x,dy=z.y-sc.sp.y,d=dhyp(dx,dy)||1;if(d<RR){const m=Math.min(RR-d,5);z.x=clamp(z.x+dx/d*m,X0+R,X0+FW-R);z.y=clamp(z.y+dy/d*m,Y0+R,Y0+FH-R);z.vx*=.5;z.vy*=.5}})}
 gkKick(){const S=this,sc=S.sc,ds=sc.side,sal=sc.sal,mates=S.P.filter(p=>p.s==ds&&!p.off&&p.k>0);let tgt,sp=3.6;
  if(sal==0){const cbs=mates.filter(p=>p.l==1&&!p.fb),rv=S.P.filter(z=>z.s!==ds&&!z.off),od=c=>Math.min(...rv.map(z=>dist(z,c)));tgt=cbs.length?cbs.slice().sort((a,b)=>od(b)-od(a))[0]:mates[0]}
  else if(sal==1){const ms=mates.filter(p=>p.l==2),pl=ms.filter(p=>!p.wide),rv=S.P.filter(z=>z.s!==ds&&!z.off),od=c=>Math.min(...rv.map(z=>dist(z,c)));tgt=(pl.length?pl:(ms.length?ms:mates)).slice().sort((a,b)=>od(b)-od(a))[0];sp=4.8}
  else{const f=mates.filter(p=>p.l==3),rv=S.P.filter(z=>z.s!==ds&&!z.off),od=c=>Math.min(160,...rv.map(z=>dist(z,c)));tgt=f.slice().sort((a,b)=>(od(b)*.6-Math.abs(b.y-H/2)*.4)-(od(a)*.6-Math.abs(a.y-H/2)*.4))[0]||mates[0];sp=6.2;S.crossT=S.n;S.crossD=dist(sc.gk,tgt)/(sp*S.vs);S.directN=(S.directN||0)+1;S.counter={s:ds,t:S.n+150}}
  sc.ph='go';sc.wait=tgt;sc.tk=sc.t;S.kickAt(tgt,sp*S.fs,sal==2?1.1:.6);if(sal==2)S.setSB(ds,tgt);S.clr();if(sal==1)S.counter={s:ds,t:S.n+90}}   // todos arrancan: los que atacan suben y los que defienden retroceden
 outThrow(x,top){const S=this,B=S.B,tk=1-S.prev.s;B.x=clamp(B.x,X0+16,X0+FW-16);B.vx=B.vy=0;B.own=null;B.recv=null;B.free=false;S.latSc({k:'lat'},tk);S.poss=tk;S.throwN=(S.throwN||0)+1;S.thr[tk]++}   // la pelota salió del campo: saque de banda para el rival
 latSc(e,as){const S=this,{dir}=S.geo(as),P=S.P,B=S.B,top=B.y<H/2,lx=clamp(B.x,X0+16,X0+FW-16),ly=top?Y0+3:Y0+FH-3,sg=top?1:-1,at=P.filter(p=>p.s==as&&!p.off&&p.k>0),taker=S.near(at,{x:lx,y:ly});if(!taker)return;
  const tpos={x:lx,y:top?Y0-11:Y0+FH+11};S.tg(taker,tpos.x,tpos.y,1);taker.vmx=3.3;
  const ref={x:lx+dir*50,y:ly+sg*70},opts=(at.filter(p=>p!==taker).length?at.filter(p=>p!==taker):P.filter(p=>p.s==as&&!p.off&&p!==taker)).sort((a,b)=>dist(a,ref)-dist(b,ref)).slice(0,3);opts.forEach((p,j)=>S.tg(p,lx+dir*(45+j*38),ly+sg*(80+j*32)));
  let i=0;P.forEach(p=>{if(p.s!==as&&!p.off&&p.k>0){const j=(i++)%3;S.tg(p,lx+dir*(70+j*35),ly+sg*(60+j*30))}});
  let rt=null;if(Math.abs(B.y-ly)>30||Math.abs(B.x-lx)>30){const ld=dhyp(B.x-lx,B.y-ly);if(ld>40&&B.x>X0&&B.x<X0+FW&&B.y>Y0&&B.y<Y0+FH)rt={x:lx,y:ly,v:Math.max(5,ld/34)};else{B.x=lx;B.y=ly}}   // solo se reubica si la pelota estaba lejos de la línea (jugada pedida desde afuera)
  B.vx=B.vy=0;B.own=null;B.recv=null;S.sc={k:'lat',e,side:as,ph:'set',t:0,taker,opts,tpos,label:'LATERAL',rt};S.fx={n:S.n,x:lx,y:ly}}
 latClear(sc){const S=this,bp={x:clamp(S.B.x,X0+16,X0+FW-16),y:sc.tpos.y<H/2?Y0:Y0+FH};S.P.forEach(z=>{if(z.s===sc.side||z.off)return;const dx=z.x-bp.x,dy=z.y-bp.y,d=dhyp(dx,dy)||1;if(d<74){const m=Math.min(74-d,4);z.x=clamp(z.x+dx/d*m,X0+R,X0+FW-R);z.y=clamp(z.y+dy/d*m,Y0+R,Y0+FH-R);z.vx*=.5;z.vy*=.5}})}   // lateral: el rival no se para encima de quien saca
 latFoul(p){const S=this;S.latLock=null;S.latFoulN=(S.latFoulN||0)+1;S.clr();S.foulSc({},1-p.s,'SAQUE: DOBLE TOQUE')}   // el que sacó volvió a tocarla antes que otro: tiro libre indirecto para el rival (no hay gol directo de saque de banda: la pelota no puede entrar al arco en esta jugada)
 curl(tx,ty){const B=this.B,vx=tx-B.x,uy=Math.sign(H/2-B.y)||(rnd()<.5?1:-1),sg=Math.sign(vx*uy)||1;return sg*(.019+rnd()*.015)}   // tiro libre con efecto: sale abierto y la pelota se mete hacia el arco
 shotSp(){const S=this,sc=S.sc,B=S.B,{gx,dir}=S.geo(sc.side),gk=sc.gk,x=sc.x,sg=rnd()<.5?-1:1,fs=S.fs;B.own=null;const sgp=v=>v=='C'?0:(v=='L'?-1:1)*dir,ssg=sc.sd?sgp(sc.sd):0,dsg=sc.dd?sgp(sc.dd):0,pd=(sc.k=='pen'||sc.k=='fk')&&sc.sd&&sc.dd;
  if((sc.k=='pen'||pd)&&gk){sc.gyT=pd?H/2+(x=='s'?ssg*28:dsg*30):H/2+(x=='g'?-sg:sg)*(x=='o'?0:30);S.dive(gk,gx-dir*10,sc.gyT,13)}if(sc.wall)sc.wall.forEach(p=>p.jp=S.n);   // el arquero se tira
  if(x=='g'){sc.ph='g';sc.wait=null;B.free=true;const ty=pd?H/2+ssg*(ssg&&dsg==ssg?38:28):H/2+sg*(sc.k=='pen'?28:30+rnd()*8);S.markShot('g',gx+dir*18,ty);S.kick(gx+dir*18,ty,(sc.k=='pen'?8.6:8)*fs,null,sc.k=='fk'?S.curl(gx+dir*18,ty):0);if(gk&&sc.k=='fk'&&!pd){S.tg(gk,gx-dir*8,ty-Math.sign(ty-H/2)*16);gk.vmx=2.6}}
  else if(x=='s'){sc.ph='s';sc.wait=gk;const ty=clamp((sc.gyT!=null?sc.gyT:gk?gk.y:H/2)+(sc.k=='pen'||pd?0:sg*(16+rnd()*14)),GY0+8,GY1-8),tx=gx-dir*10;S.markShot('s',tx,ty);S.kick(tx,ty,7.2*fs,gk,sc.k=='fk'&&!pd?S.curl(tx,ty):0);   /* fase 1: con el lado decidido (pd) el tiro atajado va recto a la estirada; la curva al azar a veces lo cruzaba al otro lado del elegido */if(gk&&sc.k!='pen'&&!pd){S.tg(gk,tx,ty);gk.vmx=3.8}}
  else if(x=='w'){const w=sc.wall[Math.floor(sc.wall.length/2)]||sc.wall[0];sc.ph='w';sc.wait=w;S.markShot('w',w.x,w.y);S.kickAt(w,7.2*fs)}
  else{const ty=pd&&ssg?(ssg<0?GY0-17:GY1+17):rnd()<.5?GY0-17:GY1+17;sc.ph='o';sc.t2=S.n;sc.wait=null;S.markShot('o',gx,ty);S.kick(gx,ty,7.6*fs,null,sc.k=='fk'?S.curl(gx,ty):0);B.free=true}}
 script(){const S=this,sc=S.sc,B=S.B,ph=sc.ph;sc.t++;
  if(sc.t>(S.pso?1100:520)){S.endSc();B.free=false;if(!B.own)B.own=S.cerca();return}
  if(sc.shooter&&sc.shooter.off){const nw=S.near(S.P.filter(p=>p.s==sc.shooter.s&&!p.off&&p.k>0),B);S.endSc();if(nw){B.own=nw;nw.hold=0}return}   // el que iba a rematar fue expulsado: la jugada termina y sigue otro compañero
  if(sc.wait&&sc.wait.off){const nw=S.near(S.P.filter(p=>p.s==sc.wait.s&&!p.off&&p.k>0),B);if(nw)sc.wait=nw}
  sc.fr=B.own?0:(sc.fr||0)+1;if(sc.wait&&!B.own&&(dhyp(B.vx,B.vy)<.5||sc.fr>90)){if((sc.stk=(sc.stk||0)+1)>20||sc.fr>90){S.tg(sc.wait,B.x,B.y);sc.wait.vmx=3.4};if(sc.fr>90&&dist(sc.wait,B)<42){B.own=sc.wait;sc.wait.hold=0;B.recv=null;B.vx=B.vy=0;sc.fr=0}}else sc.stk=0;
  if(sc.k=='inc'){S.incStep();return}
  if(sc.k=='card'){S.cardStep();return}
  if(sc.k=='oob'){S.oobStep();return}
  if(sc.k=='gk'){S.gkClear(sc);if(ph=='set'){if(sc.t>=Math.round(42*S.rt(sc.side))&&S.reach(sc.gk,sc.tpos,14,42,60,sc)){sc.ph='wait';sc.tw=sc.t}}else if(ph=='wait'){if(sc.t-sc.tw>=Math.round(20*S.rt(sc.side)))S.gkKick()}else if(ph=='go'){if(B.own===sc.wait){S.endSc();S.build={s:sc.side,t:S.n+320};S.koS=sc.side;S.koUntil=S.n+110}else if(!B.own&&sc.t-sc.tk>80){B.own=sc.wait;sc.wait.hold=0;S.endSc()}}return}
  if(ph=='rec'){S.recStep();return}
  if(ph=='fc'){S.fcel(sc,S.n-sc.t2);if(sc.cdone){sc.e.fin=0;S.endSc()}return}
  if(ph=='og'){const og=sc.og,{gx,dir}=S.geo(sc.side);if(dist(B,og.dp)<R*1.7||S.n-sc.t2>130){B.own=null;B.recv=null;B.free=true;if(og.df){sc.ph='o';sc.t2=S.n;S.kick(gx+dir*30,og.df>0?GY1+62:GY0-62,5.4*S.fs,null,0)}else{const ty=H/2+(rnd()<.5?-1:1)*(16+rnd()*26);sc.ph='g';S.markShot('g',gx+dir*18,ty);S.kick(gx+dir*18,ty,5.6*S.fs,null,0);if(sc.gk){S.tg(sc.gk,gx-dir*8,ty-Math.sign(ty-H/2)*16);sc.gk.vmx=2.6}}}return}
  if(ph=='g'){if(!sc.in&&(B.x<X0-4||B.x>X0+FW+4)){sc.in=true;sc.t2=S.n;S.goalN++;if(S.onGoal)S.onGoal(sc.side,sc.e.n,sc.e)}if(sc.in&&!sc.rpd&&(sc.cdone||S.n-sc.t2>=370)&&!S.pso&&S.rbn&&S.P.length>=22&&S.rpOn!==false){sc.rpd=1;S.startReplay(sc);return}if(sc.in&&(sc.cdone||S.n-sc.t2>370)){if(S.pso){if(sc.e)sc.e.fin=0;S.endSc()}else S.kickoff(1-sc.side,true)}return}
  if(ph=='s'&&B.own===sc.gk&&!S.pso&&!sc.rbd){sc.rbd=1;if(sc.k=='att'&&!sc.e.cor&&rnd()<.22){const {dir}=S.geo(sc.side);B.own=null;B.recv=null;B.free=false;B.vx=-dir*(2.4+rnd()*1.6);B.vy=(rnd()<.5?-1:1)*(1.4+rnd()*2.2);sc.gk.cool=40;S.prev=sc.gk;S.rbN=(S.rbN||0)+1;S.endSc();return}}
  if(ph=='s'){if(B.own===sc.gk){if(S.pso){sc.sv=sc.sv||S.n;if(S.n-sc.sv==4)sc.gk.jp=S.n;if(S.n-sc.sv>75)S.endSc()}else S.endSc()}return}
  if(ph=='o'){if(sc.pp==1){const {gx,dir}=S.geo(sc.side);if(dir*(B.x-gx)>=-4){B.vx=-dir*Math.abs(B.vx)*.45;B.vy=B.vy*.35+(rnd()-.5)*2.4;B.x=gx-dir*6;sc.pp=2;sc.t3=S.n;S.postN=(S.postN||0)+1;if(S.onPost)S.onPost()}}else if(sc.pp==2){if(S.n-sc.t3>40){B.free=false;S.endSc()}return}if(!sc.in&&(B.x<X0-4||B.x>X0+FW+4)){sc.in=true;sc.t2=S.n}if(sc.in&&S.n-sc.t2>24){B.free=false;const sd=1-sc.side,hc=!!sc.e.cor,dfl=!!sc.df;S.endSc();if(!S.pso&&!hc){if(dfl){S.cornerN=(S.cornerN||0)+1;S.corSc({k:'cor',x:'c',t:sc.side},sc.side)}else S.gkSc(sd)}return}if(!sc.in&&S.n-sc.t2>150){B.own=sc.gk;B.free=false;S.endSc()}return}   // remate desviado: la pelota pasa la línea de fondo y es saque de arco
  if(ph=='w'||ph=='l'){if(B.own===sc.wait){const z=sc.wait,cl=sc.clrAfter;S.endSc();if(cl&&z&&!z.off){B.own=z;S.clearBall(z)}}return}
  if(ph=='adv'){const o=sc.shooter;if(B.own===o){const dd=S.near(S.P.filter(z=>z.s!==o.s&&!z.off&&z.k>0&&z.cool<=0),o);if(dd&&!(sc.jk>0)&&sc.e.x!='g'&&dist(dd,o)<R*2.2&&rnd()<.05*clamp(1+(S.sv(dd,'mar')-S.sv(o,'reg'))/90,.4,1.8)){S.endSc();S.won(dd,o);S.tackles=(S.tackles||0)+1;return}if(sc.jk>0){sc.jk--;if(sc.jk>0){o.vmx=4.4;return}o.tg=null}const u=sc.side?1-(o.x-X0)/FW:(o.x-X0)/FW;if((u>=.8&&S.shotOK(o,sc.side))||(sc.t-sc.tk>220&&u>=.68)){o.tg=null;sc.ph='c';sc.adv=2;S.finish()}else if(sc.t-sc.tk>140)o.vmx=3.6}else if(!B.own&&sc.t-sc.tk>40){B.own=o;o.hold=0}return}
  if(sc.k=='att'){if(sc.cr&&sc.e.pe&&!sc.e.rs&&sc.t%5==0&&sc.i==sc.ch.length-2&&B.own&&B.own===sc.wait&&B.own.hold>=3){if(S.canShoot(B.own,sc.side)&&rnd()<.75){sc.cr=0;sc.sw=1;sc.e.sw=1;sc.ch.pop();S.swN=(S.swN||0)+1}}   // tiene el arco a tiro y despejado: remata en vez de irse a la banda a tirar el centro
   const crR=!(sc.cr&&sc.i==sc.ch.length-2)||!sc.ws||!B.own||dist(B.own,sc.ws)<28||sc.t-sc.tk>150;if(B.own===sc.wait&&B.own.hold>=6&&crR){sc.i++;if(sc.i<sc.ch.length){sc.wait=sc.ch[sc.i];sc.tk=sc.t;if(sc.x=='f'&&sc.i==sc.ch.length-1){const df=S.P.filter(p=>p.s==1-sc.side&&!p.off&&p.k>0),lx=sc.side?Math.min(...df.map(p=>p.x)):Math.max(...df.map(p=>p.x));S.tg(sc.wait,lx+(sc.side?-1:1)*26,sc.wait.y);sc.wait.vmx=3.2}S.socScene(sc,B.own);if(sc.cr&&sc.i==sc.ch.length-2&&sc.i>0)S.crSet(sc);if(sc.cr&&sc.i==sc.ch.length-1){if(sc.e.pe&&!sc.e.rs)S.rsv(sc,sc.wait);S.cross(B.own,sc.wait)}else{const w2=sc.wait,dd=dist(w2,B),dr=sc.side?-1:1,bk=dr*(w2.x-B.x)<10;S.kickAt(w2,S.psp(dd),bk?.15:(w2.l==3&&dr*(w2.x-B.x)>60&&dd>90)?1.5:undefined);if(bk){S.tg(w2,w2.x,w2.y);w2.vmx=Math.min(w2.vmx||9,2.2)}}}else S.finish()}   // pase atrás/al costado: el receptor no sigue de largo, espera la pelota
   else if(!B.own&&sc.t-sc.tk>70){if(!sc.re&&dist(sc.wait,B)>R*2.2){sc.re=1;sc.tk=sc.t-38;S.kickAt(sc.wait,clamp(dist(sc.wait,B)/22,5,8)*S.fs)}else{B.own=sc.wait;sc.wait.hold=0}}}   // si el pase se frenó antes de llegar, se vuelve a tocar hacia el receptor (no se le entrega de golpe)
  else if(sc.k=='fk'||sc.k=='pen'){const T=sc.k=='fk'?[95,36,8]:[95,42,8];
   if(ph=='set'){if(sc.t>=T[0]&&S.reach(sc.taker,sc.tpos,12,T[0],90,sc)&&(!sc.gw||S.reach(sc.gw,sc.gwp,14,T[0],260,sc))){sc.ph='wait';sc.tw=sc.t;S.fx={n:S.n,x:sc.ba.x,y:sc.ba.y};if(sc.wt)sc.wall.forEach((p,j)=>{if(dist(p,sc.wt[j])<30){p.x=sc.wt[j].x;p.y=sc.wt[j].y;p.vx=p.vy=0}})}}
   else if(ph=='wait'){if((sc.k=='pen'||sc.e&&sc.e.ask)&&sc.x==null&&sc.t-sc.tw>=T[1]){sc.t--;if((sc.hw=(sc.hw||0)+1)>3000){S.endSc();B.free=false;if(!B.own)B.own=S.cerca()}}else if(sc.t-sc.tw>=T[1]){sc.ph='run';sc.tr=sc.t;S.tg(sc.taker,sc.ba.x,sc.ba.y);if(sc.decoy)S.tg(sc.decoy,sc.ba.x+sc.u.x*50,sc.ba.y+sc.u.y*50)}}
   else if(ph=='run'){if(sc.t-sc.tr>=T[2]&&S.reach(sc.taker,sc.ba,R+4,sc.tr,45,sc))S.shotSp()}}
  else if(sc.k=='lat'){
   if(ph=='set'||ph=='hold')S.latClear(sc);
   if(ph=='set'){if(sc.t>=Math.round(40*S.rt(sc.side))&&!sc.rt&&S.reach(sc.taker,sc.tpos,8,40,150,sc)){sc.ph='hold';sc.th=sc.t;B.own=sc.taker;sc.taker.hold=0;{const t0=sc.opts[0]||sc.taker;sc.taker.hd=datan2(sc.taker.fy||0,sc.taker.fx||1);sc.fa=datan2(t0.y-sc.taker.y,t0.x-sc.taker.x)}}}
   else if(ph=='hold'){if(sc.t-sc.th>=Math.round(30*S.rt(sc.side))){sc.ph='lt';sc.wait=sc.opts[0]||sc.taker;sc.tk=sc.t;S.latLock={p:sc.taker};S.prev=sc.taker;sc.taker.cool=14;B.own=null;S.crossT=S.n;{const dd=dist(sc.wait,B),v=(2.1+.015*dd)*S.fs;S.crossD=dd/(v*S.vs);S.kickAt(sc.wait,v,.12)}}}
   else if(ph=='lt'){if(B.own===sc.wait){if(sc.wait===sc.taker)S.latFoul(sc.taker);else{S.latLock=null;S.endSc()}}else if(!B.own&&sc.t-sc.tk>70){B.own=sc.wait;sc.wait.hold=0}}}
  else if(sc.k=='cor'){
   if(ph=='set'){if(sc.t>=Math.round(90*S.rt(sc.side))&&S.reach(sc.taker,sc.tpos,16,90,90,sc)){sc.ph='wait';sc.tw=sc.t;S.fx={n:S.n,x:B.x,y:B.y}}}
   else if(ph=='wait'){if(sc.e&&sc.e.ask&&sc.x==null){sc.t--;if((sc.hw=(sc.hw||0)+1)>3000){sc.e.ask=0;sc.x='c'}return}if(sc.cc&&!sc.cd2)S.spApply(sc);{const g=S.geo(sc.side),a=datan2(H/2-sc.taker.y,(g.gx-g.dir*60)-sc.taker.x);sc.taker.fx=dcos(a);sc.taker.fy=dsin(a);sc.taker.hd=a}if(sc.t-sc.tw>=(sc.quick?10:Math.round(40*S.rt(sc.side)))){if(sc.sh){sc.ph='sh';sc.wait=sc.sh;sc.tk=sc.t;if(sc.build)S.kickAt(sc.sh,(2.1+.015*dist(sc.sh,B))*S.fs,.12);else S.kickAt(sc.sh,3.8*S.fs)}else{const tk=sc.taker,g=S.geo(sc.side),ux=tk.x-(g.gx-g.dir*60),uy=tk.y-H/2,ul=dhyp(ux,uy)||1;sc.bk={x:clamp(tk.x+ux/ul*34,10,W-10),y:clamp(tk.y+uy/ul*34,10,H-10)};sc.ph='ru';sc.tru=sc.t;sc.rst=sc.quick?1:0;sc.tr2=sc.t}}}
   else if(ph=='ru'){const tk=sc.taker;if(!sc.rst){S.tg(tk,sc.bk.x,sc.bk.y);tk.vmx=1.6;if(dist(tk,sc.bk)<5||sc.t-sc.tru>45){sc.rst=1;sc.tr2=sc.t}}else{S.tg(tk,B.x,B.y);tk.vmx=2.7;if(dist(tk,B)<R+BR+5||sc.t-sc.tr2>70){tk.tg=null;S.cornerCross()}}}
   else if(ph=='sh'){if(B.own===sc.sh){if(sc.build){S.poss=sc.side;S.endSc();return}if(!sc.th){sc.th=sc.t;{const V=['ret','adv','cx'].concat(sc.sh2?['comb']:[]);sc.vr=(sc.cc=='S'||sc.cc=='P')?V[Math.floor(rnd()*V.length)]:'cx';if(sc.vr!='cx'&&sc.x!='l')sc.label=(sc.cc=='S'?'CÓRNER CORTO':'JUGADA PREPARADA')+' · '+{ret:'DEVOLUCIÓN',adv:'AVANCE',comb:'COMBINACIÓN'}[sc.vr]}}const d=sc.t-sc.th,{gx,dir}=S.geo(sc.side);
    if(sc.x=='l'){if(d>=14){const o=S.P.filter(p=>p.s!==sc.side&&!p.off&&p.k>0).sort((a,b)=>dist(a,B)-dist(b,B))[0];if(o){B.own=o;B.recv=null;o.hold=0;S.poss=o.s;S.prev=o}S.endSc()}}
    else if(sc.vr=='ret'){if(d>=18){sc.ph='rt';sc.wait=sc.taker;sc.tk=sc.t;S.kickAt(sc.taker,3.6*S.fs)}}
    else if(sc.vr=='comb'){if(d>=14&&!sc.c2){sc.c2=1;sc.ph='sh2';sc.wait=sc.sh2;sc.tk=sc.t;S.kickAt(sc.sh2,3.8*S.fs)}}
    else if(sc.vr=='adv'){if(!sc.ad){sc.ad=1;S.tg(sc.sh,gx-dir*125,H/2+(sc.sh.y<H/2?-62:62));sc.sh.vmx=2.4}if(d>=46){sc.sh.tg=null;S.cornerCross()}}
    else if(d>=26)S.cornerCross()}else if(!B.own&&sc.t-sc.tk>70){B.own=sc.sh;sc.sh.hold=0}}
   else if(ph=='sh2'){if(B.own===sc.sh2){if(!sc.th3)sc.th3=sc.t;if(sc.t-sc.th3>=16)S.cornerCross()}else if(!B.own&&sc.t-sc.tk>70){B.own=sc.sh2;sc.sh2.hold=0}}
   else if(ph=='rt'){if(B.own===sc.taker){if(!sc.th2)sc.th2=sc.t;if(sc.t-sc.th2>=14)S.cornerCross()}else if(!B.own&&sc.t-sc.tk>70){B.own=sc.taker;sc.taker.hold=0}}
   else if(ph=='cx'){if(B.own===sc.tgt){const{gx,dir}=S.geo(sc.side);if(sc.x=='g'){sc.ph='g';sc.wait=null;B.free=true;B.own=null;const ty2=H/2+(rnd()-.5)*50;S.markShot('g',gx+dir*18,ty2);S.kick(gx+dir*18,ty2,8*S.fs,null,0)}else{   // duelo de cabeza: gana el defensor (despeje), el atacante cabecea al arco sin puntería, o queda una segunda pelota
     const dn=S.P.filter(p=>p.s!==sc.side&&!p.off&&p.k>0).sort((a,b)=>dist(a,B)-dist(b,B))[0],r=rnd();B.own=null;B.free=true;
     [sc.tgt,dn].forEach(p=>{if(p){p.jp=S.n;p.fx=B.x-p.x;p.fy=B.y-p.y;p.hd=datan2(p.fy,p.fx)}});
     if(r<.45){S.poss=1-sc.side;S.kick(gx-dir*(230+rnd()*90),H/2+(rnd()<.5?-1:1)*(100+rnd()*70),7.2*S.fs,null,0)}
     else if(r<.75)S.kick(gx+dir*30,H/2+(rnd()<.5?-1:1)*(80+rnd()*50),8*S.fs,null,0);
     else S.kick(gx-dir*(150+rnd()*40),H/2+(rnd()-.5)*160,3.6*S.fs,null,0);
     S.endSc()}}
    else if(!B.own&&sc.t-sc.tk>70){B.own=sc.tgt;sc.tgt.hold=0}}}}
 holds(id){const S=this,m=e=>!!e&&(e.id==id||(e.cor&&e.cor.id==id));return m(S.sc&&S.sc.e)||(S.q||[]).some(it=>m(it.e))||m(S.pre&&S.pre.e)}
 step(){const S=this,B=S.B,P=S.P;S.n++;if(!P.length)return;if(S.endScene){S.endWalkStep();return}if(S.frozen)return;if(S.auto){S.clockStep();if(S.onAttack)S.attackCheck()}if(S.gq&&S.gq.length&&P.length>=22)S.q.push(S.gq.shift());S.walkStep();S.headTick();if(S.rp){S.rpStep();return}S.recF();if(S.sc&&S.sc.rt)S.rollStep();if(S.ko&&S.n>=S.ko.t){const o=S.ko.o;S.ko=null;S.clr();o.x=W/2+(o.s?14:-14);o.y=H/2;o.cool=0;B.own=o;S.poss=o.s;o.hold=0;o.wait=24;S.koP=o}if(S.pso&&!S.sc&&!S.q.length)return;   // tanda de penales: entre un penal y otro la cancha queda quieta
 
  if(S.pre&&!S.sc&&((B.own&&!S.pre.lead)||S.n-S.pre.t>(S.pre.lead?320:150))&&B.x>X0+2&&B.x<X0+FW-2&&B.y>Y0+2&&B.y<Y0+FH-2){const q=S.pre;S.pre=null;if(q.e&&(q.e.x=='g'||q.e.ask)&&!q.lat)S.corSc(q.e,q.as)}   // si la pelota la agarra alguien o se frena dentro de la cancha, no hay córner ni lateral
  if(S.pre&&!S.sc&&S.pre.tx!=null&&(!B.own||S.pre.lead)&&dhyp(B.vx,B.vy)<S.pre.v*.7){if(B.own){B.own=null;B.free=true}const q=S.pre,dx=q.tx-B.x,dy=q.ty-B.y,d=dhyp(dx,dy)||1;B.vx=dx/d*q.v;B.vy=dy/d*q.v}   // la pelota que va a salir no se frena en la cancha
  if(S.pre&&!S.sc&&S.n-S.pre.t>(S.pre.lead?320:150)){const p=S.pre;S.pre=null;if(p.lat)S.latSc(p.e,p.as);else S.corSc(p.e,p.as)}if(!S.sc){if(S.gap>0)S.gap--;else if(S.q.length&&!S.pre&&!S.ko&&!S.koP&&S.n>=(S.koUntil||0)+40)S.begin()}
  if(S.sc&&S.sc.k=='foul'){const sc=S.sc,away=p=>{const a=datan2(p.y-B.y,p.x-B.x);return{x:clamp(B.x+dcos(a)*66,X0+R,X0+FW-R),y:clamp(B.y+dsin(a)*66,Y0+R,Y0+FH-R)}};P.forEach(p=>{if(p.s!==sc.side&&!p.off&&p.k>0&&dist(p,B)<62){const q=away(p);S.tg(p,q.x,q.y);p.vmx=3.4}});   // la barrera del rival respeta la distancia: se aleja de la pelota mientras se prepara el saque
   if(++sc.t>=Math.round(30*S.rt(sc.side))){const{dir}=S.geo(sc.side),c=S.near(P.filter(p=>p.s==sc.side&&!p.off&&p.k>0),B);if(c){c.x=clamp(B.x-dir*14,X0+R,X0+FW-R);c.y=B.y;B.own=c;c.hold=0;c.wait=18}P.forEach(p=>{if(p.s!==sc.side&&!p.off&&p.k>0&&dist(p,B)<58){const q=away(p);p.x=q.x;p.y=q.y;p.vx=p.vy=0;p.tg=null}});S.rsT=S.n+50;S.rsS=1-sc.side;S.endSc()}return}
  S.keepClear();S.P.forEach(p=>{if(!Number.isFinite(p.x+p.y+p.vx+p.vy)){p.x=X0+FW/2;p.y=Y0+FH/2;p.vx=p.vy=0;p.tg=null;p.sld=null;p.sl=0}});if(!Number.isFinite(B.x+B.y+B.vx+B.vy)){B.x=X0+FW/2;B.y=Y0+FH/2;B.vx=B.vy=0;B.own=null;B.recv=null}S.P.forEach(p=>{if(p.sld){const q=(S.n-p.sld.n)/p.sld.dur;if(!(q<1))p.sld=null;else{const v=3.4*(1-q)*(1-q);p.x=clamp(p.x+p.sld.fx*v,X0+R,X0+FW-R);p.y=clamp(p.y+p.sld.fy*v,Y0+R,Y0+FH-R)}}});if(S.sc)S.script();if(S.sc&&S.sc.ph=='g'&&S.sc.in){S.celeb(S.sc);return}S.lift=(S.sc&&S.sc.k=='lat'&&B.own===S.sc.taker)?9:0;if(S.n%1200==0&&!S.sc)S.swapRoles();if(S.n%720==0)S.fbSide=[Math.round(rnd()),Math.round(rnd())];if(S.n%20==0)S.assignMarks();if(S.n%6==0)S.calcSup();if(S.refs)S.stepRefs();
  const bnx=(B.x-X0)/FW,bny=(B.y-Y0)/FH,near=[null,null],nd=[1e9,1e9],near2=[null,null],nd2=[1e9,1e9];
  P.forEach(p=>{if(p.off||p.k==0)return;const d=dist(p,B);if(d<nd[p.s]){nd2[p.s]=nd[p.s];near2[p.s]=near[p.s];nd[p.s]=d;near[p.s]=p}else if(d<nd2[p.s]){nd2[p.s]=d;near2[p.s]=p}});
  const LL=[0,1].map(s=>{const o=P.filter(z=>z.s!==s&&!z.off&&z.k>0);return o.length?(s?Math.min(...o.map(z=>z.x)):Math.max(...o.map(z=>z.x))):null});
  {const cp=S.poss;if(cp!=null&&S.pp!==cp){if(S.pp!=null&&!S.sc&&!S.rp){const ls=1-cp,st=S.T[ls][0],pr=P.filter(q=>q.s===ls&&!q.off&&q.k>0).sort((a,b)=>dist(a,B)-dist(b,B)).slice(0,[1,2,3][st]);S.trs={s:cp,t:S.n,pr};S.trN=(S.trN||0)+1}S.pp=cp}}   // transición: al perder o recuperar la pelota cada uno pasa a su función
  S.offL=null;{const bo=B.own;if(bo&&bo.k>0&&!S.pso&&(!S.sc||(S.sc.k=='att'&&S.sc.x!='f'))){const as=bo.s,xs=P.filter(z=>z.s!==as&&!z.off).map(z=>as?W-z.x:z.x).sort((a,b)=>b-a),l=Math.max(xs.length>1?xs[1]:xs.length?xs[0]:W/2,as?W-B.x:B.x,W/2);S.offL={as,l}}}   // línea de fuera de juego: el atacante sin pelota no se queda más allá del penúltimo rival
  P.forEach(p=>{if(p.off)return;if(p.dv){const d=p.dv,q=(S.n-d.n)/d.dur;if(q>=1){p.x=d.tx;p.y=d.ty;if(S.n-d.n>d.dur+30){p.dv=null}}else{const e=q*q*(3-2*q);p.x=d.sx+(d.tx-d.sx)*e;p.y=d.sy+(d.ty-d.sy)*e}p.vx=p.vy=0;return}if(p.swpT&&S.n>=p.swpT){p.hy=p.hy0;p.swpT=0;p.wide=p.l>=2&&Math.abs(p.hy0-.5)>.22}let tx,ty,vm=p.l==0?1.5:1.9;const tt=S.T[p.s];
   if(p.k==0){const gx0=p.s?X0+FW:X0,dgx=p.s?-1:1,bd=Math.abs(B.x-gx0),rival=B.own&&B.own.s!==p.s,adv=(rival?clamp((230-bd)*.2,0,34):clamp((200-bd)*.1,0,16))*[.7,1,1.2][tt[0]]+(!rival&&tt[0]==2&&bd>.45*FW?30:0);   // achica hasta el borde del área
     tx=gx0+dgx*(14+adv);const side=clamp((B.y-H/2)/(bd*.5+70),-1,1);ty=H/2+side*(rival?42:30)+dsin(S.n/20+p.s*2)*6;vm=2.2+S.sv(p,'ref')/400;   // tapa el palo del lado de la pelota y nunca está quieto
     if(B.own===p){tx=gx0+dgx*30;ty=H/2+dsin(S.n/30)*14;vm=1.2}
     else if((tt[3]||0)==0&&B.own&&B.own.s===p.s&&B.own.k>0&&Math.abs(B.x-gx0)<.42*FW&&!S.sc){tx=gx0+dgx*(46+Math.min(20,bd*.05));ty=H/2+clamp((H/2-B.y)*.5,-34,34);vm=1.9}   // jugando desde abajo: el arquero es un jugador más y ofrece un ángulo de pase
     else if(!B.own&&!S.sc&&bd<130&&Math.abs(B.y-H/2)<110&&dist(p,B)<150&&dist(p,B)*1.4<nd[1-p.s]){tx=gx0+dgx*Math.min(bd,70);ty=clamp(B.y,GY0-30,GY1+30);vm=3}}   // sale a cortar solo si la pelota está cerca del área y llega primero; nunca se aleja más de ~100 px del arco (antes dejaba el arco vacío)   // sale a cortar balones largos y pases al vacío
   else{const att=S.poss==p.s,bu=p.s?1-bnx:bnx,wl=[0,.6,.78,.9][p.l],adv=[.7,1,1.35][tt[0]];
    let ux=att?p.hx+wl*(bu*(((tt[3]||0)==0)?.72:((tt[3]||0)==2?.82:.55))*adv-.08):p.hx+wl*(bu-.55)*.35+wl*(([-.09,0,.09][tt[1]])-(tt[0]==0?.05:0));ux=clamp(ux+wl*((tt[0]==2?.035:0)+(tt[0]==1&&p.l==2&&!p.piv?.05*dsin(S.n/170+p.k):0))+wl*(S.mode(p.s)=='protect'?-.07:S.mode(p.s)=='chase'?.06:0),.05,p.l==3?.93:.85);
    let uy=clamp(p.hy+(bny-p.hy)*(att?.16:.16*[.85,1.15,1.4][tt[1]])*Math.min(1,wl+.25),.05,.95);if(att&&tt[2]&&p.l>=2)uy=clamp(uy+(p.hy<.5?-1:1)*.16,.06,.94);
    if(p.wide||p.fb){const sd=p.hy0<.5?-1:1,sameSide=(bny<.5)==(p.hy0<.5);uy=clamp(p.hy0+sd*(att?(sameSide?.1:0):(sameSide?.02:-.04)),.07,.93)}
    if(!att&&B.own&&B.own.s!==p.s&&bu<.45){if(p.l==1)ux=Math.min(ux,Math.max(.08,bu-.01));if(p.l<=2&&!p.wide&&!p.fb)uy=clamp(uy+(.5+(bny-.5)*.55-uy)*.32*(bu<.3?1.2:.8),.06,.94)}   // zona peligrosa: los centrales no se pasan de la pelota y cierran el centro
    {const rr=p.rr,st=tt[0],o=B.own&&B.own.s===p.s,fr=(a,b,c)=>st==0?a:st==1?b:c,sd=p.hy0<.5?-1:1,pl=(bny-.5),free=(a)=>dsin(S.n/(150+p.k*9)+p.k*1.9)*a;
     if(rr=='L'){if(att){ux=Math.min(ux+fr(-.03,.0,.08)*wl,fr(.45,.55,.7));if(!o||B.own===p)ux+=0;if(st==2||(st==1&&(p.hy0<.5)==(S.fbSide[p.s]==0)))uy=clamp(p.hy0+sd*.07,.06,.94)}else{ux-=fr(.04,.0,-.02)*wl;uy=clamp(uy+(bny-uy)*fr(.28,.18,.1),.06,.94)}}
     else if(rr=='D'){ux+=att?fr(-.03,.0,.05)*wl:fr(-.03,0,.02)*wl;ux=Math.min(ux,fr(.36,.44,.53))}
     else if(rr=='X'){ux=att?Math.min(ux+fr(-.02,0,.03),Math.max(p.hx-.05,bu-.1)):Math.min(ux,Math.max(p.hx-.08,bu-.03));uy=clamp(uy+(bny-uy)*(att?.18:.35),.2,.8)}
     else if(rr=='C'){ux+=att?fr(-.02,.01,.05):fr(-.03,0,.01);uy=clamp(uy+pl*.25+free(.04),.15,.85)}
     else if(rr=='M'){if(att){ux+=fr(-.02,.02,.07);uy=clamp(p.hy0+sd*(fr(0,.04,.08)),.06,.94)}else{ux-=fr(.07,.02,0);uy=clamp(p.hy0+(bny-p.hy0)*fr(.35,.2,.1),.06,.94)}}
     else if(rr=='E'){if(att){ux+=fr(-.02,.02,.06);uy=clamp(p.hy0+(.5-p.hy0)*(bu>.55?fr(.1,.28,.36):.08),.08,.92)}else{ux-=fr(.12,.05,.0);uy=clamp(p.hy0+(bny-p.hy0)*fr(.35,.2,.1),.08,.92)}}
     else if(rr=='O'){if(att){ux=Math.max(ux,Math.min(.8,bu+fr(.0,.05,.1)));uy=clamp(.5+pl*.35+sd*.06+free(.06),.2,.8)}else{ux-=fr(.1,.05,.01);uy=clamp(uy+(bny-uy)*.3,.2,.8)}}
     else if(rr=='S'){if(att){ux=bu<.55?Math.max(ux,bu+fr(-.02,.02,.05)):ux+fr(0,.02,.04);uy=clamp(.5+pl*.3+(sd*.1)+free(.07),.2,.8)}else{ux-=fr(.1,.04,0);uy=clamp(.5+pl*.2,.25,.75)}}
     else if(rr=='9'){if(att){ux+=fr(-.01,.01,.03);uy=clamp(uy+free(.05),.2,.8)}else{ux-=fr(.03,.01,0)}}
     ux=clamp(ux,.05,p.l==3?.93:.88)}
    tx=X0+(p.s?1-ux:ux)*FW;ty=Y0+uy*FH;const ax=tx,ay=ty;p.zax=ax;p.zay=ay;
    if(S.counter&&S.counter.s===p.s&&S.n<S.counter.t&&att&&p.l>=2&&B.own!==p){const u2=p.wide?.82:.76;tx=X0+(p.s?1-u2:u2)*FW;if(p.wide)ty=Y0+(p.hy<.5?.1:.9)*FH;vm=2.6}
    if(att&&p.fb&&tt[0]>0&&(tt[0]==2||((p.hy0<.5)==(S.fbSide[p.s]==0)))&&bu>.5&&B.own!==p&&!p.tg){tx=X0+(p.s?1-.74:.74)*FW;ty=Y0+(p.hy<.5?.07:.93)*FH;vm=2.4}   // lateral llegador: sube por la banda hasta el fondo
    const og=p.s?1:-1;   // sentido hacia su propio arco
    if(!att&&!p.tg&&B.own!==p){const mk=S.mkm[p.s].get(p),car=B.own&&B.own.s!==p.s?B.own:B;   // cada marcador con su par: se para en la línea de pase entre el rival y la pelota
     const man=(tt[4]||0)==1;
     if(mk&&man){const fat=1-clamp((S.ctx.min-60)/30,0,1)*.12,kk=.07*clamp(.6+S.sv(p,'ant')/100,.8,1.5);   // al hombre: pegado a su par, del lado de su arco, aunque se vaya lejos; se cansa con los minutos
      if(B.recv===mk&&dist(mk,B)<150){tx=mk.x+(B.x-mk.x)*.32;ty=mk.y+(B.y-mk.y)*.32}else{tx=mk.x+(car.x-mk.x)*kk+og*18;ty=mk.y+(car.y-mk.y)*kk}
      vm=(dist(mk,p)>60?2.6:2.3)*fat}
     else if(mk&&bu<.8&&dhyp((mk.x-ax)*.8,(mk.y-ay)*1.25)<(p.l==1?(p.fb?120:107):133)){const kk=.14*clamp(.6+S.sv(p,'ant')/100,.8,1.5),ly=mk.y+(car.y-mk.y)*kk;tx=mk.x+(car.x-mk.x)*kk+og*(p.l==1?16:10);ty=ly*.6+ty*.4;vm=2.2}   // zonal: toma al que entra en su parcela
     if(!man&&p.dub>S.n){tx=ax;ty=ay;vm=1.2}}
    if(p.piv&&B.own!==p&&!p.tg){   // el 5: se ofrece en la salida, tapa delante de los centrales y presiona
     if(S.build&&S.build.s===p.s){tx=X0+(p.s?1-.24:.24)*FW;ty=H/2+clamp((B.y-H/2)*.2,-30,30);vm=2.2}
     else if(!att){tx=X0+(p.s?1-.31:.31)*FW;ty=Y0+clamp(bny,.25,.75)*FH;vm=2.2}
     else{const ux2=clamp(bu-.2,.34,.62);tx=X0+(p.s?1-ux2:ux2)*FW;ty=Y0+(bny*.5+.25)*FH;vm=1.9}}
    if(S.build&&S.build.s===p.s&&(tt[3]||0)==0&&p.l==1&&!p.fb&&!p.tg&&B.own!==p&&bu<.3&&B.own&&B.own.s===p.s&&B.own.l<=1){const sb=(B.y<H/2)===(p.hy0<.5),ux3=sb?.185:.105;tx=X0+(p.s?1-ux3:ux3)*FW;ty=Y0+(p.hy0<.5?.3:.7)*FH;vm=2.2}   // salida desde abajo: los centrales abiertos al lado del arquero
    if(S.build&&S.build.s===p.s&&(tt[3]||0)==0&&p.fb&&!p.tg&&B.own!==p&&B.own&&B.own.s===p.s&&B.own.l<=1&&bu<.3){const sb=(B.y<H/2)===(p.hy0<.5),ux3=sb?.31:.22;tx=X0+(p.s?1-ux3:ux3)*FW;ty=Y0+(p.hy0<.5?.12:.88)*FH;vm=2.2}
    if(S.build&&S.build.s===p.s&&(tt[3]||0)==1&&!p.tg&&B.own!==p&&bu<.4&&B.own&&B.own.s===p.s&&B.own.l<=1){   // al centro: se agrupan cerca del arquero; un volante se retrasa a ofrecer línea y el otro fija al rival; los laterales se abren
     if(p.l==2&&!p.piv&&!p.wide){const dm=S.P.filter(q=>q.s===p.s&&!q.off&&q.l==2&&!q.piv&&!q.wide).sort((a,b)=>dist(a,B)-dist(b,B))[0];if(p===dm){tx=X0+(p.s?1-.25:.25)*FW;ty=H/2+clamp((B.y-H/2)*.35,-60,60);vm=2.3}else{tx=X0+(p.s?1-.4:.4)*FW;ty=H/2+(p.hy0-.5)*160;vm=2}}
     else if(p.fb){tx=X0+(p.s?1-.3:.3)*FW;ty=Y0+(p.hy0<.5?.1:.9)*FH;vm=2.2}}
    if(att&&B.own&&B.own!==p&&B.own.s===p.s&&(p.l==3||p.wide||p.rr=='O'||(p.rr=='C'&&tt[0]==2))&&!p.tg&&LL[p.s]!=null){
     if(p.runUntil>S.n){tx=LL[p.s]+(p.s?-1:1)*38;ty=Y0+Math.max(.1,Math.min(.9,p.hy+(.5-p.hy)*.25))*FH;vm=3.15;S.run={p,t:p.runUntil}}      // pica al vacío, a la espalda de la defensa
     else if(S.n>(p.runCool||0)&&B.own.hold>6&&rnd()<.02*(.55+S.sv(p,'des')/110)&&(p.s?p.x>LL[1]+10:p.x<LL[0]-10)&&dist(B.own,p)>60){p.runUntil=S.n+55;p.runCool=S.n+170;S.runN=(S.runN||0)+1}}
    if(att&&B.own&&B.own!==p&&B.own.s===p.s&&!p.tg&&!(p.runUntil>S.n)&&S.sup&&S.sup[p.s]&&S.sup[p.s].has(p)){const q=S.supPoint(B.own,p,tx,ty);if(q){tx=q.x;ty=q.y;vm=2.2;p.sp=1}}else p.sp=0
    if(B.own===p){if(S.koP===p){tx=p.x+p.fx*2;ty=p.y+p.fy*2;vm=.05;p.fr=false}else{const blk=P.some(z=>z.s!==p.s&&!z.off&&z.k>0&&Math.abs(z.y-p.y)<48&&(p.s?-1:1)*(z.x-p.x)>0&&(p.s?-1:1)*(z.x-p.x)<92);if(blk){const ow3=(p.s?X0+FW-p.x:p.x-X0)<FW*.4&&p.l<=1&&p.k>0;tx=p.x+(ow3?(p.s?-1:1)*18:p.fx*10);ty=p.y+(p.y<H/2?1:-1)*(ow3?36:28);vm=ow3?1.9:1.5}else{const sp0=(p.s?-1:1);p.fr=p.k>0&&p.l>=1&&bu<.72&&S.mode(p.s)=='normal'&&!P.some(z=>z.s!==p.s&&!z.off&&sp0*(z.x-p.x)>-6&&dist(z,p)<115&&Math.abs(z.y-p.y)<62);if(p.hold<=1)p.ex=0;tx=p.x+p.fx*22;ty=p.y+p.fy*22;vm=(p.fr?1.9:1.4)*(1+.1*dsin(S.n/13+p.k))*(p.pz>S.n?.35:1)*(p.spr>S.n?1.8:1);if(p.spr>S.n){tx=p.x+p.fx*42;ty=p.y+p.fy*42}}}   // juega para el costado si lo marcan, sin salir corriendo
     if(S.mode(p.s)=='protect'&&bu>.55){tx=X0+(p.s?.05:.95)*FW;ty=p.y<H/2?Y0+36:Y0+FH-36;vm=1.5}}   // si va ganando, conduce al córner y aguanta
    else if(B.recv===p||(S.sc&&S.sc.wait===p)){tx=B.x+B.vx*10;ty=B.y+B.vy*10;vm=3}
    else if(S.runner&&S.runner.p===p&&S.n<S.runner.t&&B.own&&B.own.s===p.s){const o=B.own,d=p.s?-1:1;if(S.runner.ov){tx=clamp(o.x+d*105,X0,X0+FW);ty=p.y<H/2?Y0+26:Y0+FH-26;vm=Math.max(vm||0,2.9)}else{tx=clamp(o.x+d*80,X0,X0+FW);ty=o.y+(H/2-o.y)*.3+(p.y<o.y?-25:25)}}
    else if(near[p.s]===p&&(!B.own||B.own.s!==p.s)){if(B.own&&B.own.s!==p.s&&nd[p.s]>[150,230,340][tt[1]]){}   // lejos: no sale al choque, cuida su posición
     else if(S.n<(S.rsT||0)&&p.s===S.rsS&&dist(p,B)<110){tx=p.x;ty=p.y;vm=0}   // sin presión inmediata en el saque
     else if(p.yel&&B.own){tx=B.x+(p.s?1:-1)*30;ty=B.y;vm=2}else{tx=B.x+B.vx*6;ty=B.y+B.vy*6;vm=2.4;if(B.own&&B.own.s!==p.s&&(!S.sc||S.sc.k=='att')){const o=B.own,gxp=p.s?X0+FW:X0,ux=gxp-o.x,uy=H/2-o.y,ul=dhyp(ux,uy)||1,dk=R*2.15;tx=o.x+ux/ul*dk;ty=o.y+uy/ul*dk*.8+(o.vy||0)*3;const dp=dist(p,{x:tx,y:ty});vm=dp>70?2.6:dp>26?2.0:1.2;p.jk=1}}}
    else if(near2[p.s]===p&&B.own&&B.own.s!==p.s&&bu<[.3,.55,.75][tt[1]]){if(tt[1]==2&&dist(p,B)<230){tx=B.x+(p.s?1:-1)*58;ty=B.y+(p.y<B.y?-1:1)*40;vm=2.7}else{tx=(B.x+(p.s?X0+FW:X0))/2;ty=B.y;vm=2.1}}   // segundo marcador: cubre
    else if(att&&B.own&&B.own!==p&&p.l>=2)tx+=(p.s?-1:1)*30
    if(!att&&!p.tg&&B.own&&B.own.s!==p.s&&near[p.s]!==p&&!((tt[4]||0)==1&&S.mkm[p.s].get(p))){const cx=tx-B.own.x,cy=ty-B.own.y,cd=dhyp(cx,cy)||1;if(cd<130){tx=B.own.x+cx/cd*130;ty=B.own.y+cy/cd*130}}
    {const prs=near[p.s]===p&&(!B.own||B.own.s!==p.s),exm=B.own===p||B.recv===p||(S.sc&&S.sc.wait===p)||prs||p.runUntil>S.n||p.sp;
     if(!exm&&!p.tg){const mf=(!att&&S.mkm[p.s].get(p))?((tt[4]||0)==1?3.6:.85):1,rx=mf*(p.fb?85:p.piv?70:p.l==1?46:p.l==2?92:p.l==3?105:100)*(att?1.3:1)*(S.counter&&S.counter.s===p.s&&S.n<S.counter.t?1.6:1),ry=mf*((p.l==1&&!p.fb)?52:p.l==3?66:p.fb?48:p.piv?52:p.wide?52:58);tx=clamp(tx,ax-rx,ax+rx);ty=clamp(ty,ay-ry,ay+ry)}}}   // cada uno cumple su tarea sin alejarse de su posición: centrales cortos, laterales por la banda, volantes en su zona, delanteros arriba   // solo uno presiona: los demás cuidan su posición sin amontonarse sobre el que la tiene
   if(!p.tg&&p.k>0&&B.own!==p&&B.recv!==p&&!(S.sc&&S.sc.wait===p)&&!(near[p.s]===p&&(!B.own||B.own.s!==p.s))){for(const q of P){if(q===p||q.s!==p.s||q.off||q.k==0)continue;const qx=tx-q.x,qy=ty-q.y,qd=dhyp(qx,qy),lm=q.l>=2&&p.l>=2?68:q.l==p.l?58:48;if(qd<lm&&qd>.01){const k=(lm-qd)*.9/qd;tx+=qx*k;ty+=qy*k}else if(qd<=.01){tx+=6}}tx=clamp(tx,X0+R,X0+FW-R);ty=clamp(ty,Y0+R,Y0+FH-R)}
   {const tr=S.trs;if(tr&&!p.tg&&p.k>0&&!S.sc&&S.n-tr.t<110&&B.own!==p){const st=tt[0],ag=S.n-tr.t,rr=p.rr;if(p.s===tr.s){if((rr=='E'||rr=='9'||rr=='S'||(st>=1&&(rr=='M'||rr=='O'))||(st==2&&(rr=='L'||rr=='C')))&&ag<90)vm=Math.max(vm,[2.5,2.8,3.1][st])}else{if(tr.pr.includes(p)&&ag<85&&B.own&&B.own.s!==p.s){const pi=tr.pr.indexOf(p),pn=tr.pr.length;tx=B.x+B.vx*4+(pi?(p.s?1:-1)*20*pi:0);ty=B.y+B.vy*4+(pi-(pn-1)/2)*38*(pn>1?1:0);vm=[2.5,2.8,3.2][st]}else if(ag<100)vm=Math.max(vm,[3,2.7,2.4][st])}}}
   if(S.sb&&S.n<S.sb.t&&!p.tg&&p.k>0&&B.own!==p&&p!==S.sb.tg){const sb=S.sb;   // segunda pelota
    if(p.s===sb.s){if(p.l>=2){const a=(p.k*1.9)%6.28,r2=36+(p.k%4)*9;tx=sb.x+dcos(a)*r2;ty=sb.y+dsin(a)*r2;vm=2.7}}else if(sb.def&&sb.def.includes(p)){tx=sb.x;ty=sb.y;vm=2.6}}
   if(p.tg){const mv=S.sc&&(S.sc.k=='gk'||S.sc.k=='lat'||S.sc.k=='cor')&&p.k>0&&S.sc.taker!==p&&dist(p,p.tg)<14;tx=p.tg.x+(mv?dsin(S.n/23+p.k*1.7)*5:0);ty=p.tg.y+(mv?dcos(S.n/29+p.k*2.3)*5:0);vm=p.vmx||2.7}
   if(p.sl){if(B.own&&B.own.s!==p.s&&!S.sc){tx=B.x+B.own.fx*10;ty=B.y+B.own.fy*10;vm=4.3}else p.sl=0}
   if(S.offL&&p.s===S.offL.as&&p.k>0&&B.own!==p&&!(S.sc&&S.sc.ch&&S.sc.ch.includes(p))){const u=p.s?W-p.x:p.x;if(u>S.offL.l-3){const nx=S.offL.l-8;tx=p.s?W-nx:nx}}
   if(S.pso&&p.k==0&&!p.dv&&p.pw&&(!S.sc||S.sc.k!='pen'||S.sc.side===p.s)){const dd=dist(p,p.pw);if(dd<2){p.x=p.pw.x;p.y=p.pw.y;p.vx=p.vy=0;return}tx=p.pw.x;ty=p.pw.y;vm=2}   // el arquero que espera se queda quieto a un costado del arco
   const dx=tx-p.x,dy=ty-p.y,d=dhyp(dx,dy)||1,sp=Math.min(vm*S.fq(p),d*.1);p.vx+=(dx/d*sp-p.vx)*.17;p.vy+=(dy/d*sp-p.vy)*.17;
   {const ob=p.tg&&p.tg.out;p.x=clamp(p.x+p.vx,ob?X0-16:Math.min(X0+R,p.x),ob?X0+FW+16:Math.max(X0+FW-R,p.x));p.y=clamp(p.y+p.vy,ob?Y0-16:Math.min(Y0+R,p.y),ob?Y0+FH+16:Math.max(Y0+FH-R,p.y))}if(p.cool>0)p.cool--;
   if(B.own===p){const gx=p.s?X0:X0+FW,dr0=p.s?-1:1,db0=dr0*(gx-p.x),wb=clamp((78-db0)/48,0,1),ax=gx-dr0*110*wb-p.x,ay=(H/2-p.y)*(.6+.3*wb);let da=datan2(ay,ax);   // cerca de la línea de fondo no se conduce pegado a ella: gira hacia adentro (a buscar el área) en vez de arrastrar la pelota hasta sacarla
      // conducción fluida: el rumbo gira de a poco, zigzaguea suave y esquiva al que lo marca de frente
    const mk=S.near(P.filter(z=>z.s!==p.s&&!z.off&&z.k>0),p);if(mk&&dist(mk,p)<95)da+=Math.sign((p.y-mk.y)||(p.k%2?1:-1))*(1-dist(mk,p)/95)*.9;
    da+=dsin(S.n/27+p.k*1.7)*.5*(.35+S.sv(p,'reg')/100);if(p.hd==null)p.hd=datan2(p.fy||0,p.fx||(p.s?-1:1));
    const tk=S.sc&&S.sc.taker===p&&S.sc.fa!=null;if(tk)da=S.sc.fa;let df=da-p.hd;df=datan2(dsin(df),dcos(df));p.hd+=df*(tk?.2:.07);p.fx=dcos(p.hd);p.fy=dsin(p.hd)}
   else{const v=dhyp(p.vx,p.vy);if(v>.3){p.fx=p.vx/v;p.fy=p.vy/v}}});
  for(let i=0;i<P.length;i++){const a=P[i];if(a.off)continue;for(let j=i+1;j<P.length;j++){const b=P[j];if(b.off)continue;const dx=b.x-a.x,dy=b.y-a.y,d=dhyp(dx,dy);
   const wl=S.sc&&S.sc.k=='fk'&&S.sc.wall,lim=a.s===b.s?(wl&&wl.includes(a)&&wl.includes(b)?R*2.02:R*2.9):R*1.8;if(d<lim&&d>.01){const f=(lim-d)/2/d;a.x-=dx*f*.5;a.y-=dy*f*.5;b.x+=dx*f*.5;b.y+=dy*f*.5}}}
  if(S.pend){const pd=S.pend,o=pd.o;if(B.own!==o||S.sc||o.off)S.pend=null;else{let df=pd.ang-o.hd;if(pd.wind>0){pd.wind--;let w=pd.hd0-pd.sg*.3-o.hd;w=datan2(dsin(w),dcos(w));o.hd+=clamp(w,-.16,.16);o.fx=dcos(o.hd);o.fy=dsin(o.hd);o.vx=o.vy=0;o.x=clamp(pd.bx-o.fx*(R+BR),X0+R,X0+FW-R);o.y=clamp(pd.by-o.fy*(R+BR),Y0+R,Y0+FH-R)}else{df=datan2(dsin(df),dcos(df));o.hd+=clamp(df,-.5,.5);o.fx=dcos(o.hd);o.fy=dsin(o.hd);o.vx=o.vy=0;o.x=clamp(pd.bx-o.fx*(R+BR),X0+R,X0+FW-R);o.y=clamp(pd.by-o.fy*(R+BR),Y0+R,Y0+FH-R);
    if(Math.abs(df)<.4||S.n-pd.t>11){S.pend=null;const a=pd.args;if(pd.r0&&a[3]){a[0]+=a[3].x-pd.r0.x;a[1]+=a[3].y-pd.r0.y}S.cap=o;o.xk=1;try{S.kick(a[0],a[1],a[2]/S.vs,a[3],a[4])}finally{o.xk=0;S.cap=null}}}}}
  if(B.own){const o=B.own;if(o.off)B.own=null;else{const pv=S.pend&&S.pend.o===o?S.pend:null,spd=dhyp(o.vx||0,o.vy||0),tch=!pv&&!S.sc&&!S.rp&&spd>.6&&o.hold>=8;if(spd>.3&&!S.sc)o.td=(o.td||0)+spd;const L0=R+BR;if(o.L==null||o.hold<8)o.L=L0,o.bv=0;let tc;if(tch){o.bv=o.bv*.9-.06*spd;o.L+=o.bv;if(o.L<=L0+1){o.L=L0+1;if(o.bv<0)o.bv=1.2+.3*spd}if(o.L>L0+9){o.L=L0+9;o.bv=Math.min(o.bv,0)}tc=o.L-L0}else{o.L+=(L0-o.L)*.25;tc=dsin(S.n/11+o.k)*.9+(o.L-L0)}const _u=0,ts=tch?dsin((o.td||0)/60*DPI)*2.5:dsin(S.n/16+o.k)*1.2,tx0=pv?pv.bx:o.x+o.fx*(R+BR+tc)-o.fy*ts,ty0=pv?pv.by:o.y+o.fy*(R+BR+tc)+o.fx*ts,kk=pv?1:o.hold<8?.4:tch?.4:.55;   // conducción con toques: la pelota se separa del pie y el jugador la alcanza (no va pegada como con guante)
const lt=S.sc&&S.sc.k=='lat'&&o===S.sc.taker,bx0=lt?o.x:tx0,by0=lt?o.y:ty0;{let ddx=(bx0-B.x)*kk,ddy=(by0-B.y)*kk;const mm=dhyp(ddx,ddy),cp=Math.max(3.2,spd*1.5+2.2);if(!pv&&!S.sc&&mm>cp){ddx*=cp/mm;ddy*=cp/mm}B.x+=ddx;B.y+=ddy}B.vx=B.vy=0;B.cv=0;   // la pelota acompaña al jugador sin saltar de un lado al otro cuando él gira
  S.poss=o.s;o.hold++;if(!S.sc){const dd=S.near(P.filter(z=>z.s!==o.s&&!z.off&&z.k>0&&z.cool<=0),o),fixB=(S.T[o.s][3]||0)==0&&S.build&&S.build.s===o.s&&o.l<=2;if(o.drb){const q=S.n-o.drb.t;if(q>=18||!dd)o.drb=null;else{const sd=o.drb.s;o.x=clamp(o.x-o.fy*sd*1.5,X0+R,X0+FW-R);o.y=clamp(o.y+o.fx*sd*1.5,Y0+R,Y0+FH-R);B.x+=-o.fy*sd*dsin(q/18*DPI)*7;B.y+=o.fx*sd*dsin(q/18*DPI)*7;if(q==9){if(o.drb.ok){if(o.drb.g)o.hd=datan2(H/2-o.y,(o.s?X0:X0+FW)-o.x);o.spr=S.n+36;S.sprN=(S.sprN||0)+1;dd.cool=26;dd.x=clamp(dd.x+o.fy*sd*10,X0+R,X0+FW-R);dd.y=clamp(dd.y-o.fx*sd*10,Y0+R,Y0+FH-R);   /* fase 1 (P0-5): antes dd.x-=o.fx*-10*0+(-o.fy*-sd)*10 (un término siempre 0 y sin y) */S.dribN=(S.dribN||0)+1;o.hold=0;o.wait=Math.max(o.wait,20)}else{S.won(dd,o);o.drb=null;return}}}}
   else if(S.koP!==o&&dd&&dist(dd,o)<R*3.4&&dist(dd,o)>R*1.4&&o.k>0&&o.l>=1&&o.hold>8&&S.n>(o.drbC||0)&&rnd()<.012*(.5+S.sv(o,'reg')/80)*S.dbCtx(o,dd)){const ok=rnd()<clamp(.5+(S.sv(o,'reg')*.6+S.sv(o,'ctl')*.4-S.sv(dd,'mar'))/120,.2,.8);o.drb={t:S.n,s:(o.y<H/2?1:-1)*(rnd()<.8?1:-1),ok,g:o.fx*(o.s?-1:1)<-.2};o.drbC=S.n+140;S.dribT=(S.dribT||0)+1}
   if(S.koP!==o&&!o.drb&&o.k>0&&o.l>=1&&o.hold>10&&!(o.spr>S.n)&&S.n>(o.sprC||0)&&!S.P.some(z=>z.s!==o.s&&!z.off&&z.k>0&&dist(z,o)<150&&((z.x-o.x)*o.fx+(z.y-o.y)*o.fy)>0)&&S.mode(o.s)!='protect'&&(o.s?o.x<X0+FW*.7:o.x>X0+FW*.3)&&rnd()<.02*(.5+S.sv(o,'ace')/100)*[.7,1,1.4][S.T[o.s][0]]){o.spr=S.n+34+Math.floor(rnd()*22);o.sprC=S.n+230;S.sprN=(S.sprN||0)+1}   // espacio por delante: arranca en velocidad
   {const sl=P.find(z=>z.sl&&z.s!==o.s&&!z.off);if(sl){if(S.n-sl.sl>=9){sl.sl=0;const d0=dist(sl,o);if(d0<R*2.3){const okp=clamp(.42+(S.sv(sl,'mar')+S.sv(sl,'ant')-S.sv(o,'reg')*1.2)/220,.2,.7);S.slideN=(S.slideN||0)+1;if(rnd()<okp){S.won(sl,o);S.tackles=(S.tackles||0)+1;(S.tkS||(S.tkS=[0,0]))[sl.s]++;S.slideW=(S.slideW||0)+1;return}else if(rnd()<.72){S.slideF=(S.slideF||0)+1;sl.cool=40;S.gap=0;S.duelFoul(sl,o);return}   /* fase 1 (P0-3): antes se encolaba un 'foul' suelto que no pasaba por onFact (el motor no la contaba ni amonestaba) y siempre era falta común */}sl.cool=Math.max(sl.cool||0,40)}}
    else if(!o.drb&&dd&&S.n>(dd.slC||0)&&dist(dd,o)>R*2.4&&dist(dd,o)<R*5&&dhyp(o.vx,o.vy)>1.5&&o.k>0&&rnd()<.0045*(.6+S.sv(dd,'agr')/100)*[.8,1,1.4][S.T[dd.s][1]]*(S.n<8000?1:1)){dd.sl=S.n;dd.slC=S.n+260}}
   if(S.auto&&!S.sc&&!S.pre&&!S.pso&&!S.rp&&!o.drb&&o.k>0&&dd&&dd.k>0&&dist(dd,o)<R*2.1&&S.n>(S.foulC||0)&&rnd()<S.foulProb(dd,o)){S.duelFoul(dd,o);return}
   if(!o.drb&&o.k>0&&dd&&dist(dd,o)<R*2.3){const t2=S.T[dd.s];if(rnd()<.003*(t2[0]==0?1.8:t2[0]==2?.8:1)*[.8,1,1.35][t2[1]]*(dd.yel?.25:1)*clamp(1+(S.sv(dd,'mar')-(S.sv(o,'reg')*.6+S.sv(o,'ctl')*.4))/110,.55,1.7)*(S.mkm[dd.s].get(dd)===o?((t2[4]||0)==1?1.4:1.1):1)){S.won(dd,o);S.tackles=(S.tackles||0)+1;(S.tkS||(S.tkS=[0,0]))[dd.s]++;return}}if(o.k>0&&dd&&dist(dd,o)<(fixB?82:R*2.6)&&o.hold>(fixB?10:14))o.wait=Math.min(o.wait,o.hold+4);if(o.hold>o.wait&&(o.k>0||o.hold>=S.gkMin(o))){if(S.koP===o){o.fr=false;S.pass(o);o.wait=S.hold(o);o.pzD=0;o.thk=0;o.pz=0}else if(o.fr&&(o.ex||0)<(fixB?64:36)&&S.sv(o,'reg')>=45){o.ex=(o.ex||0)+1}else if(S.thinks(o,dd)){}else{S.pass(o);o.wait=S.hold(o);o.fr=false;o.pzD=0;o.thk=0;o.pz=0}}}}}
  else{if(B.cv){const cf=B.cv*Math.min(1.2,dhyp(B.vx,B.vy)/(B.cs||6)),cc=dcos(cf),ss=dsin(cf),nvx=B.vx*cc-B.vy*ss;B.vy=B.vx*ss+B.vy*cc;B.vx=nvx}   // la curva depende de la velocidad: el giro total es el calculado y no se cierra en gancho al frenarse (el empuje hacia adentro cerca de las líneas se quitó: torcía la pelota y hacía la forma de un 7)
   B.x+=B.vx;B.y+=B.vy;{const sp=dhyp(B.vx,B.vy),fr0=sp>5?.989:sp>2?.985:.972,wk=S.wx?S.wx.k:0,fr=1-(1-fr0)*(wk==2?.78:wk==3?1.7:1);B.vx*=fr;B.vy*=fr}const mouth=B.y>GY0&&B.y<GY1;
   const live=!S.sc&&S.prev&&!S.frozen&&!S.pso,oobs=S.sc&&S.sc.k=='oob';   // en juego libre la pelota sale de verdad por la línea (no rebota como en una pared)
   const oy=Math.max(Y0-BR-2-B.y,B.y-(Y0+FH+BR+2)),ox=Math.max(X0-BR-2-B.x,B.x-(X0+FW+BR+2));
   if(live&&oy>0&&!(ox>0&&!mouth&&ox>oy)){S.outBall(B.y<H/2?'t':'b');return}
   if(live&&!mouth&&ox>0){S.outBall(B.x<W/2?'l':'r');return}
   if(!live&&!oobs&&!(S.sc&&S.sc.k=='lat')){if(!B.free){if(B.y<Y0+BR){B.y=Y0+BR+.5;B.vy=Math.max(B.vy,0)*.2;B.vx*=.96}if(B.y>Y0+FH-BR){B.y=Y0+FH-BR-.5;B.vy=Math.min(B.vy,0)*.2;B.vx*=.96}}}
   if(!oobs){if(B.x<X0+BR&&!B.free&&(!live||mouth)){B.x=X0+BR;B.vx=Math.abs(B.vx)*.5}if(B.x>X0+FW-BR&&!B.free&&(!live||mouth)){B.x=X0+FW-BR;B.vx=-Math.abs(B.vx)*.5}}
   if(B.free){if(B.x<X0-24){B.x=X0-24;B.vx=0}if(B.x>X0+FW+24){B.x=X0+FW+24;B.vx=0}}
   const cand=[];for(const p of P){if(p.off||p.cool>0)continue;const rr=R+BR+1+((B.recv&&B.recv!==p&&S.prev&&p.s!==S.prev.s&&!S.sc&&S.sk)?clamp((S.sv(p,'ant')-62)/9,-3,4):0),d=dist(p,B);if(d>=rr)continue;cand.push([p,d-rr])}   // anticipación: el que lee mejor el pase llega a cortarlo desde más lejos
   cand.sort((x,y)=>x[1]-y[1]);   // fase 2: entre los que alcanzan la pelota, primero el más cercano (descontando su alcance). Antes ganaba el primero del arreglo P, que siempre es el lado 0: en cada pelota dividida ganaba el local
   for(const[p]of cand){
   
    if(S.sc&&S.sc.wait!==p)continue;if(S.sc&&S.sc.ph=='g')continue;
    if(B.recv===p&&!S.sc&&S.sk&&dhyp(B.vx,B.vy)>1.8&&S.n-(S.lastBad||-999)>140&&rnd()<clamp(.06+(62-S.sv(p,'ctl'))*.003,.01,.18)){S.lastBad=S.n;p.cool=16;B.vx*=.4;B.vy=B.vy*.4+(rnd()-.5)*1.4;B.recv=null;(S.ctlF||(S.ctlF=[0,0]))[p.s]++;continue}   // mal control: la pelota se le escapa
    if(B.recv!==p&&p.k!==0&&!S.sc&&dhyp(B.vx,B.vy)>4.8&&rnd()<clamp(.35+(62-S.sv(p,'ant'))/220,.2,.5)){if(!S.sc&&!S.pend)S.bounce(p);continue}   // el choque solo en juego libre: en las jugadas armadas (remate/gol) la pelota no se desvía   // anticipación: el que lee mejor la jugada la corta más
    if(!S.sc&&S.prev&&S.prev!==p&&S.prev.s===p.s&&S.prev.k>0)S.runner=(S.runner&&S.runner.p===S.prev&&S.n<S.runner.t)?S.runner:{p:S.prev,t:S.n+60};
    if(B.recv&&B.recv!==p&&S.prev&&p.s!==S.prev.s&&!S.sc){S.icp=(S.icp||0)+1;(S.icS||(S.icS=[0,0]))[p.s]++}if(S.latLock&&!S.sc){if(p===S.latLock.p){S.latFoul(p);break}S.latLock=null}
    const was=S.poss;B.own=p;B.recv=null;B.free=false;p.hold=0;p.wait=S.hold(p);if(was!==p.s&&!S.sc)p.wait=Math.max(p.wait,30+Math.floor(rnd()*14));if(S.sb&&S.n-S.sb.n0>8){S.sbT=(S.sbT||0)+1;if(p.s===S.sb.s)S.sbW=(S.sbW||0)+1;S.sb=null}if(was!==p.s&&!S.sc)S.checkCounter(p);break}}
  {const dx=B.x-(S.lbx===undefined?B.x:S.lbx),dy=B.y-(S.lby===undefined?B.y:S.lby),dd=dhyp(dx,dy);B.rot=(B.rot||0)+dd/BR;S.lbx=B.x;S.lby=B.y;if(dd>.6)S.trail.push({x:B.x,y:B.y,n:S.n});while(S.trail.length&&S.n-S.trail[0].n>22)S.trail.shift()}}
}
// Azar propio de cada partido: varios 2D conviven (servidor con varios partidos) sin pisarse la semilla. Cada entrada pública usa el azar de su instancia y lo guarda al salir.
['setup','kickoff','step','event','penRes','setHalf'].forEach(n=>{const f=Sim.prototype[n];if(!f)return;Sim.prototype[n]=function(...a){const sv=RNG;RNG=this._rg||RNG;try{return f.apply(this,a)}finally{this._rg=RNG;RNG=sv}}});
const wideSlots=f=>{const o=[];for(let k=1;k<11;k++){const h=hom(f,k);if(h&&(h.wide||h.fb))o.push(k)}return o},API={roleLayout,wideSlots,Sim,W,H,X0,Y0,FW,FH,GY0,GY1,R,BR};if(typeof module!=='undefined')module.exports=API;else window.SIM2D=API;
})();
