(function(){
'use strict';
// Recambio generacional determinista para carreras realistas.
// Los planteles base nunca se modifican: cada carrera conserva su propia copia.
const FIRST=['Juan','Mateo','Thiago','Benjamín','Tomás','Lautaro','Joaquín','Franco','Santino','Nicolás','Facundo','Bautista','Valentino','Tobías','Bruno','Agustín','Máximo','Dylan','Enzo',' Valentín'];
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const pick=(a,s)=>a[hash(s)%a.length];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const isKeeper=p=>p==='POR';
function surname(n){const a=String(n||'Jugador').trim().split(/\s+/);return a.length>1?a[a.length-1]:a[0]}
function firstName(n){const a=String(n||'').trim().split(/\s+/);return a.length>1?a.slice(0,-1).join(' ').replace(/^[A-ZÁÉÍÓÚÑ]\.\s*/, ''):'';
}
function init(cats,getSquad){
 const rosters={};
 cats.forEach(c=>c.teams.forEach(id=>{
  rosters[id]=getSquad(id).map((p,i)=>({...p,age:Number(p.age)||18+(hash(id+'|age|'+i)%17),uid:p.uid||id+'-'+i}));
 }));
 return rosters;
}
// Nivel de un club: la media de sus 16 mejores. Los juveniles nacen lejos del primer equipo y con un techo alrededor de ese nivel
// (la mayoría un poco por debajo, algunos bastante por encima): así cada categoría conserva su nivel con los años.
const nivelDe=sq=>{const q=(sq||[]).map(p=>Number(p.r)||50).sort((a,b)=>b-a).slice(0,16);return q.length?q.reduce((a,b)=>a+b,0)/q.length:50};
const juvR=(L,seed)=>clamp(Math.round(L-19+hash(seed+'|ovr')%13),30,58),juvPt=(L,r,seed)=>{let h=hash(seed+'|pt');h=Math.imul(h^h>>>15,2246822507);h=((h^h>>>13)>>>0)/4294967296;return clamp(Math.round(L-3+17*Math.pow(h,1.8)),r+3,92)};
function next(rosters,season){
 const out={},events=[];
 Object.keys(rosters||{}).forEach(id=>{
  const old=rosters[id]||[],kept=[],L=nivelDe(old);
  old.forEach((p,i)=>{
   const age=(Number(p.age)||24)+1,limit=isKeeper(p.p)?40:38;
   if(age>=limit){events.push({club:id,retired:p.n,age,position:p.p,regen:null,parentIndex:i});return}
   kept.push({...p,age});
  });
  // Un regen por cada retiro, mismo puesto y apellido, juvenil con media inicial modesta.
  events.filter(e=>e.club===id&&e.regen==null).forEach((e,j)=>{
   const parent=old[e.parentIndex],last=surname(e.retired),seed=id+'|'+season+'|'+e.retired+'|'+(parent.uid||e.parentIndex);
   const fn=pick(FIRST,seed).trim(),name=fn+' '+last;
   const base=juvR(L,seed),at={...(parent&&parent.at||{})};
   Object.keys(at).forEach(k=>{if(typeof at[k]==='number')at[k]=clamp(Math.round(base+(at[k]-(Number(parent.r)||base))*.25),15,75)});
   if(!isKeeper(e.position))['ref','par','man','sal'].forEach(k=>{if(k in at)at[k]=15});
   const regen={p:e.position,n:name,r:base,pt:juvPt(L,base,seed),age:16+(hash(seed+'|age')%3),at,uid:id+'-regen-'+hash(seed),regen:true,regenOf:e.retired};
   kept.push(regen);e.regen=name;delete e.parentIndex;
  });
  out[id]=kept;
 });
 return{rosters:out,events};
}
// E5 (decisión del dueño): tamaño de plantel en las carreras. Mínimo 20, objetivo 30, máximo 32.
// Los datos 2026 no se tocan; se aplica en cada cierre de temporada, después de retiros y juveniles.
// - Más de 32: se libera a los de menor media, sin bajar de 3 arqueros y sin liberar juveniles (18 años o menos).
// - Menos de 20: se completa con juveniles hasta 30, en los puestos con más faltante (3 POR, 10 DEF, 10 MED, 7 DEL).
const TAM={min:20,obj:30,max:32,arq:3},REPARTO={POR:3,DEF:10,MED:10,DEL:7};
const APELLIDOS=['González','Rodríguez','Gómez','Fernández','López','Díaz','Martínez','Pérez','Romero','Sosa','Álvarez','Torres','Ruiz','Ramírez','Flores','Benítez','Acosta','Medina','Herrera','Suárez','Aguirre','Giménez','Gutiérrez','Pereyra','Molina','Castro','Ortiz','Silva','Núñez','Luna'];
function ajustarTamano(rosters,season){
 const out={},events=[];
 Object.keys(rosters||{}).forEach(id=>{
  let sq=(rosters[id]||[]).slice();
  if(sq.length>TAM.max){
   const arq=sq.filter(p=>isKeeper(p.p)).length;let quedanArq=arq;
   const cand=sq.map((p,i)=>({p,i})).filter(o=>(Number(o.p.age)||24)>18).sort((a,b)=>(Number(a.p.r)||0)-(Number(b.p.r)||0)||String(a.p.uid||a.i).localeCompare(String(b.p.uid||b.i)));
   const fuera=new Set();
   for(const o of cand){if(sq.length-fuera.size<=TAM.max)break;if(isKeeper(o.p.p)){if(quedanArq<=TAM.arq)continue;quedanArq--}fuera.add(o.i);events.push({club:id,released:o.p.n,age:o.p.age,position:o.p.p,season})}
   sq=sq.filter((_,i)=>!fuera.has(i));
  }
  if(sq.length<TAM.min){
   let k=0;const L=nivelDe(sq);
   while(sq.length<TAM.obj){
    const cuenta=g=>sq.filter(p=>p.p===g).length,pos=Object.keys(REPARTO).sort((a,b)=>(REPARTO[b]-cuenta(b))-(REPARTO[a]-cuenta(a)))[0];
    const seed=id+'|'+season+'|juvenil|'+k++,n=pick(FIRST,seed).trim()+' '+pick(APELLIDOS,seed+'|ap');
    const r=juvR(L,seed),p={p:pos,n,r,pt:juvPt(L,r,seed),age:17+(hash(seed+'|age')%2),uid:id+'-juvenil-'+hash(seed),regen:true,youth:true};
    sq.push(p);events.push({club:id,youth:n,position:pos,season});
   }
  }
  // Regla de laterales: se sostiene después de retiros, liberados y juveniles.
  const lat=asegurarLaterales(sq);lat.eventos.forEach(e=>events.push({club:id,lateral:e.jugador,from:e.de,role:e.a,season}));
  out[id]=asegurarPies(lat.plantel,id).plantel;
 });
 return{rosters:out,events};
}
// Regla del juego (decisión del dueño, 10/12/2026): ningún plantel se queda sin laterales. Mínimo 1 LD, 1 LI y 3 en total;
// al completar no se pasa de 2 por lado, y a los clubes que ya tienen más según las fuentes no se les quita nada.
// Orden para elegir: 1) secundaria LD/LI; 2) central (o defensor sin puesto) con el pie de ese lado; 3) volante o extremo
// de esa banda; 4) central de menor media. Nunca arqueros. Dentro de cada paso, menor media primero (determinista).
// El jugador queda rotulado como regla del juego (roleRule, roleOrig), nunca como dato de fuente.
const LAT={min:3,porLado:2,minCentrales:3},BANDA={LD:['MD','ED'],LI:['MI','EI']},PIE={LD:'Derecho',LI:'Izquierdo'};
const LINEA_PAL={MED:['MED','Mediocampista'],DEL:['DEL','Delantero']};
const rolDe=p=>String(p.specificRole||'').toUpperCase();
function asegurarLaterales(sq){
 const out=(sq||[]).slice(),eventos=[];
 const cuenta=l=>out.filter(p=>rolDe(p)===l).length;
 const centrales=()=>out.filter(p=>p.p==='DEF'&&(rolDe(p)==='DFC'||!rolDe(p))).length;
 const orden=(a,b)=>(Number(a.p.r)||0)-(Number(b.p.r)||0)||String(a.p.uid||a.p.n).localeCompare(String(b.p.uid||b.p.n));
 const candidato=lado=>{
  const libres=out.map((p,i)=>({p,i})).filter(o=>!isKeeper(o.p.p)&&!['LD','LI'].includes(rolDe(o.p)));
  const esCentral=o=>o.p.p==='DEF'&&(rolDe(o.p)==='DFC'||!rolDe(o.p)),hayCentrales=centrales()>LAT.minCentrales;
  const pasos=[
   o=>Array.isArray(o.p.alt)&&o.p.alt.includes(lado),
   o=>esCentral(o)&&hayCentrales&&(o.p.foot===PIE[lado]||o.p.foot==='Ambidiestro'),
   o=>BANDA[lado].includes(rolDe(o.p)),
   o=>esCentral(o)&&hayCentrales,
   o=>esCentral(o),   // último recurso: aunque queden menos de 3 centrales
  ];
  for(let k=0;k<pasos.length;k++){const c=libres.filter(pasos[k]).sort(orden)[0];if(c)return{...c,paso:k+1}}
  return null;
 };
 const asignar=lado=>{
  const c=candidato(lado);if(!c)return false;
  const p={...c.p},antes=rolDe(p)||p.p,lineaAntes=p.p;
  if(p.role!=null&&String(p.role).toUpperCase()===rolDe(c.p))p.role=lado;
  else if(lineaAntes!=='DEF'&&p.role!=null){const pal=LINEA_PAL[lineaAntes]||[];if(pal[0]===p.role)p.role='DEF';else if(pal[1]===p.role)p.role='Defensor'}
  p.roleOrig=antes;p.roleRule=true;p.specificRole=lado;p.p='DEF';
  p.roleSource='Regla del juego: lateral por defecto (el plantel no tenía laterales suficientes en las fuentes); puesto anterior '+antes;
  out[c.i]=p;eventos.push({jugador:p.n,de:antes,a:lado,paso:c.paso});return true;
 };
 for(const lado of ['LD','LI'])if(cuenta(lado)<1)asignar(lado);
 while(cuenta('LD')+cuenta('LI')<LAT.min){
  const lados=['LD','LI'].filter(l=>cuenta(l)<LAT.porLado);if(!lados.length)break;
  lados.sort((a,b)=>cuenta(a)-cuenta(b)||((candidato(a)||{paso:9}).paso-(candidato(b)||{paso:9}).paso));
  if(!asignar(lados[0])&&!(lados[1]&&asignar(lados[1])))break;
 }
 return{plantel:out,eventos};
}
// Regla del juego (decisión del dueño, 10/12/2026): quien no tiene pie hábil en las fuentes recibe uno al azar,
// determinista por club y nombre. La mayoría es diestra; por la banda izquierda (LI, MI, EI), la mayoría es zurda.
// Va después de la regla de laterales, así quien pasó a un lateral recibe el pie de esa banda. Rotulado como regla del juego.
const PIE_IZQ=['LI','MI','EI'],PIE_DER=['LD','MD','ED'];
function pieAlAzar(p,clave){
 const rol=rolDe(p),x=hash('pie|'+clave)%100;
 if(PIE_IZQ.includes(rol))return x<80?'Izquierdo':x<97?'Derecho':'Ambidiestro';
 if(PIE_DER.includes(rol))return x<92?'Derecho':x<98?'Izquierdo':'Ambidiestro';
 return x<78?'Derecho':x<97?'Izquierdo':'Ambidiestro';
}
function asegurarPies(sq,club){
 let n=0;
 const out=(sq||[]).map(p=>{
  if(p.foot)return p;n++;
  return{...p,foot:pieAlAzar(p,(club||'')+'|'+(p.uid||p.n)),footRule:true,footSource:'Regla del juego: pie al azar (sin dato en las fuentes)'};
 });
 return{plantel:out,asignados:n};
}
const API={init,next,ajustarTamano,asegurarLaterales,asegurarPies,TAM,LAT};if(typeof module!=='undefined'&&module.exports)module.exports=API;else if(typeof window!=='undefined')window.PLAYERREG=API;

})();
