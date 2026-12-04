// Prueba de punta a punta de los torneos con la base (pedido del dueño, 4/12): el club arma el torneo en el panel, la
// gente se inscribe sin cuenta en la página, el club sortea y carga los resultados (el que gana avanza solo), y la
// página muestra las zonas, el cuadro y el campeón. Postgres local con las reglas de supabase/esquema.sql (puente.js).
// Uso: node supabase/pruebas/e2e/torneos-e2e.js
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
  const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
  try {
    // ---------- Un club aprobado ----------
    await sql(`insert into auth.users (email, raw_user_meta_data) values ('club@prueba.com', '{"nombre":"Lucas","negocio":"Uco Pádel","rubro":"Pádel"}')`);
    await sql(`update auth.users set clave = crypt('torneos2026', gen_salt('bf')), confirmado = true`);
    await sql(`update negocios set estado = 'aprobado', ciudad = 'Tunuyán'`);
    const slug = await sql(`select to_json(slug) from negocios`);

    // ---------- El club arma el torneo en el panel ----------
    pa = await nueva();
    await pa.goto(B + '/admin.html'); await pa.waitForSelector('#f-ingresar:not([hidden])');
    await pa.fill('#i-email', 'club@prueba.com'); await pa.fill('#i-clave', 'torneos2026'); await pa.click('#f-ingresar button[type=submit]');
    await pa.waitForSelector('#panel:not([hidden])'); await pa.waitForFunction(() => !document.querySelector('.bienv'));
    ok(await pa.isVisible('.menu__i[data-vista="torneos"]'), 'panel: el club ve "Torneos" en el menú');
    await pa.click('.menu__i[data-vista="torneos"]'); await pa.waitForSelector('.tor-vacio');
    ok(/Todavía no armaste ningún torneo/.test(await pa.textContent('.tor-vacio')), 'panel: sin torneos, explica cómo funciona');
    await pa.click('.tor-vacio [data-tor-nuevo]');
    await pa.fill('#t-nom', 'Copa Uco'); await pa.fill('#t-desde', dia(6)); await pa.fill('#t-hasta', dia(8));
    ok((await pa.inputValue('#t-link')) === 'copa-uco', 'panel: el link del torneo se arma con el nombre');
    await pa.click('#f-tor button[type=submit]'); await pa.waitForFunction(() => /Copa Uco/.test(document.querySelector('#vista h1').textContent));
    await pa.click('[data-cat-nueva]'); await pa.fill('#c-nom', '5ta categoría'); await pa.fill('#c-cupo', '8');
    await pa.click('#f-cat button[type=submit]'); await pa.waitForSelector('.tor-tabs');
    for (const [j1, j2] of [['Gómez', 'Ruiz'], ['Paz', 'Ledesma']]) {
      await pa.click('[data-par-nueva]'); await pa.fill('#p-j1', j1); await pa.fill('#p-j2', j2); await pa.fill('#p-cel', '2622 111 2222');
      await pa.click('#f-par button[type=submit]'); await pa.waitForFunction((n) => document.querySelectorAll('.tor-pars li').length === n, j1 === 'Gómez' ? 1 : 2);
    }
    await pa.click('[data-tor-publicar]'); await pa.waitForSelector('[data-tor-copiar]');
    const t0 = (await sql(`select json_agg(x) from (select link, publicado, inscripcion, categorias from torneos) x`))[0];
    ok(t0.link === 'copa-uco' && t0.publicado && t0.inscripcion && t0.categorias[0].formato.tipo === 'zonas' && +t0.categorias[0].cupo === 8, 'en la base: el torneo publicado, con su categoría (zonas de 3, cupo 8)');
    ok((await sql(`select to_json(count(*)) from torneo_parejas where origen = 'panel'`)) === 2, 'en la base: las dos parejas que cargó el club');

    // ---------- La gente se inscribe en la página, sin cuenta ----------
    w = await nueva(390, 844);
    await w.goto(B + '/index.html'); await w.waitForTimeout(2500);
    ok(await w.isVisible('#torneos-home') && /Copa Uco/.test(await w.textContent('#grid-torneos')), 'página: "Próximos torneos" en el inicio, con la Copa Uco');
    await w.click('#grid-torneos .tcard-t'); await w.waitForSelector('#f-insc');
    ok(new URL(w.url()).pathname === `/${slug}/copa-uco`, `página: el torneo tiene su dirección (/${slug}/copa-uco)`);
    for (const [j1, j2] of [['Ortiz', 'Navarro'], ['Sosa', 'Ferreyra'], ['Aguirre', 'Molina'], ['Rojas', 'Benítez']]) {
      await w.fill('#f-insc [name=j1]', j1); await w.fill('#f-insc [name=j2]', j2); await w.fill('#f-insc [name=cel]', '261 555 0101');
      await w.click('#f-insc button[type=submit]'); await w.waitForFunction((n) => (document.querySelector('.trn-ok') || {}).textContent && new RegExp(n).test(document.querySelector('.trn-ok').textContent), j1);
    }
    ok((await w.locator('.trn-pars li').count()) === 6, 'página: se anotaron 4 parejas y se ven las 6');
    await w.fill('#f-insc [name=j1]', 'ruiz'); await w.fill('#f-insc [name=j2]', 'GÓMEZ'); await w.fill('#f-insc [name=cel]', '261 555 0101');
    await w.click('#f-insc button[type=submit]'); await w.waitForSelector('#insc-err:not([hidden])');
    ok(/ya está anotada/.test(await w.textContent('#insc-err')), 'página: una pareja que ya está (en otro orden) no se anota dos veces');
    await w.fill('#f-insc [name=j1]', 'Nueve'); await w.fill('#f-insc [name=j2]', 'Diez'); await w.fill('#f-insc [name=cel]', '123');
    await w.click('#f-insc button[type=submit]');
    ok(/celular/.test(await w.textContent('#insc-err')), 'página: sin un celular válido no se anota');
    const pub = await (await fetch(B + '/rest/v1/rpc/torneos_publicos', { method: 'POST', body: '{}' })).text();
    ok(/Copa Uco/.test(pub) && !/261 555|2622 111|celular/.test(pub), 'la base, sin cuenta: muestra el torneo y las parejas, nunca los celulares');
    ok((await sql(`select to_json(count(*)) from torneo_parejas where origen = 'link' and celular = '261 555 0101'`)) === 4, 'en la base: las 4 inscripciones de la página, con su celular para el club');
    await w.screenshot({ path: `${out}/tor-inscripcion.png`, fullPage: true });

    // ---------- El club sortea y carga los resultados: el que gana avanza solo ----------
    await pa.click('.menu__i[data-vista="torneos"]'); await pa.waitForFunction(() => document.querySelectorAll('.tor-pars li').length === 6, null, { timeout: 10000 }).catch(() => {});
    ok((await pa.locator('.tor-pars li').count()) === 6 && /Se anotó en bookea.ar/.test(await pa.textContent('.tor-pars')), 'panel: ve las 6 parejas (las de la página, marcadas)');
    await pa.click('[data-sortear]'); await pa.waitForSelector('.tor-zonas');
    ok((await pa.locator('.tor-zona').count()) === 2 && (await pa.locator('.tor-ronda').count()) === 2, 'panel: sorteo con 6 parejas = 2 zonas de 3, semis y final');
    const cats = await sql(`select categorias from torneos`);
    ok(cats[0].sorteo && cats[0].sorteo.zonas.length === 2 && cats[0].sorteo.zonas.flat().length === 6, 'en la base: quedó el sorteo');
    // la página ya no deja inscribirse en esa categoría
    await w.reload(); await w.waitForSelector('.trn-zonas');
    ok(!(await w.isVisible('#f-insc')) && (await w.locator('.trn-zona').count()) === 2, 'página: sorteada, muestra las zonas y no deja anotarse');
    let cargados = 0;
    for (let i = 0; i < 12; i++) {
      const b = pa.locator('[data-pa]:has(.tor-p__cargar)').first();
      if (!(await b.count())) break;
      await b.click(); await pa.waitForSelector('#f-pa');
      await pa.fill('[data-set="0"][data-l="a"]', '6'); await pa.fill('[data-set="0"][data-l="b"]', '3');
      await pa.fill('[data-set="1"][data-l="a"]', '6'); await pa.fill('[data-set="1"][data-l="b"]', '4');
      await pa.click('#f-pa button[type=submit]'); await pa.waitForFunction(() => !document.querySelector('#dlg').open);
      cargados++;
    }
    ok(cargados === 9, `panel: se cargaron los 9 partidos de a uno (6 de zona, 2 semis y la final), cada uno apareció cuando se supo quién jugaba (${cargados})`);
    ok(await pa.isVisible('.tor-campeon'), 'panel: con la final cargada, aparece el campeón');
    const cat = (await sql(`select categorias from torneos`))[0];
    ok(Object.values(cat.partidos).filter((p) => p.s).length === 9, 'en la base: los 9 resultados, cada uno con sus dos parejas');
    await pa.screenshot({ path: `${out}/tor-panel.png`, fullPage: true });

    // ---------- La página, con todo ----------
    await w.goto(B + `/index.html?pagina=${slug}&torneo=copa-uco`); await w.waitForSelector('.trn-campeon');
    ok(/Campeones/.test(await w.textContent('.trn-campeon')) && (await w.locator('.trn-zona .tcard-est.is-fin').count()) === 2, 'página: el campeón y las dos zonas terminadas');
    ok((await w.locator('.brk__col').count()) === 2 && (await w.locator('.brk .trn-p.is-jugado').count()) === 3, 'página: el cuadro con las semis y la final jugadas');
    ok(new URL(w.url()).pathname === `/${slug}/copa-uco`, 'página: el link ?pagina=…&torneo=… queda limpio');
    await w.screenshot({ path: `${out}/tor-pagina.png`, fullPage: true });
    // el 400 es la respuesta de la base a la pareja repetida (la prueba la fuerza): igual que en Supabase
    const errs = [...pa.errs, ...w.errs].filter((e) => !/favicon|404|status of 400/.test(e));
    ok(!errs.length, 'sin errores en el panel ni en la página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } catch (e) {
    console.log('FALLA ' + e.stack); process.exitCode = 1;
    for (const [n, x] of [['panel', pa], ['página', w]]) if (x) console.log(`  ${n}: aviso «${await x.textContent('#aviso, #toast').catch(() => '')}» errores: ${x.errs.join(' | ') || 'ninguno'}`);
  }
  finally { await nav.close(); srv.kill(); }
})();
