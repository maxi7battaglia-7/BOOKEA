// Capturas del lado del cliente para las guías de dueños (marca/guia): "Los Álamos Pádel" cargado como negocio de verdad
// en el Postgres local (supabase/pruebas/e2e: base.sh + puente.js, con el Mercado Pago de juguete), con los mismos datos
// que el negocio de ejemplo del panel. Su página, la reserva, el pago de la seña, Mis turnos y la franja de Mercado Pago.
// Las fotos de su página son las de pádel del dueño de Bookea (assets/p-*.webp), servidas como si fueran de Storage.
// Con "servicios" (la guía para negocios de servicios), el negocio es "Barbería Don Ruiz" (los mismos datos que el panel
// de ejemplo en ese perfil) y su página usa las fotos de barbería del sitio (Wikimedia Commons, con créditos en la guía).
// Con "instagram", las pantallas del celular en alta (×3) para los carruseles de Instagram (marca/instagram), en capturas-instagram/.
// Uso: node marca/guia/capturas-frente.js [servicios|instagram]
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const SERV = process.argv[2] === 'servicios', IG = process.argv[2] === 'instagram';
const RAIZ = path.resolve(__dirname, '../..'), E2E = path.join(RAIZ, 'supabase/pruebas/e2e'), OUT = path.join(__dirname, SERV ? 'capturas-servicios' : IG ? 'capturas-instagram' : 'capturas');
fs.mkdirSync(OUT, { recursive: true });
// Cada perfil: el negocio, su página, los turnos ya tomados mañana (minutos desde las 00:00) y los horarios que se tocan
const PERFIL = SERV ? {
  nombre: 'Barbería Don Ruiz', rubro: 'Barbería', slug: 'donruiz', direccion: 'Belgrano 270', whatsapp: '2622 55 4321',
  descripcion: 'Cortes clásicos y modernos, barba con toalla caliente y perfilado. Tres sillones, café y la música de siempre.',
  recursos: [['r1', 'Lucas', 'Corte y barba'], ['r2', 'Mati', 'Corte'], ['r3', 'Sofi', 'Color y corte']], duracion: 45,
  horario: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ abre: '10:00', cierra: '21:00', cerrado: d === 0 })),
  franjas: [['10:00', '17:00', 18000], ['17:00', '21:00', 20000]], senaPct: 20, cancelarHoras: 3,
  pagina: (foto) => ({
    frase: 'Cortes clásicos y modernos en el centro de Tunuyán, de lunes a sábado.',
    historia: 'La barbería empezó con un sillón y una radio. Hoy son tres sillones, café para el que espera y los mismos clientes de siempre, que vuelven cada tres semanas.',
    portada: foto('m-barbero'), galeria: [foto('m-barberia-peine'), foto('r-barberia'), foto('m-barbero')],
    tarjetas: { lugar: [foto('r-barberia')], serv: [foto('m-barberia-peine')], ubi: [foto('m-barbero')] },
    instagram: 'barberiadonruiz', servicios: ['wifi', 'mate', 'aire', 'tv', 'qr'],
  }),
  tomados: [['r1', 1050, 'Agus M.'], ['r2', 1050, 'Vale T.'], ['r1', 1095, 'Ana K.'], ['r3', 1140, 'Fede C.'], ['r2', 1140, 'Lucas F.'], ['r3', 915, 'Cami R.']],
  horaCompu: '18:15', horaCelu: '19:00',
} : {
  nombre: 'Los Álamos Pádel', rubro: 'Pádel', slug: 'losalamos', direccion: 'Av. San Martín 1450', whatsapp: '2622 55 1234',
  descripcion: 'Tres canchas de pádel: dos de blindex y una techada para los días de lluvia. Vestuarios con duchas, estacionamiento y buffet.',
  recursos: [['r1', 'Cancha 1', 'Blindex'], ['r2', 'Cancha 2', 'Blindex'], ['r3', 'Cancha 3', 'Techada']], duracion: 90,
  horario: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ abre: d === 0 ? '10:30' : '09:00', cierra: '00:30', cerrado: false })),
  franjas: [['09:00', '17:00', 24000], ['17:00', '20:00', 28000], ['20:00', '00:30', 34000]], senaPct: 25, cancelarHoras: 6,
  pagina: (foto) => ({
    frase: 'Tres canchas de pádel en el centro de Tunuyán, todos los días hasta las 00:30.',
    historia: 'Empezamos con una cancha y un par de paletas prestadas. Hoy son tres, dos de blindex y una techada para los días de lluvia, y un buffet donde se queda a charlar después del partido.',
    portada: foto('p-saque'), galeria: [foto('p-reves'), foto('p-salto'), foto('p-espera'), foto('m-padel-canchas')],
    tarjetas: { lugar: [foto('p-reves')], serv: [foto('m-paletas')], ubi: [foto('m-padel-canchas')] },
    instagram: 'losalamospadel', servicios: ['vest', 'duchas', 'est', 'palas', 'buf', 'led'],
  }),
  tomados: [['r1', 1080, 'Agus M.'], ['r2', 1080, 'Vale T.'], ['r1', 1170, 'Ana K.'], ['r3', 1260, 'Fede C.'], ['r2', 1260, 'Lucas F.'], ['r3', 900, 'Cami R.']],
  horaCompu: '19:30', horaCelu: '21:00',
};
const q = (x) => "'" + String(x).replace(/'/g, "''") + "'";
const B = 'http://localhost:8787';
const sql = async (q) => { const r = await (await fetch(`${B}/api/sql`, { method: 'POST', body: JSON.stringify({ sql: q }) })).json(); if (r.error) throw new Error(r.error.message); return JSON.parse(r.data || 'null'); };
const mp = async (ruta = '', cuerpo) => (await fetch(`${B}/api/mp${ruta}`, cuerpo ? { method: 'POST', body: JSON.stringify(cuerpo) } : {})).json();
const fn = async (ruta, token, cuerpo) => (await fetch(`${B}/functions/v1/mp/${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: 'x', authorization: `Bearer ${token}` }, body: JSON.stringify(cuerpo || {}) })).json();
const ir = async (u) => (await fetch(u, { redirect: 'manual' })).headers.get('location') || '';

(async () => {
  execFileSync('bash', [E2E + '/base.sh']);
  const srv = spawn('node', [E2E + '/puente.js'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r) => srv.stdout.once('data', r));
  const { chromium } = require('playwright');
  const nav = await chromium.launch();
  try {
    // ---------- El negocio (los mismos datos que el de ejemplo del panel) y una clienta ----------
    await sql(`insert into auth.users (email, raw_user_meta_data) values
      ('martin@ejemplo.com', ${q(JSON.stringify({ nombre: 'Martín', negocio: PERFIL.nombre, rubro: PERFIL.rubro }))}),
      ('juli@ejemplo.com', '{"nombre":"Juli Paz","celular":"261 555 0199","cliente":true}')`);
    const dueno = await sql(`select to_json(id) from auth.users where email = 'martin@ejemplo.com'`);
    const neg = await sql(`select to_json(id) from negocios where email_dueno = 'martin@ejemplo.com'`);
    const foto = (f) => `${B}/storage/v1/object/public/negocios/${neg}/${f}.webp`;
    const pagina = PERFIL.pagina(foto);
    await sql(`update negocios set estado = 'aprobado', slug = ${q(PERFIL.slug)}, ciudad = 'Tunuyán', direccion = ${q(PERFIL.direccion)},
      whatsapp = ${q(PERFIL.whatsapp)}, descripcion = ${q(PERFIL.descripcion)}, pagina = ${q(JSON.stringify(pagina))}::jsonb,
      ajustes = ${q(JSON.stringify({
        recursos: PERFIL.recursos.map(([id, nombre, detalle]) => ({ id, nombre, detalle })), duracion: PERFIL.duracion, horario: PERFIL.horario,
        franjas: PERFIL.franjas.map(([desde, hasta, precio]) => ({ desde, hasta, precio })), senaPct: PERFIL.senaPct, cancelarHoras: PERFIL.cancelarHoras, devolverSena: true }))}::jsonb
      where id = '${neg}'`);
    await sql(`update auth.users set clave = crypt('canchas2026', gen_salt('bf'))`);
    // algunos turnos ya tomados mañana, para que la ficha se vea viva
    const manana = await sql("select to_json(((now() at time zone 'America/Argentina/Mendoza')::date + 1)::text)");
    await sql(`insert into reservas (negocio_id, recurso, fecha, hora, cliente, estado, origen) values
      ${PERFIL.tomados.map(([r, m, c]) => `('${neg}', '${r}', '${manana}', ${m}, ${q(c)}, 'confirmada', 'telefono')`).join(', ')}`);
    // Mercado Pago conectado (el de juguete: el mismo camino que el dueño en el panel)
    const c = await fn('conectar', dueno, { negocio: neg });
    const a = await ir(c.url); await ir(a);
    console.log('Mercado Pago conectado:', await sql(`select to_json(count(*)) from mp_cuentas`));

    const nueva = async (w, h, escala = 2) => {
      const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: escala, locale: 'es-AR', timezoneId: 'America/Argentina/Mendoza', hasTouch: w < 500 });
      await ctx.addInitScript({ path: E2E + '/falso-supabase.js' });
      await ctx.route('**/storage/v1/object/public/negocios/**', (r) => {
        const f = path.join(RAIZ, 'assets', path.basename(new URL(r.request().url()).pathname));
        r.fulfill({ status: 200, contentType: 'image/webp', body: fs.readFileSync(f) });
      });
      await ctx.route('https://www.mercadopago.com.ar/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>Mercado Pago</title>' }));
      const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
      return p;
    };
    const listo = (p) => p.waitForFunction(() => document.documentElement.classList.contains('is-ready') && !document.querySelector('.splash'), null, { timeout: 10000 }).then(() => p.waitForTimeout(700));
    const shot = async (p, n, opts = {}) => { await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, n + '.png'), ...opts }); console.log(n, p.errs.length ? p.errs.join(' | ') : 'ok'); };

    if (IG) {
      // ---------- Instagram: el recorrido entero en el celular, con la clienta adentro ----------
      const c3 = await nueva(390, 844, 3);
      await c3.goto(`${B}/index.html#mis-turnos`); await listo(c3);
      await c3.fill('#cu-email', 'juli@ejemplo.com'); await c3.fill('#cu-clave', 'canchas2026'); await c3.tap('#f-cuenta button[type=submit]');
      await c3.waitForSelector('.micuenta', { timeout: 10000 });
      await c3.goto(`${B}/index.html`); await listo(c3); await c3.evaluate(() => scrollTo(0, 0)); await c3.waitForTimeout(1500);
      await shot(c3, 'celu-inicio');
      await c3.goto(`${B}/index.html?lugar=${PERFIL.slug}`); await listo(c3);
      await c3.waitForFunction(() => document.querySelector('.page:not([hidden])').dataset.page === 'ficha', null, { timeout: 10000 });
      await c3.waitForTimeout(800); await shot(c3, 'celu-ficha');
      await c3.tap('.cupo[data-i="2"]'); await c3.waitForTimeout(1200);
      await shot(c3, 'celu-dia');
      await c3.tap(`.slot[data-t="${PERFIL.horaCelu}"]`); await c3.waitForTimeout(1600);
      await shot(c3, 'celu-horario');
      await c3.tap('#ir-pagar [data-act="reservar"]'); await c3.waitForSelector('#pago-root .chk__turno'); await c3.waitForTimeout(900);
      await c3.evaluate(() => scrollTo(0, 0)); await c3.waitForTimeout(600);
      await shot(c3, 'celu-pago');
      const pagar = c3.locator('[data-act="pay"]:visible').first();
      await Promise.all([c3.waitForURL(/mercadopago\.com\.ar/, { timeout: 15000 }), pagar.tap()]);
      const pref3 = new URL(c3.url()).searchParams.get('pref_id');
      const pg3 = await mp('/pagar', { pref: pref3 });
      await c3.goto(pg3.vuelta);
      await c3.waitForSelector('#page-turnos:not([hidden]) .okban:not(.okban--espera)', { timeout: 20000 });
      await c3.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await c3.evaluate(() => scrollTo(0, 0)); await c3.waitForTimeout(1800);
      await shot(c3, 'celu-turnos');
      const pg = await nueva(390, 844, 3);
      await pg.goto(`${B}/index.html?pagina=${PERFIL.slug}`); await listo(pg);
      await pg.waitForFunction(() => document.querySelector('.page:not([hidden])').dataset.page === 'local', null, { timeout: 10000 });
      await pg.waitForTimeout(1500); await shot(pg, 'celu-pagina');
      return;
    }

    // ---------- Su página: bookea.ar/<link> ----------
    const w = await nueva(1440, 900);
    await w.goto(`${B}/index.html?pagina=${PERFIL.slug}`); await listo(w);
    await w.waitForFunction(() => document.querySelector('.page:not([hidden])').dataset.page === 'local', null, { timeout: 10000 });
    await w.waitForTimeout(1500);
    await shot(w, 'pagina-portada');
    await w.evaluate(() => scrollTo(0, innerHeight)); await w.waitForTimeout(1500);
    await shot(w, 'pagina-segunda');

    // ---------- Sus turnos: bookea.ar/<link>/reservar, con la clienta adentro ----------
    const f = await nueva(1440, 900);
    await f.goto(`${B}/index.html#mis-turnos`); await listo(f);
    await f.fill('#cu-email', 'juli@ejemplo.com'); await f.fill('#cu-clave', 'canchas2026'); await f.click('#f-cuenta button[type=submit]');
    await f.waitForSelector('.micuenta', { timeout: 10000 });
    await f.goto(`${B}/index.html?lugar=${PERFIL.slug}`); await listo(f);
    await f.waitForFunction(() => document.querySelector('.page:not([hidden])').dataset.page === 'ficha', null, { timeout: 10000 });
    await shot(f, 'ficha-arriba');
    await f.click('.cupo[data-i="1"]'); await f.waitForTimeout(700);
    // con la pantalla un poco más alta entra todo (el nombre, los días, los horarios y la elección) sin que la página se corra
    await f.setViewportSize({ width: 1440, height: 1100 }); await f.evaluate(() => scrollTo(0, 0)); await f.waitForTimeout(400);
    await f.click(`.slot[data-t="${PERFIL.horaCompu}"]`); await f.waitForTimeout(1600);
    await f.evaluate(() => scrollTo(0, 0)); await f.waitForTimeout(600);
    await shot(f, 'ficha-horario');
    await f.setViewportSize({ width: 1440, height: 900 });
    await f.click('#ir-pagar [data-act="reservar"]'); await f.waitForSelector('#pago-root .chk__turno'); await f.waitForTimeout(900);
    await shot(f, 'pago');
    await Promise.all([f.waitForURL(/mercadopago\.com\.ar/, { timeout: 15000 }), f.click('.chk__side [data-act="pay"]')]);
    const pref = new URL(f.url()).searchParams.get('pref_id');
    const pg = await mp('/pagar', { pref });
    await f.goto(pg.vuelta);
    await f.waitForSelector('#page-turnos:not([hidden]) .okban:not(.okban--espera)', { timeout: 20000 });
    await f.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await f.evaluate(() => scrollTo(0, 0)); await f.waitForTimeout(1500);
    await shot(f, 'mis-turnos');

    // ---------- En el celular: la ficha con un horario elegido ----------
    const cel = await nueva(390, 844);
    await cel.goto(`${B}/index.html?lugar=${PERFIL.slug}`); await listo(cel);
    await cel.waitForFunction(() => document.querySelector('.page:not([hidden])').dataset.page === 'ficha', null, { timeout: 10000 });
    await cel.tap('.cupo[data-i="2"]'); await cel.waitForTimeout(700);
    await cel.tap(`.slot[data-t="${PERFIL.horaCelu}"]`); await cel.waitForTimeout(1600);
    await shot(cel, 'ficha-celu');

    // ---------- El panel de verdad: la franja de Mercado Pago conectada ----------
    const pn = await nueva(1440, 900);
    await pn.goto(`${B}/admin.html`); await pn.waitForSelector('#f-ingresar:not([hidden])');
    await pn.fill('#i-email', 'martin@ejemplo.com'); await pn.fill('#i-clave', 'canchas2026'); await pn.click('#f-ingresar button[type=submit]');
    await pn.waitForSelector('#panel:not([hidden])'); await pn.waitForFunction(() => !document.querySelector('.bienv')); await pn.waitForTimeout(900);
    await pn.click('.menu__i[data-vista="negocio"]'); await pn.waitForSelector('#g-mp'); await pn.waitForTimeout(1500);
    const franja = pn.locator('.ng-card--mp'); await franja.scrollIntoViewIfNeeded(); await pn.waitForTimeout(900);
    await franja.screenshot({ path: path.join(OUT, 'panel-mercadopago.png') }); console.log('panel-mercadopago', pn.errs.length ? pn.errs.join(' | ') : 'ok');
    console.log('turno:', JSON.stringify(await sql(`select row_to_json(t) from (select estado, pago, sena, comision from turnos order by creado desc limit 1) t`)));
  } catch (e) {
    console.log('FALLA ' + (e.stack || e));
    process.exitCode = 1;
  } finally { await nav.close(); srv.kill(); }
})();
