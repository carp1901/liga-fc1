// Palmarés permanente en PostgreSQL (Railway). Usa la variable DATABASE_URL y el paquete "pg".
// Solo lo usa server.js; NO está dentro de /public (no se sirve al navegador).
// Un título = una fila. torneo_id es UNIQUE: aunque el servidor reintente o se reconecte, un torneo registra un solo título.
const SCHEMA=`
CREATE TABLE IF NOT EXISTS titulos(
 id SERIAL PRIMARY KEY,
 torneo_id TEXT NOT NULL UNIQUE,
 club TEXT NOT NULL,
 club_nombre TEXT NOT NULL,
 dt TEXT,
 modalidad TEXT NOT NULL,
 competicion TEXT NOT NULL,
 competicion_nombre TEXT NOT NULL,
 formato TEXT NOT NULL,
 participantes INTEGER NOT NULL,
 verificacion TEXT NOT NULL DEFAULT 'pid-navegador',
 estado TEXT NOT NULL DEFAULT 'valido',
 finalizado TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS titulos_club_idx ON titulos(club);
CREATE INDEX IF NOT EXISTS titulos_comp_idx ON titulos(modalidad, competicion);
CREATE TABLE IF NOT EXISTS usuarios(
 id SERIAL PRIMARY KEY,
 usuario TEXT NOT NULL,
 usuario_lc TEXT NOT NULL UNIQUE,
 pass_hash TEXT NOT NULL,
 creado TIMESTAMPTZ NOT NULL DEFAULT now(),
 ultimo_ingreso TIMESTAMPTZ
);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS rec_hash TEXT;
CREATE TABLE IF NOT EXISTS sesiones(
 token_hash TEXT PRIMARY KEY,
 usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 creada TIMESTAMPTZ NOT NULL DEFAULT now(),
 vence TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sesiones_usuario_idx ON sesiones(usuario_id);
CREATE TABLE IF NOT EXISTS carreras(
 id SERIAL PRIMARY KEY,
 usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 torneo_id TEXT NOT NULL,
 club TEXT NOT NULL,
 club_nombre TEXT,
 modalidad TEXT NOT NULL,
 origen TEXT,
 competicion TEXT,
 competicion_nombre TEXT,
 formato TEXT,
 participantes INTEGER,
 posicion INTEGER,
 resultado TEXT,
 campeon BOOLEAN NOT NULL DEFAULT false,
 pj INTEGER, g INTEGER, e INTEGER, p INTEGER, gf INTEGER, gc INTEGER, pts INTEGER,
 competitivo BOOLEAN NOT NULL DEFAULT false,
 participantes_reales INTEGER NOT NULL DEFAULT 0,
 finalizado TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(usuario_id, torneo_id)
);
CREATE INDEX IF NOT EXISTS carreras_usuario_idx ON carreras(usuario_id, finalizado DESC);
CREATE INDEX IF NOT EXISTS carreras_origen_idx ON carreras(origen);
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS competitivo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS participantes_reales INTEGER NOT NULL DEFAULT 0;
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS filosofia TEXT;
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS clasicos_ganados INTEGER NOT NULL DEFAULT 0;
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS rival_id INTEGER;
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS rival_club TEXT;
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS nota_suma REAL;
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS nota_pj INTEGER;
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS nota_max REAL;
ALTER TABLE carreras ADD COLUMN IF NOT EXISTS esperado REAL;
CREATE TABLE IF NOT EXISTS amistades(
 id SERIAL PRIMARY KEY,
 de_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 a_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 estado TEXT NOT NULL DEFAULT 'pendiente',
 creada TIMESTAMPTZ NOT NULL DEFAULT now(),
 aceptada TIMESTAMPTZ,
 CHECK (de_id <> a_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS amistades_par_idx ON amistades(LEAST(de_id,a_id), GREATEST(de_id,a_id));
CREATE INDEX IF NOT EXISTS amistades_a_idx ON amistades(a_id, estado);
CREATE INDEX IF NOT EXISTS amistades_de_idx ON amistades(de_id, estado);
CREATE TABLE IF NOT EXISTS perfiles(
 usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
 club_favorito TEXT NOT NULL,
 descripcion TEXT NOT NULL DEFAULT '',
 banner TEXT,
 creado TIMESTAMPTZ NOT NULL DEFAULT now(),
 actualizado TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE perfiles ADD COLUMN IF NOT EXISTS banner TEXT;
CREATE TABLE IF NOT EXISTS chat_mensajes(
 id BIGSERIAL PRIMARY KEY,
 usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
 usuario TEXT NOT NULL,
 mensaje TEXT NOT NULL,
 creado TIMESTAMPTZ NOT NULL DEFAULT now(),
 eliminado BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS chat_mensajes_id_idx ON chat_mensajes(id DESC);
ALTER TABLE chat_mensajes ADD COLUMN IF NOT EXISTS canal TEXT NOT NULL DEFAULT 'global';
ALTER TABLE chat_mensajes ADD COLUMN IF NOT EXISTS sala TEXT;
CREATE INDEX IF NOT EXISTS chat_mensajes_canal_idx ON chat_mensajes(canal,id DESC);
CREATE TABLE IF NOT EXISTS chat_reacciones(
 mensaje_id BIGINT NOT NULL REFERENCES chat_mensajes(id) ON DELETE CASCADE,
 usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 valor SMALLINT NOT NULL CHECK(valor IN (-1,1)),
 creada TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(mensaje_id,usuario_id)
);
CREATE INDEX IF NOT EXISTS chat_reacciones_mensaje_idx ON chat_reacciones(mensaje_id);
CREATE TABLE IF NOT EXISTS chat_sanciones(
 usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
 tipo TEXT NOT NULL CHECK(tipo IN ('mute','suspension')),
 hasta TIMESTAMPTZ,
 razon TEXT NOT NULL DEFAULT '',
 por_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
 creada TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cuentas_baneadas(
 usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
 razon TEXT NOT NULL,
 por_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
 creado TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS chat_moderadores(
 usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
 por_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
 creada TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
const INSERT=`INSERT INTO titulos(torneo_id,club,club_nombre,dt,modalidad,competicion,competicion_nombre,formato,participantes,finalizado,verificacion)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (torneo_id) DO NOTHING RETURNING id`;
// Para rankings: se leen los títulos válidos y se agrupan en JS (rankRows). Consulta simple a propósito.
const ALL=`SELECT torneo_id,club,club_nombre,modalidad,competicion,competicion_nombre,formato,participantes,finalizado FROM titulos WHERE estado='valido' ORDER BY finalizado, id`;
const LIST=`SELECT id,torneo_id,club,club_nombre,dt,modalidad,competicion,competicion_nombre,formato,participantes,verificacion,estado,finalizado
 FROM titulos WHERE estado='valido' ORDER BY finalizado DESC, id DESC LIMIT $1`;
const COUNT=`SELECT count(*)::int AS n FROM titulos WHERE estado='valido'`;

let pool=null,configured=false,schemaP=null,lastErr='',cache=null;
const RETRIES=+process.env.TITLE_RETRIES||20,RETRY_MS=+process.env.TITLE_RETRY_MS||30000;

function sslFor(url){
  if(process.env.PGSSL==='0')return false;if(process.env.PGSSL==='1')return{rejectUnauthorized:false};
  if(/sslmode=disable/.test(url))return false;
  let h='';try{h=new URL(url).hostname}catch(e){}
  return(/\.railway\.internal$|^localhost$|^127\./.test(h))?false:{rejectUnauthorized:false}; // el proxy público de Railway exige SSL; la red interna no
}
// opts.pool permite inyectar un pool de prueba
function init(opts){
  opts=opts||{};
  if(opts.pool){pool=opts.pool;configured=true;if(typeof RK_CACHE!=='undefined')RK_CACHE.clear()}
  else{
    const url=process.env.DATABASE_URL;
    if(!url){console.log('palmarés: sin DATABASE_URL → los títulos NO se guardan');return Promise.resolve(false)}
    let pg;try{pg=require('pg')}catch(e){console.error('palmarés: falta el paquete "pg" (package.json) → los títulos NO se guardan');lastErr='falta pg';return Promise.resolve(false)}
    pool=new pg.Pool({connectionString:url,ssl:sslFor(url),max:4,connectionTimeoutMillis:8000,idleTimeoutMillis:30000});
    pool.on('error',e=>{lastErr=e.message});configured=true;
  }
  return ensure().then(()=>{console.log('palmarés: PostgreSQL listo (tabla titulos)');return true},e=>{console.error('palmarés: no se pudo preparar la tabla (se reintenta al registrar):',e.message);return false});
}
const ensure=()=>schemaP||(schemaP=pool.query(SCHEMA).then(()=>{lastErr=''}).catch(e=>{schemaP=null;lastErr=e.message;throw e}));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

async function insertOnce(rec){
  await ensure();
  const r=await pool.query(INSERT,[rec.tid,rec.club,rec.clubNombre,rec.dt||null,rec.mod,rec.comp,rec.compNombre,rec.fmt,rec.n,new Date(rec.at||Date.now()).toISOString(),rec.ver||'pid-navegador']);
  cache=null;lastErr='';return r.rowCount>0?{status:'inserted'}:{status:'duplicate'};
}
// Registra el título. Si la base no responde, reintenta (la fila es idempotente por torneo_id).
async function register(rec){
  if(!configured)return{status:'disabled'};
  let err;
  for(let i=0;i<RETRIES;i++){
    try{return await insertOnce(rec)}catch(e){err=e;lastErr=e.message;console.error('palmarés: intento '+(i+1)+' falló:',e.message);if(i<RETRIES-1)await sleep(RETRY_MS)}
  }
  throw err;
}
async function list(limit){
  if(!configured)return{enabled:false,total:0,titulos:[]};
  await ensure();
  const [a,b]=await Promise.all([pool.query(LIST,[Math.max(1,Math.min(500,+limit||100))]),pool.query(COUNT)]);
  return{enabled:true,total:b.rows[0].n,titulos:a.rows};
}
// Ranking: títulos por club. mod: online (clásico+barrial) | clasico | barrial | offline. comp: id de competición/división. fmt: liga | copa.
// Empates: comparten posición (1,1,3…) y se listan por orden alfabético.
function rankRows(rows,f){
  f=f||{};const mod=f.mod||'online';
  const recordCountry=r=>{const c=String(r.competicion||'').toLowerCase(),club=String(r.club||'').toLowerCase();
  // La identidad del club tiene prioridad: evita que un identificador de competición genérico o heredado lo asigne al país equivocado.
  if(club.startsWith('uy_'))return'Uruguay';if(club.startsWith('br_'))return'Brasil';
  if(c==='uy'||c.startsWith('uy1')||c.startsWith('uy2'))return'Uruguay';if(c==='br'||c.startsWith('br1')||c.startsWith('br2'))return'Brasil';
  // Las copas barriales actuales pertenecen a Argentina.
  if(['sur','oeste','norte','caba','cuyo','litoral','noa','patagonia','cordoba','bonaerense','ar','ar1','ar2','ar3','ar4','ar5','ar6','copaarg','real','all','custom','pers'].includes(c)||c.startsWith('ar'))return'Argentina';
  return'Argentina'
 };
  const pass=r=>(mod=='online'?(r.modalidad=='clasico'||r.modalidad=='barrial'):r.modalidad==mod)&&(!f.comp||(f.comp=='all'?/^(ar|uy|br)\d+$/i.test(String(r.competicion||'')):r.competicion==f.comp))&&(!f.country||recordCountry(r)==f.country)&&(!f.fmt||(f.fmt=='copa'?r.formato=='copa':f.fmt=='mixto'?r.formato=='mixto':f.fmt=='grupos'?r.formato=='grupos':String(r.formato).startsWith('liga')));
  const by=new Map();let total=0;
  for(const r of rows){if(!pass(r))continue;total++;const t=new Date(r.finalizado).getTime()||0,x=by.get(r.club);
    if(x){x.titulos++;if(t>=x.t){x.t=t;x.nombre=r.club_nombre}}else by.set(r.club,{club:r.club,nombre:r.club_nombre,titulos:1,t})}
  const a=[...by.values()].sort((p,q)=>q.titulos-p.titulos||String(p.nombre).localeCompare(String(q.nombre),'es'));
  let pos=0;a.forEach((x,i)=>{if(i==0||x.titulos!=a[i-1].titulos)pos=i+1;x.pos=pos});
  a.forEach(x=>{x.empate=a.filter(y=>y.pos==x.pos).length>1;x.ultimo=x.t?new Date(x.t).toISOString():null;delete x.t});
  return{total,rows:a};
}
async function allRows(){await ensure();if(!cache||Date.now()-cache.at>10000)cache={at:Date.now(),rows:(await pool.query(ALL)).rows};return cache.rows}
async function ranking(f){
  if(!configured)return{enabled:false,total:0,rows:[]};
  const all=await allRows(),year=Number(f&&f.year)||0;
  const rows=year?all.filter(r=>new Date(r.finalizado).getFullYear()==year):all;
  return{enabled:true,temporada:year||null,...rankRows(rows,f)};
}
// Ficha de un club: totales por modalidad, posición en cada ranking, competiciones ganadas e historial reciente. Todo sale del mismo registro que los rankings (mismas cifras).
function clubStats(rows,id){
  const mine=rows.filter(r=>r.club==id),isOn=r=>r.modalidad=='clasico'||r.modalidad=='barrial',MODS=['online','clasico','barrial','offline'];
  const totales={};for(const m of MODS)totales[m]=mine.filter(r=>m=='online'?isOn(r):r.modalidad==m).length;
  const posiciones={};for(const m of MODS){const rk=rankRows(rows,{mod:m}),x=rk.rows.find(y=>y.club==id);posiciones[m]=x?{pos:x.pos,de:rk.rows.length,empate:x.empate}:null}
  const g=new Map();for(const r of mine){const k=r.modalidad+'|'+r.competicion,t=new Date(r.finalizado).getTime()||0,x=g.get(k);if(x){x.titulos++;if(t>x.t)x.t=t}else g.set(k,{mod:r.modalidad,comp:r.competicion,nombre:r.competicion_nombre||r.competicion,titulos:1,t})}
  const competiciones=[...g.values()].map(x=>{const rk=rankRows(rows,{mod:x.mod,comp:x.comp}),y=rk.rows.find(z=>z.club==id);return{mod:x.mod,comp:x.comp,nombre:x.nombre,titulos:x.titulos,ultimo:x.t?new Date(x.t).toISOString():null,pos:y?y.pos:null,empate:y?y.empate:false,de:rk.rows.length}}).sort((a,b)=>b.titulos-a.titulos||String(a.nombre).localeCompare(String(b.nombre),'es'));
  const historial=mine.slice().sort((a,b)=>new Date(b.finalizado)-new Date(a.finalizado)).slice(0,20).map(r=>({tid:r.torneo_id,fecha:new Date(r.finalizado).toISOString(),mod:r.modalidad,comp:r.competicion,nombre:r.competicion_nombre||r.competicion,fmt:r.formato}));
  return{totales,posiciones,competiciones,historial};
}
// Datos de UN título validado para armar la tarjeta para compartir. Sale solo del registro del servidor (nunca de texto del navegador).
// numero = posición de este título entre los del club en su grupo (online = clásico + barrial; offline aparte), por fecha de finalización.
function tituloInfo(rows,tid){
  const r=rows.find(x=>x.torneo_id==tid);if(!r)return null;
  const g=x=>x.modalidad=='offline'?'offline':'online',same=rows.filter(x=>x.club==r.club&&g(x)==g(r)).sort((a,b)=>new Date(a.finalizado)-new Date(b.finalizado));
  return{tid,club:r.club,nombre:r.club_nombre,mod:r.modalidad,comp:r.competicion,compNombre:r.competicion_nombre||r.competicion,fmt:r.formato,fecha:new Date(r.finalizado).toISOString(),participantes:r.participantes,numero:same.findIndex(x=>x.torneo_id==tid)+1,de:same.length};
}
async function titulo(tid){
  if(!configured)return{enabled:false};
  const i=tituloInfo(await allRows(),tid);return i?{enabled:true,...i}:{enabled:true,error:'Título inexistente'};
}
async function club(id){
  if(!configured)return{enabled:false};
  return{enabled:true,...clubStats(await allRows(),id)};
}
// Un solo intento (para pedidos HTTP; el cliente reintenta si falla).
const insert=rec=>configured?insertOnce(rec):Promise.resolve({status:'disabled'});
const status=()=>!configured?'off':lastErr?'error':'ok';
// ===================== CUENTAS (usuario + contraseña) E HISTORIAL DE CARRERAS =====================
// Las cuentas son opcionales: quien juega de invitado no pasa por nada de esto. La contraseña se guarda con scrypt + sal (nunca en claro) y la sesión es un
// token aleatorio del que solo se guarda el hash. Todo requiere la base de datos (DATABASE_URL); sin ella las cuentas no están disponibles.
const crypto=require('crypto'),{MIN_EQUIPOS}=require('./public/data'),ChatOwner=require('./shared/chat-owner'),Ranking=require('./shared/ranking'),DTP=require('./public/dt'),Logros=require('./shared/logros'),Banner=require('./shared/banner'),LTIER=Logros.opciones(require('./public/data'));   // mínimo de equipos para que una carrera offline sume al ranking (compartido con el motor)
const USER_RE=/^[A-Za-z0-9_.-]{3,16}$/,RESERVED=/^(admin|administrador|invitado|guest|cpu|anonimo|sistema|ligafc)$/i,SESS_DAYS=90;
const sha=x=>crypto.createHash('sha256').update(String(x)).digest('hex');
const scryptP=(pw,salt)=>new Promise((ok,no)=>crypto.scrypt(pw,salt,64,{N:16384,r:8,p:1},(e,k)=>e?no(e):ok(k)));
async function hashPw(pw){const salt=crypto.randomBytes(16),k=await scryptP(pw,salt);return'scrypt$'+salt.toString('hex')+'$'+k.toString('hex')}
async function checkPw(pw,h){const [alg,sl,k]=String(h).split('$');if(alg!='scrypt'||!sl||!k)return false;const a=Buffer.from(k,'hex'),b=await scryptP(pw,Buffer.from(sl,'hex'));return a.length==b.length&&crypto.timingSafeEqual(a,b)}
const DUMMY_HASH='scrypt$'+'00'.repeat(16)+'$'+'00'.repeat(64),UCACHE=new Map();   // UCACHE: hash de token -> usuario, 60 s (evita consultar la base en cada acción)
async function newSession(uid){const tok=crypto.randomBytes(32).toString('hex');await pool.query(`INSERT INTO sesiones(token_hash,usuario_id,vence) VALUES($1,$2,$3)`,[sha(tok),uid,new Date(Date.now()+SESS_DAYS*864e5).toISOString()]);return tok}
async function registrar(usuario,clave){
  if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};
  usuario=String(usuario||'').trim();clave=String(clave||'');
  if(!USER_RE.test(usuario))return{error:'El usuario debe tener entre 3 y 16 caracteres: letras, números, _ . -'};
  if(RESERVED.test(usuario))return{error:'Ese nombre está reservado; elegí otro'};
  if(clave.length<6||clave.length>72)return{error:'La contraseña debe tener entre 6 y 72 caracteres'};
  await ensure();const h=await hashPw(clave),codigo=recNuevo();
  const r=await pool.query(`INSERT INTO usuarios(usuario,usuario_lc,pass_hash,rec_hash) VALUES($1,$2,$3,$4) ON CONFLICT (usuario_lc) DO NOTHING RETURNING id,usuario`,[usuario,usuario.toLowerCase(),h,recSha(codigo)]);
  if(!r.rowCount)return{error:'Ese usuario ya existe'};
  return{token:await newSession(r.rows[0].id),usuario:r.rows[0].usuario,codigo}}
// Código de recuperación (igual que src/auth.mjs): se muestra una vez, en la base queda el hash y sirve una sola vez.
const REC_ABC='23456789ABCDEFGHJKMNPQRSTUVWXYZ',recNuevo=()=>Array.from({length:12},()=>REC_ABC[crypto.randomInt(31)]).join('').replace(/(.{4})(?=.)/g,'$1-'),recLimpio=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,''),recSha=c=>sha('rec:'+recLimpio(c));
async function recuperar(usuario,codigo,clave){
  if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};clave=String(clave||'');
  if(clave.length<6||clave.length>72)return{error:'La contraseña debe tener entre 6 y 72 caracteres'};if(recLimpio(codigo).length!==12)return{error:'Usuario o código incorrectos'};
  await ensure();const h=await hashPw(clave),nuevo=recNuevo();
  const r=await pool.query(`UPDATE usuarios SET pass_hash=$3,rec_hash=$4,ultimo_ingreso=now() WHERE usuario_lc=$1 AND rec_hash=$2 RETURNING id,usuario`,[String(usuario||'').trim().toLowerCase(),recSha(codigo),h,recSha(nuevo)]),u=r.rows[0];
  if(!u)return{error:'Usuario o código incorrectos'};await pool.query(`DELETE FROM sesiones WHERE usuario_id=$1`,[u.id]);for(const[k,c]of UCACHE)if(c.id===u.id)UCACHE.delete(k);
  const bn=await pool.query(`SELECT razon FROM cuentas_baneadas WHERE usuario_id=$1`,[u.id]);if(bn.rowCount)return{error:'Esta cuenta está suspendida. Motivo: '+bn.rows[0].razon};
  return{token:await newSession(u.id),usuario:u.usuario,codigo:nuevo}}
async function codigoNuevo(uid,clave){await ensure();const r=await pool.query(`SELECT id,pass_hash FROM usuarios WHERE id=$1`,[uid]),u=r.rows[0],ok=await checkPw(String(clave||''),u?u.pass_hash:DUMMY_HASH);
  if(!u||!ok)return{error:'Contraseña incorrecta'};const codigo=recNuevo();await pool.query(`UPDATE usuarios SET rec_hash=$2 WHERE id=$1`,[u.id,recSha(codigo)]);return{codigo}}
async function login(usuario,clave){
  if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};
  usuario=String(usuario||'').trim();clave=String(clave||'');await ensure();
  const r=await pool.query(`SELECT id,usuario,pass_hash FROM usuarios WHERE usuario_lc=$1`,[usuario.toLowerCase()]),u=r.rows[0];
  const ok=await checkPw(clave,u?u.pass_hash:DUMMY_HASH);   // el cálculo se hace siempre, exista o no el usuario: mismo tiempo y mismo mensaje
  if(!u||!ok)return{error:'Usuario o contraseña incorrectos'};
  const bn=await pool.query(`SELECT razon FROM cuentas_baneadas WHERE usuario_id=$1`,[u.id]);if(bn.rowCount)return{error:'Esta cuenta está suspendida. Motivo: '+bn.rows[0].razon};
  await pool.query(`UPDATE usuarios SET ultimo_ingreso=now() WHERE id=$1`,[u.id]);pool.query(`DELETE FROM sesiones WHERE vence<now()`).catch(()=>{});
  return{token:await newSession(u.id),usuario:u.usuario}}
async function userByToken(tok){
  if(!configured||!tok||typeof tok!='string'||tok.length>128)return null;const k=sha(tok),c=UCACHE.get(k);if(c&&c.exp>Date.now())return{id:c.id,usuario:c.usuario};
  await ensure();const r=await pool.query(`SELECT u.id,u.usuario FROM sesiones s JOIN usuarios u ON u.id=s.usuario_id WHERE s.token_hash=$1 AND s.vence>now()`,[k]);
  if(!r.rowCount){UCACHE.delete(k);return null}UCACHE.set(k,{id:r.rows[0].id,usuario:r.rows[0].usuario,exp:Date.now()+60000});return{id:r.rows[0].id,usuario:r.rows[0].usuario}}
async function logout(tok){if(!configured||!tok||typeof tok!='string')return;const k=sha(tok);UCACHE.delete(k);await ensure();await pool.query(`DELETE FROM sesiones WHERE token_hash=$1`,[k])}
// Una fila por carrera terminada y por jugador con cuenta. UNIQUE(usuario_id,torneo_id): reintentos o reconexiones nunca duplican. Si la base falla, se reintenta unos segundos después.
async function addCareers(recs,att){att=att||0;if(!configured)return;const fail=[];
  try{await ensure()}catch(e){if(att<6)setTimeout(()=>addCareers(recs,att+1),5000).unref();return}
  for(const c of recs){if(!c.uid)continue;
    try{await pool.query(`INSERT INTO carreras(usuario_id,torneo_id,club,club_nombre,modalidad,origen,competicion,competicion_nombre,formato,participantes,posicion,resultado,campeon,pj,g,e,p,gf,gc,pts,competitivo,participantes_reales,finalizado,filosofia,clasicos_ganados,rival_id,rival_club,nota_suma,nota_pj,nota_max,esperado)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31) ON CONFLICT (usuario_id,torneo_id) DO NOTHING`,
      [c.uid,c.tid,c.club,c.clubNombre??null,c.mod,c.origen??null,c.comp??null,c.compNombre??null,c.fmt??null,c.n??null,c.pos??null,c.resultado??null,!!c.campeon,c.pj??null,c.g??null,c.e??null,c.p??null,c.gf??null,c.gc??null,c.pts??null,!!c.competitivo,Math.max(0,Math.floor(+c.humanos||0)),new Date(c.at||Date.now()).toISOString(),Logros.filosofiaValida(c),Logros.clasicosValidos(c),Logros.rivalValido(c),Logros.rivalClubValido(c),...DTP.columnas(c)])}
    catch(e){console.error('carrera no guardada:',e.message);fail.push(c)}}
  if(fail.length&&att<6)setTimeout(()=>addCareers(fail,att+1),5000).unref()}
async function perfil(uid){
  if(!configured)return{enabled:false};await ensure();
  const u=await pool.query(`SELECT usuario,creado FROM usuarios WHERE id=$1`,[uid]);if(!u.rowCount)return{error:'Usuario inexistente'};
  const [p,h,a,cl,bs,lg,mm]=await Promise.all([pool.query(`SELECT club_favorito,descripcion,banner FROM perfiles WHERE usuario_id=$1`,[uid]),pool.query(`SELECT torneo_id,club,club_nombre,modalidad,origen,competicion,competicion_nombre,formato,participantes,posicion,resultado,campeon,pj,g,e,p,gf,gc,pts,finalizado FROM carreras WHERE usuario_id=$1 AND ${Logros.MANO_SQL()} ORDER BY finalizado DESC, id DESC LIMIT 100`,[uid]),
    pool.query(`SELECT count(*)::int AS carreras, count(*) FILTER (WHERE campeon)::int AS campeonatos, count(*) FILTER (WHERE modalidad<>'offline')::int AS online, count(DISTINCT club)::int AS clubes, ${PF_TOT} FROM carreras WHERE usuario_id=$1 AND ${Logros.MANO_SQL()}`,[uid]),pool.query(PF_CLUBS,[uid]),pool.query(PF_BEST,[uid]),pool.query(`SELECT ${Logros.COLUMNAS} FROM carreras WHERE usuario_id=$1`,[uid]),manoAManoDe(uid)]);
  const x=a.rows[0]||{},pf=p.rows[0]||null,logros=Logros.calcular(lg.rows,{favorito:pf?pf.club_favorito:null,...LTIER});return{enabled:true,usuario:u.rows[0].usuario,creado:u.rows[0].creado,perfilCompleto:!!pf,clubFavorito:pf?pf.club_favorito:null,descripcion:pf?pf.descripcion:'',banner:Banner.leer(pf&&pf.banner,logros),resumen:{carreras:x.carreras||0,campeonatos:x.campeonatos||0,online:x.online||0,offline:(x.carreras||0)-(x.online||0),clubes:x.clubes||0,...Object.fromEntries(['pj','g','e','p','gf','gc','pts'].map(k=>[k,Number(x[k]||0)]))},clubes:cl.rows.map(r=>({club:r.club,nombre:r.nombre||r.club,carreras:Number(r.n||0),titulos:Number(r.t||0)})),mejor:bs.rows[0]||null,historial:h.rows,manoAMano:mm,dt:Ranking.dtDe(lg.rows,MIN_EQUIPOS),logros}}
// Mano a mano (online de 2): va aparte, igual que en el Worker (src/social.mjs).
async function manoAManoDe(uid,idSql){const W=`c.usuario_id=${idSql||'$1'} AND c.modalidad<>'offline' AND c.participantes=2`,[t,u]=await Promise.all([pool.query(`SELECT count(*)::int AS jugados, count(*) FILTER (WHERE campeon)::int AS ganados FROM carreras c WHERE ${W}`,[uid]),pool.query(`SELECT c.club,c.club_nombre,c.competicion_nombre,c.campeon,c.gf,c.gc,c.finalizado,c.rival_id,c.rival_club,r.usuario AS rival FROM carreras c LEFT JOIN usuarios r ON r.id=c.rival_id WHERE ${W} ORDER BY c.finalizado DESC, c.id DESC LIMIT 200`,[uid])]);const j=Number(t.rows[0]&&t.rows[0].jugados||0),g=Number(t.rows[0]&&t.rows[0].ganados||0);return{jugados:j,ganados:g,perdidos:j-g,ultimos:u.rows.slice(0,5).map(({rival_id,...x})=>({...x,borrada:rival_id!=null&&!x.rival})),nivel:!j?null:idSql?((await tablaMano()).de(uid)||{}).elo??null:await nivelMano(uid),...Logros.resumenMano(u.rows)}}
// Mismas consultas que el Worker (src/social.mjs): totales, clubes dirigidos y mejor campaña
const PF_TOT='coalesce(sum(pj),0)::int AS pj, coalesce(sum(g),0)::int AS g, coalesce(sum(e),0)::int AS e, coalesce(sum(p),0)::int AS p, coalesce(sum(gf),0)::int AS gf, coalesce(sum(gc),0)::int AS gc, coalesce(sum(pts),0)::int AS pts',
 PF_CLUBS='SELECT club, max(club_nombre) AS nombre, count(*)::int AS n, count(*) FILTER (WHERE campeon)::int AS t FROM carreras WHERE usuario_id=$1 AND '+Logros.MANO_SQL()+' GROUP BY club ORDER BY t DESC, n DESC, max(finalizado) DESC LIMIT 40',
 PF_BEST='SELECT club,club_nombre,modalidad,competicion_nombre,formato,participantes,posicion,resultado,campeon,pj,g,e,p,gf,gc,pts,finalizado FROM carreras WHERE usuario_id=$1 AND '+Logros.MANO_SQL()+' AND (campeon OR posicion IS NOT NULL) ORDER BY campeon DESC, (posicion::float/NULLIF(participantes,0)) ASC NULLS LAST, participantes DESC NULLS LAST, finalizado DESC LIMIT 1';
const DESC_MAX=60,cleanDesc=t=>String(t??'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,' ').replace(/\s+/g,' ').trim();
async function definirDescripcion(uid,texto){if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};await ensure();const v=cleanDesc(texto);if([...v].length>DESC_MAX)return{error:'La frase puede tener hasta '+DESC_MAX+' caracteres'};
 const r=await pool.query(`UPDATE perfiles SET descripcion=$2, actualizado=now() WHERE usuario_id=$1 RETURNING descripcion`,[uid,v]);if(!r.rowCount)return{error:'Primero elegí tu club favorito para completar el perfil'};return{ok:1,descripcion:r.rows[0].descripcion}}
// Banner del perfil (shared/banner.js): null vuelve al del club.
async function definirBanner(uid,banner){if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};const x=Banner.validar(banner);if(x.error)return{error:x.error};await ensure();
 const r=await pool.query(`UPDATE perfiles SET banner=$2, actualizado=now() WHERE usuario_id=$1 RETURNING usuario_id`,[uid,x.v]);return r.rowCount?{ok:1}:{error:'Primero elegí tu club favorito para completar el perfil'}}
// El club favorito se fija una sola vez por cuenta. La PK evita cambios incluso ante peticiones simultáneas.
async function definirFavorito(uid,club){
 if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};
 club=String(club||'').trim();if(!/^[a-z0-9_-]{1,40}$/.test(club))return{error:'Club inválido'};
 await ensure();
 const r=await pool.query(`INSERT INTO perfiles(usuario_id,club_favorito) VALUES($1,$2) ON CONFLICT(usuario_id) DO NOTHING RETURNING club_favorito`,[uid,club]);
 if(r.rowCount)return{ok:1,clubFavorito:r.rows[0].club_favorito};
 const ex=await pool.query(`SELECT club_favorito FROM perfiles WHERE usuario_id=$1`,[uid]);
 return{error:'El club favorito ya fue elegido y no se puede cambiar',clubFavorito:ex.rows[0]?.club_favorito||null};
}
// ===================== CHAT GENERAL =====================
const CANALES=['global','ar','uy'],CANAL_NOMBRE={ar:'Argentina',uy:'Uruguay'},canalOf=v=>CANALES.includes(String(v||''))?String(v):'global',clubPais=c=>String(c||'').startsWith('uy_')?'uy':'ar';
function palabraRepetida(t){const c={};for(const w of String(t||'').toLowerCase().split(/[^\p{L}\p{N}]+/u)){if(w.length<3)continue;c[w]=(c[w]||0)+1;if(c[w]>=5)return w}return''}
async function chatHistorial(limit,uid,canal){
 if(!configured)return{enabled:false,mensajes:[]};await ensure();
 const n=Math.max(1,Math.min(150,Math.floor(+limit||80)));
 const r=await pool.query(`SELECT m.id,m.usuario,m.mensaje,m.creado,m.canal,m.sala,p.club_favorito,
  COALESCE(v.likes,0)::int AS likes,COALESCE(v.dislikes,0)::int AS dislikes,
  COALESCE(mv.valor,0)::int AS mi_voto,(m.usuario_id=$2) AS mio,
  COALESCE(m.usuario_id=$3,false) AS es_owner
  FROM chat_mensajes m LEFT JOIN perfiles p ON p.usuario_id=m.usuario_id
  LEFT JOIN (SELECT mensaje_id,COUNT(*) FILTER(WHERE valor=1) AS likes,COUNT(*) FILTER(WHERE valor=-1) AS dislikes FROM chat_reacciones GROUP BY mensaje_id) v ON v.mensaje_id=m.id
  LEFT JOIN chat_reacciones mv ON mv.mensaje_id=m.id AND mv.usuario_id=$2
  WHERE m.eliminado=false AND m.canal=$4 ORDER BY m.id DESC LIMIT $1`,[n,uid||null,ChatOwner.ownerId(process.env),canalOf(canal)]);
 return{enabled:true,mensajes:r.rows.reverse()};
}
async function chatEliminar(uid,id,owner,moderador){
 if(!configured)return{error:'El chat no está disponible en este servidor'};
 id=Math.floor(+id);if(!(uid>0&&id>0))return{error:'Comentario inválido'};
 await ensure();
 const r=await pool.query(`SELECT usuario_id FROM chat_mensajes WHERE id=$1 AND eliminado=false`,[id]);
 if(!r.rowCount)return{error:'El comentario ya no existe'};
 const autor=Number(r.rows[0].usuario_id),esOwner=ChatOwner.isOwnerId(autor,process.env);
 if(esOwner&&!owner)return{error:'Solo el propietario puede eliminar sus propios comentarios'};
 if(!owner&&!moderador)return{error:'No tenés permisos para eliminar comentarios'};
 if(moderador&&autor!==Number(uid)&&esOwner)return{error:'No podés eliminar comentarios del propietario'};
 await pool.query(`UPDATE chat_mensajes SET eliminado=true WHERE id=$1`,[id]);
 await pool.query(`DELETE FROM chat_reacciones WHERE mensaje_id=$1`,[id]);
 return{ok:1,id};
}
async function chatVotar(uid,id,valor){
 if(!configured)return{error:'El chat no está disponible en este servidor'};
 id=Math.floor(+id);valor=Math.floor(+valor);if(!(uid>0&&id>0)||![1,-1].includes(valor))return{error:'Reacción inválida'};
 await ensure();
 const msg=await pool.query(`SELECT usuario_id FROM chat_mensajes WHERE id=$1 AND eliminado=false`,[id]);
 if(!msg.rowCount)return{error:'El mensaje ya no está disponible'};
 if(Number(msg.rows[0].usuario_id)===Number(uid))return{error:'No podés reaccionar a tu propio mensaje'};
 const del=await pool.query(`DELETE FROM chat_reacciones WHERE mensaje_id=$1 AND usuario_id=$2 AND valor=$3 RETURNING mensaje_id`,[id,uid,valor]);
 if(!del.rowCount)await pool.query(`INSERT INTO chat_reacciones(mensaje_id,usuario_id,valor) VALUES($1,$2,$3) ON CONFLICT(mensaje_id,usuario_id) DO UPDATE SET valor=EXCLUDED.valor,creada=now()`,[id,uid,valor]);
 const r=await pool.query(`SELECT COUNT(*) FILTER(WHERE valor=1)::int AS likes,COUNT(*) FILTER(WHERE valor=-1)::int AS dislikes,COALESCE(MAX(valor) FILTER(WHERE usuario_id=$2),0)::int AS mi_voto FROM chat_reacciones WHERE mensaje_id=$1`,[id,uid]);
 return{ok:1,reaccion:{id,likes:r.rows[0].likes,dislikes:r.rows[0].dislikes,mi_voto:r.rows[0].mi_voto}};
}
async function chatReaccionUsuarios(id,valor){
 if(!configured)return{error:'El chat no está disponible en este servidor'};
 id=Math.floor(+id);valor=Math.floor(+valor);if(!(id>0)||![1,-1].includes(valor))return{error:'Reacción inválida'};
 await ensure();
 const r=await pool.query(`SELECT u.usuario FROM chat_reacciones cr JOIN usuarios u ON u.id=cr.usuario_id WHERE cr.mensaje_id=$1 AND cr.valor=$2 ORDER BY cr.creada DESC,u.usuario ASC`,[id,valor]);
 return{ok:1,usuarios:r.rows.map(x=>x.usuario)};
}
async function chatEnviar(uid,mensaje,canal,sala){
 if(!configured)return{error:'El chat no está disponible en este servidor'};const ch=canalOf(canal),room=sala?String(sala).toLowerCase():'';if(room&&!/^[a-z0-9]{3,12}$/.test(room))return{error:'Código de sala inválido'};
 mensaje=room||String(mensaje||'').trim();if(!mensaje||mensaje.length>300)return{error:'El mensaje debe tener entre 1 y 300 caracteres'};if(!room&&palabraRepetida(mensaje))return{error:'No repitas tanto la misma palabra en un mensaje.'};
 await ensure();
 const sancion=await pool.query(`SELECT tipo,hasta FROM chat_sanciones WHERE usuario_id=$1 AND (tipo='suspension' OR (tipo='mute' AND (hasta IS NULL OR hasta>now())))`,[uid]);
 if(sancion.rowCount)return{error:sancion.rows[0].tipo=='suspension'?'Tu cuenta está suspendida del chat.':'Tenés silenciado el chat hasta '+new Date(sancion.rows[0].hasta).toLocaleString('es-AR')};
 const u=await pool.query(`SELECT u.usuario,p.club_favorito FROM usuarios u LEFT JOIN perfiles p ON p.usuario_id=u.id WHERE u.id=$1`,[uid]);if(!u.rowCount)return{error:'Cuenta inexistente'};if(!u.rows[0].club_favorito)return{error:'Primero elegí tu club favorito para completar el perfil'};
 if(ch!='global'&&clubPais(u.rows[0].club_favorito)!=ch)return{error:'Este foro es para hinchas de clubes de '+CANAL_NOMBRE[ch]+'. Podés comentar en el Global.'};
 const r=await pool.query(`INSERT INTO chat_mensajes(usuario_id,usuario,mensaje,canal,sala) VALUES($1,$2,$3,$4,$5) RETURNING id,usuario,mensaje,creado,canal,sala`,[uid,u.rows[0].usuario,mensaje,ch,room||null]);
 return{ok:1,mensaje:{...r.rows[0],club_favorito:u.rows[0].club_favorito}};
}
async function chatEsModerador(uid){
 if(!configured)return false;await ensure();const r=await pool.query(`SELECT 1 FROM chat_moderadores WHERE usuario_id=$1`,[uid]);return!!r.rowCount;
}
async function chatModeracionNombre(actor,usuario,accion,minutos,razon){
 if(!configured)return{error:'El chat no está disponible en este servidor'};
 usuario=String(usuario||'').trim();if(!USER_RE.test(usuario))return{error:'Usuario inválido'};
 await ensure();const u=await pool.query(`SELECT id FROM usuarios WHERE usuario_lc=$1`,[usuario.toLowerCase()]);
 if(!u.rowCount)return{error:'No existe ese usuario'};
 return chatModeracion(actor,u.rows[0].id,accion,minutos,razon);
}
async function chatModeracion(actor,target,accion,minutos,razon){
 if(!configured)return{error:'El chat no está disponible en este servidor'};
 actor=Math.floor(+actor);target=Math.floor(+target);if(!(actor>0&&target>0)||actor==target)return{error:'Participante inválido'};
 if(ChatOwner.isOwnerId(target,process.env))return{error:'No se puede sancionar al propietario'};
 await ensure();razon=String(razon||'').replace(/[<>\u0000-\u001f]/g,'').slice(0,160);
 // Jerarquía: una sanción aplicada por el propietario (por_id) solo la puede cambiar o levantar el propietario.
 if(['silenciar','suspender','reactivar'].includes(accion)){const cur=await pool.query(`SELECT por_id FROM chat_sanciones WHERE usuario_id=$1`,[target]);if(cur.rowCount&&ChatOwner.blockedBySanctionHierarchy(actor,cur.rows[0].por_id,process.env))return{error:'Esa sanción la aplicó el propietario; solo él puede modificarla'}}
 if(accion=='silenciar'){
  const mins=Math.max(1,Math.min(10080,Math.floor(+minutos||10))),hasta=new Date(Date.now()+mins*60000).toISOString();
  await pool.query(`INSERT INTO chat_sanciones(usuario_id,tipo,hasta,razon,por_id) VALUES($1,'mute',$2,$3,$4) ON CONFLICT(usuario_id) DO UPDATE SET tipo='mute',hasta=EXCLUDED.hasta,razon=EXCLUDED.razon,por_id=EXCLUDED.por_id,creada=now()`,[target,hasta,razon,actor]);return{ok:1,hasta};
 }
 if(accion=='suspender'){
  await pool.query(`INSERT INTO chat_sanciones(usuario_id,tipo,hasta,razon,por_id) VALUES($1,'suspension',NULL,$2,$3) ON CONFLICT(usuario_id) DO UPDATE SET tipo='suspension',hasta=NULL,razon=EXCLUDED.razon,por_id=EXCLUDED.por_id,creada=now()`,[target,razon,actor]);return{ok:1};
 }
 if(accion=='reactivar'){const q=await pool.query(`DELETE FROM chat_sanciones WHERE usuario_id=$1`,[target]);return q.rowCount?{ok:1}:{error:'El participante no tenía una sanción activa'}}
 if(accion=='moderar'){await pool.query(`INSERT INTO chat_moderadores(usuario_id,por_id) VALUES($1,$2) ON CONFLICT(usuario_id) DO NOTHING`,[target,actor]);return{ok:1}}
 if(accion=='desmoderar'){const q=await pool.query(`DELETE FROM chat_moderadores WHERE usuario_id=$1`,[target]);return q.rowCount?{ok:1}:{error:'Ese usuario no era moderador'}}
 return{error:'Acción de moderación inválida'};
}
// Ranking de técnicos: solo carreras nuevas marcadas por el motor del servidor como competitivas. Sin atribución retroactiva.
// Ranking de técnicos: dos tablas separadas (SEG-04). Reglas y puntos en shared/ranking.js (las mismas que el Worker).
const puntosTecnico=Ranking.puntosTecnico,RK_CACHE=Ranking.cacheCorto();
async function rankingTecnicos(periodo,tipo){
 if(!configured)return{enabled:false,rows:[]};await ensure();
 const per=Ranking.periodoRanking(periodo),t=Ranking.tipoRanking(tipo);
 return RK_CACHE.get('rk|'+t+'|'+per,async()=>{
  const r=await pool.query(Ranking.tecnicosSQL(Ranking.eligibleCareerSql('c',t,MIN_EQUIPOS)));
  return{enabled:true,tipo:t,periodo:per,temporada:new Date().getFullYear(),rows:Ranking.agruparTecnicos(r.rows,per)};
 });
}
const tablaMano=async()=>{await ensure();return RK_CACHE.get('rk|mano',async()=>Ranking.tablaMano((await pool.query(Ranking.MANO_SQL_RANK)).rows))};
async function rankingMano(usuario){if(!configured)return{enabled:false,rows:[]};return Ranking.respuestaMano(await tablaMano(),usuario)}
async function nivelMano(uid){if(!configured||!uid)return null;try{return(await tablaMano()).elo(uid)}catch(e){return null}}
async function rankingHinchas(){
 if(!configured)return{enabled:false,rows:[]};await ensure();
 const r=await pool.query(`SELECT p.club_favorito AS club,COUNT(*)::int AS puntos
  FROM perfiles p JOIN usuarios u ON u.id=p.usuario_id
  WHERE p.club_favorito IS NOT NULL AND p.club_favorito<>''
  GROUP BY p.club_favorito ORDER BY puntos DESC,p.club_favorito ASC`);
 const rows=r.rows.map((x,i)=>({...x,pos:i+1,hinchas:x.puntos}));
 return{enabled:true,totalCuentas:rows.reduce((n,x)=>n+x.hinchas,0),rows};
}
async function perfilPublico(usuario){
 if(!configured)return{enabled:false};usuario=String(usuario||'').trim();if(!USER_RE.test(usuario))return{error:'Usuario inválido'};await ensure();
 const u=await pool.query(`SELECT u.usuario,u.creado,p.club_favorito,p.descripcion,p.banner FROM usuarios u LEFT JOIN perfiles p ON p.usuario_id=u.id WHERE u.usuario_lc=$1`,[usuario.toLowerCase()]);
 if(!u.rowCount)return{error:'No existe ese técnico'};
 const [on,off,h,lg,mm]=await Promise.all([rankingTecnicos('historico','online'),rankingTecnicos('historico','offline'),pool.query(`SELECT club,club_nombre,competicion_nombre,formato,participantes,posicion,resultado,campeon,finalizado,modalidad FROM carreras c WHERE usuario_id=(SELECT id FROM usuarios WHERE usuario_lc=$1) AND ${Ranking.eligibleCareerSql('c','todas',MIN_EQUIPOS)} ORDER BY finalizado DESC LIMIT 20`,[usuario.toLowerCase()]),pool.query(`SELECT ${Logros.COLUMNAS} FROM carreras WHERE usuario_id=(SELECT id FROM usuarios WHERE usuario_lc=$1)`,[usuario.toLowerCase()]),manoAManoDe(usuario.toLowerCase(),'(SELECT id FROM usuarios WHERE usuario_lc=$1)')]);
 const nombre=u.rows[0].usuario,logros=Logros.calcular(lg.rows,{favorito:u.rows[0].club_favorito,...LTIER});
 // resumen = ranking online (verificado); resumenOffline = ranking offline (informado). Cada carrera del historial dice de cuál es.
 return{enabled:true,usuario:nombre,creado:u.rows[0].creado,clubFavorito:u.rows[0].club_favorito,descripcion:u.rows[0].descripcion,banner:Banner.leer(u.rows[0].banner,logros),resumen:Ranking.resumenDe(on.rows,nombre),resumenOffline:Ranking.resumenDe(off.rows,nombre),historial:h.rows.map(x=>({...x,tipo:Ranking.tipoDeCarrera(x)})),manoAMano:mm,logros};
}

// ===================== AMIGOS =====================
// Una fila por pareja (el índice único del par no distingue quién invitó a quién). estado: 'pendiente' (la envió de_id y la decide a_id) | 'aceptada'.
// Rechazar o cancelar borra la fila. Solo para cuentas; los invitados no tienen amigos.
const AMG_MAX=100,AMG_PEND=30;
const nAmigos=async id=>(await pool.query(`SELECT count(*)::int AS n FROM amistades WHERE (de_id=$1 OR a_id=$1) AND estado='aceptada'`,[id])).rows[0].n;
async function amigos(uid){
  if(!configured)return{enabled:false};await ensure();
  const r=await pool.query(`SELECT a.id, a.de_id, a.a_id, a.estado, a.creada, a.aceptada, ud.usuario AS de_usuario, ua.usuario AS a_usuario, pd.club_favorito AS de_club, pa.club_favorito AS a_club FROM amistades a JOIN usuarios ud ON ud.id=a.de_id JOIN usuarios ua ON ua.id=a.a_id LEFT JOIN perfiles pd ON pd.usuario_id=a.de_id LEFT JOIN perfiles pa ON pa.usuario_id=a.a_id WHERE a.de_id=$1 OR a.a_id=$1 ORDER BY a.creada DESC`,[uid]);
  const out={enabled:true,amigos:[],recibidas:[],enviadas:[]};
  for(const x of r.rows){const yo=x.de_id==uid,otro=yo?{id:x.a_id,usuario:x.a_usuario,club:x.a_club||null}:{id:x.de_id,usuario:x.de_usuario,club:x.de_club||null};
    if(x.estado=='aceptada')out.amigos.push({...otro,desde:x.aceptada||x.creada});else if(yo)out.enviadas.push({sol:x.id,...otro,fecha:x.creada});else out.recibidas.push({sol:x.id,...otro,fecha:x.creada})}
  out.amigos.sort((a,b)=>a.usuario.localeCompare(b.usuario,'es',{sensitivity:'base'}));return out}
async function solicitar(uid,usuario){
  if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};
  usuario=String(usuario||'').trim();if(!USER_RE.test(usuario))return{error:'Escribí el nombre de usuario completo de tu amigo'};
  await ensure();const u=await pool.query(`SELECT id,usuario FROM usuarios WHERE usuario_lc=$1`,[usuario.toLowerCase()]);if(!u.rowCount)return{error:'No existe ese usuario'};
  const o=u.rows[0];if(o.id==uid)return{error:'No podés agregarte a vos mismo'};
  const ex=await pool.query(`SELECT id,de_id,a_id,estado FROM amistades WHERE (de_id=$1 AND a_id=$2) OR (de_id=$2 AND a_id=$1)`,[uid,o.id]);
  if(ex.rowCount){const x=ex.rows[0];if(x.estado=='aceptada')return{error:'Ya son amigos'};if(x.de_id==uid)return{error:'Ya le enviaste una solicitud a '+o.usuario};
    const rr=await responder(uid,x.id,'aceptar');return rr.error?rr:{ok:1,estado:'aceptada',usuario:o.usuario}}   // él ya te había invitado: al pedirle vos también, quedan como amigos
  if((await pool.query(`SELECT count(*)::int AS n FROM amistades WHERE de_id=$1 AND estado='pendiente'`,[uid])).rows[0].n>=AMG_PEND)return{error:'Tenés demasiadas solicitudes pendientes; esperá a que respondan'};
  if(await nAmigos(uid)>=AMG_MAX)return{error:'Llegaste al máximo de '+AMG_MAX+' amigos'};
  const r=await pool.query(`INSERT INTO amistades(de_id,a_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id`,[uid,o.id]);
  return r.rowCount?{ok:1,estado:'pendiente',usuario:o.usuario}:{error:'No se pudo enviar la solicitud'}}
async function responder(uid,id,accion){
  if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};id=Math.floor(+id);if(!(id>0))return{error:'Solicitud inválida'};await ensure();
  const gone={error:'Esa solicitud ya no existe'};
  if(accion=='aceptar'){const s=await pool.query(`SELECT de_id FROM amistades WHERE id=$1 AND a_id=$2 AND estado='pendiente'`,[id,uid]);if(!s.rowCount)return gone;
    if(await nAmigos(uid)>=AMG_MAX||await nAmigos(s.rows[0].de_id)>=AMG_MAX)return{error:'No se puede aceptar: alguno de los dos llegó al máximo de '+AMG_MAX+' amigos'};
    const r=await pool.query(`UPDATE amistades SET estado='aceptada', aceptada=now() WHERE id=$1 AND a_id=$2 AND estado='pendiente'`,[id,uid]);return r.rowCount?{ok:1}:gone}
  if(accion=='rechazar'){const r=await pool.query(`DELETE FROM amistades WHERE id=$1 AND a_id=$2 AND estado='pendiente'`,[id,uid]);return r.rowCount?{ok:1}:gone}
  return{error:'Acción inválida'}}
async function cancelarSol(uid,id){
  if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};id=Math.floor(+id);if(!(id>0))return{error:'Solicitud inválida'};await ensure();
  const r=await pool.query(`DELETE FROM amistades WHERE id=$1 AND de_id=$2 AND estado='pendiente'`,[id,uid]);return r.rowCount?{ok:1}:{error:'Esa solicitud ya no existe'}}
async function quitarAmigo(uid,otro){
  if(!configured)return{error:'Las cuentas no están disponibles en este servidor'};otro=Math.floor(+otro);if(!(otro>0))return{error:'Amigo inválido'};await ensure();
  const r=await pool.query(`DELETE FROM amistades WHERE estado='aceptada' AND ((de_id=$1 AND a_id=$2) OR (de_id=$2 AND a_id=$1))`,[uid,otro]);return r.rowCount?{ok:1}:{error:'Ya no son amigos'}}
// desafíos del día cumplidos por la cuenta (racha compartida entre dispositivos)
const DSF_CACHE=Ranking.cacheCorto();
async function desafioTabla(fecha,yo){if(!configured)return{enabled:false,fecha,jugaron:0,campeones:0,rows:[],yo:null};await ensure();const rows=await DSF_CACHE.get(fecha,async()=>(await pool.query(Ranking.DESAFIO_SQL,['desafio:'+fecha])).rows);return{enabled:true,fecha,...Ranking.tablaDesafio(rows,yo)}}
async function desafios(uid){if(!configured)return{};await ensure();return Logros.desafiosDe((await pool.query(Logros.DESAFIOS_SQL,[uid])).rows)}
module.exports={desafioTabla,desafios,definirDescripcion,definirBanner,cleanDesc,perfilPublico,rankingTecnicos,rankingHinchas,rankingMano,nivelMano,puntosTecnico,chatHistorial,chatEliminar,chatVotar,chatReaccionUsuarios,chatEnviar,chatEsModerador,chatModeracion,chatModeracionNombre,definirFavorito,amigos,solicitar,responder,cancelarSol,quitarAmigo,AMG_MAX,AMG_PEND,registrar,recuperar,codigoNuevo,login,userByToken,logout,addCareers,perfil,USER_RE,init,register,insert,list,ranking,rankRows,club,clubStats,titulo,tituloInfo,status,SCHEMA,INSERT,LIST,COUNT,ALL};
