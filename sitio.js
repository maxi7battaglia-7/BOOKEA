// Bookea — frente público: buscar → resultados → ficha del lugar → pagar la seña (el turno queda guardado 10 minutos) → Mis turnos,
// y la parte para negocios ("Sumá tu negocio" sigue en admin.html?alta=1, el registro del panel).
// Sin frameworks. En bookea.ar, la lista es solo de negocios de verdad (de la base); los lugares de ejemplo van solo
// en modo de prueba (vista previa, copia sin internet y pruebas: ver CON_EJEMPLOS). Los de verdad se abren con su link
// (bookea.ar/su-link). El pago con Mercado Pago todavía está simulado: no se cobra nada.
// Links que siguen andando: index.html?rubro=padel&zona=&dia=0&franja= (y reservar.html, que redirige acá)
// abre los resultados; #sumate, #como-funciona, #atencion, #funciones y #preguntas abren la parte para negocios.
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // espacio que no se corta (\u00a0): el "$" nunca queda solo al final de un renglón
  const money = (n) => "$\u00a0" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Movimiento: tarjetas y secciones suben a su lugar al aparecer (clase .rise, en sitio.css) ----------
  // Espera a que suba la pantalla de carga; con "reducir movimiento" no hace nada.
  const SUBEN = [".sec__head", ".now", ".vcard", ".rcard", ".ex", ".acomp__head", ".acomp__p", ".acomp__cta", ".tcard-t", ".trn-zona", ".brk__col", ".cell", ".join", ".faq h2", ".faq details", ".blk", ".chk__turno", ".pasos li", ".okban", ".tcard", ".panel", ".band", ".foot__top > *", ".empty"].join(", ");
  let listoMov = false; const pendientes = [];
  const io = !reduce && "IntersectionObserver" in window ? new IntersectionObserver((ents) => ents.forEach((en) => {
    if (!en.isIntersecting) return;
    const el = en.target; io.unobserve(el); el.classList.add("is-in");
    // al terminar se saca la clase, así el cursor vuelve a mover la tarjeta (hover)
    setTimeout(() => el.classList.remove("rise", "is-in"), 900 + (parseInt(el.style.getPropertyValue("--d"), 10) || 0));
  }), { rootMargin: "0px 0px -6% 0px", threshold: 0.01 }) : null;
  function revelar(root) {
    if (!io || !root) return;
    if (!listoMov) { pendientes.push(root); return; }
    const orden = new Map(); // la escalera cuenta por contenedor
    $$(SUBEN, root).forEach((el) => {
      if (el.dataset.subio) return;
      el.dataset.subio = "1";
      const i = orden.get(el.parentElement) || 0; orden.set(el.parentElement, i + 1);
      el.style.setProperty("--d", `${Math.min(i, 6) * 70}ms`);
      el.classList.add("rise"); io.observe(el);
    });
  }

  // ---------- Fotos (assets/) ----------
  // Rutas enteras (no armadas): así la copia sin internet (scripts/sin-internet.py) las encuentra y las mete adentro
  const IMG = { padel: "assets/r-padel.webp", futbol: "assets/r-futbol.webp", tenis: "assets/r-tenis.webp", barberia: "assets/r-barberia.webp",
    // pádel: las fotos del dueño (sin la franja de sponsors) mezcladas con las que ya había (pedido del dueño, 26/11)
    saque: "assets/p-saque.webp", reves: "assets/p-reves.webp", salto: "assets/p-salto.webp", espera: "assets/p-espera.webp", padel2: "assets/m-padel-juego.webp",
    canchas: "assets/m-padel-canchas.webp", paletas: "assets/m-paletas.webp", tenis2: "assets/m-tenis.webp", futbolnoche: "assets/m-futbol-noche.webp",
    barbero: "assets/m-barbero.webp", peine: "assets/m-barberia-peine.webp" };
  const img = (k, alt = "", extra = "") => `<img src="${IMG[k] || ""}" alt="${esc(alt)}" ${extra}/>`;

  // ---------- Almacenamiento liviano (por visitante) ----------
  const mem = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem("bookea:" + k); return v ? JSON.parse(v) : (mem[k] ?? d); } catch { return mem[k] ?? d; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem("bookea:" + k, JSON.stringify(v)); } catch {} },
    del(k) { delete mem[k]; try { localStorage.removeItem("bookea:" + k); } catch {} },
  };

  // ---------- Fechas (Mendoza, UTC-3 fijo) ----------
  const TZ = "America/Argentina/Mendoza";
  const DOW3 = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const DOWL = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const nowM = () => {
    try {
      const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
      const g = (t) => +p.find((x) => x.type === t).value;
      return { y: g("year"), m: g("month"), d: g("day"), min: (g("hour") % 24) * 60 + g("minute") };
    } catch { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate(), min: n.getHours() * 60 + n.getMinutes() }; }
  };
  const dayInfo = (i) => {
    const n = nowM(), dt = new Date(Date.UTC(n.y, n.m - 1, n.d) + i * 864e5), dow = dt.getUTCDay();
    return { i, key: dt.toISOString().slice(0, 10), dow, d: dt.getUTCDate(), m: dt.getUTCMonth() + 1, finde: dow === 0 || dow === 6 };
  };
  const dayShort = (i) => (i === 0 ? "Hoy" : i === 1 ? "Mañ" : DOW3[dayInfo(i).dow]);
  const dayFull = (i) => { const d = dayInfo(i); return (i === 0 ? "Hoy" : i === 1 ? "Mañana" : cap(DOWL[d.dow])) + ` ${d.d}/${d.m}`; };
  const keyLabel = (key) => { // etiqueta de una fecha ya guardada
    const t = dayInfo(0).key, [y, m, d] = key.split("-").map(Number), dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const diff = Math.round((Date.UTC(y, m - 1, d) - Date.parse(t)) / 864e5);
    return (diff === 0 ? "Hoy" : diff === 1 ? "Mañana" : cap(DOW3[dow])) + ` ${d}/${m}`;
  };
  const toMin = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
  const fmt = (min) => { min %= 1440; return String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0"); };
  const franjaDe = (min) => (min < 13 * 60 ? "manana" : min < 20 * 60 ? "tarde" : "noche");
  const FRANJAS = { "": "Todo el día", manana: "Mañana", tarde: "Tarde", noche: "Noche" };

  // ---------- Datos de ejemplo ----------
  const SENA = 0.25;
  const RUBROS = {
    padel: { n: "Pádel", img: "padel", un: "Cancha", uns: "canchas" },
    futbol: { n: "Fútbol", img: "futbol", un: "Cancha", uns: "canchas" },
    tenis: { n: "Tenis", img: "tenis", un: "Cancha", uns: "canchas" },
    barberia: { n: "Barbería", img: "barberia", un: "Barbero", uns: "barberos" },
    // Clases de pádel (pedido del dueño, 21/12: "que aparezca en pádel y se puedan elegir clases… primero los turnos de
    // canchas y que tengas que apretar para seleccionar clases"): no tiene foto propia en el buscador; está dentro de Pádel
    // ("de"), con "Canchas | Clases" para pasar de uno a otro. Se reserva como en una barbería: la clase, el día, la hora y el profe.
    clases: { n: "Clases de pádel", corto: "Clases", img: "padel", un: "Profe", uns: "profes", sec: "deportes", de: "padel",
      vacio: "Todavía no hay profes de pádel en Bookea", vacioP: "Se van sumando de a uno. Si das clases de pádel, sumate y aparecé acá." },
  };
  // El rubro cuya foto queda elegida en el buscador (las clases de pádel, en Pádel)
  const fotoDe = (k) => (RUBROS[k] && RUBROS[k].de) || k;
  // Pádel y sus clases: "Canchas | Clases"
  const conClases = (k) => k === "padel" || k === "clases";
  // ---------- Secciones: Deportes y Servicios (pedido del dueño, 19/11) ----------
  // Dos pestañas arriba del buscador que cambian toda la página: rubros, fotos, "Libres ahora", lugares y resultados.
  const SECCIONES = {
    deportes: { n: "Deportes", rubros: ["padel", "futbol", "tenis"], collage: ["canchas", "tenis2", "futbolnoche"] },
    servicios: { n: "Servicios", rubros: ["barberia"], collage: ["barbero", "peine", "barberia"] },
  };
  const secDe = (rubro) => (RUBROS[rubro] && RUBROS[rubro].sec) || Object.keys(SECCIONES).find((k) => SECCIONES[k].rubros.includes(rubro)) || "deportes";
  const ZONAS = { tunuyan: "Tunuyán", tupungato: "Tupungato", "san-carlos": "San Carlos" };
  const P = (dia, noche, finde) => ({ dia, noche, finde });
  const cs = (n, techadas = []) => Array.from({ length: n }, (_, i) => `Cancha ${i + 1}` + (techadas.includes(i + 1) ? " · techada" : ""));
  // canchas de fútbol con su tamaño: cf(5, 5, 7) = Cancha 1 y 2 de fútbol 5, Cancha 3 de fútbol 7
  const cf = (...tams) => tams.map((t, i) => `Cancha ${i + 1} · Fútbol ${t}`);
  const BARB = (a, b, c) => [
    { id: "corte", n: "Corte", min: 30, p: P(a, a, a) },
    { id: "corte-barba", n: "Corte y barba", min: 45, p: P(b, b, b) },
    { id: "barba", n: "Barba", min: 20, p: P(c, c, c) },
  ];
  const CLAS = (a, b, c) => [
    { id: "individual", n: "Clase individual", min: 60, p: P(a, a, a) },
    { id: "de-a-2", n: "Clase de a 2", min: 60, p: P(b, b, b) },
    { id: "grupal", n: "Clase grupal (hasta 4)", min: 90, p: P(c, c, c) },
  ];
  const REG = { "Valle de Uco": ["tunuyan", "tupungato", "san-carlos"] };
  const AM = { vest: "Vestuarios", est: "Estacionamiento", palas: "Alquiler de paletas", buf: "Buffet", led: "Iluminación LED", cesped: "Césped sintético", luz: "Iluminación nocturna", parr: "Parrilla", polvo: "Polvo de ladrillo", raq: "Alquiler de raquetas", wifi: "Wi-Fi", mate: "Café y mate", qr: "Pago con QR", aire: "Aire acondicionado", cuen: "Mercado Pago", tv: "TV y música", duchas: "Duchas", clases: "Clases", torneos: "Torneos", cumple: "Cumpleaños", pileta: "Pileta", quincho: "Quincho" };
  const VENUES = [
    { id: "losalamos", rubro: "padel", name: "Los Álamos", zona: "tupungato", fotos: ["saque", "reves", "salto"], dur: 90, bloques: [["17:00", "24:30"]], units: cs(3, [3]), p: P(28000, 34000, 36000), ocup: 34, cancel: 6, desc: "Tres canchas de cristal, una de ellas techada. Turnos de 90 minutos para jugar entre amigos o en pareja.", ame: ["vest", "est", "palas", "buf", "led"] },
    { id: "aconcagua", rubro: "padel", name: "Aconcagua Pádel Club", zona: "tunuyan", fotos: ["canchas", "espera", "padel2"], dur: 90, bloques: [["15:00", "24:00"]], units: cs(4, [1, 2]), p: P(30000, 36000, 38000), ocup: 42, cancel: 12, desc: "Cuatro canchas con fácil acceso, dos de ellas techadas. Ideal para jugar después de la oficina.", ame: ["vest", "palas", "buf", "led", "tv"] },
    { id: "terraza", rubro: "padel", name: "La Terraza Pádel", zona: "san-carlos", fotos: ["paletas", "salto", "canchas"], dur: 90, bloques: [["17:00", "24:30"]], units: cs(2), p: P(24000, 30000, 32000), ocup: 30, cancel: 6, desc: "Dos canchas al aire libre con buena luz de noche. Turnos de 90 minutos todos los días.", ame: ["vest", "est", "buf", "led"] },
    { id: "valleuco", rubro: "padel", name: "Valle de Uco Pádel", zona: "tunuyan", fotos: ["padel2", "reves", "espera"], dur: 90, bloques: [["16:00", "23:30"]], units: cs(2, [1, 2]), p: P(22000, 28000, 30000), ocup: 28, cancel: 6, desc: "Dos canchas techadas para jugar con cualquier clima, con la cordillera de fondo.", ame: ["vest", "est", "palas", "mate"] },
    { id: "potrero", rubro: "futbol", name: "El Potrero Fútbol", zona: "tunuyan", fotos: ["futbol", "futbolnoche"], dur: 60, bloques: [["18:00", "24:00"]], units: cf(5, 5, 7), p: P(38000, 48000, 52000), ocup: 40, cancel: 12, desc: "Dos canchas de fútbol 5 y una de fútbol 7, de césped sintético con luz. El precio es por cancha, para el equipo completo, en turnos de 60 minutos.", ame: ["cesped", "luz", "vest", "est", "buf"] },
    { id: "laquinta", rubro: "futbol", name: "La Quinta Fútbol", zona: "tupungato", fotos: ["futbolnoche", "futbol"], dur: 60, bloques: [["18:00", "24:00"]], units: cf(7, 7), p: P(34000, 44000, 46000), ocup: 36, cancel: 6, desc: "Dos canchas de fútbol 7 con parrilla para el tercer tiempo. El precio es por cancha.", ame: ["cesped", "luz", "parr", "vest"] },
    { id: "loscerros", rubro: "futbol", name: "Complejo Los Cerros", zona: "san-carlos", fotos: ["futbol", "futbolnoche"], dur: 60, bloques: [["18:00", "24:00"]], units: cf(5, 5), p: P(30000, 40000, 42000), ocup: 30, cancel: 6, desc: "Complejo en San Carlos con dos canchas de fútbol 5. El precio es por cancha.", ame: ["cesped", "luz", "est", "buf"] },
    { id: "parque", rubro: "tenis", name: "Tenis Club Parque", zona: "tunuyan", fotos: ["tenis", "tenis2"], dur: 60, bloques: [["09:00", "13:00"], ["16:00", "21:00"]], units: cs(4), p: P(12000, 14000, 16000), ocup: 28, cancel: 12, desc: "Cuatro canchas de polvo de ladrillo en el corazón de la ciudad. Turnos de una hora, mañana y tarde.", ame: ["polvo", "vest", "raq", "est"] },
    { id: "nogales", rubro: "tenis", name: "Los Nogales Tenis", zona: "tupungato", fotos: ["tenis2", "tenis"], dur: 60, bloques: [["09:00", "13:00"], ["16:00", "21:00"]], units: cs(2), p: P(10000, 12000, 14000), ocup: 24, cancel: 6, desc: "Dos canchas rodeadas de álamos. Un lugar tranquilo para jugar sin apuro.", ame: ["polvo", "raq", "est", "mate"] },
    { id: "donruiz", rubro: "barberia", name: "Barbería Don Ruiz", zona: "tunuyan", fotos: ["barberia", "barbero", "peine"], dur: 45, bloques: [["10:00", "13:00"], ["17:00", "21:00"]], units: ["Ruiz", "Nahuel", "Fede"], svcs: BARB(14000, 18000, 10000), ocup: 38, cancel: 6, desc: "Barbería clásica con tres sillones. De 13 a 17 cerramos por la siesta.", ame: ["wifi", "mate", "qr", "aire"] },
    { id: "navaja", rubro: "barberia", name: "Corte & Navaja", zona: "san-carlos", fotos: ["barbero", "peine", "barberia"], dur: 45, bloques: [["10:00", "13:00"], ["17:00", "21:00"]], units: ["Lucho", "Gabi"], svcs: BARB(12000, 16000, 9000), ocup: 36, cancel: 6, desc: "Dos barberos, turnos de 45 minutos y afeitado con navaja.", ame: ["mate", "qr", "tv", "aire"] },
    { id: "gaucho", rubro: "barberia", name: "Barbería El Gaucho", zona: "tupungato", fotos: ["peine", "barberia", "barbero"], dur: 45, bloques: [["10:00", "13:00"], ["17:00", "21:00"]], units: ["Tomás", "Beto"], svcs: BARB(11000, 15000, 8000), ocup: 30, cancel: 6, desc: "Barbería de barrio en el Valle de Uco. Reservá y no esperes.", ame: ["wifi", "mate", "qr"] },
    { id: "clasesmati", rubro: "clases", name: "Clases con Mati", zona: "tunuyan", fotos: ["reves", "paletas", "espera"], dur: 60, bloques: [["08:00", "12:00"], ["16:00", "22:00"]], units: ["Mati", "Lu"], svcs: CLAS(22000, 30000, 40000), ocup: 46, cancel: 12, desc: "Clases de pádel para todos los niveles, en las canchas de Aconcagua Pádel Club. Individuales, de a 2 o en grupos de hasta 4. Si no tenés paleta, te presto una.", ame: ["palas", "vest", "est"] },
    { id: "academiauco", rubro: "clases", name: "Academia Pádel Uco", zona: "tupungato", fotos: ["salto", "saque", "padel2"], dur: 60, bloques: [["09:00", "12:00"], ["17:00", "22:00"]], units: ["Caro", "Santi", "Joaco"], svcs: CLAS(20000, 28000, 36000), ocup: 40, cancel: 6, desc: "Escuela de pádel con tres profes, para chicos y grandes. Clases sueltas, de a 2 o en grupo, con la cancha incluida.", ame: ["palas", "buf", "led"] },
  ];
  VENUES.forEach((v) => { v.svcs = v.svcs || [{ id: "turno", n: `Turno de ${v.dur} min`, min: v.dur, p: v.p }]; });
  // SOLO_LINK: negocios de verdad que se abren con su link (bookea.ar/su-link) pero todavía no van en la lista
  const SOLO_LINK = [];
  const venue = (id) => VENUES.find((v) => v.id === id) || SOLO_LINK.find((v) => v.id === id);
  const minPrecio = (v) => Math.min(...v.svcs.flatMap((s) => Object.values(s.p)));

  // ---------- Negocios de verdad: los de la base, con lo que cargaron en Mi negocio ----------
  // Llegan de cuenta.js (lugares_publicos de supabase/esquema.sql) con id "n-" + su link. Los aprobados van a la lista
  // junto a los de ejemplo (si su rubro es uno del buscador), con Mercado Pago o sin él (sin él, sin seña); el de un link
  // se abre aunque no esté en la lista. Sus horarios, precios, seña y cancelación son los de su panel, y los horarios ocupados
  // son los de su agenda (la base los manda sin decir de quién son).
  const sinTildes = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const RUBRO_BASE = (t) => { const x = sinTildes(t); return /clases?\b|\bprofe(s|sora?|sores)?\b|academia|escuela/.test(x) ? (/padel/.test(x) ? "clases" : "") : /padel/.test(x) ? "padel" : /futbol|\bf5\b/.test(x) ? "futbol" : /tenis/.test(x) ? "tenis" : /barber/.test(x) ? "barberia" : ""; };
  // Un rubro que no está en el buscador (por ejemplo, peluquería) se muestra con su nombre, sin sumarse al buscador
  const rubroDe = (t) => {
    const k = RUBRO_BASE(t); if (k) return k;
    const x = sinTildes(t) || "turnos", key = "x-" + x.replace(/[^a-z0-9]+/g, "-").slice(0, 24), dep = /cancha|voley|basquet|hockey|squash|golf|deport/.test(x);
    // los que atienden personas (peluquería, estética, uñas, consultorios…) tienen profesionales, no lugares: la misma
    // regla que el panel (unidad() en admin.js)
    const pro = !dep && /clases?\b|\bprofe(s|sora?|sores)?\b|academia|escuela|barber|peluq|estetic|unas|belleza|spa\b|masaj|consultorio|medic|odont|dentist|psic|nutri|kine|fisio|tatu|maquill|depil|podolog|veterin/.test(x);
    // su nombre es texto que cargó el negocio: sin los signos del HTML, así se puede mostrar en cualquier lado
    if (!RUBROS[key]) RUBROS[key] = { n: cap(String(t || "").replace(/[<>"'`]/g, "").replace(/&/g, "y").replace(/\s+/g, " ").trim() || "Turnos"), img: dep ? "canchas" : "peine", un: dep ? "Cancha" : pro ? "Profesional" : "Lugar", uns: dep ? "canchas" : pro ? "profesionales" : "lugares", sec: dep ? "deportes" : "servicios" };
    return key;
  };
  // La ciudad que cargó: una de las zonas del buscador o una nueva ("Otras zonas")
  const zonaDe = (ciudad) => {
    const c = String(ciudad || "").trim(), x = sinTildes(c), k = Object.keys(ZONAS).find((z) => sinTildes(ZONAS[z]) === x);
    if (k) return k;
    const key = "z-" + (x.replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "sin-ciudad");
    if (!ZONAS[key]) { ZONAS[key] = c || "Sin ciudad"; (REG["Otras zonas"] = REG["Otras zonas"] || []).push(key); }
    return key;
  };
  // El nombre de una zona para mostrar en HTML: las de los negocios de verdad salen de la ciudad que cargó cada uno (texto de una persona).
  const zonaN = (k) => esc(ZONAS[k] || "");
  const MAPS = /^https:\/\/((www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i; // como el panel y los mails
  const hhmm = (t) => (/^\d{1,2}:\d{2}$/.test(t || "") ? toMin(t) : null);
  const sumarDia = (key, n) => new Date(Date.parse(key + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  // Los horarios ocupados: "cancha|fecha de la agenda|minuto"
  const ocupDe = (lista) => new Set((lista || []).map(([rec, fecha, min]) => `${rec}|${String(fecha).slice(0, 10)}|${+min}`));
  // …y, para los que trabajan por servicio (cada turno dura distinto), de qué minuto a qué minuto: "profesional|fecha" → [[desde, hasta]]
  const ocupIDe = (lista, dur) => {
    const m = new Map();
    (lista || []).forEach(([rec, fecha, min, d]) => { const k = `${rec}|${String(fecha).slice(0, 10)}`; if (!m.has(k)) m.set(k, []); m.get(k).push([+min, +min + (+d || dur)]); });
    return m;
  };
  // Su página (bookea.ar/nombre): frase, historia, logo, portada, galería y redes. Las fotos, solo las de Bookea (Supabase Storage).
  const FOTO_OK = /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/negocios\/[0-9a-f-]{36}\/[a-z0-9._-]+$/i;
  const fotoOk = (u) => (FOTO_OK.test(u || "") ? u : "");
  const usuario = (h) => String(h || "").replace(/[^a-z0-9._-]/gi, "").slice(0, 60);
  const paginaDeFila = (pg) => {
    pg = pg && typeof pg === "object" ? pg : {};
    return {
      frase: String(pg.frase || "").trim(), historia: String(pg.historia || "").trim(), logo: fotoOk(pg.logo), portada: fotoOk(pg.portada),
      galeria: (Array.isArray(pg.galeria) ? pg.galeria : []).map(fotoOk).filter(Boolean).slice(0, 8),
      instagram: usuario(pg.instagram), tiktok: usuario(pg.tiktok), facebook: usuario(pg.facebook), whatsapp: String(pg.whatsapp || "").trim(),
      servicios: (Array.isArray(pg.servicios) ? pg.servicios : []).filter((k, i, a) => AM[k] && k !== "cuen" && a.indexOf(k) === i).slice(0, 20),
      // las fotos de sus tres tarjetas (el lugar, servicios, dónde estamos): hasta dos en cada una
      tarjetas: Object.fromEntries(["lugar", "serv", "ubi"].map((k) => [k, (Array.isArray(pg.tarjetas && pg.tarjetas[k]) ? pg.tarjetas[k] : []).map(fotoOk).filter(Boolean).slice(0, 2)])),
    };
  };
  const lugarDeFila = (f) => {
    // Servicios (1/12): cada uno con su duración y su precio, y cada profesional hace los suyos (vacío: todos)
    const svs = (Array.isArray(f.servicios) ? f.servicios : []).filter((x) => x && x.id && +x.min >= 5)
      .map((x) => ({ id: String(x.id), n: String(x.nombre || "").trim() || "Servicio", min: Math.round(+x.min), precio: Math.max(0, Math.round(+x.precio) || 0) }));
    svs.forEach((x) => (x.p = { 0: x.precio }));
    const id = "n-" + f.slug, rubro = rubroDe(f.rubro), dur = svs.length ? Math.min(...svs.map((x) => x.min)) : Math.max(5, Math.round(+f.duracion) || 60), units = [], recIds = {}, hace = {}, cobraRec = {};
    (f.recursos || []).forEach((r) => {
      let u = String(r.nombre || "").trim() || RUBROS[rubro].un;
      if (String(r.detalle || "").trim()) u += " · " + String(r.detalle).trim().toLowerCase();
      while (recIds[u]) u += " (2)";
      units.push(u); recIds[u] = String(r.id);
      hace[u] = Array.isArray(r.servicios) && r.servicios.length ? new Set(r.servicios.map(String)) : null;
      cobraRec[u] = r.cobra !== false; // la seña de sus turnos se cobra (su Mercado Pago o el del negocio; la base lo dice)
    });
    const franjas = (f.franjas || []).map((x) => ({ desde: x.desde, hasta: x.hasta, precio: Math.max(0, Math.round(+x.precio) || 0) }));
    const foto = /^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=]+$/i.test(f.foto || "") ? f.foto : "";
    if (foto) IMG[id] = foto;
    const p = {}; (franjas.length ? franjas : [{ precio: 0 }]).forEach((x, i) => (p[i] = x.precio));
    return {
      id, real: true, nid: f.id, slug: f.slug, publicado: !!f.publicado, cobra: !!f.cobra, rubro, name: String(f.nombre || ""), zona: zonaDe(f.ciudad),
      fotos: foto ? [id] : [], dur, units, recIds, horario: Array.isArray(f.horario) ? f.horario : [], bloques: [],
      // la seña que de verdad se cobra: sin Mercado Pago conectado, ninguna (la base ya la manda en 0; por las dudas)
      senaPct: f.cobra ? Math.max(0, Math.min(100, +f.senaPct || 0)) : 0, cancel: Math.max(0, Math.round(+f.cancelarHoras) || 0), devuelve: f.devolverSena !== false,
      desc: String(f.descripcion || "").trim(), ame: [], direccion: String(f.direccion || "").trim(), ciudad: String(f.ciudad || "").trim(),
      mapa: MAPS.test(f.mapa || "") ? f.mapa : "", ocup: ocupDe(f.ocupados), ocupI: ocupIDe(f.ocupados, dur), pagina: paginaDeFila(f.pagina),
      servicio: svs.length > 0, hace, cobraRec,
      svcs: svs.length ? svs : [{ id: "turno", n: `Turno de ${dur} min`, min: dur, p, franjas }],
    };
  };
  // Canchas de varios deportes (pedido del dueño, 11/12: "que un negocio pueda tener canchas de fútbol y pádel a la vez"):
  // cada cancha puede ser de otro deporte que el del negocio (su "deporte" en Mi negocio; vacío: el del negocio). Un negocio
  // con más de un deporte se muestra como un lugar por deporte, cada uno con sus canchas y las mismas reglas (horario,
  // precios, seña), así aparece en cada deporte del buscador; el del rubro del negocio guarda su id ("n-" + su link) y los
  // otros suman el deporte ("n-" + su link + "-futbol"). En su ficha se pasa de uno a otro (v.grupo).
  const DEPORTES = ["padel", "futbol", "tenis"];
  const lugaresDeFila = (f) => {
    const recs = Array.isArray(f.recursos) ? f.recursos : [], base = rubroDe(f.rubro);
    const dep = (r) => (DEPORTES.includes(r && r.deporte) ? r.deporte : base);
    const deps = [...new Set(recs.map(dep))];
    if (deps.length < 2 || (Array.isArray(f.servicios) && f.servicios.length)) return [lugarDeFila(f)];
    const orden = deps.includes(base) ? [base, ...deps.filter((d) => d !== base)] : deps;
    const vs = orden.map((d, i) => {
      const v = lugarDeFila({ ...f, rubro: d === base ? f.rubro : d, recursos: recs.filter((r) => dep(r) === d) });
      if (i) v.id = `n-${f.slug}-${d}`;
      return v;
    });
    vs.forEach((v) => (v.grupo = vs.map((x) => x.id)));
    return vs;
  };
  const grupoDe = (v) => (v.grupo || [v.id]).map(venue).filter(Boolean);
  // Los minutos en que empieza cada turno de un día (los de ejemplo tienen el mismo horario todos los días; los de
  // verdad, el de su panel, y un turno de las 00:30 que sigue a la noche es de ese mismo día de la agenda)
  // (dur: lo que dura el turno; en los que trabajan por servicio, el del servicio elegido)
  const iniciosDe = (v, dow, dur = v.dur) => {
    const out = [];
    if (!v.real) { v.bloques.forEach(([a, b]) => { for (let t = toMin(a); t + dur <= toMin(b); t += dur) out.push(t); }); return out; }
    const h = v.horario[dow], a = h && !h.cerrado ? hhmm(h.abre) : null; let c = h ? hhmm(h.cierra) : null;
    if (a === null || c === null) return out;
    if (c <= a) c += 1440;
    for (let t = a; t + dur <= c; t += dur) out.push(t);
    return out;
  };
  // Precio: los de ejemplo, por día, noche y fin de semana; los de verdad, por sus franjas (igual que el panel y la base)
  const precioFr = (franjas, min) => {
    const m = min % 1440;
    for (const f of franjas) {
      const d = hhmm(f.desde) || 0; let h = hhmm(f.hasta) || 0; if (h <= d) h += 1440;
      const mm = m < d ? m + 1440 : m;
      if (mm >= d && mm < h) return f.precio;
    }
    return franjas.length ? franjas[franjas.length - 1].precio : 0;
  };
  const precioDe = (svc, di, start) => (svc.franjas ? precioFr(svc.franjas, start) : svc.precio != null ? svc.precio : di.finde ? svc.p.finde : start >= 20 * 60 ? svc.p.noche : svc.p.dia);
  // (u: con quién; en un negocio por servicio, un profesional sin Mercado Pago, ni el suyo ni el del negocio, no cobra seña)
  const senaDe = (p, v, u) => (v && v.real ? (u && v.cobraRec && v.cobraRec[u] === false ? 0 : Math.round((p * v.senaPct) / 100 / 100) * 100) : Math.round((p * SENA) / 50) * 50);
  const pctDe = (v) => (v && v.real ? v.senaPct : Math.round(SENA * 100));
  // Sin seña (pregunta del dueño, 27/11): un negocio de verdad con la seña en 0 % no cobra nada al reservar; el turno
  // queda confirmado en el momento, sin pasar por Mercado Pago (reservar_turno, en esquema.sql). Los de ejemplo siempre piden.
  const pideSena = (v) => !v || !v.real || v.senaPct > 0;
  const sinSena = (t) => !!t && !(t.sena > 0); // un turno (guardado o ya reservado) sin seña
  const SIN_SENA_CANCELAR = "Si no podés ir, cancelalo desde Mis turnos y el horario se libera.";
  // La regla para cancelar, como la lee el cliente
  const reglaCancelar = (devuelve, horas) => (devuelve === false ? "Si cancelás, el horario se libera, pero en este lugar la seña no se devuelve."
    : horas ? `Hasta ${horas} h antes, la seña se devuelve. Después, queda para el negocio.` : "Hasta que empiece el turno, la seña se devuelve.");
  // "Lun a vie · 18:00 a 01:00", "Dom · Cerrado" (los de verdad) o "Todos los días · 17:00 a 00:30" (los de ejemplo)
  const DIAC = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const horariosDe = (v) => {
    if (!v.real) return [["Todos los días", v.bloques.map(([a, b]) => `${a} a ${fmt(toMin(b))}`).join(" y ")]];
    const txt = (h) => (!h || h.cerrado || hhmm(h.abre) === null || hhmm(h.cierra) === null ? "Cerrado" : `${h.abre} a ${h.cierra}`), grupos = [];
    [1, 2, 3, 4, 5, 6, 0].forEach((d) => { const t = txt(v.horario[d]), g = grupos[grupos.length - 1]; if (g && g.t === t) g.dias.push(d); else grupos.push({ t, dias: [d] }); });
    if (grupos.length === 1) return [["Todos los días", grupos[0].t]];
    return grupos.map(({ t, dias }) => [dias.length === 1 ? DIAC[dias[0]] : `${DIAC[dias[0]]} ${dias.length === 2 ? "y" : "a"} ${DIAC[dias[dias.length - 1]].toLowerCase()}`, t]);
  };
  // "Cómo llegar": su link de Google Maps, o uno armado con el nombre, la dirección y la ciudad (como el panel)
  const comoLlegar = (v) => v.mapa || (v.direccion || v.ciudad ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([v.name, v.direccion, v.ciudad].filter(Boolean).join(", ")) : "");
  // La foto de tapa de un lugar en las tarjetas: la suya, o (uno de verdad sin foto) sus iniciales en noche y crema.
  // Nunca la foto genérica del rubro, que haría pensar que es su lugar.
  const portada = (v, alt = "", extra = "") => (v.fotos.length ? img(v.fotos[0], alt, extra) : `<span class="portada" aria-hidden="true">${esc(iniciales(v.name))}</span>`);
  // Un turno de un lugar que la página no tiene cargado (por ejemplo, el de un negocio que todavía no está en la lista)
  // Un negocio con canchas de varios deportes (11/12): la base guarda el negocio y el nombre de la cancha, y el turno va
  // al deporte de esa cancha (en la página, la cancha lleva además su detalle: "Cancha 3 · fútbol 5")
  const deSuCancha = (v, it) => (v && v.grupo ? grupoDe(v).find((x) => x.units.some((u) => u === it.unit || u.split(" · ")[0] === it.unit)) || v : v);
  const lugarDeTurno = (it) => deSuCancha(venue(it.vid), it) || (() => {
    const rubro = rubroDe(it.rubro);
    return { id: it.vid, real: true, name: it.lugar || "Lugar", rubro, zona: zonaDe(it.zona), fotos: [], units: [], svcs: [{ id: it.svc, n: it.servicio || "Turno", min: 0, p: {} }] };
  })();


  // ---------- Estado ----------
  // res: el turno que se está por pagar (uno solo). Queda guardado HOLD (10 minutos) mientras se paga la seña.
  // vencida: el último que se venció sin pagar (para ofrecer volver a reservarlo).
  const HOLD = 10 * 60e3;
  // yo: el cliente con la cuenta abierta (o null). email: entró con una cuenta que todavía no tiene sus datos de cliente.
  // turnos: los de su cuenta (los trae cuenta.js). modoCu: qué muestra la caja de la cuenta ("nueva", "entrar").
  // pend: el email que espera confirmación (la cuenta recién creada, en modo nube).
  const S = { page: "home", hs: "padel", rubro: "padel", zona: "", dia: 0, franja: "", techada: false, tam: "", svc: "", nav: 0, ys: {}, f: null, sec: "deportes", ult: { deportes: "padel", servicios: "barberia" }, res: store.get("reserva", null), vencida: null, turnos: [], yo: null, email: "", modoCu: "nueva", pend: "" };
  // Cuentas de los clientes (cuenta.js): con config.js completo, en la base; si no, en este navegador
  const CU = window.BookeaCuenta.crear(window.BOOKEA_CONFIG || {});
  // Los lugares de ejemplo (VENUES) quedan solo en modo de prueba: la vista previa, la copia sin internet y las pruebas
  // (o con ejemplos: true en config.js). En bookea.ar, solo los negocios de verdad (pedido del dueño, 1/12: "elimina
  // todos los negocios de ejemplo, deja el de prueba de Bookea únicamente").
  const CON_EJEMPLOS = CU.modo !== "nube" || !!(window.BOOKEA_CONFIG || {}).ejemplos;
  if (!CON_EJEMPLOS) VENUES.splice(0);
  const hoyKey = () => dayInfo(0).key;
  const diaDe = (key) => Math.round((Date.parse(key) - Date.parse(hoyKey())) / 864e5); // 0 = hoy
  const vigente = () => (S.res && S.res.vence > Date.now() ? S.res : null);
  if (S.res && !vigente()) S.res = null; // se venció con la página cerrada
  try { localStorage.removeItem("bookea:carrito"); } catch {} // ya no hay carrito: cada turno se paga al reservarlo
  const guardar = () => { store.set("reserva", S.res); badges(); }; // los turnos los guarda cuenta.js

  // ---------- Las direcciones de cada negocio (pedido del dueño, 21/11) ----------
  // bookea.ar/nombre es la página del negocio (su presentación) y bookea.ar/nombre/reservar, sus turnos para reservar.
  // En GitHub Pages llegan por 404.html como ?pagina=nombre y ?lugar=nombre; en un servidor que sirve esta misma página
  // en cualquier dirección (Cloudflare Pages), llegan tal cual. El <base> de index.html busca los archivos en la raíz.
  // Fuera de bookea.ar (la vista previa, una copia en la compu) la dirección no cambia.
  const LIMPIAS = /^https?:$/.test(location.protocol) && new URL(".", document.baseURI).pathname === "/";
  const Q = new URLSearchParams(location.search);
  // bookea.ar/club/link-del-torneo es la página de un torneo (4/12): por 404.html llega como ?pagina=club&torneo=link
  const RUTA = LIMPIAS ? /^\/([a-z0-9]{1,30})(?:\/([a-z0-9-]{1,40}))?\/?$/i.exec(location.pathname) : null;
  const LINK = sinTildes(Q.get("lugar") || Q.get("pagina") || (RUTA ? RUTA[1] : "")).replace(/[^a-z0-9]/g, "").slice(0, 30);
  const RUTA2 = RUTA && RUTA[2] ? RUTA[2].toLowerCase() : "";
  const TLINK = String(Q.get("torneo") || (RUTA2 && RUTA2 !== "reservar" ? RUTA2 : "")).toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
  const LINK_VER = Q.get("lugar") || RUTA2 === "reservar" ? "ficha" : "local";
  // La dirección de cada pantalla: la de un negocio de verdad lleva su nombre; las demás, la del inicio
  const rutaDe = (st) => {
    if (!LIMPIAS) return location.pathname + location.search;
    if (st.page === "torneo") return `/${st.club}/${st.t}`;
    const v = (st.page === "ficha" || st.page === "local") && venue(st.v);
    return v && v.real ? `/${v.slug}${st.page === "ficha" ? "/reservar" : ""}` : "/";
  };
  // Los negocios de verdad se piden a la base al abrir la página (con config.js; en modo de prueba no hay ninguno),
  // y también el del link con que se llegó, aunque todavía no esté en la lista.
  // Si la base no responde (sin conexión, Supabase caído), la página lo dice en vez de "todavía no hay lugares"
  let realesOk = false, realesFalla = false;
  const SIN_CONEXION = "No pudimos conectarnos con Bookea. Revisá tu conexión y volvé a intentar.";
  const cargaReales = CU.lugares(LINK).then((r) => {
    if (!r.ok) { realesFalla = true; return; }
    r.lista.forEach((f) => lugaresDeFila(f).forEach((v) => {
      if (venue(v.id)) return;
      (v.publicado && RUBRO_BASE(RUBROS[v.rubro].n) ? VENUES : SOLO_LINK).push(v);
    }));
  }).catch(() => { realesFalla = true; }).finally(() => { realesOk = true; });
  // Al abrir la ficha de uno de verdad (y después de un "ya lo reservó otro"), sus horarios ocupados al momento
  const refrescarOcupados = (v) => CU.ocupados(v.slug).then((r) => {
    if (!r.ok) return;
    v.ocup = ocupDe(r.lista); v.ocupI = ocupIDe(r.lista, v.dur);
    if (S.page === "ficha" && S.f && S.f.v === v.id) renderBook();
  });

  // Un turno recién reservado ocupa su horario (en los que trabajan por servicio, lo que dura su servicio)
  const ocupar = (v, r) => {
    v.ocup.add(`${r.rec}|${r.fa}|${r.min}`);
    if (!v.ocupI) return;
    const k = `${r.rec}|${r.fa}`, d = (v.svcs.find((x) => x.id === r.svc) || v.svcs[0]).min;
    if (!v.ocupI.has(k)) v.ocupI.set(k, []);
    v.ocupI.get(k).push([r.min, r.min + d]);
  };

  // ---------- Disponibilidad (cada turno tiene su propia capacidad) ----------
  const hash = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
  // El turno guardado no se descuenta acá: en este demo solo lo ve quien lo guardó, y si lo vuelve a elegir
  // sigue con el mismo (reservar() lo reconoce). En la versión real, la base lo bloquea para los demás.
  const usado = (vid, key, t, unit) => S.turnos.some((x) => x.vid === vid && x.key === key && x.t === t && x.unit === unit);
  // En los de verdad, libres son las canchas sin turno en su agenda; en los de ejemplo, un cupo inventado fijo por horario
  // Se reserva por servicio (cada turno dura lo que su servicio y se elige con quién): los de verdad con su lista de
  // servicios y las barberías de ejemplo
  const porServicio = (v) => !!v.servicio || v.rubro === "barberia" || v.rubro === "clases";
  // Lo que dura un turno, para leer (30 min, 1 h, 1 h 30), y "Turnos de 30 min"; en los que trabajan por servicio, cada
  // uno dura lo suyo: "Turnos de 30 min a 3 h"
  const durTxt = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ""}`);
  const turnosTxt = (v) => {
    const ms = porServicio(v) ? v.svcs.map((s) => s.min).filter((m) => m > 0) : [];
    if (!ms.length) return `Turnos de ${v.dur} min`; // las canchas, como siempre ("Turnos de 90 min")
    const a = Math.min(...ms), b = Math.max(...ms);
    return `Turnos de ${durTxt(a)}${b > a ? ` a ${durTxt(b)}` : ""}`;
  };
  // El servicio que se está mirando: el elegido en el buscador (por su nombre, en los de verdad) o el primero
  const svcDe = (v) => v.svcs.find((x) => x.id === S.svc) || (S.svc && SVCS[S.svc] ? v.svcs.find((x) => sinTildes(x.n) === sinTildes(SVCS[S.svc])) : null) || v.svcs[0];
  // Un negocio de verdad por servicio: los horarios salen de a lo que dura el servicio desde que abre, y además los que
  // siguen justo a un turno o terminan justo cuando empieza otro (así no quedan huecos). Libre = un profesional que hace
  // ese servicio y no tiene nada en ese rato.
  const slotsServicio = (v, di, dayI, sv, now) => {
    const h = v.horario[di.dow], a = h && !h.cerrado ? hhmm(h.abre) : null; let c = h ? hhmm(h.cierra) : null;
    if (a === null || c === null) return [];
    if (c <= a) c += 1440;
    const dur = sv.min, us = v.units.filter((u) => !v.hace[u] || v.hace[u].has(sv.id));
    const ocup = (u) => v.ocupI.get(`${v.recIds[u]}|${di.key}`) || [];
    const libre = (u, t) => !ocup(u).some(([i, f]) => t < f && i < t + dur) && !usado(v.id, t >= 1440 ? sumarDia(di.key, 1) : di.key, fmt(t), u);
    const sirve = (t) => t >= a && t + dur <= c && t % 5 === 0 && !(dayI === 0 && t < now.min + 30);
    const base = new Set(), extra = new Set();
    for (let t = a; t + dur <= c; t += dur) base.add(t);
    us.forEach((u) => ocup(u).forEach(([i, f]) => { extra.add(f); extra.add(i - dur); }));
    const slot = (t) => ({ t: fmt(t), start: t, end: fmt(t + dur), franja: franjaDe(t), libres: us.filter((u) => libre(u, t)), total: us.length });
    const lista = [...base].filter(sirve).map(slot);
    [...extra].filter((t) => sirve(t) && !base.has(t)).map(slot).forEach((x) => { if (x.libres.length) lista.push(x); });
    return lista.sort((x, y) => x.start - y.start);
  };
  const slotsFor = (v, dayI, sv = svcDe(v)) => {
    const di = dayInfo(dayI), now = nowM(), out = [];
    if (v.real && v.servicio) return slotsServicio(v, di, dayI, sv, now);
    const dur = porServicio(v) && sv && sv.min ? sv.min : v.dur;
    iniciosDe(v, di.dow, dur).forEach((t) => {
      if (dayI === 0 && t < now.min + 30) return;
      const ts = fmt(t);
      let libres;
      if (v.real) {
        const kReal = t >= 1440 ? sumarDia(di.key, 1) : di.key;
        libres = v.units.filter((u) => !v.ocup.has(`${v.recIds[u]}|${di.key}|${t}`) && !usado(v.id, kReal, ts, u));
      } else {
        const occ = v.ocup + (t >= 20 * 60 ? 16 : 0) + (di.finde ? 12 : 0);
        libres = v.units.filter((u) => hash(`${v.id}|${di.key}|${ts}|${u}`) % 100 >= occ && !usado(v.id, di.key, ts, u));
      }
      out.push({ t: ts, start: t, end: fmt(t + dur), franja: franjaDe(t), libres, total: v.units.length });
    });
    return out;
  };
  const esTech = (u) => /techada/.test(u);
  const techOn = () => S.techada && S.rubro === "padel";
  // Fútbol 5 o 7 (pedido del dueño, 26/11): el tamaño sale del detalle de cada cancha ("Cancha 3 · Fútbol 7", "F7");
  // una cancha que no lo dice entra en los dos
  const TAMS = ["5", "7"];
  const tamDe = (u) => { const m = /f[uú]tbol\s*(\d{1,2})\b|\bf\s?(\d{1,2})\b/i.exec(u); return m ? m[1] || m[2] : ""; };
  const tamOn = (rubro = S.rubro) => !!S.tam && rubro === "futbol";
  const cabe = (u, rubro = S.rubro) => !tamOn(rubro) || !tamDe(u) || tamDe(u) === S.tam;
  // en la ficha: solo las canchas del tamaño elegido
  const slotsFicha = (v, d) => {
    const sv = S.f && S.f.v === v.id ? curSvc() : undefined; // en la ficha, el servicio elegido ahí
    return tamOn(v.rubro) ? slotsFor(v, d, sv).map((s) => ({ ...s, libres: s.libres.filter((u) => cabe(u, v.rubro)) })) : slotsFor(v, d, sv);
  };
  // Turnos libres con los filtros del home (franja y, si corresponde, cancha techada o tamaño de la cancha)
  const libresF = (v, d, fr = S.franja) => slotsFor(v, d)
    .map((s) => (techOn() ? { ...s, libres: s.libres.filter(esTech) } : s))
    .map((s) => (tamOn(v.rubro) ? { ...s, libres: s.libres.filter((u) => cabe(u, v.rubro)) } : s))
    .filter((s) => s.libres.length && (!fr || s.franja === fr));
  const matchV = (v) => v.rubro === S.rubro && (!S.zona || v.zona === S.zona) && (!techOn() || v.units.some(esTech)) && (!tamOn() || v.units.some((u) => cabe(u)));
  const quedan = (s, v) => (s.libres.length === 1 ? `Último${porServicio(v) ? "" : " lugar"}` : `${s.libres.length} libres`);
  const franjasDe = (rubro) => {
    const set = new Set();
    VENUES.filter((v) => v.rubro === rubro).forEach((v) => [0, 1, 2, 3, 4, 5, 6].forEach((d) => iniciosDe(v, d).forEach((t) => set.add(franjaDe(t)))));
    return ["manana", "tarde", "noche"].filter((f) => set.has(f));
  };
  const turnosHoy = (rubro) => VENUES.filter((v) => v.rubro === rubro).reduce((a, v) => a + slotsFor(v, 0).filter((s) => s.libres.length).length, 0);

  // ---------- Navegación ----------
  const TITLES = { home: "Bookea · Reservá turnos en segundos", ficha: "Reservar · Bookea", pago: "Pagá la seña · Bookea", turnos: "Mis turnos · Bookea", resultados: "Turnos disponibles · Bookea", negocios: "Sumá tu negocio · Bookea", local: "Bookea", torneo: "Torneo · Bookea" };
  function go(page, p = {}, replace = false) {
    S.ys[S.page] = window.scrollY;
    const st = { page, ...p };
    try { history[replace ? "replaceState" : "pushState"](st, "", rutaDe(st)); if (!replace) S.nav++; } catch {}
    show(st);
  }
  function show(st) {
    let page = st.page === "carrito" ? "pago" : st.page || "home"; // "carrito": historial de antes del 18/11
    if (!TITLES[page]) page = "home";
    // un negocio de verdad (o el turno por pagar en uno) que todavía no llegó de la base: se espera y se sigue
    if (!realesOk && (((page === "ficha" || page === "local") && !venue(st.v) && /^n-/.test(st.v || "")) || (page === "pago" && vigente() && !venue(S.res.vid)))) {
      cargaReales.then(() => show(st)); return;
    }
    if (page === "local" && !venue(st.v)) return go("home", {}, true);
    if (page === "torneo" && !(st.club && st.t)) return go("home", {}, true);
    if (page === "ficha") {
      const v = venue(st.v); if (!v) return go("home", {}, true);
      if (v.real) refrescarOcupados(v);
      const svc0 = svcDe(v);
      S.f = { v: v.id, dia: st.dia ?? 0, abierto: st.dia != null, svc: svc0.id, t: st.t || null, unit: "any" };
      if (S.f.t && !slotsFor(v, S.f.dia).some((s) => s.t === S.f.t && s.libres.length)) S.f.t = null;
    }
    // Sin cuenta abierta: en Mis turnos (o si este navegador ya tuvo una cuenta) se ofrece entrar; al pagar por primera vez, crearla
    if (!S.yo && (page === "pago" || page === "turnos")) S.modoCu = page === "turnos" || store.get("tuvo-cuenta", false) ? "entrar" : "nueva";
    S.page = page;
    document.documentElement.classList.toggle("en-local", page === "local");
    document.body.classList.remove("con-irpagar");
    $$(".page").forEach((el) => (el.hidden = el.dataset.page !== page));
    ({ home: renderHome, resultados: renderResultados, ficha: renderFicha, pago: renderPago, turnos: renderTurnos, negocios: () => {}, local: renderLocal, torneo: renderTorneo })[page](st);
    pintarHold();
    const el = $("#page-" + page); el.classList.remove("is-in"); void el.offsetWidth; el.classList.add("is-in");
    revelar(el);
    $$(".tabbar [data-tab]").forEach((b) => {
      const on = b.dataset.tab === (page === "resultados" || page === "local" || page === "torneo" ? "home" : page);
      b.classList.toggle("is-on", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    const vt = (page === "ficha" || page === "local") && venue(st.v);
    document.title = vt && vt.real ? (page === "local" ? `${vt.name} · Bookea` : `Reservar en ${vt.name} · Bookea`)
      : page === "pago" && sinSena(vigente()) ? "Confirmá tu turno · Bookea" : page === "torneo" && TS.t ? `${TS.t.nombre} · ${TS.t.club.nombre} · Bookea` : TITLES[page];
    if (!st.keepScroll) window.scrollTo(0, st.restore ? S.ys[page] || 0 : 0);
  }
  // De una tarjeta (resultados, lugares del inicio, "Libres ahora") a su ficha: su foto y su nombre viajan a la ficha
  function abrirFicha(t, ir) {
    const card = t.closest(".rcard, .vcard, .now");
    if (!card) return ir();
    Mov.transicion(ir, [[$("img", card), "mov-foto"], [$("h3, .vcard__n, .now__name", card), "mov-nombre"]],
      () => [[$("#ficha-root .gal img") || $("#ficha-root .ficha__av"), "mov-foto"], [$("#ficha-root .ficha__head h1"), "mov-nombre"]]);
  }
  window.addEventListener("popstate", (e) => { S.nav = Math.max(0, S.nav - 1); show({ ...(e.state || { page: "home" }), restore: true }); });

  // ---------- Inicio: rubros chicos + filtros abiertos + Buscar ----------
  const diaCorto = (i) => (i === 0 ? "hoy" : i === 1 ? "mañana" : `el ${DOWL[dayInfo(i).dow]} ${dayInfo(i).d}/${dayInfo(i).m}`);
  function btnx(act, attrs, pressed, label, small = "") { return `<button type="button" class="chipx" data-act="${act}" ${attrs} aria-pressed="${pressed}">${label}${small ? `<small>${small}</small>` : ""}</button>`; }
  const SVCS = { corte: "Corte", "corte-barba": "Corte y barba", barba: "Barba" };
  const cardV = (v) => `<button type="button" class="vcard" data-act="ficha" data-v="${v.id}"><span class="vcard__ph">${portada(v, v.name, 'loading="lazy"')}<span class="tag">${RUBROS[v.rubro].n}</span></span>
    <span class="vcard__t"><span><span class="vcard__n">${esc(v.name)}</span><span class="vcard__z">${zonaN(v.zona)}</span></span><span class="vcard__p"><small>desde</small>${money(minPrecio(v))}</span></span></button>`;
  const zonaOpts = (rubro) => {
    const vs = rubro ? VENUES.filter((v) => v.rubro === rubro) : VENUES;
    return `<option value="">Todas las zonas</option>` + Object.entries(REG).map(([reg, ks]) => {
      const op = ks.filter((k) => vs.some((v) => v.zona === k)).map((k) => `<option value="${k}">${zonaN(k)}</option>`).join("");
      return op ? `<optgroup label="${reg}">${op}</optgroup>` : "";
    }).join("");
  };
  const franjaOpts = (rubro) => `<option value="">Todo el día</option>` + franjasDe(rubro).map((f) => `<option value="${f}">${FRANJAS[f]}</option>`).join("");
  // Buscador del home (selects)
  // Las dos secciones (Deportes | Servicios): el mismo control en el buscador, en "Libres ahora" y en los resultados
  // Se dibuja una sola vez y después solo se marca la elegida: así el fondo blanco se desliza de una pestaña a la otra
  function pintarSecs() {
    const i = Object.keys(SECCIONES).indexOf(S.sec);
    ["#f-secs", "#hs-secs", "#r-secs"].forEach((sel) => {
      const box = $(sel); if (!box) return;
      if (!box.firstElementChild) box.innerHTML = `<div class="secs" role="group" aria-label="Sección">${Object.entries(SECCIONES).map(([k, s]) => `<button type="button" data-act="sec" data-k="${k}">${s.n}</button>`).join("")}</div>`;
      const s = box.firstElementChild; s.style.setProperty("--i", i);
      $$("button", s).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === S.sec)));
    });
  }
  let filaDe = "";
  function renderBuscador() {
    const rs = SECCIONES[S.sec].rubros, fr = $("#f-rubros");
    // al cambiar de sección, la fila vieja se va (una copia encima que se desvanece) mientras entra la nueva
    const cambia = filaDe && filaDe !== S.sec && !reduce && fr.offsetWidth;
    if (cambia) {
      const viejo = fr.cloneNode(true);
      viejo.removeAttribute("id"); viejo.setAttribute("aria-hidden", "true"); viejo.inert = true; viejo.classList.add("rubros--sale");
      viejo.style.cssText = `position:absolute;left:${fr.offsetLeft}px;top:${fr.offsetTop}px;width:${fr.offsetWidth}px;margin:0`;
      fr.parentElement.appendChild(viejo);
      setTimeout(() => viejo.remove(), 450);
    }
    filaDe = S.sec;
    fr.dataset.n = rs.length;
    // la fila de fotos mide siempre lo mismo: con menos de cuatro rubros, un molde invisible (una foto común) fija el
    // alto y las fotos se reparten el ancho en partes iguales (con tres, las tres del mismo tamaño: pedido del dueño, 26/11)
    fr.innerHTML = rs.map((k) => `<button type="button" class="rubro" data-act="tile" data-k="${k}" aria-pressed="${k === fotoDe(S.rubro)}">${img(RUBROS[k].img, "")}<span class="rubro__n">${RUBROS[k].n}</span></button>`).join("")
      + (rs.length <= 3 ? `<span class="rubro rubro--molde" aria-hidden="true"></span>` : "");
    if (cambia) { fr.classList.remove("rubros--entra"); void fr.offsetWidth; fr.classList.add("rubros--entra"); }
    pintarSecs();
    $("#f-zona").innerHTML = zonaOpts(S.rubro); $("#f-zona").value = S.zona;
    $("#f-dia-t").textContent = dayFull(S.dia); abrirCal(false);
    $("#f-franja").innerHTML = franjaOpts(S.rubro); $("#f-franja").value = S.franja;
    const tamL = $("#f-tam-l"), conTam = S.rubro === "futbol", queL = $("#f-que-l"), conQue = conClases(S.rubro);
    if (tamL) { tamL.hidden = !conTam; tamL.parentElement.classList.toggle("con-tam", conTam || conQue); $("#f-tam").value = S.tam; }
    if (queL) { queL.hidden = !conQue; $("#f-que").value = S.rubro === "clases" ? "clases" : "padel"; }
    pintarCollage();
  }
  // Las tres fotos de al lado del buscador son de la sección elegida
  let collageDe = "";
  // Al cambiar de sección, la foto nueva aparece encima de la vieja y se funde (una tras otra), y después la vieja se saca
  function pintarCollage() {
    if (S.sec === collageDe) return;
    const primera = !collageDe; collageDe = S.sec;
    $$(".collage figure").forEach((fig, i) => {
      const src = IMG[SECCIONES[S.sec].collage[i]], fotos = $$("img", fig), ult = fotos[fotos.length - 1];
      if (ult.getAttribute("src") === src) return;
      if (primera || reduce) { fotos.forEach((x, j) => (j < fotos.length - 1 ? x.remove() : (x.src = src))); return; }
      const nueva = ult.cloneNode(); nueva.src = src; nueva.className = "foto-nueva"; nueva.style.animationDelay = `${i * 120}ms`;
      fig.appendChild(nueva);
      setTimeout(() => { $$("img", fig).forEach((x) => x !== nueva && fig.lastElementChild === nueva && x.remove()); nueva.className = "foto-lista"; nueva.style.animationDelay = ""; }, 1150 + i * 120);
    });
  }
  function elegirSeccion(k) {
    if (!SECCIONES[k]) return;
    elegirRubro(S.ult[k]);
    S.hs = S.rubro;
    if (S.page === "home") renderDestacados();
  }
  // Libres ahora + lugares, con switch de categoría
  function renderDestacados() {
    if (!SECCIONES[S.sec].rubros.includes(S.hs)) S.hs = S.rubro;
    pintarTorneosHome();
    const k = S.hs, R = RUBROS[k];
    pintarSecs();
    const hs = $("#hs-switch");
    if (!hs.firstElementChild) hs.innerHTML = Object.entries(SECCIONES).map(([sk, s]) => `<div class="hs-grupo" data-sec="${sk}" data-ind="hs-${sk}">${s.rubros.map((key) => `<button type="button" class="pill" data-act="hs" data-k="${key}">${RUBROS[key].n}</button>`).join("")}</div>`).join("");
    $$(".hs-grupo", hs).forEach((g) => { const on = g.dataset.sec === S.sec; g.classList.toggle("is-on", on); g.inert = !on; g.setAttribute("aria-hidden", String(!on)); });
    $$(".pill", hs).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === k)));
    const vs = VENUES.filter((v) => v.rubro === k);
    if (!vs.length) {
      // Todavía no hay lugares de este rubro: lo dice, invita a sumarse y, si hay de otro rubro, muestra esos turnos libres
      const otro = Object.keys(RUBROS).find((r) => VENUES.some((v) => v.rubro === r));
      $("#rail-now").innerHTML = sinLugares(R) + (otro ? proximos(otro, 2).map(slotCard).join("") : "");
      $("#dest-t").textContent = realesFalla ? `Lugares de ${R.n.toLowerCase()}` : otro ? "Ya en Bookea" : `${R.n}: muy pronto`;
      $("#grid-dest").innerHTML = VENUES.map(cardV).join("");
      revelar($("#page-home"));
      return;
    }
    // con pocos lugares (hoy, las barberías), dos horarios de cada uno para que la fila llegue al borde
    $("#rail-now").innerHTML = proximos(k, vs.length < 4 ? 2 : 1).map(slotCard).join("") || `<p style="color:var(--ink-500)">Por ahora no quedan turnos de ${R.n.toLowerCase()}. Probá con otro día en el buscador.</p>`;
    $("#dest-t").textContent = `${R.n}: para reservar hoy`;
    $("#grid-dest").innerHTML = vs.map(cardV).join("");
    revelar($("#page-home"));
  }
  // Un rubro sin lugares todavía (en bookea.ar, hasta que se sume el primero): una tarjeta que lo dice e invita a sumarse
  const sinLugares = (R) => realesFalla
    ? `<div class="vacio" role="alert"><p><b>No pudimos cargar los lugares.</b> Revisá tu conexión y volvé a intentar.</p><button type="button" class="btn btn--line btn--s" data-act="reintentar">Volver a intentar</button></div>`
    : `<div class="vacio"><p><b>Todavía no hay lugares de ${esc(R.n.toLowerCase())} en Bookea.</b> Se van sumando de a uno.</p><a class="btn btn--line btn--s" href="#sumate">¿Tenés uno? Sumalo</a></div>`;
  function renderHome() { renderBuscador(); renderDestacados(); }
  // El próximo turno libre de cada lugar de un rubro (hoy y los dos días que siguen), del más cercano al más lejano
  // (porLugar: cuántos horarios de cada lugar; "Libres ahora" del inicio usa uno, las otras pantallas dos para llenar el ancho)
  function proximos(rubro, porLugar = 1) {
    const cand = [];
    for (let d = 0; d < 3 && cand.length < 10; d++) VENUES.filter((v) => v.rubro === rubro).forEach((v) => {
      const ya = cand.filter((c) => c.v === v).length;
      slotsFor(v, d).filter((x) => x.libres.length).slice(0, porLugar - ya).forEach((s) => cand.push({ v, s, d }));
    });
    return cand.sort((a, b) => a.d - b.d || a.s.start - b.s.start).slice(0, 10);
  }
  // "Libres ahora" para las pantallas que quedarían vacías (pagar sin turno guardado, Mis turnos): siempre hay turnos a la vista
  const masLibres = (rubro, titulo) => {
    const c = proximos(rubro, 2); if (!c.length) return "";
    return `<div class="mas"><div class="sec__head"><div><p class="eyebrow">En vivo</p><h2>${titulo}</h2></div><button type="button" class="link" data-go="home" data-focus="pick">Buscar otro día u hora</button></div><div class="rail">${c.map(slotCard).join("")}</div></div>`;
  };
  const franjasHTML = (rubro) => btnx("franja-h", 'data-k=""', S.franja === "", "Todo el día") + franjasDe(rubro).map((f) => btnx("franja-h", `data-k="${f}"`, S.franja === f, FRANJAS[f])).join("");
  const extraHTML = () => S.rubro === "padel" ? btnx("techada-h", "", S.techada, "Solo techadas")
    : S.rubro === "futbol" ? btnx("tam-h", 'data-k=""', !S.tam, "Fútbol 5 o 7") + TAMS.map((t) => btnx("tam-h", `data-k="${t}"`, S.tam === t, `Fútbol ${t}`)).join("")
    : S.rubro === "barberia" ? btnx("svc-h", 'data-k=""', S.svc === "", "Cualquier servicio") + Object.entries(SVCS).map(([k, n]) => btnx("svc-h", `data-k="${k}"`, S.svc === k, n)).join("") : "";
  const precioCard = (v) => { const sv = v.svcs.find((s) => s.id === S.svc); return sv ? Math.min(...Object.values(sv.p)) : minPrecio(v); };
  const slotCard = ({ v, s, d }) => {
    const di = dayInfo(d), sv = v.svcs.find((x) => x.id === S.svc) || v.svcs[0];
    return `<button type="button" class="now" data-act="open-slot" data-v="${v.id}" data-dia="${d}" data-t="${s.t}">
      <span class="eyebrow">${RUBROS[v.rubro].n}</span><span class="now__time">${s.t}<small>${d === 0 ? "hoy" : d === 1 ? "mañana" : DOW3[di.dow]}</small></span>
      <span class="now__name">${esc(v.name)}</span><span class="vcard__z">${zonaN(v.zona)}</span>
      <span class="now__meta"><span><span class="dot"></span>${quedan(s, v)}</span><b class="mono" style="font-weight:500">${money(precioDe(sv, di, s.start))}</b></span></button>`;
  };

  // ---------- Calendario de "Cuándo" (pedido del dueño, 26/11) ----------
  // Se abre al tocar el campo y muestra el mes; se pueden elegir hoy y los 6 días siguientes (los que tienen turnos en
  // los resultados y en la ficha), siempre a la vista; los demás se ven apagados. Con el teclado: flechas y Escape.
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const diaUTC = (key) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  // El mes de hoy, de lunes a domingo, y si los 7 días pasan al mes siguiente, también esa semana: siempre se ven todos
  function pintarCal() {
    const cal = $("#f-cal");
    if (!cal || cal.hidden) return;
    const DIA = 864e5, hoy = diaUTC(dayInfo(0).key), fin = hoy + 6 * DIA, h = new Date(hoy), y = h.getUTCFullYear(), m = h.getUTCMonth();
    const primero = Date.UTC(y, m, 1), tope = Math.max(Date.UTC(y, m + 1, 0), fin);
    const desde = primero - ((new Date(primero).getUTCDay() + 6) % 7) * DIA, hasta = tope + ((7 - new Date(tope).getUTCDay()) % 7) * DIA;
    const celdas = [];
    for (let t = desde; t <= hasta; t += DIA) {
      const dt = new Date(t), i = Math.round((t - hoy) / DIA), afuera = dt.getUTCMonth() !== m ? " is-afuera" : "";
      celdas.push(i >= 0 && i <= 6
        ? `<button type="button" class="cal__d${afuera}${i === S.dia ? " is-on" : ""}${i === 0 ? " is-hoy" : ""}" data-act="cal-dia" data-i="${i}" aria-pressed="${i === S.dia}" aria-label="${dayFull(i)}">${dt.getUTCDate()}</button>`
        : `<span class="cal__d${afuera}" aria-hidden="true">${dt.getUTCDate()}</span>`);
    }
    const f = new Date(fin), m2 = f.getUTCMonth(), y2 = f.getUTCFullYear(), ult = dayInfo(6);
    const titulo = m2 === m ? `${cap(MESES[m])} ${y}` : y2 === y ? `${cap(MESES[m])} y ${MESES[m2]} ${y}` : `${cap(MESES[m])} ${y} y ${MESES[m2]} ${y2}`;
    cal.innerHTML = `<p class="cal__head"><b>${titulo}</b></p>
      <div class="cal__grid">${["lu", "ma", "mi", "ju", "vi", "sá", "do"].map((x) => `<span class="cal__dow" aria-hidden="true">${x}</span>`).join("")}${celdas.join("")}</div>
      <p class="cal__nota">Hay turnos para reservar hasta el ${DOWL[ult.dow]} ${ult.d}/${ult.m}.</p>`;
  }
  function abrirCal(abrir) {
    const cal = $("#f-cal"), b = $("#f-dia");
    if (!cal || !b || cal.hidden === !abrir) return;
    cal.hidden = !abrir; b.setAttribute("aria-expanded", String(abrir));
    if (abrir) { pintarCal(); const on = $(".cal__d.is-on", cal); on && on.focus(); }
  }
  // se cierra al tocar afuera (antes que el resto de los clics: el calendario se vuelve a dibujar) o al salir con Tab
  document.addEventListener("click", (e) => { const cal = $("#f-cal"); if (cal && !cal.hidden && !e.target.closest(".ff-cal")) abrirCal(false); }, true);
  document.addEventListener("focusout", (e) => { const w = e.target.closest && e.target.closest(".ff-cal"); if (w && e.relatedTarget && !w.contains(e.relatedTarget)) abrirCal(false); });
  document.addEventListener("keydown", (e) => {
    const cal = $("#f-cal");
    if (!cal || cal.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); abrirCal(false); $("#f-dia").focus(); return; }
    const paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], b = e.target.closest && e.target.closest(".cal__d[data-i]");
    if (!paso || !b) return;
    e.preventDefault();
    const i = +b.dataset.i + paso;
    if (i < 0 || i > 6) return;
    const x = $(`.cal__d[data-i="${i}"]`, cal); x && x.focus();
  });

  Mov.formatos({ plata: money }); // los montos que cuentan solos (data-contar-f="plata") usan el formato de la página
  // ---------- Resultados: lugares con preview de horarios ----------
  function renderResultados() { listaResultados(); revelar($("#r-list")); }
  // Un grupo de botones (rubros, días) se rehace solo si cambió lo que tiene; si es el mismo, cambia nada más cuál está
  // elegido: así el fondo del elegido viaja de uno a otro y el color de las letras cambia con su transición (30/12)
  function pintarGrupo(el, html) {
    const tpl = document.createElement("template"); tpl.innerHTML = html;
    const nuevos = [...tpl.content.children], viejos = [...el.children].filter((x) => !x.classList.contains("mov-ind"));
    const igual = nuevos.length === viejos.length && nuevos.every((n, i) => n.outerHTML.replace(/ (class|aria-pressed)="[^"]*"/g, "") === viejos[i].outerHTML.replace(/ (class|aria-pressed)="[^"]*"/g, ""));
    if (!igual) { el.innerHTML = html; return; }
    nuevos.forEach((n, i) => {
      const v = viejos[i];
      v.classList.toggle("is-on", n.classList.contains("is-on"));
      if (n.hasAttribute("aria-pressed") && v.getAttribute("aria-pressed") !== n.getAttribute("aria-pressed")) v.setAttribute("aria-pressed", n.getAttribute("aria-pressed"));
    });
  }
  // Lo que cambia la lista de lugares: con un filtro, cada tarjeta viaja a su lugar nuevo (las que llegan, aparecen); con
  // otro día, la lista entra del lado del día elegido. Las tarjetas ya no "suben" al verse: ya están a la vista.
  function moverResultados(cambiar, dir) {
    const quietas = () => $$("#r-list .rcard").forEach((el) => (el.dataset.subio = "1"));
    if (S.page !== "resultados") return cambiar();
    if (dir) { cambiar(); quietas(); Mov.deslizar($("#r-list"), dir); return; }
    Mov.flip("#r-list", () => { cambiar(); quietas(); });
  }
  function listaResultados() {
    const R = RUBROS[S.rubro], vs0 = VENUES.filter((v) => v.rubro === S.rubro);
    pintarSecs();
    pintarGrupo($("#r-rubros"), SECCIONES[S.sec].rubros.map((k) => `<button type="button" class="pill" data-act="tile" data-k="${k}" aria-pressed="${k === fotoDe(S.rubro)}">${RUBROS[k].n}</button>`).join("")
      + (extraHTML() ? `<span class="sep" aria-hidden="true"></span>${extraHTML().replace(/chipx/g, "pill")}` : ""));
    // Pádel: "Canchas | Clases" al lado del título, a la vista también en el celular (el fondo blanco se desliza al elegido)
    const rq = $("#r-que"), iq = S.rubro === "clases" ? 1 : 0;
    rq.hidden = !conClases(S.rubro);
    if (!rq.hidden) {
      if (!rq.firstElementChild) rq.innerHTML = `<div class="secs secs--n" role="group" aria-label="Qué querés reservar" style="--n:2">${[["padel", "Canchas"], ["clases", "Clases"]].map(([k, t]) => `<button type="button" data-act="tile" data-k="${k}">${t}</button>`).join("")}</div>`;
      const sw = rq.firstElementChild; sw.style.setProperty("--i", iq);
      $$("button", sw).forEach((b, i) => b.setAttribute("aria-pressed", String(i === iq)));
    }
    pintarGrupo($("#r-dias"), Array.from({ length: 7 }, (_, i) => { const d = dayInfo(i); return `<button type="button" class="day${i === S.dia ? " is-on" : ""}" data-act="dia-h" data-i="${i}" aria-pressed="${i === S.dia}"><span>${dayShort(i)}</span><b>${d.d}</b></button>`; }).join(""));
    $("#r-franjas").innerHTML = franjasHTML(S.rubro).replace(/chipx/g, "pill");
    const zs = $("#r-zona"); zs.innerHTML = zonaOpts(S.rubro); zs.value = S.zona;

    const lista = vs0.filter(matchV).map((v) => ({ v, sl: libresF(v, S.dia) })).sort((a, b) => b.sl.length - a.sl.length);
    const con = lista.filter((x) => x.sl.length).length;
    $("#r-t").textContent = `${S.rubro === "clases" ? R.n : `Turnos de ${R.n.toLowerCase()}`}${S.zona ? " en " + ZONAS[S.zona] : ""}`;
    $("#r-s").textContent = `${dayFull(S.dia)}${S.franja ? " · " + FRANJAS[S.franja].toLowerCase() : ""} · ${con} ${con === 1 ? "lugar con turnos libres" : "lugares con turnos libres"}`;
    const box = $("#r-list");
    if (!vs0.length && realesFalla) { box.innerHTML = `<div class="empty" role="alert"><h3>No pudimos cargar los lugares</h3><p>Revisá tu conexión y volvé a intentar.</p><button type="button" class="btn btn--primary" data-act="reintentar">Volver a intentar</button></div>`; return; }
    if (!vs0.length) { box.innerHTML = `<div class="empty"><h3>${esc(R.vacio || `Todavía no hay lugares de ${R.n.toLowerCase()} en Bookea`)}</h3><p>${esc(R.vacioP || "Se van sumando de a uno. Si tenés uno, sumalo y aparecé acá.")}</p><a class="btn btn--primary" href="#sumate">Sumá tu negocio</a></div>`; return; }
    if (!lista.length) { box.innerHTML = `<div class="empty"><h3>No hay lugares con esos filtros</h3><p>Probá con otra zona o quitá los filtros.</p><button type="button" class="btn btn--ink" data-act="reset-f">Quitar filtros</button></div>`; return; }
    if (!con) {
      let sig = -1;
      for (let d = S.dia + 1; d < 7 && sig < 0; d++) if (lista.some((x) => libresF(x.v, d).length)) sig = d;
      box.innerHTML = `<div class="empty"><h3>No quedan turnos ${S.franja ? "en esa franja" : "ese día"}</h3><p>${sig >= 0 ? `El próximo día con lugar es ${dayFull(sig).toLowerCase()}.` : "Probá con otra franja o zona."}</p>${sig >= 0 ? `<button type="button" class="btn btn--primary" data-act="dia-h" data-i="${sig}">Ver ${dayFull(sig).toLowerCase()}</button>` : `<button type="button" class="btn btn--ink" data-act="reset-f">Quitar filtros</button>`}</div>`;
      return;
    }
    box.innerHTML = lista.map(({ v, sl }) => `<article class="rcard${sl.length ? "" : " is-empty"}" data-k="${esc(v.id)}"><button type="button" class="rcard__ph" data-act="ficha" data-v="${v.id}" data-dia="${S.dia}" aria-label="Ver ${esc(v.name)}">${portada(v, "", 'loading="lazy"')}<span class="tag">${R.n}</span></button>
        <div class="rcard__b"><div class="rcard__top"><div><h3>${esc(v.name)}</h3><p>${zonaN(v.zona)} · ${v.units.length} ${v.units.length === 1 ? R.un.toLowerCase() : R.uns}</p></div><div class="rcard__price"><small>desde</small>${money(precioCard(v))}</div></div>
        ${sl.length ? `<div class="qslots">${sl.slice(0, 6).map((s) => `<button type="button" class="qslot" data-act="open-slot" data-v="${v.id}" data-dia="${S.dia}" data-t="${s.t}">${s.t}<small class="${s.libres.length === 1 ? "last" : ""}">${quedan(s, v)}</small></button>`).join("")}</div>` : `<p style="color:var(--ink-500);font-size:14px"><span class="dot dot--off"></span>Sin turnos libres para este filtro</p>`}
        <div class="rcard__foot"><button type="button" class="link" data-act="ficha" data-v="${v.id}" data-dia="${S.dia}">${sl.length > 6 ? `Ver los ${sl.length} horarios` : "Ver el lugar"}</button></div></div></article>`).join("");
  }
  function elegirRubro(k) {
    S.sec = secDe(k); S.ult[S.sec] = k;
    if (S.rubro !== k) { S.rubro = k; S.techada = false; S.tam = ""; S.svc = ""; S.franja = ""; if (S.zona && !VENUES.some((v) => v.rubro === k && v.zona === S.zona)) S.zona = ""; }
    S.page === "resultados" ? renderResultados() : renderBuscador();
  }
  const refrescar = () => (S.page === "resultados" ? renderResultados() : renderBuscador());

  // ---------- Ficha: perfil del lugar ----------
  const curSvc = () => venue(S.f.v).svcs.find((s) => s.id === S.f.svc);
  const AMI = `<svg class="icon" aria-hidden="true"><use href="#i-check"/></svg>`;
  // El mapa dibujado (no es el lugar exacto): el punto va a la derecha para que el rótulo de abajo a la izquierda no lo tape
  const mapSVG = (seed) => {
    const h = hash(seed), r = (i, m) => ((h >>> (i * 4)) & 255) / 255 * m;
    const roads = [0, 1, 2, 3, 4].map((i) => `<path d="M${r(i, 200) - 40} ${r(i + 1, 240)} Q ${200 + r(i + 2, 300)} ${r(i + 3, 240)} ${660 + r(i, 40)} ${r(i + 5, 240)}" stroke="#fff" stroke-width="${8 + (i % 3) * 5}" fill="none" stroke-linecap="round"/>`).join("");
    const cross = [0, 1, 2, 3].map((i) => `<path d="M${80 + i * 150 + r(i, 70)} -10 L ${120 + i * 150 + r(i + 2, 90)} 250" stroke="#fff" stroke-width="${6 + (i % 2) * 4}" fill="none"/>`).join("");
    return `<svg viewBox="0 0 640 240" role="img" aria-label="Zona aproximada del lugar"><rect width="640" height="240" fill="#e9eef0"/><rect x="${40 + r(7, 300)}" y="${20 + r(8, 80)}" width="150" height="80" rx="30" fill="#d3e8e1"/><rect x="${360 + r(9, 100)}" y="${130 + r(6, 40)}" width="120" height="70" rx="26" fill="#d3e8e1"/>${roads}${cross}<circle cx="470" cy="112" r="58" fill="#e4572e" fill-opacity=".16" stroke="#e4572e" stroke-opacity=".5"/><circle cx="470" cy="112" r="11" fill="#e4572e" stroke="#fff" stroke-width="4"/></svg>`;
  };
  // "Dónde queda": el mapa dibujado con el rótulo encima, en todos (pedido del dueño, 28/11: el de los ejemplos "está muy
  // bueno"). En uno de verdad el rótulo lleva su dirección y toda la tarjeta abre Google Maps ("que se pueda apretar
  // directamente la dirección, no un botón aparte"); en los de ejemplo, la zona.
  const dondeQueda = (v) => {
    const ir = v.real ? comoLlegar(v) : "";
    const t1 = v.real ? v.direccion || v.ciudad || ZONAS[v.zona] : ZONAS[v.zona];
    const t2 = v.real ? (v.direccion && v.ciudad ? v.ciudad : "") : "Valle de Uco, Mendoza";
    const rotulo = `<span class="mapbox__t"><b>${esc(t1)}</b>${t2 ? `<span>${esc(t2)}</span>` : ""}${ir ? `<span class="mapbox__ir">Abrir en Google Maps<svg class="icon" aria-hidden="true"><use href="#i-back"/></svg></span>` : ""}</span>`;
    return ir
      ? `<a class="mapbox mapbox--ir" href="${esc(ir)}" target="_blank" rel="noopener" aria-label="${esc(`${t1}${t2 ? ", " + t2 : ""}: abrir en Google Maps`)}">${mapSVG(v.id).replace('role="img" aria-label="Zona aproximada del lugar"', 'aria-hidden="true"')}${rotulo}</a>`
      : `<div class="mapbox">${mapSVG(v.id)}${rotulo}</div>`;
  };
  const horarios = (v) => v.bloques.map(([a, b]) => `${a} a ${fmt(toMin(b))}`).join(" y ");
  // Cada dato de "Información adicional", con su ícono (28/11: "que no sea todo texto, ponele más onda")
  const INFO = (ic, t) => `<dt><svg class="icon" aria-hidden="true"><use href="#i-${ic}"/></svg>${t}</dt>`;
  // Las filas de la tabla de precios: por franja (los de verdad), por servicio (barberías de ejemplo) o día, noche y finde
  const preciosHTML = (v) => {
    const sv0 = v.svcs[0];
    return v.real && !v.servicio
        ? (sv0.franjas.length ? sv0.franjas : [{ desde: "", precio: 0 }]).map((x) => `<tr><th scope="row">${x.desde ? `${esc(x.desde)} a ${esc(x.hasta)}` : "Turno"}<small>${pideSena(v) ? `seña ${money(senaDe(x.precio, v))}` : "sin seña"}</small></th><td>${money(x.precio)}</td></tr>`).join("")
        : porServicio(v)
        ? v.svcs.map((s) => `<tr><th scope="row">${esc(s.n)}<small>${s.min} min${v.real ? ` · ${pideSena(v) ? `seña ${money(senaDe(s.precio, v))}` : "sin seña"}` : ""}</small></th><td>${money(s.precio != null ? s.precio : s.p.dia)}</td></tr>`).join("")
        : `<tr><th scope="row">Lun a vie · hasta las 20<small>seña ${money(senaDe(sv0.p.dia))}</small></th><td>${money(sv0.p.dia)}</td></tr><tr><th scope="row">Lun a vie · desde las 20<small>seña ${money(senaDe(sv0.p.noche))}</small></th><td>${money(sv0.p.noche)}</td></tr><tr><th scope="row">Sáb y dom<small>seña ${money(senaDe(sv0.p.finde))}</small></th><td>${money(sv0.p.finde)}</td></tr>`;
  };
  function renderFicha() {
    const v = venue(S.f.v), R = RUBROS[v.rubro], sv0 = v.svcs[0], fotos = v.fotos.slice(0, 3);
    const filas = preciosHTML(v);
    // Todo a lo ancho (pedido del dueño, 19/11): fotos, días y, al tocar un día, sus horarios. El resto, en tarjetas
    // compactas (28/11: "hay demasiado espacio debajo de donde sacar los turnos"): en la compu, tres por fila.
    $("#ficha-root").innerHTML = `
      <a class="back" href="#" data-act="back"><svg class="icon"><use href="#i-back"/></svg>Volver</a>
      <div class="ficha">
        <div class="ficha__head">
          <div${v.real ? ` class="ficha__quien"><span class="ficha__av" aria-hidden="true">${IMG[v.id] ? `<img src="${IMG[v.id]}" alt="" />` : esc(iniciales(v.name))}</span><div` : ""}><p class="eyebrow">${SECCIONES[secDe(v.rubro)].n} · ${R.n}</p><h1>${esc(v.name)}</h1>
          <div class="facts"><span><svg class="icon"><use href="#i-pin"/></svg>${zonaN(v.zona)}</span><span><svg class="icon"><use href="#i-clock"/></svg>${turnosTxt(v)}</span><span><svg class="icon"><use href="#i-shield"/></svg>${pideSena(v) ? `Seña ${pctDe(v)} %` : "Sin seña"}</span></div></div>${v.real ? "</div>" : ""}
          <p class="ficha__desde"><small>desde</small><b>${money(minPrecio(v))}</b><span>${v.rubro === "clases" ? "por clase" : "por turno"}</span></p>
        </div>
        ${v.real ? "" /* su foto es la de perfil (chica): va al lado del nombre, y los horarios suben */ : `<div class="gal${fotos.length < 2 ? " is-solo" : fotos.length === 2 ? " is-duo" : ""}">${fotos.map((k) => `<figure>${img(k, "")}</figure>`).join("")}</div>`}
        <section class="reserva" id="book" aria-labelledby="book-t"></section>
        <div class="ficha__rest">
          <div class="blk"><h2>Sobre el lugar</h2><p>${esc(v.desc)} ${v.units.length} ${v.units.length === 1 ? R.un.toLowerCase() : R.uns}: ${v.units.map(esc).join(", ")}.</p></div>
          ${v.real ? `<div class="blk"><h2>Horarios</h2><table class="ptable"><caption class="sr-only">Horarios</caption><tbody>${horariosDe(v).map(([d, h]) => `<tr${h === "Cerrado" ? ' class="is-cerrado"' : ""}><th scope="row">${d}</th><td>${esc(h)}</td></tr>`).join("")}</tbody></table></div>`
            : `<div class="blk"><h2>Lo que ofrece</h2><ul class="ame">${v.ame.map((k) => `<li>${AMI}${AM[k]}</li>`).join("")}</ul></div>`}
          <div class="blk"><h2>${porServicio(v) ? "Servicios y precios" : "Precios por horario"}</h2><table class="ptable"><caption class="sr-only">Precios</caption><tbody>${filas}</tbody></table></div>
          <div class="blk blk--donde"><h2>Dónde queda</h2>${dondeQueda(v)}<p class="mapnote">${v.real ? (comoLlegar(v) ? "Tocá el mapa para ver cómo llegar." : "La dirección te llega al confirmar el turno.") : "Ubicación aproximada. La dirección exacta te llega al confirmar el turno."}</p></div>
          <div class="blk blk--ancho"><h2>Información adicional</h2><dl class="dl info">
            ${v.real ? "" : `<div>${INFO("clock", "Horarios")}<dd><b>Todos los días</b> · ${horarios(v)}</dd></div>`}
            <div>${INFO("pin", "Llegada")}<dd>Llegá <b>10 minutos antes</b> para empezar a horario.</dd></div>
            <div>${INFO("shield", "Pagos")}<dd>${pideSena(v) ? `<b>Seña del ${pctDe(v)} %</b> online con Mercado Pago. El resto lo abonás en el lugar.` : "<b>Este lugar no pide seña:</b> no pagás nada al reservar y el turno lo abonás en el lugar."}</dd></div>
            <div>${INFO("cal", "Cancelación")}<dd>${pideSena(v) ? reglaCancelar(v.devuelve, v.cancel) : SIN_SENA_CANCELAR}</dd></div>
            <div>${INFO("check", "Cómo reservás")}<dd>${pideSena(v) ? "Elegís día y horario, entrás con tu cuenta y <b>pagás la seña</b>." : "Elegís día y horario, entrás con tu cuenta y <b>confirmás</b>."} El turno queda en Mis turnos y te llega la confirmación por mail.</dd></div></dl>
            ${v.real ? "" : `<span class="demo">Negocio de ejemplo · demo</span>`}</div>
        </div>
      </div>
      <div class="irpagar" id="ir-pagar" role="region" aria-label="Turno elegido" hidden></div>`;
    renderBook();
  }
  // Días a todo el ancho (con su cupo); al tocar uno, sus horarios abajo; con un horario elegido, el aviso verde "Ir a pagar"
  function renderBook() {
    const v = venue(S.f.v), f = S.f, R = RUBROS[v.rubro], di = dayInfo(f.dia), svc = curSvc();
    // los tamaños de cancha del lugar (fútbol 5 y 7): si tiene los dos, se elige cuál
    const tamsV = v.rubro === "futbol" ? TAMS.filter((t) => v.units.some((u) => tamDe(u) === t)) : [];
    const sl = slotsFicha(v, f.dia), sel = f.abierto ? sl.find((s) => s.t === f.t && s.libres.length) : null;
    if (!sel) f.t = null;
    if (sel && !sel.libres.includes(f.unit)) f.unit = sel.libres[0]; // la primera libre queda elegida, y se ve cuál es
    // Con más de una cancha (o barbero) libre a esa hora, se elige cuál justo debajo del horario elegido (pedido del dueño, 19/11)
    const qu = porServicio(v) ? "con quién" : `${R.un.toLowerCase()}`;
    const eleccion = sel && sel.libres.length > 1 ? `<div class="eleccion" id="f-eleccion"><p class="slots__g">${porServicio(v) ? "¿Con quién?" : `¿En qué ${qu}?`} · ${sel.t}</p>
      <div class="slots" role="group" aria-label="Elegí ${porServicio(v) ? qu : `la ${qu}`} para las ${sel.t}">${sel.libres.map((u) => { const [nom, det] = u.split(" · "); return `<button type="button" class="slot slot--u${f.unit === u ? " is-on" : ""}" data-act="f-unit" data-u="${esc(u)}" aria-pressed="${f.unit === u}"><b>${esc(nom)}</b><small>${det ? esc(cap(det)) : "Libre"}</small></button>`; }).join("")}</div></div>` : "";
    // Un día sin horario en su Mi negocio dice "Cerrado", no "Completo" (pedido del dueño, 28/11); hoy, pasada la última
    // hora, "Sin horarios"
    const cerradoDia = (i) => !iniciosDe(v, dayInfo(i).dow).length;
    const dias = Array.from({ length: 7 }, (_, i) => {
      const s7 = slotsFicha(v, i), n = s7.filter((s) => s.libres.length).length, tot = s7.length || 1, d = dayInfo(i), on = f.abierto && i === f.dia, cerrado = cerradoDia(i);
      return `<button type="button" class="cupo${on ? " is-on" : ""}${n ? "" : " is-zero"}${cerrado ? " is-cerrado" : ""}" data-act="f-dia" data-i="${i}" aria-pressed="${on}"><span>${i === 0 ? "Hoy" : i === 1 ? "Mañana" : DOW3[d.dow]}</span><b>${d.d}</b><i style="--p:${Math.round((n / tot) * 100)}%"></i><small>${n ? `${n} ${n === 1 ? "libre" : "libres"}` : cerrado ? "Cerrado" : s7.length ? "Completo" : "Sin horarios"}</small></button>`;
    }).join("");
    const grupos = ["manana", "tarde", "noche"].map((g) => [g, sl.filter((s) => s.franja === g)]).filter(([, a]) => a.length);
    const titulo = f.dia < 2 ? `Horarios de ${diaCorto(f.dia)}` : `Horarios del ${DOWL[di.dow]} ${di.d}/${di.m}`;
    const panel = !f.abierto ? `<p class="reserva__hint">Tocá un día para ver sus horarios libres.</p>` : `
      <div class="reserva__panel" id="book-panel">
        <div class="reserva__ph"><h3>${titulo}</h3>${tamsV.length > 1 ? `<label class="reserva__svc"><span class="eyebrow">Cancha</span><select class="sel" id="b-tam"><option value="">Fútbol 5 o 7</option>${tamsV.map((t) => `<option value="${t}"${S.tam === t ? " selected" : ""}>Fútbol ${t}</option>`).join("")}</select></label>` : ""}${v.svcs.length > 1 ? `<label class="reserva__svc"><span class="eyebrow">Servicio</span><select class="sel" id="f-svc">${v.svcs.map((s) => `<option value="${s.id}"${s.id === f.svc ? " selected" : ""}>${s.n} · ${s.min} min · ${money(precioDe(s, di, 18 * 60))}</option>`).join("")}</select></label>` : ""}</div>
        ${sl.length ? grupos.map(([g, a]) => `${grupos.length > 1 ? `<p class="slots__g">${FRANJAS[g]}</p>` : ""}<div class="slots">${a.map((s) => `<button type="button" class="slot${s.t === f.t ? " is-on" : ""}" data-act="f-slot" data-t="${s.t}" ${s.libres.length ? "" : "disabled"} aria-pressed="${s.t === f.t}"><b>${s.t}</b><small class="${s.libres.length === 1 ? "last" : ""}">${s.libres.length ? quedan(s, v) : "Completo"}</small></button>`).join("")}</div>${sel && a.includes(sel) ? eleccion : ""}`).join("") : `<p class="book__empty">${cerradoDia(f.dia) ? `Cerrado los ${/s$/.test(DOWL[di.dow]) ? DOWL[di.dow] : DOWL[di.dow] + "s"}. Elegí otro día con turnos libres.` : `Ya no quedan turnos para ${dayFull(f.dia).toLowerCase()}. Probá otro día.`}</p>`}
      </div>`;
    // Un negocio con canchas de varios deportes (11/12): se elige cuál, con la misma pastilla de Deportes | Servicios
    const gr = grupoDe(v);
    const depSw = gr.length > 1 ? `<div class="reserva__dep"><p class="eyebrow" id="b-dep-t">¿Qué querés jugar?</p><div class="secs secs--n" role="group" aria-labelledby="b-dep-t" style="--i:${gr.indexOf(v)};--n:${gr.length}">${gr.map((x) => `<button type="button" data-act="f-dep" data-v="${x.id}" aria-pressed="${x === v}">${esc(RUBROS[x.rubro].n)}</button>`).join("")}</div></div>` : "";
    $("#book").innerHTML = `
      <div class="reserva__top"><div><p class="eyebrow">Reservá tu turno</p><h2 id="book-t">Elegí el día</h2></div><p class="reserva__nota">${pideSena(v) ? "Cada horario tiene su propio cupo. Al reservar, te lo guardamos 10 minutos para pagar la seña." : "Cada horario tiene su propio cupo. Este lugar no pide seña: elegís el horario, confirmás y listo."}</p></div>
      ${depSw}<div class="cupos" role="group" aria-label="Día" data-ind="cupos">${dias}</div>${panel}`;
    // El aviso verde de abajo: aparece solo con un horario elegido y no tapa la lectura
    const ir = $("#ir-pagar");
    if (sel) {
      const unitTxt = f.unit === "any" ? sel.libres[0] : f.unit, precio = precioDe(svc, di, sel.start), sena = senaDe(precio, v, unitTxt);
      ir.innerHTML = `<div class="irpagar__t"><b>${keyLabel(di.key)} · ${sel.t}</b><span>${esc(unitTxt)}${v.svcs.length > 1 ? " · " + esc(svc.n) : ""}${sena ? ` · seña <span data-contar="${sena}" data-contar-k="ir-sena" data-contar-f="plata">${money(sena)}</span>` : " · sin seña"} · <span data-contar="${precio}" data-contar-k="ir-precio" data-contar-f="plata">${money(precio)}</span> el turno · hasta las ${sel.end}</span></div><button type="button" class="btn irpagar__btn" data-act="reservar">${sena ? "Ir a pagar" : "Reservar"}<svg class="icon" aria-hidden="true"><use href="#i-back"/></svg></button>`;
      if (ir.hidden) { ir.hidden = false; void ir.offsetWidth; }
      ir.classList.add("is-on");
    } else { ir.hidden = true; ir.classList.remove("is-on"); }
    document.body.classList.toggle("con-irpagar", !!sel);
  }
  function reservar() {
    const v = venue(S.f.v), f = S.f, di = dayInfo(f.dia), svc = curSvc(), r = vigente();
    // si ya tenía guardado este mismo horario, sigue con ese y con el tiempo que le queda
    if (r && r.vid === v.id && (r.fa || r.key) === di.key && r.t === f.t && r.svc === svc.id && (f.unit === "any" || f.unit === r.unit)) return go("pago");
    const s = slotsFicha(v, f.dia).find((x) => x.t === f.t);
    if (!s || !s.libres.length) { toast("Ese horario se acaba de ocupar"); return renderBook(); }
    const unit = f.unit !== "any" && s.libres.includes(f.unit) ? f.unit : s.libres[0];
    const precio = precioDe(svc, di, s.start), sena = senaDe(precio, v, unit);
    // En uno de verdad va también lo que pide la base: la cancha (rec) y el horario como en su agenda (fa y min).
    // key y t son el día y la hora de verdad: un turno de las 00:30 que sigue a la noche es del día siguiente.
    const real = v.real ? { nid: v.nid, rec: v.recIds[unit], fa: di.key, min: s.start } : {};
    S.res = { id: "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), vid: v.id, svc: svc.id, key: v.real && s.start >= 1440 ? sumarDia(di.key, 1) : di.key,
      t: s.t, end: s.end, unit, precio, sena, cancel: v.cancel, devuelve: v.devuelve !== false, vence: Date.now() + HOLD, ...real };
    S.vencida = null;
    guardar(); reloj();
    go("pago");
    if (r) toast("Cambiaste de turno: el anterior quedó libre");
  }

  // ---------- La página del negocio (bookea.ar/nombre) ----------
  // Rehecha el 25/11, pedido del dueño: "esta página no es para reservar, es para que los negocios tengan su propio lugar"
  // y "nuestros colores no debemos utilizarlos tanto, es de los negocios". Sin la barra de arriba, la de abajo ni el pie de
  // Bookea; en blanco, negro y grises (el color lo ponen sus fotos); el logo de Bookea chico y transparente arriba a la
  // izquierda, sobre la portada. Portada, el lugar (su historia y sus características), fotos, ubicación con mapa, horarios
  // y contacto, y al final "Reservar turno", que lleva a sus turnos (bookea.ar/nombre/reservar). Los de ejemplo también la
  // tienen, con sus fotos de muestra y el cartel de ejemplo.
  const paginaDe = (v) => (v.real ? v.pagina : {
    frase: "", historia: v.desc, logo: "", portada: IMG[v.fotos[0]] || "", galeria: v.fotos.slice(1).map((k) => IMG[k]).filter(Boolean),
    instagram: "", tiktok: "", facebook: "", whatsapp: "", servicios: v.ame || [], tarjetas: { lugar: [], serv: [], ubi: [] },
  });
  const parrafos = (t) => String(t || "").split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join("");
  const waDe = (n) => { const d = String(n || "").replace(/\D/g, "").replace(/^0/, ""); return d ? "https://wa.me/" + (d.startsWith("54") ? d : "549" + d) : ""; };
  const RED = (ico, txt, href) => `<li><a href="${esc(href)}" target="_blank" rel="noopener"><svg class="icon" aria-hidden="true"><use href="#i-${ico}"/></svg><span>${esc(txt)}</span></a></li>`;
  // El mapa de la sección Ubicación: Google Maps con su dirección (los de ejemplo, su zona)
  const mapaDe = (v) => {
    const q = v.real ? [v.direccion, v.ciudad].filter(Boolean).join(", ") : `${ZONAS[v.zona]}, Mendoza`;
    return q ? "https://maps.google.com/maps?q=" + encodeURIComponent(q + ", Argentina") + "&z=15&hl=es&output=embed" : "";
  };
  // El ícono de cada servicio en las tarjetas de la página del negocio (íconos de línea de index.html)
  const AMIC = { est: "auto", vest: "vest", duchas: "ducha", pileta: "pileta", quincho: "quincho", buf: "taza", parr: "parrilla", wifi: "wifi", mate: "taza",
    qr: "qr", cuen: "qr", tv: "tv", aire: "aire", led: "luz", luz: "luz", cesped: "cesped", polvo: "cancha", palas: "paleta", raq: "paleta", clases: "clases", torneos: "copa", cumple: "torta" };
  const DIAL = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  // La semana entera, de lunes a domingo, con el día de hoy marcado
  const semanaDe = (v) => [1, 2, 3, 4, 5, 6, 0].map((d) => {
    let t;
    if (v.real) { const h = v.horario[d]; t = !h || h.cerrado || hhmm(h.abre) === null || hhmm(h.cierra) === null ? "Cerrado" : `${h.abre} a ${h.cierra}`; }
    else t = v.bloques.map(([a, b]) => `${a} a ${fmt(toMin(b))}`).join(" y ");
    return { d: DIAL[d], t, hoy: d === dayInfo(0).dow };
  });
  // Segunda vuelta (25/11, pedido del dueño, con la página de Penedo Borges en Mendoza Icons de referencia): la foto
  // del lugar a toda la pantalla, que baja más despacio al bajar; abajo, tarjetas sutiles con lo que tiene el lugar
  // (cuántas canchas, turnos, horarios, dónde queda y cada servicio: pileta, vestuarios…), sin decir "Características";
  // su historia, la galería, los horarios con el día de hoy marcado, el mapa y al final el botón para reservar.
  // Compacta (26/11): menos aire, horarios y mapa en una sola sección, y el cierre como una franja chica.
  function renderLocal(st) {
    const v = venue(st.v), R = RUBROS[v.rubro], pg = paginaDe(v);
    const logo = pg.logo || (v.real ? IMG[v.id] || "" : "");
    const maps = v.real ? comoLlegar(v) : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${ZONAS[v.zona]}, Mendoza`);
    const mapa = mapaDe(v), ciudad = v.real ? String(v.ciudad || "").trim() : ZONAS[v.zona]; // uno de verdad sin ciudad: no dice "Sin ciudad"
    const semana = semanaDe(v), hoy = semana.find((x) => x.hoy) || semana[0];
    // los días seguidos que abren igual van en una fila ("Lunes a viernes", "Sábado y domingo", "Todos los días");
    // hoy se marca solo si hay más de una fila
    const tramos = [];
    semana.forEach((x) => { const u = tramos[tramos.length - 1]; if (u && u.t === x.t) u.dias.push(x); else tramos.push({ t: x.t, dias: [x] }); });
    const nomTramo = (ds) => (ds.length === 7 ? "Todos los días" : ds.length === 1 ? ds[0].d : `${ds[0].d} ${ds.length === 2 ? "y" : "a"} ${ds[ds.length - 1].d.toLowerCase()}`);
    const filaHor = ({ t, dias }) => { const h = tramos.length > 1 && dias.some((x) => x.hoy);
      return `<tr${h ? ' class="is-hoy"' : ""}><th scope="row">${nomTramo(dias)}${h ? `<span class="loc__hoy">Hoy</span>` : ""}</th><td>${esc(t)}</td></tr>`; };
    const icono = (n) => `<svg class="icon" aria-hidden="true"><use href="#i-${n}"/></svg>`;
    const redes = [
      pg.whatsapp && waDe(pg.whatsapp) ? ["wa", pg.whatsapp, waDe(pg.whatsapp), "WhatsApp"] : null,
      pg.instagram ? ["ig", "@" + pg.instagram, `https://www.instagram.com/${pg.instagram}/`, "Instagram"] : null,
      pg.tiktok ? ["tt", "@" + pg.tiktok, `https://www.tiktok.com/@${pg.tiktok}`, "TikTok"] : null,
      pg.facebook ? ["fb", pg.facebook, `https://www.facebook.com/${pg.facebook}`, "Facebook"] : null,
    ].filter(Boolean);
    const gal = pg.galeria.slice(0, 6), fotoFin = gal[gal.length - 1] || pg.portada || "";
    const servs = (pg.servicios || []).filter((k) => AM[k]);
    // con canchas de varios deportes (11/12), todas las del negocio: "5 canchas" y "3 de pádel y 2 de fútbol"
    const gr = grupoDe(v), unidades = gr.flatMap((x) => x.units);
    const esDep = secDe(v.rubro) === "deportes" && !porServicio(v), nU = unidades.length;
    const porDep = gr.length > 1 ? gr.map((x) => `${x.units.length} de ${RUBROS[x.rubro].n.toLowerCase()}`) : [];
    const deDeps = porDep.length ? `${porDep.slice(0, -1).join(", ")} y ${porDep[porDep.length - 1]}` : "";
    // el detalle de las canchas: si todas lo tienen, solo el detalle ("Techada"); si no, cuáles ("Cancha 3: techada")
    const grupos = {};
    unidades.forEach((u) => { const [nom, det] = u.split(" · "); if (det && det.trim()) (grupos[det.trim().toLowerCase()] ||= []).push(nom); });
    const dets = Object.entries(grupos).map(([det, noms]) => (noms.length === nU ? cap(det) : `${noms.join(", ")}: ${det}`));
    // sus servicios por nombre (hasta cuatro y "3 más")
    const svsLoc = porServicio(v) ? v.svcs.filter((s) => s.id !== "turno") : [], ns = svsLoc.map((s) => s.n);
    const nomsLoc = ns.length > 4 ? `${ns.slice(0, 4).join(", ")} y ${ns.length - 4} más` : ns.length > 1 ? `${ns.slice(0, -1).join(", ")} y ${ns[ns.length - 1]}` : ns[0] || "";
    // Tres tarjetas anchas (pedido del dueño, 26/11: "características, servicios y ubicación, cada una con una o dos
    // fotos, ocupando todo el ancho"): el lugar (canchas, turnos, horarios), sus servicios y dónde está, con sus fotos al
    // costado. Si una no tiene fotos propias, usa una de las fotos del lugar; las que sobran van abajo de todo, de a tres.
    const datos = [
      [v.rubro === "barberia" ? "tijera" : esDep ? "cancha" : "shop",
        `${nU} ${nU === 1 ? R.un.toLowerCase() : R.uns}${esDep && !deDeps ? ` de ${R.n.toLowerCase()}` : ""}`,
        [deDeps, ...dets].filter(Boolean).join(" · ") || (esDep ? "" : unidades.map((u) => u.split(" · ")[0]).join(", "))],
      // los que trabajan por servicio: qué hacen (sin precios: la página es del negocio, los precios están en sus turnos)
      svsLoc.length ? ["check", `${svsLoc.length} ${svsLoc.length === 1 ? "servicio" : "servicios"}`, nomsLoc] : ["clock", turnosTxt(v), "Se reservan online"],
      ["cal", "Horarios", hoy.t === "Cerrado" ? "Hoy está cerrado" : `Hoy de ${hoy.t}`],
    ];
    const dato = ([i, t, c]) => `<li>${icono(i)}<b>${esc(t)}</b>${c ? `<span>${esc(c)}</span>` : ""}</li>`;
    const tj = pg.tarjetas || {}, sueltas = gal.slice();
    const fotosDe = (k, prestar) => { const l = (tj[k] || []).slice(0, 2); if (!l.length && prestar && sueltas.length) l.push(sueltas.shift()); return l; };
    const fLugar = fotosDe("lugar", true), fServ = servs.length ? fotosDe("serv", true) : [], fUbi = fotosDe("ubi", false);
    const figuras = (l, que) => `<div class="loc__fotos">${l.map((u, i) => `<figure><img src="${esc(u)}" alt="${esc(`${v.name}: ${que}${l.length > 1 ? ` (${i + 1})` : ""}`)}" loading="lazy" /></figure>`).join("")}</div>`;
    const bloque = (id, titulo, cuerpo, media) => `<article class="loc__bloque${media ? "" : " sin-fotos"}" aria-labelledby="${id}"><div class="loc__bloque-t"><h2 id="${id}">${esc(titulo)}</h2>${cuerpo}</div>${media}</article>`;
    const dir = v.real ? [v.direccion, v.ciudad].filter(Boolean).join(", ") : `${ciudad}, Mendoza`;
    // dónde estamos: la dirección, los horarios y "Cómo llegar"; al costado sus fotos (y el mapa abajo del texto) o el mapa
    const iframeMapa = mapa ? `<iframe title="Mapa: dónde queda ${esc(v.name)}" src="${esc(mapa)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>` : "";
    const ubiCuerpo = `${dir ? `<p class="loc__dir">${esc(dir)}${v.real ? "" : ". Ubicación aproximada: es un negocio de ejemplo."}</p>` : ""}
      <h3>Horarios</h3><table class="loc__hor"><caption class="sr-only">Horarios de ${esc(v.name)}</caption><tbody>${tramos.map(filaHor).join("")}</tbody></table>
      ${maps || redes.length ? `<ul class="loc__acc" aria-label="Cómo llegar, redes y contacto">${maps ? `<li><a href="${esc(maps)}" target="_blank" rel="noopener">${icono("pin")}<span>Cómo llegar</span></a></li>` : ""}${redes.map(([i, t, h]) => `<li><a href="${esc(h)}" target="_blank" rel="noopener">${icono(i)}<span>${esc(t)}</span></a></li>`).join("")}</ul>` : ""}
      ${fUbi.length && iframeMapa ? `<div class="loc__mapa loc__mapa--chico">${iframeMapa}</div>` : ""}`;
    const ubiMedia = fUbi.length ? figuras(fUbi, "dónde está") : iframeMapa ? `<div class="loc__fotos loc__fotos--mapa"><div class="loc__mapa">${iframeMapa}</div></div>` : "";
    const B = `<svg class="loc__bk" aria-hidden="true"><use href="#bk-b"/></svg>`;
    $("#local-root").innerHTML = `
      <div class="loc">
        <header class="loc__hero${pg.portada ? " has-foto" : ""}">
          ${pg.portada ? `<img class="loc__bg" src="${esc(pg.portada)}" alt="" />` : ""}
          <div class="loc__arriba"><div class="wrap loc__arriba-in">
            <a class="loc__bookea" href="#" data-go="home" aria-label="Bookea, ir al inicio">${B}<span>Bookea</span></a>
            ${redes.length ? `<ul class="loc__redes-top">${redes.map(([i, , h, n]) => `<li><a href="${esc(h)}" target="_blank" rel="noopener" aria-label="${n} de ${esc(v.name)}">${icono(i)}</a></li>`).join("")}</ul>` : ""}
          </div></div>
          <div class="wrap loc__in">
            <span class="loc__logo${logo ? " has-img" : ""}" aria-hidden="true">${logo ? `<img src="${esc(logo)}" alt="" />` : esc(iniciales(v.name))}</span>
            <p class="loc__rubro">${esc(gr.length > 1 ? `${gr.slice(0, -1).map((x) => RUBROS[x.rubro].n).join(", ")} y ${RUBROS[gr[gr.length - 1].rubro].n}` : R.n)}${ciudad ? ` · ${esc(ciudad)}` : ""}</p>
            <h1>${esc(v.name)}</h1>
          </div>
        </header>
        <div class="wrap">
          <section class="loc__sec loc__intro" aria-labelledby="loc-intro">
            <h2 id="loc-intro">${esc(pg.frase || `Conocé ${v.name}`)}</h2>
            ${v.real ? "" : `<p class="loc__demo"><span class="demo">Negocio de ejemplo · demo</span></p>`}
            ${pg.historia ? `<div class="loc__texto">${parrafos(pg.historia)}</div>` : ""}
            <div class="loc__bloques">
              ${bloque("loc-lugar", esDep ? (nU === 1 ? `La ${R.un.toLowerCase()}` : `Las ${R.uns}`) : "El lugar", `<ul class="loc__datos">${datos.map(dato).join("")}</ul>`, fLugar.length ? figuras(fLugar, "el lugar") : "")}
              ${servs.length ? bloque("loc-serv", svsLoc.length ? "Comodidades" /* "Servicios" ya son los suyos (corte, color…) */ : "Servicios",`<ul class="loc__servs">${servs.map((k) => `<li>${icono(AMIC[k] || "check")}<span>${esc(AM[k])}</span></li>`).join("")}</ul>`, fServ.length ? figuras(fServ, "servicios") : "") : ""}
              ${bloque("loc-ubi", "Dónde estamos", ubiCuerpo, ubiMedia)}
            </div>
            ${sueltas.length ? `<div class="loc__gal" role="group" aria-label="Más fotos de ${esc(v.name)}">${sueltas.slice(0, 3).map((u, i) => `<figure><img src="${esc(u)}" alt="Foto ${i + 1} de ${esc(v.name)}" loading="lazy" /></figure>`).join("")}</div>` : ""}
          </section>
          <div id="loc-torneos"></div>
          <section class="loc__fin${fotoFin ? " has-foto" : ""}" aria-labelledby="loc-fin">
            ${fotoFin ? `<img class="loc__bg" src="${esc(fotoFin)}" alt="" loading="lazy" />` : ""}
            <div class="loc__fin-in">
              <div><h2 id="loc-fin">Reservá tu turno en ${esc(v.name)}</h2>
                <p>Elegís el día y el horario, y te llega la confirmación por mail.</p></div>
              <button type="button" class="loc__btn loc__btn--claro" data-act="ficha" data-v="${v.id}">Reservar turno</button>
            </div>
          </section>
        </div>
        <footer class="loc__pie"><div class="wrap"><a href="#" data-go="home">Reservas online con ${B}<b>Bookea</b></a></div></footer>
      </div>`;
    pintarTorneosClub(v);
    cargaTorneos.then(() => { if (S.page === "local" && $("#loc-torneos")) pintarTorneosClub(v); });
    const desc = document.querySelector('meta[name="description"]');
    if (desc && v.real) desc.setAttribute("content", (pg.frase || pg.historia || `${v.name}: reservá tu turno en Bookea.`).slice(0, 160));
    // las fotos, enteras: apenas se sabe la forma de cada una, se acomodan (ver armarFotos)
    $$(".loc__gal img, .loc__fotos img").forEach((im) => {
      const lista = () => { if (!im.naturalWidth) return; im.parentElement.dataset.r = Math.min(2.4, Math.max(0.5, im.naturalWidth / im.naturalHeight)).toFixed(4); armarFotos(im.closest(".loc__gal, .loc__fotos"), true); };
      if (im.complete) lista(); else im.addEventListener("load", lista, { once: true });
    });
    if (galRO) galRO.disconnect();
    if ("ResizeObserver" in window) { galRO = new ResizeObserver((es) => es.forEach((e) => armarFotos(e.target))); $$(".loc__gal, .loc__fotos").forEach((g) => galRO.observe(g)); }
  }
  // Las fotos del negocio, enteras (pedido del dueño, 26/11: "que entren en los recuadros completas"): cada una con su
  // forma, en filas que ocupan todo el ancho y tienen la misma altura dentro de la fila (como un álbum de fotos). Como
  // son pocas (hasta 8), se prueban todas las formas de cortarlas en filas y queda la de alturas más parejas y más
  // cerca de la buscada. Una fila que quedaría muy alta (una o dos fotos solas) no se estira: va centrada.
  // Grandes (pedido del dueño, 26/11: "no me disgustaba 3 y 3, que se sigan viendo un poco más grandes"): en la compu,
  // hasta tres por fila (seis fotos: 3 y 3) y más anchas que el resto de la página; en el celular, hasta dos.
  // En una tarjeta (.loc__fotos), sus una o dos fotos van en una sola fila, a todo el ancho de su lado (hasta 560 px
  // de alto), sobre un fondo gris claro que hace de marco.
  // Sin JavaScript: tres por fila (dos en el celular), en 4:3.
  const galAnchos = new WeakMap();
  let galRO = null;
  function armarFotos(g, forzar) {
    if (!g || !g.isConnected) return;
    const cs = getComputedStyle(g);
    const W = Math.floor(g.getBoundingClientRect().width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)) - 1;
    if (W <= 0 || (!forzar && galAnchos.get(g) === W)) return;
    galAnchos.set(g, W);
    const figs = [...g.children].filter((f) => f.tagName === "FIGURE"), n = figs.length;
    if (!n) return;
    const enTarjeta = g.classList.contains("loc__fotos");
    const gap = parseFloat(cs.columnGap) || 8, alto = W < 560 ? 160 : W < 900 ? 220 : 320;
    const tope = enTarjeta ? (W < 560 ? 360 : 620) : alto * 1.35, porFila = enTarjeta ? n : W < 700 ? 2 : 3;
    // en una tarjeta angosta (el celular parado), las fotos una arriba de la otra, a todo el ancho de su lado
    const apiladas = enTarjeta && W < 300;
    const rs = figs.map((f) => +f.dataset.r || 4 / 3);
    const altoDe = (a, b) => { let t = 0; for (let i = a; i < b; i++) t += rs[i]; return (W - gap * (b - a - 1)) / t; };
    let mejor = apiladas ? figs.map((_, i) => i).concat(n) : [0, n], puntos = Infinity;
    if (!enTarjeta) for (let m = 0; m < 1 << Math.max(0, n - 1); m++) { // cada bit: si hay corte de fila después de esa foto
      const cortes = [0];
      for (let i = 0; i < n - 1; i++) if (m & (1 << i)) cortes.push(i + 1);
      cortes.push(n);
      let p = 0;
      for (let k = 0; k < cortes.length - 1 && p < Infinity; k++) {
        if (cortes[k + 1] - cortes[k] > porFila) { p = Infinity; break; }
        const h = altoDe(cortes[k], cortes[k + 1]); p += (Math.min(h, tope) - alto) ** 2 + (h > tope ? (h - tope) * 40 : 0);
      }
      if (p < puntos) { puntos = p; mejor = cortes; }
    }
    for (let k = 0; k < mejor.length - 1; k++) {
      const h = Math.min(altoDe(mejor[k], mejor[k + 1]), tope);
      for (let i = mejor[k]; i < mejor[k + 1]; i++) { figs[i].style.width = `${Math.floor(rs[i] * h * 100) / 100}px`; figs[i].style.height = `${Math.round(h)}px`; }
    }
  }
  // La portada: al bajar, la foto baja más despacio que la página y el nombre se va apagando (como en Mendoza Icons).
  // Con "reducir movimiento", quieta.
  let portadaRaf = 0;
  const moverPortada = () => {
    portadaRaf = 0;
    const hero = S.page === "local" && $(".loc__hero");
    if (!hero) return;
    const y = Math.max(0, Math.min(window.scrollY, hero.offsetHeight)), bg = $(".loc__bg", hero), tx = $(".loc__in", hero);
    if (bg) bg.style.transform = `translate3d(0, ${(y * 0.4).toFixed(1)}px, 0)`;
    if (tx) { tx.style.transform = `translate3d(0, ${(y * 0.15).toFixed(1)}px, 0)`; tx.style.opacity = Math.max(0, 1 - y / (hero.offsetHeight * 0.8)).toFixed(3); }
  };
  if (!reduce) window.addEventListener("scroll", () => { if (S.page === "local" && !portadaRaf) portadaRaf = requestAnimationFrame(moverPortada); }, { passive: true });

  // ---------- Pagar la seña: un solo turno, guardado 10 minutos ----------
  // "21:40": hasta cuándo se guarda un turno que espera el pago (hora de Mendoza)
  const horaDe = (ms) => { const d = new Date((+ms || 0) - 3 * 3600e3); return String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0"); };
  const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
  let tic = null;
  // Un solo reloj para todo: la pantalla de pago, su barra de abajo y el aviso "Pagar" de arriba
  function reloj() {
    clearInterval(tic); tic = null;
    if (vigente()) {
      const paso = () => {
        const r = vigente();
        if (!r) return vencer();
        const falta = r.vence - Date.now();
        $$("[data-reloj]").forEach((el) => (el.textContent = mmss(falta)));
        $$(".reloj, .hold").forEach((el) => el.classList.toggle("is-poco", falta <= 120e3));
      };
      paso(); tic = setInterval(paso, 1000);
    }
    pintarHold();
  }
  function vencer() {
    clearInterval(tic); tic = null;
    if (!S.res) return pintarHold();
    S.vencida = S.res; S.res = null; guardar(); pintarHold();
    if (S.page === "pago") renderPago(); else toast("Se terminó el tiempo: el turno que tenías guardado quedó libre");
  }
  // Mientras hay un turno guardado: "Pagar" con el tiempo que queda, arriba en la compu y en una barra en el celular
  // (no en la pantalla de pago, que ya lo muestra, ni en la ficha del celular, que tiene su propia barra)
  function pintarHold() {
    const hay = !!vigente();
    $$("[data-hold-txt]").forEach((e) => (e.textContent = hay && sinSena(vigente()) ? "Confirmar turno" : "Pagar seña"));
    $("#t-pago").hidden = !hay || S.page === "pago";
    const barra = hay && S.page !== "pago" && S.page !== "ficha";
    $("#hold-bar").hidden = !barra;
    document.body.classList.toggle("con-hold", barra);
  }
  function renderPago() {
    const root = $("#pago-root"), r = vigente();
    if (!r) return sinTurno(root);
    const v = venue(r.vid);
    if (!v) { S.res = null; guardar(); return sinTurno(root); } // el lugar ya no está en la página
    const R = RUBROS[v.rubro], svc = v.svcs.find((s) => s.id === r.svc) || v.svcs[0];
    const quien = porServicio(v) ? `Con ${esc(r.unit)}` : esc(r.unit);
    const sin = sinSena(r); // el lugar no pide seña: se confirma sin pagar nada
    root.innerHTML = `
      <a class="back" href="#" data-act="back"><svg class="icon"><use href="#i-back"/></svg>Volver</a>
      <div class="chk">
        <div class="chk__head">
          <div><p class="eyebrow">Último paso</p><h1>Confirmá tu turno</h1></div>
          <p class="reloj" role="timer"><svg class="icon" aria-hidden="true"><use href="#i-clock"/></svg><span>Te guardamos el turno</span><b data-reloj>${mmss(r.vence - Date.now())}</b></p>
        </div>
        <article class="chk__turno">
          <div class="chk__ph">${portada(v)}<span class="tag">${R.n}</span></div>
          <div class="chk__b">
            <h2>${esc(v.name)}</h2>
            <p class="chk__when"><span>${keyLabel(r.key)} ·</span> <span>${r.t}–${r.end}</span></p>
            <ul class="chk__facts">
              <li><svg class="icon" aria-hidden="true"><use href="#i-pin"/></svg>${zonaN(v.zona)}</li>
              <li><svg class="icon" aria-hidden="true"><use href="#i-clock"/></svg>${porServicio(v) ? esc(svc.n) + " · " : ""}${svc.min} min</li>
              <li><svg class="icon" aria-hidden="true"><use href="#i-check"/></svg>${quien}</li>
            </ul>
            <button type="button" class="link" data-act="cambiar">Cambiar horario</button>
          </div>
        </article>
        ${cuentaHTML("pago")}
        <aside class="chk__side"><div class="panel panel--sum"><h2>Resumen</h2><div class="pay">
          <div><span>Turno</span><b>${money(r.precio)}</b></div>
          ${sin ? `<div><span>Seña</span><b>Sin seña</b></div>
          <div class="big"><span>En el lugar</span><b>${money(r.precio)}</b></div></div>
          <button type="button" class="btn btn--primary btn--lg btn--block" data-act="pay" style="margin-top:18px">Confirmar turno</button>` : `<div><span>En el lugar</span><b>${money(r.precio - r.sena)}</b></div>
          <div class="big"><span>Seña ahora (${pctDe(v)} %)</span><b>${money(r.sena)}</b></div></div>
          <button type="button" class="btn btn--primary btn--lg btn--block" data-act="pay" style="margin-top:18px"><span class="mp">Pagar seña con Mercado Pago</span></button>`}
          <p class="note note--ok"><svg class="icon" aria-hidden="true"><use href="#i-shield"/></svg><span>${sin ? SIN_SENA_CANCELAR : r.devuelve === false ? "Si cancelás, el horario se libera, pero en este lugar la seña no se devuelve." : r.cancel ? `Podés cancelar hasta ${r.cancel} h antes y la seña se devuelve.` : "Podés cancelar hasta que empiece y la seña se devuelve."}</span></p>
          <p class="note">${sin ? "Este lugar no pide seña: no pagás nada ahora y el turno queda confirmado en el momento." : v.real && v.cobra ? "Pagás la seña en Mercado Pago, con tarjeta o con el dinero de tu cuenta. El turno queda confirmado apenas se acredita." : v.real ? "Bookea está en prueba: todavía no se cobra la seña. El turno queda reservado igual en la agenda del lugar." : "Demo: los negocios son de ejemplo y no se cobra nada. En la versión real, acá se abre el pago de Mercado Pago."}</p></div>
          <div class="panel chk__mapa"><h2>Dónde queda</h2>${dondeQueda(v)}<p class="mapnote">Los datos del turno te llegan por mail al confirmar.</p></div></aside>
        <div class="pasos"><h2>Cómo sigue</h2><ol>
          <li><span class="pasos__n">1</span>${sin ? "<b>Confirmás el turno</b><span>Sin seña: no pagás nada ahora. Queda confirmado en el momento.</span>" : `<b>Pagás la seña</b><span>${money(r.sena)} con Mercado Pago. El turno queda confirmado en el momento.</span>`}</li>
          <li><span class="pasos__n">2</span><b>Te llega por mail</b><span>La confirmación con el día, la hora, ${porServicio(v) ? "con quién" : "la cancha"} y el código del turno. También queda en Mis turnos.</span></li>
          <li><span class="pasos__n">3</span><b>${sin ? "Pagás en el lugar" : "El resto, en el lugar"}</b><span>${money(r.precio - r.sena)} el día del turno. Llegá 10 minutos antes.</span></li>
        </ol></div>
      </div>
      <div class="mbar"><div class="mbar__t"><b>${sin ? `${money(r.precio)} <span style="display:inline;font-weight:400">en el lugar</span>` : `${money(r.sena)} <span style="display:inline;font-weight:400">de seña</span>`}</b><span>Guardado por <b class="mbar__reloj" data-reloj>${mmss(r.vence - Date.now())}</b></span></div><button type="button" class="btn btn--primary" data-act="pay">${sin ? "Confirmar turno" : "Pagar seña"}</button></div>`;
    reloj();
  }
  // Sin turno guardado: se venció el tiempo (y se puede volver a guardar) o se llegó sin elegir ninguno
  function sinTurno(root) {
    const v = S.vencida && venue(S.vencida.vid), x = v ? S.vencida : null, rubro = v ? v.rubro : S.rubro;
    root.innerHTML = `<div class="aviso${x ? " aviso--vencio" : ""}">
        <span class="aviso__ic"><svg class="icon" aria-hidden="true"><use href="#i-clock"/></svg></span>
        <div><h1>${x ? "Se terminó el tiempo" : "No tenés ningún turno por pagar"}</h1>
          <p>${x ? `El turno de ${keyLabel(x.key).toLowerCase()} a las ${x.t} en ${esc(v.name)} volvió a quedar libre. Si sigue libre, lo guardamos de nuevo por 10 minutos.` : "Elegí un horario y reservalo: te lo guardamos 10 minutos mientras pagás la seña."}</p>
          <div class="aviso__acts">${x ? `<button type="button" class="btn btn--primary" data-act="otra-vez">Volver a reservarlo</button>` : ""}<button type="button" class="btn ${x ? "btn--line" : "btn--primary"}" data-go="home" data-focus="pick">Buscar turnos</button></div></div>
        ${x ? `<div class="aviso__turno"><div class="aviso__ph">${portada(v)}<span class="tag">${RUBROS[v.rubro].n}</span></div><div class="aviso__b"><b>${esc(v.name)}</b><span class="aviso__when">${keyLabel(x.key)} · ${x.t}–${x.end}</span><span>${esc(x.unit)} · ${x.sena ? `seña ${money(x.sena)}` : "sin seña"}</span></div></div>` : ""}
      </div>${masLibres(rubro, `Libres ahora: ${RUBROS[rubro].n.toLowerCase()}`)}`;
  }
  function otraVez() {
    const x = S.vencida; if (!x) return;
    const v = venue(x.vid); if (!v) { S.vencida = null; return go("home", {}, true); }
    const dia = diaDe(x.fa || x.key), s = dia >= 0 && dia < 7 ? slotsFor(v, dia, v.svcs.find((y) => y.id === x.svc)).find((y) => y.t === x.t) : null;
    if (!s || !s.libres.length) { S.vencida = null; toast("Ese horario ya se ocupó: elegí otro"); return go("ficha", { v: v.id, dia: Math.max(0, Math.min(6, dia)) }, true); }
    S.res = { ...x, unit: s.libres.includes(x.unit) ? x.unit : s.libres[0], vence: Date.now() + HOLD }; S.vencida = null;
    guardar(); renderPago(); revelar($("#page-pago")); window.scrollTo(0, 0);
  }
  // ---------- La cuenta del cliente: hace falta para pagar la seña (cuenta.js) ----------
  // Nombre, email, celular y contraseña. Se crea o se abre en la misma pantalla de pago (o en Mis turnos),
  // sin perder el turno guardado. En modo nube, una cuenta nueva confirma su email antes de entrar.
  const MSJ = {
    credenciales: "El email o la contraseña no coinciden. Revisalos y probá de nuevo.",
    "sin-confirmar": "Todavía no confirmaste tu email. Abrí el mail que te mandamos (fijate también en spam o promociones).",
    existe: "Ya hay una cuenta con ese email. Entrá con tu contraseña.",
    "clave-debil": "Esa contraseña es muy fácil de adivinar. Usá 8 o más caracteres, con letras y números.",
    "email-invalido": "Ese email no parece válido. Revisalo.",
    "email-no-autorizado": "Por ahora no podemos mandar mails a esa dirección. Probá con otro email.",
    muchos: "Hubo muchos intentos seguidos. Esperá un minuto y probá de nuevo.",
    ocupado: "Ese horario lo acaba de reservar otra persona. Elegí otro.",
    pasado: "Ese horario ya pasó. Elegí otro.",
    "no-disponible": "Ese horario ya no está disponible. Elegí otro.",
    limite: "Ya tenés 10 turnos por delante. Cancelá alguno para reservar otro.",
    "sin-datos": "Completá tu nombre y tu celular para reservar.",
    negocio: "Esta cuenta también maneja un negocio en el panel. Para borrarla, escribinos a hola@bookea.ar.",
    "no-existe": "Ese turno ya no está. Actualizamos la lista.",
    invalido: "Revisá los datos: hay algo que no está bien.",
    local: "En esta versión de prueba no se mandan mails.",
    "sin-base": "Todavía no podemos guardar cuentas: falta un paso de configuración. Probá en un rato.",
    sesion: "Se cerró tu sesión. Entrá de nuevo con tu email y tu contraseña.",
    libreria: "No pudimos conectarnos. Revisá tu conexión y probá de nuevo.",
    red: "No pudimos conectarnos. Revisá tu conexión y probá de nuevo.",
    vencido: "Se terminó el tiempo para pagar la seña y el horario se liberó. Elegí otro.",
    "no-cobra": "Este lugar no está cobrando la seña ahora. Probá de nuevo en un rato o escribiles.",
    mp: "No pudimos abrir Mercado Pago. Probá de nuevo en un rato.",
    otro: "Algo salió mal. Probá de nuevo en un rato.",
  };
  const msj = (e) => MSJ[e] || MSJ.otro;
  const iniciales = (n) => (String(n).trim().split(/\s+/).slice(0, 2).map((p) => p[0] || "").join("") || "?").toUpperCase();
  // Lo que pide la ley de datos personales (Disposición 10/2008 de la AAIP) en el formulario donde se piden
  const LEGAL = `<p class="legal">Bookea usa tus datos para tus turnos y no los vende. Podés verlos, corregirlos o borrarlos desde Mis turnos. El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los mismos en forma gratuita a intervalos no inferiores a seis meses, salvo que se acredite un interés legítimo al efecto conforme lo establecido en el artículo 14, inciso 3 de la Ley Nº 25.326. La Agencia de Acceso a la Información Pública, Órgano de Control de la Ley Nº 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.</p>`;
  const campo = (id, rotulo, extra, error, ayuda = "") => `<label class="field"><span>${rotulo}</span><input id="${id}" ${extra} aria-describedby="${id}-e" /><p class="err" id="${id}-e" hidden>${error}</p>${ayuda}</label>`;
  const campoClave = (auto) => `<label class="field"><span>Contraseña</span><span class="clave"><input id="cu-clave" type="password" autocomplete="${auto}" minlength="8" aria-describedby="cu-clave-e" /><button type="button" class="clave__ver" data-act="cu-ver" aria-pressed="false" aria-label="Mostrar la contraseña">${Mov.OJO}</button></span><p class="err" id="cu-clave-e" hidden>${auto === "new-password" ? "Usá 8 caracteres o más." : "Escribí tu contraseña."}</p></label>`;
  const casillas = () => `<label class="check"><input type="checkbox" id="cu-acepto" aria-describedby="cu-acepto-e" /><span>Acepto las <a href="privacidad.html#condiciones" target="_blank" rel="noopener">condiciones de uso</a> y la <a href="privacidad.html" target="_blank" rel="noopener">política de privacidad</a>.</span></label><p class="err" id="cu-acepto-e" hidden>Para seguir, tenés que aceptarlas.</p>
    <label class="check"><input type="checkbox" id="cu-promos" /><span>Quiero recibir promociones de Bookea por mail <small>(opcional)</small>.</span></label>`;
  function cuentaHTML(donde) {
    const pago = donde === "pago", cls = `panel cuenta${pago ? " chk__datos" : ""}`;
    if (S.yo) {
      return `<div class="${cls} cuenta--yo" id="cuenta"><h2>Tus datos</h2>
        <div class="yo"><span class="yo__av" aria-hidden="true">${esc(iniciales(S.yo.nombre))}</span><div class="yo__t"><b>${esc(S.yo.nombre)}</b><span>${esc(S.yo.email)}${S.yo.celular ? ` · ${esc(S.yo.celular)}` : ""}</span></div>
        <button type="button" class="link yo__salir" data-act="cu-salir">No soy yo</button></div>
        <p class="note">Te mandamos la confirmación del turno a <b>${esc(S.yo.email)}</b>.</p></div>`;
    }
    if (S.pend) {
      return `<div class="${cls} cuenta--mail" id="cuenta"><span class="cuenta__ic" aria-hidden="true"><svg class="icon"><use href="#i-mail"/></svg></span><div>
        <h2>Confirmá tu email</h2>
        <p class="cuenta__lead">Te mandamos un mail a <b>${esc(S.pend)}</b>. Tocá <b>Confirmar mi email</b> y volvé acá${pago ? ": el turno sigue guardado mientras corre el tiempo" : ""}.</p>
        <div class="cuenta__acts"><button type="button" class="btn btn--ink" data-act="cu-ya">Ya lo confirmé</button><button type="button" class="btn btn--line" data-act="cu-otro">Usar otro email</button></div>
        <p class="note">¿No llegó? Fijate en spam o en promociones.</p><p class="cuenta__msg" id="cu-msg" role="alert" hidden></p></div></div>`;
    }
    if (S.email) { // entró con una cuenta que ya existía (por ejemplo, la de su negocio) y le faltan sus datos de cliente
      return `<div class="${cls}" id="cuenta"><h2>Completá tus datos</h2>
        <p class="cuenta__lead">Entraste como <b>${esc(S.email)}</b>. Para reservar, sumá tu nombre y tu celular. <button type="button" class="link" data-act="cu-salir">No soy yo</button></p>
        <form id="f-cuenta" class="cuenta__f" data-modo="datos" novalidate><div class="fields">
          ${campo("cu-nombre", "Nombre y apellido", 'autocomplete="name"', "Escribí tu nombre y apellido.")}
          ${campo("cu-cel", "Celular", 'type="tel" inputmode="tel" autocomplete="tel" placeholder="261 555 1234"', "Escribí tu celular, con la característica.")}
        </div>${casillas()}
        <button type="submit" class="btn btn--ink btn--block">Guardar y seguir</button><p class="cuenta__msg" id="cu-msg" role="alert" hidden></p></form>${LEGAL}</div>`;
    }
    const nueva = S.modoCu === "nueva", accion = sinSena(vigente()) ? "confirmar el turno" : "pagar la seña";
    const lead = nueva
      ? (pago ? `Para ${accion} necesitás una cuenta: ahí quedan tus turnos y te mandamos la confirmación por mail.` : "Con tu cuenta ves tus turnos desde cualquier celular o compu.")
      : (pago ? `Entrá con tu email y tu contraseña para ${accion}.` : "Entrá con tu email y tu contraseña para ver tus turnos.");
    return `<div class="${cls}" id="cuenta">
      <div class="cuenta__top"><h2>${nueva ? "Creá tu cuenta" : "Entrá a tu cuenta"}</h2>
        <div class="secs cuenta__modo" role="group" aria-label="Tu cuenta" style="--i:${nueva ? 0 : 1}"><button type="button" data-act="cu-modo" data-k="nueva" aria-pressed="${nueva}">Soy nuevo</button><button type="button" data-act="cu-modo" data-k="entrar" aria-pressed="${!nueva}">Ya tengo cuenta</button></div></div>
      <p class="cuenta__lead">${lead}</p>
      <form id="f-cuenta" class="cuenta__f" data-modo="${nueva ? "nueva" : "entrar"}" novalidate><div class="fields">
        ${nueva ? campo("cu-nombre", "Nombre y apellido", 'autocomplete="name"', "Escribí tu nombre y apellido.") : ""}
        ${campo("cu-email", "Email", 'type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false"', "Escribí un email válido.")}
        ${nueva ? campo("cu-cel", "Celular", 'type="tel" inputmode="tel" autocomplete="tel" placeholder="261 555 1234"', "Escribí tu celular, con la característica.") : ""}
        ${campoClave(nueva ? "new-password" : "current-password")}
      </div>${nueva ? casillas() : ""}
      <button type="submit" class="btn btn--ink btn--block">${nueva ? "Crear cuenta" : "Entrar"}</button>
      ${nueva ? "" : `<button type="button" class="link cuenta__olvido" data-act="cu-olvido">¿Te olvidaste la contraseña?</button>`}
      <p class="cuenta__msg" id="cu-msg" role="alert" hidden></p></form>${nueva ? LEGAL : ""}</div>`;
  }
  // Volver a dibujar la caja de la cuenta (y lo que depende de ella) en la pantalla abierta
  function pintarCuenta() {
    badges();
    if (S.page === "pago") renderPago();
    else if (S.page === "turnos") renderTurnos();
  }
  // Con la cuenta abierta: sus turnos
  async function aplicar(r) {
    S.yo = (r && r.ok && r.cliente) || null;
    S.email = r && r.ok && !r.cliente && r.email ? r.email : "";
    if (S.yo || S.email) { S.pend = ""; store.set("tuvo-cuenta", true); }
    if (S.yo) { const t = await CU.turnos(); S.turnos = t.ok ? t.lista.filter((x) => venue(x.vid) || x.lugar) : []; }
    else S.turnos = [];
    pintarCuenta();
  }
  const avisoCu = (texto, ok = false) => {
    const m = $("#cu-msg"); if (!m) return toast(texto);
    m.textContent = texto; m.hidden = false; m.classList.toggle("is-ok", ok);
  };
  const marcar = (id, bad) => { const f = $("#" + id); if (!f) return bad; f.classList.toggle("is-invalid", bad); f.setAttribute("aria-invalid", String(bad)); const e = $("#" + id + "-e"); if (e) e.hidden = !bad; return bad; };
  const emailOk = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  const valCuenta = (modo) => {
    const v = (id) => ($("#" + id) ? $("#" + id).value.trim() : "");
    const malos = [];
    if (modo !== "entrar" && marcar("cu-nombre", v("cu-nombre").length < 2)) malos.push("cu-nombre");
    if (modo !== "datos" && marcar("cu-email", !emailOk(v("cu-email")))) malos.push("cu-email");
    if (modo !== "entrar" && marcar("cu-cel", v("cu-cel").replace(/\D/g, "").length < 8)) malos.push("cu-cel");
    if (modo !== "datos" && marcar("cu-clave", modo === "nueva" ? $("#cu-clave").value.length < 8 : !$("#cu-clave").value)) malos.push("cu-clave");
    if (modo !== "entrar" && marcar("cu-acepto", !$("#cu-acepto").checked)) malos.push("cu-acepto");
    return malos;
  };
  let enviando = false;
  async function enviarCuenta(form) {
    if (enviando) return;
    const modo = form.dataset.modo, malos = valCuenta(modo);
    if (malos.length) { $("#" + malos[0]).focus(); return; }
    const v = (id) => ($("#" + id) ? $("#" + id).value.trim() : "");
    const btn = $("button[type=submit]", form), txt = btn.textContent;
    enviando = true; btn.disabled = true; btn.textContent = modo === "nueva" ? "Creando tu cuenta…" : modo === "entrar" ? "Entrando…" : "Guardando…";
    const fin = () => { enviando = false; if (btn.isConnected) { btn.disabled = false; btn.textContent = txt; } };
    let r;
    if (modo === "nueva") r = await CU.registrar({ nombre: v("cu-nombre"), email: v("cu-email").toLowerCase(), celular: v("cu-cel"), clave: $("#cu-clave").value, promos: $("#cu-promos").checked });
    else if (modo === "entrar") r = await CU.ingresar(v("cu-email").toLowerCase(), $("#cu-clave").value);
    else r = await CU.guardarDatos({ nombre: v("cu-nombre"), celular: v("cu-cel"), promos: $("#cu-promos").checked });
    fin();
    if (!r.ok) {
      if (r.error === "existe") { // que entre con esa cuenta, con el email ya escrito
        const correo = v("cu-email"); S.modoCu = "entrar"; pintarCuenta();
        if ($("#cu-email")) { $("#cu-email").value = correo; $("#cu-clave").focus(); }
      }
      if (r.error === "sin-confirmar") { S.pend = v("cu-email").toLowerCase(); pintarCuenta(); }
      return avisoCu(msj(r.error));
    }
    if (r.confirmar) { S.pend = v("cu-email").toLowerCase(); pintarCuenta(); $("#cuenta").scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" }); return; }
    await aplicar(r);
    if (S.yo) toast(modo === "nueva" ? `¡Listo, ${S.yo.nombre.split(" ")[0]}! Tu cuenta está creada.` : modo === "entrar" ? `Hola, ${S.yo.nombre.split(" ")[0]}.` : "Tus datos quedaron guardados.");
    if (S.page === "pago" && S.yo && vigente()) requestAnimationFrame(() => { const b = $(".chk__side [data-act=pay]"); if (b && innerWidth >= 940) b.focus({ preventScroll: true }); });
  }
  // Recién confirmó el email (en otra pestaña o en este mismo navegador): se fija si ya hay sesión
  async function yaConfirme() {
    const r = await CU.iniciar();
    if (r.ok && (r.cliente || r.email)) return aplicar(r);
    // lo confirmó en otro celular o compu (o todavía no): que entre con su email y su contraseña
    const correo = S.pend; S.pend = ""; S.modoCu = "entrar"; pintarCuenta();
    if ($("#cu-email")) { $("#cu-email").value = correo; $("#cu-clave").focus(); }
    avisoCu("Entrá con tu email y tu contraseña. Si todavía no confirmaste, tocá el botón del mail que te mandamos.");
  }
  // ¿Pagar sin cuenta? Primero la cuenta
  function pedirCuenta() {
    const caja = $("#cuenta"); if (!caja) return;
    caja.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    const sin = sinSena(vigente()), accion = sin ? "confirmar el turno" : "pagar la seña", despues = sin ? "confirmás el turno" : "pagás la seña";
    avisoCu(S.pend ? `Confirmá tu email para ${accion}.` : S.email ? `Completá tus datos para ${accion}.` : S.modoCu === "nueva" ? `Primero creá tu cuenta (o entrá con la tuya) y después ${despues}.` : `Primero entrá con tu cuenta y después ${despues}.`);
    const f = $("#cuenta input"); if (f) setTimeout(() => f.focus({ preventScroll: true }), reduce ? 0 : 350);
  }
  async function olvido() {
    const correo = ($("#cu-email") || { value: "" }).value.trim();
    if (marcar("cu-email", !emailOk(correo))) { avisoCu("Escribí tu email y te mandamos un link para elegir otra contraseña."); return $("#cu-email").focus(); }
    const r = await CU.recuperar(correo.toLowerCase());
    avisoCu(r.ok ? `Te mandamos un mail a ${correo} con un link para elegir otra contraseña.` : msj(r.error), r.ok);
  }
  async function salirCuenta() {
    await CU.salir();
    S.yo = null; S.email = ""; S.pend = ""; S.turnos = []; S.modoCu = "entrar";
    pintarCuenta(); toast("Cerraste tu sesión.");
  }

  // ---------- Pagar (simulado: en la versión real, acá se abre Mercado Pago) ----------
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let pagando = false;
  async function pagar() {
    const r = vigente(); if (!r) return vencer();
    if (!S.yo) return pedirCuenta();
    if (pagando) return;
    pagando = true;
    clearInterval(tic); tic = null; // ya está pagando: el tiempo no corre más
    const v = venue(r.vid), svc = v.svcs.find((s) => s.id === r.svc) || v.svcs[0];
    const ov = document.createElement("div"); ov.className = "mpov"; ov.setAttribute("role", "alertdialog"); ov.setAttribute("aria-live", "polite");
    const sin = sinSena(r);
    ov.innerHTML = sin ? `<div class="mpov__in"><div class="spin"></div><h2>Confirmando tu turno</h2><p>Un momento, lo estamos guardando en la agenda del lugar.</p></div>`
      : `<div class="mpov__in"><div class="spin"></div><h2>Te llevamos a Mercado Pago</h2><p>Un momento, estamos preparando el pago de tu seña.</p></div>`;
    document.body.appendChild(ov);
    const { vence, ...turno } = r;
    const pedido = CU.reservar({ ...turno, lugar: v.name, zona: ZONAS[v.zona], rubro: RUBROS[v.rubro].n, servicio: svc.n });
    await espera(reduce ? 300 : sin ? 700 : 1500);
    const res = await pedido;
    if (!res.ok) {
      ov.remove(); pagando = false;
      if (res.error === "ocupado" || res.error === "pasado" || res.error === "no-disponible") { // ese horario ya no se puede: a elegir otro
        S.res = null; guardar(); reloj(); toast(msj(res.error));
        return go("ficha", { v: r.vid, dia: Math.max(0, Math.min(6, diaDe(r.key))) }, true);
      }
      reloj(); // el turno sigue guardado con el tiempo que le quedaba
      if (res.error === "sesion" || res.error === "sin-datos") { S.yo = null; await aplicar(await CU.iniciar()); }
      return avisoCu(msj(res.error));
    }
    if (res.turno.estado === "pendiente") return irAMercadoPago(res.turno, ov, v, r); // el negocio cobra la seña de verdad
    ov.innerHTML = `<div class="mpov__in"><div class="okc"><svg class="icon tilde-dib" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><h2>¡Turno confirmado!</h2><p>${sin ? "Este lugar no pide seña: lo pagás en el lugar." : v.real ? "Bookea está en prueba: no se cobró la seña." : "Es una demo: no se cobró nada."}</p></div>`;
    if (v.real) ocupar(v, r); // ya está en su agenda
    await espera(reduce ? 300 : 1200);
    S.turnos = S.turnos.concat(res.turno); S.res = null; S.vencida = null; guardar(); reloj();
    ov.remove(); pagando = false;
    go("turnos", { nuevos: [res.turno.id] }); toast(sin ? "¡Listo! Tu turno está confirmado." : v.real ? "Turno confirmado. Bookea está en prueba: no se cobró la seña." : "Turno confirmado (demo, sin cobro).");
  }

  // ---------- Pagar la seña en Mercado Pago (negocios que cobran: pedido del dueño, 26/11) ----------
  // El turno ya está guardado en la base esperando el pago (20 minutos, también en la agenda del negocio). La función
  // "mp" arma el cobro con la cuenta del negocio y se va a Mercado Pago; al volver, se pregunta cómo salió (volverDePago).
  // Si no se pudo abrir, el turno sigue esperando en Mis turnos, con "Pagar seña".
  async function irAMercadoPago(t, ov, v, r) {
    if (v.real) ocupar(v, r); // ya está en su agenda
    S.turnos = S.turnos.filter((x) => x.id !== t.id).concat(t); S.res = null; S.vencida = null; guardar(); reloj();
    const c = await CU.cobrar(t.id);
    if (c.ok && c.url) { store.set("pagando", { id: t.id, desde: Date.now() }); location.assign(c.url); return; }
    ov.remove(); pagando = false;
    if (c.ok && c.estado === "confirmado") { await recargarTurnos(); go("turnos", { nuevos: [t.id] }); return; }
    await recargarTurnos();
    go("turnos", { espera: t.id, pago: "error" }); toast(msj(c.ok ? "mp" : c.error));
  }
  async function recargarTurnos() {
    const l = await CU.turnos();
    if (l.ok) { S.turnos = l.lista.filter((x) => venue(x.vid) || x.lugar); badges(); }
  }
  // Desde Mis turnos: "Pagar seña" de uno que espera el pago
  async function pagarPendiente(id, b) {
    if (b) b.disabled = true;
    const c = await CU.cobrar(id);
    if (c.ok && c.url) { store.set("pagando", { id, desde: Date.now() }); location.assign(c.url); return; }
    if (b) b.disabled = false;
    await recargarTurnos();
    if (c.ok && c.estado === "confirmado") { renderTurnos({ nuevos: [id] }); toast("Tu seña ya estaba pagada: el turno está confirmado."); return; }
    renderTurnos();
    toast(c.ok && c.estado === "cancelado" ? msj("vencido") : msj(c.ok ? "mp" : c.error));
  }
  // Vuelve de Mercado Pago (?pago=ok|error|pendiente&turno=…): se le pregunta a la función (que le pregunta a Mercado
  // Pago) cómo salió, unas veces, porque el aviso de Mercado Pago puede tardar unos segundos
  async function volverDePago(p) {
    store.del("pagando");
    const ov = document.createElement("div"); ov.className = "mpov"; ov.setAttribute("role", "alertdialog"); ov.setAttribute("aria-live", "polite");
    ov.innerHTML = `<div class="mpov__in"><div class="spin"></div><h2>${p.estado === "error" ? "Volviste de Mercado Pago" : "Confirmando tu pago"}</h2><p>Le estamos preguntando a Mercado Pago cómo salió el pago de tu seña.</p></div>`;
    document.body.appendChild(ov);
    let c = null;
    for (let i = 0; i < (p.estado === "error" ? 1 : 8); i++) {
      c = await CU.cobrar(p.turno, true, p.mp);
      if (!c.ok || c.estado !== "pendiente") break;
      await espera(reduce ? 400 : 2000);
    }
    await recargarTurnos();
    ov.remove();
    if (c && c.ok && c.estado === "confirmado") { go("turnos", { nuevos: [p.turno] }, true); toast("¡Listo! Pagaste la seña y tu turno está confirmado."); return; }
    if (c && c.ok && c.estado === "cancelado") { go("turnos", {}, true); toast("Se terminó el tiempo para pagar y el horario se liberó. Si llegaste a pagar, la seña se te devuelve sola."); return; }
    go("turnos", { espera: p.turno, pago: p.estado }, true);
  }

  // ---------- Mis turnos ----------
  const cuando = (it) => new Date(`${it.key}T${it.t}:00-03:00`);
  function renderTurnos(st = {}) {
    const root = $("#turnos-root"), lista = S.turnos.slice().sort((a, b) => cuando(a) - cuando(b));
    // abajo, siempre, turnos libres del último rubro reservado: la pantalla no queda vacía
    const ult = lista.length ? lugarDeTurno(lista[lista.length - 1]) : null, rubro = ult && SECCIONES[secDe(ult.rubro)].rubros.includes(ult.rubro) ? ult.rubro : S.rubro;
    const mas = masLibres(rubro, `Reservá otro: ${RUBROS[rubro].n.toLowerCase()}`);
    // Sin cuenta abierta: para entrar (o, si todavía no tiene, cómo se crea)
    if (!S.yo) {
      root.innerHTML = `<h1>Mis turnos</h1><p class="sub">${S.pend ? "Confirmá tu email para entrar." : S.email ? "Completá tus datos para ver y reservar turnos." : "Entrá con tu cuenta para ver tus turnos."}</p>
        <div class="mt mt--fuera">${cuentaHTML("turnos")}
          <aside class="mt__aside"><h2>¿Todavía no tenés cuenta?</h2><p>Se crea cuando reservás tu primer turno: elegís el horario y, antes de pagar la seña, ponés tu nombre, tu email, tu celular y una contraseña.</p>
            <button type="button" class="btn btn--primary" data-go="home" data-focus="pick">Buscar turnos</button>
            <p class="mt__neg">¿Tenés un negocio? <a class="link" href="admin.html">Entrá al panel</a></p></aside></div>${mas}`;
      return;
    }
    const cuenta = miCuentaHTML();
    if (!lista.length) { root.innerHTML = `<h1>Mis turnos</h1><p class="sub">Acá vas a ver tus turnos confirmados.</p><div class="mt"><div class="mt__lista"><div class="empty"><h3>Todavía no tenés turnos</h3><p>Reservá el primero en segundos.</p><button type="button" class="btn btn--primary" data-go="home" data-focus="pick">Buscar turnos</button></div></div>${cuenta}</div>${mas}`; return; }
    const ahora = Date.now(), esperan = lista.filter((x) => x.estado === "pendiente");
    const enEspera = st.espera && lista.find((x) => x.id === st.espera && x.estado === "pendiente");
    const aviso = enEspera ? `<div class="okban okban--espera"><span class="okban__ic"><svg class="icon" aria-hidden="true"><use href="#i-clock"/></svg></span><div><b>${st.pago === "error" ? "La seña todavía no se pagó" : "Tu pago se está procesando"}</b><span>${st.pago === "error" ? `Probá de nuevo antes de las ${horaDe(enEspera.vence)}: hasta entonces te guardamos el turno.` : "Cuando Mercado Pago lo acredite, el turno queda confirmado y te llega el mail. Si no se acredita, probá de nuevo desde acá."}</span></div><button type="button" class="btn btn--primary btn--s" data-act="mp-pagar" data-id="${enEspera.id}">Pagar seña</button></div>` : "";
    const nuevosSin = st.nuevos && lista.filter((x) => st.nuevos.includes(x.id)).every(sinSena);
    const listo = st.nuevos ? `<div class="okban okban--listo"><span class="okban__ic"><svg class="icon tilde-dib" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div><b>¡Listo, tu turno está confirmado!</b><span>Te mandamos los datos por mail a ${esc(S.yo.email)}. ${nuevosSin ? "Lo pagás en el lugar." : "El resto lo pagás en el lugar."}</span></div><button type="button" class="btn btn--ink btn--s" data-go="home" data-focus="pick">Reservar otro turno</button></div>` : "";
    root.innerHTML = `<h1>Mis turnos</h1><p class="sub">${esperan.length ? "Tus turnos: los confirmados y los que esperan el pago de la seña." : lista.some(sinSena) ? "Tus turnos confirmados." : "Tus turnos confirmados, con la seña ya paga."}</p>${aviso}${listo}<div class="mt"><div class="mt__lista">` + lista.map((it) => {
      const v = lugarDeTurno(it), R = RUBROS[v.rubro], svc = v.svcs.find((s) => s.id === it.svc) || v.svcs[0], pasado = cuando(it).getTime() + 3600e3 < ahora;
      if (it.estado === "pendiente") return `<article class="tcard tcard--espera"><div class="tcard__h"><span class="code">${it.code}</span><span class="status status--espera">Esperando el pago</span></div>
        <div class="tcard__b"><div><h3>${esc(v.name)}</h3><div class="tcard__when">${keyLabel(it.key)} · ${it.t}–${it.end}</div><p>${R.n} · ${esc(it.unit)} · te lo guardamos hasta las ${horaDe(it.vence)}</p></div>
        <div class="tcard__act"><button type="button" class="btn btn--primary btn--s" data-act="mp-pagar" data-id="${it.id}">Pagar seña</button><button type="button" class="btn btn--cancelar btn--s" data-act="cancel" data-id="${it.id}">Cancelar turno</button></div></div>
        <div class="tcard__money"><span>Seña a pagar <b>${money(it.sena)}</b></span><span>En el lugar <b>${money(it.precio - it.sena)}</b></span></div></article>`;
      const txt = encodeURIComponent(`Turno en ${v.name}: ${keyLabel(it.key)} ${it.t} hs (${it.unit}). Código ${it.code}.`);
      return `<article class="tcard${st.nuevos && st.nuevos.includes(it.id) ? " is-new" : ""}"><div class="tcard__h"><span class="code">${it.code}</span><span class="status"${pasado ? ' style="color:var(--ink-500);background:var(--ink-100)"' : ""}>${pasado ? "Finalizado" : "Confirmado"}</span></div>
        <div class="tcard__b"><div><h3>${esc(v.name)}</h3><div class="tcard__when">${keyLabel(it.key)} · ${it.t}–${it.end}</div><p>${R.n}${porServicio(v) ? " · " + esc(svc.n) : ""} · ${esc(it.unit)} · ${zonaN(v.zona)}</p></div>
        <div class="tcard__act"><a class="btn btn--line btn--s" href="https://wa.me/?text=${txt}" target="_blank" rel="noopener"><svg class="icon"><use href="#i-wa"/></svg>Compartir</a>${pasado ? "" : `<button type="button" class="btn btn--cancelar btn--s" data-act="cancel" data-id="${it.id}">Cancelar turno</button>`}</div></div>
        <div class="tcard__money">${sinSena(it) ? "<span>Sin seña</span>" : `<span>Seña pagada <b>${money(it.sena)}</b></span>`}<span>A pagar en el lugar <b>${money(it.precio - it.sena)}</b></span></div></article>`;
    }).join("") + `</div>${cuenta}</div>` + mas;
  }
  // Tu cuenta, al lado de los turnos: ver, corregir o borrar tus datos (Ley 25.326), contraseña y salir
  const miCuentaHTML = () => {
    const y = S.yo;
    return `<aside class="panel micuenta" aria-labelledby="mc-t">
      <h2 id="mc-t">Tu cuenta</h2>
      <div class="yo"><span class="yo__av" aria-hidden="true">${esc(iniciales(y.nombre))}</span><div class="yo__t"><b>${esc(y.nombre)}</b><span>${esc(y.email)}</span>${y.celular ? `<span>${esc(y.celular)}</span>` : ""}</div></div>
      <p class="micuenta__promo"><span class="dot${y.promos ? "" : " dot--off"}"></span>${y.promos ? "Recibís promociones de Bookea por mail." : "No recibís promociones de Bookea."}</p>
      <div class="micuenta__acts"><button type="button" class="btn btn--line btn--s" data-act="cu-editar">Corregir mis datos</button>${CU.modo === "nube" ? `<button type="button" class="btn btn--line btn--s" data-act="cu-clave">Cambiar contraseña</button>` : ""}<button type="button" class="btn btn--line btn--s" data-act="cu-salir">Salir</button></div>
      <p class="micuenta__pie"><a class="link" href="privacidad.html" target="_blank" rel="noopener">Cómo cuidamos tus datos</a><button type="button" class="link link--peligro" data-act="cu-borrar">Borrar mi cuenta</button></p>
    </aside>`;
  };
  function cancelar(id) {
    const it = S.turnos.find((x) => x.id === id); if (!it) return;
    const horas = (cuando(it) - Date.now()) / 3600e3, devuelve = it.devuelve !== false && horas > it.cancel;
    const dlg = $("#dlg");
    $("#dlg-t").textContent = "¿Cancelar este turno?";
    $("#dlg-p").textContent = it.estado === "pendiente" ? "Todavía no pagaste la seña: si lo cancelás, el horario se libera." : sinSena(it) ? "Este turno no tiene seña: si lo cancelás, el horario se libera." : it.devuelve === false ? `En este lugar la seña no se devuelve: la seña de ${money(it.sena)} queda para el negocio y el turno se libera.` : devuelve ? `Cancelás con más de ${it.cancel} h de anticipación: la seña de ${money(it.sena)} se devuelve y el turno se libera.` : `Faltan menos de ${it.cancel} h: la seña de ${money(it.sena)} queda para el negocio y el turno se libera.`;
    $("#dlg-si").textContent = "Cancelar turno";
    $("#dlg-si").onclick = async () => {
      const b = $("#dlg-si"); b.disabled = true;
      const r = await CU.cancelar(id);
      b.disabled = false; cerrarDialogo(dlg);
      if (!r.ok && r.error !== "no-existe") return toast(msj(r.error));
      S.turnos = S.turnos.filter((x) => x.id !== id); badges(); renderTurnos();
      toast(!r.ok ? msj(r.error) : r.devuelve && !sinSena(it) ? "Turno cancelado. La seña vuelve." : "Turno cancelado.");
    };
    $("#dlg-no").onclick = () => cerrarDialogo(dlg);
    abrirDialogo(dlg);
  }
  // Las ventanas (cancelar, mis datos, contraseña) crecen desde el botón que las abrió y vuelven a él al cerrarse
  function abrirDialogo(d) { if (d && !d.open) { d.showModal(); Mov.abrio(d); } }
  function cerrarDialogo(d) { if (d && d.open) { Mov.cierra(d); d.close(); } }
  // Borrar la cuenta: se van los datos y los turnos (la base lo hace; en modo de prueba, este navegador)
  function borrarCuenta() {
    const dlg = $("#dlg");
    $("#dlg-t").textContent = "¿Borrar tu cuenta?";
    $("#dlg-p").textContent = `Se borran tus datos (${S.yo.email}) y todos tus turnos${S.turnos.length ? ", también los que tenés por delante" : ""}. No se puede deshacer.`;
    $("#dlg-si").textContent = "Borrar mi cuenta";
    $("#dlg-si").onclick = async () => {
      const b = $("#dlg-si"); b.disabled = true;
      const r = await CU.borrar();
      b.disabled = false; cerrarDialogo(dlg);
      if (!r.ok) return toast(msj(r.error));
      S.yo = null; S.email = ""; S.turnos = []; S.modoCu = "nueva";
      try { localStorage.removeItem("bookea:tuvo-cuenta"); } catch {}
      pintarCuenta(); toast("Borramos tu cuenta y tus datos.");
    };
    $("#dlg-no").onclick = () => cerrarDialogo(dlg);
    abrirDialogo(dlg);
  }
  // Corregir nombre, celular y promociones (el email es el de la cuenta: no se cambia acá)
  function editarDatos() {
    const dlg = $("#dlg-datos");
    $("#dd-nombre").value = S.yo.nombre; $("#dd-cel").value = S.yo.celular; $("#dd-promos").checked = !!S.yo.promos;
    $("#dd-email").textContent = S.yo.email;
    ["dd-nombre", "dd-cel"].forEach((id) => marcar(id, false)); $("#dd-msg").hidden = true;
    abrirDialogo(dlg);
  }
  async function guardarDatos(form) {
    const nom = $("#dd-nombre").value.trim(), cel = $("#dd-cel").value.trim();
    const malos = [marcar("dd-nombre", nom.length < 2) && "dd-nombre", marcar("dd-cel", cel.replace(/\D/g, "").length < 8) && "dd-cel"].filter(Boolean);
    if (malos.length) return $("#" + malos[0]).focus();
    const btn = $("button[type=submit]", form); btn.disabled = true;
    const r = await CU.guardarDatos({ nombre: nom, celular: cel, promos: $("#dd-promos").checked });
    btn.disabled = false;
    if (!r.ok) { $("#dd-msg").textContent = msj(r.error); $("#dd-msg").hidden = false; return; }
    S.yo = r.cliente; cerrarDialogo($("#dlg-datos")); pintarCuenta(); toast("Tus datos quedaron guardados.");
  }
  // Volvió con el link de "elegí una contraseña nueva" (modo nube)
  function pedirClaveNueva() { const d = $("#dlg-clave"); if (d && !d.open) { $("#dc-msg").hidden = true; abrirDialogo(d); } }
  async function guardarClave(form) {
    const f = $("#dc-clave");
    if (marcar("dc-clave", f.value.length < 8)) return f.focus();
    const btn = $("button[type=submit]", form); btn.disabled = true;
    const r = await CU.ponerClave(f.value);
    btn.disabled = false;
    if (!r.ok) { $("#dc-msg").textContent = msj(r.error); $("#dc-msg").hidden = false; return; }
    cerrarDialogo($("#dlg-clave")); f.value = "";
    await aplicar(r); toast("Listo: tu contraseña nueva quedó guardada.");
    if (vigente() && S.page !== "pago") go("pago");
  }

  // ---------- Detalles ----------
  function badges() {
    const n = S.turnos.filter((t) => cuando(t).getTime() + 3600e3 >= Date.now()).length;
    $$('[data-count="turnos"]').forEach((b) => {
      if (b.textContent !== String(n) && n > 0) { b.classList.remove("is-sube"); void b.offsetWidth; b.classList.add("is-sube"); }
      b.textContent = n; b.hidden = !n;
    });
  }
  let tt;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("is-on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("is-on"), 2600); }
  const scrollTo = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); };

  // ---------- Torneos (pedido del dueño, 4/12) ----------
  // "Próximos torneos" en el inicio (en Deportes, debajo de los lugares) y en la página del club, y la página de cada
  // torneo (bookea.ar/club/link): la inscripción de parejas, las zonas con sus posiciones y el cuadro. El armado lo
  // calcula torneos.js con los resultados que carga el club; mientras la página del torneo está abierta se vuelve a
  // pedir cada 45 segundos, así el que gana un partido aparece solo en la ronda siguiente.
  const TT = window.BookeaTorneos;
  let TORNEOS = [];
  const cargaTorneos = TT && CU.torneos ? CU.torneos().then((r) => { if (r && r.ok) TORNEOS = r.lista || []; }).catch(() => {}) : Promise.resolve();
  const TS = { club: "", link: "", t: null, cargado: false, cat: "", ok: "", timer: 0, nueva: null };
  const parejasCat = (t, cat) => (t.parejas || []).filter((p) => p.cat === cat);
  const estadoTorneo = (t) => {
    const est = (t.categorias || []).map((c) => TT.estado(c, parejasCat(t, c.id)));
    if (est.length && est.every((x) => x === "terminado")) return ["Terminado", "fin"];
    if (est.includes("en-juego")) return ["En juego", "vivo"];
    if (t.inscripcion && est.includes("inscripcion")) return ["Inscripción abierta", "abierta"];
    return ["Inscripción cerrada", "cerrada"];
  };
  // Cada categoría con su estado (verde agua: se puede anotar; naranja: se está jugando; gris: cerrada o terminada)
  const estadoCat = (t, c) => {
    const e = TT.estado(c, parejasCat(t, c.id));
    return e === "inscripcion" ? (t.inscripcion ? ["Inscripción abierta", "abierta"] : ["Inscripción cerrada", "cerrada"]) : e === "en-juego" ? ["En juego", "vivo"] : ["Terminada", "fin"];
  };
  const cardT = (t) => {
    const [txt, k] = estadoTorneo(t), cats = t.categorias || [];
    const ec = cats.map((c) => [c, estadoCat(t, c)]), anotarse = ec.some(([, e]) => e[1] === "abierta");
    const n = (c) => parejasCat(t, c.id).length;
    return `<button type="button" class="tcard-t" data-act="torneo" data-club="${esc(t.club.slug)}" data-t="${esc(t.link)}">
      <span class="tcard-t__info"><span class="tcard-t__top"><span class="tcard-est is-${k}">${txt}</span>${t.desde ? `<span class="tcard-t__f">${esc(TT.fechas(t.desde, t.hasta))}</span>` : ""}</span>
      <b class="tcard-t__n">${esc(t.nombre)}</b>
      <span class="tcard-t__club">${esc(t.club.nombre)}${t.club.ciudad ? ` · ${esc(t.club.ciudad)}` : ""}</span></span>
      ${ec.length ? `<span class="tcard-t__cats">${ec.map(([c, [et, ek]]) => `<span class="tcat"><span class="tcat__n">${esc(c.nombre)}<small>${n(c) === 1 ? "1 pareja" : `${n(c)} parejas`}</small></span><span class="tcard-est is-${ek}">${et}</span></span>`).join("")}</span>` : ""}
      <span class="tcard-t__ir${anotarse ? " is-anotarse" : ""}">${anotarse ? "Inscribite" : k === "fin" ? "Ver cómo terminó" : k === "vivo" ? "Ver el cuadro" : "Ver el torneo"} <span aria-hidden="true">→</span></span>
    </button>`;
  };
  function pintarTorneosHome() {
    const box = $("#torneos-home"); if (!box) return;
    const ver = !!TT && S.sec === "deportes" && TORNEOS.length > 0;
    box.hidden = !ver;
    if (ver) {
      const ls = TORNEOS.slice(0, 6), g = $("#grid-torneos");
      g.className = `tgrid tgrid--${Math.min(ls.length, 3)}`; g.innerHTML = ls.map(cardT).join(""); revelar(box);
    }
  }
  cargaTorneos.then(() => { if (S.page === "home") pintarTorneosHome(); });
  function pintarTorneosClub(v) {
    const box = $("#loc-torneos"); if (!box || !TT) return;
    const slug = v.real ? v.slug : v.id, ls = TORNEOS.filter((t) => t.club.slug === slug);
    box.innerHTML = ls.length ? `<section class="loc__sec loc__torneos" aria-labelledby="loc-tor"><h2 id="loc-tor">Próximos torneos</h2><div class="loc__tor tgrid--${Math.min(ls.length, 3)}">${ls.map(cardT).join("")}</div></section>` : "";
  }

  // Debajo del torneo, los próximos turnos libres del club (regla del dueño: lo que queda corto se completa con turnos libres)
  const clubDe = (slug) => venue("n-" + slug) || venue(slug);
  const libresClub = (v) => {
    if (!v) return "";
    const c = [];
    for (let d = 0; d < 3 && c.length < 8; d++) slotsFor(v, d).filter((x) => x.libres.length).forEach((s) => { if (c.length < 8) c.push({ v, s, d }); });
    return c.length ? `<div class="mas"><div class="sec__head"><div><p class="eyebrow">En vivo</p><h2>Turnos libres en ${esc(v.name)}</h2></div><button type="button" class="link" data-act="ficha" data-v="${v.id}">Ver todos los horarios</button></div><div class="rail">${c.map(slotCard).join("")}</div></div>` : "";
  };
  function renderTorneo(st) {
    if (TS.club !== st.club || TS.link !== st.t) {
      Object.assign(TS, { club: st.club, link: st.t, t: TORNEOS.find((x) => x.club.slug === st.club && x.link === st.t) || null, cargado: false, cat: "", ok: "" });
    }
    const vc = clubDe(st.club);
    if (vc && vc.real) refrescarOcupados(vc).then(() => { const b = $("#trn-libres"); if (b && S.page === "torneo") b.innerHTML = libresClub(vc); });
    pintarTorneo();
    traerTorneo();
    clearInterval(TS.timer);
    TS.timer = setInterval(() => { if (S.page !== "torneo") return clearInterval(TS.timer); if (!document.hidden) traerTorneo(); }, 45000);
  }
  async function traerTorneo() {
    const pedido = TS.link;
    const r = TT ? await CU.torneos(TS.club, TS.link).catch(() => null) : null;
    if (pedido !== TS.link || S.page !== "torneo") return;
    if (r && r.ok) TS.t = (r.lista || [])[0] || null;
    TS.falla = !(r && r.ok); // sin conexión: si ya se veía, se sigue viendo lo último; si no, se avisa
    TS.cargado = true;
    // mientras alguien escribe en la inscripción, no se repinta (se le borraría lo que está escribiendo)
    const a = document.activeElement;
    if (a && a.closest && a.closest("#f-insc")) return;
    pintarTorneo();
  }
  const signo = (n) => (n > 0 ? "+" + n : String(n));
  const htmlPartidoT = (p) => {
    const r = p.res, sets = r && r.s ? r.s : [];
    const fila = (l) => {
      const e = p[l], gana = p.ganador === l;
      return `<span class="trn-p__eq${gana ? " is-gana" : p.ganador ? " is-pierde" : ""}${e.id ? "" : " is-falta"}"><span class="trn-p__nom">${esc(e.et)}</span>
        <span class="trn-p__s">${r ? (r.wo ? (gana ? "<i>w.o.</i>" : "") : sets.map((s) => `<i>${l === "a" ? s[0] : s[1]}</i>`).join("")) : ""}</span></span>`;
    };
    const cu = TT.cuando(p.cuando);
    return `<li class="trn-p${p.ganador ? " is-jugado" : ""}"><span class="trn-p__n">P${p.num}${cu ? ` · ${esc(cu)}` : ""}</span>${fila("a")}${fila("b")}</li>`;
  };
  const htmlZona = (z, nom, f) => `<article class="trn-zona"><h3>${f.tipo === "liga" ? "Todos contra todos" : `Zona ${z.letra}`}${z.terminada ? ` <span class="tcard-est is-fin">Terminada</span>` : ""}</h3>
    <table class="trn-tabla"><thead><tr><th scope="col">Pareja</th><th scope="col"><abbr title="Partidos ganados">PG</abbr></th><th scope="col"><abbr title="Diferencia de sets">Sets</abbr></th><th scope="col"><abbr title="Diferencia de games">Games</abbr></th></tr></thead>
    <tbody>${z.tabla.map((x) => `<tr class="${x.clasifica ? "is-pasa" : ""}"><td><span class="trn-pos">${x.pos}</span>${esc(nom(x.id))}</td><td>${x.pg}</td><td>${signo(x.sf - x.sc)}</td><td>${signo(x.gf - x.gc)}</td></tr>`).join("")}</tbody></table>
    <ul class="trn-ps">${z.partidos.map(htmlPartidoT).join("")}</ul></article>`;
  const htmlRonda = (r) => `<div class="brk__col"><h3>${esc(r.nombre)}</h3><ul>${r.partidos.map((p) => (p.bye
    ? `<li class="trn-p trn-p--pase"><span class="trn-p__n">Pasa directo</span><span class="trn-p__eq"><span class="trn-p__nom">${esc((p.a.bye ? p.b : p.a).et)}</span></span></li>`
    : htmlPartidoT(p))).join("")}</ul></div>`;
  function htmlCategoria(t, cat) {
    const ps = parejasCat(t, cat.id), calc = TT.calcular(cat, ps), f = calc.formato;
    // la pareja que se acaba de anotar llega a la lista (una vez, apenas se inscribe)
    const tn = TS.nueva, fresca = !!tn && tn.cat === cat.id && Date.now() - tn.t < 6000;
    const nueva = fresca ? ps.map((p) => p.j1 === tn.j1 && p.j2 === tn.j2).lastIndexOf(true) : -1;
    const nom = (id) => { const p = ps.find((x) => x.id === id); return p ? TT.nombre(p) : ""; };
    const fmt = f.tipo === "eliminacion" ? "Eliminación directa" : f.tipo === "liga" ? "Todos contra todos" : `Zonas de ${f.tam} y después cuadro`;
    if (!calc.sorteado) {
      const lleno = +cat.cupo > 0 && ps.length >= +cat.cupo, abierta = t.inscripcion && !lleno;
      return `<div class="trn-ins">
        <section class="trn-box" aria-labelledby="trn-l"><h2 id="trn-l">${esc(cat.nombre)} · ${ps.length === 1 ? "1 pareja anotada" : `${ps.length} parejas anotadas`}</h2>
          <p class="trn-sub">${fmt}${+cat.cupo > 0 ? ` · cupo de ${+cat.cupo} parejas` : ""}. El cuadro se arma con un sorteo cuando cierra la inscripción.</p>
          ${ps.length ? `<ol class="trn-pars">${ps.map((p, i) => `<li${i === nueva ? ' class="is-nueva"' : ""}>${esc(TT.nombre(p))}</li>`).join("")}</ol>` : `<p class="trn-sub trn-sub--vacio">Todavía no hay parejas anotadas en esta categoría.</p>`}</section>
        <section class="trn-box trn-form" aria-labelledby="trn-f">
          ${TS.ok ? `<div class="trn-ok${fresca ? " is-nueva" : ""}" role="status"><span class="trn-ok__ic"><svg class="icon tilde-dib" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div>${TS.ok}</div></div>` : ""}
          ${abierta ? `<h2 id="trn-f">Inscribí tu pareja</h2>
            <form id="f-insc" novalidate data-t="${esc(t.id)}" data-cat="${esc(cat.id)}">
              <label class="field"><span>Jugador o jugadora 1</span><input name="j1" maxlength="60" autocomplete="name" required /></label>
              <label class="field"><span>Jugador o jugadora 2</span><input name="j2" maxlength="60" autocomplete="off" required /></label>
              <label class="field"><span>Tu celular (WhatsApp)</span><input name="cel" type="tel" inputmode="tel" maxlength="30" autocomplete="tel" required /><small class="trn-nota">Lo ve solo el club, por si tiene que avisarte algo.</small></label>
              <p class="err" id="insc-err" role="alert" hidden></p>
              <button type="submit" class="btn btn--primary btn--lg btn--block">Inscribir pareja</button>
            </form>`
          : `<h2 id="trn-f">${lleno ? "El cupo está completo" : "La inscripción está cerrada"}</h2><p class="trn-sub">${lleno ? "Ya se anotaron todas las parejas que entran en esta categoría." : "Para anotarte, consultá con el club."}</p>`}
        </section></div>`;
    }
    const campeon = calc.campeon ? `<div class="trn-campeon"><span class="eyebrow">${esc(cat.nombre)} · Campeones</span><b>${esc(nom(calc.campeon))}</b>${calc.subcampeon ? `<span>Subcampeones: ${esc(nom(calc.subcampeon))}</span>` : ""}</div>` : "";
    const reglas = f.tipo === "liga" ? "Gana el que más partidos gana; después cuentan la diferencia de sets y de games."
      : `Pasa${f.clasifican === 1 ? " el 1.º" : "n el 1.º y el 2.º"} de cada zona. Orden: partidos ganados, diferencia de sets, de games y games a favor.`;
    const zonas = calc.zonas.length ? `<section class="trn-sec" aria-labelledby="trn-z"><div class="trn-sec__h"><h2 id="trn-z">${f.tipo === "liga" ? "Tabla" : "Zonas"}</h2><p>${reglas}</p></div>
      <div class="trn-zonas">${calc.zonas.map((z) => htmlZona(z, nom, f)).join("")}</div></section>` : "";
    const cuadro = calc.cuadro.length ? `<section class="trn-sec" aria-labelledby="trn-c"><div class="trn-sec__h"><h2 id="trn-c">Cuadro</h2><p>Con cada resultado, el que gana pasa solo a la ronda siguiente.</p></div>
      <div class="brk">${calc.cuadro.map(htmlRonda).join("")}${calc.tercer ? `<div class="brk__col brk__col--tercer"><h3>3.er puesto</h3><ul>${htmlPartidoT(calc.tercer)}</ul></div>` : ""}</div></section>` : "";
    return campeon + zonas + cuadro;
  }
  function pintarTorneo() {
    const root = $("#torneo-root"), t = TS.t;
    if (!root) return;
    if (!t) {
      root.innerHTML = TS.cargado && TS.falla
        ? `<div class="trn-vacio" role="alert"><h1>No pudimos cargar el torneo</h1><p>Revisá tu conexión y volvé a intentar.</p><button type="button" class="btn btn--primary" data-act="reintentar">Volver a intentar</button></div>`
        : TS.cargado
        ? `<div class="trn-vacio"><h1>No encontramos este torneo</h1><p>Puede que el link esté mal escrito o que el club todavía no lo haya publicado.</p><button type="button" class="btn btn--primary" data-go="home">Ir al inicio</button></div>`
        : `<div class="trn-vacio" aria-busy="true"><p>Cargando el torneo…</p></div>`;
      return;
    }
    const cats = t.categorias || [];
    if (!cats.some((c) => c.id === TS.cat)) TS.cat = (cats.find((c) => TT.estado(c, parejasCat(t, c.id)) === "en-juego") || cats[0] || {}).id || "";
    const cat = cats.find((c) => c.id === TS.cat);
    const v = clubDe(t.club.slug);
    const [est, k] = estadoTorneo(t), donde = [t.club.direccion, t.club.ciudad].filter(Boolean).join(", ");
    document.title = `${t.nombre} · ${t.club.nombre} · Bookea`;
    root.innerHTML = `
      <header class="trn__cab">
        <p class="eyebrow">Torneo · ${v ? `<a href="#" data-act="trn-club" data-v="${esc(v.id)}">${esc(t.club.nombre)}</a>` : esc(t.club.nombre)}</p>
        <h1>${esc(t.nombre)}<span class="trn__cuando">${t.desde ? esc(TT.fechas(t.desde, t.hasta)) : `en ${esc(t.club.nombre)}`}.</span></h1>
        <p class="trn__datos"><span class="tcard-est is-${k}">${est}</span>${donde ? `<span>${esc(donde)}</span>` : ""}</p>
        ${t.descripcion ? `<p class="trn__desc">${esc(t.descripcion)}</p>` : ""}
      </header>
      ${cats.length > 1 ? `<div class="trn__tabs" role="tablist" aria-label="Categorías">${cats.map((c) => `<button type="button" role="tab" aria-selected="${c.id === TS.cat}" data-act="trn-cat" data-k="${esc(c.id)}">${esc(c.nombre)}<small>${estadoCat(t, c)[0]}</small></button>`).join("")}</div>` : ""}
      ${cat ? htmlCategoria(t, cat) : `<p class="trn-sub">El club todavía no cargó las categorías.</p>`}
      <div id="trn-libres">${libresClub(v)}</div>`;
  }
  const MSJ_INSC = {
    "inscripcion-cerrada": "La inscripción de esta categoría ya se cerró.",
    "cupo-lleno": "Justo se llenó el cupo de esta categoría.",
    "ya-inscripta": "Esa pareja ya está anotada en esta categoría.",
    datos: "Revisá los nombres y el celular (al menos 8 números).",
    "no-existe": "Este torneo ya no está publicado.",
  };
  async function inscribirPareja(f) {
    const j1 = f.j1.value.trim(), j2 = f.j2.value.trim(), cel = f.cel.value.trim(), err = $("#insc-err", f);
    const mal = j1.length < 2 ? "Escribí el nombre del jugador o la jugadora 1." : j2.length < 2 ? "Escribí el nombre del jugador o la jugadora 2."
      : cel.replace(/\D/g, "").length < 8 ? "Escribí tu celular, con la característica (al menos 8 números)." : "";
    if (mal) { err.textContent = mal; err.hidden = false; return; }
    const b = $('button[type="submit"]', f); b.disabled = true; b.textContent = "Inscribiendo…";
    const r = await CU.inscribir(f.dataset.t, f.dataset.cat, j1, j2, cel);
    if (!r.ok) {
      b.disabled = false; b.textContent = "Inscribir pareja";
      err.textContent = MSJ_INSC[r.error] || "No se pudo inscribir. Revisá tu conexión y probá de nuevo.";
      err.hidden = false;
      if (r.error === "inscripcion-cerrada" || r.error === "cupo-lleno") traerTorneo();
      return;
    }
    TS.nueva = { cat: f.dataset.cat, j1, j2, t: Date.now() };
    TS.ok = `<b>¡Listo! ${esc(j1)} y ${esc(j2)} quedaron anotados.</b> El sorteo se hace cuando cierra la inscripción: volvé a esta página para ver tu zona y los horarios.`;
    if (document.activeElement) document.activeElement.blur();
    await traerTorneo();
    const ok = $(".trn-ok"); if (ok) ok.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }

  // ---------- Eventos ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-act],[data-go],[data-scroll],[data-copy],[data-step]"); if (!t) return;
    const a = t.dataset.act, d = t.dataset;
    if ((t.tagName === "A" && t.getAttribute("href") === "#") || d.scroll) e.preventDefault();
    if (a) {
      switch (a) {
        case "tile": elegirRubro(d.k); break;
        case "hs": S.hs = d.k; renderDestacados(); break;
        case "sec": elegirSeccion(d.k); break;
        case "dia-h": { const antes = S.dia; S.dia = +d.i; moverResultados(refrescar, S.dia - antes); break; }
        case "cal-abrir": abrirCal($("#f-cal").hidden); break;
        case "cal-dia": S.dia = +d.i; $("#f-dia-t").textContent = dayFull(S.dia); abrirCal(false); $("#f-dia").focus(); break;
        case "franja-h": S.franja = d.k; moverResultados(refrescar); break;
        case "zona-h": S.zona = d.k; moverResultados(refrescar); break;
        case "techada-h": S.techada = !S.techada; moverResultados(refrescar); break;
        case "tam-h": S.tam = d.k || ""; moverResultados(refrescar); break;
        case "svc-h": S.svc = d.k; moverResultados(refrescar); break;
        case "reintentar": location.reload(); break;
        case "reset-f": S.zona = ""; S.franja = ""; S.techada = false; S.tam = ""; S.svc = ""; S.dia = 0; moverResultados(refrescar); break;
        case "ficha": abrirFicha(t, () => go("ficha", { v: d.v, dia: d.dia !== undefined ? +d.dia : null })); break;
        case "open-slot": abrirFicha(t, () => go("ficha", { v: d.v, dia: +d.dia, t: d.t })); break;
        case "torneo": go("torneo", { club: d.club, t: d.t }); break;
        case "trn-cat": TS.cat = d.k; TS.ok = ""; pintarTorneo(); break;
        case "trn-club": go("local", { v: d.v }); break;
        case "back": e.preventDefault(); if (S.nav > 0) history.back(); else go("home", { restore: true }); break;
        case "f-dep": {
          // otro deporte del mismo negocio: la ficha se rearma en el lugar (mismo día abierto), sin volver arriba
          const nv = venue(d.v); if (!nv || nv.id === S.f.v) break;
          S.f = { v: nv.id, dia: S.f.dia, abierto: S.f.abierto, svc: svcDe(nv).id, t: null, unit: "any" };
          try { history.replaceState({ page: "ficha", v: nv.id, dia: S.f.abierto ? S.f.dia : null }, "", rutaDe({ page: "ficha", v: nv.id })); } catch {}
          if (nv.real) refrescarOcupados(nv);
          // el fondo blanco se desliza al deporte elegido (como en Deportes | Servicios) y después cambia lo demás
          const sw = $("#book .secs--n");
          if (sw) { sw.style.setProperty("--i", String(grupoDe(nv).indexOf(nv))); $$("button", sw).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === nv.id))); }
          setTimeout(() => {
            if (S.page !== "ficha" || S.f.v !== nv.id) return;
            renderFicha(); revelar($("#page-ficha"));
            const b = $(`#book [data-act="f-dep"][data-v="${nv.id}"]`); if (b) b.focus({ preventScroll: true });
          }, reduce ? 0 : 240);
          break;
        }
        case "f-dia": {
          const antes = S.f.abierto ? S.f.dia : null;
          S.f.dia = +d.i; S.f.abierto = true; renderBook();
          const pn = $("#book-panel");
          if (pn) {
            if (antes === null) pn.classList.add("aparece"); else Mov.deslizar(pn, S.f.dia - antes);
            pn.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
          }
          break;
        }
        case "f-slot": {
          S.f.t = d.t; S.f.unit = "any"; renderBook();
          // la elección de cancha no queda abajo del aviso verde ni fuera de la pantalla. Si la página todavía se está
          // moviendo (por ejemplo, hacia los horarios del día recién tocado), se vuelve a mirar cuando termina; pasado un
          // segundo y medio ya no, así no tironea si después la persona sube sola.
          const t0 = performance.now();
          const asomar = () => {
            const el = $("#f-eleccion"), ir = $("#ir-pagar");
            if (!el || performance.now() - t0 > 1500) return;
            // el borde de arriba del aviso verde donde queda quieto (offsetTop no cuenta la animación con la que entra): en el
            // celular va arriba de la barra de abajo
            const tope = ir && !ir.hidden ? ir.offsetTop - 16 : innerHeight - 12, abajo = el.getBoundingClientRect().bottom;
            if (abajo > tope + 1) window.scrollBy({ top: abajo - tope, behavior: reduce ? "auto" : "smooth" });
          };
          if ($("#f-eleccion")) {
            requestAnimationFrame(asomar);
            if ("onscrollend" in window) addEventListener("scrollend", asomar, { once: true }); else setTimeout(asomar, 600);
          }
          break;
        }
        case "f-unit": S.f.unit = d.u; renderBook(); break;
        case "reservar": reservar(); break;
        case "pay": pagar(); break;
        case "cambiar": { const x = vigente(); if (x) go("ficha", { v: x.vid, dia: diaDe(x.key), t: x.t }); break; }
        case "otra-vez": otraVez(); break;
        case "cancel": cancelar(d.id); break;
        case "mp-pagar": pagarPendiente(d.id, t); break;
        // la cuenta del cliente
        case "cu-modo": {
          const correo = $("#cu-email") ? $("#cu-email").value : "";
          S.modoCu = d.k; pintarCuenta();
          if ($("#cu-email")) $("#cu-email").value = correo; // lo que ya escribió no se pierde al cambiar
          const f = $(S.modoCu === "nueva" ? "#cu-nombre" : "#cu-email"); if (f && !e.detail) f.focus();
          break;
        }
        case "cu-ver": Mov.verClave(t, $("#cu-clave")); break;
        case "cu-olvido": olvido(); break;
        case "cu-ya": yaConfirme(); break;
        case "cu-otro": S.pend = ""; S.modoCu = "nueva"; pintarCuenta(); break;
        case "cu-salir": salirCuenta(); break;
        case "cu-editar": editarDatos(); break;
        case "cu-clave": CU.recuperar(S.yo.email).then((r) => toast(r.ok ? `Te mandamos un mail a ${S.yo.email} para elegir otra contraseña.` : msj(r.error))); break;
        case "cu-borrar": borrarCuenta(); break;
        case "dlg-cerrar": cerrarDialogo(t.closest("dialog")); break;
      }
      return;
    }
    if (d.go) {
      go(d.go);
      if (d.focus === "pick") requestAnimationFrame(() => scrollTo("pick"));
      if (d.scroll) requestAnimationFrame(() => scrollTo(d.scroll));
      return;
    }
    if (d.scroll) { scrollTo(d.scroll); return; }
    if (d.copy) copiar(t);
    if (d.step) { horas = Math.min(48, Math.max(1, horas + +d.step)); nota(); }
  });
  document.addEventListener("submit", (e) => {
    const id = e.target.id;
    if (id === "finder") { e.preventDefault(); go("resultados"); }
    if (id === "f-cuenta") { e.preventDefault(); enviarCuenta(e.target); }
    if (id === "f-datos") { e.preventDefault(); guardarDatos(e.target); }
    if (id === "f-clave") { e.preventDefault(); guardarClave(e.target); }
    if (id === "f-insc") { e.preventDefault(); inscribirPareja(e.target); }
  });
  document.addEventListener("change", (e) => { if (e.target.id === "r-zona") { S.zona = e.target.value; renderResultados(); }
    if (e.target.id === "f-zona") S.zona = e.target.value;
    if (e.target.id === "f-franja") S.franja = e.target.value; if (e.target.id === "f-svc") { S.f.svc = e.target.value; renderBook(); }
    if (e.target.id === "f-tam") S.tam = e.target.value;
    if (e.target.id === "f-que") elegirRubro(e.target.value);
    if (e.target.id === "b-tam") { S.tam = e.target.value; renderBook(); } });
  // El aviso de un campo se va apenas se corrige
  document.addEventListener("input", (e) => {
    const f = e.target;
    if (!/^(cu|dd|dc)-/.test(f.id) || f.getAttribute("aria-invalid") !== "true") return;
    const v = f.value.trim();
    const bien = f.id.endsWith("nombre") ? v.length >= 2 : f.id.endsWith("cel") ? v.replace(/\D/g, "").length >= 8 : f.id.endsWith("email") ? emailOk(v)
      : f.id === "cu-clave" ? (S.modoCu === "nueva" ? f.value.length >= 8 : !!f.value) : f.id === "dc-clave" ? f.value.length >= 8 : f.id === "cu-acepto" ? f.checked : true;
    if (bien) marcar(f.id, false);
  });
  document.addEventListener("change", (e) => { if (e.target.id === "cu-acepto" && e.target.checked) marcar("cu-acepto", false); });

  // ---------- Sumá tu negocio: reglas, copiar, alta ----------
  let horas = 6, devuelve = true;
  const nota = () => { $("#hrs").textContent = `${horas} h`; $("#rule-note").textContent = devuelve ? `Si cancela con más de ${horas} h, la seña vuelve sola.` : "Si cancela, la seña queda para vos y el turno se libera."; };
  const sw = $(".switch");
  if (sw) sw.addEventListener("click", () => { devuelve = !devuelve; sw.setAttribute("aria-checked", String(devuelve)); nota(); });
  // El botón "Copiar" lleva el ícono que pasa a una tilde al copiar (movimiento.js)
  $$(".copy[data-copy]").forEach((b) => { b.innerHTML = Mov.ICONO_COPIAR + `<span class="mov-morph-t">${esc(b.textContent)}</span>`; });
  async function copiar(b) {
    const txt = b.dataset.copy;
    try { await navigator.clipboard.writeText(txt); Mov.hecho(b, "Copiado"); }
    catch { const r = document.createRange(), t = b.previousElementSibling; if (t) { r.selectNodeContents(t); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } Mov.hecho(b, "Seleccionado"); }
  }
  // Primer paso del registro: sigue en el panel (admin.html) con los datos cargados
  const form = $("#form-sumate");
  if (form) {
    const msg = $(".form__msg", form);
    const marcar = (f) => { const bad = !f.value.trim(); f.classList.toggle("is-invalid", bad); f.setAttribute("aria-invalid", String(bad)); $("#" + f.id + "-err").hidden = !bad; return bad; };
    $$("[required]", form).forEach((f) => f.addEventListener("input", () => { if (f.getAttribute("aria-invalid") === "true") marcar(f); }));
    form.addEventListener("submit", (e) => {
      const malos = $$("[required]", form).filter(marcar);
      if (malos.length) { e.preventDefault(); msg.textContent = malos.length === 1 ? "Falta completar un campo." : `Faltan completar ${malos.length} campos.`; msg.className = "form__msg err"; malos[0].focus(); return; }
      msg.textContent = ""; msg.className = "form__msg";
      try { sessionStorage.setItem("bookea:alta", JSON.stringify(Object.fromEntries($$("[required]", form).map((f) => [f.name, f.value.trim()])))); } catch {}
    });
  }

  // ---------- Arranque ----------
  // Pantalla de carga: se ve al menos 1,5 s (0,6 s con "reducir movimiento"), espera la carga y tiene un tope de 4 s
  const splash = $(".splash");
  const arrancar = () => {
    if (listoMov) return;
    listoMov = true;
    document.documentElement.classList.add("is-ready");
    if (splash) { splash.classList.add("is-out"); setTimeout(() => splash.remove(), 1000); }
    pendientes.splice(0).forEach(revelar);
  };
  if (splash && !document.documentElement.classList.contains("sin-splash")) {
    const minimo = new Promise((ok) => setTimeout(ok, Math.max(0, (reduce ? 600 : 1500) - performance.now())));
    const cargada = new Promise((ok) => (document.readyState === "complete" ? ok() : addEventListener("load", ok, { once: true })));
    Promise.all([minimo, cargada]).then(arrancar);
    setTimeout(arrancar, Math.max(0, 4000 - performance.now()));
  } else arrancar();
  $("#year").textContent = new Date().getFullYear();
  $("#foot-prueba").hidden = !CON_EJEMPLOS; // "los lugares de la lista son ejemplos": solo donde los hay
  badges(); reloj(); // si quedó un turno guardado de antes, sigue corriendo su tiempo
  // En pantallas táctiles, que :active (el apretado de botones y tarjetas) funcione también en iPhone
  document.addEventListener("touchstart", () => {}, { passive: true });
  // Vuelve de pagar la seña en Mercado Pago: ?pago=ok|error|pendiente&turno=… (la dirección la arma la función "mp";
  // Mercado Pago le agrega payment_id, el id del pago, que la función comprueba con Mercado Pago)
  const PAGO = (() => {
    const q = new URLSearchParams(location.search), p = q.get("pago") || "", t = q.get("turno") || "", id = q.get("payment_id") || "";
    return /^(ok|error|pendiente)$/.test(p) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)
      ? { estado: p, turno: t, mp: /^[0-9]{1,24}$/.test(id) ? id : "" } : null;
  })();
  // Links que llegan con datos: resultados de un rubro, o una sección de la parte para negocios
  const inicial = (() => {
    const q = new URLSearchParams(location.search), h = location.hash.slice(1);
    if (PAGO) return { page: "turnos" };
    if (LINK && TLINK) return { page: "torneo", club: LINK, t: TLINK };
    if (RUBROS[q.get("rubro")]) {
      S.rubro = S.hs = q.get("rubro"); S.sec = secDe(S.rubro); S.ult[S.sec] = S.rubro;
      if (ZONAS[q.get("zona")]) S.zona = q.get("zona");
      const d = parseInt(q.get("dia"), 10); if (d >= 0 && d < 7) S.dia = d;
      if (q.get("franja") && FRANJAS[q.get("franja")]) S.franja = q.get("franja");
      if (S.rubro === "futbol" && TAMS.includes(q.get("tam"))) S.tam = q.get("tam");
      return { page: "resultados" };
    }
    if (["sumate", "como-funciona", "atencion", "funciones", "preguntas"].includes(h)) return { page: "negocios", ir: h };
    if (h === "pick" || h === "reservar") return { page: "home", ir: "pick" };
    if (h === "mis-turnos") return { page: "turnos" }; // el botón de los mails de cada turno
    return { page: "home" };
  })();
  try { history.scrollRestoration = "manual"; history.replaceState(inicial.page === "torneo" ? inicial : { page: inicial.page }, "", LIMPIAS ? (inicial.page === "torneo" ? `/${inicial.club}/${inicial.t}` : RUTA ? location.pathname : "/") : /^https?:$/.test(location.protocol) ? location.pathname.replace(/\/index\.html$/, "/") : location.pathname); } catch {}
  show(inicial.page === "torneo" ? inicial : { page: inicial.page });
  if (inicial.ir) requestAnimationFrame(() => scrollTo(inicial.ir));
  // bookea.ar/nombre: la página del negocio; bookea.ar/nombre/reservar: sus turnos. Apenas llega de la base.
  if (LINK && !TLINK) cargaReales.then(() => {
    const v = venue("n-" + LINK) || venue(LINK);
    if (v) go(LINK_VER, { v: v.id }, true);
    else { go("home", {}, true); toast(realesFalla ? SIN_CONEXION : "No encontramos ese lugar. Buscá entre los turnos libres."); }
  });
  // Si llegaron negocios de verdad para la lista, se suman a lo que se ve
  cargaReales.then(() => { if (realesFalla || VENUES.some((v) => v.real)) { if (S.page === "home") renderHome(); else if (S.page === "resultados") renderResultados(); } });
  // Un link con # a la misma página (por ejemplo bookea.ar/#sumate con el sitio ya abierto) no recarga:
  // se resuelve acá, reemplazando la entrada del historial para que "atrás" no quede en el mismo lugar
  window.addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    const page = ["sumate", "como-funciona", "atencion", "funciones", "preguntas"].includes(h) ? "negocios" : h === "pick" || h === "reservar" ? "home" : h === "mis-turnos" ? "turnos" : "";
    if (!page) return;
    go(page, {}, true);
    if (page !== "turnos") requestAnimationFrame(() => scrollTo(h === "reservar" ? "pick" : h));
  });

  // ---------- La cuenta del cliente, al abrir la página ----------
  // Si quedó abierta en este navegador, se trae con sus turnos. Si se llega desde un link de un mail:
  // "confirmada" (recién confirmó su email) → a pagar el turno guardado, o a Mis turnos; "clave" → elegir otra contraseña.
  CU.alRecuperar(pedirClaveNueva);
  CU.iniciar().then(async (r) => {
    await aplicar(r);
    if (PAGO) {
      if (S.yo) return volverDePago(PAGO);
      S.modoCu = "entrar"; go("turnos", {}, true); toast("Entrá con tu cuenta para ver cómo quedó el pago de tu seña.");
      return;
    }
    if (CU.vuelta === "confirmada") {
      if (S.yo) { toast("Tu email quedó confirmado."); if (vigente()) go("pago", {}, true); else if (S.page !== "turnos") go("turnos", {}, true); }
      else { toast(r.linkVencido ? "Ese link ya se usó o venció. Entrá con tu email y tu contraseña." : "Tu email quedó confirmado. Entrá con tu email y tu contraseña."); S.modoCu = "entrar"; go(vigente() ? "pago" : "turnos", {}, true); }
    }
    if (CU.vuelta === "clave") {
      if (S.yo || S.email) pedirClaveNueva();
      else if (r.linkVencido) { toast("Ese link ya se usó o venció. Pedí otro desde «¿Te olvidaste la contraseña?»."); go("turnos", {}, true); }
    }
  });
})();
