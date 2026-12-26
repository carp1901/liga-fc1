// Rediseño de menús (etapa 1) en Chromium: paleta por defecto y elegida en Ajustes (persiste y cambia el acento del juego),
// ajustes de vibración / velocidad inicial / repetición / movimiento, barra superior de las pantallas internas e inicio con
// «Continuar carrera». node test-ui-ajustes.js [carpeta-capturas]
'use strict';
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 39000 + Math.floor(Math.random() * 900), URL0 = 'http://127.0.0.1:' + PORT + '/', SHOTS = process.argv[2] || '';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) fails++; };
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: String(PORT), DATABASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => { if (/localhost/.test(d)) res(); }); setTimeout(() => rej(new Error('server no arrancó')), 20000); });
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(devices['Pixel 5']), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(URL0); await p.evaluate(() => CSTORE.whenReady);
    const st = () => p.evaluate(() => ({ pal: document.documentElement.dataset.pal, so: getComputedStyle(document.documentElement).getPropertyValue('--so').trim(), p1: getComputedStyle(document.documentElement).getPropertyValue('--p1').trim() }));
    let s = await st();
    ok(s.pal == 'tiza' && s.p1 == '#efe7d2', 'por defecto la paleta es «Tiza y madera»');
    ok(await p.evaluate(() => !document.querySelector('#menu .bd').classList.contains('inner') && getComputedStyle(document.querySelector('#htop')).display != 'none' && !!document.querySelector('.tt .ball')), 'inicio: engranaje, cuenta y logo con la pelota dibujada');
    ok(await p.evaluate(() => /CLASH FUTBOL - 2D ONLINE/.test(document.querySelector('h1.tt').textContent)), 'el h1 sigue diciendo «CLASH FUTBOL - 2D ONLINE» (para buscadores)');
    ok(await p.evaluate(() => !PREF.vib && PREF.spd == 1 && PREF.rp == 'completa' && PREF.mov == 'a'), 'ajustes por defecto: sin vibración, x1, repetición completa, animado');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ajustes-1-inicio.png') });
    const dlg = []; p.on('dialog', d => { dlg.push(d.message()); d.dismiss().catch(() => {}); });
    await p.click('#bset');
    ok(await p.evaluate(() => !document.querySelector('#m40').hidden && document.querySelector('#menu .bd').classList.contains('inner') && getComputedStyle(document.querySelector('h1.tt')).display == 'none'), 'el engranaje abre Ajustes y en pantallas internas no se repite el título del juego');
    ok(await p.evaluate(() => document.querySelectorAll('#m40 [data-pal]').length == 6 && document.querySelectorAll('#m40 [data-pk=spd]').length == 7), 'Ajustes ofrece 5 paletas, la personalizada y todas las velocidades del juego');
    const gr = await p.evaluate(() => { const o = { g: [...document.querySelectorAll('#m40 .gsec .gl')].map(x => x.firstChild.textContent.trim()).join(), sw: document.querySelectorAll('#m40 .gsw[role=switch]').length, col: document.querySelector('#m40 .gl b').textContent }, d = PREF.dec; const c = () => document.querySelector('#m40 [data-pk=dec]').click(); c(); o.dec = PREF.dec != d; c(); o.vuelve = PREF.dec == d; return o; });
    ok(gr.g == 'Color del menú y del partido,Sonido,Partido,Pantalla y ayuda' && gr.sw == 3 && gr.col == 'Tiza y madera' && gr.dec && gr.vuelve, 'Ajustes agrupado en tarjetas, con interruptores como la Configuración del partido ' + JSON.stringify(gr));
    await p.click('#m40 [data-pal=bordo]'); s = await st();
    ok(s.pal == 'bordo' && s.p1 == '#c8384f', 'elegir «Bordó» cambia la paleta al instante');
    await p.click('#m40 [data-pk=vib]'); await p.click('#m40 [data-pk=spd][data-av="3"]'); await p.click('#m40 [data-pk=rp][data-av=no]'); await p.click('#m40 [data-pk=mov]');
    ok(await p.evaluate(() => PREF.vib && PREF.spd == 3 && $('#osp').value == '3' && $('#csp').value == '3' && SIM.noRp == 1 && document.documentElement.classList.contains('rm')), 'vibración, velocidad inicial (selectores offline en x3), sin repetición (SIM.noRp) y movimiento reducido se aplican');
    await p.click('#m40 [data-pk=rp][data-av=corta]');
    ok(await p.evaluate(() => SIM.noRp == 0 && SIM.rpLen == 150), 'repetición corta: ventana más chica');
    await p.waitForTimeout(300); ok(dlg.length == 0, 'tocar las opciones de Ajustes no abre ningún aviso (antes chocaba con «tomar vacante»)' + (dlg.length ? ': ' + dlg.join(' | ') : ''));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ajustes-2-pantalla.png') });
    // paleta personalizada: dos colores, el resto se calcula y se lee bien
    await p.click('#m40 [data-pal=mio]');
    ok(await p.evaluate(() => document.documentElement.dataset.pal == 'mio' && !!document.querySelector('#palp') && !!document.querySelector('#palf')), 'la personalizada muestra los selectores de color principal y de fondo');
    const pon = (id, c) => p.evaluate(([id, c]) => { const i = document.getElementById(id); i.value = c; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, [id, c]);
    await pon('palp', '#7b2cbf'); await pon('palf', '#101820');
    const cv = () => p.evaluate(() => { const g = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim(); return { p1: g('--p1'), s1: g('--s1'), ac: g('--ac'), st: g('--st'), pt: g('--pt') }; });
    const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }, cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    let c = await cv();
    ok(c.p1 == '#7b2cbf' && c.s1 == '#101820', 'el color principal y el de fondo se aplican al instante');
    ok(cr(c.st, c.s1) >= 7 && cr(c.ac, c.s1) >= 3 && cr(c.pt, c.p1) >= 4.5, 'textos y acento con contraste suficiente sobre un fondo oscuro');
    await pon('palf', '#f2f2f2'); c = await cv();
    ok(cr(c.st, c.s1) >= 7 && cr(c.ac, '#244530') >= 4.5, 'con un fondo claro, los textos pasan a oscuros y el acento (que va sobre el verde del juego) se sigue leyendo');
    await pon('palf', '#101820');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ajustes-3-personalizada.png') });
    await p.reload(); await p.evaluate(() => CSTORE.whenReady); c = await cv();
    ok(c.p1 == '#7b2cbf' && c.s1 == '#101820' && await p.evaluate(() => document.documentElement.dataset.pal == 'mio'), 'la personalizada queda guardada al recargar (y se aplica antes de pintar)');
    await p.evaluate(() => { document.querySelector('#bset') && document.querySelector('#bset').click(); });
    await p.click('#m40 [data-pal=bordo]');
    c = await cv(); ok(c.p1 == '#c8384f', 'volver a una paleta fija saca los colores personalizados');
    await p.reload(); await p.evaluate(() => CSTORE.whenReady); s = await st();
    ok(s.pal == 'bordo' && await p.evaluate(() => PREF.spd == 3 && PREF.vib && PREF.rp == 'corta' && document.documentElement.classList.contains('rm')), 'todo queda guardado al recargar');
    // barra superior en las pantallas internas
    const tb = await p.evaluate(() => [...document.querySelectorAll('#menu .sc')].filter(sc => sc.id != 'm0').map(sc => { const t = sc.querySelector(':scope>.tb'); return t && t.querySelector('.hm') && t.querySelector('h2') ? '' : sc.id; }).filter(Boolean));
    ok(!tb.length, 'cada pantalla interna tiene barra con volver, título e inicio' + (tb.length ? ' (faltan: ' + tb.join(',') + ')' : ''));
    await p.click('#bon'); await p.click('#m6 .tb .bk');
    ok(await p.evaluate(() => !document.querySelector('#m0').hidden), '‹ volver de la barra vuelve al inicio');
    await p.click('#bon'); await p.click('#bcr').catch(() => {}); await p.click('.sc:not([hidden]) .tb .hm');
    ok(await p.evaluate(() => !document.querySelector('#m0').hidden), 'el botón de inicio de la barra vuelve directo al menú principal');
    // detalles: tarjetas separadas, «+» centrado, chat con el mismo marco y contraseña visible a pedido
    const det = await p.evaluate(async () => { const R = s => document.querySelector(s).getBoundingClientRect(), o = {}, w = () => new Promise(r => setTimeout(r, 80));
      goM('m22'); await w(); const f = R('#menu .bd'); o.sep = R('#bcopa').top - R('#breal').bottom; goM('m26'); await w(); o.sep2 = R('#bsolo').top - R('#bcareer').bottom;
      setDraw(); goM('m40'); await w(); o.tit = R('#m40 .sws').top - R('#m40 .gl').bottom;
      goM('m29'); await w(); const c = R('#menu .bd'), b = R('#m29 .tb .bk'); o.chat = ['left', 'top', 'width', 'height'].every(k => Math.abs(c[k] - f[k]) < 1) && b.top > c.top + 12;
      goM('m19'); await w(); $('#apv').click(); o.ver = $('#ap').type; goHome(); o.oculta = $('#ap').type; return o; });
    ok(det.sep >= 6 && det.sep2 >= 6 && det.tit >= 4, 'las tarjetas no se pegan y el título de Ajustes no queda tapado');
    ok(det.chat, 'el Chat usa el mismo marco que las otras pantallas'); ok(det.ver === 'text' && det.oculta === 'password', 'la contraseña se puede ver y se vuelve a ocultar al salir');
    // menús de opciones: color, dibujo y escudos, sin que la flecha los tape; el chat conserva los votos
    const viv = await p.evaluate(async () => { const w = () => new Promise(r => setTimeout(r, 450)), o = []; for (const lg of ['uy', 'ar']) { $('#lgc [data-lgc="' + lg + '"]').click(); for (const m of ['m18', 'm22', 'm26', 'm27', 'm14', 'm15']) { goM(m); await w();
      for (const b of document.querySelectorAll('#' + m + ' .rowc')) { if (b.hidden) continue; const g = b.querySelector('.go').getBoundingClientRect(), e = [...b.querySelectorAll('.tira .te')].filter(x => x.offsetWidth || x.getBoundingClientRect().width), r = b.getBoundingClientRect();
        if (!b.style.getPropertyValue('--cc') || !b.querySelector('.wmk')) o.push(lg + m + b.id + ' sin vida'); if (e.some(x => x.getBoundingClientRect().right > g.left)) o.push(lg + m + b.id + ' tapado'); if (r.right > innerWidth) o.push(m + b.id + ' ancho'); if (m == 'm22' && !b.disabled && e.length < 4) o.push(lg + b.id + ' sin escudos'); } } }
      const a = AUTH; AUTH = { usuario: 'yo', token: 'x' }; goM('m29'); $('#chatmsgs').innerHTML = ''; [['otro', 990001], ['yo', 990002]].forEach(([u, id]) => chatAppend({ id, usuario: u, mensaje: 'hola', likes: 3, dislikes: 1, canal: CHAT_CANAL })); const M = [...document.querySelectorAll('#chatmsgs .chmsg')];
      const v = M.map(d => d.querySelectorAll('.chg svg').length + '/' + d.querySelectorAll('[data-chat-vote]').length).join(); M.forEach(d => chatRemove(d.dataset.cid)); AUTH = a; goHome(); return { o, v }; });
    ok(!viv.o.length, 'los menús de opciones tienen color, dibujo y escudos a la vista ' + viv.o.join(' · ')); ok(viv.v === '2/2,2/0', 'cada mensaje del chat muestra 👍 y 👎, y se vota en los ajenos: ' + viv.v);
    // los escudos salen de a grupos con algo en común (región, país, división…), con su nombre, y el grupo va cambiando
    const azar = await p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), T = id => document.querySelector('#' + id + ' .tira'), L = id => [...T(id).querySelectorAll('.te')].map(e => e.dataset.t), foto = m => [...document.querySelectorAll('#' + m + ' .tira')].map(t => t.dataset.g).join(), o = {}, H = document.documentElement.classList, antes = H.contains('rm'); H.remove('rm');
      const junto = id => { const g = tiraGrupos(TIRK[id]).find(g => g.n == T(id).dataset.g), l = L(id); return !!g && l.length >= 4 && l.every(x => g.c.includes(x)); }, V = []; o.grupo = true; o.sinRepetir = true;
      for (let i = 0; i < 6; i++) for (const m of ['m18', 'm22', 'm26', 'm27']) { goM(m); const B = [...document.querySelectorAll('#' + m + ' .tira')].map(t => t.closest('.rowc').id); o.grupo = o.grupo && B.every(junto); const l = B.flatMap(L); if (new Set(l).size != l.length) o.sinRepetir = false; V.push(foto(m)); }
      o.sortea = new Set(V).size > 8; const N = tiraGrupos('todos').map(g => g.n); o.pedidos = ['Los cinco grandes', 'Clubes de Córdoba', 'Clubes del sur', 'Clubes del norte', 'Clubes de CABA'].every(n => N.includes(n));
      goM('m22'); o.nombre = T('breal').querySelector('.tnom').offsetHeight > 0 && !document.querySelector('.tira i'); const b = foto('m22'); await w(7600); o.rota = foto('m22') != b && junto('breal') && junto('bcopa');
      H.add('rm'); goM('m22'); const q = foto('m22'); await w(5200); o.quieto = q == foto('m22'); H.toggle('rm', antes); goHome(); return o; });
    ok(Object.values(azar).every(Boolean), 'los escudos salen en grupos relacionados, con nombre, sin repetirse; rotan, y quedan quietos con «menos movimiento» ' + JSON.stringify(azar));
    // continuar carrera
    await p.evaluate(async () => { await CSTORE.put(1, { club: 'river', clubName: 'River Plate', comp: 'Liga Profesional', txt: '2.º · Fecha 12', season: 2026, pct: 40, at: Date.now(), state: { roto: 1 } }); goM('m6'); goHome(); });
    ok(await p.evaluate(() => { const b = $('#bcont'); return !b.hidden && /River Plate.*2\.º · Fecha 12.*Continuar/.test(b.textContent) && b.dataset.slot == '1' && !$('#bon').classList.contains('pri') && b.getBoundingClientRect().top < $('#dsf').getBoundingClientRect().top; }), 'con algo guardado, «Continuar» es la primera tarjeta, con el club y cómo viene');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ajustes-3-continuar.png') });
    ok(await p.evaluate(() => { return $('#sl3').hidden; }), 'con una sola partida no aparece la fila de las otras');
    await p.evaluate(async () => { const c = careerGet()[1]; await CSTORE.put(1, { ...c, nx: { o: 'boca', h: true } }); await CSTORE.put(0, { ...c, club: 'racing', clubName: 'Racing Club', at: 5 }); homeDraw(); });
    ok(await p.evaluate(() => $('#bcont .cnx small').textContent == 'Próximo · Local' && $('#bcont .cnx b').textContent == TM.boca.name && !$('#sl3').hidden && [...document.querySelectorAll('#sl3 [data-s3]')].map(b => b.dataset.s3 + b.lastElementChild.textContent).join() == '0Racing Club'), '«Continuar» muestra el próximo rival y al lado quedan las otras partidas');
    ok(await p.evaluate(() => { const r = $('#bchat').getBoundingClientRect(), m = $('#menu .bd').getBoundingClientRect(); return r.bottom <= m.bottom && $('#menu .bd').scrollWidth <= $('#menu .bd').clientWidth; }), 'todo el inicio entra en la primera pantalla');
    // el alto no depende del desafío que toque: se prueba con el nombre más largo del catálogo
    ok(await p.evaluate(() => { const f = DESAFIO.hoyAR(), d0 = DESAFIO.desafioDe; let L = null; for (let i = 0; i < 400; i++) { const d = d0(DESAFIO.sumar(f, i), DATA); if (d && (!L || d.nombre.length > L.nombre.length)) L = d } DESAFIO.desafioDe = () => ({ ...L, fecha: f }); dsfDraw(); const e = $('#bchat').getBoundingClientRect().bottom <= $('#menu .bd').getBoundingClientRect().bottom && $('#dsf').textContent.includes(L.nombre); DESAFIO.desafioDe = d0; dsfDraw(); return e; }), 'y también con el desafío de nombre más largo');
    await p.evaluate(() => CSTORE.put(0, null)); await p.click('#bof'); await p.click('#slots [data-sn="2"]');
    ok(await p.evaluate(() => !document.querySelector('#m18').hidden && /Ranura 3/.test($('#nsl').textContent)), 'tocar una ranura libre arranca una carrera nueva en esa ranura');
    await p.evaluate(() => goHome());
    await p.click('#bcont');
    ok(await p.evaluate(() => !document.querySelector('#m8').hidden && /No se pudo cargar|inválida/.test($('#slm').textContent)), 'si la carrera no se puede abrir, lleva a la lista de carreras con el aviso');
    await p.evaluate(() => goHome()); await p.click('#bof');
    ok(await p.evaluate(() => !document.querySelector('#m8').hidden), '«Offline» abre la lista de carreras');
    // crear sala privada: chips sincronizados con los selectores y código al azar
    await p.evaluate(() => { goHome(); goM('m1'); });
    await p.click('#m1 .segc button[data-sv="16"]'); await p.click('#m1 .segc button[data-sv=copa]'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => $('#np').value == '16' && $('#fm').value == 'copa' && !document.querySelector('#m1 .koopts').hidden && /Puede sumar/.test($('#rk1').textContent) && $('#rk1').classList.contains('ok')), 'crear sala: los chips de jugadores y formato cambian los selectores (y aparecen las opciones de mata-mata)');
    await p.click('#cdr');
    ok(await p.evaluate(() => /^[a-z]+\d{2}$/.test($('#cdc').value) && $('#cdc').value.length <= 12), 'el dado propone un código válido');
    // Online: filosofías con 4 ventajas y 4 desventajas, y la elegida marcada
    await p.evaluate(() => { goHome(); goM('m6'); });
    ok(await p.evaluate(() => { const c = [...document.querySelectorAll('#m6 .phk')]; return c.length == 3 && c.every(x => x.querySelectorAll('.up li').length == 4 && x.querySelectorAll('.dn li').length == 4); }), 'Online: 3 filosofías, cada una con 4 ventajas y 4 desventajas');
    // resumidas: un punto a favor y uno en contra a la vista; el detalle se abre de a uno y no elige
    const fl = await p.evaluate(() => { const v = () => [...document.querySelectorAll('#m6 .phdt')].filter(x => x.offsetHeight).length, c = k => document.querySelector('#m6 [data-phv=' + k + ']').click(), b = $('#menu .bd'), o = {};
      o.res = [...document.querySelectorAll('#m6 .phk')].every(x => x.querySelector('.phr.up').textContent && x.querySelector('.phr.dn').textContent && x.offsetHeight < 125); o.cerrados = v() == 0; o.entra = b.scrollHeight <= b.clientHeight + 1;
      const ph = PHL; c('rustica'); o.uno = v() == 1; c('ofensiva'); o.deAUno = v() == 1 && PHA == 'ofensiva' && PHL === ph; c('ofensiva'); o.cierra = v() == 0; return o; });
    ok(Object.values(fl).every(Boolean), 'filosofías resumidas con «Ver detalles» y todo Online en una pantalla ' + JSON.stringify(fl));
    await p.click('#m6 [data-ph=lirica]');
    ok(await p.evaluate(() => PHL == 'lirica' && /ELEGIDA/.test(document.querySelector('#m6 [data-ph=lirica]').textContent) && !/opcional|obligatori/i.test($('#m6').textContent)), 'tocar una filosofía la marca como elegida (sin decir «opcional» ni «obligatoria»)');
    // crear sala / unirse con el estilo nuevo
    await p.click('#bcr');
    await p.click('#sw1');
    ok(await p.evaluate(() => $('#spub').checked && $('#sw1').classList.contains('on') && /Pública/.test($('#swh').textContent)), 'Crear sala: la tarjeta «Pública» activa el modo público');
    await p.click('#sw0'); await p.click('#cmc');
    ok(await p.evaluate(() => !$('#spub').checked && !document.querySelector('#m1').hidden), 'con «Privada» elegida, Modo clásico abre la sala privada');
    await p.evaluate(() => goM('m15')); await p.click('#bpriv');
    ok(await p.evaluate(() => !document.querySelector('#m17').hidden && $('#cd').classList.contains('cdi') && $('#bj').classList.contains('cta')), 'Unirse › Con código: campo de código grande y botón Entrar');
    // perfil (con el servidor simulado): banner, récord, mejor campaña, clubes dirigidos, historial y frase del DT
    let frase = '';
    const H = [{ torneo_id: 't1', club: 'river', club_nombre: 'River Plate', modalidad: 'online', competicion_nombre: 'Liga Profesional', formato: 'liga1', participantes: 16, posicion: 1, resultado: 'Campeón', campeon: true, pj: 15, g: 11, e: 3, p: 1, gf: 30, gc: 9, pts: 36, finalizado: '2026-11-02T10:00:00Z' },
      { torneo_id: 't2', club: 'velez', club_nombre: 'Vélez Sarsfield', modalidad: 'offline', competicion_nombre: 'Copa', formato: 'copa', participantes: 8, posicion: 3, resultado: 'Semifinal', campeon: false, pj: 3, g: 2, e: 0, p: 1, gf: 5, gc: 3, pts: 6, finalizado: '2026-10-01T10:00:00Z' }];
    await p.route('**/api/auth/perfil', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ enabled: true, usuario: 'Burzaco', creado: '2026-03-01T00:00:00Z', perfilCompleto: true, clubFavorito: 'river', descripcion: frase,
      resumen: { carreras: 2, campeonatos: 1, online: 1, offline: 1, clubes: 2, pj: 18, g: 13, e: 3, p: 2, gf: 35, gc: 12, pts: 42 }, clubes: [{ club: 'river', nombre: 'River Plate', carreras: 1, titulos: 1 }, { club: 'velez', nombre: 'Vélez Sarsfield', carreras: 1, titulos: 0 }], mejor: H[0], historial: H }) }));
    await p.route('**/api/auth/descripcion', r => { frase = JSON.parse(r.request().postData()).descripcion; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: 1, descripcion: frase }) }); });
    await p.evaluate(() => { AUTH = { tok: 'x', usuario: 'Burzaco' }; goM('m20'); return perfilLoad(); });
    ok(await p.evaluate(() => !!document.querySelector('#pffav .pban img') && /Técnico desde/.test($('#pffav').textContent) && /78%/.test($('#pfb .rec').textContent) && /Campeón/.test($('#pfb .best').textContent) && document.querySelectorAll('#pfb .clc').length == 2 && document.querySelectorAll('#pfb .hc2').length == 2), 'perfil: banner del club, récord con efectividad, mejor campaña, clubes dirigidos e historial en tarjetas');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ajustes-4-perfil.png') });
    await p.click('#pfpen'); await p.fill('#pfin', 'El que no hace, ve'); await p.click('#pfok');
    await p.waitForFunction(() => /El que no hace, ve/.test(($('#pfr') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
    ok(frase == 'El que no hace, ve' && await p.evaluate(() => /El que no hace, ve/.test($('#pfr').textContent)), 'la frase del DT se edita desde el lápiz y se guarda');
    await p.unroute('**/api/auth/perfil'); await p.unroute('**/api/auth/descripcion'); await p.evaluate(() => { AUTH = null; });
    // menús nuevos: tarjetas con resumen, copas barriales con todos los escudos y botón volver sin rebotes
    const mn = await p.evaluate(() => { goHome(); goM('m18'); lgRefresh(); const r = {};
      goM('m22'); r.clasico = document.querySelectorAll('#m22 .rowc small').length;
      goM('m26'); r.pers = document.querySelectorAll('#m26 .rowc').length;
      goM('m27'); r.suelto = document.querySelectorAll('#m27 .rowc').length;
      buildCups(); goM('m3'); const c = DATA.CUPS.find(x => x.id == 'sur'), card = document.querySelector('#m3 [data-cup=sur]');
      r.escudos = card && card.querySelectorAll('.cuc .cw').length == c.clubs.filter(id => TM[id] && !TM[id].sinEsc).length && c.clubs.some(id => TM[id].sinEsc) == /y más/.test(card.textContent) && /conurbano/.test(card.textContent);
      goHome(); goM('m18'); goM('m26'); goM('m27'); goM('m26'); goM('m27');
      const back = () => { document.querySelector('#' + currentMenu() + ' .bk').click(); return currentMenu() };
      r.volver = [back(), back(), back()].join(','); return r });
    ok(mn.clasico == 2 && mn.pers == 2 && mn.suelto == 3, 'Modo clásico, Personalizado y Torneo suelto con tarjetas y resumen');
    ok(mn.escudos, 'copa barrial: resumen y los escudos de sus clubes (los que no tienen escudo propio van en «y más»)');
    ok(mn.volver == 'm26,m18,m0', 'volver no rebota entre pantallas: ' + mn.volver);
    // logros: cada uno de los del servidor tiene dibujo, la grilla muestra todos y tocar uno abre su ficha
    const LGS = require('./shared/logros').calcular([{ club: 'boca', modalidad: 'clasico', competicion: 'ar1', formato: 'copa', participantes: 16, campeon: true }], { tier: () => 0 });
    const lg = await p.evaluate(L => { goM('m20'); const o = document.querySelector('#pfb'); o.innerHTML = lgGrid(L, 'own'); const sin = L.filter(x => !LG_ART[x.icono]).map(x => x.id);
      o.querySelector('[data-lg="own:copero"]').click(); const f = document.querySelector('#lgsheet'); const r = { n: o.querySelectorAll('.lgc').length, ok: o.querySelectorAll('.lgc.ok').length, sin, ficha: !!f && !f.hidden && /Copero/.test(f.textContent) }; f.hidden = true; return r }, LGS);
    ok(lg.n == LGS.length && lg.ok == 2 && !lg.sin.length && lg.ficha, 'logros: ' + lg.n + ' en la grilla, ' + lg.ok + ' desbloqueados, todos con dibujo' + (lg.sin.length ? ' (faltan: ' + lg.sin + ')' : '') + ', la ficha abre');
    // Etapa 2 · elegidor de la carrera (m25): categorías desplegables (arrancan cerradas, se abre una por vez) y buscador que abre lo que encuentra
    const cx = await p.evaluate(() => { goHome(); cxTeamsOpen(); cxPick('me'); const r = {}, vis = () => [...document.querySelectorAll('#cxpl .cbx')].filter(b => b.offsetParent).length;
      r.todos = document.querySelectorAll('#cxpl .cbx').length; r.ini = vis(); document.querySelector('[data-cgg="cx|1"]').click(); r.seg = vis(); document.querySelector('[data-cgg="cx|0"]').click(); r.primera = vis(); r.div0 = CXD[0].teams.length; r.div1 = CXD[1].teams.length;
      const i = document.querySelector('[data-cgq=cx]'); i.value = 'river'; i.dispatchEvent(new Event('input', { bubbles: true })); r.river = vis();
      i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); r.vuelve = vis(); document.querySelector('[data-cgg="cx|0"]').click(); r.fin = vis(); return r });
    ok(cx.todos > 100 && cx.ini == 0 && cx.seg == cx.div1 && cx.primera == cx.div0 && cx.river >= 1 && cx.river <= 2 && cx.vuelve == cx.div0 && cx.fin == 0, 'elegir club (carrera): categorías desplegables y buscador (' + cx.todos + ' → ' + cx.primera + ' → ' + cx.river + ')');
    // Etapa 2 · rankings con API simulada: podio, filas en tarjetas y fila fija de «tu club»
    const J = o => ({ contentType: 'application/json', body: JSON.stringify(o) }), RC = Object.keys(await p.evaluate(() => TM)).slice(0, 14);
    await p.route('**/api/ranking?*', r => r.fulfill(J({ enabled: true, total: 40, rows: RC.map((c, i) => ({ pos: i + 1, club: c, nombre: 'Club ' + i, titulos: 14 - i, ultimo: '2026-11-01' })) })));
    await p.evaluate(fav => { FAVC = fav; goM('m10'); rankingMode('clubes', false); }, RC[13]);
    await p.waitForFunction(() => document.querySelectorAll('#rkb .rkpd').length == 3, null, { timeout: 5000 }).catch(() => {});
    const rk = await p.evaluate(() => ({ pod: document.querySelectorAll('#rkb .rkpd').length, filas: document.querySelectorAll('#rkb .rkrows .rkr').length, mine: !!document.querySelector('#rkb .rkmine .rkr.me'), orden: [...document.querySelectorAll('#rkb .rkpd .rkbl')].map(x => x.textContent).join('') }));
    ok(rk.pod == 3 && rk.orden == '213' && rk.filas == 11 && rk.mine, 'ranking: podio 2-1-3, filas desde el 4.º y fila fija de tu club');
    // filtros en un solo botón: lo puesto se cuenta, se ve como etiquetas y se saca de a uno
    let ult = ''; p.on('request', q => { if (/api\/ranking\?/.test(q.url())) ult = q.url(); }); const pide = async si => { await p.waitForTimeout(250); const u = new URL(ult).searchParams; return Object.entries(si).every(([k, v]) => (u.get(k) || '') === v); };
    const act = () => p.evaluate(() => [...document.querySelectorAll('#rkfact [data-rkx]')].filter(b => b.offsetParent).map(b => b.dataset.rkx).join()), anio = String(new Date().getFullYear());
    ok(await p.evaluate(() => $('#rkfpan').hidden && $('#rkfact').hidden && $('#rkfn').hidden && $('#rkb').getBoundingClientRect().top < 260), 'Rankings: sin filtros abiertos, los datos empiezan arriba');
    await p.click('#rkfbtn'); await p.click('#rkSubtabs [data-sub=clasico]'); await p.click('#rkperiod + .segc [data-sv=temporada]'); await p.click('#rkf + .segc [data-sv=copa]'); await p.click('#rkcountryOptions [data-country=Argentina]'); await p.selectOption('#rkc', 'copaarg');
    ok(await pide({ mod: 'clasico', year: anio, fmt: 'copa', country: 'Argentina', comp: 'copaarg' }) && await p.evaluate(() => $('#rkfn').textContent == '5' && /^Ver 14 clubes$/.test($('#rkfok').textContent)), 'el panel aplica modalidad, período, tipo, país y competición, y cuenta 5 filtros');
    await p.click('#rkfok'); ok(await p.evaluate(() => $('#rkfpan').hidden) && await act() == 'sub,per,tipo,pais,comp,todo', 'al cerrar quedan las etiquetas de lo elegido');
    await p.click('#rkfact [data-rkx=sub]'); ok(await pide({ mod: 'online', year: anio, fmt: 'copa', country: 'Argentina', comp: 'copaarg' }) && await act() == 'per,tipo,pais,comp,todo', 'sacar una etiqueta conserva las demás');
    await p.click('#rkfact [data-rkx=pais]'); await p.click('#rkfact [data-rkx=tipo]'); ok(await pide({ fmt: '', country: '', comp: 'copaarg' }), 'se sacan país y tipo sin perder la competición');
    await p.click('#rkfact [data-rkx=todo]'); ok(await pide({ mod: 'online', year: '', fmt: '', country: '', comp: '' }) && await act() == '', '«Limpiar» deja el ranking como al entrar');
    await p.unroute('**/api/ranking?*'); await p.evaluate(() => { FAVC = ''; });
    // acento del juego: el engranaje de la partida también cambia la paleta
    await p.evaluate(() => goHome()); await p.evaluate(async () => { await offline(); });
    await p.waitForFunction(() => S && S.phase === 'pick', null, { timeout: 15000 });
    await p.waitForSelector('#pk .cgh', { timeout: 10000 }); await p.evaluate(() => document.querySelector('#pk .cgh').click()); await p.waitForSelector('#pk .cgr:not([hidden])', { timeout: 10000 });
    // Etapa 2 · elección de club en la partida: 3 por fila en el celular y tocar un club lo elige
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('#pk .cgr')).gridTemplateColumns.split(' ').length == 3), 'elegir club en la partida: 3 recuadros por fila en el celular');
    ok(await p.evaluate(() => { const t = document.querySelector('#pk .cbx'), a = t.getBoundingClientRect(), c = t.querySelector('.cw').getBoundingClientRect(), n = t.querySelector('.cbn').getBoundingClientRect(); return Math.abs((c.top - a.top) - (a.bottom - n.bottom)) <= 3; }), 'recuadros de club: escudo y nombre centrados en alto');
    ok(await p.evaluate(() => { const h = document.createElement('div'), id = Object.keys(TM)[0], id2 = Object.keys(TM)[1]; h.innerHTML = clubGrid([{ t: 'x', ids: [id, id2] }], { key: 'tdt', occ: { [id]: 'ElProfe' }, dt: true, attr: () => '' }); const o = [...h.querySelectorAll('.cbo')].map(x => x.textContent); return o.length == 2 && o[0] == 'ElProfe' && o[1] == 'Libre'; }), 'grilla online: todos los recuadros reservan la línea del DT («Libre» si está libre)');
    ok(await p.evaluate(() => { const h = document.createElement('div'); h.innerHTML = pillSel('uv', 'Ver', [['a', 'Apertura'], ['y', 'Tabla anual']], 'a'); document.body.appendChild(h); const sl = h.querySelector('select[data-psel=uv]'); sl.value = 'y'; sl.dispatchEvent(new Event('change', { bubbles: true })); const r = UVV == 'y' && !!h.querySelector('label.ovsel'); UVV = null; h.remove(); return r; }), 'tabla: zonas y torneos en un menú desplegable de píldora');
    await p.evaluate(() => document.querySelector('#gear').click());
    ok(await p.evaluate(() => document.querySelectorAll('#gearm [data-gpal]').length == 6 && !!document.querySelector('#gearm [data-gpal=mio]')), 'el engranaje de la partida tiene la fila «Color», con la personalizada');
    // en el celular el menú de la partida es la barra de abajo: la pestaña activa lleva el acento de la paleta (texto y rayita de arriba)
    const acento = () => p.evaluate(() => { const b = document.querySelector('#gtop .pgb button.on'); return b ? [getComputedStyle(b).color, getComputedStyle(b, '::before').backgroundColor] : []; });
    const antes = await acento();
    await p.click('#gearm [data-gpal=celeste]'); await p.waitForFunction(() => { const b = document.querySelector('#gtop .pgb button.on'); return b && getComputedStyle(b).color == 'rgb(143, 211, 245)'; }, null, { timeout: 5000 }).catch(() => {});
    const despues = await acento();
    ok(await p.evaluate(() => document.documentElement.dataset.pal == 'celeste') && despues[0] == 'rgb(143, 211, 245)' && despues[1] == despues[0] && antes[0] != despues[0], 'desde la partida se cambia la paleta y la pestaña activa toma el acento (' + antes[0] + ' → ' + despues[0] + ')');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'barra-celeste.png') });
    // Etapa 2 · tocar un club lo elige; después, tabla con DG y «Próximos partidos» con el escudo junto al VS y el DT debajo
    await p.evaluate(() => { const g = document.querySelector('#gearm'); if (g) g.hidden = true; document.querySelector('#pk [data-p]').click(); });
    await p.waitForSelector('#pk [data-rvr]', { timeout: 10000 }); await p.click('#pk [data-rvr]');
    await p.waitForFunction(() => S && S.phase !== 'pick' && S.nf && document.querySelector('#tb .tbl'), null, { timeout: 20000 });
    const tb2 = await p.evaluate(() => { const ths = [...document.querySelectorAll('#tb .tbl th')].map(x => x.textContent), h = document.createElement('div'); h.innerHTML = nfHtml(S, S.me); const f = h.querySelector('.vx:not(.vxd)');
      return { dg: ths.includes('DG') && ths.indexOf('DG') == ths.indexOf('Pts') - 1 && ths[ths.length - 1] == 'Últ. 5', zona: !!document.querySelector('#tb .tbl tr[data-z]'), nf: !!f && f.children[1].classList.contains('cw') && (f.children[2].textContent == 'VS' || f.children[2].matches('.vxc') && f.children[2].firstElementChild.textContent == 'VS') /* en los clásicos, la etiqueta va debajo del VS */ && !!f.querySelector('.nm.l small') } });
    ok(tb2.dg && tb2.zona, 'tabla de la partida: columna DG antes de Pts y filas de zona con color');
    ok(tb2.nf, 'Próximos partidos: escudo pegado al VS y el DT debajo del nombre');
    ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
    await ctx.close();
    // PC: la misma interfaz, con la pizarra a todo el ancho y sin desplazamiento horizontal
    const pc = await browser.newContext({ viewport: { width: 1440, height: 900 } }), q = await pc.newPage();
    await q.goto(URL0); await q.evaluate(() => CSTORE.whenReady);
    ok(await q.evaluate(() => document.querySelector('#menu .bd').getBoundingClientRect().width >= 1380 && document.documentElement.scrollWidth <= innerWidth), 'en PC la pizarra ocupa todo el ancho, sin desplazamiento horizontal');
    // en PC las pestañas de la partida van arriba, con fondo del color de la paleta
    await q.evaluate(async () => { localStorage.pal = 'celeste'; }); await q.reload(); await q.evaluate(() => CSTORE.whenReady);
    await q.evaluate(async () => { await offline(); }); await q.waitForFunction(() => S && S.phase === 'pick', null, { timeout: 15000 });
    await q.waitForFunction(() => document.querySelector('#gtop .pgb button.on'), null, { timeout: 5000 }).catch(() => {});
    ok(await q.evaluate(() => { const b = document.querySelector('#gtop .pgb button.on'); return !!b && getComputedStyle(b).backgroundColor == 'rgb(79, 179, 232)'; }), 'en PC la pestaña activa de la partida toma el color de la paleta');
    await pc.close();
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
