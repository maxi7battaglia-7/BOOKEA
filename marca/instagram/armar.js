// Arma el kit de Instagram de Bookea (marca/instagram): la pieza de arte "La semana" (arte/semana.html, filosofía
// "Hueco Encendido" en arte/filosofia.md), todas las piezas de lote.json con la skill marca-bookea, y la vista del
// perfil (vista-perfil.png: foto, destacadas y la grilla 3×3 recortada a 3:4 como la muestra Instagram).
// Si cambió la app, antes: node marca/guia/capturas-frente.js instagram (y pasar las capturas a capturas/, en JPG).
// Uso: node marca/instagram/armar.js
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const AQUI = __dirname, SAL = path.join(AQUI, 'salida');
const RENDER = path.join(AQUI, '../../.claude/skills/marca-bookea/scripts/render.js');
// La grilla como queda en el perfil: lo último publicado arriba a la izquierda (de un carrusel se ve la primera)
const GRILLA = ['09-todo-con-turno', '08-cobra-la-sena', '07a-para-negocios', '06-futbol', '05-barberia', '04-la-semana', '03a-como-reservar', '02-padel', '01-presentacion'];
const DESTACADAS = [['reservar', 'Reservar'], ['como-funciona', 'Cómo funciona'], ['negocios', 'Negocios'], ['preguntas', 'Preguntas'], ['bookea', 'Bookea']];

(async () => {
  fs.mkdirSync(SAL, { recursive: true });
  const { chromium } = require('playwright');
  const nav = await chromium.launch();
  let codigo = 0;
  try {
    // 1. La pieza de arte
    const p = await nav.newPage({ viewport: { width: 1080, height: 1350 } });
    await p.goto(pathToFileURL(path.join(AQUI, 'arte/semana.html')).href);
    await p.evaluate(async () => { await document.fonts.ready; });
    await p.screenshot({ path: path.join(SAL, '04-la-semana.png') });
    console.log(path.join(SAL, '04-la-semana.png'), '· 1080×1350 · arte');
    await p.close();
    // 2. Las piezas de la plantilla (render.js avisa si algún texto no entra)
    try { execFileSync('node', [RENDER, '--lote', path.join(AQUI, 'lote.json')], { stdio: 'inherit' }); } catch (e) { codigo = e.status || 1; }
    // 3. La vista del perfil
    const url = (n) => pathToFileURL(path.join(SAL, n + '.png')).href;
    const html = `<!doctype html><meta charset="utf-8"><style>
      @font-face { font-family: "Inter Tight"; src: url("${pathToFileURL(path.join(AQUI, '../../.claude/skills/marca-bookea/assets/fuentes/inter-tight.woff2')).href}"); font-weight: 100 900; }
      body { margin: 0; width: 1080px; background: #fff; font-family: "Inter Tight", sans-serif; color: #11151c; }
      .cab { display: flex; align-items: center; gap: 40px; padding: 48px 44px 28px; }
      .cab img { width: 190px; height: 190px; border-radius: 50%; }
      .cab b { font-size: 40px; letter-spacing: -.02em; } .cab p { margin: 8px 0 0; font-size: 26px; color: #4a525e; }
      .dest { display: flex; gap: 34px; padding: 8px 44px 36px; }
      .dest div { text-align: center; font-size: 22px; color: #4a525e; }
      .dest img { display: block; width: 150px; height: 150px; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 4px #fff, 0 0 0 6px #c9ced6; margin-bottom: 12px; }
      .grilla { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; }
      .grilla img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; display: block; }
    </style>
    <div class="cab"><img src="${url('perfil')}"><div><b>bookea</b><p>Reservá turnos en segundos.<br>bookea.ar</p></div></div>
    <div class="dest">${DESTACADAS.map(([n, t]) => `<div><img src="${url('destacada-' + n)}">${t}</div>`).join('')}</div>
    <div class="grilla">${GRILLA.map((n) => `<img src="${url(n)}">`).join('')}</div>`;
    fs.writeFileSync(path.join(SAL, '.vista.html'), html);
    const v = await nav.newPage({ viewport: { width: 1080, height: 800 } });
    await v.goto(pathToFileURL(path.join(SAL, '.vista.html')).href);
    await v.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
    await v.screenshot({ path: path.join(AQUI, 'vista-perfil.png'), fullPage: true });
    fs.unlinkSync(path.join(SAL, '.vista.html'));
    console.log(path.join(AQUI, 'vista-perfil.png'), '· vista del perfil');
  } finally { await nav.close(); }
  process.exit(codigo);
})();
