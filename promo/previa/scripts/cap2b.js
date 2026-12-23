// sorteo de la Copa Argentina, bolilla por bolilla
const L = require('./lib.js'); (async () => { const { p, fin } = await L.abrir(37221);
 await p.evaluate(() => cupGo('villadalmine')).catch(e => console.log('smb', String(e).slice(0, 120))); await L.sleep(1500);
 console.log(await p.evaluate(() => [S && S.me && S.me.team, !document.querySelector('#drw').hidden, S && S.teams && S.teams.length].join()));
 if (await p.evaluate(() => document.querySelector('#drw').hidden)) { await p.reload(); await p.evaluate(() => CSTORE.whenReady); await p.evaluate(() => cupGo('almagro')); await L.sleep(1500); }
 await p.screenshot({ path: 'cap2/sorteo/0.png' });
 for (let i = 1; i <= 14; i++) { await p.click('#dwn'); await L.sleep(500); await p.screenshot({ path: 'cap2/sorteo/' + i + '.png' }); }
 await fin(); })().catch(e => { console.log(e); process.exit(1); });
