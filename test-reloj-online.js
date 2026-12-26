// Reloj online (reglas del #235): va al 40% en córners, tiros libres y penales, a velocidad normal en laterales, saques y tarjetas, y nunca se detiene mientras se decide. El partido dura unos 168 s y la fecha, unos 4 minutos.
const assert=require('assert'),E=require('./public/engine.js'),{Sim}=require('./public/sim2d.js'),D=require('./public/data.js');
Object.assign(E.CFG,{offline:false,externalClock:true,auth2dServer:true,Sim,srvMax:16,sj:false});
const T=D.DIVS.find(d=>d.id=='ar2').teams.map(t=>t.id);let now=1.7e12;Date.now=()=>now;
const paso=Sim.prototype.clockStep;let par=0,parOk=0,dec=0,len=0,lenOk=0,maxQui=0;const LENTO=/^(cor|fk|inc|foul)$/;
Sim.prototype.clockStep=function(){const c=this.sc,ask=c&&c.ph=='wait'&&c.e&&c.e.ask&&c.k!='pen',mu=this.muerta(),a=this.clk,tope=this.clkMax!=null&&a>=this.clkMax,pen=c&&c.k=='pen';paso.call(this);
 if(!this.clkC||tope||this.rp||pen||a==null)return;const av=this.clk==a+1;this.quiT=av?0:(this.quiT||0)+1;maxQui=Math.max(maxQui,this.quiT);if(ask)dec++;if(ask||mu){if(LENTO.test(c.k)){len++;if(av)lenOk++}else{par++;if(av)parOk++}}};
let dur=[],n=0,colg=0,extra=0;const colgM=new Map;
for(let q=0;q<4;q++){const c='reloj'+q;for(let i=0;i<8;i++){const p='p'+i;E.act({a:i?'join':'create',room:c,pid:p,name:p,cfg:{div:'ar2',fmt:'liga1',n:8}});E.listen(c,p,()=>{})}
 for(let i=0;i<8;i++)E.act({a:'pick',room:c,pid:'p'+i,team:T[(i*5+q*3)%T.length]});const r=E.rooms[c];clearInterval(r.timer);for(let i=0;i<8;i++)E.act({a:'ready',room:c,pid:'p'+i,v:true});
 const t0=now;let cer=0;for(let g=0;g<4000&&r.phase!='lobby';g++){now+=1040;r.tk=1.04;if(r.phase=='cer')cer+=1.04;if(r.ms.length)n=r.ms.length;
  const b=(r.ms||[]).map(m=>[m,m.sim,m.sim&&m.sim.n,m.pend&&m.pend.id,m.limit&&m.clock>=m.limit]);E.tickRoom(c);for(const[m,s,k,id,fin]of b){if(fin&&!m.halfDone&&!m.finished)colgM.set(m,(colgM.get(m)||0)+1);else colgM.set(m,0);colg=Math.max(colg,colgM.get(m)||0);if(fin&&id!=null&&m.pend&&m.pend.id==id&&s&&s.n>k&&!s.sc&&!s.pre&&!s.q.length)extra++}
  for(const m of r.ms||[]){const p=m.pend;if(p&&p.id!=null){p.zz=(p.zz||0)+1;if(p.zz>3){if(p.sh==null)p.sh=p.kind?'-':'C';if(p.dv==null)p.dv=p.kind?'-':'L'}}}}
 assert.equal(r.phase,'lobby','la fecha termina');assert(r.t>29,'30 s entre fechas: '+r.t);assert(cer>=8.5,'la ceremonia se ve completa: '+cer);dur.push((now-t0)/1000);E.removeRoom(c)}
assert(par>500&&parOk==par,'laterales, saques y tarjetas: el reloj corre a velocidad normal ('+parOk+'/'+par+')');
assert(len>2000&&Math.abs(lenOk/len-.4)<.02,'córners y tiros libres: el reloj va al 40% ('+lenOk+'/'+len+')');
assert(dec>200&&maxQui<=2,'eligiendo cómo patear: el reloj nunca se detiene ('+maxQui+' pasos quieto)');
const med=dur.reduce((a,b)=>a+b)/dur.length;assert(med<265&&Math.max(...dur)<285,'duración de la fecha: '+dur.map(x=>x.toFixed(0)));
assert(colg<=30,'con el tiempo cumplido el tiempo se cierra pronto: '+colg+' s');assert.equal(extra,0,'con el tiempo cumplido no se sigue jugando mientras se decide');
// offline (sin clkC): el armado de una pelota parada sigue corriendo más lento y a velocidad normal
const S=new Sim();S.free=true;S.clk=0;S.sc={k:'cor',ph:'set'};assert.equal(S.muerta(),false,'offline: sin aceleración');for(let i=0;i<100;i++)paso.call(S);assert.equal(S.clk,40,'offline: reloj como siempre');
console.log('reloj online OK: fecha '+med.toFixed(0)+' s, '+par+' pasos de pelota parada y '+dec+' de decisión sin frenar');
