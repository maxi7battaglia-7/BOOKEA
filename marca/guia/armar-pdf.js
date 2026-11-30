// Imprime marca/guia/guia.html a PDF A4 con Chromium (Playwright). Antes: capturas-panel.js, capturas-frente.js y
// achicar.py (las capturas para imprimir). Con "servicios", la de negocios de servicios (guia-servicios.html).
// Uso: node marca/guia/armar-pdf.js [servicios] [salida.pdf]
const path = require('path');
const { pathToFileURL } = require('url');
const args = process.argv.slice(2), SERV = args.includes('servicios'), otro = args.find((a) => a !== 'servicios');
const HTML = SERV ? 'guia-servicios.html' : 'guia.html';
const SAL = path.resolve(otro || path.join(__dirname, SERV ? 'Bookea-guia-para-negocios-de-servicios.pdf' : 'Bookea-guia-para-duenos-de-canchas.pdf'));
(async () => {
  const { chromium } = require('playwright');
  const nav = await chromium.launch();
  try {
    const p = await nav.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('requestfailed', (r) => errs.push('falta: ' + r.url()));
    await p.goto(pathToFileURL(path.join(__dirname, HTML)).href, { waitUntil: 'load' });
    await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
    const fuentes = await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family));
    await p.emulateMedia({ media: 'print' });
    // Ninguna hoja se puede pasar de su A4: si el contenido no entra, se avisa (no se achica en silencio)
    const pasadas = await p.evaluate(() => [...document.querySelectorAll('.hoja')].map((h, i) => {
      const r = h.getBoundingClientRect(), pie = h.querySelector('.pie'), mm = 210 / r.width;
      const abajo = Math.max(...[...h.children].map((c) => c.getBoundingClientRect().bottom));
      return { hoja: i + 1, sobra: Math.round((r.bottom - abajo) * mm * 10) / 10, pasa: h.scrollHeight > h.clientHeight + 1 };
    }));
    for (const x of pasadas) if (x.pasa || x.sobra < 9) console.log(`hoja ${x.hoja}: ${x.pasa ? 'SE PASA' : 'justa'} (aire abajo ${x.sobra} mm)`);
    await p.pdf({ path: SAL, preferCSSPageSize: true, printBackground: true });
    console.log('PDF:', SAL, '· fuentes:', [...new Set(fuentes)].join(', '), errs.length ? '· ERRORES: ' + errs.join(' | ') : '· sin errores');
  } finally { await nav.close(); }
})();
