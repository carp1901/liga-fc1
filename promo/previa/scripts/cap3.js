// torneo barrial «Capo del Sur»: tabla de una partida, con San Martín de Burzaco como uno más
const L = require('./lib.js'); (async () => { const { p, fin } = await L.abrir(37113);
 await p.evaluate(async () => { ENG.CFG.fastWaits = true; SKE = 1; SPD = 1; OFF = true; room = 'cupsur1'; await post({ a: 'create', off: 1, speed: 1, cfg: { div: 'cup:sur', fmt: 'liga1', n: 10 } }); start(); }); await p.waitForSelector('#pk [data-p]');
 await p.screenshot({ path: 'cap/elegir.png' });
 await p.evaluate(async () => { await post({ a: 'pick', team: 'temperley' }); await post({ a: 'rivals', random: 1 }); }); await L.sleep(600);
 console.log(JSON.stringify(await L.hasta(p, "r=>r.round>=6&&r.phase=='lobby'"))); await p.evaluate(() => { document.querySelector('#shm').hidden = true; goPg(2, true); }); await L.sleep(800);
 console.log(await p.evaluate(() => JSON.stringify(S.table.map(x => [x.id, x.pts])))); await p.evaluate(() => { document.querySelector('#shm').hidden = true; }); await p.screenshot({ path: 'cap/tablasur.png' }); await fin(); })().catch(e => { console.log(e); process.exit(1); });
