// Instructivo de una hoja para los clientes de cada negocio: cómo reservar un turno en bookea.ar (pedido del dueño, 4/12:
// "a los clientes les cuesta mucho cambiar de aplicación"). Cuatro pasos con las pantallas reales del celular, un QR,
// cómo dejar Bookea en la pantalla de inicio y lo que conviene saber. Sale en PDF A4 (para imprimir y dejar en el
// mostrador) y en PNG (para mandar por WhatsApp o subir a una historia).
//
// Las pantallas salen de la app real: `node marca/guia/capturas-frente.js instagram` (el recorrido de una clienta en
// el celular, con "Los Álamos Pádel" de ejemplo) deja celu-*.png en marca/guia/capturas-instagram/; este script las
// recorta en pantallas/*.jpg (que quedan en el repo, así no hace falta volver a sacarlas).
// El QR se hace con segno (pip install segno).
//
// Uso:
//   node marca/instructivo/armar.js                                   -> la versión general (bookea.ar)
//   node marca/instructivo/armar.js --link bookea.ar/losalamos/reservar --nombre "Los Álamos Pádel"
//                                                                     -> la de un negocio, con su link y su nombre
//   [--salida carpeta]  (por defecto, esta carpeta; la de un negocio sale como Bookea-como-reservar-<link>.pdf/.png)
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');

const AQUI = __dirname, RAIZ = path.resolve(AQUI, '../..');
const CAPT = path.join(RAIZ, 'marca/guia/capturas-instagram'), PANT = path.join(AQUI, 'pantallas');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const link = (arg('link', 'bookea.ar') || 'bookea.ar').replace(/^https?:\/\//, '').replace(/\/$/, '');
const nombre = (arg('nombre', '') || '').trim();
if (!/^bookea\.ar(\/[a-z0-9-]{1,40}){0,2}$/.test(link)) { console.error('El link tiene que ser de bookea.ar (por ejemplo bookea.ar/losalamos/reservar)'); process.exit(1); }
const general = link === 'bookea.ar';
const base = general ? 'Bookea-como-reservar' : `Bookea-como-reservar-${link.split('/')[1]}`;
const SALIDA = path.resolve(arg('salida', AQUI));

// ---------- Las pantallas: del celular entero (1170×2532) a un recorte del alto del marco ----------
// [captura, recorte desde arriba (fracción del alto); el alto es siempre el mismo, para que los cuatro marcos sean iguales]
const RECORTES = { inicio: ['celu-inicio', 0], ficha: ['celu-ficha', 0], horario: ['celu-horario', 0.06], pago: ['celu-pago', 0.12], turnos: ['celu-turnos', 0.06] };
const ALTO = 0.88; // el marco: 1170 × 2228 (instructivo.html, .tel__in)
if (fs.existsSync(CAPT)) {
  const lista = Object.entries(RECORTES).map(([n, [c, y]]) => [n, path.join(CAPT, c + '.png'), y]).filter(([, f]) => fs.existsSync(f));
  if (lista.length) {
    execFileSync('python3', ['-I', '-c', `
import json, sys
from PIL import Image
for n, f, y in json.loads(sys.argv[1]):
    im = Image.open(f).convert('RGB'); w, h = im.size
    top = round(h * y); bot = min(h, top + round(h * ${ALTO}))
    im = im.crop((0, top, w, bot)); im = im.resize((780, round(780 * im.height / im.width)), Image.LANCZOS)
    im.save(sys.argv[2] + '/' + n + '.jpg', quality=86, optimize=True, progressive=True)
`, JSON.stringify(lista), PANT]);
    console.log('pantallas recortadas:', lista.map((x) => x[0]).join(', '));
  }
}
for (const n of ['inicio', 'ficha', 'horario', 'pago', 'turnos']) if (!fs.existsSync(path.join(PANT, n + '.jpg'))) { console.error(`Falta pantallas/${n}.jpg: corré antes node marca/guia/capturas-frente.js instagram`); process.exit(1); }

// ---------- El QR (segno), como SVG en una sola tinta ----------
const qr = execFileSync('python3', ['-I', '-c', `
import sys, segno
q = segno.make(sys.argv[1], error='m')
print(q.svg_inline(scale=1, border=0, dark='#11151c', light=None, omitsize=True))
`, 'https://' + link]).toString().trim();

(async () => {
  const nav = await chromium.launch();
  try {
    const ctx = await nav.newContext({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2, locale: 'es-AR' });
    await ctx.addInitScript((d) => { window.INSTRUCTIVO = d; }, { link, nombre, qr, general });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('requestfailed', (r) => errs.push('falta: ' + r.url()));
    await p.goto(pathToFileURL(path.join(AQUI, 'instructivo.html')).href, { waitUntil: 'load' });
    await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
    // nada se pasa de la hoja ni se corta: si no entra, se avisa (no se achica en silencio)
    const mal = await p.evaluate(() => {
      const hoja = document.querySelector('.hoja'), out = [];
      if (hoja.scrollHeight > hoja.clientHeight + 1) out.push(`la hoja se pasa ${hoja.scrollHeight - hoja.clientHeight}px`);
      document.querySelectorAll('h1, h3, p, li, .qr__link').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) out.push('se corta: ' + e.textContent.slice(0, 40)); });
      const fuentes = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
      for (const f of ['Inter Tight', 'JetBrains Mono', 'Archivo']) if (!fuentes.includes(f)) out.push('no cargó la letra ' + f);
      return out;
    });
    if (mal.length || errs.length) throw new Error([...mal, ...errs].join(' | '));
    fs.mkdirSync(SALIDA, { recursive: true });
    await p.screenshot({ path: path.join(SALIDA, base + '.png') });
    await p.emulateMedia({ media: 'print' });
    await p.pdf({ path: path.join(SALIDA, base + '.pdf'), format: 'A4', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    console.log('OK ->', path.join(SALIDA, base + '.pdf'), 'y .png');
  } finally { await nav.close(); }
})().catch((e) => { console.error('FALLA', e.message); process.exit(1); });
