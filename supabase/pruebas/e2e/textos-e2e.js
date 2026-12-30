// Prueba de seguridad de la página (bookea.ar) con la base de verdad (Postgres local con las reglas de esquema.sql,
// puente.js): ningún texto que carga un negocio se muestra como HTML (revisión ISO 27001 / 5055 del 30/12, que
// encontró la ciudad y el rubro sin escapar). Dos negocios aprobados con un pedazo de HTML en cada texto suyo: un club
// de pádel (nombre, ciudad, dirección, descripción, mapa, foto, canchas, su página y un torneo con categorías, canchas
// y parejas) y una peluquería con el rubro envenenado. Si algo se mostrara sin escapar aparecería un <img data-xss> o se
// prendería window.__xss. Recorre el inicio, los resultados, la ficha, la página del negocio y la del torneo, en la
// compu y en el celular. Lo mismo para el panel, en modo de prueba: pruebas/textos.js.
// Uso: node supabase/pruebas/e2e/textos-e2e.js
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const { randomUUID } = require('crypto');
const AQUI = __dirname;
const T = require(AQUI + '/../../../torneos.js');
const B = 'http://localhost:8787';
const X = `"'><img src=x data-xss onerror=__xss=1>`;
const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FALLA ') + m); if (!c) process.exitCode = 1; };
const HORARIO = Array.from({ length: 7 }, () => ({ abre: '09:00', cierra: '23:00', cerrado: false }));

