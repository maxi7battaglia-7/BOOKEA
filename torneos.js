// Bookea — torneos (pedido del dueño, 4/12): el motor que arma las zonas, sortea, calcula las posiciones y el cuadro,
// y hace avanzar solo al que gana cada partido. Lo usan el panel (admin.html: el dueño arma el torneo y carga los
// resultados) y la página (index.html: la vista pública del torneo); también corre en Node para las pruebas
// (pruebas/torneos.js). No guarda nada: con la categoría y sus parejas devuelve todo calculado.
//
// El formato sale de la planilla del Circuito Tunuyanino de Pádel que mandó el dueño:
//   · Zonas de 3: todos contra todos (1 vs 2, 2 vs 3, 1 vs 3).
//   · Zonas de 4, "sistema de cruces": A vs B y C vs D; después el ganador de A-B contra el perdedor de C-D, y el
//     ganador de C-D contra el perdedor de A-B. Clasifican los dos que ganan ese segundo partido.
//   · Orden en la zona: partidos ganados, diferencia de sets, diferencia de games, games a favor y, si sigue igual,
//     el orden del sorteo.
//   · Después, cuadro de eliminación directa (octavos, cuartos, semis, final) con "1º Zona C vs 2º Zona B",
//     "Ganador P9"… y cada partido con día, hora y cancha.
// Además: zonas de 4 todos contra todos, eliminación directa desde el principio (con pases directos si no da justo),
// todos contra todos en una sola zona (liga), 1 o 2 clasificados por zona y partido por el 3.er puesto.
//
// Datos de una categoría (lo que se guarda en la base, dentro de torneos.categorias):
//   { id, nombre, cupo, formato: { tipo: "zonas"|"eliminacion"|"liga", tam: 3|4, zona4: "cruces"|"todos",
//     clasifican: 1|2, tercer: bool }, sorteo: { zonas: [[idPareja…]…] } | { orden: [idPareja…] } | null,
//     partidos: { clave: { a, b, s: [[6,3],[6,4]], wo: "a"|"b", dia, hora, cancha } } }
// Una pareja: { id, j1, j2 }. Un resultado vale solo si se cargó con las mismas dos parejas (a y b): si un resultado
// de antes cambia quién juega un partido del cuadro, ese partido vuelve a quedar por jugar.
(function (raiz) {
  "use strict";

  const FORMATOS = {
    zonas: { nombre: "Zonas y después cuadro", corto: "Zonas + cuadro" },
    eliminacion: { nombre: "Eliminación directa", corto: "Eliminación directa" },
    liga: { nombre: "Todos contra todos", corto: "Todos contra todos" },
  };
  const FORMATO_BASE = { tipo: "zonas", tam: 3, zona4: "cruces", clasifican: 2, tercer: false };
  const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  const formatoDe = (f) => {
    f = Object.assign({}, FORMATO_BASE, f || {});
    if (!FORMATOS[f.tipo]) f.tipo = "zonas";
    f.tam = +f.tam === 4 ? 4 : 3;
    f.zona4 = f.zona4 === "todos" ? "todos" : "cruces";
    f.clasifican = +f.clasifican === 1 ? 1 : 2;
    f.tercer = !!f.tercer;
    return f;
  };

  // Cómo se reparten n parejas en zonas: de 3 (las que sobran, en zonas de 4) o de 4 (las que faltan, en zonas de 3).
  // null si no se puede (por ejemplo 5 parejas: no da ni de 3 ni de 4).
  function tamanos(n, tam) {
    if (n < 3) return null;
    if (tam === 4) {
      const z = Math.ceil(n / 4), tres = 4 * z - n;
      return tres > z ? null : Array.from({ length: z }, (_, i) => (i < z - tres ? 4 : 3));
    }
    const z = Math.floor(n / 3), r = n % 3;
    return r > z ? null : Array.from({ length: z }, (_, i) => (i >= z - r ? 4 : 3));
  }

  // ¿Se puede sortear con n parejas? Devuelve el motivo si no.
  function puedeSortear(formato, n) {
    const f = formatoDe(formato);
    if (n < 2) return "Hacen falta al menos 2 parejas.";
    if (f.tipo === "liga") return n < 3 ? "Para todos contra todos hacen falta al menos 3 parejas." : "";
    if (f.tipo === "zonas" && !tamanos(n, f.tam)) {
      return n < 3 ? "Para jugar con zonas hacen falta al menos 3 parejas."
        : `Con ${n} parejas no se pueden armar zonas de 3 o de 4: elegí eliminación directa o todos contra todos, o esperá a que se sume otra pareja.`;
    }
    return "";
  }

  // Mezcla al azar (Fisher-Yates). azar: una función como Math.random (en las pruebas, una con semilla)
  function mezclar(lista, azar = Math.random) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // El sorteo: las parejas mezcladas y repartidas en zonas (o en el orden del cuadro). null si no se puede.
  function sortear(formato, ids, azar = Math.random) {
    const f = formatoDe(formato), m = mezclar(ids, azar);
    if (puedeSortear(f, m.length)) return null;
    if (f.tipo === "eliminacion") return { orden: m };
    if (f.tipo === "liga") return { zonas: [m] };
    const zonas = [];
    let i = 0;
    for (const t of tamanos(m.length, f.tam)) { zonas.push(m.slice(i, i + t)); i += t; }
    return { zonas };
  }

  // ---------- Resultados ----------
  // Un resultado: { s: [[6,1],[7,6]] } (games de "a" y de "b" en cada set; el 3.º puede ser el súper tie-break) o
  // { wo: "a" } (no se presentó "a": gana "b"). El w.o. cuenta como 6-0 / 6-0 para las posiciones.
  function leerResultado(txt) {
    const t = String(txt || "").trim();
    if (!t) return null;
    if (/^w\.?\s*o\.?\s*a$/i.test(t)) return { wo: "a" };
    if (/^w\.?\s*o\.?\s*b$/i.test(t)) return { wo: "b" };
    const s = [...t.matchAll(/(\d{1,2})\s*[-–:]\s*(\d{1,2})/g)].map((x) => [+x[1], +x[2]]).filter(([a, b]) => a !== b).slice(0, 5);
    return s.length ? { s } : null;
  }
  const sets = (r) => (r && Array.isArray(r.s) ? r.s.filter((x) => Array.isArray(x) && x.length === 2 && x[0] !== x[1]) : []);
  function ganador(r) {
    if (!r) return null;
    if (r.wo === "a") return "b";
    if (r.wo === "b") return "a";
    let a = 0, b = 0;
    for (const [x, y] of sets(r)) (x > y ? a++ : b++);
    return a > b ? "a" : b > a ? "b" : null;
  }
  function textoResultado(r, desde = "a") {
    if (!r) return "";
    if (r.wo) return "w.o.";
    return sets(r).map(([x, y]) => (desde === "a" ? `${x}-${y}` : `${y}-${x}`)).join(" / ");
  }
  // sets y games de cada lado (con el w.o. como 6-0 / 6-0)
  function cuentas(r) {
    const g = ganador(r);
    if (r && r.wo) return g === "a" ? { sa: 2, sb: 0, ga: 12, gb: 0 } : { sa: 0, sb: 2, ga: 0, gb: 12 };
    const o = { sa: 0, sb: 0, ga: 0, gb: 0 };
    for (const [x, y] of sets(r)) { if (x > y) o.sa++; else o.sb++; o.ga += x; o.gb += y; }
    return o;
  }

  // ---------- Partidos de una zona ----------
  // Todos contra todos con el método del círculo (en zonas de 3, como la planilla: 1 vs 2, 2 vs 3, 1 vs 3)
  function rondaRobin(n) {
    if (n === 3) return [[0, 1], [1, 2], [0, 2]];
    if (n === 4) return [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
    const t = n % 2 ? [...Array(n).keys(), -1] : [...Array(n).keys()], m = t.length, out = [];
    for (let r = 0; r < m - 1; r++) {
      for (let i = 0; i < m / 2; i++) { const a = t[i], b = t[m - 1 - i]; if (a >= 0 && b >= 0) out.push(a < b ? [a, b] : [b, a]); }
      t.splice(1, 0, t.pop());
    }
    return out;
  }

  const nombre = (p) => (p ? [p.j1, p.j2].filter(Boolean).join(" / ") : "");
  const sig2 = (n) => { let p = 1; while (p < n) p *= 2; return p; };
  // Las posiciones del cuadro: qué cabeza de serie va en cada lugar (1 contra la última, y así)
  function lugares(P) {
    let s = [1];
    while (s.length < P) { const m = s.length * 2 + 1; s = s.flatMap((x) => [x, m - x]); }
    return s;
  }
  const NOMBRE_RONDA = (partidos) => ({ 1: "Final", 2: "Semifinales", 4: "Cuartos de final", 8: "Octavos de final", 16: "16avos de final", 32: "32avos de final" }[partidos] || "Ronda");

  // ---------- Todo calculado ----------
  // cat: la categoría (con formato, sorteo y partidos); parejas: las de esa categoría ({ id, j1, j2 }).
  function calcular(cat, parejas) {
    const f = formatoDe(cat && cat.formato), sorteo = cat && cat.sorteo, guardados = (cat && cat.partidos) || {};
    const porId = new Map((parejas || []).map((p) => [p.id, p]));
    const out = { formato: f, sorteado: false, zonas: [], cuadro: [], tercer: null, partidos: [], campeon: null, subcampeon: null, tercero: null, terminado: false };
    if (!sorteo || (!Array.isArray(sorteo.zonas) && !Array.isArray(sorteo.orden))) return out;
    // si después del sorteo alguien se dio de baja, su lugar queda vacío (gana el otro por w.o. si hace falta)
    const existe = (id) => porId.has(id);
    out.sorteado = true;
    let num = 0;
    const lado = (id, et) => ({ id: id && existe(id) ? id : null, et: id && existe(id) ? nombre(porId.get(id)) : et || "A definir" });
    // un partido: con sus dos lados resueltos, su resultado (si se cargó con esas dos parejas) y quién ganó
    const partido = (clave, a, b, extra) => {
      const g = guardados[clave] || {};
      const p = Object.assign({ id: clave, num: null, a, b, res: null, ganador: null, gan: null, per: null, bye: false, jugable: !!(a.id && b.id),
        cuando: { dia: g.dia || "", hora: g.hora || "", cancha: g.cancha || "" } }, extra || {});
      if (p.jugable && g.a === a.id && g.b === b.id && (g.wo || sets(g).length)) {
        const r = g.wo ? { wo: g.wo } : { s: sets(g) }, gg = ganador(r);
        if (gg) { p.res = r; p.ganador = gg; p.gan = gg === "a" ? a.id : b.id; p.per = gg === "a" ? b.id : a.id; }
      }
      if (!p.bye) p.num = ++num;
      out.partidos.push(p);
      return p;
    };

    // --- zonas (o la liga, una sola zona) ---
    if (Array.isArray(sorteo.zonas)) {
      sorteo.zonas.forEach((ids, zi) => {
        const letra = LETRAS[zi] || String(zi + 1), z = { letra, parejas: ids.slice(), partidos: [], tabla: [], terminada: false, clasificados: [] };
        const L = (i) => lado(ids[i], `Pareja ${i + 1}`);
        const cruces = f.tipo === "zonas" && ids.length === 4 && f.zona4 === "cruces";
        if (cruces) {
          const p1 = partido(`Z${zi}-0`, L(0), L(1), { zona: zi });
          const p2 = partido(`Z${zi}-1`, L(2), L(3), { zona: zi });
          const de = (p, quien, et) => { const id = quien === "gan" ? p.gan : p.per; return id ? lado(id) : { id: null, et }; };
          const p3 = partido(`Z${zi}-2`, de(p1, "gan", `Ganador P${p1.num}`), de(p2, "per", `Perdedor P${p2.num}`), { zona: zi });
          const p4 = partido(`Z${zi}-3`, de(p2, "gan", `Ganador P${p2.num}`), de(p1, "per", `Perdedor P${p1.num}`), { zona: zi });
          z.partidos.push(p1, p2, p3, p4);
        } else {
          rondaRobin(ids.length).forEach(([i, j], k) => z.partidos.push(partido(`Z${zi}-${k}`, L(i), L(j), { zona: zi })));
        }
        // la tabla: partidos jugados, ganados, sets y games
        const fila = new Map(ids.map((id, i) => [id, { id, orden: i, pj: 0, pg: 0, pp: 0, sf: 0, sc: 0, gf: 0, gc: 0 }]));
        for (const p of z.partidos) {
          if (!p.ganador) continue;
          const c = cuentas(p.res), fa = fila.get(p.a.id), fb = fila.get(p.b.id);
          if (fa) { fa.pj++; fa.sf += c.sa; fa.sc += c.sb; fa.gf += c.ga; fa.gc += c.gb; if (p.ganador === "a") fa.pg++; else fa.pp++; }
          if (fb) { fb.pj++; fb.sf += c.sb; fb.sc += c.sa; fb.gf += c.gb; fb.gc += c.ga; if (p.ganador === "b") fb.pg++; else fb.pp++; }
        }
        const porNumeros = (x, y) => (y.sf - y.sc) - (x.sf - x.sc) || (y.gf - y.gc) - (x.gf - x.gc) || y.gf - x.gf || x.orden - y.orden;
        z.terminada = z.partidos.length > 0 && z.partidos.every((p) => p.ganador);
        let tabla;
        if (cruces) {
          // clasifican los dos que ganan el segundo partido; el orden entre ellos, por sets, games y sorteo
          const [, , p3, p4] = z.partidos, arriba = [p3.gan, p4.gan].filter(Boolean), abajo = [p3.per, p4.per].filter(Boolean);
          const filas = [...fila.values()];
          const ord = (lista) => filas.filter((x) => lista.includes(x.id)).sort(porNumeros);
          tabla = ord(arriba).concat(ord(abajo), filas.filter((x) => !arriba.includes(x.id) && !abajo.includes(x.id)).sort((x, y) => y.pg - x.pg || porNumeros(x, y)));
        } else {
          const cara = (x, y) => { // si quedan dos iguales en todo, manda el partido entre ellos
            const p = z.partidos.find((q) => q.ganador && ((q.a.id === x.id && q.b.id === y.id) || (q.a.id === y.id && q.b.id === x.id)));
            return p ? (p.gan === x.id ? -1 : 1) : 0;
          };
          tabla = [...fila.values()].sort((x, y) => y.pg - x.pg || (y.sf - y.sc) - (x.sf - x.sc) || (y.gf - y.gc) - (x.gf - x.gc) || y.gf - x.gf || cara(x, y) || x.orden - y.orden);
        }
        const cuantos = f.tipo === "liga" ? 3 : Math.min(f.clasifican, ids.length);
        tabla.forEach((x, i) => { x.pos = i + 1; x.clasifica = z.terminada && f.tipo === "zonas" && i < cuantos; });
        z.tabla = tabla;
        z.clasificados = z.terminada ? tabla.slice(0, f.tipo === "zonas" ? cuantos : 0).map((x) => x.id) : [];
        out.zonas.push(z);
      });
    }

    // --- el cuadro ---
    let entradas = [];
    if (f.tipo === "eliminacion" && Array.isArray(sorteo.orden)) {
      entradas = sorteo.orden.map((id, i) => ({ id: existe(id) ? id : null, et: existe(id) ? nombre(porId.get(id)) : `Pareja ${i + 1}` }));
    } else if (f.tipo === "zonas" && out.zonas.length) {
      const Z = out.zonas.length, k = f.clasifican;
      const primeros = out.zonas.map((z) => lado(z.clasificados[0], `1º Zona ${z.letra}`));
      const segundos = k === 2 ? out.zonas.map((z) => lado(z.clasificados[1], `2º Zona ${z.letra}`)) : [];
      // una sola zona con un clasificado: ese es el campeón, no hay cuadro
      if (!(Z === 1 && k === 1)) {
        const Q = Z * k, P = sig2(Q), pos = lugares(P), mitad = {};
        pos.forEach((semilla, i) => (mitad[semilla] = i < P / 2 ? 0 : 1));
        const porSemilla = {};
        primeros.forEach((e, i) => (porSemilla[i + 1] = e));
        // los segundos, en la mitad del cuadro contraria a la del primero de su zona (así no se cruzan antes de la final)
        const libres = Array.from({ length: Q - Z }, (_, i) => Z + 1 + i);
        segundos.forEach((e, i) => {
          let j = libres.findIndex((s) => mitad[s] !== mitad[i + 1]);
          if (j < 0) j = 0;
          porSemilla[libres.splice(j, 1)[0]] = e;
        });
        entradas = Array.from({ length: Q }, (_, i) => porSemilla[i + 1]);
      }
    }
    if (entradas.length >= 2) {
      const P = sig2(entradas.length), pos = lugares(P), R = Math.log2(P);
      let prev = [];
      for (let r = 0; r < R; r++) {
        const n = P / 2 ** (r + 1), ronda = { nombre: NOMBRE_RONDA(n), partidos: [] };
        for (let i = 0; i < n; i++) {
          let a, b;
          if (r === 0) {
            const ea = entradas[pos[2 * i] - 1], eb = entradas[pos[2 * i + 1] - 1];
            a = ea ? { id: ea.id, et: ea.et } : { id: null, et: "Pasa directo", bye: true };
            b = eb ? { id: eb.id, et: eb.et } : { id: null, et: "Pasa directo", bye: true };
          } else {
            const pa = prev[2 * i], pb = prev[2 * i + 1];
            const sale = (p) => (p.bye ? (p.a.bye ? { id: p.b.id, et: p.b.et } : { id: p.a.id, et: p.a.et })
              : p.gan ? { id: p.gan, et: nombre(porId.get(p.gan)) } : { id: null, et: `Ganador P${p.num}` });
            a = sale(pa); b = sale(pb);
          }
          const bye = !!(a.bye || b.bye);
          ronda.partidos.push(partido(`C${r}-${i}`, a, b, { ronda: r, bye, jugable: !bye && !!(a.id && b.id) }));
        }
        // un pase directo: el que tiene rival "Pasa directo" sigue a la ronda siguiente sin jugar
        ronda.partidos.forEach((p) => { if (p.bye) { p.jugable = false; p.gan = p.a.bye ? p.b.id : p.a.id; } });
        out.cuadro.push(ronda);
        prev = ronda.partidos;
      }
      const final = prev[0];
      if (final && final.ganador) { out.campeon = final.gan; out.subcampeon = final.per; }
      if (f.tercer && out.cuadro.length >= 2) {
        const semis = out.cuadro[out.cuadro.length - 2].partidos;
        const perd = (p) => (p.per ? { id: p.per, et: nombre(porId.get(p.per)) } : { id: null, et: p.bye ? "—" : `Perdedor P${p.num}` });
        out.tercer = partido("C3P", perd(semis[0]), perd(semis[1]), { ronda: out.cuadro.length - 1, tercerPuesto: true });
        if (out.tercer.ganador) out.tercero = out.tercer.gan;
      }
      out.terminado = !!(out.campeon && (!out.tercer || out.tercer.ganador));
    } else if (out.zonas.length === 1 && (f.tipo === "liga" || f.clasifican === 1) && out.zonas[0].terminada) {
      // liga (o una sola zona con un clasificado): campeón el primero de la tabla
      out.campeon = out.zonas[0].tabla[0].id; out.subcampeon = (out.zonas[0].tabla[1] || {}).id || null; out.tercero = (out.zonas[0].tabla[2] || {}).id || null;
      out.terminado = true;
    }
    return out;
  }

  // En qué anda la categoría: inscripción (sin sortear), en juego o terminada
  function estado(cat, parejas) {
    if (!cat || !cat.sorteo) return "inscripcion";
    return calcular(cat, parejas).terminado ? "terminado" : "en-juego";
  }

  // Las fechas de un torneo, para leer: "5 al 7 de diciembre", "30 de noviembre al 2 de diciembre", "5 de diciembre"
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function fechas(desde, hasta) {
    const p = (f) => (/^\d{4}-\d{2}-\d{2}/.test(f || "") ? { d: +f.slice(8, 10), m: +f.slice(5, 7) - 1 } : null);
    const a = p(desde), b = p(hasta);
    if (!a && !b) return "";
    if (!a || !b || (a.d === b.d && a.m === b.m)) { const x = a || b; return `${x.d} de ${MESES[x.m]}`; }
    return a.m === b.m ? `${a.d} al ${b.d} de ${MESES[a.m]}` : `${a.d} de ${MESES[a.m]} al ${b.d} de ${MESES[b.m]}`;
  }
  // El día de un partido, corto: "Vie 5/12"
  const DIAS_C = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  function diaCorto(f) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(f || "")) return "";
    const d = new Date(f.slice(0, 10) + "T12:00:00");
    return `${DIAS_C[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
  }
  const cuando = (c) => [diaCorto(c && c.dia), c && c.hora, c && c.cancha].filter(Boolean).join(" · ");

  // El link de un torneo (bookea.ar/club/link): minúsculas, sin tildes, con guiones
  const link = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

  // Un torneo de ejemplo (para la vista previa, la copia sin internet y el panel de prueba): una categoría ya
  // sorteada con zonas de 3 y de 4 y algunos resultados, y otra con la inscripción abierta. Los nombres son inventados.
  function ejemplo(hoy) {
    const base = hoy ? new Date(hoy + "T12:00:00") : new Date();
    const dia = (n) => { const d = new Date(base.getTime() + n * 864e5); return d.toISOString().slice(0, 10); };
    const AP = ["Gómez", "Ruiz", "Paz", "Ledesma", "Ortiz", "Navarro", "Sosa", "Ferreyra", "Aguirre", "Molina", "Rojas", "Benítez", "Castro", "Vera",
      "Medina", "Herrera", "Suárez", "Acosta", "Giménez", "Romero", "Torres", "Quiroga", "Videla", "Lucero"];
    const parejas = [];
    for (let i = 0; i < 10; i++) parejas.push({ id: `e5-${i}`, cat: "5ta", j1: AP[2 * i], j2: AP[2 * i + 1] });
    for (let i = 0; i < 4; i++) parejas.push({ id: `e6-${i}`, cat: "6ta", j1: AP[(3 * i + 4) % AP.length], j2: AP[(5 * i + 9) % AP.length] });
    const cat5 = { id: "5ta", nombre: "5ta categoría", cupo: 16, formato: { tipo: "zonas", tam: 3, zona4: "cruces", clasifican: 2, tercer: false },
      sorteo: { zonas: [["e5-0", "e5-1", "e5-2"], ["e5-3", "e5-4", "e5-5"], ["e5-6", "e5-7", "e5-8", "e5-9"]] }, partidos: {} };
    const res = (clave, a, b, s, d, h, c) => (cat5.partidos[clave] = { a, b, s, dia: dia(d), hora: h, cancha: c });
    res("Z0-0", "e5-0", "e5-1", [[6, 3], [6, 4]], 0, "18:00", "Cancha 1");
    res("Z0-1", "e5-1", "e5-2", [[4, 6], [6, 3], [10, 7]], 0, "19:30", "Cancha 1");
    res("Z0-2", "e5-0", "e5-2", [[6, 2], [7, 5]], 0, "21:00", "Cancha 1");
    res("Z1-0", "e5-3", "e5-4", [[7, 6], [6, 4]], 0, "18:00", "Cancha 2");
    res("Z1-1", "e5-4", "e5-5", [[3, 6], [2, 6]], 0, "19:30", "Cancha 2");
    cat5.partidos["Z1-2"] = { dia: dia(1), hora: "18:00", cancha: "Cancha 2" };
    res("Z2-0", "e5-6", "e5-7", [[6, 1], [6, 2]], 0, "18:00", "Cancha 3");
    res("Z2-1", "e5-8", "e5-9", [[6, 4], [3, 6], [8, 10]], 0, "19:30", "Cancha 3");
    cat5.partidos["Z2-2"] = { dia: dia(1), hora: "19:30", cancha: "Cancha 3" };
    cat5.partidos["Z2-3"] = { dia: dia(1), hora: "21:00", cancha: "Cancha 3" };
    const cat6 = { id: "6ta", nombre: "6ta categoría", cupo: 12, formato: { tipo: "zonas", tam: 3, zona4: "cruces", clasifican: 2, tercer: false }, sorteo: null, partidos: {} };
    const torneo = { id: "ejemplo", link: "torneo-de-verano", nombre: "Torneo de Verano", desde: dia(0), hasta: dia(2),
      descripcion: "Torneo de parejas por categoría. Zonas de 3 (o de 4) y después cuadro de eliminación directa. Partidos a 2 sets con súper tie-break.",
      publicado: true, inscripcion: true, categorias: [cat5, cat6] };
    return { torneo, parejas };
  }

  const API = { FORMATOS, FORMATO_BASE, formatoDe, tamanos, puedeSortear, mezclar, sortear, leerResultado, ganador, textoResultado, cuentas,
    rondaRobin, nombre, calcular, estado, link, fechas, diaCorto, cuando, ejemplo };
  if (typeof module === "object" && module.exports) module.exports = API;
  else raiz.BookeaTorneos = API;
})(typeof window !== "undefined" ? window : globalThis);
