// Prueba de la regla de contenido (CSP) de bookea.ar (Playwright). Revisión de seguridad ISO 27001 / 5055 (30/12).
// 1. La regla está al día en cada página (python3 scripts/csp.py --revisar: huellas de los scripts en línea, la base de
//    config.js y la librería de cuenta.js / nube.js) y va antes de cualquier script o estilo.
// 2. Nada de lo que usa Bookea queda bloqueado: recorre el inicio, los resultados, la ficha, la página del negocio, Mis
//    turnos, la parte para negocios, privacidad, las direcciones viejas (reservar.html, bookea.ar/nombre por 404.html) y
//    todas las vistas del panel, en modo de prueba y con la configuración de bookea.ar (la base de verdad no se toca:
//    sus respuestas las da la prueba).
// 3. La regla funciona: un script o un <img onerror> metidos en la página no se ejecutan.
// Uso: node pruebas/csp.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const RAIZ = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const PAGINAS = ['index.html', 'admin.html', 'privacidad.html', '404.html', 'reservar.html'];
const BASE = (/supabaseUrl:\s*"(https:\/\/[a-z0-9-]+\.supabase\.co)/.exec(fs.readFileSync(path.join(RAIZ, 'config.js'), 'utf8')) || [])[1];
const CSP = /Content Security Policy|Content-Security-Policy/i;
let fallas = 0;
const ok = (c, m) => { if (!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };

(async () => {
  // ---------- 1. La regla, en cada página ----------
  let revisar = '';
  try { revisar = execFileSync('python3', [path.join(RAIZ, 'scripts/csp.py'), '--revisar'], { encoding: 'utf8' }); } catch (e) { revisar = String(e.stdout || e.message); }
  ok(/Regla al día/.test(revisar), 'la regla está al día en las cinco páginas (scripts/csp.py --revisar) ' + (/al día/.test(revisar) ? '' : revisar.trim()));
  for (const n of PAGINAS) {
    const h = fs.readFileSync(path.join(RAIZ, n), 'utf8'), i = h.indexOf('http-equiv="Content-Security-Policy"');
    const primero = Math.min(...['<script', '<link', '<style'].map((t) => (h.indexOf(t) < 0 ? Infinity : h.indexOf(t))));
    ok(i > 0 && i < primero && h.split('Content-Security-Policy').length === 2, `${n}: una sola regla, antes de cualquier script o estilo`);
  }
  const reglaIndex = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8'))[1];
  ok(!/'unsafe-eval'|script-src[^;]*'unsafe-inline'|script-src[^;]*\*/.test(reglaIndex), 'los programas: sin eval, sin scripts en línea sin huella y sin comodines');
  ok(!!BASE && reglaIndex.includes(`connect-src 'self' ${BASE}`), `las conexiones, solo con bookea.ar y la base de config.js (${BASE})`);

  // ---------- Un servidor como GitHub Pages: lo que no existe muestra 404.html ----------
  const srv = http.createServer((req, res) => {
    let f = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    let estado = 200;
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { f = path.join(RAIZ, '404.html'); estado = 404; }
    res.writeHead(estado, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, r));
  const B = `http://localhost:${srv.address().port}`;
  const nav = await chromium.launch();
  const abrir = async (w, conBase) => {
    const ctx = await nav.newContext({ viewport: { width: w, height: 900 }, hasTouch: w < 900, isMobile: w < 500, locale: 'es-AR', timezoneId: 'America/Argentina/Mendoza' });
    if (!conBase) await ctx.route('**/config.js*', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.BOOKEA_CONFIG = {};' }));
    // la base de verdad no se toca: responde la prueba (lo que importa acá es que el navegador deje hacer el pedido)
    else await ctx.route(BASE + '/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }));
    await ctx.route(/^https:\/\/(maps|www)\.google\.com\//, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Mapa</title>' }));
    await ctx.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const p = await ctx.newPage();
    p.bloqueos = [];
    p.on('console', (m) => { if (CSP.test(m.text())) p.bloqueos.push(m.text().slice(0, 220)); });
    return p;
  };
  const tocar = async (p, sel, n = 2) => {
    for (const e of (await p.$$(sel)).slice(0, n)) {
      if (!(await e.isVisible().catch(() => false))) continue;
      await e.click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(300);
    }
  };

  // ---------- 2. Nada de lo que usa Bookea queda bloqueado (modo de prueba) ----------
  const FRENTE = ['/', '/?rubro=padel', '/?rubro=futbol', '/?rubro=tenis', '/?rubro=barberia', '/?rubro=clases', '/?lugar=losalamos', '/?pagina=losalamos',
    '/?pagina=losalamos&torneo=torneo-de-verano', '/#mis-turnos', '/#sumate', '/privacidad.html', '/reservar.html?rubro=padel', '/losalamos', '/losalamos/reservar'];
  for (const w of [1440, 390]) {
    const p = await abrir(w, false);
    const vistas = {};
    const pantalla = () => p.evaluate(() => (document.querySelector('.page:not([hidden])') || {}).dataset?.page);
    for (const u of FRENTE) {
      await p.goto(B + u, { waitUntil: 'load' }); await p.waitForTimeout(900);
      vistas[u] = await pantalla();
    }
    // un turno: un horario de los resultados y "Reservar turno" (lleva a pagar la seña)
    // mañana, no hoy: de noche ya no quedan horarios hoy y la prueba no puede depender de la hora a la que corre
    await p.goto(B + '/?rubro=padel&dia=1', { waitUntil: 'load' });
    // que se haya ido la pantalla de carga: mientras se va, tapa los toques (como en pruebas/sitio.js)
    await p.waitForFunction(() => document.documentElement.classList.contains('is-ready') && !document.querySelector('.splash'), null, { timeout: 8000 }).catch(() => {});
    await tocar(p, '.qslot', 1); await tocar(p, '#ir-pagar [data-act="reservar"]', 1);
    ok((await pantalla()) === 'pago', `${w}: un turno llega a pagar la seña`);
    ok(vistas['/reservar.html?rubro=padel'] === 'resultados' && vistas['/losalamos'] === 'local' && vistas['/losalamos/reservar'] === 'ficha',
      `${w}: las direcciones viejas siguen llevando a su lugar (reservar.html, y bookea.ar/nombre y /nombre/reservar por 404.html)`);
    ok(!p.bloqueos.length, `${w}: el frente no tiene nada bloqueado por la regla` + (p.bloqueos.length ? ': ' + [...new Set(p.bloqueos)].slice(0, 4).join(' | ') : ''));

    // el panel, con tres cuentas de ejemplo
    const q = await abrir(w, false);
    for (const email of ['demo@example.com', 'barberia@example.com', 'profe@example.com']) {
      await q.goto(B + '/admin.html'); await q.waitForSelector('#f-ingresar:not([hidden])');
      await q.fill('#i-email', email); await q.fill('#i-clave', 'bookea2026'); await q.click('#f-ingresar button[type=submit]');
      await q.waitForSelector('#panel:not([hidden])'); await q.waitForTimeout(400);
      const vs = await q.$$eval('.menu__i[data-vista]', (bs) => bs.filter((b) => !b.hidden).map((b) => b.dataset.vista));
      for (const v of vs) { await q.click(`.menu__i[data-vista="${v}"]`, { force: true }).catch(() => {}); await q.waitForTimeout(350); await tocar(q, '[data-res], [data-alu], [data-tor-abrir]', 1); await q.keyboard.press('Escape').catch(() => {}); }
    }
    ok(!q.bloqueos.length, `${w}: el panel (tres cuentas, todas sus vistas) no tiene nada bloqueado` + (q.bloqueos.length ? ': ' + [...new Set(q.bloqueos)].slice(0, 4).join(' | ') : ''));

    // ---------- 3. La regla funciona: lo que se mete en la página no se ejecuta ----------
    const r = await p.evaluate(async () => {
      document.body.insertAdjacentHTML('beforeend', '<img src="x" data-trampa onerror="window.__trampa=1"><a id="trampa-a" href="javascript:window.__trampa=3">x</a>');
      const s = document.createElement('script'); s.textContent = 'window.__trampa=2'; document.body.append(s);
      const f = document.createElement('script'); f.src = 'https://cdn.example.com/x.js'; document.body.append(f);
      document.getElementById('trampa-a').click();
      await new Promise((ok) => setTimeout(ok, 600));
      return window.__trampa || 0;
    });
    ok(r === 0, `${w}: un <img onerror>, un script en línea, un link javascript: y un script de otro sitio metidos en la página no se ejecutan`);
    await p.context().close(); await q.context().close();
  }

  // ---------- 2b. Con la configuración de bookea.ar (la base y la librería de verdad, sin tocar la base) ----------
  if (BASE) {
    for (const w of [1440, 390]) {
      const p = await abrir(w, true);
      for (const u of ['/', '/?rubro=padel', '/#mis-turnos', '/clubfalso', '/admin.html']) { await p.goto(B + u, { waitUntil: 'load' }); await p.waitForTimeout(2500); }
      const lib = await p.evaluate(() => !!(window.supabase && window.supabase.createClient));
      ok(!p.bloqueos.length, `${w}, con la configuración de bookea.ar: nada bloqueado (pedidos a la base, librería de jsDelivr${lib ? ' cargada' : ''})` + (p.bloqueos.length ? ': ' + [...new Set(p.bloqueos)].slice(0, 4).join(' | ') : ''));
      await p.context().close();
    }
  }
  await nav.close(); srv.close();
  console.log(fallas ? `${fallas} FALLAS` : 'Todo bien.');
  process.exitCode = fallas ? 1 : 0;
})();
