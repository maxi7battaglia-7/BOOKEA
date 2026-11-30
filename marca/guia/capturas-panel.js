// Capturas del panel para la guía de dueños (marca/guia): el panel en modo de prueba, con el negocio de ejemplo
// "Los Álamos Pádel" (demo@example.com). Sirve la carpeta del sitio y deja config.js vacío (modo de prueba).
// Uso: node marca/guia/capturas-panel.js [servicios]
// Con "servicios" (la guía para negocios de servicios), el negocio de ejemplo pasa a ser una barbería: se cambian sus datos
// en admin.js al vuelo (solo en esta captura) y los turnos, clientes y finanzas de ejemplo se arman con esos datos.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const SERV = process.argv[2] === 'servicios';
const RAIZ = path.resolve(__dirname, '../..'), OUT = path.join(__dirname, SERV ? 'capturas-servicios' : 'capturas'), PUERTO = 8793;
fs.mkdirSync(OUT, { recursive: true });
const BARBERIA = [
  ['id: "n1", nombre: "Los Álamos Pádel", rubro: "Pádel", ciudad: "Tunuyán", direccion: "Av. San Martín 1450",',
   'id: "n1", nombre: "Barbería Don Ruiz", rubro: "Barbería", ciudad: "Tunuyán", direccion: "Belgrano 270",'],
  ['whatsapp: "2622 55 1234", slug: "losalamos",', 'whatsapp: "2622 55 4321", slug: "donruiz",'],
  [/descripcion: "Tres canchas de pádel[^"]*",/, 'descripcion: "Cortes clásicos y modernos, barba con toalla caliente y perfilado. Tres sillones, café y la música de siempre.",'],
  [/recursos: \[\{ id: "r1", nombre: "Cancha 1"[^\]]*\],/,
   'recursos: [{ id: "r1", nombre: "Lucas", detalle: "Corte y barba" }, { id: "r2", nombre: "Mati", detalle: "Corte" }, { id: "r3", nombre: "Sofi", detalle: "Color y corte" }],'],
  ['duracion: 90,', 'duracion: 45,'],
  ['({ abre: d === 0 ? "10:30" : "09:00", cierra: "00:30", cerrado: false })', '({ abre: "10:00", cierra: "21:00", cerrado: d === 0 })'],
  [/franjas: \[\{ desde: "09:00", hasta: "17:00", precio: 24000 \}[^\]]*\],/,
   'franjas: [{ desde: "10:00", hasta: "17:00", precio: 18000 }, { desde: "17:00", hasta: "21:00", precio: 20000 }],'],
  ['senaPct: 25, cancelarHoras: 6, devolverSena: true,', 'senaPct: 20, cancelarHoras: 3, devolverSena: true,'],
  ['{ nombre: "Los del martes", wa: "2622 455 2010", dia: 2, hora: "21:00", rec: "r1" },', '{ nombre: "Don Carlos", wa: "2622 455 2010", dia: 2, hora: "19:00", rec: "r1" },'],
  ['{ nombre: "Los del jueves", wa: "2622 433 7788", dia: 4, hora: "19:30", rec: "r2" },', '{ nombre: "Gustavo R.", wa: "2622 433 7788", dia: 4, hora: "17:30", rec: "r2" },'],
  ['nota: "Torneo del club"', 'nota: "Curso de colorimetría"'],
];
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PUERTO)], { cwd: RAIZ, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 900));
  const { chromium } = require('playwright');
  const nav = await chromium.launch();
  try {
    const abrir = async (w, h) => {
      const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'es-AR', timezoneId: 'America/Argentina/Mendoza' });
      await ctx.route('**/config.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.BOOKEA_CONFIG = {};' }));
      if (SERV) await ctx.route('**/admin.js*', async (r) => {
        let js = fs.readFileSync(path.join(RAIZ, 'admin.js'), 'utf8');
        for (const [a, b] of BARBERIA) { const antes = js; js = js.replace(a, b); if (js === antes) throw new Error('no encontré en admin.js: ' + a); }
        r.fulfill({ status: 200, contentType: 'text/javascript', body: js });
      });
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
