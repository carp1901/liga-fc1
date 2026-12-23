// Colón, fecha 24: tabla, club, camiseta, plantel con formaciones; y la tapa de un partido ganado
const L = require('./lib.js'); (async () => { const { p, fin } = await L.abrir(37141), D = 'cap/colon/'; const T = Date.now(), log = (...a) => console.log(((Date.now() - T) / 1000).toFixed(1), ...a);
 const foto = async n => { await p.screenshot({ path: D + n + '.png' }); log(n); }, pg = async n => { await p.evaluate(n => goPg(n, true), n); await L.sleep(500); };
 await p.evaluate(async () => { window.__md = []; window.__sh = shareMatch; shareMatch = async md => { __md.push(md); }; ENG.CFG.fastWaits = true; SKE = 1; CUR = { slot: 1 }; CAR = ENG.realNew({ me: { club: 'colon' } }); CAR.dtn = 'DT'; await cxSeason(); });
 await p.waitForFunction(() => S && S.phase == 'pre'); await L.sleep(400);
 for (let k = 1; k <= 9; k++) { await L.hasta(p, "r=>r.round>=" + k + "&&r.phase=='lobby'"); await L.sleep(120); }
 const off = () => p.evaluate(() => { try { if (DRW) drawClose(); } catch (e) {} $('#shm').hidden = true; for (const b of document.querySelectorAll('button')) if (b.textContent.trim() == 'Entendido') b.click(); }); await off(); await L.sleep(300); await off();
 log(await p.evaluate(() => JSON.stringify(__md.map(m => [m.a, m.b, m.ga, m.gb, m.k, Object.keys(m).join()].join()).slice(-20))));
 log('tabla', await p.evaluate(() => JSON.stringify(S.table.filter(x => ['colon'].includes(x.id)))));
 await pg(2); await foto('competicion'); await pg(3); await foto('club');
 log(await p.evaluate(() => [...document.querySelectorAll('#club button, #club [data-clp]')].map(b => b.textContent.trim().slice(0, 24) + '|' + JSON.stringify(b.dataset)).slice(0, 60).join('\n')));
 await pg(0); await p.evaluate(() => { const e = document.querySelector('#tp .pp'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 130); }); await L.sleep(200); await foto('plantel');
 for (const v of [1, 2, 5, 7]) { await p.evaluate(v => document.querySelector('#tc .fmb[data-v="' + v + '"]').click(), v); await L.sleep(500); await foto('form' + v); }
 await p.evaluate(() => { const e = document.querySelector('#tc'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 60); }); await L.sleep(200); await foto('tactica');
 await pg(3); for (const k of ['stripes', 'half', 'sash', 'v', 'hband']) { await p.evaluate(k => { document.querySelector('[data-kits="' + k + '"]').click(); const e = document.querySelector('#clkit'); scrollTo(0, 0); }, k); await L.sleep(300); await p.evaluate(() => { const w = document.querySelector('#clkit').closest('.pg') || document.scrollingElement, y = document.querySelector('#clkit').getBoundingClientRect().top; scrollBy(0, y - 40); w.scrollBy(0, 0); }); await L.sleep(200); await foto('kit-' + k); }
 await fin(); })().catch(e => { console.log(String(e).slice(0, 400)); process.exit(1); });
