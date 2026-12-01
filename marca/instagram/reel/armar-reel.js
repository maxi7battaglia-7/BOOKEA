// Arma el Reel "Esto es Bookea" (marca/instagram/reel/reel.html): una foto por cuadro con Playwright, a 30 cuadros
// por segundo, pasadas a ffmpeg (H.264, 1080×1920, sin sonido: la música se elige en Instagram). Sale en
// marca/instagram/salida/reel-presentacion.mp4, con sus portadas (reel-portada.png y reel-portada-b.png).
// Uso: node marca/instagram/reel/armar-reel.js
//      node marca/instagram/reel/armar-reel.js --cuadros 1,3.5,7 --a carpeta   (solo esos segundos, en PNG, para mirarlos)
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const AQUI = __dirname, SAL = path.join(AQUI, '..', 'salida');
const FPS = 30;
// las portadas: la pregunta (la que va) y otra con la B ya armada y el lema
const PORTADAS = [[2.0, 'reel-portada.png'], [4.75, 'reel-portada-b.png']];
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };

(async () => {
  const nav = await chromium.launch();
  const p = await nav.newPage({ viewport: { width: 1080, height: 1920 } });
  const errores = []; p.on('pageerror', (e) => errores.push(e.message));
  await p.goto(pathToFileURL(path.join(AQUI, 'reel.html')).href);
  await p.evaluate(() => window.listo);
  const cuadro = async (t, opciones = {}) => { await p.evaluate((x) => render(x), t); return p.screenshot({ type: 'png', ...opciones }); };
  try {
    if (arg('--cuadros')) {
      const dir = path.resolve(arg('--a') || '.'); fs.mkdirSync(dir, { recursive: true });
      for (const s of arg('--cuadros').split(',').map(Number)) await cuadro(s, { path: path.join(dir, `cuadro-${s.toFixed(2)}.png`) });
      console.log('cuadros en', dir);
    } else {
      fs.mkdirSync(SAL, { recursive: true });
      const dur = await p.evaluate(() => window.DUR), total = Math.round(dur * FPS), mp4 = path.join(SAL, 'reel-presentacion.mp4');
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
        '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow', '-r', String(FPS), '-movflags', '+faststart', mp4],
      { stdio: ['pipe', 'inherit', 'inherit'] });
      const fin = new Promise((ok, mal) => ff.on('close', (c) => (c === 0 ? ok() : mal(new Error('ffmpeg salió con ' + c)))));
      for (let i = 0; i < total; i++) {
        const png = await cuadro(i / FPS);
        if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
        if (i % 60 === 0) process.stdout.write(`\r${i}/${total} cuadros`);
      }
      ff.stdin.end(); await fin;
      console.log(`\r${total}/${total} cuadros · ${mp4} (${(fs.statSync(mp4).size / 1048576).toFixed(1)} MB)`);
      for (const [s, n] of PORTADAS) { await cuadro(s, { path: path.join(SAL, n) }); console.log(path.join(SAL, n), '· portada'); }
    }
    if (errores.length) { console.error('errores en la página:', errores); process.exitCode = 1; }
  } finally { await nav.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
