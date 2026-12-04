// Prueba del motor de torneos (torneos.js), sin navegador: zonas, sorteo, posiciones, cuadro y avance de los ganadores.
// Uso: node pruebas/torneos.js
const T = require('../torneos.js');
let bien = 0, mal = 0;
const ok = (c, m) => { if (c) { bien++; console.log('OK   ', m); } else { mal++; console.log('FALLA', m); } };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// un azar con semilla, para que el sorteo de las pruebas salga siempre igual
const semilla = (s) => () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
const parejas = (n, pre = 'p') => Array.from({ length: n }, (_, i) => ({ id: `${pre}${i}`, j1: `Uno${i}`, j2: `Dos${i}` }));
const cargar = (cat, p, s) => { cat.partidos[p.id] = { a: p.a.id, b: p.b.id, s }; };
const gana = (cat, p, quien) => cargar(cat, p, quien === 'a' ? [[6, 2], [6, 3]] : [[2, 6], [3, 6]]);

// ---------- Zonas: cómo se reparten ----------
ok(igual(T.tamanos(3, 3), [3]) && igual(T.tamanos(4, 3), [4]) && T.tamanos(5, 3) === null && igual(T.tamanos(6, 3), [3, 3]), 'zonas de 3: 3, 4, 5 (no se puede) y 6 parejas');
ok(igual(T.tamanos(7, 3), [3, 4]) && igual(T.tamanos(10, 3), [3, 3, 4]) && igual(T.tamanos(11, 3), [3, 4, 4]) && igual(T.tamanos(13, 3), [3, 3, 3, 4]), 'zonas de 3: lo que sobra va en zonas de 4, al final');
ok(igual(T.tamanos(8, 4), [4, 4]) && igual(T.tamanos(10, 4), [4, 3, 3]) && igual(T.tamanos(9, 4), [3, 3, 3]) && T.tamanos(5, 4) === null, 'zonas de 4: lo que falta va en zonas de 3');
ok(T.puedeSortear({ tipo: 'zonas' }, 5) !== '' && T.puedeSortear({ tipo: 'eliminacion' }, 5) === '' && T.puedeSortear({ tipo: 'liga' }, 2) !== '', 'avisa cuándo no se puede sortear');

// ---------- Sorteo ----------
const ids13 = parejas(13).map((p) => p.id);
const s13 = T.sortear({ tipo: 'zonas', tam: 3 }, ids13, semilla(7));
ok(s13 && igual(s13.zonas.map((z) => z.length), [3, 3, 3, 4]) && igual(s13.zonas.flat().sort(), ids13.slice().sort()), 'sorteo de 13 parejas: zonas 3-3-3-4 y cada pareja una vez');
ok(!igual(s13.zonas.flat(), ids13), 'el sorteo mezcla el orden de inscripción');
ok(T.sortear({ tipo: 'zonas' }, parejas(5).map((p) => p.id)) === null, 'sin zonas posibles, no sortea');

// ---------- Resultados ----------
ok(igual(T.leerResultado('6-1 / 7-6'), { s: [[6, 1], [7, 6]] }) && igual(T.leerResultado('6-4 4-6 11-9'), { s: [[6, 4], [4, 6], [11, 9]] }), 'lee resultados escritos a mano');
ok(T.ganador({ s: [[6, 4], [4, 6], [11, 9]] }) === 'a' && T.ganador({ s: [[3, 6], [6, 7]] }) === 'b' && T.ganador({ wo: 'a' }) === 'b', 'quién gana: sets, súper tie-break y w.o.');
ok(T.textoResultado({ s: [[6, 1], [7, 6]] }) === '6-1 / 7-6' && T.textoResultado({ wo: 'b' }) === 'w.o.', 'el resultado como se escribe');

// ---------- Zona de 3, todos contra todos ----------
{
  const pj = parejas(3), cat = { formato: { tipo: 'zonas', tam: 3, clasifican: 2 }, sorteo: { zonas: [pj.map((p) => p.id)] }, partidos: {} };
  let c = T.calcular(cat, pj);
  const z = c.zonas[0];
  ok(z.partidos.length === 3 && z.partidos.map((p) => p.num).join() === '1,2,3', 'zona de 3: tres partidos (P1 a P3)');
  ok(z.partidos[0].a.id === 'p0' && z.partidos[0].b.id === 'p1' && z.partidos[1].a.id === 'p1' && z.partidos[2].b.id === 'p2', 'zona de 3: 1 vs 2, 2 vs 3 y 1 vs 3, como la planilla');
  cargar(cat, z.partidos[0], [[6, 3], [6, 4]]);        // p0 le gana a p1
  cargar(cat, z.partidos[1], [[4, 6], [6, 3], [10, 7]]); // p1 le gana a p2
  cargar(cat, z.partidos[2], [[2, 6], [6, 7]]);        // p2 le gana a p0
  c = T.calcular(cat, pj);
  const t = c.zonas[0].tabla;
  ok(c.zonas[0].terminada && t.every((x) => x.pg === 1), 'zona de 3 con triple empate: todos ganaron uno');
  // p0: sets 2-2, games 6+6+2+6=20 a 3+4+6+7=20 → dif 0; p1: sets 2-2, games 3+4+4+6+10=27 a 6+6+6+3+7=28 → -1; p2: sets 2-2, games 6+3+7+6+7=29...
  ok(t[0].clasifica && t[1].clasifica && !t[2].clasifica && c.zonas[0].clasificados.length === 2, 'clasifican los dos primeros');
  const ord = t.map((x) => x.id).join();
  const dif = (x) => [x.sf - x.sc, x.gf - x.gc, x.gf];
  ok(t.every((x, i) => i === 0 || (dif(t[i - 1])[0] > dif(x)[0] || (dif(t[i - 1])[0] === dif(x)[0] && (dif(t[i - 1])[1] > dif(x)[1] || (dif(t[i - 1])[1] === dif(x)[1] && dif(t[i - 1])[2] >= dif(x)[2]))))), `desempate por sets, games y games a favor (${ord})`);
  ok(c.cuadro.length === 1 && c.cuadro[0].nombre === 'Final' && c.cuadro[0].partidos[0].a.id === t[0].id && c.cuadro[0].partidos[0].b.id === t[1].id, 'una zona con dos clasificados: final entre el 1.º y el 2.º');
}

