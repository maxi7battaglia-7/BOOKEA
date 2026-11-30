// Capturas del panel para la guía de dueños (marca/guia): el panel en modo de prueba, con el negocio de ejemplo
// "Los Álamos Pádel" (demo@example.com). Sirve la carpeta del sitio y deja config.js vacío (modo de prueba).
// Uso: node marca/guia/capturas-panel.js
const { spawn } = require('child_process');
const path = require('path');
const RAIZ = path.resolve(__dirname, '../..'), OUT = path.join(__dirname, 'capturas'), PUERTO = 8793;
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PUERTO)], { cwd: RAIZ, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 900));
  const { chromium } = require('playwright');
  const nav = await chromium.launch();
  try {
    const abrir = async (w, h) => {
      const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'es-AR', timezoneId: 'America/Argentina/Mendoza' });
      await ctx.route('**/config.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.BOOKEA_CONFIG = {};' }));
      const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
      await p.goto(`http://localhost:${PUERTO}/admin.html`);
      await p.waitForSelector('#f-ingresar:not([hidden])');
      await p.fill('#i-email', 'demo@example.com'); await p.fill('#i-clave', 'bookea2026'); await p.click('#f-ingresar button[type=submit]');
      await p.waitForSelector('#panel:not([hidden])'); await p.waitForFunction(() => !document.querySelector('.bienv')); await p.waitForTimeout(900);
      return p;
    };
    const p = await abrir(1440, 900);
    for (const v of ['agenda', 'negocio', 'finanzas', 'clientes', 'equipo']) {
      await p.click(`.menu__i[data-vista="${v}"]`); await p.waitForTimeout(1400);
      await p.mouse.move(1300, 880); await p.waitForTimeout(400);
      await p.screenshot({ path: path.join(OUT, `panel-${v}.png`) });
      console.log('panel', v, p.errs.length ? p.errs.join(' | ') : 'ok');
    }
    const c = await abrir(390, 844);
    await c.waitForTimeout(600);
    await c.screenshot({ path: path.join(OUT, 'panel-agenda-celu.png') });
    console.log('celu', c.errs.length ? c.errs.join(' | ') : 'ok');
  } finally { await nav.close(); srv.kill(); }
})();
