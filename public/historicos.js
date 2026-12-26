// Modo historia: campeonatos reales de otras épocas para jugar offline (docs: planteles/historicos/LEEME.md).
// Este archivo trae solo la ficha de cada torneo. Los planteles (historicos/<id>.json, los genera tools/historico.js) se bajan al abrir el torneo.
// Cada club histórico tiene id propio («h97_river») y toma escudo, colores y clásicos del club actual («river»): los planteles de hoy no se tocan.
(function(root){'use strict';
// clubes: en el orden de la tabla final real.
const T=[
{id:'h73',anio:1973,nombre:'Metropolitano 1973',fmt:'liga2',desc:'El Huracán de Menotti: Houseman, Brindisi y Babington.',clubes:'huracan boca sanlorenzo independiente river velez estudiantes rosario atlanta argentinos gimnasia racing chacarita newells colon allboys ferro'},
{id:'h80',anio:1980,nombre:'Metropolitano 1980',fmt:'liga2',desc:'El River de Fillol y Passarella contra el Argentinos de Maradona.',clubes:'river argentinos talleres platense union newells boca huracan rosario racing colon estudiantes ferro independiente velez sanlorenzo quilmes allboys tigre'},
{id:'h97',anio:1997,nombre:'Apertura 1997',fmt:'liga1',desc:'El River de Francescoli y Salas, y la despedida de Maradona.',clubes:'river boca rosario velez sanlorenzo gimnasia independiente argentinos platense estudiantes lanus ferro racing gimnasiajujuy colon union espanol newells huracan gimnasiatiro'},
{id:'h06',anio:2006,nombre:'Apertura 2006',fmt:'liga1',desc:'El Estudiantes de Verón y Simeone, campeón en un desempate.',clubes:'estudiantes boca river independiente arsenal lanus velez rosario sanlorenzo racing gimnasiajujuy belgrano gimnasia nuevachicago banfield argentinos colon godoycruz newells quilmes'},
{id:'h09',anio:2009,nombre:'Clausura 2009',fmt:'liga1',desc:'Vélez y el Huracán de Pastore, hasta la última fecha.',clubes:'velez huracan lanus colon racing estudiantes gimnasia river godoycruz rosario sanlorenzo banfield tigre boca newells independiente sanmartintuc arsenal gimnasiajujuy argentinos'}
];
const V=/*V*/{"h73":"64d54b6034c3","h80":"84785bde656e","h97":"f9edd08b13d9","h06":"7da8f721e71a","h09":"670125013d2a"}/*V*/;   // versión (hash) de cada archivo de planteles: la escribe tools/historico.js. Sin versión, el torneo no se ofrece.
const GRUPO={POR:'POR',LD:'DEF',DFC:'DEF',LI:'DEF',MCD:'MED',MC:'MED',MO:'MED',MD:'MED',MI:'MED',ED:'DEL',EI:'DEL',DC:'DEL'};
T.forEach(t=>{t.clubes=t.clubes.split(' ');t.ids=t.clubes.map(c=>t.id+'_'+c)});
const lista=()=>T.filter(t=>V[t.id]),de=x=>T.find(t=>t.id==String(x||'').replace(/^cup:/,'').split('_')[0])||null;
const base=id=>de(id)?String(id).replace(/^h\d\d_/,''):id;
// puesto en que terminó de verdad (1 = campeón)
const puesto=id=>{const t=de(id);return t?t.ids.indexOf(id)+1:0};
// Da de alta los clubes y los torneos. No carga planteles. CL = clásicos (clasicos.js), opcional.
function alta(D,CL){lista().forEach(t=>{if(D.INTL.some(c=>c.id==t.id))return;
  t.clubes.forEach((c,i)=>{const b=D.TM[c],id=t.ids[i];D.TM[id]={id,name:b.name,c1:b.c1,c2:b.c2,r:70,hid:1,hist:t.id};
   if(D.COLOR_OVERRIDES&&D.COLOR_OVERRIDES[c])D.COLOR_OVERRIDES[id]=D.COLOR_OVERRIDES[c];
   if(CL&&CL.RIV[c])CL.RIV[id]=CL.RIV[c].filter(x=>t.clubes.includes(x[0])).map(x=>[t.id+'_'+x[0],...x.slice(1)])});
  D.INTL.push({id:t.id,name:t.nombre,title:'Torneo '+t.nombre,desc:t.desc,clubs:t.ids,hist:1})})}
// d: {club:[[nombre,rol,media,edad|0,nacionalidad|''],…]}
function cargar(D,id,d){const o={};for(const c in d)o[id+'_'+c]=d[c].map(([n,rol,r,age,nat])=>({n,p:GRUPO[rol],r,specificRole:rol,...(age?{age}:{}),...(nat?{nat}:{})}));D.loadSquads(o);de(id).listo=1}
let W={};
// Baja los planteles una sola vez. Si falla, se puede volver a intentar.
function traer(D,id){const t=de(id);if(!t||!V[t.id])return Promise.reject(Error('torneo desconocido'));if(t.listo)return Promise.resolve();
 return W[t.id]||(W[t.id]=fetch('/historicos/'+t.id+'.json?v='+V[t.id]).then(r=>{if(!r.ok)throw Error('planteles '+r.status);return r.json()}).then(d=>{if(t.clubes.some(c=>!Array.isArray(d[c])||d[c].length<11))throw Error('planteles incompletos');cargar(D,t.id,d)}).finally(()=>{delete W[t.id]}))}
const API={T,V,GRUPO,lista,de,base,puesto,alta,cargar,traer};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.HISTORICOS=API;
})(typeof window!=='undefined'?window:globalThis);