(async () => {
  execFileSync('bash', [AQUI + '/base.sh']);
  const srv = spawn('node', [AQUI + '/puente.js'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r) => srv.stdout.once('data', r));
  const sql = async (q) => { const r = await (await fetch(B + '/api/sql', { method: 'POST', body: JSON.stringify({ sql: q }) })).json(); if (r.error) throw new Error(r.error.message); return JSON.parse(r.data || 'null'); };
  const nav = await chromium.launch();
  try {
    // ---------- Un club de pádel con HTML en cada texto ----------
    await sql(`insert into auth.users (email, raw_user_meta_data) values ('club@prueba.com', '{"nombre":"Lucas","negocio":"Club","rubro":"Pádel"}')`);
    const pagina = { frase: 'F' + X, historia: 'H' + X + '\n\nOtra' + X, whatsapp: '2622' + X, instagram: 'ig' + X, tiktok: X, facebook: 'https://facebook.com/' + X,
      servicios: ['bar' + X, 'wifi'], logo: 'javascript:alert(1)', portada: 'https://x' + X, galeria: [X], tarjetas: { lugar: [X] } };
    const ajustes = { recursos: [{ id: 'r1', nombre: 'Cancha' + X, detalle: 'Blindex' + X }, { id: 'r2', nombre: 'Otra' + X, detalle: '', deporte: 'futbol' }],
      duracion: 60, franjas: [{ desde: '09:00', hasta: '23:00', precio: 30000 }], senaPct: 0, cancelarHoras: 6, devolverSena: true, horario: HORARIO };
    // la foto, a mano (la base ya no guarda una foto que no sea imagen: se saca la regla para cargarla igual)
    await sql(`alter table negocios drop constraint negocios_foto_imagen`);
    await sql(`update negocios set estado = 'aprobado', nombre = ${lit('C' + X)}, ciudad = ${lit('Tunuyán' + X)}, whatsapp = '2622 55 0000',
      direccion = ${lit('San Martín 1' + X)}, descripcion = ${lit('Desc' + X)}, mapa = ${lit('https://maps.app.goo.gl/' + X)},
      foto = ${lit('data:image/png;base64,AAAA' + X)}, pagina = ${lit(JSON.stringify(pagina))}::jsonb, ajustes = ${lit(JSON.stringify(ajustes))}::jsonb`);
    const slug = await sql(`select to_json(slug) from negocios`);
    // un torneo armado con el motor, con los nombres envenenados
    const e = T.ejemplo(new Date().toISOString().slice(0, 10));
    const ids = Object.fromEntries(e.parejas.map((p) => [p.id, randomUUID()]));
    let cats = JSON.stringify(e.torneo.categorias);
    for (const [a, b] of Object.entries(ids)) cats = cats.split('"' + a + '"').join('"' + b + '"');
    const categorias = JSON.parse(cats);
    categorias.forEach((c) => { c.nombre = c.nombre.slice(0, 2) + X.slice(0, 30); Object.values(c.partidos || {}).forEach((p) => { if (p && typeof p === 'object') p.cancha = 'C' + X; }); });
    await sql(`insert into torneos (negocio_id, link, nombre, descripcion, desde, hasta, publicado, inscripcion, categorias)
      select id, 'copa', ${lit('Copa' + X)}, ${lit('D' + X)}, current_date, current_date + 2, true, true, ${lit(JSON.stringify(categorias))}::jsonb from negocios`);
    const tid = await sql(`select to_json(id) from torneos`);
    for (const p of e.parejas) {
      await sql(`insert into torneo_parejas (id, torneo_id, categoria, j1, j2, celular, origen) values (${lit(ids[p.id])}, ${lit(tid)}, ${lit(p.cat)},
        ${lit((p.j1 || 'Ju').slice(0, 15) + X)}, ${lit((p.j2 || 'Ju').slice(0, 15) + X)}, '2622', 'link')`);
    }
    // ---------- Una peluquería: un rubro que no está en el buscador, con HTML ----------
    await sql(`insert into auth.users (email, raw_user_meta_data) values ('pelu@prueba.com', '{"nombre":"Sol","negocio":"Pelu","rubro":"Peluquería"}')`);
    await sql(`update negocios set estado = 'aprobado', rubro = ${lit('Peluq' + X)}, nombre = 'Pelu Sol', ciudad = 'Tunuyán', whatsapp = '2622 55 0001',
      ajustes = ${lit(JSON.stringify({ recursos: [{ id: 'p1', nombre: 'Sol' }], servicios: [{ id: 's1', nombre: 'Corte' + X, min: 30, precio: 9000 }], senaPct: 0, horario: HORARIO }))}::jsonb
      where nombre = 'Pelu'`);
    const slug2 = await sql(`select to_json(slug) from negocios where nombre = 'Pelu Sol'`);
    ok(!!slug && !!slug2 && (await sql(`select count(*) from torneo_parejas`)) === e.parejas.length, `en la base: los dos negocios, el torneo y ${e.parejas.length} parejas, todos con HTML`);

    const urls = ['/', '/?rubro=padel', '/?rubro=futbol', `/?lugar=${slug}`, `/?pagina=${slug}`, `/?pagina=${slug}&torneo=copa`, `/?lugar=${slug2}`, `/?pagina=${slug2}`];
    const hallazgos = [], comoTexto = [];
    for (const w of [1440, 390]) {
      const ctx = await nav.newContext({ viewport: { width: w, height: 900 }, hasTouch: w < 500, isMobile: w < 500, locale: 'es-AR', timezoneId: 'America/Argentina/Mendoza' });
      await ctx.addInitScript({ path: AQUI + '/falso-supabase.js' });
      const p = await ctx.newPage();
      const errs = []; p.on('pageerror', (er) => errs.push(er.message));
      for (const u of urls) {
        const mirar = () => p.evaluate(() => ({ xss: window.__xss || 0, texto: document.body.innerText.includes('data-xss'),
          imgs: [...new Set([...document.querySelectorAll('[data-xss]')].map((x) => x.parentElement.outerHTML.slice(0, 120)))],
          js: document.querySelectorAll('a[href^="javascript:"], img[src^="javascript:"]').length }));
        await p.goto(B + u); await p.waitForTimeout(2000);
        const alAbrir = await mirar();
        // lo que abre más cosas: categorías del torneo, "¿Qué querés jugar?", días y horarios. Según la hora, un toque puede
        // caer en "Libres ahora" y llevar a otro lugar: por eso la pantalla se mira al abrirla y otra vez después de los toques
        for (const sel of ['.trn__tabs button', '[data-act="f-dep"]', '[data-act="f-day"]', '.slot:not([disabled])', '[data-act="open-slot"]']) {
          for (const el of (await p.$$(sel)).slice(0, 3)) { if (await el.isVisible().catch(() => false)) { await el.click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(250); } }
        }
        for (const r of [alAbrir, await mirar()]) {
          if (r.texto && !comoTexto.includes(`${w} ${u}`)) comoTexto.push(`${w} ${u}`);
          if (r.xss || r.imgs.length || r.js) hallazgos.push(`${w} ${u}: ${r.imgs.join(' | ') || (r.js ? 'link javascript:' : 'se ejecutó')}`);
        }
      }
      ok(!errs.length, `${w}: sin errores en la página` + (errs.length ? ': ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
      await ctx.close();
    }
    ok(comoTexto.length >= urls.length * 2 - 4, `los textos con HTML se ven como texto (${comoTexto.length} de ${urls.length * 2} pantallas)`);
    ok(!hallazgos.length, 'ningún texto del negocio se mostró como HTML' + (hallazgos.length ? ':\n  ' + hallazgos.slice(0, 8).join('\n  ') : ''));
  } finally {
    await nav.close(); srv.kill();
  }
})();
