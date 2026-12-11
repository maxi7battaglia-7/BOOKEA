// Prueba de punta a punta de un negocio con canchas de varios deportes (pedido del dueño, 11/12: "que deje elegir"):
// en Mi negocio cada cancha elige su deporte, la base lo guarda y lo da a la página, el negocio aparece en Pádel y en
// Fútbol, la ficha deja elegir "¿Qué querés jugar?" y su página dice cuántas canchas tiene de cada uno.
// Postgres local con las reglas de supabase/esquema.sql (puente.js). Uso: node supabase/pruebas/e2e/deportes-e2e.js
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const AQUI = __dirname, out = AQUI + '/capturas';
require('fs').mkdirSync(out, { recursive: true });
const B = 'http://localhost:8787';
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) process.exitCode = 1; };

(async () => {
  execFileSync('bash', [AQUI + '/base.sh']);
  const srv = spawn('node', [AQUI + '/puente.js'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r) => srv.stdout.once('data', r));
  const sql = async (q) => { const r = await (await fetch(B + '/api/sql', { method: 'POST', body: JSON.stringify({ sql: q }) })).json(); if (r.error) throw new Error(r.error.message); return JSON.parse(r.data || 'null'); };
  const nav = await chromium.launch();
  const nueva = async (w = 1440, h = 900) => {
    const ctx = await nav.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, isMobile: w < 500, locale: 'es-AR', timezoneId: 'America/Argentina/Mendoza' });
    await ctx.addInitScript({ path: AQUI + '/falso-supabase.js' });
    const p = await ctx.newPage();
    p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
    return p;
  };
  let pa = null, w = null;
  try {
    // ---------- Un club de pádel aprobado, con dos canchas ----------
    await sql(`insert into auth.users (email, raw_user_meta_data) values ('club@prueba.com', '{"nombre":"Lucas","negocio":"Uco Pádel","rubro":"Pádel"}')`);
    await sql(`update auth.users set clave = crypt('canchas2026', gen_salt('bf')), confirmado = true`);
    await sql(`update negocios set estado = 'aprobado', ciudad = 'Tunuyán', whatsapp = '2622 55 0000', ajustes = jsonb_build_object(
        'recursos', jsonb_build_array(jsonb_build_object('id', 'r1', 'nombre', 'Cancha 1', 'detalle', 'Blindex'),
                                      jsonb_build_object('id', 'r2', 'nombre', 'Cancha 2', 'detalle', 'Blindex')),
        'duracion', 60, 'franjas', jsonb_build_array(jsonb_build_object('desde', '09:00', 'hasta', '23:00', 'precio', 30000)), 'senaPct', 0, 'cancelarHoras', 6, 'devolverSena', true,
        'horario', (select jsonb_agg(jsonb_build_object('abre', '09:00', 'cierra', '23:00', 'cerrado', false)) from generate_series(0, 6)))`);
    const slug = await sql(`select to_json(slug) from negocios`);

    // ---------- En Mi negocio, una cancha nueva de fútbol ----------
    pa = await nueva();
    await pa.goto(B + '/admin.html'); await pa.waitForSelector('#f-ingresar:not([hidden])');
    await pa.fill('#i-email', 'club@prueba.com'); await pa.fill('#i-clave', 'canchas2026'); await pa.click('#f-ingresar button[type=submit]');
    await pa.waitForSelector('#panel:not([hidden])'); await pa.waitForFunction(() => !document.querySelector('.bienv'));
    await pa.click('.menu__i[data-vista="negocio"]'); await pa.waitForSelector('#g-recs .fila');
    ok(!(await pa.isVisible('#g-recs select.fila__dep')) && await pa.isVisible('#g-rec-dep'), 'panel: con un solo deporte, las canchas como siempre y "Canchas de otro deporte"');
    await pa.click('#g-rec-dep');
    const sel0 = await pa.$$eval('#g-recs select.fila__dep', (s) => s.filter((x) => x.offsetParent).map((x) => x.value));
    ok(sel0.length === 2 && sel0.every((v) => v === 'padel') && !(await pa.isVisible('#g-rec-dep')), 'panel: al tocarlo, cada cancha muestra su deporte (las de antes, pádel) ' + JSON.stringify(sel0));
    await pa.click('#g-rec-mas');
    await pa.fill('#g-recs .fila:last-child input >> nth=0', 'Cancha de fútbol');
    await pa.selectOption('#g-recs .fila:last-child select.fila__dep', 'futbol');
    await pa.fill('#g-recs .fila:last-child input >> nth=1', 'Fútbol 5 · sintético');
    const guardada = async () => (await sql(`select ajustes -> 'recursos' from negocios`)) || [];
    for (let i = 0; i < 40 && !(await guardada()).some((r) => r.deporte === 'futbol' && /sintético/.test(r.detalle)); i++) await pa.waitForTimeout(250);
    const recs = await guardada();
    ok(recs.length === 3 && recs[2].deporte === 'futbol' && recs[2].nombre === 'Cancha de fútbol' && !('deporte' in recs[0]) && !('deporte' in recs[1]),
      'en la base: la cancha nueva con deporte "futbol"; las de pádel, sin el campo (son las del negocio) ' + JSON.stringify(recs));
    await pa.screenshot({ path: `${out}/dep-panel-negocio.png`, fullPage: false });
    // con canchas de dos deportes, el deporte se ve de entrada
    await pa.click('.menu__i[data-vista="agenda"]'); await pa.click('.menu__i[data-vista="negocio"]'); await pa.waitForSelector('#g-recs .fila');
    ok(await pa.isVisible('#g-recs select.fila__dep') && !(await pa.isVisible('#g-rec-dep')), 'panel: con canchas de dos deportes, el deporte de cada una se ve de entrada');

    // la agenda dice de qué es cada cancha (sin repetir "Fútbol" si el detalle ya lo dice)
    await pa.click('.menu__i[data-vista="agenda"]'); await pa.waitForTimeout(800);
    const cab = await pa.evaluate(() => document.querySelector('#vista').textContent.replace(/\s+/g, ' '));
    ok(/Pádel · Blindex/.test(cab) && /Fútbol 5 · sintético/.test(cab) && !/Fútbol · Fútbol 5/.test(cab), 'panel: la agenda dice el deporte de cada cancha, sin repetirlo');

    // ---------- La base, sin cuenta ----------
    const pub = await (await fetch(B + '/rest/v1/rpc/lugares_publicos', { method: 'POST', body: '{}' })).json();
    const mio = (Array.isArray(pub) ? pub : []).find((x) => x.slug === slug);
    ok(mio && mio.recursos.map((r) => r.deporte).join() === ',,futbol', 'la base: lugares_publicos da el deporte de cada cancha ("" = el del negocio) ' + JSON.stringify(mio && mio.recursos));

    // ---------- La página ----------
    w = await nueva(390, 844);
    for (const [rubro, n] of [['futbol', 'Fútbol'], ['padel', 'Pádel']]) {
      await w.goto(B + `/index.html?rubro=${rubro}&zona=&dia=&franja=`); await w.waitForTimeout(2500);
      ok(/Uco Pádel/.test(await w.textContent('#page-resultados')), `página: el club aparece en los resultados de ${n}`);
    }
    await w.goto(B + `/${slug}/reservar`); await w.waitForSelector('.reserva__dep');
    const deps = await w.$$eval('.reserva__dep button', (b) => b.map((x) => [x.textContent.trim(), x.getAttribute('aria-pressed')]));
    ok(JSON.stringify(deps) === '[["Pádel","true"],["Fútbol","false"]]', 'ficha: "¿Qué querés jugar?" con Pádel (elegido) y Fútbol ' + JSON.stringify(deps));
    ok(/Deportes · Pádel/.test(await w.textContent('.ficha__head .eyebrow')), 'ficha: arranca en Pádel');
    await w.click('#book .cupos button >> nth=0'); await w.waitForTimeout(500);
    await w.locator('#book .slot:not([disabled]):not(.slot--u)').first().click(); await w.waitForSelector('#f-eleccion');
    const usP = await w.$$eval('#book .slot--u', (b) => b.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
    ok(usP.length === 2 && usP.every((u) => /Cancha [12]/.test(u)), 'ficha: en Pádel, se elige entre las dos canchas de pádel ' + JSON.stringify(usP));
    await w.screenshot({ path: `${out}/dep-ficha-padel.png`, fullPage: false });
    await w.click('.reserva__dep button:has-text("Fútbol")');
    await w.waitForFunction(() => /Deportes · Fútbol/.test(document.querySelector('.ficha__head .eyebrow').textContent));
    ok((await w.getAttribute('.reserva__dep button:has-text("Fútbol")', 'aria-pressed')) === 'true', 'ficha: al tocar Fútbol, queda elegido');
    ok(new URL(w.url()).pathname === `/${slug}/reservar`, 'ficha: la dirección sigue siendo la del club');
    // un horario libre: solo la cancha de fútbol
    ok(/1 cancha: Cancha de fútbol/.test(await w.textContent('#page-ficha')), 'ficha: "Sobre el lugar" en Fútbol: "1 cancha" (no "1 canchas")');
    const t = w.locator('#book .slot:not([disabled]):not(.slot--u)').first();
    if (await t.count()) {
      await t.click(); await w.waitForSelector('#ir-pagar:not([hidden])');
      const us = await w.$$eval('#book .slot--u', (b) => b.length), ir = (await w.textContent('#ir-pagar')).replace(/\s+/g, ' ');
      ok(!us && /Cancha de fútbol/.test(ir) && !/Cancha 1|Cancha 2/.test(ir), 'ficha: en Fútbol, el turno es en la cancha de fútbol (no hay canchas de pádel para elegir) «' + ir.trim() + '»');
    } else ok(false, 'ficha: no hay horarios libres en Fútbol para probar');
    await w.screenshot({ path: `${out}/dep-ficha-futbol.png`, fullPage: false });

    // la página del negocio: cuántas canchas tiene de cada deporte
    await w.goto(B + `/${slug}`); await w.waitForSelector('#page-local');
    await w.waitForTimeout(1500);
    const loc = await w.evaluate(() => document.querySelector('#page-local').textContent.replace(/\s+/g, ' '));
    ok(/3 canchas/.test(loc) && /2 de pádel y 1 de fútbol/.test(loc), 'página del negocio: "3 canchas" y "2 de pádel y 1 de fútbol"');
    ok(/^Pádel y Fútbol · Tunuyán$/.test((await w.textContent('.loc__rubro')).trim()), 'página del negocio: arriba, "Pádel y Fútbol · Tunuyán"');
    await w.screenshot({ path: `${out}/dep-local.png`, fullPage: true });

    const errs = [...pa.errs, ...w.errs].filter((e) => !/favicon|404/.test(e));
    ok(!errs.length, 'sin errores en el panel ni en la página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } catch (e) {
    console.log('FALLA ' + e.stack); process.exitCode = 1;
    for (const [n, x] of [['panel', pa], ['página', w]]) if (x) console.log(`  ${n}: aviso «${await x.textContent('#aviso, #toast').catch(() => '')}» errores: ${x.errs.join(' | ') || 'ninguno'}`);
  }
  finally { await nav.close(); srv.kill(); }
})();
