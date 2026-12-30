// Prueba de seguridad del panel (Playwright), en modo de prueba (sin base): ningún texto que escribe una persona se
// muestra como HTML (revisión ISO 27001 / 5055 del 30/12). Mete en cada texto libre guardado (nombres, notas,
// direcciones, canchas, servicios, alumnos, torneos, parejas…) un pedazo de HTML que, si se mostrara sin escapar,
// crearía un <img data-xss> y prendería window.__xss; después recorre todas las vistas de cinco cuentas de ejemplo y
// abre turnos, alumnos, torneos y filtros. Lo mismo para la página, con la base: supabase/pruebas/e2e/textos-e2e.js.
// Uso: node pruebas/textos.js     (necesita Node y Playwright con Chromium; tarda unos minutos)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const CARGA = `"'><img src=x data-xss onerror="window.__xss=(window.__xss||0)+1">`;
// los campos de texto libre: lo que escribe una persona (no los ids, fechas, horas ni estados)
const LIBRES = /^(nombre|cliente|nota|notas|descripcion|direccion|ciudad|detalle|frase|historia|j1|j2|et|titulo|texto|lugar|premio|celular|whatsapp|instagram|tiktok|facebook|motivo|servicio|categoria|n|apodo|nivel|club|quien|wa|pareja|jugador|cancha)$/i;
const CUENTAS = ['demo@example.com', 'barberia@example.com', 'nahuel@example.com', 'profe@example.com', 'lu@example.com'];
const ABRIBLES = ['[data-res]', '[data-alu]', '[data-tor-abrir]', '[data-cli]', '[data-cat]', '[data-mov]', '[data-p]', '[data-par]', '[data-partido]'];
const FILTROS = ['[data-modo]', '[data-per]', '[data-filtro]'];
let fallas = 0;
const ok = (c, m) => { if (!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };

const envenenar = (x, clave, n) => {
  if (typeof x === 'string') { if (LIBRES.test(clave || '')) { n.c++; return x + CARGA; } return x; }
  if (Array.isArray(x)) return x.map((y) => envenenar(y, clave, n));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, envenenar(v, k, n)]));
  return x;
};

(async () => {
  const srv = http.createServer((req, res) => {
    const f = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, r));
  const B = `http://localhost:${srv.address().port}`;
  const nav = await chromium.launch();
  try {
    const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-AR', timezoneId: 'America/Argentina/Mendoza' });
    await ctx.route('**/config.js*', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.BOOKEA_CONFIG = {};' }));
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    const entrar = async (email) => {
      await p.goto(B + '/admin.html');
      await p.waitForSelector('#f-ingresar:not([hidden])');
      await p.fill('#i-email', email); await p.fill('#i-clave', 'bookea2026'); await p.click('#f-ingresar button[type=submit]');
      await p.waitForSelector('#panel:not([hidden])');
      await p.waitForFunction(() => !document.querySelector('.bienv')).catch(() => {});
    };
    const hallazgos = [], conTexto = new Set();
    let midiendo = false;
    const mirar = async (donde) => {
      if (!midiendo) return;
      const r = await p.evaluate(() => ({ xss: window.__xss || 0, texto: document.body.innerText.includes('data-xss'),
        imgs: [...document.querySelectorAll('[data-xss]')].map((e) => (e.parentElement && (e.parentElement.id || e.parentElement.className)) || '?') }));
      if (r.texto) conTexto.add(donde.split(' ').slice(0, 2).join(' '));
      if (r.xss || r.imgs.length) hallazgos.push(`${donde}: ${r.imgs.join(', ') || 'se ejecutó'}`);
    };
    const tocar = async (sel, donde, cerrar) => {
      for (const e of (await p.$$(sel)).slice(0, 3)) {
        if (!(await e.isVisible().catch(() => false))) continue;
        await e.click({ timeout: 1500 }).catch(() => {});
        await p.waitForTimeout(250);
        await mirar(`${donde} ${sel}`);
        if (cerrar) { await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(150); }
      }
    };
    const recorrer = async () => {
      for (const email of CUENTAS) {
        await entrar(email);
        await mirar(email + ' inicio');
        const vistas = await p.$$eval('.menu__i[data-vista]', (bs) => bs.filter((b) => !b.hidden).map((b) => b.dataset.vista));
        for (const v of vistas) {
          await p.click(`.menu__i[data-vista="${v}"]`, { force: true }).catch(() => {});
          await p.waitForTimeout(350);
          await mirar(`${email} ${v}`);
          for (const sel of ABRIBLES) await tocar(sel, `${email} ${v}`, true);
          for (const sel of FILTROS) await tocar(sel, `${email} ${v}`, false);
        }
      }
    };
    // primera vuelta: el modo de prueba arma todos sus datos de ejemplo (también los torneos y los alumnos)
    await recorrer();
    const guardado = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('bookea:') && !/sesion|vista/.test(k)).map((k) => [k, localStorage.getItem(k)]));
    const n = { c: 0 };
    for (const [k, v] of guardado) {
      let j; try { j = JSON.parse(v); } catch { continue; }
      await p.evaluate(([k2, d]) => localStorage.setItem(k2, JSON.stringify(d)), [k, envenenar(j, '', n)]);
    }
    ok(n.c > 1000, `textos con HTML cargados en los datos de ejemplo: ${n.c}`);
    midiendo = true;
    await recorrer();
    ok(conTexto.size >= 25, `las vistas muestran esos textos como texto (${conTexto.size} vistas de ${CUENTAS.length} cuentas)`);
    ok(!hallazgos.length, 'ningún texto se mostró como HTML' + (hallazgos.length ? ': ' + hallazgos.slice(0, 6).join(' | ') : ''));
    ok(!errs.length, 'sin errores en la página' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
  } finally {
    await nav.close(); srv.close();
  }
  console.log(fallas ? `${fallas} FALLAS` : 'Todo bien.');
  process.exitCode = fallas ? 1 : 0;
})();
