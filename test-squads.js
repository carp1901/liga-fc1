const assert=require('assert');
const DATA=require('./public/data');
const EXPECTED=['boca','river','racing','independiente','sanlorenzo','estudiantes','velez','talleres','lanus','rosario','huracan','belgrano','argentinos','defensa','newells','union','tigre','platense','banfield','gimnasia','centralcba','rivadavia','instituto','atletico','barracas','riestra','sarmiento','aldosivi','gimnasiamza','estudiantesrc'];
// Control de calidad de los planteles 2026 de Primera Nacional (la lista de la temporada 2026; en 2027 cambian 6 clubes, ver test-ascensos-2027.js).
const NATIONAL=['agropecuario','allboys','almirantebrown','almagro','atlanta','centralnorte','chaco','chacarita','colegiales','colon','defensoresbelgrano','madryn','maipu','moron','estudiantesba','ferro','gimnasiajujuy','gimnasiatiro','guemes','losandes','mitre','nuevachicago','patronato','quilmes','racingcba','sanmartintuc','sanmiguel','santelmo','temperley','tristansuarez','midland','rafaela','godoycruz','sanmartinsj','ciudadbolivar','acassuso'];
const ATTRS=DATA.ATTRS;
assert.strictEqual(EXPECTED.length,30);
assert.strictEqual(NATIONAL.length,36,'Primera Nacional 2026 tenía 36 clubes');
const all=Object.keys(require('./public/squads.json'));
const core=[...EXPECTED,...NATIONAL];
assert(all.length>=core.length,'faltan planteles de Primera y Primera Nacional');
assert(core.every(id=>all.includes(id)),'faltan clubes de Primera o Primera Nacional en el runtime');
let totalPrimera=0,totalNacional=0,keepers=0,outfield=0;
function validateClub(id,division){
  const squad=DATA.squad(id);
  assert(squad.length>=20,id+': plantel por debajo del mínimo de 20 (E5); hay '+squad.length);
  const names=new Set(),numbers=new Set();
  for(const p of squad){
    if(division==='primera')totalPrimera++;else totalNacional++;
    assert(p.n&&p.p,id+': jugador sin nombre/posición');
    assert(Number.isFinite(p.r)&&p.r>=1&&p.r<=99,id+'/'+p.n+': media inválida');
    assert(Number.isInteger(p.age)&&p.age>=15&&p.age<=50,id+'/'+p.n+': edad inválida');
    assert(Number.isInteger(p.number)&&p.number>=1&&p.number<=99,id+'/'+p.n+': dorsal inválido');
    assert(p.specificRole,id+'/'+p.n+': falta rol específico');
    assert(p.at,id+'/'+p.n+': faltan atributos');
    assert(!names.has(p.n.toLowerCase()),id+'/'+p.n+': nombre duplicado');names.add(p.n.toLowerCase());
    assert(!numbers.has(p.number),id+'/'+p.n+': dorsal duplicado #'+p.number);numbers.add(p.number);
    for(const a of ATTRS)assert(Number.isFinite(p.at[a])&&p.at[a]>=15&&p.at[a]<=99,id+'/'+p.n+': atributo '+a+' inválido');
    if(p.p==='POR')keepers++;else{outfield++;for(const a of ['ref','par','man','sal'])assert.strictEqual(p.at[a],15,id+'/'+p.n+': atributo de arquero en jugador de campo')}
  }
}
for(const id of EXPECTED)validateClub(id,'primera');
for(const id of NATIONAL)validateClub(id,'nacional');
assert.strictEqual(totalPrimera,893,'cambió inesperadamente el total de Primera');   // 10/12/2026: vigencia con Transfermarkt + Promiedos (antes 933)   // 03/12/2026: tope de 32 por plantel (antes 1012)
assert.strictEqual(totalNacional,1032,'cambió inesperadamente el total de Primera Nacional');   // 10/12/2026: vigencia TM + Promiedos (antes 1026). 1038 = lo que dicen los CSV (E5: −1 por Villalba duplicado; antes 1039) (regeneración completa, 27/11/2026); antes el juego tenía 1026 por importaciones acumuladas
assert(keepers>0&&outfield>0);
console.log('OK: 66 clubes, '+(totalPrimera+totalNacional)+' jugadores ('+totalPrimera+' Primera + '+totalNacional+' Nacional), medias/edades/dorsales/roles y '+ATTRS.length+' atributos completos; sin nombres ni dorsales duplicados.');
