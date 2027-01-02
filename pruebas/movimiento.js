// Prueba de las 13 animaciones (Playwright), en modo de prueba (sin base). Pedido del dueño (30/12): "button press, tab
// indicator, number counter, expanding cards, magnetic buttons, mouse spotlight, icon morphing, expanding buttons, slide
// direction, animated sorting, drag and drop, interruptible animations, animated undo: quiero que tenga todo esto".
// Mira que cada una se mueva donde corresponde y, sobre todo, que no cambie lo que la persona ve como dato: el número
// final está en el texto desde el primer momento, una ventana se cierra al instante, un turno arrastrado queda guardado
// en su horario nuevo y "Deshacer" lo vuelve atrás. Con "reducir movimiento", nada se mueve. Ver "Las 13 animaciones"
// en DESIGN.md; el código, en movimiento.js, movimiento.css, toque.js, sitio.js y admin.js.
// Uso: node pruebas/movimiento.js     (necesita Node y Playwright con Chromium)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
const CLAVE = 'bookea2026';
let fallas = 0, hechas = 0;
const ok = (c, m) => { hechas++; if (!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const centro = async (loc) => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const animando = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getAnimations().length).length, sel);

(async () => {
  const srv = http.createServer((req, res) => {
    const f = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, r));
  const URL_ = `http://localhost:${srv.address().port}`;
  const br = await chromium.launch();
  const contexto = async (w, h, config, extra = {}) => {
    const movil = w < 900;
    const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: movil, isMobile: movil, locale: 'es-AR', timezoneId: 'America/Argentina/Mendoza', ...extra });
    await ctx.route('**/config.js*', (r) => r.fulfill({ contentType: 'application/javascript', body: `window.BOOKEA_CONFIG = ${config};` }));
    await ctx.route(/^https:\/\/(maps|www)\.google\.com\//, (r) => r.fulfill({ contentType: 'text/html', body: '<title>Mapa</title>' }));
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    return { ctx, p, errs, movil };
  };
  try {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      // ---------- La página ----------
      {
        const { ctx, p, errs, movil } = await contexto(w, h, '{ ejemplos: true }');
        await p.goto(`${URL_}/?rubro=padel`); await p.waitForTimeout(1600);
        // 02 · el fondo del día elegido viaja; el botón es el mismo (no se rehízo)
        ok(await p.$eval('#r-dias', (g) => g.classList.contains('con-ind') && !!g.querySelector(':scope > .mov-ind')), `${w} página: los días tienen su indicador`);
        const boton = await p.$('#r-dias [data-i="3"]');
        const x0 = await p.$eval('#r-dias .mov-ind', (i) => getComputedStyle(i).translate);
        await boton.click(); await p.waitForTimeout(90);
        const xMedio = await p.$eval('#r-dias .mov-ind', (i) => getComputedStyle(i).translate);
        await p.waitForTimeout(600);
        const x1 = await p.$eval('#r-dias .mov-ind', (i) => getComputedStyle(i).translate);
        ok(x0 !== x1 && xMedio !== x1, `${w} página: el indicador viaja al día elegido (${x0} → ${xMedio} → ${x1})`);
        ok(await boton.evaluate((b) => b.isConnected && b.getAttribute('aria-pressed') === 'true'), `${w} página: el botón del día es el mismo y queda elegido`);
        // 01 · con el mouse, la foto de la tarjeta se hunde al apretarla
        if (!movil) {
          const foto = p.locator('#r-list .rcard__ph').first(), c = await centro(foto);
          await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.waitForTimeout(60);
          ok(await foto.evaluate((e) => e.getAnimations().length > 0), `${w} página: la foto se hunde al apretarla con el mouse`);
          await p.mouse.move(c.x, c.y - 400); await p.mouse.up(); await p.waitForTimeout(400);
        }
        // 10 · con un filtro, las tarjetas viajan a su lugar
        const franja = p.locator('[data-act="franja-h"]:not([aria-pressed="true"])').first();
        await franja.click(); await p.waitForTimeout(50);
        ok(await animando(p, '#r-list [data-k]') > 0, `${w} página: con un filtro, las tarjetas se ordenan con movimiento`);
        await p.waitForTimeout(600);
        // 09 · otro día: la lista entra del lado del día
        await p.click('#r-dias [data-i="1"]'); await p.waitForTimeout(40);
        ok(await p.$eval('#r-list', (e) => e.getAnimations().length > 0), `${w} página: otro día hace entrar la lista de costado`);
        await p.waitForTimeout(500);
        // 04 · la tarjeta se abre en su ficha
        await p.click('[data-act="reset-f"]').catch(() => {}); await p.waitForTimeout(300);
        await p.locator('#r-list .rcard__ph').first().click(); await p.waitForTimeout(800);
        ok(await p.$eval('.page:not([hidden])', (e) => e.dataset.page) === 'ficha', `${w} página: la tarjeta abre su ficha`);
        // 09 · el día de la ficha: los horarios entran del lado del día elegido
        await p.locator('#book .cupo').nth(1).click(); await p.waitForTimeout(500);
        ok(await p.$eval('#book .cupos', (g) => g.classList.contains('con-ind')), `${w} página: los días de la ficha tienen indicador`);
        await p.locator('#book .cupo').nth(3).click(); await p.waitForTimeout(40);
        ok(await p.$eval('#book-panel', (e) => e.getAnimations().length > 0), `${w} página: otro día de la ficha entra de costado`);
        await p.waitForTimeout(500);
        // 03 · la seña y el precio cuentan, con el valor final en el texto desde el principio
        await p.locator('#book .slot').first().click(); await p.waitForTimeout(60);
        const sena = await p.$eval('#ir-pagar [data-contar-k="ir-precio"]', (e) => ({ txt: e.textContent, valor: +e.dataset.contar, contando: e.classList.contains('contando') }));
        ok(sena.contando, `${w} página: el precio del aviso verde cuenta`);
        ok(sena.txt.replace(/\D/g, '') === String(sena.valor), `${w} página: mientras cuenta, el texto ya es el precio final (${sena.txt})`);
        await p.waitForTimeout(800);
        ok(!(await p.locator('#ir-pagar .contando').count()), `${w} página: la cuenta termina`);
        // 07 · Copiar → tilde; 12 · preguntas que se pueden interrumpir
        await p.goto(`${URL_}/#sumate`); await p.waitForTimeout(1200);
        await p.click('#como-funciona .copy'); await p.waitForTimeout(300);
        ok(await p.$eval('#como-funciona .copy', (b) => b.classList.contains('is-hecho') && /Copiado|Seleccionado/.test(b.textContent)), `${w} página: "Copiar" pasa a la tilde`);
        const faq = p.locator('.faq details').first();
        await faq.locator('summary').click(); await p.waitForTimeout(100);
        await faq.locator('summary').click(); await p.waitForTimeout(40);
        ok(await faq.evaluate((d) => d.dataset.estado === 'cerrado' && d.open && d.getAnimations().length > 0), `${w} página: una pregunta que se abre se puede cerrar a mitad de camino`);
        await p.waitForTimeout(600);
        ok(!(await faq.evaluate((d) => d.open)), `${w} página: y queda cerrada`);
        await p.locator('.faq details').nth(1).locator('summary').click(); await p.waitForTimeout(500);
        await p.locator('.faq details').nth(2).locator('summary').click(); await p.waitForTimeout(500);
        ok(await p.$$eval('.faq details', (ds) => ds.map((d) => (d.open ? 1 : 0)).join('')) === '00100', `${w} página: abrir una pregunta cierra la anterior`);
        // 06 · la luz del mouse en el bloque noche; 05 · el botón se acerca al mouse
        if (!movil) {
          const acomp = p.locator('.acomp'); await acomp.scrollIntoViewIfNeeded(); const c = await centro(acomp);
          await p.mouse.move(c.x, c.y); await p.mouse.move(c.x + 30, c.y + 10, { steps: 3 }); await p.waitForTimeout(100);
          ok(await acomp.evaluate((e) => e.classList.contains('mov-foco') && !!e.style.getPropertyValue('--fx')), `${w} página: el bloque noche se ilumina donde está el mouse`);
          const iman = p.locator('#form-sumate [data-iman]'); await iman.scrollIntoViewIfNeeded(); const b = await iman.boundingBox();
          await p.mouse.move(b.x + b.width - 4, b.y + b.height - 4, { steps: 4 }); await p.waitForTimeout(300);
          ok(await iman.evaluate((e) => !['none', '0px', '0px 0px'].includes(getComputedStyle(e).translate)), `${w} página: el botón principal se acerca al mouse`);
          await p.mouse.move(5, 5, { steps: 3 }); await p.waitForTimeout(700);
          ok(await iman.evaluate((e) => ['none', '0px', '0px 0px'].includes(getComputedStyle(e).translate)), `${w} página: y vuelve a su lugar al irse el mouse`);
        }
        // 07 · el ojo de la contraseña
        await p.goto(`${URL_}/#mis-turnos`); await p.waitForTimeout(1000);
        const ver = p.locator('[data-act="cu-ver"]');
        if (await ver.count()) {
          await ver.click();
          ok(await p.$eval('#cu-clave', (i) => i.type) === 'text' && (await ver.getAttribute('aria-label')) === 'Ocultar la contraseña' && !!(await ver.locator('svg').count()), `${w} página: el ojo muestra la contraseña`);
        }
        ok(!errs.length, `${w} página: sin errores (${errs.join(' | ')})`);
        await ctx.close();
      }

      // ---------- El panel ----------
      {
        const { ctx, p, errs, movil } = await contexto(w, h, '{}');
        const aviso = () => p.$eval('#aviso', (a) => a.textContent.replace(/\s+/g, ' ').trim());
        const etiqueta = (id) => p.evaluate((k) => { const b = document.querySelector(`[data-k="${k}"]`); return b ? b.getAttribute('aria-label') : ''; }, id);
        const entrar = async (email) => {
          await p.goto(`${URL_}/admin.html`); await p.fill('#i-email', email); await p.fill('#i-clave', CLAVE);
          await p.click('#f-ingresar button[type=submit]'); await p.waitForSelector('#panel:not([hidden])'); await p.waitForTimeout(3600);
        };
        await p.goto(`${URL_}/admin.html`); await p.fill('#i-clave', CLAVE); await p.click('[data-ver="i-clave"]');
        ok(await p.$eval('#i-clave', (i) => i.type) === 'text' && !!(await p.locator('[data-ver="i-clave"] svg').count()), `${w} panel: el ojo de "Entrar" muestra la contraseña`);
        await entrar('demo@example.com');
        ok(await p.$eval('.menu', (m) => m.classList.contains('con-ind') && !!m.querySelector(':scope > .mov-ind')), `${w} panel: el menú tiene su indicador`);
        // 09 · al cambiar de pestaña, la vista nueva entra del lado hacia el que se fue en el menú (compu: de abajo o de
        // arriba; celular: de la derecha o de la izquierda)
        const entra = async (vista) => {
          await p.click(`.menu__i[data-vista="${vista}"]`); await p.waitForTimeout(40);
          return p.$eval('#vista', (v) => {
            const a = v.getAnimations().find((x) => x.playState === 'running'); if (!a) return null;
            const m = String(a.effect.getKeyframes()[0].transform || '').match(/translate([XY])\((-?[\d.]+)px/);
            return m ? { eje: m[1], d: +m[2] } : null;
          });
        };
        await p.evaluate(() => { window.__cuenta = []; const mirar = () => { document.querySelectorAll('.mov-num.contando').forEach((e) => window.__cuenta.push(e.dataset.ver)); if (window.__cuenta.length < 400) requestAnimationFrame(mirar); }; requestAnimationFrame(mirar); });
        const ida = await entra('finanzas'); await p.waitForTimeout(500);
        const cuenta = await p.evaluate(() => window.__cuenta);
        ok(cuenta.length > 0 && !cuenta.some((x) => /-/.test(x)), `${w} panel: lo cobrado cuenta sin pasar por números negativos (${cuenta.length} cuadros${cuenta.find((x) => /-/.test(x)) ? ', vio ' + cuenta.find((x) => /-/.test(x)) : ''})`);
        ok(!!ida && ida.eje === (movil ? 'X' : 'Y') && ida.d > 0, `${w} panel: al ir a Finanzas, la vista entra desde ${movil ? 'la derecha' : 'abajo'} (${JSON.stringify(ida)})`);
        const vuelta = await entra('agenda'); await p.waitForTimeout(500);
        ok(!!vuelta && !!ida && vuelta.eje === ida.eje && vuelta.d < 0, `${w} panel: al volver a la Agenda, entra desde el otro lado (${JSON.stringify(vuelta)})`);
        await p.click('.menu__i[data-vista="agenda"]'); await p.waitForTimeout(40);
        ok(!(await p.$eval('#vista', (v) => v.getAnimations().length)), `${w} panel: tocar la pestaña en la que ya está no mueve nada`);
        if (movil) {
          await p.click('.menu__i[data-vista="negocio"]'); await p.waitForTimeout(40);
          ok(await p.$eval('#g-msg', (g) => getComputedStyle(g).visibility === 'hidden'), `${w} panel: mientras entra Mi negocio, "Se guarda solo" no viaja con la vista`);
          await p.waitForTimeout(600);
          ok(await p.$eval('#g-msg', (g) => getComputedStyle(g).visibility === 'visible'), `${w} panel: y aparece en su lugar al terminar`);
          await p.click('.menu__i[data-vista="agenda"]'); await p.waitForTimeout(600);
        }
        // 09 · otro día entra de costado; 03 · los libres cuentan
        let mueve = 0;
        for (let i = 0; i < 6 && !(mueve = await p.locator('[data-mueve]').count()); i++) { await p.click('[data-mover="1"]'); await p.waitForTimeout(450); }
        await p.click('[data-mover="1"]'); await p.waitForTimeout(40);
        ok(await p.$eval('.ag__main', (e) => e.getAnimations().length > 0), `${w} panel: el día siguiente entra de costado`);
        await p.waitForTimeout(500); await p.click('[data-mover="-1"]'); await p.waitForTimeout(600);
        mueve = await p.locator('[data-mueve]').count();
        ok(mueve > 0, `${w} panel: hay turnos cargados en el panel que se pueden mover (${mueve})`);
        ok(!(await p.locator('.slot--libre[data-mueve], [data-res][data-mueve].slot--jugada').count()), `${w} panel: los libres y los ya cobrados no se arrastran`);
        // 11 · arrastrar un turno a un horario libre (mouse, o dedo manteniendo apretado)
        const o = p.locator('[data-mueve]').first(), id = await o.getAttribute('data-res');
        await o.scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, 120)); await p.waitForTimeout(200);
        const iLib = await p.evaluate(() => {
          const o = document.querySelector('[data-mueve]').getBoundingClientRect(), libres = [...document.querySelectorAll('[data-libre]')];
          const dist = (e) => { const r = e.getBoundingClientRect(); return r.top < 60 || r.bottom > innerHeight - 90 || r.left < 0 || r.right > innerWidth ? 1e9 : Math.hypot(r.left - o.left, r.top - o.top); }; // entero en la pantalla: en el celular, la tercera cancha queda medio afuera
          let mejor = -1; libres.forEach((e, i) => { if (mejor < 0 || dist(e) < dist(libres[mejor])) mejor = i; }); return mejor;
        });
        const d = p.locator('[data-libre]').nth(iLib), dHora = +(await d.getAttribute('data-hora'));
        const hhmm = `${String(Math.floor(dHora / 60)).padStart(2, '0')}:${String(dHora % 60).padStart(2, '0')}`;
        const antes = await etiqueta(id), a = await centro(o), b = await centro(d);
        if (!movil) {
          await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(a.x + 10, a.y + 10, { steps: 3 }); await p.mouse.move(b.x, b.y, { steps: 12 }); await p.waitForTimeout(80);
          ok(await p.locator('.mov-copia-arrastre').count() === 1 && await p.locator('.mov-destino').count() === 1, `${w} panel: al arrastrar, una copia sigue al mouse y el horario libre se resalta`);
          await p.mouse.up();
        } else {
          const cdp = await ctx.newCDPSession(p);
          const toque = (type, pt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [{ x: pt.x, y: pt.y }] : [] });
          await toque('touchStart', a); await p.waitForTimeout(480);
          for (let k = 1; k <= 12; k++) { await toque('touchMove', { x: a.x + (b.x - a.x) * k / 12, y: a.y + (b.y - a.y) * k / 12 }); await p.waitForTimeout(16); }
          ok(await p.locator('.mov-copia-arrastre').count() === 1 && await p.locator('.mov-destino').count() === 1, `${w} panel: manteniendo apretado, el turno se arrastra con el dedo`);
          await toque('touchEnd');
        }
        await p.waitForTimeout(150);
        ok(!(await p.locator('#dlg[open]').count()) && !(await p.locator('.mov-copia-arrastre').count()), `${w} panel: al soltar no se abre el turno y la copia desaparece`);
        ok((await etiqueta(id)).includes(`de ${hhmm} a`), `${w} panel: el turno queda en su horario nuevo (${await etiqueta(id)})`);
        ok(/pasó a las/.test(await aviso()) && await p.locator('#aviso.con-deshacer .aviso__deshacer').count() === 1 && await p.locator('.aviso__barra').count() === 1, `${w} panel: el aviso ofrece "Deshacer" con su barra`);
        await p.click('.aviso__deshacer'); await p.waitForTimeout(500);
        ok((await etiqueta(id)) === antes && /volvió a las/.test(await aviso()), `${w} panel: "Deshacer" lo devuelve a su horario`);
        // un toque corto abre el turno (no arrastra); "Cambiar de horario" es la forma sin arrastrar
        if (movil) await p.locator(`[data-k="${id}"]`).tap(); else await p.locator(`[data-k="${id}"]`).click();
        await p.waitForTimeout(80);
        ok(await p.locator('#dlg[open]').count() === 1 && await p.$eval('#dlg', (x) => x.classList.contains('mov-abre') && x.getAnimations().length > 0), `${w} panel: el turno se abre creciendo desde donde se tocó`);
        await p.waitForTimeout(400);
        await p.click('[data-acc="mover"]'); await p.waitForTimeout(400);
        ok(await p.locator('.mover-aviso').count() === 1 && await p.locator('.slot--elegible').count() > 0, `${w} panel: "Cambiar de horario" marca los horarios libres`);
        await p.locator('.slot--elegible').first().click(); await p.waitForTimeout(300);
        ok(/pasó a las/.test(await aviso()) && (await etiqueta(id)) !== antes && !(await p.locator('.mover-aviso').count()), `${w} panel: con un toque en el libre, el turno se mueve`);
        await p.click('.aviso__deshacer'); await p.waitForTimeout(500);
        ok((await etiqueta(id)) === antes, `${w} panel: y "Deshacer" también lo devuelve`);
        // 08 · la ventana vuelve a lo que la abrió y se cierra al instante
        await p.locator(`[data-k="${id}"]`).click(); await p.waitForTimeout(450);
        await p.click('#dlg [data-cerrar]'); await p.waitForTimeout(40);
        ok(!(await p.locator('#dlg[open]').count()) && await p.locator('.mov-copia').count() === 1, `${w} panel: la ventana se cierra al instante y una copia vuelve al turno`);
        await p.waitForTimeout(450);
        ok(!(await p.locator('.mov-copia, .mov-fondo').count()), `${w} panel: la copia desaparece`);
        // 10 · Clientes: buscar ordena con movimiento; 03 · sus números cuentan
        await p.click('.menu__i[data-vista="clientes"]', { force: true }); await p.waitForTimeout(80);
        ok(await p.locator('.kpis .contando').count() > 0, `${w} panel: los números de Clientes cuentan`);
        const n = await p.$eval('.kpis [data-contar-k="cli-n"]', (e) => ({ txt: e.textContent, valor: e.dataset.contar }));
        ok(n.txt === n.valor, `${w} panel: mientras cuenta, el texto ya es el número final (${n.txt})`);
        await p.waitForTimeout(700);
        await p.fill('#c-q', 'a'); await p.waitForTimeout(40);
        ok(await animando(p, '#c-lista [data-k]') > 0, `${w} panel: al buscar, las filas se ordenan con movimiento`);
        // 07 · Copiar → tilde
        await p.click('.menu__i[data-vista="negocio"]', { force: true }); await p.waitForTimeout(800);
        await p.click('#g-copiar'); await p.waitForTimeout(300);
        ok(await p.$eval('#g-copiar', (b) => b.classList.contains('is-hecho') && b.textContent.includes('Copiado')), `${w} panel: "Copiar" pasa a la tilde`);
        // 05 · imán y 06 · luz, solo con mouse
        if (!movil) {
          await p.click('.menu__i[data-vista="agenda"]', { force: true }); await p.waitForTimeout(700);
          const nar = p.locator('.btn--naranja[data-nuevo]'), bb = await nar.boundingBox();
          await p.mouse.move(bb.x + bb.width - 3, bb.y + bb.height - 3, { steps: 4 }); await p.waitForTimeout(300);
          ok(await nar.evaluate((e) => !['none', '0px', '0px 0px'].includes(getComputedStyle(e).translate)), `${w} panel: "Cargar turno" se acerca al mouse`);
          const prox = p.locator('.prox1').first();
          if (await prox.count()) {
            const c = await centro(prox); await p.mouse.move(c.x, c.y, { steps: 3 }); await p.waitForTimeout(100);
            ok(await prox.evaluate((e) => e.classList.contains('mov-foco')), `${w} panel: el bloque noche se ilumina donde está el mouse`);
          }
        }
        // 13 · Alumnos: marcar una clase y deshacerlo
        await entrar('profe@example.com');
        await p.click('.menu__i[data-vista="alumnos"]', { force: true }); await p.waitForTimeout(900);
        const marca = p.locator('.alu-hoy [data-marca]').first();
        if (await marca.count()) {
          const aluId = await marca.getAttribute('data-alu-id'), saldo0 = await p.$eval(`#al-lista [data-k="${aluId}"] .alu-saldo`, (e) => e.textContent);
          await marca.click(); await p.waitForTimeout(500);
          ok(await p.locator('#aviso.con-deshacer').count() === 1, `${w} panel: marcar una clase ofrece "Deshacer"`);
          await p.click('.aviso__deshacer'); await p.waitForTimeout(700);
          ok(/quedó como estaba/.test(await aviso()) && (await p.$eval(`#al-lista [data-k="${aluId}"] .alu-saldo`, (e) => e.textContent)) === saldo0, `${w} panel: "Deshacer" deja las clases del alumno como estaban`);
        }
        await p.click('#al-filtro [data-filtro="deben"]'); await p.waitForTimeout(40);
        ok(await animando(p, '#al-lista [data-k]') > 0, `${w} panel: el filtro de alumnos ordena con movimiento`);
        ok(!errs.length, `${w} panel: sin errores (${errs.join(' | ')})`);
        await ctx.close();
      }
    }

    // ---------- Con "reducir movimiento": nada se mueve y todo sigue andando ----------
    {
      const { ctx, p, errs } = await contexto(1440, 900, '{ ejemplos: true }', { reducedMotion: 'reduce' });
      await p.goto(`${URL_}/?rubro=padel`); await p.waitForTimeout(1500);
      await p.click('#r-dias [data-i="2"]'); await p.waitForTimeout(40);
      ok(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length) === 0, 'reducir movimiento: cambiar de día no anima nada');
      await p.goto(`${URL_}/#sumate`); await p.waitForTimeout(1000);
      await p.locator('.faq details').first().locator('summary').click(); await p.waitForTimeout(40);
      ok(await p.locator('.faq details').first().evaluate((d) => d.open && !d.getAnimations().length), 'reducir movimiento: la pregunta se abre al instante');
      ok(!errs.length, `reducir movimiento: sin errores (${errs.join(' | ')})`);
      await ctx.close();
    }
    {
      const { ctx, p, errs } = await contexto(1440, 900, '{}', { reducedMotion: 'reduce' });
      await p.goto(`${URL_}/admin.html`); await p.fill('#i-email', 'demo@example.com'); await p.fill('#i-clave', CLAVE);
      await p.click('#f-ingresar button[type=submit]'); await p.waitForSelector('#panel:not([hidden])'); await p.waitForTimeout(1500);
      await p.click('.menu__i[data-vista="finanzas"]'); await p.waitForTimeout(40);
      ok(!(await p.$eval('#vista', (v) => v.getAnimations().length)) && await p.locator('.menu__i[data-vista="finanzas"][aria-current="page"]').count() === 1, 'reducir movimiento: cambiar de pestaña en el panel no mueve nada y cambia igual');
      ok(!errs.length, `reducir movimiento (panel): sin errores (${errs.join(' | ')})`);
      await ctx.close();
    }
  } catch (e) { ok(false, 'la prueba se cortó: ' + e.message.split('\n')[0]); }
  await br.close(); srv.close();
  console.log(`\n${hechas - fallas} de ${hechas} bien.`);
  process.exit(fallas ? 1 : 0);
})();