// ---------- Zona de 4 con el sistema de cruces de la planilla ----------
{
  const pj = parejas(4), cat = { formato: { tipo: 'zonas', tam: 4, zona4: 'cruces', clasifican: 2 }, sorteo: { zonas: [pj.map((p) => p.id)] }, partidos: {} };
  let c = T.calcular(cat, pj), z = c.zonas[0];
  ok(z.partidos.length === 4 && z.partidos[2].a.et === 'Ganador P1' && z.partidos[2].b.et === 'Perdedor P2' && z.partidos[3].a.et === 'Ganador P2' && z.partidos[3].b.et === 'Perdedor P1', 'zona de 4: A-B, C-D y después ganador contra perdedor');
  gana(cat, z.partidos[0], 'a'); // p0 le gana a p1
  gana(cat, z.partidos[1], 'b'); // p3 le gana a p2
  c = T.calcular(cat, pj); z = c.zonas[0];
  ok(z.partidos[2].a.id === 'p0' && z.partidos[2].b.id === 'p2' && z.partidos[3].a.id === 'p3' && z.partidos[3].b.id === 'p1', 'zona de 4: el segundo partido se arma solo con los resultados');
  cargar(cat, z.partidos[2], [[6, 4], [6, 4]]); // p0 le gana a p2
  cargar(cat, z.partidos[3], [[6, 3], [3, 6], [8, 10]]); // p1 (lado b) le gana a p3 (venía de perder)
  c = T.calcular(cat, pj); z = c.zonas[0];
  ok(z.terminada && igual(z.clasificados.slice().sort(), ['p0', 'p1']), 'zona de 4: clasifican los dos que ganan el segundo partido');
  ok(z.clasificados[0] === 'p0', 'zona de 4: el 1.º es el de mejor diferencia de sets');
}
{
  const pj = parejas(4), cat = { formato: { tipo: 'zonas', tam: 4, zona4: 'todos', clasifican: 2 }, sorteo: { zonas: [pj.map((p) => p.id)] }, partidos: {} };
  ok(T.calcular(cat, pj).zonas[0].partidos.length === 6, 'zona de 4 todos contra todos: seis partidos');
}

// ---------- De las zonas al cuadro ----------
{
  const pj = parejas(9), cat = { formato: { tipo: 'zonas', tam: 3, clasifican: 2 }, sorteo: { zonas: [['p0', 'p1', 'p2'], ['p3', 'p4', 'p5'], ['p6', 'p7', 'p8']] }, partidos: {} };
  let c = T.calcular(cat, pj);
  ok(c.cuadro.map((r) => r.nombre).join() === 'Cuartos de final,Semifinales,Final', '3 zonas, 6 clasificados: cuadro de 8 con cuartos, semis y final');
  const q = c.cuadro[0].partidos;
  ok(q.filter((p) => p.bye).length === 2 && q.filter((p) => p.bye).every((p) => /^1º/.test(p.a.et)), 'los dos pases directos son para los mejores primeros');
  ok(q.find((p) => !p.bye).num === 10, 'los partidos del cuadro siguen la numeración de las zonas (P10…)');
  const mitad = (et) => { const i = q.findIndex((p) => p.a.et === et || p.b.et === et); return i < q.length / 2 ? 0 : 1; };
  ok(['A', 'B', 'C'].every((L) => mitad(`1º Zona ${L}`) !== mitad(`2º Zona ${L}`)), 'el 1.º y el 2.º de una misma zona van en mitades distintas del cuadro');
  // se juegan las zonas: en cada una gana todo el primero de la lista
  for (const z of c.zonas) for (const p of z.partidos) gana(cat, p, p.a.id === z.parejas[0] ? 'a' : p.b.id === z.parejas[0] ? 'b' : 'a');
  c = T.calcular(cat, pj);
  ok(c.zonas.every((z) => z.terminada) && c.cuadro[0].partidos.filter((p) => !p.bye).every((p) => p.jugable), 'con las zonas terminadas, el cuadro se llena solo');
  ok(c.cuadro[1].partidos.some((p) => p.a.id && /^p/.test(p.a.id)), 'el que pasa directo ya está en semifinales');
  // se juega el cuadro: siempre gana "a"
  for (let r = 0; r < c.cuadro.length; r++) { c = T.calcular(cat, pj); for (const p of c.cuadro[r].partidos) if (p.jugable && !p.ganador) gana(cat, p, 'a'); }
  c = T.calcular(cat, pj);
  ok(c.campeon && c.subcampeon && c.terminado, `hay campeón (${c.campeon}) y el torneo terminó`);
  // un resultado de zona que cambia: el cuadro se vuelve a armar y los partidos que cambiaron quedan por jugar
  const z0 = c.zonas[0], p1 = z0.partidos[0];
  cargar(cat, p1, p1.a.id === 'p0' ? [[0, 6], [0, 6]] : [[6, 0], [6, 0]]);
  cargar(cat, z0.partidos[2], [[0, 6], [0, 6]]);
  const c2 = T.calcular(cat, pj);
  ok(c2.zonas[0].clasificados[0] !== 'p0' && !c2.terminado, 'si cambia un resultado de zona, los cruces se rearman y lo de después queda por jugar');
}

