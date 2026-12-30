// Prueba de las clases de pádel (Playwright), en modo de prueba (sin base), pedido del dueño 21/12: "que aparezca en
// pádel y se puedan elegir clases" y, en el panel, "que pueda ver a cada alumno que tiene, cuántas clases le quedan,
// cuánto ha pagado, cuándo pagó… todo un seguimiento de los alumnos".
// - Página: en Pádel se elige Canchas o Clases (en el buscador y arriba de los resultados); la ficha de un profe deja
//   elegir la clase, el día, la hora y el profe.
// - Panel: el profe de ejemplo (profe@example.com) tiene la vista Alumnos: la lista con lo que le queda a cada uno,
//   lo que pagó y cuándo; carga un pago, una clase, suma un alumno y borra un movimiento. Lu (lu@example.com) ve solo
//   sus alumnos. Un club de canchas (demo@example.com) no tiene Alumnos.
// Lo mismo contra la base de verdad: supabase/pruebas/e2e/clases-e2e.js.
// Uso: node pruebas/clases.js     (necesita Node y Playwright con Chromium)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
let fallas = 0, hechas = 0;
const ok = (c, m) => { hechas++; if (!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
(async () => {
  const srv = http.createServer((req, res) => {
    const f = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, r));
  const RAIZ_URL = `http://localhost:${srv.address().port}`;
  const br = await chromium.launch();
  try {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const movil = w < 900;
      const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: movil, isMobile: movil });
      await ctx.route('**/config.js*', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.BOOKEA_CONFIG = {};' }));
      const p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
      const toca = (s) => (movil ? p.tap(s) : p.click(s));
      const enPantalla = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
      const pulsado = (s) => p.$$eval(s, (b) => b.filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => x.dataset.k).join());

      // ---------- La página: Pádel, Canchas | Clases ----------
      await p.goto(`${RAIZ_URL}/index.html`, { waitUntil: 'load' }); await p.waitForTimeout(2200);
      ok(await p.isVisible('#f-que-l') && (await p.$eval('#f-que', (s) => s.value)) === 'padel', `${w}: con Pádel, el buscador pregunta qué reservar y arranca en Canchas`);
      await toca('#f-rubros [data-k="futbol"]'); await p.waitForTimeout(300);
      ok(!(await p.isVisible('#f-que-l')), `${w}: con Fútbol no aparece Canchas | Clases`);
      await toca('#f-rubros [data-k="padel"]'); await p.waitForTimeout(300);
      await p.selectOption('#f-que', 'clases'); await p.waitForTimeout(300);
      ok((await pulsado('#f-rubros [data-k]')) === 'padel', `${w}: al elegir Clases, la foto de Pádel sigue elegida`);
      // Mañana, no hoy: de noche ya no quedan clases hoy y la prueba no puede depender de la hora a la que corre
      await toca('#f-dia'); await p.waitForTimeout(300); await toca('#f-cal [data-act="cal-dia"][data-i="1"]'); await p.waitForTimeout(300);
      if (await p.isVisible('#f-cal')) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
      await toca('#finder button[type="submit"]'); await p.waitForTimeout(900);
      ok((await p.textContent('#r-t')) === 'Clases de pádel' && (await pulsado('#r-que [data-k]')) === 'clases', `${w}: los resultados son de clases y arriba está elegido Clases`);
      const lugares = await p.$$eval('#r-list .rcard h3, #r-list h3', (l) => [...new Set(l.map((x) => x.textContent.trim()))]);
      ok(lugares.includes('Clases con Mati') && lugares.includes('Academia Pádel Uco') && !lugares.some((n) => /Club|Complejo/.test(n)), `${w}: en Clases aparecen solo los profes (${lugares.join(', ')})`);
      await toca('#r-que [data-k="padel"]'); await p.waitForTimeout(700);
      ok((await p.textContent('#r-t')) === 'Turnos de pádel' && (await pulsado('#r-que [data-k]')) === 'padel', `${w}: tocando Canchas vuelven los turnos de pádel`);
      const canchas = await p.$$eval('#r-list h3', (l) => l.map((x) => x.textContent.trim()));
      ok(!canchas.includes('Clases con Mati'), `${w}: en Canchas no aparecen los profes`);
      await toca('#r-que [data-k="clases"]'); await p.waitForTimeout(700);
      await toca('#r-rubros [data-k="futbol"]'); await p.waitForTimeout(600);
      ok(!(await p.isVisible('#r-que')), `${w}: en Fútbol no está Canchas | Clases arriba de los resultados`);
      await p.goto(`${RAIZ_URL}/index.html?rubro=clases&dia=1`, { waitUntil: 'load' }); await p.waitForTimeout(1800);
      ok((await p.textContent('#r-t')) === 'Clases de pádel', `${w}: el link ?rubro=clases abre las clases`);
      // la ficha de un profe
      await p.$$eval('#r-list [data-act="ficha"]', (b) => b.find((x) => (x.closest('article, li, .rcard') || x).textContent.includes('Clases con Mati')).click());
      await p.waitForTimeout(900);
      const svcs = await p.$$eval('#f-svc option', (l) => l.map((o) => o.textContent));
      ok(svcs.length === 3 && /^Clase individual/.test(svcs[0]) && /^Clase grupal/.test(svcs[2]), `${w}: la ficha ofrece las clases (${svcs.join(' | ')})`);
      ok(/por clase/.test(await p.textContent('.ficha__desde')), `${w}: el precio dice "por clase"`);
      // un horario con los dos profes libres (en Clases con Mati, "2 libres")
      const slot = (await p.$$('.ficha .slot:not(.slot--u):not([disabled])')).length ? await p.evaluateHandle(() => [...document.querySelectorAll('.ficha .slot:not(.slot--u):not([disabled])')].find((b) => /2 libres/.test(b.textContent)) || document.querySelector('.ficha .slot:not(.slot--u):not([disabled])')).then((x) => x.asElement()) : null;
      ok(!!slot, `${w}: hay horarios libres para una clase`);
      if (slot) {
        await slot.scrollIntoViewIfNeeded(); await slot.click(); await p.waitForTimeout(600);
        const quien = await p.$$eval('.ficha [data-act="f-unit"] b', (l) => l.map((x) => x.textContent.trim()));
        ok(quien.length >= 1 && quien.every((n) => ['Mati', 'Lu'].includes(n)), `${w}: al elegir la hora pregunta con qué profe (${quien.join(', ')})`);
      }
      ok(await enPantalla(), `${w}: la página de clases entra en la pantalla`);

      // ---------- El panel del profe ----------
      await p.goto(`${RAIZ_URL}/admin.html`, { waitUntil: 'load' }); await p.waitForTimeout(500);
      ok(/profe@example\.com/.test(await p.textContent('.caja__demo')), `${w}: la entrada de prueba dice cómo entrar como profe`);
      const entrar = async (email) => { await p.fill('#i-email', email); await p.fill('#i-clave', 'bookea2026'); await toca('#f-ingresar button[type="submit"]'); await p.waitForTimeout(3600); };
      const salir = async () => { await toca('#salir'); await p.waitForSelector('#f-ingresar:not([hidden])'); };
      await entrar('profe@example.com');
      ok(await p.isVisible('.menu__i[data-vista="alumnos"]'), `${w}: el profe ve Alumnos en el menú`);
      // Para un profe son clases, no turnos (pedido del dueño, 30/12): ningún "turno" en lo que se ve, en ninguna vista
      const conTurno = async () => {
        const visto = [];
        for (const v of ['agenda', 'finanzas', 'clientes', 'negocio', 'equipo']) {
          await toca(`.menu__i[data-vista="${v}"]`); await p.waitForTimeout(600);
          visto.push(...await p.$eval('#panel', (el) => [...(el.innerText.match(/[^\n]*turno[^\n]*/gi) || []),
            ...[...el.querySelectorAll('[aria-label], [placeholder], [title]')].flatMap((x) => ['aria-label', 'placeholder', 'title'].map((a) => x.getAttribute(a) || '')).filter((t) => /turno/i.test(t))]));
        }
        return visto;
      };
      const quedan = await conTurno();
      ok(quedan.length === 0, `${w}: el panel del profe dice "clase", nunca "turno"${quedan.length ? ' (' + quedan.slice(0, 4).join(' | ') + ')' : ''}`);
      await toca('.menu__i[data-vista="clientes"]'); await p.waitForTimeout(500);
      const cifras = await p.$$eval('.kpis .kpi__k', (l) => l.map((x) => x.textContent.trim()));
      ok(/^Clientes\s*Nuevos clientes\s*Clases totales$/.test(cifras.join(' ')), `${w}: en Clientes, el profe ve solo Clientes, Nuevos clientes y Clases totales (${cifras.join(' · ')})`);
      // la agenda de la semana: cada clase con su hora y el alumno (23/12)
      await toca('.menu__i[data-vista="agenda"]'); await p.waitForTimeout(500);
      await toca('[data-modo="semana"]'); await p.waitForTimeout(500);
      const sem = await p.$$eval('.semc__d', (l) => l.map((d) => [...d.querySelectorAll('.semc__t')].map((b) => b.querySelector('.semc__hora').textContent + ' ' + b.querySelector('b').textContent)));
      ok(sem.length === 7 && sem.flat().length > 0 && sem.flat().every((t) => /^\d\d:\d\d · (Mati|Lu) \S+/.test(t)), `${w}: la semana del profe lista cada clase con la hora, el profe y el alumno (${sem.flat().length} clases, ej. ${sem.flat()[0]})`);
      await toca('.semc__t >> nth=0'); await p.waitForTimeout(400);
      ok(await p.isVisible('.dlg'), `${w}: tocando una clase de la semana se abre el turno`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await toca('.semc__h >> nth=0'); await p.waitForTimeout(400);
      ok((await p.getAttribute('[data-modo="dia"]', 'aria-pressed')) === 'true' && !(await p.$('.semc')), `${w}: tocando el día se ve ese día entero`);
      await toca('.menu__i[data-vista="alumnos"]'); await p.waitForTimeout(700);
      ok((await p.textContent('#vista h1')) === 'Alumnos' && await p.isVisible('.card.alu-hoy'), `${w}: Alumnos abre con el bloque de las clases de hoy`);
      const filas = await p.$$eval('#al-lista .alu', (l) => l.map((x) => ({ n: x.querySelector('.alu__n b').textContent, s: x.querySelector('.alu-saldo').textContent, pago: x.querySelector('.alu__pago').textContent })));
      ok(filas.length === 11, `${w}: el profe ve a sus 11 alumnos (${filas.length})`);
      ok(filas.every((f) => /^(Le quedan? \d+|Debe \d+ clases?|Sin clases)$/.test(f.s)), `${w}: cada alumno dice cuántas clases le quedan o cuántas debe`);
      ok(filas.every((f) => /\$\s?[\d.]+Pagó el \d{1,2}\/\d{1,2}/.test(f.pago)), `${w}: cada alumno dice cuánto pagó y cuándo`);
      const asisT = await p.$$eval('#al-lista .alu__asis', (l) => l.map((x) => x.textContent));
      ok(asisT.length === 11 && asisT.every((t) => /^(Fue (1 vez|\d+ veces)|Todavía no vino)(No faltó nunca|Faltó (1 vez|\d+ veces)(, con aviso| sin avisar| · avisó \d+))$/.test(t)), `${w}: cada alumno dice cuántas veces fue y cuántas faltó (ej. ${asisT[1]})`);
      ok(asisT.some((t) => /Faltó/.test(t)), `${w}: se ve quién faltó`);
      // los últimos pagos: quién pagó, cuándo y cuánto
      const pgs = await p.$$eval('#ap-lista .alu-pg', (l) => l.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
      ok(pgs.length === 8 && pgs.every((t) => /^\S+ \d{1,2}\/\d{1,2} .+ \$\s?[\d.]+$/.test(t)), `${w}: "Últimos pagos" muestra los 8 más nuevos con el día y el monto (ej. ${pgs[0]})`);
      await toca('#ap-mas'); await p.waitForTimeout(300);
      ok((await p.$$eval('#ap-lista .alu-pg', (l) => l.length)) > 8, `${w}: "Ver más pagos" suma los anteriores`);
      const quienPago = await p.$eval('#ap-lista .alu-pg', (b) => b.querySelector('.alu-pg__n b').textContent);
      await toca('#ap-lista .alu-pg >> nth=0'); await p.waitForTimeout(400);
      ok(await p.isVisible('.dlg') && (await p.textContent('.dlg h2, .dlg h1, .dlg')).includes(quienPago), `${w}: tocando un pago se abre la ficha de ${quienPago}`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      const deben = filas.filter((f) => /^Debe/.test(f.s)).length;
      await toca('#al-filtro [data-filtro="deben"]'); await p.waitForTimeout(300);
      ok((await p.$$eval('#al-lista .alu', (l) => l.length)) === deben && deben > 0, `${w}: el filtro Deben muestra a los ${deben} que deben clases`);
      await toca('#al-filtro [data-filtro="todos"]'); await p.waitForTimeout(300);
      await p.fill('#al-q', 'agus'); await p.waitForTimeout(300);
      ok(JSON.stringify(await p.$$eval('#al-lista .alu__n b', (l) => l.map((x) => x.textContent))) === '["Agus Molina"]', `${w}: el buscador encuentra a Agus`);
      await p.fill('#al-q', ''); await p.waitForTimeout(300);

      // la ficha de Agus: pagar y que le queden clases
      const fila = (n) => p.$$eval('#al-lista .alu', (l, n) => { const x = l.find((y) => y.querySelector('.alu__n b').textContent === n); return x ? x.querySelector('.alu-saldo').textContent : ''; }, n);
      const asis = (n) => p.$$eval('#al-lista .alu', (l, n) => { const x = l.find((y) => y.querySelector('.alu__n b').textContent === n).querySelector('.alu__asis').textContent;
        const num = (re) => { const m = x.match(re); return m ? (m[1] === '1 vez' ? 1 : parseInt(m[1], 10)) : 0; };
        return { fue: num(/Fue (1 vez|\d+)/), falto: num(/Faltó (1 vez|\d+)/) }; }, n);
      const asis0 = await asis('Agus Molina');
      const antes = await fila('Agus Molina');
      await p.$$eval('#al-lista .alu__b', (l) => l.find((x) => x.textContent.includes('Agus Molina')).click()); await p.waitForTimeout(400);
      ok(await p.isVisible('.dlg [data-f="cobrar"]') && /Pagó en total/.test(await p.textContent('.dlg')), `${w}: la ficha de Agus muestra lo que pagó (${antes})`);
      await toca('.dlg [data-f="cobrar"]'); await p.waitForSelector('#f-pago');
      await toca('[data-cant="8"]');
      ok((await p.$eval('#p-monto', (x) => x.value)) === String(8 * 22000), `${w}: al elegir 8 clases, el monto se completa solo (${await p.$eval('#p-monto', (x) => x.value)})`);
      await toca('#f-pago button[type="submit"]'); await p.waitForTimeout(600);
      const debia = +(antes.match(/Debe (\d+)/) || [0, 0])[1], quedaba = +(antes.match(/quedan? (\d+)/) || [0, 0])[1];
      const esperado = quedaba - debia + 8;
      const despues = await fila('Agus Molina');
      ok(despues === `Le quedan ${esperado}`, `${w}: después de pagar 8 clases, a Agus le quedan ${esperado} (${despues})`);
      const guardado = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('bookea:panel:v1')); return ((d.alumnoMovs || {}).n3 || []).filter((m) => m.tipo === 'pago' && m.clases === 8 && m.monto === 176000).length; });
      ok(guardado === 1, `${w}: el pago quedó guardado`);
      // cargar una clase a la que faltó avisando: no se descuenta
      await toca('.dlg [data-f="clase"]'); await p.waitForSelector('#f-clase');
      await toca('[data-estado="aviso"]'); await toca('#f-clase button[type="submit"]'); await p.waitForTimeout(600);
      ok((await fila('Agus Molina')) === `Le quedan ${esperado}`, `${w}: una clase en la que avisó que no venía no se descuenta`);
      const asis1 = await asis('Agus Molina');
      ok(asis1.falto === asis0.falto + 1 && asis1.fue === asis0.fue, `${w}: la clase en que avisó suma una falta (faltó ${asis0.falto} → ${asis1.falto})`);
      ok(/avis/.test(await p.$eval('.dlg', (d) => [...d.querySelectorAll('.alu-f__datos div')].find((x) => /Faltó/.test(x.textContent)).textContent)), `${w}: la ficha dice que avisó`);
      await toca('.dlg [data-f="clase"]'); await p.waitForSelector('#f-clase');
      await toca('[data-estado="vino"]'); await toca('#f-clase button[type="submit"]'); await p.waitForTimeout(600);
      ok((await fila('Agus Molina')) === `Le quedan ${esperado - 1}`, `${w}: una clase a la que vino se descuenta (${await fila('Agus Molina')})`);
      ok((await asis('Agus Molina')).fue === asis0.fue + 1, `${w}: la clase a la que vino suma una vez que fue`);
      // borrar ese movimiento (el más reciente queda primero)
      await toca('.dlg [data-borrar-mov]'); await p.waitForSelector('.dlg [data-si]');
      await toca('.dlg [data-si]'); await p.waitForTimeout(600);
      ok((await fila('Agus Molina')) === `Le quedan ${esperado}`, `${w}: al borrar una clase, vuelve a quedarle la que se había descontado`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);

      // marcar desde el bloque de hoy, si hay clases hoy
      const hoyBtn = await p.$('.alu-hoy [data-marca="vino"]');
      if (hoyBtn) {
        await hoyBtn.click(); await p.waitForTimeout(500);
        ok((await p.getAttribute('.alu-hoy [data-marca="vino"] >> nth=0', 'aria-pressed')) === 'true', `${w}: en las clases de hoy se marca "Vino" con un toque`);
        await p.click('.alu-hoy [data-marca="vino"] >> nth=0'); await p.waitForTimeout(500);
        ok((await p.getAttribute('.alu-hoy [data-marca="vino"] >> nth=0', 'aria-pressed')) === 'false', `${w}: tocándolo de nuevo se desmarca`);
      } else ok(/clases|no hay/i.test(await p.textContent('.card.alu-hoy')), `${w}: hoy no hay clases y el bloque dice cuándo es la próxima`);

      // sumar un alumno con su horario
      await toca('.vhead [data-alu-nuevo]'); await p.waitForSelector('#f-alu');
      await p.fill('#a-nom', 'Prueba Alumna'); await p.fill('#a-cel', '2622 000000'); await p.fill('#a-niv', '7ma');
      await p.check('#a-hs [data-hr] input[value="2"]');
      await toca('#f-alu button[type="submit"]'); await p.waitForTimeout(600);
      const nueva = await p.evaluate(() => ((JSON.parse(localStorage.getItem('bookea:panel:v1')).alumnos || {}).n3 || []).find((a) => a.nombre === 'Prueba Alumna'));
      ok(!!nueva && nueva.horario.length === 1 && nueva.horario[0].dia === 2, `${w}: se suma una alumna con su horario fijo`);
      ok(/Todavía no pagó|Sin clases/.test(await p.textContent('.dlg')), `${w}: la alumna nueva arranca sin clases pagas`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      ok(await enPantalla() && errs.length === 0, `${w}: Alumnos entra en la pantalla y sin errores${errs.length ? ' (' + errs.join(' | ') + ')' : ''}`);
      await salir();

      // ---------- Lu ve solo a sus alumnos ----------
      await entrar('lu@example.com');
      await toca('.menu__i[data-vista="alumnos"]'); await p.waitForTimeout(700);
      const deLu = await p.$$eval('#al-lista .alu__n b', (l) => l.map((x) => x.textContent).sort());
      ok(JSON.stringify(deLu) === '["Agus Molina","Caro Díaz","Emi Castro"]', `${w}: Lu ve solo a sus alumnos (${deLu.join(', ')})`);
      ok(!(await p.$('#al-rec')), `${w}: Lu no elige profe: ve solo lo suyo`);
      await salir();

      // ---------- Un club de canchas no tiene Alumnos ----------
      await entrar('demo@example.com');
      ok(await p.$eval('.menu__i[data-vista="alumnos"]', (b) => b.hidden), `${w}: un club de canchas no tiene Alumnos en el menú`);
      const deCanchas = await conTurno();
      ok(deCanchas.some((t) => /Cargar turno/.test(t)) && deCanchas.some((t) => /Con turno fijo/.test(t)) && !(await p.textContent('#panel')).match(/Cargar clase|clase fija/i), `${w}: un club de canchas sigue diciendo "turno" (${deCanchas.length} textos)`);
      await salir();
      ok(errs.length === 0, `${w}: sin errores en la consola${errs.length ? ' (' + errs.join(' | ') + ')' : ''}`);
      await ctx.close();
    }
  } catch (e) { fallas++; console.log('FALLA ' + (e.stack || e)); }
  await br.close(); srv.close();
  console.log(`\n${hechas - fallas} de ${hechas} bien.`);
  process.exit(fallas ? 1 : 0);
})();
