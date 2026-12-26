// Corredor de tests (TST-01). Uso:
//   node tools/correr-tests.js            → tests rápidos (npm test): todos deben pasar
//   node tools/correr-tests.js completo   → rápidos + largos (npm run test:completo)
//   node tools/correr-tests.js pendientes → tests con fallos YA CONOCIDOS (npm run test:pendientes):
//                                           se corren y se informan; avisa si alguno empezó a pasar
// La prueba de carga (test.js) necesita un servidor levantado y va aparte: npm run test:carga.
'use strict';
const { spawnSync } = require('child_process'), path = require('path');
const ROOT = path.join(__dirname, '..');

const RAPIDOS = ['test-plantel-motor', 'test-interior', 'test-regional-real', 'test-continuar-carrera', 'test-centros-2d', 'test-saques-2d', 'test-paridad-2d', 'test-final-partido-2d', 'test-mano-azar', 'test-mano-invitar', 'test-alargue', 'test-lineas-puestos', 'test-escala-medias',
  'test-sustituciones', 'test-auto-xi', 'test-sim2d-orientation', 'test-minimos', 'test-random', 'test-abandonos', 'test-lobby',
  'test-rivalidades', 'test-libertadores', 'test-libertadores-carrera', 'test-sudamericana', 'test-sudamericana-carrera', 'test-previas', 'test-extras', 'test-extras-personalizada', 'test-tecnicos', 'test-mercado', 'test-cantera', 'test-linea', 'test-ascensos-2027', 'test-directiva','test-hinchada','test-mano','test-guardado-sala', 'test-player-development', 'test-player-regens', 'test-career', 'test-career-development', 'test-career-regens', 'test-sim', 'test-2d-nan', 'test-minuto-gol-2d', 'test-espera-decision', 'test-libre-2d', 'test-arquero-2d', 'test-movimiento-2d', 'test-pelota-parada-libre-2d', 'test-marcador-2d',
  'test-servidor', 'test-versiones', 'test-cache-fuerza', 'test-ranking', 'test-dt', 'test-banner', 'test-logros', 'test-desafio', 'test-importador',
  'test-plantel-calibration', 'test-squads', 'test-planteles-sync', 'test-bmetro-draft', 'test-bmetro-runtime',
  'test-federal-a-draft', 'test-federal-a-tanda2', 'test-federal-a-tanda3', 'test-federal-a-tanda4', 'test-federal-a-runtime',
  'test-primera-c-draft', 'test-promocional-amateur-draft',
  'test-custom-tournaments', 'test-copa', 'test-offline', 'test-pre', 'test-espera-lento', 'test-duracion-liga', 'test-pelotas-paradas-2d', 'test-tarjeta-penal-2d', 'test-carteles-2d', 'test-decisiones','test-posesion-fisica-2d','test-perfilado-2d', 'test-tanda-2d', 'test-tanda-online', 'test-filosofias-2d', 'test-otras-divisiones', 'test-perfiles', 'test-tamano-plantel', 'test-mezcla', 'test-banco-partidos', 'test-determinismo-2d', 'test-atributos-2d', 'test-lado-2d', 'test-reinicio-2d', 'test-2d-servidor', 'test-formas-2d', 'test-tope-2d', 'test-velocidad-sala', 'test-corner-2d', 'test-offside-2d', 'test-tiro-libre-2d', 'test-saque-medio-2d', 'test-una-simulacion-2d', 'test-estadios', 'test-clima', 'test-sedes', 'test-campeon', 'test-premios', 'test-titulares', 'test-uruguay', 'test-uruguay-reglas', 'test-tope-planteles', 'test-desarrollo-multitemporada', 'test-buscar-nombres', 'test-laterales', 'test-iconos',
];
const LARGOS = ['test-ui-sala-link', 'test-ui-final-online', 'test-formatos-2027', 'test-formatos-2027-temporadas', 'test-ui-formatos-2027', 'test-ui-interior', 'test-ui-regional', 'test-carrera-interior', 'test-ui-carrera-interior', 'test-ui-selector-online', 'test-ui-personalizado', 'test-ui-directiva', 'test-ui-club', 'test-ui-extras', 'test-ui-mano', 'test-ui-mano-azar', 'test-ui-mano-invitar', 'test-ui-desafio', 'test-ui-sonido', 'test-ui-cuenta', 'test-clasico', 'test-copa-real', 'test-penales', 'test-pelotas-paradas', 'test-cliente-sse', 'test-guardados', 'test-ui-movil', 'test-ui-paginas', 'test-ui-campeon', 'test-ui-premios', 'test-ui-titulares', 'test-ui-plantel', 'test-ui-libertadores', 'test-ui-sudamericana', 'test-ui-previas', 'test-ui-sorteo', 'test-ui-uruguay-finales', 'test-ui-uruguay-tablas', 'test-ui-ajustes', 'test-ui-configuracion', 'test-ui-guardado-copas', 'test-ui-tapa', 'test-ui-cuentas', 'test-ui-amigos', 'test-ui-extras-personalizada', 'test-filosofias', 'test-formatos', 'test-cierre-worker', 'test-ui', 'test-realista'];
// Fallos conocidos y su motivo (auditoría maestra). No se ocultan: se corren con «pendientes».
// E6: los 7 que había (TST-02/TST-04) se arreglaron y pasaron a RAPIDOS o LARGOS. Si aparece uno nuevo, va acá con su motivo.
const PENDIENTES = {};

const modo = process.argv[2] || 'rapidos';
const lista = modo === 'pendientes' ? Object.keys(PENDIENTES) : modo === 'completo' ? [...RAPIDOS, ...LARGOS] : RAPIDOS;
let fallas = 0, empezaronAPasar = [];
for (const t of lista) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [t + '.js'], { cwd: ROOT, encoding: 'utf8', timeout: modo === 'pendientes' && t !== 'test-realista' ? 90e3 : 600e3, maxBuffer: 64 * 1024 * 1024 });
  const ok = r.status === 0, seg = ((Date.now() - t0) / 1000).toFixed(1) + ' s';
  if (modo === 'pendientes') {
    console.log((ok ? 'PASA   ' : 'falla  ') + t.padEnd(26) + seg.padStart(8) + '  ' + PENDIENTES[t] + (r.error && r.error.code === 'ETIMEDOUT' ? ' (tiempo agotado)' : ''));
    if (ok) empezaronAPasar.push(t);
  } else {
    console.log((ok ? 'OK     ' : 'FALLA  ') + t.padEnd(26) + seg.padStart(8));
    if (!ok) { fallas++; const out = (r.stdout || '') + (r.stderr || ''); console.log(out.split('\n').filter(l => /FALLA|Error|assert/i.test(l)).slice(0, 4).map(l => '         ' + l.slice(0, 200)).join('\n')); }
  }
}
if (modo === 'pendientes') {
  console.log('\n' + (!lista.length ? 'No hay tests con fallos conocidos.' : empezaronAPasar.length ? 'Empezaron a pasar (sacarlos de PENDIENTES): ' + empezaronAPasar.join(', ') : 'Todos los pendientes siguen fallando por su motivo conocido.'));
  process.exit(empezaronAPasar.length ? 1 : 0);
}
console.log('\n' + (fallas ? fallas + ' FALLAS de ' + lista.length : 'Todo OK: ' + lista.length + ' tests'));
process.exit(fallas ? 1 : 0);