// ---------- Eliminación directa ----------
{
  const pj = parejas(5), cat = { formato: { tipo: 'eliminacion', tercer: true }, sorteo: { orden: pj.map((p) => p.id) }, partidos: {} };
  let c = T.calcular(cat, pj);
  ok(c.cuadro.length === 3 && c.cuadro[0].partidos.filter((p) => p.bye).length === 3, '5 parejas: cuadro de 8 con 3 pases directos');
  ok(c.cuadro[0].partidos.filter((p) => !p.bye).length === 1 && c.cuadro[0].partidos.find((p) => !p.bye).num === 1, 'solo se juega un partido en la primera ronda (P1)');
  for (let r = 0; r < 3; r++) { c = T.calcular(cat, pj); for (const p of c.cuadro[r].partidos) if (p.jugable && !p.ganador) gana(cat, p, 'b'); }
  c = T.calcular(cat, pj);
  ok(c.campeon && c.tercer && c.tercer.jugable && !c.terminado, 'con partido por el 3.er puesto: falta jugarlo');
  gana(cat, c.tercer, 'a'); c = T.calcular(cat, pj);
  ok(c.terminado && c.tercero, 'con el 3.er puesto jugado, terminó');
  // w.o.
  const pj2 = parejas(2), cat2 = { formato: { tipo: 'eliminacion' }, sorteo: { orden: ['p0', 'p1'] }, partidos: {} };
  const f2 = T.calcular(cat2, pj2).cuadro[0].partidos[0];
  cat2.partidos[f2.id] = { a: f2.a.id, b: f2.b.id, wo: 'a' };
  ok(T.calcular(cat2, pj2).campeon === 'p1', 'w.o.: gana el que se presentó');
}

// ---------- Todos contra todos (liga) ----------
{
  const pj = parejas(4), cat = { formato: { tipo: 'liga' }, sorteo: { zonas: [pj.map((p) => p.id)] }, partidos: {} };
  let c = T.calcular(cat, pj);
  ok(c.zonas[0].partidos.length === 6 && !c.cuadro.length, 'liga de 4: seis partidos y sin cuadro');
  for (const p of c.zonas[0].partidos) gana(cat, p, p.a.id < p.b.id ? 'a' : 'b');
  c = T.calcular(cat, pj);
  ok(c.campeon === 'p0' && c.subcampeon === 'p1' && c.terminado, 'liga: campeón el primero de la tabla');
  const pj5 = parejas(5);
  ok(T.calcular({ formato: { tipo: 'liga' }, sorteo: { zonas: [pj5.map((p) => p.id)] }, partidos: {} }, pj5).zonas[0].partidos.length === 10, 'liga de 5: diez partidos');
}

// ---------- El ejemplo ----------
{
  const { torneo, parejas: pj } = T.ejemplo('2026-12-04');
  const c5 = T.calcular(torneo.categorias[0], pj.filter((p) => p.cat === '5ta'));
  ok(c5.zonas.length === 3 && c5.zonas[0].terminada && !c5.zonas[1].terminada && c5.cuadro.length === 3, 'el torneo de ejemplo: zonas en juego y el cuadro esperando');
  ok(T.estado(torneo.categorias[1], pj) === 'inscripcion' && T.estado(torneo.categorias[0], pj) === 'en-juego', 'el ejemplo: una categoría en juego y otra con la inscripción abierta');
  ok(T.link('Torneo de Verano 2026 · 5ta') === 'torneo-de-verano-2026-5ta', 'el link del torneo');
}

console.log(mal ? `\n${mal} FALLAS (${bien} bien)` : `\nTODO OK (${bien} comprobaciones)`);
process.exit(mal ? 1 : 0);
