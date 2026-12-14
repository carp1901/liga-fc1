/* global SIM */
/* Sonido del juego, todo sintetizado con WebAudio (sin archivos):
   - Efectos (bus «Efectos»): tribuna con reverberación de estadio. Voces de hinchada con formantes de vocales
     (el «¡GOOOL!», el «uuuh», el abucheo), aplausos granulares, silbatina de silbidos individuales y bombos de cancha.
   - Música del menú (bus «Música»): estilo menú de juego de fútbol: bombo en negras, palmas, sintes anchos con
     «bombeo», bajo en corcheas, guitarra distorsionada y melodía con eco. 16 compases en La menor (Am-F-C-G).
   Global SND: lo usa index.html. Arranca con el primer toque (regla de autoplay de los navegadores). */
const SND=(()=>{let C=null,FX=null,FXIN=null,REV=null,MU=null,MREV=null,amb=null,run=0,tens=0,dip=0,mus=null,cant=0;const LOG=[],lg=k=>{LOG.push(k);if(LOG.length>30)LOG.shift()};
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
   MU=C.createGain();MU.gain.value=MUV[mu];MU.connect(cm);MREV=C.createConvolver();MREV.buffer=impulse(C,1.8,4);const mg=C.createGain();mg.gain.value=.3;MREV.connect(mg);mg.connect(MU)}catch(e){C=null}return C};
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
 const cantLoop=s=>{clearTimeout(cant);cant=setTimeout(()=>{if(!amb||!run)return;if(!tens&&!dip){lg('cantico');cantico(0,2,.09)}cantLoop(R(18,32))},s*1000)};   // en el partido la hinchada canta cada tanto (no cuando va perdiendo de local al final)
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
 const gritoGol=(at,p)=>{   // «¡GOOOOOOL!» de toda la tribuna, avalancha de bombos, aplausos, silbidos de festejo y el «o-lé»
  if(playBuf('gol',at,p*.95,.18)){lg('gol-pre')}else crowd({...GOLV,at,n:26,p,wet:.2});
  roar(p*.25,5,at);avalancha(at+.1,p*.55);applause(at+.9,8,p*.8);whistles(at+1,3,14,p*.07,'fest');cantico(at+4.6,3,p*.6)};
 const uhh=(p,dn)=>{if(dn&&playBuf('uhh',0,p*1.1,.3))return;crowd({dur:dn?2.2:1.4,n:dn?16:10,f:dn?[200,280]:[190,290],p,env:dn?[[0,0],[.15,1],[.9,.7],[2.2,0]]:[[0,0],[.3,1],[.8,.8],[1.4,0]],bend:dn?[[0,1.25],[2,.68]]:[[0,.9],[.5,1.12],[1.3,.82]],v:dn?[[0,'o'],[.8,'u']]:[[0,'u'],[.4,'o']],breath:.4})};
 const abucheo=(at,dur,p,nw)=>{   // lluvia de silbidos (cientos de hinchas) y abucheo grave
  const s1=playBuf('silb',at,p*1.25,.35,dur),s2=playBuf('boo',at,p*.7,.35,dur);if(s1)lg('silbatina-pre');
  if(!s2)crowd({at,dur,n:18,f:[115,185],p,env:[[0,0],[.5,1],[dur*.75,.9],[dur,0]],bend:[[0,1],[dur,.88]],v:[[0,'u']],breath:.3});if(!s1)whistles(at,dur,nw,p*.12,'boo')};
 const ovacion=(at,p)=>{applause(at,8.5,p*.9);if(!playBuf('gol',at+.2,p*.45,.3,4.4))crowd({at,dur:4.2,n:22,f:[220,320],p:p*.8,env:[[0,0],[.4,1],[3,.8],[4.2,0]],bend:[[0,.9],[.6,1.06],[4,.95]],v:[[0,'o'],[1.5,'e'],[3,'o']],breath:.4});whistles(at+.3,4,16,p*.08,'fest');cantico(at+2.2,3,p*.55)};
 let wxk=0,wl=null;const wxStop=()=>{if(wl){try{wl.stop()}catch(e){}wl=null}},wxStart=()=>{const c=ctx();wxStop();if(!c||!fx||!run||(wxk!=2&&wxk!=3))return;const s=c.createBufferSource();s.buffer=brown(c);s.loop=true;const f=c.createBiquadFilter();f.type=wxk==2?'highpass':'lowpass';f.frequency.value=wxk==2?2400:380;const g=c.createGain();g.gain.value=wxk==2?.2:.14;s.connect(f);f.connect(g);g.connect(FXIN);s.start();wl=s};
 // ---------- música del menú: 3 estilos instrumentales (house, cumbia argentina, tango), elegibles en Ajustes ----------
 const _=0;let M=null;
 const mBuild=(c,ST)=>{const mg=c.createGain();mg.gain.setValueAtTime(.0001,c.currentTime);mg.gain.linearRampToValueAtTime(.5,c.currentTime+1.5);mg.connect(MU);const sendR=c.createGain();sendR.connect(MREV);
  const pad=c.createGain();pad.connect(mg);const pr=c.createGain();pr.gain.value=.5;pad.connect(pr);pr.connect(sendR);
  const dl=c.createDelay(1);dl.delayTime.value=ST*3;const fb=c.createGain();fb.gain.value=.33;const dw=c.createGain();dw.gain.value=.3;dl.connect(fb);fb.connect(dl);dl.connect(dw);dw.connect(mg);   // eco de corchea con puntillo
  const lead=c.createGain();lead.connect(mg);const ls=c.createGain();ls.gain.value=0;lead.connect(ls);ls.connect(dl);const lr=c.createGain();lr.gain.value=.4;lead.connect(lr);lr.connect(sendR);
  return{mg,sendR,pad,lead,ls}};
 const osc=(c,type,f,t,d,out,p,det,att)=>{const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;if(det)o.detune.value=det;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+(att||.006));g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.02);return o};
 const lpf=(c,f,q,out)=>{const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=f;if(q)b.Q.value=q;b.connect(out);return b};
 const kickM=(c,t,out,p,f0)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(f0||160,t);o.frequency.exponentialRampToValueAtTime(45,t+.11);g.gain.setValueAtTime(p,t);g.gain.exponentialRampToValueAtTime(.0001,t+.36);o.connect(g);g.connect(out);o.start(t);o.stop(t+.4);noiseAt(c,t,.02,'highpass',3000,0,p*.25,.012,out)};
 const vib=(c,o,t,d,hzv,dep)=>{const l=c.createOscillator(),g=c.createGain();l.frequency.value=hzv;g.gain.value=dep;l.connect(g);g.connect(o.frequency);l.start(t);l.stop(t+d+.05)};
 /* HOUSE (126): bombo en negras, palmas en 2 y 4, hi-hat abierto a contratiempo, bajo rodante, acordes «stab» de séptima
    y una línea ácida tipo 303 que abre y cierra el filtro. Intro, cuerpo, corte con subida y vuelta. */
 const HOUSE={bpm:126,bars:16,lead:0,paso(c,i,t,m,ST){const bar=(i>>4)&15,s=i&15,sec=bar<4?'in':bar<12?'A':bar<14?'br':'A',full=sec=='A',dm=(bar&3)>=2,root=dm?38:33,CH=dm?[53,57,60,62]:[55,60,64,67];
   if(full||(sec=='in'&&bar>=1))if(s%4==0){kickM(c,t,m.mg,1);m.pad.gain.setValueAtTime(.3,t);m.pad.gain.linearRampToValueAtTime(1,t+ST*3)}
   if((full||bar==3)&&(s==4||s==12))[0,.01,.021].forEach((dt,k)=>noiseAt(c,t+dt,.2,'bandpass',1350,1.2,k==2?.4:.25,k==2?.15:.03,k==2?m.sendR:m.mg));
   noiseAt(c,t,.05,'highpass',8500,0,(s%2?.025:.05)*(sec=='br'?.4:1),.025,m.mg);if(sec!='br'&&s%4==2)noiseAt(c,t,.25,'highpass',7000,0,.08,.2,m.mg);
   if(s==0&&sec!='A'){const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(400+bar*250,t);lp.frequency.linearRampToValueAtTime(800+bar*300,t+ST*16);lp.connect(m.pad);CH.forEach(n=>[-12,0,12].forEach(dt=>osc(c,'sawtooth',hz(n),t,ST*16,lp,.035,dt,.6)))}   // colchón en intro y corte
   if(full&&[3,6,11,14].includes(s)){const lp=c.createBiquadFilter();lp.type='lowpass';lp.Q.value=4;lp.frequency.setValueAtTime(2600,t);lp.frequency.exponentialRampToValueAtTime(600,t+.2);lp.connect(m.lead);CH.forEach(n=>{osc(c,'sawtooth',hz(n),t,.22,lp,.05,-7);osc(c,'square',hz(n),t,.22,lp,.03,7)})}   // stabs
   if((full||(sec=='in'&&bar>=2))&&(s%4==2||s==15)){const f=hz(root+(s==15?12:0));const lp=lpf(c,500,2,m.mg);osc(c,'sawtooth',f,t,ST*1.8,lp,.28);osc(c,'sine',f,t,ST*1.8,m.mg,.32)}   // bajo a contratiempo
   if(bar>=6){const AC=[0,0,12,0,3,0,7,12,0,15,10,0,3,0,12,7],n=AC[s],acc=s%3==0,sw=(bar-6)%8,cut=350+Math.sin(sw/8*Math.PI)*2600+(acc?700:0);const lp=c.createBiquadFilter();lp.type='lowpass';lp.Q.value=14;lp.frequency.setValueAtTime(cut,t);lp.frequency.exponentialRampToValueAtTime(Math.max(200,cut*.35),t+ST*.9);const g=c.createGain();g.gain.value=sec=='br'?.6:1;lp.connect(g);g.connect(m.mg);osc(c,'sawtooth',hz(45+n),t,ST*(s%4==3?1.6:.85),lp,acc?.12:.07)}   // línea ácida
   if(bar==12&&s==0){const s2=c.createBufferSource();s2.buffer=white(c);s2.loop=true;const bp=c.createBiquadFilter();bp.type='bandpass';bp.Q.value=2;bp.frequency.setValueAtTime(300,t);bp.frequency.exponentialRampToValueAtTime(8000,t+ST*32);const g2=c.createGain();g2.gain.setValueAtTime(.0001,t);g2.gain.exponentialRampToValueAtTime(.15,t+ST*32);s2.connect(bp);bp.connect(g2);g2.connect(m.mg);s2.start(t);s2.stop(t+ST*32)}
   if((bar==4||bar==14)&&s==0){noiseAt(c,t,2.4,'highpass',4500,0,.14,2.2,m.sendR);noiseAt(c,t,2.4,'highpass',4500,0,.09,1.6,m.mg)}}};
 // tercera diatónica abajo en La menor armónica (las terceras paralelas del teclado de cumbia)
 const ESC=[];for(let n=30;n<110;n++)if([9,11,0,2,4,5,8].includes(n%12))ESC.push(n);const ter=n=>{const k=ESC.indexOf(n);return k>=2?ESC[k-2]:n-3};
 /* CUMBIA ARGENTINA (98): güira raspando «chá-chiki», bombo en 1 y 3, congas y timbal, campana, bajo tónica-quinta y
    teclado con vibrato tocando la melodía en terceras sobre Am-G-F-E (cadencia andaluza), más el «chuc» a contratiempo. */
 const CUMBIA={bpm:98,bars:16,lead:1,paso(c,i,t,m,ST){const bar=(i>>4)&15,s=i&15,sec=bar<2?'in':bar<12?'A':bar<14?'br':'A',full=sec=='A',k4=bar&3,ROOT=[45,43,41,40][k4],CH=[[57,60,64],[55,59,62],[53,57,60],[56,59,64]][k4],
   MEL=[76,_,74,72,74,_,72,71, 74,_,72,71,72,_,71,69, 72,_,71,69,71,_,69,68, 71,_,_,68,64,_,_,_];
   const q=s%4;noiseAt(c,t,.12,'highpass',q==0?4200:5200,0,q==0?.09:q==1?0:.06,q==0?.1:.035,m.mg);   // güira
   if(s==0||s==8)kickM(c,t,m.mg,.85,120);
   if(s==6||s==14){osc(c,'sine',230,t,.2,m.mg,.25);osc(c,'sine',350,t,.12,m.mg,.08)}if(s==7||s==15)noiseAt(c,t,.06,'bandpass',900,1.5,.18,.05,m.mg);   // congas: tono abierto y golpe
   if(s==4||s==12){noiseAt(c,t,.15,'bandpass',2600,1,.22,.1,m.mg);osc(c,'triangle',420,t,.12,m.mg,.12);osc(c,'triangle',620,t,.1,m.mg,.06)}   // timbal
   if(sec=='br'&&bar==13&&s>=8){osc(c,'triangle',380-(s-8)*20,t,.1,m.mg,.13);noiseAt(c,t,.08,'bandpass',2400,1,.12,.06,m.mg)}   // repique antes de volver
   if(full&&q==2){const lp=lpf(c,3000,0,m.mg);[800,540].forEach(f=>osc(c,'square',f,t,.08,lp,.018))}   // campana
   if(bar>=1){const B={0:[0,3],6:[7,2],8:[0,2],12:[7,1.5],14:[12,1.5]}[s];if(B){const f=hz(ROOT-12+B[0]),lp=lpf(c,700,1,m.mg);osc(c,'sawtooth',f,t,ST*B[1],lp,.2);osc(c,'sine',f,t,ST*B[1],m.mg,.3)}}   // bajo
   if(sec!='in'&&q==2){const lp=lpf(c,2200,0,m.pad);CH.forEach(n=>{osc(c,'square',hz(n),t,ST*1.1,lp,.03);osc(c,'sawtooth',hz(n+12),t,ST*1.1,lp,.015)})}   // el «chuc» del teclado
   if(full&&s%2==0){const n=MEL[k4*8+(s>>1)];if(n){const L=ST*(MEL[k4*8+(s>>1)+1]===_?3.6:1.8),lp=lpf(c,3200,0,m.lead);[n,ter(n)].forEach((x,j)=>[-12,12].forEach(dt=>{const o=osc(c,j?'square':'sawtooth',hz(x),t,L,lp,j?.035:.045,dt,.02);vib(c,o,t,L,6,hz(x)*.008)}))}}}};   // teclado en terceras
 /* TANGO (118, en 4): marcato con acento en contrabajo y piano, síncopa 3-3-2 en compases alternos, bandoneón (lengüetas
    con fuelle y vibrato) en la melodía y los acordes, violín en la segunda vuelta y el «arrastre» del contrabajo. */
 const TANGO={bpm:118,bars:16,lead:0,paso(c,i,t,m,ST){const bar=(i>>4)&15,s=i&15,k8=bar&7,ROOT=[38,33,38,38,31,38,33,38][k8],CH=[[62,65,69],[61,64,67],[62,65,69],[62,65,69],[62,67,70],[62,65,69],[61,64,67],[62,65,69]][k8],
   MEL=[74,_,73,74,77,_,74,_, 73,_,_,76,79,_,76,73, 74,_,77,_,81,_,79,77, 76,74,_,_,_,_,_,_, 79,_,77,_,74,_,70,_, 77,_,76,74,69,_,_,_, 73,_,76,_,79,_,82,_, 81,_,_,_,74,_,_,_],
   syn=bar%2==1&&bar>=2,hits=syn?[0,6,12]:[0,4,8,12];
   const band=(n,t0,L,p,att,out)=>{const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1300;bp.Q.value=.6;const lp=lpf(c,3800,0,out);bp.connect(lp);[-9,9].forEach(dt=>{const o=osc(c,'sawtooth',hz(n),t0,L,bp,p,dt,att);vib(c,o,t0,L,5.5,hz(n)*.004)});osc(c,'square',hz(n-12),t0,L,bp,p*.4,0,att)};   // bandoneón: dos lengüetas y la grave
   if(hits.includes(s)){const ac=s==0||(syn?s==6:s==8),p=ac?1:.6;const f=hz(ROOT-12+(s==8&&!syn?7:0));osc(c,'triangle',f,t,.3,m.mg,.4*p);osc(c,'sine',f,t,.35,m.mg,.35*p);noiseAt(c,t,.03,'bandpass',600,2,.05*p,.02,m.mg);   // contrabajo pizzicato
    CH.forEach(n=>{osc(c,'triangle',hz(n-12),t,.25,m.pad,.06*p);osc(c,'sine',hz(n),t,.2,m.pad,.05*p)});noiseAt(c,t,.02,'highpass',3000,0,.03*p,.01,m.pad);   // piano marcato
    if(bar>=2)CH.forEach(n=>band(n,t,ST*(ac?1.6:1.1),.03*p,.012,m.pad))}   // bandoneón staccato
   if(s==14&&bar>=1){const o=c.createOscillator(),g=c.createGain(),nx=[38,33,38,38,31,38,33,38][(k8+1)&7]-12;o.type='sawtooth';o.frequency.setValueAtTime(hz(nx-5),t);o.frequency.exponentialRampToValueAtTime(hz(nx),t+ST*2);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.16,t+ST*1.6);g.gain.exponentialRampToValueAtTime(.0001,t+ST*2);const lp=lpf(c,600,1,m.mg);o.connect(g);g.connect(lp);o.start(t);o.stop(t+ST*2+.02)}   // arrastre
   if(bar>=4&&s%2==0){const n=MEL[k8*8+(s>>1)];if(n){let L=1;while(MEL[k8*8+(s>>1)+L]===_&&(s>>1)+L<8)L++;const d=ST*2*L*.95;band(n,t,d,.05,.05,m.lead);
    if(bar>=8){const o=osc(c,'sawtooth',hz(n+12),t,d+.1,lpf(c,4200,0,m.lead),.035,0,.14);vib(c,o,t,d,6.2,hz(n+12)*.007)}}}}};   // melodía en bandoneón y violín
 const ESTILOS={house:HOUSE,cumbia:CUMBIA,tango:TANGO},EORD=['house','cumbia','tango'];
 let est=rd('vest')||'v';if(est!='v'&&!ESTILOS[est])est='v';
 const elegir=()=>{if(est!='v')return est;let k=(+rd('vestN')||0)%3;wr('vestN',String(k+1));return EORD[k]};   // «Variado»: cada vez que vuelve a sonar, el siguiente estilo
 const musOn=()=>{const c=ctx();if(!c||mus||!mu||c.state!='running')return;const nom=elegir(),E=ESTILOS[nom],ST=60/E.bpm/4;M=mBuild(c,ST);M.ls.gain.value=E.lead?0:1;mus={i:0,t:c.currentTime+.1,m:M,nom};lg('musica');lg('musica-'+nom);mus.h=setInterval(()=>{if(!mus)return;while(mus.t<c.currentTime+.2){E.paso(c,mus.i,mus.t,M,ST);mus.i=(mus.i+1)%(E.bars*16);mus.t+=ST}},50)};
 const musOff=()=>{if(!mus)return;const m=mus;mus=null;clearInterval(m.h);try{const t=C.currentTime,g=m.m.mg.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(.0001,t+.6);setTimeout(()=>{try{m.m.mg.disconnect()}catch(e){}},900)}catch(e){}};
 const inMenu=()=>{const g=document.getElementById('gm');return!g||g.hidden};
 const musChk=()=>{if(mu&&!run&&C&&C.state=='running'&&!document.hidden&&inMenu())musOn();else musOff()};
 const api={
  wx(k){if(k===wxk)return;wxk=k;wxStart()},
  on(k,s){if(k=='shot'){uhh(.16);roar(.07,1.2)}else if(k=='foul')whistle(1,.35);else if(k=='red'){if(s===0){lg('abucheo-roja');abucheo(0,2.4,.28,14)}else{lg('festejo-roja');applause(0,3,.3);crowd({dur:1.6,n:12,f:[220,300],p:.2,v:[[0,'e'],[.8,'o']]});whistles(0,1.5,5,.03,'fest')}}},
  goal(side){if(side===1){lg('gol-en-contra');dip=1;ambSet(.25);uhh(.4,1);abucheo(1.6,3.2,.2,12);setTimeout(()=>{dip=0;ambSet(1.5)},6000);return}lg('gol');gritoGol(0,.62)},   // gol tuyo: grito de gol, aplausos y cántico; en contra: lamento y silbatina
  st(min,d,home){const n=home&&d<0&&min>=70?1:0;if(n!==tens){tens=n;if(n)lg('murmullo');ambSet(2)}},   // perdiendo de local en el final: la tribuna se pone nerviosa (baja, sin cánticos)
  champ(){lg('campeon');whistle(3,.4);ovacion(1.6,.75);setTimeout(()=>gritoGol(0,.5),7000)},
  clac(){const c=ok();if(!c)return;const t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(900,t);o.frequency.exponentialRampToValueAtTime(320,t+.07);g.gain.setValueAtTime(.18,t);g.gain.exponentialRampToValueAtTime(.001,t+.09);o.connect(g);g.connect(FXIN);o.start(t);o.stop(t+.1)},
  ph(ph,d,home){const play=ph=='m1'||ph=='m2'||ph=='pso';if(typeof SIM!='undefined'&&SIM)SIM.snd=api.on;if(play){run=1;musOff();ambStart();if(ph!='pso')whistle(1,.5)}else{if(run&&(ph=='ht'||ph=='fin'||ph=='psel'||ph=='awd')){whistle(3,.45);if(ph=='fin'||ph=='awd'){if(d>0){lg('ovacion');ovacion(1.5,.6)}else if(d<0&&home){lg('silbidos-final');abucheo(1.5,4.8,.3,30)}}else if(ph=='ht')applause(1.4,4,.18)}run=0;tens=0;ambStop();wxStop()}if(play)wxStart()},
  vol(k,v){v=Math.max(0,Math.min(2,+v||0));if(k=='fx'){fx=v;if(v)fxPrev=v;wr('vfx',String(v));wr('mute',v?'0':'1');if(FX)FX.gain.value=FXV[v];if(!v){ambStop();wxStop()}else if(run){ambStart();wxStart()}}else{mu=v;wr('vmu',String(v));if(MU)MU.gain.value=MUV[v];musChk()}},
  toggle(){api.vol('fx',fx?0:fxPrev);return!fx},
  unlock(){const c=ctx();if(c&&c.state=='suspended')c.resume().then(musChk,()=>{});if(c)setTimeout(preRender,1500);if(run&&fx)ambStart();musChk()},
  get muted(){return!fx},get fx(){return fx},get mu(){return mu},get musica(){return!!mus},get estilo(){return est},get sonando(){return mus?mus.nom:null},
  setEstilo(v){est=ESTILOS[v]?v:'v';wr('vest',est);musOff();setTimeout(musChk,650)},get log(){return LOG.slice()},get listos(){return Object.keys(PRE)},get silbidos(){return silbN}};
 if(typeof document!='undefined'){setInterval(musChk,700);document.addEventListener('visibilitychange',musChk)}
 return api})();
