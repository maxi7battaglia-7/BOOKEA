// Prueba de punta a punta de las clases de pádel (pedido del dueño, 21/12): un profe con su negocio de clases suma
// alumnos en el panel (Alumnos), les cobra, marca sus clases y la base lo guarda con sus reglas; una profe de su equipo
// con agenda propia ve y carga solo a sus alumnos; en la página, el profe aparece en Pádel → Clases y su ficha ofrece
// las clases. Postgres local con las reglas de supabase/esquema.sql (puente.js).
// Uso: node supabase/pruebas/e2e/clases-e2e.js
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
  const entrar = async (p, email, clave) => {
    await p.goto(B + '/admin.html'); await p.waitForSelector('#f-ingresar:not([hidden])');
    await p.fill('#i-email', email); await p.fill('#i-clave', clave); await p.click('#f-ingresar button[type=submit]');
    await p.waitForSelector('#panel:not([hidden])'); await p.waitForFunction(() => !document.querySelector('.bienv')); await p.waitForTimeout(200);
  };
  const saldo = (p, nombre) => p.$$eval('#al-lista .alu', (l, n) => { const x = l.find((y) => y.querySelector('.alu__n b').textContent === n); return x ? x.querySelector('.alu-saldo').textContent : ''; }, nombre);
  const movs = (alumno) => sql(`select coalesce(json_agg(m order by m.creado), '[]') from alumno_movs m join alumnos a on a.id = m.alumno_id where a.nombre = '${alumno}'`);
  let pa = null, lu = null, w = null;
  try {
    // ---------- Un profe con su negocio de clases, aprobado, con dos profes ----------
    await sql(`insert into auth.users (email, raw_user_meta_data) values ('mati@prueba.com', '{"nombre":"Mati","negocio":"Clases con Mati","rubro":"Clases de pádel"}')`);
    await sql(`insert into auth.users (email, raw_user_meta_data) values ('lu@prueba.com', '{"nombre":"Lu"}')`);
    await sql(`update auth.users set clave = crypt('paleta2026', gen_salt('bf')), confirmado = true`);
    await sql(`update negocios set estado = 'aprobado', ciudad = 'Tunuyán', whatsapp = '2622 55 0000', ajustes = jsonb_build_object(
        'recursos', jsonb_build_array(jsonb_build_object('id', 'p1', 'nombre', 'Mati', 'detalle', '', 'servicios', '[]'::jsonb),
                                      jsonb_build_object('id', 'p2', 'nombre', 'Lu', 'detalle', '', 'servicios', '[]'::jsonb)),
        'servicios', jsonb_build_array(jsonb_build_object('id', 's1', 'nombre', 'Clase individual', 'min', 60, 'precio', 22000),
                                       jsonb_build_object('id', 's2', 'nombre', 'Clase de a 2', 'min', 60, 'precio', 30000),
                                       jsonb_build_object('id', 's3', 'nombre', 'Clase grupal (hasta 4)', 'min', 90, 'precio', 40000)),
        'duracion', 60, 'franjas', '[]'::jsonb, 'senaPct', 0, 'cancelarHoras', 6, 'devolverSena', true,
        'horario', (select jsonb_agg(jsonb_build_object('abre', '08:00', 'cierra', '22:00', 'cerrado', false)) from generate_series(0, 6)))`);
    await sql(`insert into miembros (negocio_id, user_id, rol, permisos, recurso)
      select n.id, u.id, 'encargado', array['agenda', 'clientes'], 'p2' from negocios n, auth.users u where u.email = 'lu@prueba.com'`);
    const slug = await sql(`select to_json(slug) from negocios`);

    // ---------- El panel del profe: Alumnos ----------
    pa = await nueva();
    await entrar(pa, 'mati@prueba.com', 'paleta2026');
    ok(await pa.isVisible('.menu__i[data-vista="alumnos"]'), 'panel: el profe tiene Alumnos en el menú');
    await pa.click('.menu__i[data-vista="alumnos"]'); await pa.waitForSelector('#vista [data-alu-nuevo]');
    ok(/Sumar mi primer alumno/.test(await pa.textContent('#vista')), 'panel: sin alumnos todavía, invita a sumar el primero');
    // dos alumnos: Agus con Lu (los jueves a las 19) y Fer con Mati, sin horario
    const sumar = async (nombre, rec, dia) => {
      await pa.click('#vista [data-alu-nuevo] >> nth=0'); await pa.waitForSelector('#f-alu');
      await pa.fill('#a-nom', nombre); await pa.fill('#a-cel', '2622 51 1046'); await pa.fill('#a-niv', '6ta');
      await pa.selectOption('#a-rec', rec);
      if (dia !== undefined) await pa.check(`#a-hs [data-hr] input[value="${dia}"]`);
      await pa.click('#f-alu button[type=submit]'); await pa.waitForSelector('.dlg [data-f="cobrar"]');
      await pa.keyboard.press('Escape'); await pa.waitForTimeout(300);
    };
    await sumar('Agus Molina', 'p2', 4);
    await sumar('Fer Quiroga', 'p1');
    const als = await sql(`select coalesce(json_agg(json_build_object('nombre', nombre, 'recurso', recurso, 'horario', horario) order by nombre), '[]') from alumnos`);
    ok(als.length === 2 && als[0].nombre === 'Agus Molina' && als[0].recurso === 'p2' && JSON.stringify(als[0].horario) === '[{"dia":4,"hora":"19:00"}]' && als[1].recurso === 'p1' && JSON.stringify(als[1].horario) === '[]',
      'en la base: los dos alumnos, con su profe y su horario fijo ' + JSON.stringify(als));
    ok((await pa.$$eval('#al-lista .alu', (l) => l.length)) === 2 && (await saldo(pa, 'Agus Molina')) === 'Sin clases', 'panel: la lista con los dos, sin clases pagas');

    // cobrarle a Agus 4 clases
    await pa.click('#al-lista [data-cobrar] >> nth=0'); await pa.waitForSelector('#f-pago');
    await pa.click('[data-cant="4"]');
    ok((await pa.$eval('#p-monto', (x) => x.value)) === '88000', 'panel: 4 clases a $ 22.000 completan $ 88.000');
    await pa.selectOption('#p-medio', 'efectivo');
    await pa.click('#f-pago button[type=submit]'); await pa.waitForTimeout(700);
    let m = await movs('Agus Molina');
    const negId = await sql(`select to_json(id) from negocios`);
    ok(m.length === 1 && m[0].tipo === 'pago' && m[0].clases === 4 && m[0].monto === 88000 && m[0].medio === 'efectivo' && m[0].negocio_id === negId,
      'en la base: el pago, con el negocio que puso la base ' + JSON.stringify(m.map((x) => [x.tipo, x.clases, x.monto, x.medio])));
    ok((await saldo(pa, 'Agus Molina')) === 'Le quedan 4', 'panel: a Agus le quedan 4');
    ok(/\$\s?88\.000/.test(await pa.textContent('.dlg')) && /Efectivo/.test(await pa.textContent('.dlg')), 'panel: su ficha dice cuánto pagó y cómo');
    // una clase a la que vino y otra en la que avisó
    // (hoy vino; ayer avisó que no venía: la misma fecha y hora corregiría la anterior, no sumaría otra)
    for (const [est, diasAtras] of [['vino', 0], ['aviso', 1]]) {
      await pa.click('.dlg [data-f="clase"]'); await pa.waitForSelector('#f-clase');
      await pa.click(`[data-estado="${est}"]`);
      if (diasAtras) await pa.$eval('#c-fecha', (x, n) => { const d = new Date(x.value + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); x.value = d.toISOString().slice(0, 10); }, diasAtras);
      await pa.click('#f-clase button[type=submit]'); await pa.waitForTimeout(600);
    }
    m = await movs('Agus Molina');
    ok(m.length === 3 && m.filter((x) => x.tipo === 'clase').map((x) => x.estado).sort().join() === 'aviso,vino', 'en la base: las dos clases, con su estado');
    ok((await saldo(pa, 'Agus Molina')) === 'Le quedan 3', 'panel: la clase en la que avisó no se descuenta (le quedan 3)');
    // corregir la de hoy: cargarla de nuevo como "faltó" la cambia, no suma otra
    await pa.click('.dlg [data-f="clase"]'); await pa.waitForSelector('#f-clase');
    await pa.click('[data-estado="falto"]'); await pa.click('#f-clase button[type=submit]'); await pa.waitForTimeout(600);
    m = await movs('Agus Molina');
    ok(m.length === 3 && m.some((x) => x.estado === 'falto') && !m.some((x) => x.estado === 'vino') && (await saldo(pa, 'Agus Molina')) === 'Le quedan 3' && /se cambió la clase/.test(await pa.textContent('#aviso, #toast')),
      'panel: la clase de hoy cargada de nuevo se corrige ("se cambió la clase"), no se suma otra');
    // borrar la del aviso
    await pa.click('.dlg li:has-text("Avisó que no venía") [data-borrar-mov]'); await pa.click('.dlg [data-si]'); await pa.waitForTimeout(600);
    ok((await movs('Agus Molina')).length === 2 && (await saldo(pa, 'Agus Molina')) === 'Le quedan 3', 'panel: se borra un movimiento y la base lo saca');
    await pa.screenshot({ path: `${out}/clases-panel-ficha.png` });
    await pa.keyboard.press('Escape');
    await pa.screenshot({ path: `${out}/clases-panel-alumnos.png`, fullPage: true });

    // ---------- Lu: solo sus alumnos ----------
    lu = await nueva(390, 844);
    await entrar(lu, 'lu@prueba.com', 'paleta2026');
    ok(await lu.isVisible('.menu__i[data-vista="alumnos"]'), 'panel de Lu: tiene Alumnos (con el permiso de clientes)');
    await lu.click('.menu__i[data-vista="alumnos"]'); await lu.waitForSelector('#al-lista .alu');
    const deLu = await lu.$$eval('#al-lista .alu__n b', (l) => l.map((x) => x.textContent));
    ok(JSON.stringify(deLu) === '["Agus Molina"]', 'panel de Lu: ve solo a su alumno ' + JSON.stringify(deLu));
    // en el celular, Cobrar está en la ficha del alumno
    await lu.click('#al-lista .alu__b'); await lu.click('.dlg [data-f="cobrar"]'); await lu.waitForSelector('#f-pago');
    await lu.fill('#p-clases', '1'); await lu.dispatchEvent('#p-clases', 'input');
    await lu.click('#f-pago button[type=submit]'); await lu.waitForTimeout(700);
    ok((await movs('Agus Molina')).filter((x) => x.tipo === 'pago').length === 2 && (await saldo(lu, 'Agus Molina')) === 'Le quedan 4', 'panel de Lu: le cobra una clase a su alumno');
    await lu.keyboard.press('Escape'); await lu.waitForTimeout(300);
    // un alumno nuevo de Lu queda con ella
    await lu.click('#vista [data-alu-nuevo] >> nth=0'); await lu.waitForSelector('#f-alu');
    ok(!(await lu.$('#a-rec')), 'panel de Lu: al sumar un alumno no elige profe');
    await lu.fill('#a-nom', 'Caro Díaz'); await lu.click('#f-alu button[type=submit]'); await lu.waitForSelector('.dlg [data-f="cobrar"]');
    ok((await sql(`select to_json(recurso) from alumnos where nombre = 'Caro Díaz'`)) === 'p2', 'en la base: el alumno nuevo de Lu queda con ella');
    // directo contra la base, como la cuenta de Lu: no ve a Fer (de Mati) ni puede cargarle un pago
    const luId = await sql(`select to_json(id) from auth.users where email = 'lu@prueba.com'`);
    const comoLu = async (cuerpo) => (await fetch(B + '/api/q', { method: 'POST', body: JSON.stringify({ token: luId, filtros: [], orden: [], rango: null, single: false, cols: '*', ...cuerpo }) })).json();
    const vistos = await comoLu({ tabla: 'alumnos', op: 'select' });
    ok(Array.isArray(vistos.data) && vistos.data.map((x) => x.nombre).sort().join() === 'Agus Molina,Caro Díaz', 'en la base: la cuenta de Lu ve solo a sus alumnos ' + JSON.stringify((vistos.data || []).map((x) => x.nombre)));
    const ferId = await sql(`select to_json(id) from alumnos where nombre = 'Fer Quiroga'`);
    const meter = await comoLu({ tabla: 'alumno_movs', op: 'insert', valores: [{ alumno_id: ferId, negocio_id: negId, tipo: 'pago', fecha: '2030-01-02', clases: 1, monto: 1 }] });
    ok(!!meter.error && (await movs('Fer Quiroga')).length === 0, 'en la base: Lu no puede cargarle un pago a un alumno de Mati (' + (meter.error && meter.error.code) + ')');
    await lu.keyboard.press('Escape');
    await lu.screenshot({ path: `${out}/clases-panel-lu.png`, fullPage: true });

    // ---------- La página: Pádel → Clases ----------
    const pub = await (await fetch(B + '/rest/v1/rpc/lugares_publicos', { method: 'POST', body: '{}' })).json();
    ok(Array.isArray(pub) && pub.some((x) => x.slug === slug && /clases/i.test(x.rubro)), 'la base: lugares_publicos da el negocio de clases');
    ok(!JSON.stringify(pub).includes('Agus') && !JSON.stringify(pub).includes('2622 51 1046'), 'la base: la página no recibe nada de los alumnos');
    w = await nueva(390, 844);
    await w.goto(B + '/index.html?rubro=clases&zona=&dia=&franja='); await w.waitForTimeout(2500);
    ok(/Clases con Mati/.test(await w.textContent('#page-resultados')) && (await w.textContent('#r-t')) === 'Clases de pádel', 'página: el profe aparece en Pádel → Clases');
    ok((await w.$$eval('#r-que [aria-pressed="true"]', (b) => b.map((x) => x.textContent).join())) === 'Clases', 'página: arriba de los resultados está elegido Clases');
    await w.goto(B + '/index.html?rubro=padel&zona=&dia=&franja='); await w.waitForTimeout(2500);
    ok(!/Clases con Mati/.test(await w.textContent('#page-resultados')), 'página: en Pádel → Canchas no aparece el profe');
    await w.goto(B + `/${slug}/reservar`); await w.waitForSelector('#book .cupos button');
    await w.click('#book .cupos button >> nth=0');
    await w.waitForSelector('#f-svc');
    const svcs = await w.$$eval('#f-svc option', (l) => l.map((o) => o.textContent));
    ok(svcs.length === 3 && /^Clase individual/.test(svcs[0]), 'ficha: ofrece las tres clases ' + JSON.stringify(svcs));
    ok(/por clase/.test(await w.textContent('.ficha__desde')), 'ficha: el precio dice "por clase"');
    await w.screenshot({ path: `${out}/clases-ficha.png`, fullPage: false });

    const errs = [...pa.errs, ...lu.errs, ...w.errs].filter((e) => !/favicon|404/.test(e));
    ok(!errs.length, 'sin errores en el panel ni en la página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } catch (e) {
    console.log('FALLA ' + e.stack); process.exitCode = 1;
    for (const [n, x] of [['panel', pa], ['Lu', lu], ['página', w]]) if (x) console.log(`  ${n}: aviso «${await x.textContent('#aviso, #toast').catch(() => '')}» errores: ${x.errs.join(' | ') || 'ninguno'}`);
  }
  finally { await nav.close(); srv.kill(); }
})();
