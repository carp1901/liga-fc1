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
 const crowd=o=>{const c=ok();if(!c)return;const t0=c.currentTime+(o.at||0),d=o.dur,n=o.n||16,env=o.env||[[0,0],[.15,1],[d*.7,1],[d,0]],bend=o.bend||[[0,1]],vv=o.v||[[0,'o']];
  for(let side=0;side<2;side++){const sum=c.createGain();sum.gain.value=1.6/Math.sqrt(n);const eg=c.createGain();eg.gain.setValueAtTime(.0001,t0);env.forEach(([t,l])=>eg.gain.linearRampToValueAtTime(Math.max(.0001,l*o.p),t0+t));
   const pn=c.createStereoPanner();pn.pan.value=(side?1:-1)*(o.pan??.55);eg.connect(pn);pn.connect(dest(c,o.wet??.4));
   for(let k=0;k<3;k++){const bp=c.createBiquadFilter();bp.type='bandpass';bp.Q.value=k?7:5;const F=bp.frequency;F.setValueAtTime(VOC[vv[0][1]][k]*R(.96,1.04),t0);vv.slice(1).forEach(([t,v])=>F.linearRampToValueAtTime(VOC[v][k],t0+t));const fg=c.createGain();fg.gain.value=FG[k]*(k?2.2:1.4);sum.connect(bp);bp.connect(fg);fg.connect(eg)}
   for(let i=0;i<n/2;i++){const os=c.createOscillator(),lf=c.createOscillator(),lg2=c.createGain(),og=c.createGain(),f0=R(o.f[0],o.f[1]),j=R(0,o.jit??.12);os.type='sawtooth';os.frequency.setValueAtTime(f0*bend[0][1],t0);bend.slice(1).forEach(([t,m])=>os.frequency.linearRampToValueAtTime(f0*m*R(.98,1.02),t0+t+j*.5));lf.frequency.value=R(4,7.5);lg2.gain.value=f0*R(.012,.03);lf.connect(lg2);lg2.connect(os.frequency);og.gain.setValueAtTime(0,t0);og.gain.linearRampToValueAtTime(R(.5,1),t0+j+.03);os.connect(og);og.connect(sum);os.start(t0);lf.start(t0);os.stop(t0+d+.1);lf.stop(t0+d+.1)}
   const s=c.createBufferSource();s.buffer=white(c);s.loop=true;const ng=c.createGain();ng.gain.value=(o.breath??.35);s.connect(ng);ng.connect(sum);s.start(t0,R(0,1.5));s.stop(t0+d+.1)}};   // aire: un grito de tribuna es más soplido que nota
 const applause=(at,dur,p,wet)=>{const c=ok();if(!c)return;const t=c.currentTime+at,s=c.createBufferSource();s.buffer=claps(c);s.loop=true;s.playbackRate.value=R(.95,1.05);const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=380;const pk=c.createBiquadFilter();pk.type='peaking';pk.frequency.value=1900;pk.gain.value=4;const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+.6);g.gain.setValueAtTime(p,t+dur*.55);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(hp);hp.connect(pk);pk.connect(g);g.connect(dest(c,wet??.35));s.start(t,R(0,3));s.stop(t+dur+.1)};
 // silbatina: cada hincha con su silbido (de dedos: sostenido y tembloroso) o, en el festejo, el «fiu-fiu» que sube y baja
 const whistles=(at,dur,n,p,kind)=>{const c=ok();if(!c)return;const T=c.currentTime+at;for(let i=0;i<n;i++){const t=T+R(0,dur*.75),fe=kind=='fest',L=fe?R(.25,.5):R(.5,1.5),f=R(1900,3500),o=c.createOscillator(),v=c.createOscillator(),vg=c.createGain(),g=c.createGain(),pn=c.createStereoPanner(),F=o.frequency;o.type='sine';
   if(fe){F.setValueAtTime(f*.65,t);F.exponentialRampToValueAtTime(f*1.12,t+L*.5);F.exponentialRampToValueAtTime(f*.75,t+L)}else{F.setValueAtTime(f*.88,t);F.exponentialRampToValueAtTime(f,t+.07);F.setValueAtTime(f,t+L*.75);F.exponentialRampToValueAtTime(f*.86,t+L)}
   v.frequency.value=R(5,10);vg.gain.value=f*R(.004,.014);v.connect(vg);vg.connect(F);const pp=p*R(.45,1);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(pp,t+.035);g.gain.setValueAtTime(pp*.8,t+L-.05);g.gain.exponentialRampToValueAtTime(.0001,t+L);pn.pan.value=R(-.9,.9);o.connect(g);g.connect(pn);pn.connect(dest(c,.55));o.start(t);v.start(t);o.stop(t+L+.02);v.stop(t+L+.02);
   if(!fe&&Math.random()<.4){const t2=t+L+R(.1,.3);const o2=c.createOscillator(),g2=c.createGain();o2.frequency.setValueAtTime(f*.95,t2);o2.frequency.exponentialRampToValueAtTime(f*1.05,t2+.25);g2.gain.setValueAtTime(.0001,t2);g2.gain.exponentialRampToValueAtTime(pp*.7,t2+.03);g2.gain.exponentialRampToValueAtTime(.0001,t2+.3);o2.connect(g2);g2.connect(pn);o2.start(t2);o2.stop(t2+.32)}}};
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
 // situaciones
 const gritoGol=(at,p)=>{   // «¡AAAH… GOOOOOOL!»: explota en «a», se sostiene en «o» subiendo y cierra en «l»
  crowd({at,dur:4.6,n:26,f:[230,340],p,env:[[0,0],[.12,1],[.5,.9],[3.6,.95],[4.6,0]],bend:[[0,.8],[.35,1.08],[.6,1],[3.4,1.12],[4.4,.86]],v:[[0,'a'],[.55,'o'],[3.9,'l']],breath:.45});
  roar(p*.55,6,at);applause(at+1.1,7.5,p*.75);whistles(at+1.3,3,10,p*.09,'fest');cantico(at+4.2,2,p*.45)};
 const uhh=(p,dn)=>crowd({dur:dn?2.2:1.4,n:dn?16:10,f:dn?[200,280]:[190,290],p,env:dn?[[0,0],[.15,1],[.9,.7],[2.2,0]]:[[0,0],[.3,1],[.8,.8],[1.4,0]],bend:dn?[[0,1.25],[2,.68]]:[[0,.9],[.5,1.12],[1.3,.82]],v:dn?[[0,'o'],[.8,'u']]:[[0,'u'],[.4,'o']],breath:.4});
 const abucheo=(at,dur,p,nw)=>{crowd({at,dur,n:18,f:[115,185],p,env:[[0,0],[.5,1],[dur*.75,.9],[dur,0]],bend:[[0,1],[dur,.88]],v:[[0,'u']],breath:.3});whistles(at,dur,nw,p*.12,'boo')};
 const ovacion=(at,p)=>{applause(at,8.5,p*.9);crowd({at,dur:4.2,n:22,f:[220,320],p:p*.8,env:[[0,0],[.4,1],[3,.8],[4.2,0]],bend:[[0,.9],[.6,1.06],[4,.95]],v:[[0,'o'],[1.5,'e'],[3,'o']],breath:.4});whistles(at+.3,4,14,p*.1,'fest');cantico(at+2.2,3,p*.45)};
 let wxk=0,wl=null;const wxStop=()=>{if(wl){try{wl.stop()}catch(e){}wl=null}},wxStart=()=>{const c=ctx();wxStop();if(!c||!fx||!run||(wxk!=2&&wxk!=3))return;const s=c.createBufferSource();s.buffer=brown(c);s.loop=true;const f=c.createBiquadFilter();f.type=wxk==2?'highpass':'lowpass';f.frequency.value=wxk==2?2400:380;const g=c.createGain();g.gain.value=wxk==2?.2:.14;s.connect(f);f.connect(g);g.connect(FXIN);s.start();wl=s};
 // ---------- música del menú ----------
 const BPM=124,ST=60/BPM/4,CH=[[45,[57,60,64]],[41,[57,60,65]],[48,[55,60,64]],[43,[55,59,62]]],_=0,   // Am F C G
  HOOK=[76,_,74,76,_,72,_,69, 72,_,_,69,72,74,_,72, 76,_,74,76,_,79,_,76, 74,_,_,71,_,67,_,_];
 let M=null;
 const mBuild=c=>{const mg=c.createGain();mg.gain.setValueAtTime(.0001,c.currentTime);mg.gain.linearRampToValueAtTime(.5,c.currentTime+1.5);mg.connect(MU);const sendR=c.createGain();sendR.gain.value=1;sendR.connect(MREV);
  const pad=c.createGain();pad.connect(mg);const pr=c.createGain();pr.gain.value=.5;pad.connect(pr);pr.connect(sendR);
  const dl=c.createDelay(1);dl.delayTime.value=ST*3;const fb=c.createGain();fb.gain.value=.38;const dw=c.createGain();dw.gain.value=.35;dl.connect(fb);fb.connect(dl);dl.connect(dw);dw.connect(mg);   // eco de corchea con puntillo
  const lead=c.createGain();lead.connect(mg);lead.connect(dl);const lr=c.createGain();lr.gain.value=.4;lead.connect(lr);lr.connect(sendR);
  const ws=c.createWaveShaper(),cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;cv[i]=Math.tanh(x*6)}ws.curve=cv;const gin=c.createGain();gin.gain.value=3;const glp=c.createBiquadFilter();glp.type='lowpass';glp.frequency.value=2900;const ghp=c.createBiquadFilter();ghp.type='highpass';ghp.frequency.value=110;const gout=c.createGain();gout.gain.value=.09;gin.connect(ws);ws.connect(glp);glp.connect(ghp);ghp.connect(gout);gout.connect(mg);
  return{mg,sendR,pad,lead,gin}};
 const osc=(c,type,f,t,d,out,p,det)=>{const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;if(det)o.detune.value=det;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.02);return o};
 const mstep=(c,i,t)=>{const m=M,bar=(i>>4)&15,s=i&15,sec=bar<4?'in':bar<12?'A':bar<14?'br':'A',[root,ch]=CH[bar&3],full=sec=='A';
  if(s==0){const cut=sec=='in'?500+bar*450:sec=='br'?1400:2600,d=ST*16,lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(cut,t);if(sec=='in')lp.frequency.linearRampToValueAtTime(cut+450,t+d);lp.Q.value=1.2;const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.11,t+.06);g.gain.setValueAtTime(.11,t+d-.08);g.gain.linearRampToValueAtTime(.0001,t+d);lp.connect(g);g.connect(m.pad);   // sintes anchos: 5 sierras desafinadas por nota, abiertas en estéreo
   ch.forEach(n=>[-16,-7,0,8,17].forEach(dt=>{const o=c.createOscillator(),pn=c.createStereoPanner(),og=c.createGain();o.type='sawtooth';o.frequency.value=hz(n);o.detune.value=dt;pn.pan.value=dt/22;og.gain.value=.22;o.connect(og);og.connect(pn);pn.connect(lp);o.start(t);o.stop(t+d+.02)}));
   if(bar==4||bar==14){noiseAt(c,t,2.2,'highpass',4200,0,.16,2,m.sendR);noiseAt(c,t,2.2,'highpass',4200,0,.1,1.6,m.mg)}   // platillo de entrada
   if(bar==12){const s2=c.createBufferSource();s2.buffer=white(c);s2.loop=true;const bp=c.createBiquadFilter();bp.type='bandpass';bp.Q.value=2;bp.frequency.setValueAtTime(400,t);bp.frequency.exponentialRampToValueAtTime(7000,t+d*2);const g2=c.createGain();g2.gain.setValueAtTime(.0001,t);g2.gain.exponentialRampToValueAtTime(.14,t+d*2);s2.connect(bp);bp.connect(g2);g2.connect(m.mg);s2.start(t);s2.stop(t+d*2)}}   // subida antes de volver
  const kick=(full||(sec=='in'&&bar>=2))&&s%4==0;
  if(kick){const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(165,t);o.frequency.exponentialRampToValueAtTime(46,t+.11);g.gain.setValueAtTime(.95,t);g.gain.exponentialRampToValueAtTime(.0001,t+.38);o.connect(g);g.connect(m.mg);o.start(t);o.stop(t+.4);noiseAt(c,t,.02,'highpass',3000,0,.25,.012,m.mg);
   m.pad.gain.setValueAtTime(.3,t);m.pad.gain.linearRampToValueAtTime(1,t+ST*3)}   // «bombeo»: los sintes se agachan con cada bombo
  if(full&&(s==4||s==12))[0,.011,.023].forEach((dt,k)=>{noiseAt(c,t+dt,.2,'bandpass',1250,1.1,k==2?.42:.28,k==2?.16:.03,m.mg);if(k==2)noiseAt(c,t+dt,.2,'bandpass',1250,1.1,.25,.16,m.sendR)});
  if(sec=='br'&&bar==13&&s>=8)noiseAt(c,t,.1,'bandpass',1800,1,.08+(s-8)*.03,.07,m.mg);   // redoblante que crece antes del regreso
  if(full||(sec=='in'&&s%2==0)||sec=='br')noiseAt(c,t,.05,'highpass',8000,0,(s%2?.035:.06)*(sec=='br'?.5:1),.03,m.mg);
  if(full&&s%4==2)noiseAt(c,t,.25,'highpass',7000,0,.07,.18,m.mg);
  if((full&&s%2==0)||(sec=='in'&&bar>=2&&s%4==0)){const n=root+(s%8==6?12:0),f=hz(n),lp=c.createBiquadFilter(),g=c.createGain();lp.type='lowpass';lp.frequency.setValueAtTime(1400,t);lp.frequency.exponentialRampToValueAtTime(320,t+ST*1.8);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.3,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+ST*1.9);const o=c.createOscillator();o.type='sawtooth';o.frequency.value=f;o.connect(lp);lp.connect(g);g.connect(m.mg);o.start(t);o.stop(t+ST*2);osc(c,'sine',f/2,t,ST*1.9,m.mg,.28)}
  if(full&&bar>=8&&s%2==0&&!(bar==11&&s>8)){const g=c.createGain(),L=bar==11&&s==8?ST*8:ST*1.4;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(1,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+L);g.connect(m.gin);[0,7,12].forEach(k=>[-9,9].forEach(dt=>{const o=c.createOscillator();o.type='sawtooth';o.frequency.value=hz(root+k);o.detune.value=dt;o.connect(g);o.start(t);o.stop(t+L+.02)}))}   // guitarra: quintas distorsionadas en corcheas
  if((full||sec=='br')&&s%2==0){const n=HOOK[(bar&3)*8+(s>>1)];if(n){const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(5000,t);lp.frequency.exponentialRampToValueAtTime(1500,t+.25);lp.connect(m.lead);osc(c,'sawtooth',hz(n),t,ST*3.2,lp,.07,-6);osc(c,'square',hz(n),t,ST*3.2,lp,.05,6)}}
  if(sec=='in'){const n=ch[[0,1,2,1][s&3]]+12;const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900+bar*500;lp.connect(m.lead);osc(c,'square',hz(n),t,ST*1.5,lp,.04)}};   // arpegio de la intro
 const musOn=()=>{const c=ctx();if(!c||mus||!mu||c.state!='running')return;M=mBuild(c);mus={i:0,t:c.currentTime+.1,m:M};lg('musica');mus.h=setInterval(()=>{if(!mus)return;while(mus.t<c.currentTime+.2){mstep(c,mus.i,mus.t);mus.i=(mus.i+1)%256;mus.t+=ST}},50)};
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
  unlock(){const c=ctx();if(c&&c.state=='suspended')c.resume().then(musChk,()=>{});if(run&&fx)ambStart();musChk()},
  get muted(){return!fx},get fx(){return fx},get mu(){return mu},get musica(){return!!mus},get log(){return LOG.slice()}};
 if(typeof document!='undefined'){setInterval(musChk,700);document.addEventListener('visibilitychange',musChk)}
 return api})();
