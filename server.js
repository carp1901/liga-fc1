// Servidor sin dependencias: HTTP + Server-Sent Events. Uso: node server.js (PORT opcional)
const http=require('http'),fs=require('fs'),path=require('path'),E=require('./public/engine'),{DIVS,MIN_EQUIPOS}=require('./public/data'),store=require('./store'),{isOwnerId}=require('./shared/chat-owner');   // propietario del chat por CHAT_OWNER_ID (misma regla que el Worker)
const PORT=process.env.PORT||3000,PUB=path.join(__dirname,'public'),rooms=E.rooms;E.CFG.tick=+process.env.TICK_MS||1000;
// 2D en el servidor (unificación online/offline): el mismo interruptor que el Worker. Con SERVER_2D=1 el 2D decide los partidos online con humanos, igual que en Cloudflare; si no, el motor minuto a minuto.
E.CFG.Sim=require('./public/sim2d').Sim;E.CFG.auth2dServer=String(process.env.SERVER_2D==null?'':process.env.SERVER_2D).trim()==='1';
store.init();E.CFG.onTitle=rec=>store.register(rec);
// Abandonos reiterados (solo con cuenta): 3 abandonos en 24 h = bloqueo de 30 min para salas públicas y partida aleatoria; al 2.º se avisa. En memoria; si hay base de datos también se registran.
const AB=new Map(),abOf=u=>{let a=AB.get(u);if(!a){a={t:[],until:0};AB.set(u,a)}a.t=a.t.filter(x=>Date.now()-x<864e5);return a};
E.CFG.onAbandon=(uid,room)=>{const a=abOf(uid);a.t.push(Date.now());if(a.t.length>=3){a.until=Date.now()+30*60e3;a.t=[]}if(store.abandono)try{Promise.resolve(store.abandono(uid,room)).catch(()=>{})}catch(e){}};
E.CFG.abBlock=uid=>{const a=uid&&AB.get(uid);return a&&a.until>Date.now()?a.until:0};
E.CFG.abWarn=uid=>{const a=uid&&AB.has(uid)&&abOf(uid);return a&&a.t.length==2?'Aviso: ya abandonaste 2 partidas en las últimas 24 h. Al tercer abandono no vas a poder entrar a salas públicas ni a partida aleatoria durante 30 minutos.':null}; // palmarés permanente (PostgreSQL)
E.CFG.onCareer=recs=>store.addCareers(recs); // historial de carreras de los jugadores con cuenta
// ---- Títulos offline: los informa el navegador. El servidor valida lo que SÍ puede comprobar (formato, club dentro de la competición, tamaño, límites de uso) y los guarda aparte, marcados como no verificables.
const {CUPS,TM}=require('./public/data'),Desafio=require('./public/desafio'),RL=new Map(),rlOk=(k,max)=>{const n=Date.now(),a=(RL.get(k)||[]).filter(t=>n-t<36e5);if(a.length>=max){RL.set(k,a);return false}a.push(n);RL.set(k,a);return true};
setInterval(()=>{const n=Date.now();for(const[k,a]of RL){const b=a.filter(t=>n-t<36e5);b.length?RL.set(k,b):RL.delete(k)}},6e5).unref();
// IP real para los límites: la del socket. X-Forwarded-For solo se usa con TRUST_PROXY=1 (detrás de un proxy propio) y se toma
// el ÚLTIMO salto, el que agrega ese proxy; el primero lo puede escribir cualquiera.
// SRV-01: tope de salas creadas por IP real y por hora; una sala en elección de clubes sin nadie conectado vence a los 5 min.
const CHAT_SSE_PER_IP=+process.env.CHAT_SSE_PER_IP||5,CHAT_IP=new Map();
const ROOM_CREATE_MAX=+process.env.ROOM_CREATE_MAX||20,ROOM_IDLE_PICK_MS=5*60e3,ROOM_IDLE_END_MS=10*60e3;   // SRV-05: una sala terminada sin nadie conectado se libera a los 10 min
const TRUST_PROXY=process.env.TRUST_PROXY==='1',ipOf=req=>{if(TRUST_PROXY){const xs=String(req.headers['x-forwarded-for']||'').split(',').map(x=>x.trim()).filter(Boolean);if(xs.length)return xs[xs.length-1]}return String(req.socket.remoteAddress||'').trim()};
function offlineRec(b,D=require('./public/data')){
 const tid=String(b.tid||''),comp=String(b.comp||''),club=String(b.club||''),fmt=String(b.fmt||''),n=Math.floor(+b.n);
 if(!/^[a-z0-9]{8,60}$/.test(tid))return'ID de torneo inválido';if(!['liga1','liga2','copa','mixto','grupos'].includes(fmt))return'Formato inválido';
 const cup=CUPS.find(c=>c.id==comp)||(D.INTL||[]).find(c=>c.id==comp),dv=cup?null:DIVS.find(d=>d.id==comp&&d.ok),all=comp=='all',custom=comp=='custom',pers=comp=='pers'||comp=='real'||custom,real=comp=='real',arg=comp=='copaarg';
 const libre=!!(cup&&cup.intl&&!cup.hist);   // Libertadores y Sudamericana sueltas: vale cualquier club, porque se puede entrar en lugar de otro o desde la fase previa
 const clubs=libre?Object.keys(D.TM).filter(id=>!D.TM[id].hist):cup?cup.clubs:dv?dv.teams.map(t=>t.id):all?DIVS.flatMap(d=>d.teams.map(t=>t.id)):arg?DIVS.filter(d=>/^ar\d+$/.test(d.id)).flatMap(d=>d.teams.map(t=>t.id)):pers?Object.keys(TM):null;   // REA-03: la Copa Argentina solo tiene clubes de divisiones argentinas
 if(!clubs)return'Competición inválida';if(!clubs.includes(club)||!TM[club])return'El club no pertenece a esa competición';
 if(!(n>=4&&n<=clubs.length)||(libre&&n>cup.clubs.length+(cup.l3?8:0)))return'Cantidad de equipos inválida';   // Sudamericana: 32 de los grupos + 8 terceros de la Libertadores
if(pers&&!((real||custom?n<=40:n<=20&&n%2==0)&&fmt!='copa'))return'Cantidad de equipos inválida';if(arg&&!(fmt=='copa'&&n==64))return'Cantidad de equipos inválida';
 return{tid,club,clubNombre:TM[club].name,dt:String(b.dt||'').replace(/[<>&"]/g,'').slice(0,16)||null,mod:'offline',comp:cup?cup.id:comp,compNombre:cup?cup.title:dv?dv.name:arg?'Copa Argentina':real?'Clásico realista':custom?(String(b.compNombre||'').trim()&&String(b.compNombre).trim()!='custom'?String(b.compNombre).replace(/[<>&"]/g,'').slice(0,60):'Carrera personalizada'):pers?'Clásico personalizado':'Todas las divisiones',fmt,n,competitivo:n>=MIN_EQUIPOS,at:Date.now(),ver:'offline-informado'};
}
const MIME={'.html':'text/html;charset=utf-8','.xml':'application/xml;charset=utf-8','.txt':'text/plain;charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.js':'text/javascript','.css':'text/css','.json':'application/json;charset=utf-8'};
// Lee el cuerpo JSON una sola vez: acumula Buffer y decodifica UTF-8 al final (un acento partido entre fragmentos no se rompe).
// El callback se llama UNA vez: con el objeto, o con null si el JSON es inválido o el pedido supera BODY_MAX bytes.
// Los errores que lance el propio callback no se tragan ni provocan una segunda respuesta.
const BODY_MAX=8192;
function body(req,cb){const parts=[];let size=0,done=false;const finish=v=>{if(done)return;done=true;cb(v)};
 req.on('data',d=>{if(done)return;size+=d.length;if(size>BODY_MAX){parts.length=0;finish(null);req.resume();return}parts.push(d)});
 req.on('end',()=>{if(done)return;let v=null;try{v=JSON.parse(Buffer.concat(parts).toString('utf8'))}catch(e){v=null}finish(v)});
 req.on('error',()=>finish(null))}
