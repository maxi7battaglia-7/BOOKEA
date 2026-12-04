// Prueba de los negocios de servicios en el panel (Playwright), en modo de prueba (sin base), pedido del dueño 1/12:
// la barbería de ejemplo (barberia@example.com) tiene servicios con su duración y tres profesionales; el dueño ve todas
// las agendas y elige a quién mirar; Nahuel (nahuel@example.com) entra y ve solo la suya; cada turno dura lo que su
// servicio. Las canchas (demo@example.com) siguen como antes. En computadora y en celular.
// Lo mismo contra la base de verdad está en supabase/pruebas/e2e/nube-e2e.js ("Servicios y agenda propia").
// Uso: node pruebas/servicios.js     (necesita Node y Playwright con Chromium)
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
  const B = `http://localhost:${srv.address().port}/admin.html`;
  const br = await chromium.launch();
  try {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const movil = w < 900;
      const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: movil, isMobile: movil });
      await ctx.route('**/config.js*', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.BOOKEA_CONFIG = {};' }));
      const p = await ctx.newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
      const toca = (s) => (movil ? p.tap(s) : p.click(s));
      const entrar = async (email) => { await p.fill('#i-email', email); await p.fill('#i-clave', 'bookea2026'); await toca('#f-ingresar button[type="submit"]'); await p.waitForTimeout(3600); };
      const salirDe = async () => { await toca('#salir'); await p.waitForSelector('#f-ingresar:not([hidden])'); };
      const enPantalla = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
      await p.goto(B, { waitUntil: 'load' }); await p.waitForTimeout(500);
      ok(/barberia@example\.com/.test(await p.textContent('.caja__demo')), `${w}: la entrada de prueba dice cómo entrar a la barbería`);

      // ---------- El dueño de la barbería ----------
      await entrar('barberia@example.com');
      ok((await p.textContent('#vista h1')) === 'Agenda' && /libres|completo|cerrado/.test(await p.textContent('.vhead__frase')), `${w}: el dueño entra a la Agenda, con el tiempo libre del día`);
      // un día que abre (mañana o pasado; los domingos cierra)
      await toca('[data-mover="1"]'); await p.waitForTimeout(300);
      if (!(await p.$('.tl'))) { await toca('[data-mover="1"]'); await p.waitForTimeout(300); }
      const cols = await p.$$eval('.tl .dia__rec', (l) => l.map((x) => x.textContent));
      ok(JSON.stringify(cols) === '["Ruiz","Nahuel","Fede"]' && await p.isVisible('.ag-quien'), `${w}: el dueño ve la agenda de los tres profesionales y puede elegir a quién mirar (${cols.join()})`);
      // cada turno es tan alto como dura: uno de 45 minutos ocupa más que uno de 20
      const altos = await p.evaluate(() => {
        const alto = (sv) => { const b = [...document.querySelectorAll('.tl .tl__t[data-res]')].find((x) => (x.getAttribute('aria-label') || '').includes(`, ${sv}, con`)); return b ? b.getBoundingClientRect().height : 0; };
        return { cyb: alto('Corte y barba'), barba: alto('Barba') };
      });
      ok(altos.cyb > 0 && altos.barba > 0 && altos.cyb > altos.barba * 1.8, `${w}: un turno de corte y barba (45 min) es más alto que uno de barba (20 min) (${Math.round(altos.cyb)} y ${Math.round(altos.barba)} px)`);
      await toca('[data-ver-rec="p2"]'); await p.waitForTimeout(300);
      ok(JSON.stringify(await p.$$eval('.tl .dia__rec', (l) => l.map((x) => x.textContent))) === '["Nahuel"]' && (await p.getAttribute('[data-ver-rec="p2"]', 'aria-pressed')) === 'true',
        `${w}: el dueño elige a Nahuel y ve solo su agenda`);
      await toca('[data-modo="semana"]'); await p.waitForTimeout(300);
      ok(await p.isVisible('.sem--serv') && (await p.$$eval('.sem--serv tbody th', (l) => l.map((x) => x.textContent))).join() === 'Nahuel', `${w}: la semana, por profesional (con Nahuel elegido, su fila)`);
      await toca('[data-modo="dia"]'); await toca('[data-ver-rec=""]'); await p.waitForTimeout(300);
      // cargar un turno: con quién, el servicio (solo los que hace) y la hora
      await toca('[data-nuevo]'); await p.waitForSelector('#n-sv');
      await p.selectOption('#n-rec', 'p3');
      const svsFede = await p.$$eval('#n-sv option', (l) => l.map((o) => o.textContent));
      ok(svsFede.length === 2 && /^Corte · 30 min/.test(svsFede[0]) && /^Color · 1 h/.test(svsFede[1]), `${w}: Cargar turno: con Fede se ofrecen solo sus servicios (${svsFede.join(' | ')})`);
      await p.selectOption('#n-sv', 's4');
      // un día con lugar para un color de 1 h con Fede: los sábados (de 9 a 14) la agenda de muestra suele estar llena
      // (los viernes, "mañana" no tenía ninguno: 4/12) y los domingos cierra
      for (let i = 0; i < 6 && !(await p.$eval('#n-hora', (s) => s.value)); i++) {
        const sig = await p.$eval('#n-fecha', (x) => { const d = new Date(x.value + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); });
        await p.fill('#n-fecha', sig); await p.waitForTimeout(150);
      }
      const hora = await p.$eval('#n-hora', (s) => s.value);
      await p.fill('#n-cli', 'Prueba Color'); await toca('#f-nuevo button[type="submit"]'); await p.waitForTimeout(600);
      const nuevo = await p.evaluate(() => (JSON.parse(localStorage.getItem('bookea:panel:v1')).reservas.n2 || []).find((r) => r.cliente === 'Prueba Color'));
      ok(hora && nuevo && nuevo.recurso === 'p3' && nuevo.minutos === 60 && nuevo.servicio === 'Color' && nuevo.precio === 22000 && String(nuevo.hora) === hora,
        `${w}: el turno queda con Fede, dura lo que el servicio (60 min) y vale lo que el servicio`);
      // Mi negocio: servicios y profesionales
      await toca('.menu__i[data-vista="negocio"]'); await p.waitForSelector('#g-svs');
      ok((await p.locator('#g-svs .fila--sv').count()) === 4 && (await p.locator('#g-recs .fila--pro').count()) === 3 && !(await p.isVisible('#g-frs')),
        `${w}: Mi negocio muestra los servicios y los profesionales (sin precios por horario)`);
      const chipsNahuel = await p.$$eval('#g-recs .fila--pro:nth-child(2) .sv-chip input', (l) => l.map((i) => `${i.value}:${i.checked}`).join());
      ok(chipsNahuel === 's1:true,s2:true,s3:true,s4:false', `${w}: cada profesional, con los servicios que hace tildados (Nahuel: ${chipsNahuel})`);
      ok(await enPantalla(), `${w}: Mi negocio entra a lo ancho`);
      // un servicio sin precio no se guarda; con el precio, sí (y los profesionales lo reciben tildado)
      await toca('#g-sv-mas'); await p.fill('#g-svs .fila--sv:last-child input', 'Lavado');
      await p.waitForTimeout(1800);
      ok(/precio/.test(await p.textContent('#g-svs-err')) && await p.isVisible('#g-svs-err'), `${w}: un servicio nuevo sin precio avisa que le falta el precio`);
      await p.fill('#g-svs .fila--sv:last-child .pre input', '9000'); await p.waitForTimeout(2200);
      const lavado = await p.evaluate(() => { const n = JSON.parse(localStorage.getItem('bookea:panel:v1')).negocios.n2; return n.servicios.find((x) => x.nombre === 'Lavado'); });
      ok(lavado && lavado.precio === 9000 && lavado.min === 30, `${w}: con el precio, el servicio nuevo se guarda solo`);
      if (!movil) {
        await toca('.menu__i[data-vista="equipo"]'); await p.waitForSelector('.eqs');
        ok(/Su agenda: Nahuel/.test(await p.textContent('.eqs')), `${w}: Equipo muestra que Nahuel tiene su propia agenda`);
        await toca('[data-invitar]'); await p.waitForSelector('#f-invitar');
        ok(await p.isChecked('input[name="ag"][value="si"]') && await p.isVisible('#ag-rec'), `${w}: al sumar a alguien, viene elegido "Atiende clientes" con su agenda`);
        await p.fill('#iv-nombre', 'Fede López');
        ok((await p.inputValue('#ag-rec')) === 'p3', `${w}: si ya está en Profesionales, se elige su agenda por el nombre`);
        await p.keyboard.press('Escape');
      }
      ok(!errs.length, `${w}: sin errores en la consola (dueño) ${errs.join(' | ')}`);
      await salirDe();

      // ---------- Nahuel: solo su agenda ----------
      await entrar('nahuel@example.com');
      ok(/Tu agenda/.test(await p.textContent('#vista h1')) && /Nahuel/.test(await p.textContent('#vista h1')), `${w}: Nahuel entra a "Tu agenda"`);
      await toca('[data-mover="1"]'); await p.waitForTimeout(300);
      if (!(await p.$('.tl'))) { await toca('[data-mover="1"]'); await p.waitForTimeout(300); }
      ok(JSON.stringify(await p.$$eval('.tl .dia__rec', (l) => l.map((x) => x.textContent))) === '["Nahuel"]' && !(await p.isVisible('.ag-quien')), `${w}: Nahuel ve solo su columna, sin elegir a otros`);
      ok(!/con Fede|con Ruiz|Prueba Color/.test(await p.textContent('#vista')), `${w}: en su agenda no aparecen turnos de otros`);
      const menu = await p.$$eval('.menu__i', (bs) => bs.filter((b) => !b.hidden).map((b) => b.dataset.vista).join());
      ok(menu === 'agenda,clientes,cuenta', `${w}: Nahuel ve solo lo que le habilitaron (${menu})`);
      await toca('[data-nuevo]'); await p.waitForSelector('#n-sv');
      ok(!(await p.$('select#n-rec')) && /Nahuel/.test(await p.textContent('.nuevo__quien')) && (await p.locator('#n-sv option').count()) === 4, `${w}: Nahuel carga turnos solo en su agenda y con sus servicios (también el nuevo)`);
      await p.fill('#n-cli', 'De Nahuel'); await toca('#f-nuevo button[type="submit"]'); await p.waitForTimeout(600);
      const guardados = await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('bookea:panel:v1')).reservas.n2; return { suyo: l.find((r) => r.cliente === 'De Nahuel'), otros: l.filter((r) => r.recurso !== 'p2').length, color: l.some((r) => r.cliente === 'Prueba Color') }; });
      ok(guardados.suyo && guardados.suyo.recurso === 'p2' && guardados.otros > 50 && guardados.color, `${w}: su turno se guarda y los turnos de los demás siguen ahí (${guardados.otros})`);
      if (movil) { await toca('.menu__i[data-vista="cuenta"]'); await p.waitForTimeout(400); ok(/Su agenda: Nahuel/.test(await p.textContent('#vista')), `${w}: en Cuenta ve que tiene su propia agenda`); }
      ok(await enPantalla(), `${w}: la agenda propia entra a lo ancho`);
      ok(!errs.length, `${w}: sin errores en la consola (Nahuel) ${errs.join(' | ')}`);
      await salirDe();

      // ---------- Las canchas, como siempre ----------
      await entrar('demo@example.com');
      ok(await p.isVisible('.dia') && !(await p.isVisible('.tl')) && !(await p.isVisible('.ag-quien')), `${w}: un complejo de canchas sigue con su grilla por horario`);
      await toca('.menu__i[data-vista="negocio"]'); await p.waitForSelector('#g-frs');
      ok(await p.isVisible('#g-dur') && !(await p.isVisible('#g-svs')), `${w}: Mi negocio de canchas sigue con "Cada turno dura" y precios por horario`);
      ok(!errs.length, `${w}: sin errores en la consola (canchas) ${errs.join(' | ')}`);
      await ctx.close();
    }
  } catch (e) { fallas++; console.log('FALLA (excepción)', e.message); }
  await br.close(); srv.close();
  console.log(fallas ? `\n${fallas} FALLAS de ${hechas}` : `\nTODO OK (${hechas} comprobaciones)`);
  process.exit(fallas ? 1 : 0);
})();
