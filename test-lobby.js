// Etapa 3 (sala de espera): «Arrancar ahora», expulsar jugadores y filosofía en el online. node test-lobby.js
const E=require('./public/engine'),D=require('./public/data');E.CFG.fastWaits=true;E.CFG.tick=5;E.CFG.reconn=0.25;
let fails=0;const ok=(c,m)=>{console.log((c?'OK  ':'FALLA ')+m);if(!c)fails++},sleep=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,ms=20000)=>{const t=Date.now();while(!f()&&Date.now()-t<ms)await sleep(5);return f()};
const abn=[];E.CFG.onAbandon=u=>abn.push(u);
const T=D.DIVS.find(d=>d.id=='ar1').teams.map(t=>t.id);
(async()=>{
 console.log('== «Arrancar ahora» completando con IA');
 {const room='lb1';ok(!E.act({a:'create',pid:'h',name:'Host',room,uid:'uh',cfg:{div:'ar1',fmt:'liga1',n:8},phil:'lirica'}),'sala privada de 8');
  E.act({a:'join',pid:'g',name:'Gus',room,uid:'ug'});const r=E.rooms[room];
  ok(E.act({a:'startnow',pid:'g',room})=='Solo el anfitrión puede arrancar','solo el anfitrión arranca');
  ok(/elijan club/.test(E.act({a:'startnow',pid:'h',room})||''),'no arranca si alguien no eligió club');
  E.act({a:'pick',pid:'h',room,team:T[0]});E.act({a:'pick',pid:'g',room,team:T[1]});
  ok(!E.act({a:'startnow',pid:'h',room,mode:'ai'})&&r.phase=='pre'&&r.order.length==8&&r.order.filter(p=>r.pl[p].bot).length==6,'arranca: completa los 6 lugares con IA y pasa a la pretemporada');
  ok(r.pl.h.phil=='lirica','conserva la filosofía elegida');ok(D.PHIL_OPTS.includes(r.pl.g.phil),'quien no eligió filosofía juega con una igual ('+r.pl.g.phil+')');}
 console.log('\n== «Arrancar ahora» con los que están (achica la sala)');
 {const room='lb2';E.act({a:'create',pid:'h',name:'Host',room,cfg:{div:'ar1',fmt:'liga1',n:12}});['a','b','c','d'].forEach(p=>E.act({a:'join',pid:p,name:p,room}));const r=E.rooms[room];
  r.order.forEach((p,i)=>E.act({a:'pick',pid:p,room,team:T[i]}));
  ok(!E.act({a:'startnow',pid:'h',room,mode:'fit'})&&r.cfg.n==6&&r.order.length==6&&r.order.filter(p=>r.pl[p].bot).length==1&&r.phase=='pre','5 personas en sala de 12: pasa a 6 equipos con 1 IA');}
 {const room='lb3';E.act({a:'create',pid:'h',name:'Host',room,cfg:{div:'ar1',fmt:'copa',n:16}});['a','b','c'].forEach(p=>E.act({a:'join',pid:p,name:p,room}));const r=E.rooms[room];
  r.order.forEach((p,i)=>E.act({a:'pick',pid:p,room,team:T[i]}));ok(!E.act({a:'startnow',pid:'h',room,mode:'fit'})&&r.cfg.n==4&&r.order.length==4&&r.phase=='pre','mata-mata de 16 con 4 personas: llave de 4');}
 {const room='lb4';E.act({a:'create',pid:'h',name:'Host',room,cfg:{div:'ar1',fmt:'mixto',n:20,playoff:8}});['a','b','c','d','e'].forEach(p=>E.act({a:'join',pid:p,name:p,room}));const r=E.rooms[room];
  r.order.forEach((p,i)=>E.act({a:'pick',pid:p,room,team:T[i]}));ok(!E.act({a:'startnow',pid:'h',room,mode:'fit'})&&r.cfg.n==6&&r.cfg.playoff==4&&r.phase=='pre','liga + playoffs de 20 con 6 personas: 6 equipos y playoff de 4');}
 console.log('\n== expulsar en la sala de espera');
 {const room='lb5';E.act({a:'create',pid:'h',name:'Host',room,uid:'uh',cfg:{div:'ar1',fmt:'liga1',n:4}});E.act({a:'join',pid:'x',name:'Molesto',room,uid:'ux'});E.act({a:'join',pid:'y',name:'Ye',room});const r=E.rooms[room];
  let got=null;E.listen(room,'x',v=>got=v);
  ok(E.act({a:'kick',pid:'y',room,i:1,n:'Molesto'})=='Solo el anfitrión puede sacar jugadores','solo el anfitrión saca jugadores');
  ok(E.act({a:'kick',pid:'h',room,i:1,n:'Otro'})=='Ese jugador ya no está','pide el nombre correcto (evita sacar a otro si cambió la lista)');
  ok(!E.act({a:'kick',pid:'h',room,i:1,n:'Molesto'})&&!r.pl.x&&r.order.length==2,'el anfitrión saca al jugador y se libera el lugar');
  ok(got&&got.closed=='expulsado','el expulsado ve que lo sacaron');
  ok(/te sacó/.test(E.act({a:'join',pid:'x',name:'Molesto',room})||''),'no puede volver a entrar con el mismo navegador');
  ok(/te sacó/.test(E.act({a:'join',pid:'x2',name:'Molesto',room,uid:'ux'})||''),'ni con la misma cuenta');
  ok(!E.act({a:'join',pid:'z',name:'Nuevo',room}),'otro jugador sí puede ocupar el lugar libre');
  ok(E.act({a:'kick',pid:'h',room,i:0,n:'Host'})=='Ese jugador ya no está','el anfitrión no se puede sacar a sí mismo');}
 console.log('\n== expulsar con el torneo empezado');
 {const room='lb6';E.act({a:'create',pid:'h',name:'Host',room,uid:'uh',cfg:{div:'ar1',fmt:'liga1',n:4}});['x','y','w'].forEach(p=>E.act({a:'join',pid:p,name:p.toUpperCase(),room,uid:'u'+p}));const r=E.rooms[room];
  r.order.forEach((p,i)=>{E.listen(room,p,()=>{});E.act({a:'pick',pid:p,room,team:T[i]})});await until(()=>r.phase=='pre');r.t=1e9;abn.length=0;
  ok(!E.act({a:'kick',pid:'h',room,i:1,n:'X'})&&r.pl.x.ai&&r.pl.x.bot&&r.pl.x.aiWhy=='expulsado','en pretemporada la IA toma el club del expulsado');
  ok(!abn.length,'expulsar no cuenta como abandono (sin penalización)');
  ok(E.listen(room,'x',()=>{})===false&&r.pl.x.ai,'el expulsado no recupera el club al reconectar');
  ok(/te sacó/.test(E.act({a:'ready',pid:'x',room,v:true})||''),'el expulsado ya no puede actuar');
  ok(/te sacó/.test(E.claim(room,'x9','X','ux','lirica',T[1]).error||''),'no puede reservar el club con otra pestaña de la misma cuenta');
  const c=E.claim(room,'n1','Nuevo','un','ofensiva',T[1]);ok(c.ok&&r.pl.n1&&r.pl.n1.team==T[1],'otra persona sí puede tomar el club vacante');}
 console.log('\n== solo en salas privadas');
 {const room='lb7';E.act({a:'create',pid:'h',name:'Host',room,cfg:{div:'ar1',fmt:'liga1',n:4}});const r=E.rooms[room];r.pub={host:'Host'};
  ok(E.act({a:'startnow',pid:'h',room})=='Solo en salas privadas'&&E.act({a:'kick',pid:'h',room,i:1,n:'x'})=='Solo en salas privadas','las salas públicas no tienen «Arrancar ahora» ni expulsar');delete r.pub;
  let hv=null;E.listen(room,'h',v=>hv=v);ok(hv&&hv.pr===1&&hv.pls[0].me===1,'la vista avisa si la sala es privada y marca tu lugar');}
 console.log('\n== filosofía online');
 {const room='lb8';E.act({a:'create',pid:'h',name:'Host',room,cfg:{div:'ar1',fmt:'liga1',n:4},phil:'rustica'});const r=E.rooms[room];
  E.act({a:'phil',pid:'h',room,v:''});ok(r.pl.h.phil=='rustica','una vez elegida no vuelve a «sin filosofía»');E.act({a:'phil',pid:'h',room,v:'ofensiva'});ok(r.pl.h.phil=='ofensiva','se puede cambiar por otra');r.phase='pre';E.act({a:'phil',pid:'h',room,v:'lirica'});ok(r.pl.h.phil=='ofensiva','después de la sala de espera ya no se cambia');r.phase='pick';}
 console.log('\n== salas oficiales: arrancan solas desde 2 personas');
 {E.CFG.ofWait=0.4;const abre=pid=>E.pubApi({op:'create',pid,name:pid,div:'ar2',fmt:'liga1',n:8,title:'B Nacional',oficial:'bnac'}).room,entra=(room,pid)=>E.pubApi({op:'play',room,pid,name:pid}),oye=(room,pid)=>E.listen(room,pid,()=>{});
  const T2=D.DIVS.find(d=>d.id=='ar2').teams.map(t=>t.id);let room=abre('o1'),r=E.rooms[room];oye(room,'o1');await sleep(700);
  ok(r.phase=='pick'&&!r.pub.arrAt,'con una sola persona no arranca ni corre la cuenta');
  ok(/IA completa/.test(E.act({a:'addai',pid:'o1',room})||''),'el primero no puede llenarla con IA');
  entra(room,'o2');oye(room,'o2');await sleep(60);ok(r.pub.arrAt>Date.now(),'con la segunda empieza la cuenta');
  ok(E.pubList().find(x=>x.code==room).arr>0,'la lista informa cuánto falta');
  E.act({a:'quit',pid:'o2',room});ok(!r.pl.o2&&r.order.length==1&&!r.pub.arrAt,'salir libera el lugar y frena la cuenta');
  entra(room,'o3');oye(room,'o3');E.act({a:'pick',pid:'o1',room,team:T2[4]});r.pub.k=2;await until(()=>r.phase=='pre',3000);
  const eq=r.order.map(p=>r.pl[p].team);ok(r.phase=='pre'&&r.order.length==8&&r.order.filter(p=>r.pl[p].bot).length==6,'al terminar arranca: 2 personas y 6 de la IA');
  ok(r.pl.o1.team==T2[4]&&r.pl.o3.team&&r.pl.o3.tac&&new Set(eq).size==8&&eq.every(t=>T2.includes(t)),'respeta tu club; a quien no eligió le toca uno libre de la división');
  E.CFG.ofWait=5;room=abre('p1');r=E.rooms[room];oye(room,'p1');entra(room,'p2');oye(room,'p2');await sleep(60);r.pub.arrAt=Date.now()+2000;entra(room,'p3');oye(room,'p3');await sleep(60);
  ok(r.pub.arrAt-Date.now()>25000,'el que entra sobre la hora tiene 30 s para elegir club');
  r.pl.p3.cb=null;r.pl.p3.lost=Date.now()-60000;await sleep(60);ok(!r.pl.p3&&r.order.length==2,'quien se desconecta libera el lugar');
  E.act({a:'quit',pid:'p1',room});E.act({a:'quit',pid:'p2',room});ok(r.closed&&!E.pubList().some(x=>x.code==room),'si no queda nadie, la sala deja de listarse');}
 Object.keys(E.rooms).forEach(k=>{try{E.removeRoom?E.removeRoom(k):null}catch(e){}});
 console.log(fails?'\n'+fails+' FALLAS':'\nTodo OK');process.exit(fails?1:0);
})();
