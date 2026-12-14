/* global SIM */
/* Sonido del juego, todo sintetizado con WebAudio (sin archivos):
   - Efectos (bus «Efectos»): tribuna con reverberación de estadio. Voces de hinchada con formantes de vocales
     (el «¡GOOOL!», el «uuuh», el abucheo), aplausos granulares, silbatina de silbidos individuales y bombos de cancha.
   - Música del menú (bus «Música»): estilo menú de juego de fútbol: bombo en negras, palmas, sintes anchos con
     «bombeo», bajo en corcheas, guitarra distorsionada y melodía con eco. 16 compases en La menor (Am-F-C-G).
   Global SND: lo usa index.html. Arranca con el primer toque (regla de autoplay de los navegadores). */
const SND=(()=>{let AN=null,FORZ=null,C=null,FX=null,FXIN=null,REV=null,MU=null,MREV=null,amb=null,run=0,tens=0,dip=0,mus=null,cant=0;const LOG=[],lg=k=>{LOG.push(k);if(LOG.length>500)LOG.shift()};
 const FXV=[0,.45,.9],MUV=[0,.3,.6],rd=k=>{try{return localStorage.getItem(k)}catch(e){return null}},wr=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
 const old=rd('mute')=='1',rm=(()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}})();
 let fx=rd('vfx')!=null?+rd('vfx'):old?0:2,mu=rd('vmu')!=null?+rd('vmu'):old||rm?0:1,fxPrev=fx||2;   // dos volúmenes: efectos y música; el «silencio» viejo se migra a los dos
 if(!(fx>=0&&fx<=2))fx=2;if(!(mu>=0&&mu<=2))mu=1;
 const R=(a,b)=>a+Math.random()*(b-a),hz=n=>440*Math.pow(2,(n-69)/12);
 const impulse=(c,dur,dec)=>{const n=Math.floor(c.sampleRate*dur),b=c.createBuffer(2,n,c.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,dec)}return b};
 const ctx=()=>{if(C)return C;try{C=new(window.AudioContext||window.webkitAudioContext)();
   const cf=C.createDynamicsCompressor();cf.threshold.value=-18;cf.ratio.value=4;cf.attack.value=.01;cf.release.value=.3;cf.connect(C.destination);
   FX=C.createGain();FX.gain.value=FXV[fx];FX.connect(cf);FXIN=C.createGain();FXIN.connect(FX);
   REV=C.createConvolver();REV.buffer=impulse(C,3,3);const rg=C.createGain();rg.gain.value=.5;REV.connect(rg);rg.connect(FX);   // estadio: cola larga
   const cm=C.createDynamicsCompressor();cm.threshold.value=-14;cm.ratio.value=3;cm.connect(C.destination);
   MU=C.createGain();MU.gain.value=MUV[mu];MU.connect(cm);AN=C.createAnalyser();AN.fftSize=2048;MU.connect(AN);MREV=C.createConvolver();MREV.buffer=impulse(C,1.8,4);const mg=C.createGain();mg.gain.value=.3;MREV.connect(mg);mg.connect(MU)}catch(e){C=null}return C};
 const ok=()=>{const c=ctx();return c&&fx>0&&c.state=='running'?c:null};
 const dest=(c,wet)=>{const g=c.createGain();g.connect(FXIN);if(wet){const w=c.createGain();w.gain.value=wet;g.connect(w);w.connect(REV)}return g};
 // ruidos precalculados (una sola vez)
 const BUF={},buf=(c,k,f)=>BUF[k]||(BUF[k]=f(c));
 const brown=c=>buf(c,'nz',c=>{const b=c.createBuffer(1,c.sampleRate*3,c.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.96+(Math.random()*2-1)*.04;d[i]=l*7}return b});
 const white=c=>buf(c,'wn',c=>{const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b});
 // aplauso: miles de palmas cortas al azar, cada una con su brillo, en estéreo y en loop
 const claps=c=>buf(c,'cl',c=>{const sr=c.sampleRate,n=sr*4,b=c.createBuffer(2,n,sr);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let j=0;j<1500;j++){const s=Math.floor(Math.random()*n),a=R(.15,1),tau=R(.003,.01)*sr,L=Math.floor(tau*5),lp=R(.15,.8);let y=0;for(let i=0;i<L;i++){const x=Math.random()*2-1;y+=lp*(x-y);d[(s+i)%n]+=a*(x-y*.7)*Math.exp(-i/tau)}}let pk=0;for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(d[i]));for(let i=0;i<n;i++)d[i]*=.9/pk}return b});
 const noiseAt=(c,t,len,type,f,q,p,decay,out,off)=>{const s=c.createBufferSource();s.buffer=white(c);const bf=c.createBiquadFilter();bf.type=type;bf.frequency.value=f;if(q)bf.Q.value=q;const g=c.createGain();g.gain.setValueAtTime(p,t);g.gain.exponentialRampToValueAtTime(.0001,t+decay);s.connect(bf);bf.connect(g);g.connect(out);s.start(t,off??R(0,1.5));s.stop(t+len)};
 // ---------- tribuna ----------
 const VOC={a:[730,1090,2440],o:[480,830,2700],u:[330,720,2500],e:[530,1840,2480],l:[390,640,2600]},FG=[1,.5,.16];
 /* voces de hinchada: n sierras desafinadas (cada hincha con su tono, vibrato y arranque) que pasan por los formantes
    de una vocal. o={at,dur,n,f:[min,max],p,env:[[t,nivel 0-1]],bend:[[t,factor]],v:[[t,vocal]],pan,breath,wet} */
 const crowdTo=(c,t0,o,out)=>{const d=o.dur,n=o.n||16,env=o.env||[[0,0],[.15,1],[d*.7,1],[d,0]],bend=o.bend||[[0,1]],vv=o.v||[[0,'o']];
  for(let side=0;side<2;side++){const sum=c.createGain();sum.gain.value=1.6/Math.sqrt(n);const eg=c.createGain();eg.gain.setValueAtTime(.0001,t0);env.forEach(([t,l])=>eg.gain.linearRampToValueAtTime(Math.max(.0001,l*o.p),t0+t));
   const pn=c.createStereoPanner();pn.pan.value=(side?1:-1)*(o.pan??.55);eg.connect(pn);pn.connect(out);
   for(let k=0;k<3;k++){const bp=c.createBiquadFilter();bp.type='bandpass';bp.Q.value=k?(o.q||7):(o.q?o.q*.7:5);const F=bp.frequency;F.setValueAtTime(VOC[vv[0][1]][k]*R(.96,1.04),t0);vv.slice(1).forEach(([t,v])=>F.linearRampToValueAtTime(VOC[v][k],t0+t));const fg=c.createGain();fg.gain.value=FG[k]*(k?2.2*(o.f2||1):1.4);sum.connect(bp);bp.connect(fg);fg.connect(eg)}
   for(let i=0;i<n/2;i++){const os=c.createOscillator(),lf=c.createOscillator(),lg2=c.createGain(),og=c.createGain(),f0=R(o.f[0],o.f[1]),j=R(0,o.jit??.12);os.type='sawtooth';os.frequency.setValueAtTime(f0*bend[0][1],t0);bend.slice(1).forEach(([t,m])=>os.frequency.linearRampToValueAtTime(f0*m*R(.98,1.02),t0+t+j*.5));lf.frequency.value=R(4,7.5);lg2.gain.value=f0*R(.012,.03);lf.connect(lg2);lg2.connect(os.frequency);og.gain.setValueAtTime(0,t0);og.gain.linearRampToValueAtTime(R(.5,1),t0+j+.03);os.connect(og);og.connect(sum);os.start(t0);lf.start(t0);os.stop(t0+d+.1);lf.stop(t0+d+.1)}
   const s=c.createBufferSource();s.buffer=white(c);s.loop=true;const ng=c.createGain();ng.gain.value=(o.breath??.35);s.connect(ng);ng.connect(sum);s.start(t0,R(0,1.5));s.stop(t0+d+.1)}};   // aire: un grito de tribuna es más soplido que nota
 const crowd=o=>{const c=ok();if(!c)return;crowdTo(c,c.currentTime+(o.at||0),o,dest(c,o.wet??.4))};
 const applause=(at,dur,p,wet)=>{const c=ok();if(!c)return;const t=c.currentTime+at,s=c.createBufferSource();s.buffer=claps(c);s.loop=true;s.playbackRate.value=R(.95,1.05);const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=380;const pk=c.createBiquadFilter();pk.type='peaking';pk.frequency.value=1900;pk.gain.value=4;const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+.6);g.gain.setValueAtTime(p,t+dur*.55);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(hp);hp.connect(pk);pk.connect(g);g.connect(dest(c,wet??.35));s.start(t,R(0,3));s.stop(t+dur+.1)};
 // silbatina: cada hincha con su silbido (de dedos: sostenido y tembloroso) o, en el festejo, el «fiu-fiu» que sube y baja
 const whistlesTo=(c,T,dur,n,p,kind,out)=>{for(let i=0;i<n;i++){const t=T+R(0,dur*.75),fe=kind=='fest',L=fe?R(.25,.5):R(.5,1.5),f=R(1900,3500),o=c.createOscillator(),v=c.createOscillator(),vg=c.createGain(),g=c.createGain(),pn=c.createStereoPanner(),F=o.frequency;o.type='sine';
   if(fe){F.setValueAtTime(f*.65,t);F.exponentialRampToValueAtTime(f*1.12,t+L*.5);F.exponentialRampToValueAtTime(f*.75,t+L)}else{F.setValueAtTime(f*.88,t);F.exponentialRampToValueAtTime(f,t+.07);F.setValueAtTime(f,t+L*.75);F.exponentialRampToValueAtTime(f*.86,t+L)}
   v.frequency.value=R(5,10);vg.gain.value=f*R(.004,.014);v.connect(vg);vg.connect(F);const pp=p*R(.45,1);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(pp,t+.035);g.gain.setValueAtTime(pp*.8,t+L-.05);g.gain.exponentialRampToValueAtTime(.0001,t+L);pn.pan.value=R(-.95,.95);o.connect(g);g.connect(pn);pn.connect(out);o.start(t);v.start(t);o.stop(t+L+.02);v.stop(t+L+.02);
   if(!fe&&Math.random()<.4){const t2=t+L+R(.1,.3);const o2=c.createOscillator(),g2=c.createGain();o2.frequency.setValueAtTime(f*.95,t2);o2.frequency.exponentialRampToValueAtTime(f*1.05,t2+.25);g2.gain.setValueAtTime(.0001,t2);g2.gain.exponentialRampToValueAtTime(pp*.7,t2+.03);g2.gain.exponentialRampToValueAtTime(.0001,t2+.3);o2.connect(g2);g2.connect(pn);o2.start(t2);o2.stop(t2+.32)}}};
 const whistles=(at,dur,n,p,kind)=>{const c=ok();if(!c)return;whistlesTo(c,c.currentTime+at,dur,n,p,kind,dest(c,.55))};
 // bombos, platillo y redoblante de la hinchada
 const bombo=(c,t,p,out)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(105,t);o.frequency.exponentialRampToValueAtTime(46,t+.22);g.gain.setValueAtTime(p,t);g.gain.exponentialRampToValueAtTime(.0001,t+.55);o.connect(g);g.connect(out);o.start(t);o.stop(t+.6);noiseAt(c,t,.1,'lowpass',1100,0,p*.6,.07,out)};
 const platillo=(c,t,p,out,len)=>{noiseAt(c,t,len+.05,'highpass',5500,0,p,len,out);[307,449,587,812].forEach(f=>{const o=c.createOscillator(),g=c.createGain(),h=c.createBiquadFilter();h.type='highpass';h.frequency.value=6000;o.type='square';o.frequency.value=f*R(.99,1.01)*3.1;g.gain.setValueAtTime(p*.12,t);g.gain.exponentialRampToValueAtTime(.0001,t+len*.6);o.connect(h);h.connect(g);g.connect(out);o.start(t);o.stop(t+len)})};
 const redo=(c,t,p,out)=>{noiseAt(c,t,.15,'bandpass',2300,.9,p,.11,out);const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(160,t+.05);g.gain.setValueAtTime(p*.5,t);g.gain.exponentialRampToValueAtTime(.0001,t+.08);o.connect(g);g.connect(out);o.start(t);o.stop(t+.1)};
 /* cántico de cancha: bombos y platillos a 140 y la tribuna cantando «o-lé, o-lé, o-lé, o-léé» (vocales o/e, tercera menor arriba) */
 const cantico=(at,ciclos,p)=>{const c=ok();if(!c)return;const E=60/140/2,T0=c.currentTime+at,out=dest(c,.45),pn=c.createStereoPanner();pn.pan.value=R(-.3,.3);const og=c.createGain();og.gain.value=1;og.connect(pn);pn.connect(out);
  const steps=ciclos*16;for(let i=0;i<steps;i++){const t=T0+i*E/2,s=i%16;if(s==0||s==6||s==8||s==12||s==14)bombo(c,t,p*(s==0?1:.8),og);if(s==4||s==12)platillo(c,t,p*.35,og,.35);if(s%4==2)redo(c,t,p*.25,og)}
  const SY=[[0,1,'o'],[1,1.19,'e'],[2,1,'o'],[3,1.19,'e'],[4,1,'o'],[5,1.19,'e'],[6,1,'o'],[7,1.12,'e']],len=ciclos*8*E,env=[[0,0]],bd=[[0,1]],vv=[[0,'o']];
  for(let k=0;k<ciclos;k++)SY.forEach(([b,m,v],j)=>{const t=(k*8+b)*E,last=j==SY.length-1;env.push([t+.04,1],[t+E*(last?1.6:.75),last?.85:.55]);bd.push([t+.03,m]);vv.push([t+.03,v])});env.push([len+.25,0]);
  crowd({at:at+.02,dur:len+.3,n:18,f:[190,260],p:p*1.3,env,bend:bd,v:vv,jit:.06,breath:.3,wet:.5})};
 const ambStart=()=>{const c=ctx();if(!c||amb||!fx)return;const s=c.createBufferSource();s.buffer=brown(c);s.loop=true;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=AMB()[1];f.Q.value=.45;const g=c.createGain();g.gain.value=AMB()[0];const o=c.createOscillator(),og=c.createGain();o.frequency.value=.13;og.gain.value=.05;o.connect(og);og.connect(g.gain);o.start();s.connect(f);f.connect(g);g.connect(dest(c,.2));s.start();amb={s,g,f,o};cantLoop(R(5,9))};
 const AMB=()=>tens?[.07,380]:[.16,650];
 const ambSet=T=>{if(!amb||!C)return;const[g,f]=dip?[.04,420]:AMB(),t=C.currentTime;amb.g.gain.setTargetAtTime(g,t,T||.8);amb.f.frequency.setTargetAtTime(f,t,T||.8)};
 const ambStop=()=>{if(amb){try{amb.s.stop();amb.o.stop()}catch(e){}amb=null}clearTimeout(cant)};
 const cantLoop=s=>{clearTimeout(cant);cant=setTimeout(()=>{if(!amb||!run)return;if(!tens&&!dip&&(!C||C.currentTime>=cantoHasta)){lg('cantico');cantico(0,2,.09)}cantLoop(R(18,32))},s*1000)};   // en el partido la hinchada canta cada tanto (no cuando va perdiendo de local al final)
 const roar=(p,d,at)=>{const c=ok();if(!c)return;const t=c.currentTime+(at||0),s=c.createBufferSource();s.buffer=brown(c);s.loop=true;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(500,t);f.frequency.linearRampToValueAtTime(1100,t+.5);f.Q.value=.6;const g=c.createGain();g.gain.setValueAtTime(.02,t);g.gain.linearRampToValueAtTime(p,t+.35);g.gain.exponentialRampToValueAtTime(.01,t+d);s.connect(f);f.connect(g);g.connect(dest(c,.3));s.start(t);s.stop(t+d+.1)};
 const whistle=(n,len)=>{const c=ok();if(!c)return;for(let i=0;i<n;i++){const t=c.currentTime+i*(len+.12),o=c.createOscillator(),l=c.createOscillator(),lg2=c.createGain(),g=c.createGain();o.type='triangle';o.frequency.value=2900;l.frequency.value=34;lg2.gain.value=90;l.connect(lg2);lg2.connect(o.frequency);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.02);g.gain.setValueAtTime(.3,t+len-.04);g.gain.linearRampToValueAtTime(0,t+len);o.connect(g);g.connect(dest(c,.25));o.start(t);l.start(t);o.stop(t+len+.02);l.stop(t+len+.02)}};
 /* Pre-renderizado: al primer toque se graban en segundo plano (OfflineAudioContext) el grito de gol con 80 voces, la
    lluvia de silbidos (280 silbidos), el abucheo y el lamento. En el partido solo se reproducen: muchas voces sin costo. */
 const PRE={};let preOn=0,silbN=0;
 const GOLV={dur:5.4,f:[280,420],p:1,q:10,f2:1.5,breath:.12,jit:.08,wet:0,env:[[0,0],[.06,1],[.45,.92],[4,1],[5.2,0]],bend:[[0,.72],[.18,1.04],[.5,1],[3.7,1.1],[4.9,.84]],v:[[0,'u'],[.09,'o'],[4.35,'l']]};   // «¡GOOOOOOL!»: golpe de «g», «o» larga y gritada que sube, cierre en «l»
 const preRender=async()=>{if(preOn||!C||typeof OfflineAudioContext=='undefined')return;preOn=1;const sr=C.sampleRate;
  const rec=async(k,dur,fn)=>{try{const o=new OfflineAudioContext(2,Math.ceil(sr*dur),sr);fn(o,o.destination);const b=await o.startRendering();let pk=0;for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i++)pk=Math.max(pk,Math.abs(d[i]))}const g=pk>0?.9/pk:1;for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]*=g}PRE[k]=b;lg('pre-'+k)}catch(e){}};
  await rec('gol',5.6,(o,out)=>{crowdTo(o,.02,{...GOLV,n:56},out);crowdTo(o,.04,{...GOLV,n:24,f:[470,680],p:.45,pan:.8},out)});
  await rec('silb',7,(o,out)=>{whistlesTo(o,0,7.4,280,.05,'boo',out);silbN=280});
  await rec('boo',5.2,(o,out)=>crowdTo(o,.02,{dur:5,n:60,f:[110,195],p:1,q:8,breath:.25,env:[[0,0],[.5,1],[4,.95],[5,0]],bend:[[0,1],[5,.88]],v:[[0,'u']]},out));
  await rec('uhh',2.6,(o,out)=>crowdTo(o,.02,{dur:2.4,n:48,f:[210,300],p:1,q:9,breath:.2,env:[[0,0],[.12,1],[.9,.75],[2.4,0]],bend:[[0,1.3],[2.2,.66]],v:[[0,'o'],[.8,'u']]},out))};
 const playBuf=(k,at,p,wet,dur)=>{const c=ok(),b=PRE[k];if(!c||!b)return false;const t=c.currentTime+at,s=c.createBufferSource();s.buffer=b;const g=c.createGain(),L=Math.min(dur||b.duration,b.duration);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+.05);g.gain.setValueAtTime(p,t+Math.max(.06,L-.7));g.gain.linearRampToValueAtTime(.0001,t+L);s.connect(g);g.connect(dest(c,wet));s.start(t);s.stop(t+L+.05);return true};
 // avalancha: redoble de bombos y platillazo apenas entra la pelota
 const avalancha=(at,p)=>{const c=ok();if(!c)return;const T=c.currentTime+at,out=dest(c,.4);for(let i=0;i<12;i++)bombo(c,T+i*.1,p*(.6+.4*(i%2)),out);platillo(c,T,p*.5,out,1.6);platillo(c,T+1.1,p*.4,out,1.4)};
 // situaciones
 const gritoGol=(at,p)=>{   // «¡GOOOOOOL!» de toda la tribuna, avalancha de bombos, aplausos y silbidos de festejo
  if(playBuf('gol',at,p*.95,.18)){lg('gol-pre')}else crowd({...GOLV,at,n:26,p,wet:.2});
  roar(p*.25,5,at);avalancha(at+.1,p*.55);applause(at+.9,8,p*.8);whistles(at+1,3,14,p*.07,'fest')};
 const uhh=(p,dn)=>{if(dn&&playBuf('uhh',0,p*1.1,.3))return;crowd({dur:dn?2.2:1.4,n:dn?16:10,f:dn?[200,280]:[190,290],p,env:dn?[[0,0],[.15,1],[.9,.7],[2.2,0]]:[[0,0],[.3,1],[.8,.8],[1.4,0]],bend:dn?[[0,1.25],[2,.68]]:[[0,.9],[.5,1.12],[1.3,.82]],v:dn?[[0,'o'],[.8,'u']]:[[0,'u'],[.4,'o']],breath:.4})};
 const abucheo=(at,dur,p,nw)=>{   // lluvia de silbidos (cientos de hinchas) y abucheo grave
  const s1=playBuf('silb',at,p*1.25,.35,dur),s2=playBuf('boo',at,p*.7,.35,dur);if(s1)lg('silbatina-pre');
  if(!s2)crowd({at,dur,n:18,f:[115,185],p,env:[[0,0],[.5,1],[dur*.75,.9],[dur,0]],bend:[[0,1],[dur,.88]],v:[[0,'u']],breath:.3});if(!s1)whistles(at,dur,nw,p*.12,'boo')};
 const ovacion=(at,p)=>{applause(at,8.5,p*.9);if(!playBuf('gol',at+.2,p*.45,.3,4.4))crowd({at,dur:4.2,n:22,f:[220,320],p:p*.8,env:[[0,0],[.4,1],[3,.8],[4.2,0]],bend:[[0,.9],[.6,1.06],[4,.95]],v:[[0,'o'],[1.5,'e'],[3,'o']],breath:.4});whistles(at+.3,4,16,p*.08,'fest');cantico(at+2.2,3,p*.55)};
 /* Cánticos contextuales: «Dale campeón», «Ponga huevo que ganamos», «Es un afano, suspéndanlo» y «Jugadores, la concha
    de su madre». Uno a la vez (los demás cánticos esperan o se saltean), cada evento suena una sola vez y la tribuna baja
    mientras tanto. Si hay grabaciones en audio/banco.json se usan (se elige una toma distinta a la anterior); si no,
    una versión cantada por la tribuna sintetizada con el ritmo y las vocales de cada cántico. */
 const AUD={},AULT={},CDONE=new Set();let cantoHasta=0,banco=0,nPart=0,isHome=1;
 const cargarBanco=async()=>{if(banco||!C||typeof fetch=='undefined')return;banco=1;try{const r=await fetch('audio/banco.json',{cache:'no-cache'});if(!r.ok)return;const B=await r.json();for(const k of Object.keys(B)){for(const f of B[k]){try{const ab=await(await fetch('audio/'+f)).arrayBuffer();const b=await C.decodeAudioData(ab);(AUD[k]=AUD[k]||[]).push(b)}catch(e){}}}lg('banco')}catch(e){}};
 const tomar=k=>{const L=AUD[k];if(!L||!L.length)return null;let i=Math.floor(Math.random()*L.length);if(L.length>1&&i===AULT[k])i=(i+1)%L.length;AULT[k]=i;return L[i]};
 const tocar=(b,at,p,wet)=>{const c=ok();if(!c)return 0;const t=c.currentTime+at,s=c.createBufferSource();s.buffer=b;s.playbackRate.value=R(.97,1.03);const g=c.createGain();g.gain.value=p;s.connect(g);g.connect(dest(c,wet??.3));s.start(t);return b.duration};
 const SYL={campeon:[[0,'a',1,1],[1,'e',1,1.12],[2,'a',1,1.19],[3,'e',1,1.12],[4,'o',3,1]],   // da-le cam-peón (x3)
  huevo:[[0,'o',1,1],[1,'a',1,1],[2,'e',1,1.12],[3,'o',1,1.12],[4,'e',1,1.19],[5,'a',1,1.19],[6,'a',1,1.12],[7,'o',2,1]],   // pon-ga hue-vo que ga-na-mos
  afano:[[0,'e',1,1],[1,'u',1,1],[2,'a',1,1.12],[3,'a',1,1.19],[4,'o',2,1.12],[6,'u',1,1],[7,'e',1,1.19],[8,'a',1,1.12],[9,'o',3,1]],   // es un a-fa-no, sus-pén-dan-lo
  concha:[[0,'u',1,1],[1,'a',1,1],[2,'o',1,1.12],[3,'e',2,1.12],[5,'a',1,1],[6,'o',1,1.19],[7,'a',1,1.19],[8,'e',1,1.12],[9,'u',1,1.12],[10,'a',1,1],[11,'e',2,.94]]};   // ju-ga-do-res, la con-cha de su ma-dre
 const cantoSint=(k,p)=>{const c=ok();if(!c)return 0;const E=60/150/2,sy=SYL[k],len1=Math.max(...sy.map(x=>x[0]+x[2]))+1,reps=k=='campeon'?3:2,T=len1*E*reps,env=[[0,0]],bd=[[0,sy[0][3]]],vv=[[0,sy[0][1]]];
  for(let r=0;r<reps;r++)sy.forEach(([b,v,l,mm])=>{const t=(r*len1+b)*E;env.push([t+.03,1],[t+E*l*.8,.6]);bd.push([t+.02,mm]);vv.push([t+.02,v])});env.push([T+.3,0]);
  crowd({dur:T+.4,n:30,f:[150,230],p,env,bend:bd,v:vv,q:9,f2:1.3,jit:.05,breath:.25,wet:.35});   // voces graves: predominio masculino
  const out=dest(c,.4),T0=c.currentTime;for(let i=0;i<Math.round(T/E);i++)if(i%2==0)bombo(c,T0+i*E,i%4==0?.5:.35,out);return T+.4};
 const canto=(k,clave,p)=>{const c=ok();if(!c)return false;if(clave){if(CDONE.has(clave))return false;CDONE.add(clave)}const now=c.currentTime;if(now<cantoHasta)return false;   // uno a la vez y sin repetir el mismo evento
  const b=tomar(k);const d=b?tocar(b,0,p*1.4,.3):cantoSint(k,p);if(!d)return false;cantoHasta=now+d;lg('canto-'+k+(b?'':'-sint'));dip=1;ambSet(.3);setTimeout(()=>{dip=0;ambSet(1.5)},d*1000);return true};
 let wxk=0,wl=null;const wxStop=()=>{if(wl){try{wl.stop()}catch(e){}wl=null}},wxStart=()=>{const c=ctx();wxStop();if(!c||!fx||!run||(wxk!=2&&wxk!=3))return;const s=c.createBufferSource();s.buffer=brown(c);s.loop=true;const f=c.createBiquadFilter();f.type=wxk==2?'highpass':'lowpass';f.frequency.value=wxk==2?2400:380;const g=c.createGain();g.gain.value=wxk==2?.2:.14;s.connect(f);f.connect(g);g.connect(FXIN);s.start();wl=s};
 // ---------- música del menú: 9 pistas originales de 60 s exactos (3 de house, 3 de cumbia argentina, 3 de tango) ----------
 // Cada pista: compases = bpm/4, así 16 pasos × compases duran justo 60 s. El último compás prepara la vuelta al primero
 // (relleno y dominante) y el planificador sigue la misma línea de tiempo: el loop no corta ni deja silencio.
 let M=null;
 const mBuild=(c,ST,vol)=>{const mg=c.createGain();mg.gain.setValueAtTime(.0001,c.currentTime);mg.gain.linearRampToValueAtTime(.5*(vol||1),c.currentTime+1.5);mg.connect(MU);const sendR=c.createGain();sendR.connect(MREV);
  const pad=c.createGain();pad.connect(mg);const pr=c.createGain();pr.gain.value=.5;pad.connect(pr);pr.connect(sendR);
  const dl=c.createDelay(1);dl.delayTime.value=ST*3;const fb=c.createGain();fb.gain.value=.33;const dw=c.createGain();dw.gain.value=.3;dl.connect(fb);fb.connect(dl);dl.connect(dw);dw.connect(mg);   // eco de corchea con puntillo
  const lead=c.createGain();lead.connect(mg);const ls=c.createGain();ls.gain.value=0;lead.connect(ls);ls.connect(dl);const lr=c.createGain();lr.gain.value=.45;lead.connect(lr);lr.connect(sendR);
  return{mg,sendR,pad,lead,ls}};
 const osc=(c,type,f,t,d,out,p,det,att)=>{const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;if(det)o.detune.value=det;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+(att||.006));g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.02);return o};
 const lpf=(c,f,q,out)=>{const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=f;if(q)b.Q.value=q;b.connect(out);return b};
 const vib=(c,o,t,d,hzv,dep,del)=>{const l=c.createOscillator(),g=c.createGain();l.frequency.value=hzv;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(dep,t+(del||.01));l.connect(g);g.connect(o.frequency);l.start(t);l.stop(t+d+.05)};
 // notación: «A4 - C5 . E5» = corcheas; «-» prolonga la nota anterior, «.» es silencio; «|» separa compases
 const NN={C:0,D:2,E:4,F:5,G:7,A:9,B:11},nm=s=>{const m=/^([A-G])([#b]?)(-?\d)$/.exec(s);return 12*(+m[3]+1)+NN[m[1]]+(m[2]=='#'?1:m[2]=='b'?-1:0)};
 const MEL=str=>{const tk=str.replace(/\|/g,' ').trim().split(/\s+/),a=new Array(tk.length).fill(null);let last=-1;tk.forEach((x,i)=>{if(x=='-'){if(last>=0)a[last].l++}else if(x=='.')last=-1;else{a[i]={n:nm(x),l:1};last=i}});return a};
 const QQ={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],m9:[0,3,7,10,14],maj9:[0,4,7,11,14],sus:[0,5,7,10],dim:[0,3,6,9]};
 const CHD=s=>{const m=/^([A-G][#b]?)(.*)$/.exec(s),r=nm(m[1]+'3'),R=r<50?r+12:r;return{root:r,n:QQ[m[2]].map(x=>R+x)}};   // voces entre Re3 y Do5; root sirve para el bajo
 const PROG=(list,bars,turn)=>(bar)=>CHD(bar==bars-1&&turn?turn:list[bar%list.length]);
 // --- instrumentos ---
 const kickM=(c,t,out,p,f0,len)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(f0||160,t);o.frequency.exponentialRampToValueAtTime(45,t+.11);g.gain.setValueAtTime(p,t);g.gain.exponentialRampToValueAtTime(.0001,t+(len||.36));o.connect(g);g.connect(out);o.start(t);o.stop(t+(len||.36)+.04);noiseAt(c,t,.02,'highpass',3000,0,p*.25,.012,out)};
 const clap=(c,t,m,p)=>[0,.01,.021].forEach((dt,k)=>noiseAt(c,t+dt,.2,'bandpass',1350,1.2,(k==2?.4:.25)*p,k==2?.15:.03,k==2?m.sendR:m.mg));
 const hat=(c,t,out,p,open)=>noiseAt(c,t,open?.25:.05,'highpass',open?7000:8500,0,p,open?.2:.025,out);
 const crash=(c,t,m,p)=>{noiseAt(c,t,2.4,'highpass',4500,0,.14*p,2.2,m.sendR);noiseAt(c,t,2.4,'highpass',4500,0,.09*p,1.6,m.mg)};
 const roll=(c,t,m,s,p)=>{noiseAt(c,t,.1,'bandpass',1800,1,(.06+(s-8)*.025)*p,.07,m.mg)};
 const piano=(c,t,ns,d,p,out)=>ns.forEach(n=>{const f=hz(n);osc(c,'triangle',f,t,d,out,p);osc(c,'sine',f*2,t,d*.6,out,p*.35);osc(c,'sine',f*3,t,d*.3,out,p*.12)});   // piano de house: ataque seco y armónicos que se apagan
 const rhodes=(c,t,ns,d,p,out)=>ns.forEach(n=>{const f=hz(n),g=c.createGain(),l=c.createOscillator(),lg2=c.createGain();g.gain.value=.75;l.frequency.value=4.5;lg2.gain.value=.25;l.connect(lg2);lg2.connect(g.gain);l.start(t);l.stop(t+d+.05);g.connect(out);osc(c,'sine',f,t,d,g,p,0,.01);osc(c,'sine',f*2,t,d*.25,g,p*.25)});
 const padS=(c,t,ns,d,cut,out,p,cut2)=>{const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(cut,t);if(cut2)lp.frequency.linearRampToValueAtTime(cut2,t+d);lp.Q.value=1;lp.connect(out);ns.forEach(n=>[-12,0,11].forEach(dt=>osc(c,'sawtooth',hz(n),t,d,lp,p,dt,Math.min(.5,d*.3))))};
 const bassE=(c,t,n,d,p,out,cut)=>{const f=hz(n),lp=lpf(c,cut||650,1,out);osc(c,'sawtooth',f,t,d,lp,p*.7);osc(c,'sine',f,t,d,out,p)};
 const sub=(c,t,n,d,p,out)=>osc(c,'sine',hz(n),t,d,out,p,0,.02);
 // teclado de cumbia («el Korg»): dos sierras y una cuadrada, glissando desde la nota anterior y vibrato
 const keysV=(c,t,n,d,p,out,prev)=>{const lp=lpf(c,3200,0,out);[[-10,'sawtooth',1],[10,'sawtooth',1],[0,'square',.6]].forEach(([dt,ty,k])=>{const o=osc(c,ty,hz(n),t,d,lp,p*k,dt,.015);if(prev){o.frequency.setValueAtTime(hz(prev),t);o.frequency.exponentialRampToValueAtTime(hz(n),t+.07)}vib(c,o,t,d,5.6,hz(n)*.009,.12)})};
 // acordeón: tres lengüetas (una afinada alta, «musette») y la grave, por un pasa-banda; fuelle con trémolo leve
 const acc=(c,t,n,d,p,out,att)=>{const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=.5;const lp=lpf(c,4200,0,out);bp.connect(lp);[-9,0,13].forEach(dt=>{const o=osc(c,'sawtooth',hz(n),t,d,bp,p,dt,att||.03);vib(c,o,t,d,6.4,hz(n)*.003)});osc(c,'square',hz(n-12),t,d,bp,p*.35,0,att||.03)};
 // bandoneón: dos lengüetas con más cuerpo y fuelle más lento
 const band=(c,t,n,d,p,out,att)=>{const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1250;bp.Q.value=.6;const lp=lpf(c,3600,0,out);bp.connect(lp);[-8,8].forEach(dt=>{const o=osc(c,'sawtooth',hz(n),t,d,bp,p,dt,att||.012);vib(c,o,t,d,5.2,hz(n)*.004,.15)});osc(c,'square',hz(n-12),t,d,bp,p*.4,0,att||.012)};
 const violin=(c,t,n,d,p,out,att)=>{const lp=lpf(c,4600,0,out);[-6,6].forEach(dt=>{const o=osc(c,'sawtooth',hz(n),t,d,lp,p,dt,att||.12);vib(c,o,t,d,6.2,hz(n)*.007,.25)})};
 // guitarra criolla: cuerda pulsada Karplus-Strong precalculada por nota
 const KS={};const ksBuf=(c,n)=>{if(KS[n])return KS[n];const sr=c.sampleRate,f=hz(n),N=Math.max(2,Math.round(sr/f)),L=Math.floor(sr*1.8),b=c.createBuffer(1,L,sr),d=b.getChannelData(0);let lp=0;for(let i=0;i<N;i++){lp=lp*.5+(Math.random()*2-1)*.5;d[i]=lp}for(let i=N;i<L;i++)d[i]=(d[i-N]+(i>N?d[i-N-1]:0))*.4985;return KS[n]=b};
 const guit=(c,t,n,p,out,d)=>{const s=c.createBufferSource();s.buffer=ksBuf(c,n);const g=c.createGain();g.gain.setValueAtTime(p,t);g.gain.setTargetAtTime(.0001,t+(d||1.2),.15);const bp=c.createBiquadFilter();bp.type='peaking';bp.frequency.value=2400;bp.gain.value=4;s.connect(bp);bp.connect(g);g.connect(out);s.start(t);s.stop(t+(d||1.2)+.8)};
 const guiro=(c,t,p,out,larga)=>{if(larga)for(let k=0;k<5;k++)noiseAt(c,t+k*.022,.03,'bandpass',4600,1.2,p*(.6+k*.08),.018,out);else noiseAt(c,t,.05,'bandpass',5200,1,p*.8,.03,out)};   // güiro: raspado largo «chá» o corto «chi»
 const timbal=(c,t,p,out,f)=>{osc(c,'triangle',f||420,t,.14,out,p*.5);osc(c,'triangle',(f||420)*1.48,t,.1,out,p*.25);noiseAt(c,t,.15,'bandpass',2600,1,p,.1,out)};
 const conga=(c,t,p,out,f)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime((f||230)*1.25,t);o.frequency.exponentialRampToValueAtTime(f||230,t+.04);g.gain.setValueAtTime(p,t);g.gain.exponentialRampToValueAtTime(.0001,t+.22);o.connect(g);g.connect(out);o.start(t);o.stop(t+.25)};
 const campana=(c,t,p,out)=>{const lp=lpf(c,3000,0,out);[800,540].forEach(f=>osc(c,'square',f,t,.08,lp,p))};
 const chicharra=(c,t,p,out)=>{noiseAt(c,t,.2,'bandpass',2900,4,p,.16,out);const o=osc(c,'sawtooth',175,t,.16,lpf(c,2200,0,out),p*.5);vib(c,o,t,.16,38,60)};   // efecto de violín raspado típico de orquesta de tango
 const ter=(n,esc)=>{const S=[];for(let k=24;k<110;k++)if(esc.includes(k%12))S.push(k);const i=S.indexOf(n);return i>=2?S[i-2]:n-3};   // tercera diatónica abajo
 const melAt=(mel,bar,s)=>{if(s%2)return null;const k=(bar*8+(s>>1))%mel.length;return mel[k]};
 // --- HOUSE ---
 const H_CL=(()=>{const B=32,pr=PROG(['Gm7','Ebmaj7','Bb','F'],B,'F'),mel=MEL('D5 . D5 F5 . G5 F5 D5 | Eb5 . . G5 . Bb4 . . | D5 . D5 F5 . Bb5 A5 F5 | C5 . . A4 . F5 . . | D5 . F5 G5 . A5 G5 F5 | G5 . . Bb5 . G5 Eb5 . | F5 . D5 Bb4 . D5 F5 . | A5 . G5 F5 E5 . C5 .');
  return{g:'house',id:'house-clasico',nom:'House clásico',bpm:128,bars:B,lead:0,paso(c,i,t,m,ST){const bar=(i>>4)%B,s=i&15,ch=pr(bar),last=bar==B-1,brk=bar>=16&&bar<20;
   if(s%4==0&&!brk){kickM(c,t,m.mg,1);m.pad.gain.setValueAtTime(.45,t);m.pad.gain.linearRampToValueAtTime(1,t+ST*3)}
   if(!brk&&(s==4||s==12))clap(c,t,m,1);if(last&&s>=8)roll(c,t,m,s,1);
   hat(c,t,m.mg,s%2?.025:.045);if(s%4==2)hat(c,t,m.mg,.075,1);if(s%2)noiseAt(c,t,.04,'bandpass',9000,1,.03,.02,m.mg);
   if([0,3,6,10,12].includes(s))piano(c,t,ch.n,ST*(s==12?3:2),s==0?.07:.055,m.pad);   // riff de piano de los 90
   if(!brk&&(s%4==2||s==15))bassE(c,t,ch.root-12+(s==15?12:0),ST*1.8,.3,m.mg,550);
   if(brk&&s==0)padS(c,t,ch.n,ST*16,600,m.pad,.03,2400);
   if((bar>=8&&bar<16)||bar>=24){const x=melAt(mel,bar,s);if(x)piano(c,t,[x.n+12],ST*2*x.l,.06,m.lead)}
   if((bar==0||bar==8||bar==20||bar==24)&&s==0)crash(c,t,m,1)}}})();
 const H_DEEP=(()=>{const B=30,pr=PROG(['Cm9','Cm9','Fm9','Fm9','Abmaj9','Abmaj9','Gm7','Gm7'],B,'G7'),mel=MEL('G5 - - Eb5 - - Bb4 - | - - - - C5 - D5 - | Eb5 - - C5 - - Ab4 - | - - - - G4 - Bb4 - | G5 - - F5 - - Eb5 - | - - D5 - C5 - - - | Eb5 - - F5 - - G5 - | - - - - D5 - - -');
  return{g:'house',id:'house-deep',nom:'Deep house',bpm:120,bars:B,lead:1,paso(c,i,t,m,ST){const bar=(i>>4)%B,s=i&15,ch=pr(bar),last=bar==B-1;
   if(s%4==0){kickM(c,t,m.mg,.8,120,.45);m.pad.gain.setValueAtTime(.6,t);m.pad.gain.linearRampToValueAtTime(1,t+ST*3)}
   if(s==4||s==12)noiseAt(c,t,.08,'bandpass',1700,3,.12,.05,m.sendR);if(s==6||s==14)noiseAt(c,t,.04,'bandpass',2600,6,.12,.025,m.mg);   // aro (rim) y palma suave con eco
   if(s%4==2)hat(c,t,m.mg,.05,1);if(s%2)hat(c,t,m.mg,.02);
   if(s==0&&bar%2==0){const fl=650+Math.sin(bar/B*Math.PI*2)*350;padS(c,t,ch.n,ST*32,fl,m.pad,.028,fl+500)}   // colchón con filtro que respira
   if([3,10].includes(s))rhodes(c,t,ch.n.slice(1),ST*4,.05,m.lead);
   if([0,6,10].includes(s))sub(c,t,ch.root-12+(s==6?7:0),ST*(s==0?5:3),.4,m.mg);
   if(bar>=6&&!last){const x=melAt(mel,bar-6,s);if(x)rhodes(c,t,[x.n],ST*2*x.l,.07,m.lead)}
   if(last&&s==0){const s2=c.createBufferSource();s2.buffer=white(c);s2.loop=true;const bp=c.createBiquadFilter();bp.type='bandpass';bp.Q.value=3;bp.frequency.setValueAtTime(500,t);bp.frequency.exponentialRampToValueAtTime(5000,t+ST*16);const g2=c.createGain();g2.gain.setValueAtTime(.0001,t);g2.gain.exponentialRampToValueAtTime(.06,t+ST*16);s2.connect(bp);bp.connect(g2);g2.connect(m.mg);s2.start(t);s2.stop(t+ST*16)}}}})();
 const H_EN=(()=>{const B=32,pr=PROG(['Em','C','G','D'],B,'B7'),mel=MEL('E5 G5 B5 G5 E5 G5 B5 D6 | C6 B5 G5 E5 C5 E5 G5 B5 | D6 B5 G5 D5 G5 B5 D6 E6 | F#5 A5 D6 A5 F#5 A5 D6 F#6 | E6 - D6 B5 - G5 A5 B5 | C6 - B5 G5 - E5 G5 A5 | B5 - D6 B5 - G5 D6 E6 | F#6 - - E6 D6 - A5 F#5');
  return{g:'house',id:'house-energetico',nom:'House energético',bpm:128,bars:B,lead:0,paso(c,i,t,m,ST){const bar=(i>>4)%B,s=i&15,ch=pr(bar),ph=bar%8,build=ph==7;
   if(s%4==0){kickM(c,t,m.mg,1.1,180,.32);m.pad.gain.setValueAtTime(.25,t);m.pad.gain.linearRampToValueAtTime(1,t+ST*3)}
   if(s==4||s==12){clap(c,t,m,1.1);noiseAt(c,t,.15,'bandpass',2200,.8,.2,.12,m.mg)}if(build&&s>=8)roll(c,t,m,s,1.4);
   hat(c,t,m.mg,s%2?.035:.05);if(s%4==2)hat(c,t,m.mg,.09,1);
   if(s%4!=0)bassE(c,t,ch.root-12,ST*.9,.24,m.mg,900);   // bajo rodante a contratiempo en semicorcheas
   if(s==0)padS(c,t,ch.n,ST*16,2200,m.pad,.03);
   if(bar>=8){const x=melAt(mel,bar,s);if(x){const lp=lpf(c,5200,0,m.lead);[-14,-5,5,14].forEach(dt=>osc(c,'sawtooth',hz(x.n),t,ST*2*x.l,lp,.03,dt))}}   // lead de sierras
   if(ph==0&&s==0)crash(c,t,m,1.2);
   if(build&&s==0){const s2=c.createBufferSource();s2.buffer=white(c);s2.loop=true;const bp=c.createBiquadFilter();bp.type='bandpass';bp.Q.value=2;bp.frequency.setValueAtTime(600,t);bp.frequency.exponentialRampToValueAtTime(9000,t+ST*16);const g2=c.createGain();g2.gain.setValueAtTime(.0001,t);g2.gain.exponentialRampToValueAtTime(.14,t+ST*16);s2.connect(bp);bp.connect(g2);g2.connect(m.mg);s2.start(t);s2.stop(t+ST*16)}}}})();
 // --- CUMBIA ARGENTINA ---  (base en 2: güiro «chá-chiki», bombo en 1 y 3, timbal y bajo tónica-quinta)
 const cumBase=(c,t,s,ch,m,o)=>{const q=s%4;if(q==0)guiro(c,t,.07,m.mg,1);else if(q!=1)guiro(c,t,.05,m.mg);
  if(s==0||s==8)kickM(c,t,m.mg,.8,120);if(o.tumba&&(s==6||s==14))conga(c,t,.3,m.mg,o.tumba);if(o.tumba&&(s==7||s==15))noiseAt(c,t,.06,'bandpass',900,1.5,.14,.05,m.mg);
  if(s==4||s==12)timbal(c,t,o.tim||.22,m.mg);if(o.camp&&q==2)campana(c,t,.016,m.mg);
  const B=o.bajo[s];if(B)bassE(c,t,ch.root-12+B[0],ST0*B[1],.3,m.mg,o.bcut);
  if(o.chuc&&q==2){const lp=lpf(c,2300,0,m.pad);ch.n.forEach(n=>{osc(c,'square',hz(n),t,ST0*1.1,lp,.026);osc(c,'sawtooth',hz(n+12),t,ST0*1.1,lp,.012)})}};   // el «chuc» del teclado a contratiempo
 let ST0=.15;const AMEN=[9,11,0,2,4,5,8],GMAY=[7,9,11,0,2,4,6],DMEN=[2,4,5,7,9,10,1];
 const C_VIL=(()=>{const B=24,pr=PROG(['Am','Dm','G','C','F','Dm','E','E'],B,'E7'),mel=MEL('E5 - C5 E5 - A5 G5 E5 | F5 - D5 F5 - A5 G5 F5 | D5 - B4 D5 - G5 F5 D5 | E5 - C5 E5 - G5 - E5 | F5 - A5 C6 - A5 G5 F5 | D5 - F5 A5 - G5 F5 E5 | G#5 - B5 - E5 - D5 B4 | G#4 - - B4 E5 - - -');let prev=0;
  return{g:'cumbia',id:'cumbia-villera',nom:'Cumbia villera',bpm:96,bars:B,lead:1,paso(c,i,t,m,ST){ST0=ST;const bar=(i>>4)%B,s=i&15,ch=pr(bar),last=bar==B-1;
   cumBase(c,t,s,ch,m,{tim:.26,chuc:1,bajo:{0:[0,3],6:[7,2],8:[0,2],12:[7,1.5],14:[12,1.5]},bcut:500});
   if(last&&s>=8&&s%2==0)timbal(c,t,.2+(s-8)*.03,m.mg,380-(s-8)*15);   // repique de timbal antes de volver
   if(bar>=2){const x=melAt(mel,bar-2,s);if(x){keysV(c,t,x.n,ST*2*x.l*.95,.05,m.lead,prev);keysV(c,t,x.n+12,ST*2*x.l*.95,.018,m.lead,prev&&prev+12);prev=x.n}}}}})();
 const C_SFE=(()=>{const B=28,pr=PROG(['G','D','D','G','G','C','D','G'],B,'D7'),mel=MEL('B4 D5 G5 - G5 F#5 E5 D5 | A4 D5 F#5 - F#5 E5 D5 C5 | A4 C5 F#5 - E5 D5 C5 A4 | B4 - G4 B4 D5 - - - | B4 D5 G5 - A5 B5 A5 G5 | E5 G5 C6 - B5 A5 G5 E5 | F#5 - A5 - D5 - C5 A4 | G4 - B4 D5 G5 - - -');
  return{g:'cumbia',id:'cumbia-santafesina',nom:'Cumbia santafesina',bpm:112,bars:B,lead:0,paso(c,i,t,m,ST){ST0=ST;const bar=(i>>4)%B,s=i&15,ch=pr(bar),last=bar==B-1;
   cumBase(c,t,s,ch,m,{tim:.16,tumba:220,camp:1,bajo:{0:[0,2],4:[12,1],6:[7,2],10:[12,1],12:[7,2],14:[4,1.5]},bcut:800});   // bajo saltado, bien santafesino
   if(s==2||s==10){const lp=lpf(c,2600,0,m.pad);ch.n.forEach(n=>osc(c,'triangle',hz(n),t,ST*1.4,lp,.03))}   // guitarra rítmica rasgueada a contratiempo
   if(last&&s>=10)conga(c,t,.25,m.mg,260-(s-10)*12);
   if(bar>=1){const x=melAt(mel,bar-1,s);if(x){const d=ST*2*x.l*.92;acc(c,t,x.n,d,.04,m.lead);acc(c,t,ter(x.n,GMAY),d,.028,m.lead)}}}}})();   // acordeón en terceras
 const C_FUS=(()=>{const B=26,pr=PROG(['Dm','C','Bb','A7'],B,'A7'),mk=MEL('A5 - F5 A5 - D6 C6 A5 | G5 - E5 G5 - C6 Bb5 G5 | F5 - D5 F5 - Bb5 A5 F5 | E5 - C#5 E5 G5 - A5 -'),ma=MEL('D5 F5 A5 - A5 G5 F5 E5 | E5 G5 C6 - C6 Bb5 A5 G5 | D5 F5 Bb5 - A5 G5 F5 D5 | C#5 - E5 - A4 - - -');let prev=0;
  return{g:'cumbia',id:'cumbia-fusion',nom:'Cumbia fusión',bpm:104,bars:B,lead:1,paso(c,i,t,m,ST){ST0=ST;const bar=(i>>4)%B,s=i&15,ch=pr(bar),last=bar==B-1,frase=(bar>>2)%2;
   cumBase(c,t,s,ch,m,{tim:.22,tumba:240,chuc:frase==0,bajo:{0:[0,3],6:[7,2],8:[0,2],12:[7,1.5],14:[12,1.5]},bcut:600});
   if(frase==1&&(s==2||s==10)){const lp=lpf(c,2600,0,m.pad);ch.n.forEach(n=>osc(c,'triangle',hz(n),t,ST*1.4,lp,.03))}
   if(last&&s>=8&&s%2==0)timbal(c,t,.22,m.mg,400-(s-8)*18);
   if(!last){const x=melAt(frase?ma:mk,bar%4,s);if(x){const d=ST*2*x.l*.93;if(frase){acc(c,t,x.n,d,.04,m.lead);acc(c,t,ter(x.n,DMEN),d,.026,m.lead)}else{keysV(c,t,x.n,d,.05,m.lead,prev);prev=x.n}}}}}})();   // teclado y acordeón alternan frases de 4 compases
 // --- TANGO TRADICIONAL --- (marcato en 4 con acento, síncopa 3-3-2, arrastre del contrabajo; todo acústico)
 const tanBase=(c,t,s,bar,ch,nxt,m,o)=>{const syn=o.syn&&bar%4==3,hits=syn?[0,6,12]:[0,4,8,12];
  if(hits.includes(s)){const ac=s==0||(syn?s==6:s==8),p=ac?1:.55,f=hz(ch.root-12+(s==8&&!syn?7:0));osc(c,'triangle',f,t,.3,m.mg,.4*p);osc(c,'sine',f,t,.35,m.mg,.35*p);noiseAt(c,t,.03,'bandpass',600,2,.05*p,.02,m.mg);   // contrabajo pizzicato
   if(o.piano)ch.n.forEach(n=>{osc(c,'triangle',hz(n-12),t,.25,m.pad,.06*p*o.piano);osc(c,'sine',hz(n),t,.2,m.pad,.05*p*o.piano)});
   if(o.bandAc)ch.n.forEach(n=>band(c,t,n,ST0*(ac?1.6:1.1),.026*p,m.pad))}
  if(s==14){const o2=c.createOscillator(),g=c.createGain(),nx=nxt.root-12;o2.type='sawtooth';o2.frequency.setValueAtTime(hz(nx-5),t);o2.frequency.exponentialRampToValueAtTime(hz(nx),t+ST0*2);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.15,t+ST0*1.6);g.gain.exponentialRampToValueAtTime(.0001,t+ST0*2);const lp=lpf(c,600,1,m.mg);o2.connect(g);g.connect(lp);o2.start(t);o2.stop(t+ST0*2+.02)}};   // arrastre
 const T_CL=(()=>{const B=30,pr=PROG(['Am','E7','E7','Am','Dm','Am','E7','Am'],B,'E7'),mel=MEL('A4 - - C5 E5 - A5 - | G#5 - F5 - E5 - D5 - | B4 - - D5 F5 - E5 D5 | C5 - - - A4 - - - | D5 - F5 - A5 - D6 - | C6 - B5 - A5 - E5 - | F5 - E5 D5 C5 - B4 G#4 | A4 - - - - - - -');
  return{g:'tango',id:'tango-clasico',nom:'Tango clásico',bpm:120,bars:B,lead:0,paso(c,i,t,m,ST){ST0=ST;const bar=(i>>4)%B,s=i&15,ch=pr(bar),nxt=pr((bar+1)%B);
   tanBase(c,t,s,bar,ch,nxt,m,{syn:1,piano:1,bandAc:1});
   const x=melAt(mel,bar,s);if(x){const d=ST*2*x.l*.95;band(c,t,x.n,d,.05,m.lead,.05);if(bar>=8)violin(c,t,x.n+12,d+.1,.03,m.lead)}}}})();   // bandoneón y, desde la segunda vuelta, violines
 const T_CRI=(()=>{const B=28,pr=PROG(['Em','B7','B7','Em','Am','Em','B7','Em'],B,'B7'),mel=MEL('B4 - E5 - G5 - F#5 E5 | D#5 - - F#5 A5 - G5 F#5 | F#5 - E5 D#5 C5 - B4 A4 | B4 - - - G4 - - - | C5 - E5 - A5 - G5 F#5 | G5 - E5 - B4 - - - | A4 - B4 C5 D#5 - F#5 A5 | G5 - - - E5 - - -');
  return{g:'tango',id:'tango-criollo',nom:'Tango criollo',bpm:112,bars:B,lead:0,paso(c,i,t,m,ST){ST0=ST;const bar=(i>>4)%B,s=i&15,ch=pr(bar),nxt=pr((bar+1)%B);
   if([0,6,12].includes(s))guit(c,t,ch.root-12+(s==6?7:0),.45,m.mg,.6);   // bordoneo de la guitarra en 3-3-2
   if([4,10,14].includes(s))ch.n.forEach((n,k)=>guit(c,t+k*.012,n,.18,m.pad,.4));   // rasgueo de acorde
   if(s==0||s==8){const f=hz(ch.root-24+(s==8?7:0));osc(c,'triangle',f,t,.35,m.mg,.2)}
   if(s==14){const nx=nxt.root-12;guit(c,t,nx-1,.25,m.mg,.25)}   // nota de paso hacia el compás siguiente
   if(bar>=4){const x=melAt(mel,bar-4,s);if(x){const d=ST*2*x.l*.95;band(c,t,x.n,d,.05,m.lead,.05)}}else{const x=melAt(mel,bar+4,s);if(x)guit(c,t,x.n,.3,m.lead,.8)}}}})();   // la guitarra presenta, después canta el bandoneón
 const T_ORQ=(()=>{const B=26,pr=PROG(['Dm','Gm','A7','Dm','Bb','Gm','A7','Dm'],B,'A7'),mel=MEL('D5 - - - F5 - A5 - | Bb5 - - - G5 - - - | A5 - G5 F5 E5 - C#5 - | D5 - - - - - A4 - | Bb4 - D5 - F5 - Bb5 - | A5 - G5 - Bb5 - G5 - | E5 - F5 G5 A5 - C#6 - | D6 - - - - - - -');
  return{g:'tango',id:'tango-orquestal',nom:'Tango orquestal',bpm:104,bars:B,lead:0,paso(c,i,t,m,ST){ST0=ST;const bar=(i>>4)%B,s=i&15,ch=pr(bar),nxt=pr((bar+1)%B);
   tanBase(c,t,s,bar,ch,nxt,m,{syn:1,piano:.8,bandAc:0});
   if(s==0)ch.n.forEach(n=>violin(c,t,n,ST*16,.014,m.pad,.3));   // cuerdas en divisi sosteniendo la armonía
   if(bar%4==2&&(s==4||s==12))chicharra(c,t,.07,m.mg);
   const x=melAt(mel,bar,s);if(x){const d=ST*2*x.l*.97;violin(c,t,x.n,d+.1,.045,m.lead);violin(c,t,x.n+12,d+.1,.02,m.lead)}
   if(s%4==2){const y=melAt(mel,bar,s-2);if(y)band(c,t,ter(y.n,DMEN)-12,ST*1.6,.03,m.lead,.03)}}}})();   // contracanto del bandoneón
 const VOLP={'house-clasico':1.3,'cumbia-villera':1.75,'cumbia-santafesina':1.5,'cumbia-fusion':1.45,'tango-clasico':1.8,'tango-criollo':1.4,'tango-orquestal':1.9};   // volumen parejo: medido el nivel medio de cada pista, todas quedan en torno al del house
 const PISTAS=[H_CL,H_DEEP,H_EN,C_VIL,C_SFE,C_FUS,T_CL,T_CRI,T_ORQ],GEN={house:PISTAS.slice(0,3),cumbia:PISTAS.slice(3,6),tango:PISTAS.slice(6)};
 let est=rd('vest')||'v';if(est!='v'&&!GEN[est])est='v';
 const elegir=()=>{const L=est=='v'?PISTAS:GEN[est],k='vestN'+(est=='v'?'':':'+est),n=(+rd(k)||0)%L.length;wr(k,String(n+1));return L[n]};   // cada vez que vuelve a sonar, la pista siguiente (Variado recorre las 9)
 const musOn=()=>{const c=ctx();if(!c||mus||!mu||c.state!='running')return;const E=FORZ||elegir(),ST=60/E.bpm/4;M=mBuild(c,ST,VOLP[E.id]);M.ls.gain.value=E.lead?1:0;mus={i:0,t:c.currentTime+.1,m:M,E};lg('musica');lg('musica-'+E.id);mus.h=setInterval(()=>{if(!mus)return;while(mus.t<c.currentTime+.2){E.paso(c,mus.i,mus.t,M,ST);mus.i=(mus.i+1)%(E.bars*16);mus.t+=ST}},50)};
 const musOff=()=>{if(!mus)return;const m=mus;mus=null;clearInterval(m.h);try{const t=C.currentTime,g=m.m.mg.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(.0001,t+.6);setTimeout(()=>{try{m.m.mg.disconnect()}catch(e){}},900)}catch(e){}};
 const inMenu=()=>{const g=document.getElementById('gm');return!g||g.hidden};
 const musChk=()=>{if(mu&&!run&&C&&C.state=='running'&&!document.hidden&&inMenu())musOn();else musOff()};
 const api={
  wx(k){if(k===wxk)return;wxk=k;wxStart()},
  on(k,s){if(k=='shot'){uhh(.16);roar(.07,1.2)}else if(k=='foul')whistle(1,.35);else if(k=='red'){if(s===0){lg('abucheo-roja');abucheo(0,2.4,.28,14)}else{lg('festejo-roja');applause(0,3,.3);crowd({dur:1.6,n:12,f:[220,300],p:.2,v:[[0,'e'],[.8,'o']]});whistles(0,1.5,5,.03,'fest')}}},
  goal(side,sh){if(side===1){lg('gol-en-contra');dip=1;ambSet(.25);if(AUD.contra&&AUD.contra.length)tocar(tomar('contra'),0,.55,.3);else uhh(.4,1);abucheo(1.6,3.2,.2,12);setTimeout(()=>{dip=0;ambSet(1.5)},6000);return}lg('gol');const tk=tomar('gol');if(tk){tocar(tk,0,.7,.2);lg('gol-archivo');avalancha(.1,.35);applause(.9,8,.5);whistles(1,3,14,.045,'fest')}else gritoGol(0,.62);if(!isHome&&sh){whistles(.6,3,30,.03,'boo')}   // de visitante, la hinchada local silba tu gol
   if(sh&&sh[0]===sh[1])setTimeout(()=>canto('huevo','huevo:'+nPart+':'+sh[0],.5),4200)},   // gol del empate: «¡Ponga huevo que ganamos!»   // gol tuyo: grito de gol, aplausos y cántico; en contra: lamento y silbatina
  st(min,d,home){const n=home&&d<0&&min>=70?1:0;if(n!==tens){tens=n;if(n)lg('murmullo');ambSet(2)}},   // perdiendo de local en el final: la tribuna se pone nerviosa (baja, sin cánticos)
  champ(){const c=ctx(),k='campeon:'+Math.floor(Date.now()/60000);if(CDONE.has(k))return;lg('campeon');whistle(3,.4);ovacion(1.6,.75);setTimeout(()=>canto('campeon',k,.55),2600)},   // la escena de campeón: «¡Dale campeón!» una sola vez
  clac(){const c=ok();if(!c)return;const t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(900,t);o.frequency.exponentialRampToValueAtTime(320,t+.07);g.gain.setValueAtTime(.18,t);g.gain.exponentialRampToValueAtTime(.001,t+.09);o.connect(g);g.connect(FXIN);o.start(t);o.stop(t+.1)},
  ph(ph,d,home){const play=ph=='m1'||ph=='m2'||ph=='pso';if(typeof SIM!='undefined'&&SIM)SIM.snd=api.on;if(play){if(ph=='m1'&&!run)nPart++;isHome=home!==false;run=1;musOff();ambStart();if(ph!='pso')whistle(1,.5)}else{if(run&&(ph=='ht'||ph=='fin'||ph=='psel'||ph=='awd')){whistle(3,.45);if(ph=='fin'||ph=='awd'){if(d>=3){setTimeout(()=>canto('afano','fin:'+nPart,.55),1500);applause(1.4,6,.4)}else if(d<=-3){setTimeout(()=>canto('concha','fin:'+nPart,.55),1500);whistles(1.4,4,30,.03,'boo')}else if(d>0){lg('ovacion');ovacion(1.5,.6)}else if(d<0&&home){lg('silbidos-final');abucheo(1.5,4.8,.3,30)}}else if(ph=='ht')applause(1.4,4,.18)}run=0;tens=0;ambStop();wxStop()}if(play)wxStart()},
  vol(k,v){v=Math.max(0,Math.min(2,+v||0));if(k=='fx'){fx=v;if(v)fxPrev=v;wr('vfx',String(v));wr('mute',v?'0':'1');if(FX)FX.gain.value=FXV[v];if(!v){ambStop();wxStop()}else if(run){ambStart();wxStart()}}else{mu=v;wr('vmu',String(v));if(MU)MU.gain.value=MUV[v];musChk()}},
  toggle(){api.vol('fx',fx?0:fxPrev);return!fx},
  unlock(){const c=ctx();if(c&&c.state=='suspended')c.resume().then(musChk,()=>{});if(c){setTimeout(preRender,1500);setTimeout(cargarBanco,2500)}if(run&&fx)ambStart();musChk()},
  get muted(){return!fx},get fx(){return fx},get mu(){return mu},get musica(){return!!mus},get estilo(){return est},get sonando(){return mus?mus.E.id:null},get pistas(){return PISTAS.map(E=>({id:E.id,nom:E.nom,g:E.g,bpm:E.bpm,bars:E.bars,seg:E.bars*4*60/E.bpm}))},
  setEstilo(v){est=GEN[v]?v:'v';wr('vest',est);musOff();setTimeout(musChk,650)},get log(){return LOG.slice()},get listos(){return Object.keys(PRE)},get banco(){return Object.fromEntries(Object.entries(AUD).map(([k,v])=>[k,v.length]))},canto(k,clave){return canto(k,clave,.55)},
  // solo para pruebas: forzar una pista, saltar al último compás y medir el nivel de la música
  _pista(id){FORZ=PISTAS.find(E=>E.id==id)||null;musOff();setTimeout(musChk,650)},_alFinal(){if(mus){mus.i=(mus.E.bars-1)*16}},get _paso(){return mus?mus.i:-1},_nivel(){if(!AN)return 0;const a=new Float32Array(AN.fftSize);AN.getFloatTimeDomainData(a);let q=0;for(const x of a)q+=x*x;return Math.sqrt(q/a.length)},_libre(){cantoHasta=0},get silbidos(){return silbN}};
 if(typeof document!='undefined'){setInterval(musChk,700);document.addEventListener('visibilitychange',musChk)}
 return api})();