// ---- Cuentas (opcionales). El token viaja en el encabezado Authorization (o en el cuerpo). El uid de un jugador lo pone SOLO el servidor a partir del token: lo que mande el navegador se descarta.
const tokOf=(req,b)=>{const h=String(req.headers.authorization||'');return h.startsWith('Bearer ')?h.slice(7).trim():String((b&&b.tok)||'')};
const INVIT=new Map(),invDe=id=>{const n=Date.now(),o=[];for(const[de,x]of INVIT){if(x.hasta<=n)INVIT.delete(de);else if(x.para==id)o.push({de,code:x.code,l:x.hasta-n})}return o};
const withUser=(req,b,cb)=>{if(!b||typeof b!='object')return cb();delete b.uid;const t=tokOf(req,b);if(!t)return cb();store.userByToken(t).then(u=>{if(u)b.uid=u.id;cb()},()=>cb())};   // sin sesión válida = invitado
// Chat general: lectura pública, escritura con cuenta y eventos en vivo por SSE.
function salaInfo(code,pid){const r=E.rooms[code];if(!r||r.closed||r.offline)return{ok:false};const D=require('./public/data'),e=D.catalog().find(x=>x.key==r.cfg.div)||{};return{ok:true,code,h:r.order.filter(p=>!r.pl[p].bot).length,n:r.cfg.n,fase:r.phase,abierta:r.phase=='pick'&&r.order.length<r.cfg.n&&!r.pub,comp:e.cat=='barrial'?e.title:(e.name||E.titleName(r.cfg)),fmt:r.cfg.displayFmt||r.cfg.fmt,miembro:!!(pid&&r.pl[pid]&&!r.pl[pid].ai)}}
const CHAT_LAST_INV=new Map();
const CHAT_CLIENTS=new Set(),CHAT_LAST_SEND=new Map(),CHAT_BAD=['poronga','pija','verga','concha','cogida','cogido','coger','putita','putito','puta','puto','mierda'];
function chatFilter(raw){
 let msg=String(raw||'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,300);
 const re=new RegExp('(^|[^\\p{L}\\p{N}])('+CHAT_BAD.join('|')+')(?=$|[^\\p{L}\\p{N}])','giu');
 return msg.replace(re,(all,left,word)=>left+'•'.repeat(word.length));
}
function chatBroadcast(m,tipo='mensaje'){
 const packet='event: '+tipo+'\ndata:'+JSON.stringify(m)+'\n\n';
 for(const c of CHAT_CLIENTS){try{c.write(packet)}catch(e){CHAT_CLIENTS.delete(c)}}
}
const VISTOS=new Map();   // última consulta de cada cuenta a Amigos (solo en memoria): así se sabe quién está en línea
http.createServer((req,res)=>{try{const u=new URL(req.url,'http://x');
 if(req.method=='POST'&&u.pathname=='/api/titulo-offline')return body(req,b=>{const send=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json'});res.end(JSON.stringify(o))};
  if(!b)return send(400,{error:'Pedido inválido'});const rec=offlineRec(b);if(typeof rec=='string')return send(400,{error:rec});
  // SEG-05: los títulos offline exigen cuenta (tope por cuenta y por IP real); van al ranking offline, aparte del online.
  store.userByToken(tokOf(req,b)).then(us=>{if(!us)return send(401,{error:'Iniciá sesión para que tus títulos offline cuenten'});
  if(!rlOk('ip:'+ipOf(req),+process.env.TITLE_IP_MAX||30)||!rlOk('titu:'+us.id,30))return send(429,{error:'Demasiados títulos informados; probá más tarde'});
  return store.insert(rec).then(r=>r.status=='disabled'?send(503,{error:'Palmarés no disponible'}):send(200,{status:r.status}),e=>{console.error('offline:',e.message);send(503,{error:'Base de datos no disponible'})})}).catch(e=>{console.error('offline:',e.message);send(503,{error:'Base de datos no disponible'})})});
 // Mano a mano entre amigos (misma regla que el Worker): la sala queda reservada para la cuenta invitada; el aviso vive en memoria (INVIT).
 if(req.method=='POST'&&/^\/api\/mano\/(invitar|aceptar|rechazar|cancelar)$/.test(u.pathname))return body(req,async b=>{const ruta=u.pathname.slice(10),jn=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};
  if(!b||typeof b!='object')return jn(400,{error:'Pedido inválido'});try{const us=await store.userByToken(tokOf(req,b));if(!us)return jn(401,{error:'Iniciá sesión para jugar con tus amigos'});
   if(!rlOk('mam:'+us.id,200)||(ruta=='invitar'&&!rlOk('mai:'+us.id,40)))return jn(429,{error:'Demasiadas invitaciones; probá más tarde'});
   const uid=+us.id,code=String(b.code||''),base={pid:b.pid,name:b.name,uid,elo:await store.nivelMano(uid)},saca=c=>{for(const[k,x]of INVIT)if(x.code==c)INVIT.delete(k)},entrar=c=>{const r=E.mano({...base,op:'join',room:c});if(r.room)saca(c);return r},fin=r=>jn(r.error?400:200,r);
   if(ruta=='cancelar'){INVIT.delete(uid);return jn(200,{ok:1})}
   if(ruta=='rechazar'){const r=E.mano({...base,pid:b.pid||'x',op:'rechazo',room:code});if(!r.error)saca(code);return fin(r)}
   const bl=E.abMsg&&E.abMsg(uid);if(bl)return fin({error:bl});
   if(ruta=='aceptar'){const r=entrar(code);return fin(r.room?r:{error:'La invitación venció o se canceló'})}
   const id=+b.id,am=((await store.amigos(uid)).amigos||[]).find(x=>+x.id==id);if(!am)return fin({error:'Solo podés invitar a tus amigos'});
   for(const x of invDe(uid))if(x.de==id){const r=entrar(x.code);if(r.room)return fin(r)}
   let c;do c='mm'+(Math.random().toString(36)+'00000000').slice(2,10);while(E.rooms[c]);const r=E.mano({...base,op:'create',room:c,inv:{uid:id,n:am.usuario}});if(!r.error)INVIT.set(uid,{para:id,code:c,hasta:Date.now()+E.CFG.mmInv});return fin(r)
  }catch(e){console.error('mano amigo:',e&&e.message);jn(503,{error:'No se pudo completar la invitación'})}});
 if(req.method=='POST'&&(u.pathname=='/api/random'||u.pathname=='/api/mano'))return body(req,b=>{const send=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json'});res.end(JSON.stringify(o))};
  if(!b)return send(400,{error:'Pedido inválido'});if(!rlOk('rnd:'+ipOf(req),400))return send(429,{error:'Demasiados intentos; probá más tarde'});withUser(req,b,()=>u.pathname=='/api/mano'?store.nivelMano(b.uid).then(elo=>send(200,E.manoJoin({...b,elo}))):send(200,E.rJoin(b)))});
  if(u.pathname=='/api/amigos'||u.pathname.startsWith('/api/amigos/')){const jn=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))},dbErr=e=>{console.error('amigos:',e&&e.message);jn(503,{error:'Base de datos no disponible'})},ruta=u.pathname.slice(12);
   const go=b=>store.userByToken(tokOf(req,b)).then(us=>{if(!us)return jn(401,{error:'Iniciá sesión para usar Amigos'});const done=r=>r.error?jn(400,r):jn(200,r);
    if(req.method=='GET'&&ruta==''){const t=Date.now();VISTOS.set(+us.id,t);return store.amigos(us.id).then(d=>jn(200,d.amigos?{...d,invitaciones:invDe(+us.id).filter(x=>d.amigos.some(a=>+a.id==x.de)),amigos:d.amigos.map(a=>({...a,enLinea:t-(VISTOS.get(+a.id)||0)<1e5}))}:d))}
    if(req.method!='POST')return jn(404,{error:'No existe'});
    if(!rlOk('amg:'+us.id,200))return jn(429,{error:'Demasiadas acciones; probá más tarde'});
    if(ruta=='solicitar'){if(!rlOk('amgs:'+us.id,40))return jn(429,{error:'Enviaste muchas solicitudes; probá más tarde'});return store.solicitar(us.id,b.usuario).then(done)}
    if(ruta=='responder')return store.responder(us.id,b.id,b.accion).then(done);
    if(ruta=='cancelar')return store.cancelarSol(us.id,b.id).then(done);
    if(ruta=='quitar')return store.quitarAmigo(us.id,b.id).then(done);
    return jn(404,{error:'No existe'})}).catch(dbErr);
   return req.method=='POST'?body(req,b=>b?go(b):jn(400,{error:'Pedido inválido'})):go(null)}
  if(u.pathname.startsWith('/api/auth/')){const jn=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))},dbErr=e=>{console.error('auth:',e&&e.message);jn(503,{error:'Base de datos no disponible'})},ruta=u.pathname.slice(10);
   if(req.method=='POST'&&(ruta=='registro'||ruta=='login'))return body(req,b=>{if(!b)return jn(400,{error:'Pedido inválido'});const ip=ipOf(req);
    if(ruta=='registro'&&!rlOk('reg:'+ip,30))return jn(429,{error:'Demasiados intentos; probá más tarde'});
    if(ruta=='login'&&(!rlOk('lg:'+ip,150)||!rlOk('lgu:'+ip+'|'+String(b.usuario||'').toLowerCase().slice(0,16),20)))return jn(429,{error:'Demasiados intentos; probá más tarde'});
    (ruta=='registro'?store.registrar:store.login)(b.usuario,b.clave).then(r=>r.error?jn(ruta=='login'?401:400,r):jn(200,r),dbErr)});
   if(req.method=='POST'&&(ruta=='recuperar'||ruta=='codigo'))return body(req,b=>{if(!b)return jn(400,{error:'Pedido inválido'});if(!rlOk('rec:'+ipOf(req),20))return jn(429,{error:'Demasiados intentos; probá más tarde'});
    if(ruta=='recuperar')return store.recuperar(b.usuario,b.codigo,b.clave).then(r=>jn(r.error?400:200,r),dbErr);
    store.userByToken(tokOf(req,b)).then(us=>us?store.codigoNuevo(us.id,b.clave).then(r=>jn(r.error?400:200,r)):jn(401,{error:'Sesión inválida o vencida'})).catch(dbErr)});
   if(req.method=='POST'&&ruta=='logout')return body(req,b=>store.logout(tokOf(req,b)).then(()=>jn(200,{ok:1}),()=>jn(200,{ok:1})));
   if(req.method=='GET'&&(ruta=='yo'||ruta=='perfil'))return store.userByToken(tokOf(req)).then(us=>{if(!us)return jn(401,{error:'Sesión inválida o vencida'});return ruta=='yo'?jn(200,{usuario:us.usuario}):store.perfil(us.id).then(d=>jn(200,d))}).catch(dbErr);
   if(req.method=='GET'&&ruta=='desafios')return store.userByToken(tokOf(req)).then(us=>{if(!us)return jn(401,{error:'Sesión inválida o vencida'});return store.desafios(us.id).then(d=>jn(200,{desafios:d||{}}))}).catch(dbErr);
   if(req.method=='POST'&&ruta=='descripcion')return body(req,b=>{if(!b)return jn(400,{error:'Pedido inválido'});store.userByToken(tokOf(req,b)).then(us=>{if(!us)return jn(401,{error:'Iniciá sesión para cambiar tu frase'});return store.definirDescripcion(us.id,b.descripcion).then(d=>jn(d.error?400:200,d))}).catch(dbErr)});
   if(req.method=='POST'&&ruta=='banner')return body(req,b=>{if(!b)return jn(400,{error:'Pedido inválido'});store.userByToken(tokOf(req,b)).then(us=>{if(!us)return jn(401,{error:'Iniciá sesión para cambiar tu banner'});return store.definirBanner(us.id,b.banner).then(d=>jn(d.error?400:200,d))}).catch(dbErr)});
   if(req.method=='POST'&&ruta=='favorito')return body(req,b=>{if(!b)return jn(400,{error:'Pedido inválido'});store.userByToken(tokOf(req,b)).then(us=>{if(!us)return jn(401,{error:'Iniciá sesión para elegir tu club favorito'});const club=String(b.club||'');if(!TM[club])return jn(400,{error:'Elegí un club válido'});return store.definirFavorito(us.id,club).then(d=>jn(d.error?409:200,d))}).catch(dbErr)});
   // carrera offline: se juega en el celular y el servidor no puede comprobar los partidos; valida lo que sí puede (club dentro de la competición, formato, tamaño, límites) y la guarda como offline.
   if(req.method=='POST'&&ruta=='carrera')return body(req,b=>{if(!b)return jn(400,{error:'Pedido inválido'});
    store.userByToken(tokOf(req,b)).then(us=>{if(!us)return jn(401,{error:'Sesión inválida o vencida'});
     const rec=offlineRec(b,Desafio.datosPara(b,require('./public/data')));if(typeof rec=='string')return jn(400,{error:rec});
     if(!rlOk('car:'+ipOf(req),120)||!rlOk('caru:'+us.id,120))return jn(429,{error:'Demasiados registros; probá más tarde'});
     const pos=b.pos==null?null:Math.floor(+b.pos),num=x=>x==null?null:Math.max(0,Math.min(999,Math.floor(+x)||0));
     if(pos!=null&&!(pos>=1&&pos<=rec.n))return jn(400,{error:'Posición inválida'});
     return store.addCareers([{...rec,uid:us.id,origen:Desafio.coincide({...rec,mix:b.mix},b.desafio,require('./public/data'))?'desafio:'+b.desafio:'offline',pos,resultado:String(b.resultado||'').replace(/[<>&"]/g,'').slice(0,40)||null,campeon:!!b.campeon,pj:num(b.pj),g:num(b.g),e:num(b.e),p:num(b.p),gf:num(b.gf),gc:num(b.gc),pts:num(b.pts),clw:b.clw,dts:b.dts,dtn:b.dtn,dtm:b.dtm,dte:b.dte}]).then(()=>jn(200,{ok:1}))}).catch(dbErr)});
   return jn(404,{error:'No existe'})}
 if(u.pathname=='/api/tecnico'&&req.method=='GET'){const usuario=u.searchParams.get('usuario')||'';return store.perfilPublico(usuario).then(d=>{const code=d.error?404:200;res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d))},e=>{console.error('[api/tecnico]',e&&e.stack||e);res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Perfil no disponible'}))})}
 if(u.pathname=='/api/ranking-mano'&&req.method=='GET')return store.rankingMano((u.searchParams.get('usuario')||'').slice(0,24)).then(d=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d))},e=>{console.error('[api/ranking-mano]',e&&e.stack||e);res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Ranking de mano a mano no disponible'}))});
 if(u.pathname=='/api/desafio/tabla'&&req.method=='GET'){const hoy=Desafio.hoyAR(),f=u.searchParams.get('fecha')||hoy,jt=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};   // tabla del Desafío del día (primer intento por cuenta)
  if(!Desafio.valida(f)||f>hoy)return jt(400,{error:'Fecha inválida'});return store.desafioTabla(f,String(u.searchParams.get('yo')||'').slice(0,24)).then(d=>jt(200,d),e=>{console.error('[api/desafio/tabla]',e&&e.stack||e);jt(503,{error:'Tabla del día no disponible'})})}
 if(u.pathname=='/api/ranking-hinchas'&&req.method=='GET')return store.rankingHinchas().then(d=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d))},e=>{console.error('[api/ranking-hinchas]',e&&e.stack||e);res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Ranking de hinchas no disponible'}))});
 if(u.pathname=='/api/ranking-tecnicos'&&req.method=='GET'){const periodo=u.searchParams.get('periodo'),tipo=u.searchParams.get('tipo')=='offline'?'offline':'online';return store.rankingTecnicos(periodo,tipo).then(d=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d))},e=>{console.error('[api/ranking-tecnicos]',e&&e.stack||e);res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Ranking no disponible'}))})}
 if(u.pathname=='/api/sala-info'&&req.method=='GET'){const c=String(u.searchParams.get('code')||'').toLowerCase(),i=/^[a-z0-9]{3,12}$/.test(c)?salaInfo(c,''):{error:'Código inválido'};delete i.miembro;res.writeHead(i.error?400:200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify(i))}
 if(u.pathname=='/api/chat'&&req.method=='GET')return store.userByToken(tokOf(req)).then(us=>store.chatHistorial(+u.searchParams.get('limit')||80,us&&us.id,u.searchParams.get('canal'))).then(d=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d))},e=>{console.error('[api/chat GET]',e&&e.stack||e);res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Chat no disponible'}))});
 if(u.pathname=='/api/chat/eliminar'&&req.method=='POST')return body(req,b=>{const send=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};if(!b)return send(400,{error:'Pedido inválido'});store.userByToken(tokOf(req,b)).then(async us=>{if(!us)return send(401,{error:'Iniciá sesión'});const owner=isOwnerId(us.id,process.env),moderador=owner||await store.chatEsModerador(us.id);const d=await store.chatEliminar(us.id,b.id,owner,moderador);if(d.error)return send(403,d);chatBroadcast({id:d.id},'eliminado');return send(200,d)}).catch(e=>{console.error('[chat eliminar]',e&&e.stack||e);send(500,{error:'No se pudo eliminar el comentario. Revisá los registros del servidor.'})})});
 if(u.pathname=='/api/chat/reaccion'&&req.method=='POST')return body(req,b=>{const jn=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};if(!b)return jn(400,{error:'Pedido inválido'});store.userByToken(tokOf(req,b)).then(async us=>{if(!us)return jn(401,{error:'Iniciá sesión para reaccionar'});if(!rlOk('chatvote:'+us.id,180))return jn(429,{error:'Demasiadas reacciones; probá más tarde'});const d=await store.chatVotar(us.id,b.id,b.valor);if(d.error)return jn(400,d);chatBroadcast({id:d.reaccion.id,likes:d.reaccion.likes,dislikes:d.reaccion.dislikes},'reaccion');return jn(200,d)}).catch(()=>jn(503,{error:'Chat no disponible'}))});
 if(u.pathname=='/api/chat/reaccionarios'&&req.method=='GET')return store.userByToken(tokOf(req)).then(async us=>{
  if(!us){res.writeHead(401,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Iniciá sesión'}))}
  const owner=isOwnerId(us.id,process.env),moderador=owner||await store.chatEsModerador(us.id);
  if(!moderador){res.writeHead(403,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'No tenés permisos para ver quién reaccionó'}))}
  const d=await store.chatReaccionUsuarios(u.searchParams.get('id'),u.searchParams.get('valor'));
  res.writeHead(d.error?400:200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d));
 }).catch(()=>{res.writeHead(503);res.end(JSON.stringify({error:'Chat no disponible'}))});
 if(u.pathname=='/api/chat/stream'&&req.method=='GET'){
  // SRV-04: tope de conexiones SSE del chat por IP real (cada pestaña abre una).
  const cip=ipOf(req);if((CHAT_IP.get(cip)||0)>=CHAT_SSE_PER_IP){res.writeHead(429,{'Content-Type':'application/json','Retry-After':'30'});return res.end(JSON.stringify({error:'Demasiadas conexiones al chat desde tu red'}))}
  CHAT_IP.set(cip,(CHAT_IP.get(cip)||0)+1);
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'});res.write('retry:3000\nevent: conectado\ndata:{}\n\n');CHAT_CLIENTS.add(res);req.on('close',()=>{CHAT_CLIENTS.delete(res);const n=(CHAT_IP.get(cip)||1)-1;n>0?CHAT_IP.set(cip,n):CHAT_IP.delete(cip)});return;
 }
 if(u.pathname=='/api/chat'&&req.method=='POST')return body(req,b=>{if(!b)return jnChat(400,{error:'Pedido inválido'});store.userByToken(tokOf(req,b)).then(async us=>{if(!us)return jnChat(401,{error:'Iniciá sesión para escribir en el chat'});const owner=isOwnerId(us.id,process.env),moderador=owner||await store.chatEsModerador(us.id),intervalo=moderador?10000:20000,now=Date.now(),last=CHAT_LAST_SEND.get(us.id)||0,wait=intervalo-(now-last);if(b.sala){const sala=String(b.sala).toLowerCase(),li=CHAT_LAST_INV.get(us.id)||0,wi=30000-(now-li);if(!owner&&wi>0)return jnChat(429,{error:'Podés publicar el código de tu sala cada 30 segundos. Esperá '+Math.ceil(wi/1000)+' s.',espera:Math.ceil(wi/1000)});const info=salaInfo(sala,String(b.pid||'').slice(0,40));if(!info.ok||!info.abierta)return jnChat(400,{error:'Esa sala no está esperando jugadores'});if(!info.miembro)return jnChat(403,{error:'Solo podés invitar a una sala en la que estés'});return store.chatEnviar(us.id,'',b.canal,sala).then(d=>{if(d.error)return jnChat(403,d);if(!owner)CHAT_LAST_INV.set(us.id,now);chatBroadcast(d.mensaje);return jnChat(200,d)})}if(!owner&&wait>0)return jnChat(429,{error:'Para evitar spam, esperá '+Math.ceil(wait/1000)+' segundos antes de enviar otro mensaje.',espera:Math.ceil(wait/1000)});if(!owner)CHAT_LAST_SEND.set(us.id,now);return store.chatEnviar(us.id,chatFilter(b.mensaje),b.canal).then(d=>{if(d.error){if(!owner)CHAT_LAST_SEND.delete(us.id);return jnChat(403,d)}chatBroadcast(d.mensaje);return jnChat(200,d)}).catch(e=>{if(!owner)CHAT_LAST_SEND.delete(us.id);throw e})}).catch(()=>jnChat(503,{error:'Chat no disponible'}));function jnChat(code,data){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}});
 if(u.pathname=='/api/chat/permisos'&&req.method=='GET')return store.userByToken(tokOf(req)).then(async us=>{if(!us){res.writeHead(401,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Iniciá sesión'}))}const owner=isOwnerId(us.id,process.env),moderador=owner||await store.chatEsModerador(us.id);res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({owner,moderador}))}).catch(()=>{res.writeHead(503);res.end()});
 if(u.pathname=='/api/chat/moderar'&&req.method=='POST')return body(req,b=>{if(!b)return jnMod(400,{error:'Pedido inválido'});store.userByToken(tokOf(req,b)).then(async us=>{if(!us)return jnMod(401,{error:'Iniciá sesión'});const owner=isOwnerId(us.id,process.env),moderador=owner||await store.chatEsModerador(us.id),accion=String(b.accion||'');if(!moderador)return jnMod(403,{error:'No tenés permisos de moderación'});if(['suspender','moderar','desmoderar'].includes(accion)&&!owner)return jnMod(403,{error:'Esta acción está reservada al propietario del chat'});const d=await store.chatModeracionNombre(us.id,b.usuario,accion,b.minutos,b.razon);return jnMod(d.error?400:200,d)}).catch(()=>jnMod(503,{error:'Chat no disponible'}));function jnMod(code,data){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}});
 if(u.pathname=='/api/salas'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify(E.pubList()))}   // salas públicas
 if(req.method=='POST'&&u.pathname=='/api/pub')return body(req,b=>{const send=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json'});res.end(JSON.stringify(o))};
  if(!b)return send(400,{error:'Pedido inválido'});if(!rlOk('pub:'+ipOf(req),120))return send(429,{error:'Demasiados intentos; probá más tarde'});withUser(req,b,()=>{delete b.oficial;const r=E.pubApi(b);send(r.error?400:200,r)})});
 if(req.method=='POST'&&u.pathname=='/act')return body(req,b=>withUser(req,b,()=>{if(b&&b.a=='create'&&!rlOk('sala:'+ipOf(req),ROOM_CREATE_MAX)){res.writeHead(429,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Demasiadas salas creadas; probá más tarde'}))}const e=b?E.act(b):'Pedido inválido';res.writeHead(e?400:200,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e}))}));
 if(u.pathname=='/api/sesion'){const r=rooms[(u.searchParams.get('room')||'').toLowerCase()],pid=u.searchParams.get('pid'),P=r&&!r.offline&&!r.closed&&pid&&(r.pl[pid]||(r.spec&&r.spec[pid]));const ok=!!P&&!(P.ai&&!P.nm0);res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify({ok}))}   // ¿sigue existiendo mi sala? (para volver a entrar al recargar la página)
 if(u.pathname=='/ev'){const r=rooms[(u.searchParams.get('room')||'').toLowerCase()],pid=u.searchParams.get('pid'),rc=r&&pid&&E.reclaim(r.code,pid),c=r&&((r.pl[pid]&&!r.pl[pid].ai)?r.pl[pid]:(r.spec&&r.spec[pid]));if(!c){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'});c.res=res;res.write('retry:2000\n\n');E.listen(r.code,pid,v=>res.write('data:'+JSON.stringify(v)+'\n\n'));req.on('close',()=>{if(c.res===res){c.res=null;E.listen(r.code,pid,null)}});return}
 if(u.pathname=='/teams.json'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(DIVS))}
 if(u.pathname=='/api/ranking'){const g=k=>u.searchParams.get(k)||'',year=/^20\d{2}$/.test(g('year'))?Number(g('year')):0,f={mod:['online','clasico','barrial','offline'].includes(g('mod'))?g('mod'):'online',comp:/^[a-z0-9]{1,30}$/.test(g('comp'))?g('comp'):'',fmt:['liga','copa','mixto','grupos'].includes(g('fmt'))?g('fmt'):'',country:/^[A-Za-zÁÉÍÓÚáéíóúñÑ ]{2,30}$/.test(g('country'))?g('country'):'',year};
  return store.ranking(f).then(d=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({...d,filtros:f}))},e=>{console.error('[api/ranking clubes]',e&&e.stack||e);res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Base de datos no disponible'}))})}
 if(u.pathname=='/api/titulo'){const id=u.searchParams.get('id')||'',jn=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};if(!/^[a-z0-9]{8,60}$/.test(id))return jn(400,{error:'ID inválido'});
  return store.titulo(id).then(d=>d.error?jn(404,d):jn(200,d),e=>jn(503,{error:'Base de datos no disponible'}))}
 if(u.pathname=='/api/club'){const id=u.searchParams.get('id')||'';if(!/^[a-z0-9]{1,40}$/.test(id)||!TM[id]){res.writeHead(404,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Club inexistente'}))}
  return store.club(id).then(d=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({id,nombre:TM[id].name,...d}))},e=>{res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Base de datos no disponible'}))})}
 if(u.pathname=='/api/titulos'){return store.list(+u.searchParams.get('limit')||100).then(d=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d))},e=>{res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Base de datos no disponible'}))})}
 if(u.pathname=='/health'){res.writeHead(200);return res.end('ok '+Object.keys(rooms).length+' db='+store.status())}
 let ruta;try{ruta=decodeURIComponent(u.pathname)}catch(_){res.writeHead(400);return res.end('400')}   // SRV-07: URI mal formada → 400, no 500
 let f=path.normalize(path.join(PUB,u.pathname=='/'?'index.html':ruta));
 if(!(f+path.sep).startsWith(PUB.replace(/[\\/]+$/,'')+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('404')}
 const entry=u.pathname=='/'||u.pathname=='/index.html';res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':entry?'no-store, no-cache, must-revalidate':'public,max-age=300'});fs.createReadStream(f).pipe(res)}catch(e){try{res.writeHead(500);res.end()}catch(_){}}}).listen(PORT,()=>console.log('Liga FC en http://localhost:'+PORT));
function sweep(now){for(const c of CHAT_CLIENTS)try{c.write(':ping\n\n')}catch(e){CHAT_CLIENTS.delete(c)}for(const k in rooms){const r=rooms[k];r.order.forEach(p=>{const c=r.pl[p].res;if(c)try{c.write(':ping\n\n')}catch(e){}});Object.values(r.spec||{}).forEach(c=>{if(c.res)try{c.res.write(':ping\n\n')}catch(e){}});const nadie=!r.order.some(p=>r.pl[p].res);if(nadie&&(now-r.touched>36e5||r.broken||(r.phase=='pick'&&!r.offline&&now-r.touched>ROOM_IDLE_PICK_MS)||(r.phase=='end'&&now-r.touched>ROOM_IDLE_END_MS))){clearInterval(r.timer);delete rooms[k]}}}
setInterval(()=>sweep(Date.now()),15000).unref();
module.exports={sweep};   // para test-servidor.js
process.on('uncaughtException',e=>console.error('error no capturado:',e&&e.stack||e));   // SRV-06: los errores del reloj de cada sala se aíslan en engine.js (safeTick)process.on('unhandledRejection',e=>console.error('promesa rechazada',e&&e.message));
