#!/usr/bin/env node
// Arma piezas de la marca Bookea en PNG al tamaño exacto de cada red, con plantillas/pieza.html y Chromium (Playwright).
//
// Una pieza:
//   node render.js --formato posteo --estilo noche --rotulo "Para negocios" \
//     --titulo "Cada turno vacío es" --resaltado "plata que no vuelve." --boton "Sumá tu negocio" --salida posteo.png
// Varias (un JSON con una lista de piezas; cada una con sus campos y "salida"; las rutas, relativas al JSON):
//   node render.js --lote piezas.json
//
// Campos: formato (posteo 1080×1350, cuadrado 1080×1080, historia 1080×1920, og 1200×630, banner 1500×500,
// perfil 1080×1080), estilo (noche, crema, blanco, naranja), motivo (ranura, ninguno), rotulo, titulo, resaltado,
// texto, boton, foto (ruta a una imagen local), foco (posición de la foto, ej. "50% 30%"), credito (crédito de la foto),
// esquina (rótulo chico arriba a la derecha), pie (por defecto "bookea.ar"), salida, escala (1 por defecto; 2 = doble).
// Captura de la app (en vez de la grilla o la foto): captura (ruta a la imagen), marco (celu o compu), recorte ("y0,y1" o
// "x0,y0,x1,y1", fracciones de la imagen), pin ("x,y" dentro del recorte: un círculo naranja que señala), url (la barra de la compu).
// Portada de destacada (formato destacada, 1080×1920): icono (b, calendario, celu, local, pregunta, pelota, tijera).
// Con foto: disposicion (arriba, completa o lado) y altoFoto (cuánto ocupa la foto de arriba, ej. "66%").
// Sale con 1 si alguna pieza tiene un aviso (texto que no entra, letras que no cargaron), con 2 si los datos están mal.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const FORMATOS = { posteo: [1080, 1350], cuadrado: [1080, 1080], historia: [1080, 1920], og: [1200, 630], banner: [1500, 500], perfil: [1080, 1080], destacada: [1080, 1920] };
const ESTILOS = ['noche', 'crema', 'blanco', 'naranja'];
const MOTIVOS = ['ranura', 'ninguno'];
const PLANTILLA = path.join(__dirname, '..', 'plantillas', 'pieza.html');

function leerArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error(`No entiendo "${a}": los datos van como --campo valor`);
    const k = a.slice(2), v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) throw new Error(`Falta el valor de --${k}`);
    o[k] = v; i++;
  }
  return o;
}

function revisar(p, i) {
  const donde = i === undefined ? '' : ` (pieza ${i + 1})`;
  p.formato = p.formato || 'posteo'; p.estilo = p.estilo || 'noche'; p.motivo = p.motivo || 'ranura';
  if (!FORMATOS[p.formato]) throw new Error(`Formato "${p.formato}" no existe${donde}. Usá: ${Object.keys(FORMATOS).join(', ')}`);
  if (!ESTILOS.includes(p.estilo)) throw new Error(`Estilo "${p.estilo}" no existe${donde}. Usá: ${ESTILOS.join(', ')}`);
  if (!MOTIVOS.includes(p.motivo)) throw new Error(`Motivo "${p.motivo}" no existe${donde}. Usá: ${MOTIVOS.join(', ')}`);
  for (const k of ['foto', 'captura']) if (p[k]) {
    const f = path.resolve(p[k]);
    if (!fs.existsSync(f)) throw new Error(`No encuentro la ${k} ${f}${donde}`);
    p[k] = pathToFileURL(f).href;
  }
  p.salida = path.resolve(p.salida || `bookea-${p.formato}-${p.estilo}.png`);
  p.escala = Number(p.escala || 1);
  if (!(p.escala >= 1 && p.escala <= 3)) throw new Error(`La escala va de 1 a 3${donde}`);
  return p;
}

(async () => {
  let piezas;
  try {
    const args = leerArgs(process.argv.slice(2));
    if (args.lote) {
      const lista = JSON.parse(fs.readFileSync(path.resolve(args.lote), 'utf8'));
      if (!Array.isArray(lista) || !lista.length) throw new Error('El lote tiene que ser una lista de piezas');
      const base = path.dirname(path.resolve(args.lote));
      piezas = lista.map((p, i) => revisar({ ...p, foto: p.foto && path.resolve(base, p.foto), captura: p.captura && path.resolve(base, p.captura), salida: p.salida && path.resolve(base, p.salida) }, i));
    } else piezas = [revisar(args)];
  } catch (e) { console.error('ERROR:', e.message); process.exit(2); }

  const { chromium } = require('playwright');
  const nav = await chromium.launch();
  let avisos = 0;
  try {
    for (const p of piezas) {
      const [w, h] = FORMATOS[p.formato];
      const pag = await nav.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: p.escala });
      const errs = [];
      pag.on('pageerror', (e) => errs.push(e.message));
      pag.on('requestfailed', (r) => errs.push('no cargó ' + r.url()));
      const datos = { ...p }; delete datos.salida; delete datos.escala;
      await pag.goto(pathToFileURL(PLANTILLA).href + '#' + encodeURIComponent(JSON.stringify(datos)), { waitUntil: 'load' });
      await pag.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
      const r = await pag.evaluate(() => window.ajustar());
      const fuentes = await pag.evaluate(() => [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))]);
      fs.mkdirSync(path.dirname(p.salida), { recursive: true });
      await pag.screenshot({ path: p.salida, clip: { x: 0, y: 0, width: w, height: h } });
      await pag.close();
      const notas = [];
      if (r.desborda) notas.push('AVISO: algo no entra en la pieza, acortá el texto');
      if (r.arteChica) notas.push('AVISO: el texto deja poco lugar para la B, acortalo o usá --motivo ninguno');
      if (r.escala < 0.7) notas.push(`AVISO: el título se achicó al ${Math.round(r.escala * 100)} %, conviene acortarlo`);
      if (!['perfil', 'destacada'].includes(p.formato) && !['Inter Tight', 'Archivo'].every((f) => fuentes.includes(f))) notas.push('AVISO: no cargaron todas las letras');
      if (errs.length) notas.push('ERRORES: ' + errs.join(' | '));
      avisos += notas.length;
      console.log(`${p.salida} · ${w * p.escala}×${h * p.escala} · título ${r.lineas} líneas al ${Math.round(r.escala * 100)} %${notas.length ? '\n  ' + notas.join('\n  ') : ''}`);
    }
  } finally { await nav.close(); }
  process.exit(avisos ? 1 : 0);
})();
