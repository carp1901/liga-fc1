const L = require('./liga.js'); (async () => { const { p, fin } = await L.abrir(6302, 3), run = ms => p.clock.runFor(ms);
  await p.evaluate(() => { const d = document.querySelector('#bnv'); if (d) d.hidden = true; goM('m26'); }); await run(300); await p.click('#bsolo'); await run(300); await p.click('#bfree'); await run(500);
  console.log(await p.evaluate(() => ['#ofm', '#onp'].map(s => [...document.querySelector(s).options].map(o => o.value + ':' + o.text).join(' | ')).join('\n')));
  await p.selectOption('#ofm', 'liga1'); await run(200); console.log(await p.evaluate(() => [...document.querySelector('#onp').options].map(o => o.value).join(' ')));
  for (const n of ['10', '20', '30', '40']) { try { await p.selectOption('#onp', n, { timeout: 1500 }); } catch (e) { console.log('no', n); continue; } await run(500); await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `liga/h/n${n}.png` }); }
  console.log(await p.evaluate(() => { const r = document.querySelector('#onp').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(' '); })); await fin(); })().catch(e => { console.log(String(e).slice(0, 300)); process.exit(1); });
