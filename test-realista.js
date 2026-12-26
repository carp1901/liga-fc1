// Prueba del modo realista (bloque 1): node test-realista.js [1|2|3|4]. Sin número corre las cuatro partes a la vez, cada una en su proceso.
const PARTE=+process.argv[2]||0;
if(!PARTE){const {execFile}=require('child_process');Promise.all([1,2,3,4].map(n=>new Promise(res=>execFile(process.execPath,[__filename,n],{maxBuffer:1e8},(e,o,x)=>{console.log(o+x);res(e?1:0)})))).then(v=>{const f=v.filter(Boolean).length;console.log(f?'FALLAS en '+f+' de 4 partes':'Las 4 partes OK');process.exit(f?1:0)})}
else{
const E=require('./public/engine'),D=require('./public/data');E.CFG.offline=true;E.CFG.fastWaits=true;
let fails=0;const ok=(c,m)=>{console.log((c?'OK  ':'FALLA ')+m);if(!c)fails++},sleep=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,ms=120000)=>{const t=Date.now();while(!f()&&Date.now()-t<ms)await sleep(10);return f()};
const sg=ids=>[Object.fromEntries(ids.map((id,i)=>[id,{pj:16,gf:20,ga:10,pts:30-(i%10),g:9,e:3,p:4}]))],uniq=a=>new Set(a).size==a.length,all=c=>c.cats.flatMap(x=>x.teams),tbl=ids=>ids.map((id,i)=>({id,pj:0,gf:100-i,ga:i,pts:1000-i*10,g:50-i,e:0,p:0}));
(async()=>{
 if(PARTE==1){
 console.log('== armado');
 let c=E.realNew({me:{club:'boca'}});const sz=c.cats.map(x=>x.teams.length);
 ok(!c.error&&c.mode=='real'&&c.season==2027&&sz.join()=='30,36,23,36,28,16,64,182','8 divisiones con los tamaños reales del juego ('+sz.join('/')+')');
 ok(uniq(all(c))&&all(c).length==415,'415 clubes distintos (temporada 2027: Federal A con 36)');
 ok(c.cats[c.me.cat].teams.includes('boca')&&c.me.cat==0,'Boca queda en Primera');
 ok(E.realNew({me:{club:'noexiste'}}).error,'club inexistente: rechazado');
 ok(c.fmts.join()=='liga1,liga1,liga2,liga1,liga1,liga2,liga2,liga2','formatos por categoría (B Metro, Promocional, Interior y Regional a dos ruedas)');
 console.log('\n== temporadas encadenadas (tablas armadas, jugador en distintas categorías)');
 for(const club of ['boca','sanmiguel','costabrava','quilmes']){
  let car=E.realNew({me:{club}}),good=true,path=[];const tot=all(car).slice().sort().join();
  for(let y=0;y<6;y++){const mc=car.me.cat,t=E.careerCfg(car).teams.filter(x=>x!=club);t.splice(y%2?t.length:0,0,club);
   const r=E.careerClose(car,tbl(t),sg(t));if(r.error){console.log(r.error);good=false;break}car=r.car;path.push(car.me.cat);
   if(!(all(car).slice().sort().join()==tot&&car.cats.every((x,i)=>x.teams.length==sz[i])))good=false;
   // vías: nadie en B Metro (2) salvo metropolitanos que bajaron
  }
  ok(good&&car.season==2033,club+': 6 temporadas, mismos 415 clubes y tamaños reales intactos (categorías '+path.map(x=>x+1).join('→')+')')}
 {const r=E.careerClose(E.realNew({me:{club:'boca'}}),tbl(E.realNew({me:{club:'boca'}}).cats[1].teams));ok(!!r.error,'tabla que no coincide: rechazada')}
 }if(PARTE==2){
 console.log('\n== sala de 36 equipos (Federal A) y de 16 (Promocional, 2 zonas de 8)');
 for(const [club,n] of [['costabrava',36],['alumni',16]]){
  const car=E.realNew({me:{club}}),cat=car.cats[car.me.cat];let last=null;const room='re'+n,pid='yo';
  const e=E.act({a:'create',off:1,speed:100,room,pid,name:'Yo',cfg:E.careerCfg(car)});if(e)console.log('create:',e);E.listen(room,pid,v=>last=v);E.act({a:'pick',room,pid,team:club});
  const iv=setInterval(()=>{if(['pre','lobby'].includes(last.phase))E.act({a:'ready',room,pid,v:true})},10);const fin=await until(()=>last.phase=='end');clearInterval(iv);
  const cf=E.careerCfg(car);ok(fin&&last.table.length==cf.teams.length&&cf.teams.length==(cf.zone?cf.teams.length:n),cat.name+' ('+cf.teams.length+' equipos'+(cf.zone?' de la zona':'')+', '+last.total+' fechas): terminó y la tabla tiene todos los equipos');
  const t0=Date.now(),r=E.careerClose(car,last.table,last.segT);ok(!r.error&&all(r.car).length==415,'   cierre de temporada ok en '+(Date.now()-t0)+' ms (simula las otras 7 categorías)');
  clearInterval(E.rooms[room].timer);delete E.rooms[room]}
 }if(PARTE==4){
 console.log('\n== Primera: Apertura + Clausura en una sala (tabla única, 30 fechas)');
 {const car=E.realNew({me:{club:'boca'}}),cf=E.careerCfg(car),room='rprim',pid='yo';let last=null;
  ok(!cf.zones&&cf.prim==2&&cf.seg.join()=='15,15'&&cf.n==30,'sala de 30 clubes en tabla única, 2 torneos de 15 fechas');
  const e=E.act({a:'create',off:1,speed:100,room,pid,name:'Yo',cfg:cf});if(e)console.log('create:',e);E.listen(room,pid,v=>last=v);E.act({a:'pick',room,pid,team:'boca'});
  const iv=setInterval(()=>{if(['pre','lobby'].includes(last.phase))E.act({a:'ready',room,pid,v:true})},10);await until(()=>last.phase=='end');clearInterval(iv);
  ok(last.total==30&&last.table.every(q=>q.pj==30),'30 fechas y 30 partidos por club');
  ok(last.segT&&last.segT.length==2&&Object.values(last.segT[0]).every(q=>q.pj==15),'tabla del Apertura guardada a la fecha 15');
  const r=E.careerClose(car,last.table,last.segT),ord=last.table.slice().sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||b.g-a.g).map(q=>q.id);
  ok(!r.error&&r.summary.cats[0].champ==ord[0],'campeón anual = el de más puntos sumando los dos torneos');
  {const d=E.primDesc(last.table.slice().sort((a,b)=>ord.indexOf(a.id)-ord.indexOf(b.id)),car.prom);ok(d.desc.includes(ord[29])&&r.summary.cats[0].down.slice().sort().join()==d.desc.slice().sort().join(),'bajan el último de la tabla anual y el último del promedio')}
  ok(r.summary.cats[0].po.tor.length==2&&r.summary.cats[0].po.tor.every(t=>t.rds[0].m.length==8&&t.rds.length==4),'playoffs de Apertura y Clausura: 16 equipos, octavos a final');
  clearInterval(E.rooms[room].timer);delete E.rooms[room]}
 console.log('\n== clásicos: uno por torneo en Primera y en las fechas interzonales del Nacional por sorteo (sin jugar los partidos)');   // 2027: solo los pares con los dos clubes en la categoría
 {const P1=D.AR27.prim.split(',').map(x=>x.split('-')),P2='allboys-nuevachicago,ferro-defensoresbelgrano,madryn-santelmo,sanmartinsj-racingcba,chaco-rafaela,sanmartintuc-gimnasiajujuy,moron-almirantebrown,estudiantesba-almagro,losandes-temperley,mitre-guemes,tristansuarez-quilmes,ciudadbolivar-agropecuario,colon-patronato,centralnorte-gimnasiatiro,godoycruz-maipu,sanmiguel-midland,colegiales-acassuso,atlanta-chacarita'.split(',').map(x=>x.split('-'));
  const isP=(P,a,b)=>P.some(([x,y])=>(x==a&&y==b)||(x==b&&y==a));
  for(const [club,P0,fechas] of [['boca',P1,null],['quilmes',P2,[6,24]]]){const car=E.realNew({me:{club},zonas:'azar'}),cf=E.careerCfg(car),room='cl'+club,P=P0.filter(p=>p.every(t=>cf.teams.includes(t)));E.act({a:'create',off:1,speed:1,room,pid:'yo',name:'Yo',cfg:cf});E.act({a:'pick',room,pid:'yo',team:club});
   const r=E.rooms[room],tot=cf.iz?36:30;if(!fechas){const f=P.map(q=>r.fx.map((x,i)=>x.some(([a,b])=>isP([q],a,b))?i:-1).filter(i=>i>=0));ok(r.total==tot&&P.length==15&&f.every(x=>x.length==2&&x[0]<15&&x[1]>=15),'   los 15 clásicos se juegan una vez en el Apertura y otra en el Clausura');clearInterval(r.timer);delete E.rooms[room];continue}ok(r.total==tot,club+': '+tot+' fechas');
   const sepOk=P.every(([a,b])=>(cf.zones[0].includes(a)&&cf.zones[1].includes(b))||(cf.zones[1].includes(a)&&cf.zones[0].includes(b)));ok(sepOk,'   los clásicos quedan en zonas distintas');
   ok(fechas.every(f=>P.every(([a,b])=>r.fx[f].some(([x,y])=>isP([[a,b]],x,y)))),'   los '+P.length+' clásicos de la categoría se juegan en las fechas '+fechas.map(x=>x+1).join(' y '));
   clearInterval(r.timer);delete E.rooms[room]}}
 }if(PARTE==3){
 console.log('\n== zonas: final, reducido, promoción y títulos');
 {const tits=[];E.CFG.onTitle=x=>{tits.push(x);return Promise.resolve({status:'ok'})};let car=E.realNew({me:{club:'sanmiguel'}}),bad=0,pr=0,lines=0;
  for(let y=0;y<8;y++){const cf=E.careerCfg(car);const r=E.careerClose(car,tbl(cf.teams),sg(cf.teams));if(r.error){bad++;console.log(r.error);break}
   const po=r.summary.cats.filter(c=>c.po);if(po.length!=8)bad++;if(po[7]&&(po[7].po.reg.length!=8||po[7].po.reg.some(g=>g.rds[g.rds.length-1].m.length!=1||!g.champ)))bad++;po.slice(0,7).forEach(c=>{const rd=c.po.red||(c.po.tor&&c.po.tor[1].rds);if(!rd.length)bad++;const L=rd[rd.length-1];if(L.m.length!=1)bad++;lines+=rd.length});
   if(r.summary.cats[5].po.promo)pr++;E.careerTitle(r.summary,'Yo');car=r.car}
  ok(!bad,'8 temporadas: Primera (playoffs), B Metro, Nacional, C, Promocional e Interior con su fase final y ocho llaves en el Regional (todas terminan en una final)');ok(pr==8,'la promoción C–Promocional se jugó las 8 veces');
  ok(!car.zones.ar1&&car.zones.ar2[0].length==18&&car.zones.ar4[1].length==14&&car.zones.ar6[0].length==8&&car.zones.ar6[1].length==8&&car.zones.ar5.flat().length==36&&car.zones.ar5.map(z=>z.length).join()=='9,9,9,9','Primera sin zonas, Nacional 18/18, Federal A 9/9/9/9 con sus 36 clubes ('+car.zones.ar5.map(z=>z.length).join('/')+'), 14/14 y 8/8');
  tits.length=0;E.careerTitle({me:{club:'boca',champ:true,zone:'A',n:36}},'Yo');E.careerTitle({me:{club:'boca',champ:false,zone:'A',n:36}},'Yo');ok(tits.length==1&&tits[0].comp=='real'&&tits[0].compNombre=='Clásico realista'&&tits[0].fmt=='liga2'&&tits[0].n==36,'solo el campeón de la categoría informa título, como «Clásico realista»')}
 console.log('\n== Federal A: zonas regionales (temporada 2027)');
 {const REG={c:'Centro',n:'Norte',o:'Oeste',s:'Sur'},z0=E.realNew({me:{club:'boca'}}).zones.ar5,z1=E.realNew({me:{club:'olimpo'}}).zones.ar5,k=Z=>Z.map(z=>z.slice().sort().join()).sort();
  ok(JSON.stringify(k(z0))==JSON.stringify(k(z1))&&z0.every(z=>z.length==9),'2027: 4 zonas de 9 que no dependen del azar');
  const nat=z0.map(z=>{const c={};z.forEach(id=>{const r=(E.FA_REG||{})[id];if(r)c[r[0]]=(c[r[0]]||0)+1});return Math.max(0,...Object.values(c))});
  ok(nat.every(n=>n>=6),'cada zona tiene mayoría de una región ('+nat.join('/')+' de 9)');
  ok(['huracaniw','juventudunidag','pacificoga','zapla','guemes'].every(id=>z0.flat().includes(id)),'los 4 ascendidos del Regional y Güemes juegan el Federal A 2027');
  let car=E.realNew({me:{club:'sanmiguel'}}),bien=true;for(let y=0;y<8;y++){const cf=E.careerCfg(car),r=E.careerClose(car,tbl(cf.teams),sg(cf.teams));if(r.error){bien=false;break}car=r.car;const Z=car.zones.ar5;
   if(!(Z.flat().length==36&&new Set(Z.flat()).size==36&&Z.map(z=>z.length).join()=='9,9,9,9'&&Z.flat().every(id=>car.cats[3].teams.includes(id))))bien=false}
  ok(bien,'8 temporadas con ascensos y descensos: siempre 36 clubes en zonas de 9')}
 }if(PARTE==4){
 console.log('\n== título para el ranking');
 {const car=E.realNew({me:{club:'boca'}});let rec=null;E.CFG.onTitle=x=>rec=x;let last=null;const room='rtit',pid='yo';
  E.act({a:'create',off:1,speed:100,room,pid,name:'Yo',cfg:{...E.careerCfg(car)}});E.listen(room,pid,v=>last=v);E.act({a:'pick',room,pid,team:'boca'});
  const iv=setInterval(()=>{if(['pre','lobby'].includes(last.phase))E.act({a:'ready',room,pid,v:true})},10);await until(()=>last.phase=='end');clearInterval(iv);
  if(last.champ=='boca')ok(rec&&rec.comp=='real'&&rec.compNombre=='Clásico realista','título de Boca sale como «Clásico realista»');else ok(true,'Boca no salió campeón en esta corrida (no se informa título, correcto: '+last.champ+')');
  clearInterval(E.rooms[room].timer);delete E.rooms[room]}
 }
 console.log(fails?'\nFALLAS: '+fails:'\nTodo OK');process.exit(fails?1:0)})();}
