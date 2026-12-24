(function(){
// Sistema determinista de evolución e involución de futbolistas.
// El perfil se guarda dentro de cada carrera; nunca modifica el plantel base.
// Integración prevista: crear perfiles al iniciar carrera y registrar minutos al cerrar cada fecha.
'use strict';

// Atributos que definen la media de cada puesto (los pesos están en data.js, PROFILES). Al subir o bajar un punto se mueven todos
// juntos: así la media que se muestra y la fuerza real en la cancha cambian lo mismo.
const CLAVE = {
  POR: ['ref','par','man','sal','pie','ant','pas','ctl','vel','ace'],
  DEF: ['mar','ant','cab','fue','vel','res','pas','ctl','agr','ace','reg','des','cen','pot'],
  MED: ['pas','ctl','reg','ant','res','vel','ace','mar','des','cen','fue','pot','agr'],
  DEL: ['rem','des','vel','ace','reg','ctl','cab','pot','pas','res','fue','agr','mar','ant','cen']
};
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const hash = s => { let h=2166136261; for(const c of String(s||'')){h^=c.charCodeAt(0);h=Math.imul(h,16777619)} return h>>>0; };

const h01 = s => { let h=hash(s); h=Math.imul(h^h>>>15,2246822507); h=Math.imul(h^h>>>13,3266489909); return ((h^h>>>16)>>>0)/4294967296; };
// Los arqueros maduran y declinan unos tres años más tarde.
const edadFut = (age,p) => (Number(age)||24) - (p==='POR' && Number(age)>=27 ? 3 : 0);

// Partidos completos (con rendimiento normal) que hacen falta para que la media pueda moverse un punto.
function cycleMatches(age) {
  if(age <= 17) return 7;
  if(age <= 20) return 8;
  if(age <= 23) return 11;
  if(age <= 26) return 15;
  if(age <= 31) return 18;
  if(age <= 33) return 20;
  return 14;
}

// Techo del jugador. La mayoría queda cerca del piso de su edad y unos pocos salen cracks (exponente 1,5).
function potentialFor(player, seed) {
  const age = edadFut(player.age,player.p);
  const current = clamp(Math.round(Number(player.r)||60),20,94);
  const [lo,hi] = age <= 17 ? [5,22] : age <= 20 ? [4,18] : age <= 23 ? [2,13] : age <= 26 ? [1,7] : age <= 29 ? [0,3] : [0,0];
  return clamp(Math.round(current + lo + (hi-lo)*Math.pow(h01('pot|'+(seed || player.id || player.n)),1.5)), current, 94);
}

function createProfile(player, seed) {
  const age = Number(player.age)||24;
  const ca = clamp(Math.round(Number(player.r)||60),20,94);
  return {
    v:2, ca, pot:Math.max(ca,Number(player.pt)||potentialFor(player,seed)), ageAtStart:age,
    appearances:0, minutes:0, progress:0, pf:0, pn:0,
    lastChange:0, changes:0, s0:ca
  };
}

// Mueve la media y, con ella, los atributos de su puesto. Pasados los 32 el físico cae un poco más rápido.
function mover(player, delta, age) {
  const at={...(player.at||{})}, r=clamp((Number(player.r)||60)+delta,20,94), d=r-(Number(player.r)||60);
  if(d) (CLAVE[player.p]||CLAVE.MED).forEach(k=>{ if(typeof at[k]==='number') at[k]=clamp(at[k]+d-(d<0&&age>=32&&(k==='vel'||k==='ace')?1:0),15,99); });
  return {...player,r,at};
}

// Un partido solo cuenta en proporción a los minutos jugados. Rendimiento esperado: escala 0-10.
function recordAppearance(profile, player, match) {
  const p = {...profile};
  const minutes = clamp(Number(match.minutes)||0,0,120);
  const performance = clamp(Number(match.performance)||6,0,10);
  if(minutes < 15) return {profile:p,player:{...player},changed:false};
  p.appearances++;
  p.minutes += minutes;
  const w = Math.min(1,minutes/75);
  p.progress += w*clamp(0.9 + (performance-6)*0.12,0.5,1.3);
  p.pf = (p.pf||0) + performance*w;   // nota promedio del ciclo, pesada por minutos
  p.pn = (p.pn||0) + w;

  const age = edadFut(player.age||p.ageAtStart,player.p);
  const threshold = cycleMatches(age);
  if(p.progress < threshold) return {profile:p,player:{...player},changed:false};

  const nota = p.pf/p.pn;
  p.progress -= threshold; p.pf = 0; p.pn = 0;
  let delta = 0;
  if(p.ca < p.pot && age < 30) { if(nota >= (age <= 20 ? 5.7 : age <= 23 ? 5.9 : age <= 26 ? 6.1 : 6.5)) delta = 1; }
  if(!delta) {
    if(age >= 34) delta = nota < 7.2 ? -1 : 0;
    else if(age >= 32) delta = nota < 6.7 ? -1 : 0;
    else if(age >= 30) delta = nota < 5.7 ? -1 : 0;
    else if(age >= 24) delta = nota < 5.2 ? -1 : 0;
  }
  const next = mover({...player,r:p.ca},delta,age), real = next.r-p.ca;
  p.ca = next.r; p.lastChange = real; if(real) p.changes++;
  return {profile:p,player:next,changed:!!real,delta:real};
}

// Cierre de temporada: lo que cambia un jugador en el año por la edad y el entrenamiento, descontando lo que ya cambió jugando
// (hecho). Es para todos los clubes, también los que no jugaron en la división del usuario. uso: 0 (no jugó) a 1 (titular).
function seasonStep(player, {seed, uso, hecho}) {
  const age = edadFut(player.age,player.p), u = h01('año|'+seed), pot = Math.max(Number(player.pt)||0,Number(player.r)||0);
  const k = .45 + .55*clamp(Number(uso)||0,0,1);
  const media = age <= 17 ? 4*k : age <= 20 ? 3.4*k : age <= 23 ? 2.3*k : age <= 26 ? 1.1*k : age <= 29 ? .3*k : age <= 31 ? -.35 : age <= 33 ? -1 : age <= 35 ? -1.8 : -2.6;
  const meta = Math.floor(media + u), falta = media >= 0 ? Math.max(0,meta-(hecho||0)) : Math.min(0,meta-(hecho||0));
  const delta = falta > 0 && age < 30 ? Math.min(falta,Math.max(0,pot-player.r)) : Math.min(0,falta);
  return delta ? mover(player,delta,age) : player;
}

// Potencial aproximado para mostrar: un rango de medias que se achica con la edad. Nunca revela el número exacto (el centro se
// corre con la semilla). techo = 1: no se espera que mejore (veterano, en baja o ya llegó); 2: además está en declive por edad.
function rango(player, seed) {
  const age = edadFut(player.age,player.p), r = Math.round(Number(player.r)||60), pot = Math.max(r,Number(player.pt)||potentialFor(player,seed));
  if(age >= 32) return {lo:r,hi:r,techo:2};
  if(age >= 30 || pot <= r || (age >= 27 && pot-r <= 1)) return {lo:r,hi:r,techo:1};
  const w = age <= 18 ? 7 : age <= 20 ? 6 : age <= 23 ? 4 : age <= 26 ? 2 : 1, c = Math.round((h01('ver|'+seed)-.5)*w);
  const hi = clamp(pot+w+c,r+1,95), lo = clamp(pot-w+c,Math.min(r+1,hi),hi);
  return {lo:Math.min(lo,pot),hi:Math.max(hi,pot),techo:0};
}

const API={cycleMatches,potentialFor,createProfile,recordAppearance,seasonStep,rango,mover};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else if(typeof window!=='undefined')window.PLAYERDEV=API;

})();
