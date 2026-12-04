// Prueba de los torneos en el modo de prueba (vista previa y copia sin internet): el torneo de ejemplo en el inicio y en
// la página del club, su página con las zonas y el cuadro, la inscripción, y el panel de prueba (que ve las parejas que
// se anotan en la página). La barbería de ejemplo no tiene torneos. Con la base: supabase/pruebas/e2e/torneos-e2e.js.
// Uso: node pruebas/torneos-sitio.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
let bien = 0, mal = 0;
const ok = (c, m) => { if (c) { bien++; console.log('OK   ', m); } else { mal++; console.log('FALLA', m); } };

(async () => {
  const srv = http.createServer((req, res) => {
    const f = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, r));
  const B = `http://localhost:${srv.address().port}`;
  const nav = await chromium.launch();
  const errs = [];
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const cel = w < 500;
    const ctx = await nav.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel, locale: 'es-AR', timezoneId: 'America/Argentina/Mendoza', reducedMotion: 'reduce' });
    await ctx.route('**/config.js*', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.BOOKEA_CONFIG = {};' }));
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(`${w}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && errs.push(`${w}: ${m.text()}`));

    // ---------- El panel de prueba: el club de ejemplo tiene "Torneos"; la barbería, no ----------
    await p.goto(B + '/admin.html'); await p.waitForTimeout(700);
    await p.fill('#i-email', 'barberia@example.com'); await p.fill('#i-clave', 'bookea2026'); await p.click('#f-ingresar button[type=submit]');
    await p.waitForSelector('#panel:not([hidden])'); await p.waitForFunction(() => !document.querySelector('.bienv'));
    ok(!(await p.isVisible('.menu__i[data-vista="torneos"]')), `${w} panel: un negocio de servicios no tiene Torneos`);
    await p.click('#salir'); await p.waitForSelector('#f-ingresar:not([hidden])');
    await p.fill('#i-email', 'demo@example.com'); await p.fill('#i-clave', 'bookea2026'); await p.click('#f-ingresar button[type=submit]');
    await p.waitForSelector('#panel:not([hidden])'); await p.waitForFunction(() => !document.querySelector('.bienv'));
    ok(await p.isVisible('.menu__i[data-vista="torneos"]'), `${w} panel: el club tiene Torneos en el menú`);
    await p.click('.menu__i[data-vista="torneos"]'); await p.waitForSelector('[data-tor-abrir]');
    await p.click('[data-tor-abrir]'); await p.waitForSelector('.tor-zonas');
    ok((await p.locator('.tor-zona').count()) === 3 && (await p.locator('.tor-ronda').count()) === 3, `${w} panel: el torneo de ejemplo con 3 zonas y su cuadro`);

    // ---------- La página: el inicio, el club y el torneo ----------
    await p.goto(B + '/index.html'); await p.waitForTimeout(2000);
    ok(await p.isVisible('#torneos-home') && /Torneo de Verano/.test(await p.textContent('#grid-torneos')), `${w} inicio: "Próximos torneos", debajo de los lugares de Deportes`);
    ok(await p.evaluate(() => { const d = document.querySelector('#destacados'), t = document.querySelector('#torneos-home'); return !!(d.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING); }), `${w} inicio: los torneos van después de los lugares`);
    await p.click('[data-act="sec"][data-k="servicios"]'); await p.waitForTimeout(400);
    ok(!(await p.isVisible('#torneos-home')), `${w} inicio: en Servicios no se muestran torneos`);
    await p.goto(B + '/index.html?pagina=losalamos'); await p.waitForSelector('.loc'); await p.waitForTimeout(600);
    ok(/Próximos torneos/.test(await p.textContent('#loc-torneos')) && (await p.locator('#loc-torneos .tcard-t').count()) === 1, `${w} página del club: "Próximos torneos" con su torneo`);
    await p.click('#loc-torneos .tcard-t'); await p.waitForSelector('.trn-zonas');
    ok(/Torneo de Verano/.test(await p.textContent('.trn__cab h1')) && (await p.locator('.trn-zona').count()) === 3, `${w} torneo: abre su página con las 3 zonas`);
    ok((await p.locator('.brk__col').count()) === 3 && /Pasa directo/.test(await p.textContent('.brk')), `${w} torneo: el cuadro (cuartos, semis y final) con los pases directos`);
    ok((await p.locator('.trn-zona').first().locator('tr.is-pasa').count()) === 2, `${w} torneo: en la zona terminada se marcan los dos que pasan`);
    // la 6ta, con la inscripción abierta
    await p.click('.trn__tabs [data-k="6ta"]'); await p.waitForSelector('#f-insc');
    const antes = await p.locator('.trn-pars li').count();
    await p.click('#f-insc button[type=submit]');
    ok(/jugador o la jugadora 1/.test(await p.textContent('#insc-err')), `${w} inscripción: vacía, avisa qué falta`);
    await p.fill('#f-insc [name=j1]', `Uno ${w}`); await p.fill('#f-insc [name=j2]', `Dos ${w}`); await p.fill('#f-insc [name=cel]', '261 555 0123');
    await p.click('#f-insc button[type=submit]'); await p.waitForSelector('.trn-ok');
    ok((await p.locator('.trn-pars li').count()) === antes + 1 && new RegExp(`Uno ${w}`).test(await p.textContent('.trn-pars')), `${w} inscripción: la pareja queda anotada y se ve en la lista`);
    await p.fill('#f-insc [name=j1]', `dos ${w}`); await p.fill('#f-insc [name=j2]', `UNO ${w}`); await p.fill('#f-insc [name=cel]', '261 555 0123');
    await p.click('#f-insc button[type=submit]'); await p.waitForSelector('#insc-err:not([hidden])');
    ok(/ya está anotada/.test(await p.textContent('#insc-err')), `${w} inscripción: la misma pareja no se anota dos veces`);
    // el panel de prueba ve a la pareja que se anotó en la página
    await p.goto(B + '/admin.html'); await p.waitForTimeout(700);
    await p.fill('#i-email', 'demo@example.com'); await p.fill('#i-clave', 'bookea2026'); await p.click('#f-ingresar button[type=submit]');
    await p.waitForSelector('#panel:not([hidden])'); await p.waitForFunction(() => !document.querySelector('.bienv'));
    await p.click('.menu__i[data-vista="torneos"]'); await p.waitForSelector('[data-tor-abrir]'); await p.click('[data-tor-abrir]');
    await p.click('[data-cat="6ta"]'); await p.waitForSelector('.tor-pars');
    ok(new RegExp(`Uno ${w}`).test(await p.textContent('.tor-pars')) && /Se anotó en bookea.ar/.test(await p.textContent('.tor-pars')), `${w} panel: ve la pareja que se anotó en la página`);
    await ctx.close();
  }
  ok(!errs.length, 'sin errores' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await nav.close(); srv.close();
  console.log(mal ? `\n${mal} FALLAS (${bien} bien)` : `\nTODO OK (${bien} comprobaciones)`);
  process.exit(mal ? 1 : 0);
})();
