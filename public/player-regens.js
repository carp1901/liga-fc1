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
function next(rosters,season){
 const out={},events=[];
 Object.keys(rosters||{}).forEach(id=>{
  const old=rosters[id]||[],kept=[];
  old.forEach((p,i)=>{
   const age=(Number(p.age)||24)+1,limit=isKeeper(p.p)?40:38;
   if(age>=limit){events.push({club:id,retired:p.n,age,position:p.p,regen:null,parentIndex:i});return}
   kept.push({...p,age});
  });
  // Un regen por cada retiro, mismo puesto y apellido, juvenil con media inicial modesta.
  events.filter(e=>e.club===id&&e.regen==null).forEach((e,j)=>{
   const parent=old[e.parentIndex],last=surname(e.retired),seed=id+'|'+season+'|'+e.retired+'|'+(parent.uid||e.parentIndex);
   const fn=pick(FIRST,seed).trim(),name=fn+' '+last;
   const base=42+(hash(seed+'|ovr')%13),at={...(parent&&parent.at||{})};
   Object.keys(at).forEach(k=>{if(typeof at[k]==='number')at[k]=clamp(Math.round(base+(at[k]-(Number(parent.r)||base))*.25),15,75)});
   if(!isKeeper(e.position))['ref','par','man','sal'].forEach(k=>{if(k in at)at[k]=15});
   const regen={p:e.position,n:name,r:base,age:16+(hash(seed+'|age')%3),at,uid:id+'-regen-'+hash(seed),regen:true,regenOf:e.retired};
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
   let k=0;
   while(sq.length<TAM.obj){
    const cuenta=g=>sq.filter(p=>p.p===g).length,pos=Object.keys(REPARTO).sort((a,b)=>(REPARTO[b]-cuenta(b))-(REPARTO[a]-cuenta(a)))[0];
    const seed=id+'|'+season+'|juvenil|'+k++,n=pick(FIRST,seed).trim()+' '+pick(APELLIDOS,seed+'|ap');
    const p={p:pos,n,r:42+(hash(seed+'|ovr')%13),age:17+(hash(seed+'|age')%2),uid:id+'-juvenil-'+hash(seed),regen:true,youth:true};
    sq.push(p);events.push({club:id,youth:n,position:pos,season});
   }
  }
  out[id]=sq;
 });
 return{rosters:out,events};
}
const API={init,next,ajustarTamano,TAM};if(typeof module!=='undefined'&&module.exports)module.exports=API;else if(typeof window!=='undefined')window.PLAYERREG=API;

})();
