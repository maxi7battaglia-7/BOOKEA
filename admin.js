// Bookea — panel del negocio.
// Dos modos, según config.js:
//   · Nube (config.js con los datos de Supabase): cada cuenta (email y contraseña) queda atada a su negocio
//     y todo se guarda en la base; la base solo deja ver y cambiar los datos del propio negocio (nube.js).
//   · Prueba (config.js vacío): las cuentas, el negocio y las reservas se guardan en este navegador
//     (localStorage), con las contraseñas como hash SHA-256 con sal, nunca en texto (almacenLocal, abajo).
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // La foto de perfil de un negocio es una imagen chica dentro del texto (achicarFoto): solo se muestra si es eso
  const FOTO_PERFIL = /^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=]+$/i;
  const fotoPerfil = (u) => (FOTO_PERFIL.test(u || "") ? u : "");
  const plata = (n) => "$ " + Math.round(n).toLocaleString("es-AR");
  // 03 · Un número marcado así cuenta solo hasta su valor desde el que se veía antes con la misma clave (movimiento.js)
  const numVivo = (n, clave, f = "n") => `<span data-contar="${+n || 0}" data-contar-k="${esc(clave)}" data-contar-f="${f}">${f === "plata" ? plata(+n || 0) : (+n || 0).toLocaleString("es-AR")}</span>`;
  // 07 · "Copiar": el ícono pasa a una tilde al copiar
  const icoCopiar = (txt) => Mov.ICONO_COPIAR + `<span class="mov-morph-t">${esc(txt)}</span>`;
  const compacto = new Intl.NumberFormat("es-AR", { notation: "compact", maximumFractionDigits: 1 });
  const pad2 = (n) => String(n).padStart(2, "0");
  const pct = (n) => Math.round(n * 100) + " %";
  const ico = (n, cls = "") => `<svg class="ico${cls ? " " + cls : ""}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const tilde = () => `<svg class="tilde dibujar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7"/></svg>`;
  const iniciales = (t) => String(t || "").replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "B";

  const CLAVE = "bookea:panel:v1", CLAVE_SES = "bookea:panel:sesion", CLAVE_VISTA = "bookea:panel:vista";
  const local = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
    del: (k) => { try { localStorage.removeItem(k); } catch {} },
  };
  const sesion = {
    get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} },
    del: (k) => { try { sessionStorage.removeItem(k); } catch {} },
  };

  // ---------- Fechas, en hora de Argentina ----------
  const TZ = "America/Argentina/Buenos_Aires";
  const ahora = () => {
    try {
      const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .formatToParts(new Date()).map((x) => [x.type, x.value]));
      return { fecha: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute };
    } catch { const d = new Date(); return { fecha: d.toISOString().slice(0, 10), min: d.getHours() * 60 + d.getMinutes() }; }
  };
  const aD = (iso) => new Date(iso + "T12:00:00Z");
  const aISO = (d) => d.toISOString().slice(0, 10);
  const sumar = (iso, n) => { const d = aD(iso); d.setUTCDate(d.getUTCDate() + n); return aISO(d); };
  const dow = (iso) => aD(iso).getUTCDay();
  const lunesDe = (iso) => sumar(iso, -((dow(iso) + 6) % 7));
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const DIAS_C = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const largo = (iso) => { const d = aD(iso); return mayus(`${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`); };
  const corto = (iso) => { const d = aD(iso); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
  const aMin = (hhmm) => { const [h, m] = String(hhmm).split(":").map(Number); return (h || 0) * 60 + (m || 0); };
  const aHora = (min) => `${pad2(Math.floor(min / 60) % 24)}:${pad2(min % 60)}`;
  const diasEntre = (a, b) => Math.round((aD(b) - aD(a)) / 864e5);

  // ---------- Reglas del negocio ----------
  const horarioDe = (neg, iso) => neg.horario[dow(iso)];
  const slotsDe = (neg, iso) => {
    const h = horarioDe(neg, iso);
    if (!h || h.cerrado) return [];
    const a = aMin(h.abre); let c = aMin(h.cierra); if (c <= a) c += 1440;
    const out = [];
    for (let t = a; t + neg.duracion <= c; t += neg.duracion) out.push(t);
    return out;
  };
  const precioDe = (neg, min) => {
    const m = min % 1440;
    for (const f of neg.franjas) {
      const d = aMin(f.desde); let h = aMin(f.hasta); if (h <= d) h += 1440;
      const mm = m < d ? m + 1440 : m;
      if (mm >= d && mm < h) return +f.precio || 0;
    }
    return neg.franjas.length ? +neg.franjas[neg.franjas.length - 1].precio || 0 : 0;
  };
  const senaDe = (neg, precio) => Math.round((precio * neg.senaPct) / 100 / 100) * 100;
  const ocupa = (r) => r.estado !== "cancelada";
  const esTurno = (r) => r.estado !== "bloqueo";
  const ingreso = (r) =>
    r.estado === "jugada" ? r.precio
    : r.estado === "ausente" ? r.sena
    : r.estado === "cancelada" ? (r.retenida ? r.sena : 0)
    : r.estado === "confirmada" ? r.sena : 0;
  const ETQ = { confirmada: "Seña cobrada", jugada: "Pagado", ausente: "No vino", cancelada: "Cancelado", bloqueo: "Bloqueado" };
  // Un turno de bookea.ar en un negocio con Mercado Pago, mientras el cliente paga la seña (si no paga, sale solo de la agenda)
  const esperaSena = (r) => r.estado === "confirmada" && !r.sena && r.origen === "link" && /Esperando que pague la seña/.test(r.nota || "");
  const etiqueta = (r) => (esperaSena(r) ? "Esperando la seña" : r.estado === "confirmada" && !r.sena ? "Sin seña" : ETQ[r.estado]);
  const ORIGEN = { link: "por el link", telefono: "por teléfono", fijo: "turno fijo" };
  // Qué es cada columna de la agenda: una cancha (deportes), un profesional (servicios: pedido del dueño, 30/11, la guía
  // para negocios de servicios) o un lugar (lo demás, como una sala de ensayo)
  // Las clases (pedido del dueño, 21/12: "un apartado para las clases de pádel") son de servicios aunque digan "pádel":
  // el profe es la columna de la agenda, como un barbero.
  const unidad = (neg) => (/clases?\b|\bprofe(s|sora?|sores)?\b|academia|escuela/i.test(neg.rubro) ? "Profesional"
    : /p[aá]del|f[uú]tbol|tenis|cancha|v[oó]ley|b[aá]squet/i.test(neg.rubro) ? "Cancha"
    : /barber|peluq|est[eé]tic|u[ñn]as|belleza|spa\b|masaj|consultorio|m[eé]dic|odont|dentist|psic|nutri|kine|fisio|tatu|maquill|depil|pod[oó]log|veterin/i.test(neg.rubro) ? "Profesional" : "Lugar");
  const cadaUno = (U) => (U === "Cancha" ? "cada una" : "cada uno");
  const PLURAL_UNIDAD = { Cancha: "canchas", Lugar: "lugares", Profesional: "profesionales" };
  // Negocio de servicios (barbería, peluquería, estética…; pedido del dueño, 1/12): tiene su lista de servicios, cada uno
  // con su duración y su precio, cada profesional hace los que tiene tildados y cada turno dura lo que su servicio.
  // Las canchas siguen igual: todos los turnos duran lo mismo y el precio va por horario.
  const esServicio = (neg) => unidad(neg) === "Profesional";
  // Un profe o una academia de clases (21/12): además tiene Alumnos (cada alumno con sus clases, lo que pagó y cuántas le quedan)
  const esClases = (neg) => !!neg && /clases?\b|\bprofe(s|sora?|sores)?\b|academia|escuela/i.test(neg.rubro || "");
  // Canchas de varios deportes (pedido del dueño, 11/12: "que un negocio pueda tener canchas de fútbol y pádel a la vez"):
  // en un negocio de pádel, fútbol o tenis, cada cancha elige su deporte (recursos[].deporte; sin él, el del negocio).
  // En bookea.ar el negocio aparece en cada deporte que tiene y su ficha deja elegir cuál. Horario, precios y duración
  // siguen siendo los del negocio.
  const DEPORTES = [["padel", "Pádel"], ["futbol", "Fútbol"], ["tenis", "Tenis"]];
  const deporteBase = (rubro) => { const x = String(rubro || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); return /padel/.test(x) ? "padel" : /futbol|\bf5\b/.test(x) ? "futbol" : /tenis/.test(x) ? "tenis" : ""; };
  const deporteDe = (neg, r) => (DEPORTES.some(([k]) => k === (r && r.deporte)) ? r.deporte : deporteBase(neg.rubro));
  const variosDeportes = (neg) => new Set((neg.recursos || []).map((r) => deporteDe(neg, r))).size > 1;
  // lo que se ve debajo del nombre de la cancha en la agenda: su deporte (si el negocio tiene varios y el detalle no lo
  // dice ya, como "Fútbol 5") y su detalle
  const sinTilde = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const detalleRec = (neg, r) => {
    const dn = variosDeportes(neg) ? (DEPORTES.find(([k]) => k === deporteDe(neg, r)) || [])[1] : "";
    return [dn && !sinTilde(r.detalle).includes(sinTilde(dn)) ? dn : "", r.detalle].filter(Boolean).join(" · ");
  };
  const SERVICIOS_DE = (rubro) => (/clases?\b|\bprofe(s|sora?|sores)?\b|academia|escuela/i.test(rubro) ? [["Clase individual", 60, 22000], ["Clase de a 2", 60, 30000], ["Clase grupal (hasta 4)", 90, 40000]]
    : /barber/i.test(rubro) ? [["Corte", 30, 12000], ["Corte y barba", 45, 16000], ["Barba", 20, 8000]]
    : /peluq/i.test(rubro) ? [["Corte", 45, 15000], ["Color", 90, 30000], ["Peinado", 30, 10000]]
    : /u[ñn]as/i.test(rubro) ? [["Esmaltado semipermanente", 60, 12000], ["Kapping", 90, 18000]]
    : [["Turno", 30, 10000]]).map(([nombre, min, precio], i) => ({ id: `s${i + 1}`, nombre, min, precio }));
  // ¿Ese profesional hace ese servicio? Sin ninguno tildado, todos (igual que la base)
  const hace = (rec, sid) => !(rec && Array.isArray(rec.servicios) && rec.servicios.length) || rec.servicios.includes(sid);
  const servDe = (neg, sid) => (neg.servicios || []).find((x) => x.id === sid);
  // De qué hora a qué hora abre ese día (en minutos; si cierra pasada la medianoche, más de 1440), o null si cierra
  const abiertoDe = (neg, iso) => {
    const h = horarioDe(neg, iso);
    if (!h || h.cerrado) return null;
    const a = aMin(h.abre); let c = aMin(h.cierra); if (c <= a) c += 1440;
    return [a, c];
  };
  // "2 h 30 min", "45 min"
  const tiempo = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

  // ---------- Datos de ejemplo ----------
  const azar = (semilla) => () => { semilla |= 0; semilla = (semilla + 0x6d2b79f5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const NOMBRES = ["Martina G.", "Nico R.", "Sofi L.", "Juan P.", "Agus M.", "Caro B.", "Lucas F.", "Vale T.", "Tomi S.", "Flor D.", "Mati A.", "Cami R.", "Fede C.", "Juli N.", "Pau V.", "Santi O.", "Ana K.", "Bruno E.", "Meli H.", "Gonza Z.", "Lu P.", "Joaco I.", "Rocío M.", "Maxi B."];
  const CLIENTES = NOMBRES.map((nombre, i) => ({ nombre, wa: `2622 4${pad2((i * 37) % 100)} ${1000 + ((i * 7919) % 9000)}` }));
  const FIJOS = [
    { nombre: "Los del martes", wa: "2622 455 2010", dia: 2, hora: "21:00", rec: "r1" },
    { nombre: "Los del jueves", wa: "2622 433 7788", dia: 4, hora: "19:30", rec: "r2" },
  ];
  const negocioDemo = () => ({
    id: "n1", nombre: "Los Álamos Pádel", rubro: "Pádel", ciudad: "Tunuyán", direccion: "Av. San Martín 1450",
    whatsapp: "2622 55 1234", slug: "losalamos", foto: "", mapa: "",
    descripcion: "Tres canchas de pádel: dos de blindex y una techada para los días de lluvia. Vestuarios con duchas, estacionamiento y buffet. Si no tenés paleta, te prestamos una.",
    recursos: [{ id: "r1", nombre: "Cancha 1", detalle: "Blindex" }, { id: "r2", nombre: "Cancha 2", detalle: "Blindex" }, { id: "r3", nombre: "Cancha 3", detalle: "Techada" }],
    duracion: 90,
    horario: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ abre: d === 0 ? "10:30" : "09:00", cierra: "00:30", cerrado: false })),
    franjas: [{ desde: "09:00", hasta: "17:00", precio: 24000 }, { desde: "17:00", hasta: "20:00", precio: 28000 }, { desde: "20:00", hasta: "00:30", precio: 34000 }],
    senaPct: 25, cancelarHoras: 6, devolverSena: true,
  });
  const reservasDemo = (neg) => {
    const r = azar(20261105), hoy = ahora(), out = [];
    let n = 1;
    for (let d = -42; d <= 14; d++) {
      const f = sumar(hoy.fecha, d), wd = dow(f);
      for (const t of slotsDe(neg, f)) for (const rec of neg.recursos) {
        const fijo = FIJOS.find((x) => x.dia === wd && aMin(x.hora) === t && x.rec === rec.id);
        let p = t >= 1080 ? 0.82 : t >= 900 ? 0.45 : 0.2;
        if (wd === 0 || wd === 6) p += 0.12;
        if (d > 2) p *= Math.max(0.2, 0.8 - (d - 2) * 0.05);
        if (!fijo && r() > p) continue;
        const cli = fijo || CLIENTES[Math.floor(r() * CLIENTES.length)];
        const precio = precioDe(neg, t);
        const origen = fijo ? "fijo" : r() < 0.75 ? "link" : "telefono";
        const sena = origen === "telefono" && r() < 0.5 ? 0 : senaDe(neg, precio);
        const pasado = f < hoy.fecha || (f === hoy.fecha && t + neg.duracion <= hoy.min);
        let estado = "confirmada", retenida = false;
        if (pasado && f === hoy.fecha) {
          r(); // hoy: el dueño todavía no marcó si pagaron o faltaron
        } else if (pasado) {
          const x = r();
          estado = x < 0.86 ? "jugada" : x < 0.93 ? "ausente" : "cancelada";
          if (estado === "cancelada") retenida = r() < 0.4;
        } else if (r() < 0.03) estado = "cancelada";
        if (estado === "ausente" && !sena) estado = "jugada";
        out.push({ id: "b" + n++, recurso: rec.id, fecha: f, hora: t, cliente: cli.nombre, wa: cli.wa, precio, sena, estado, retenida, origen, nota: "" });
      }
    }
    // un bloqueo de ejemplo: torneo el sábado que viene en la cancha 3
    const sab = sumar(hoy.fecha, ((6 - dow(hoy.fecha) + 7) % 7) || 7);
    for (const t of slotsDe(neg, sab).filter((t) => t >= 900 && t < 1170)) {
      const i = out.findIndex((x) => x.fecha === sab && x.hora === t && x.recurso === "r3");
      if (i >= 0) out.splice(i, 1);
      out.push({ id: "b" + n++, recurso: "r3", fecha: sab, hora: t, cliente: "", wa: "", precio: 0, sena: 0, estado: "bloqueo", retenida: false, origen: "", nota: "Torneo del club" });
    }
    return out;
  };

  // Una barbería de ejemplo (modo de prueba, 1/12): tres profesionales, cada uno con los servicios que hace, y turnos de
  // distinta duración. Ruiz es el dueño (barberia@example.com) y Nahuel tiene su propia agenda (nahuel@example.com).
  const negocioDemoServ = () => ({
    id: "n2", nombre: "Barbería Don Ruiz", rubro: "Barbería", ciudad: "Tunuyán", direccion: "Belgrano 820",
    whatsapp: "2622 41 7788", slug: "donruiz", foto: "", mapa: "",
    descripcion: "Barbería clásica con tres sillones. Corte, barba y color, con turno y sin esperar.",
    servicios: [{ id: "s1", nombre: "Corte", min: 30, precio: 12000 }, { id: "s2", nombre: "Corte y barba", min: 45, precio: 16000 },
      { id: "s3", nombre: "Barba", min: 20, precio: 8000 }, { id: "s4", nombre: "Color", min: 60, precio: 22000 }],
    recursos: [{ id: "p1", nombre: "Ruiz", detalle: "", servicios: [] }, { id: "p2", nombre: "Nahuel", detalle: "", servicios: ["s1", "s2", "s3"] },
      { id: "p3", nombre: "Fede", detalle: "", servicios: ["s1", "s4"] }],
    duracion: 20,
    horario: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ abre: d === 6 ? "09:00" : "10:00", cierra: d === 6 ? "14:00" : "20:00", cerrado: d === 0 })),
    franjas: [{ desde: "09:00", hasta: "20:00", precio: 12000 }],
    senaPct: 20, cancelarHoras: 4, devolverSena: true,
  });
  const reservasDemoServ = (neg) => {
    const r = azar(20261201), hoy = ahora(), out = [];
    let n = 1;
    for (let d = -35; d <= 12; d++) {
      const f = sumar(hoy.fecha, d), h = neg.horario[dow(f)];
      if (h.cerrado) continue;
      const a = aMin(h.abre), c = aMin(h.cierra);
      for (const rec of neg.recursos) {
        const svs = neg.servicios.filter((x) => hace(rec, x.id));
        let p = 0.62 + (dow(f) >= 5 ? 0.15 : 0);
        if (d > 2) p *= Math.max(0.25, 0.85 - (d - 2) * 0.06);
        for (let t = a; t < c;) {
          const x = svs[Math.floor(r() * svs.length)];
          if (t + x.min > c) break;
          if (r() > p) { t += r() < 0.5 ? 15 : 30; continue; }
          const cli = CLIENTES[Math.floor(r() * CLIENTES.length)], origen = r() < 0.7 ? "link" : "telefono";
          const sena = origen === "telefono" && r() < 0.6 ? 0 : senaDe(neg, x.precio);
          const pasado = f < hoy.fecha || (f === hoy.fecha && t + x.min <= hoy.min);
          let estado = "confirmada";
          if (pasado && f !== hoy.fecha) { const y = r(); estado = y < 0.88 ? "jugada" : y < 0.95 ? "ausente" : "cancelada"; }
          if (estado === "ausente" && !sena) estado = "jugada";
          out.push({ id: "c" + n++, recurso: rec.id, fecha: f, hora: t, minutos: x.min, servicio: x.nombre, cliente: cli.nombre, wa: cli.wa, precio: x.precio, sena, estado, retenida: false, origen, nota: "" });
          t += x.min;
        }
      }
      // el almuerzo de Fede, bloqueado
      if (dow(f) >= 1 && dow(f) <= 5) {
        for (let k = out.length - 1; k >= 0; k--) if (out[k].fecha === f && out[k].recurso === "p3" && out[k].hora < 840 && out[k].hora + out[k].minutos > 780) out.splice(k, 1);
        out.push({ id: "c" + n++, recurso: "p3", fecha: f, hora: 780, minutos: 60, servicio: "", cliente: "", wa: "", precio: 0, sena: 0, estado: "bloqueo", retenida: false, origen: "", nota: "Almuerzo" });
      }
    }
    return out;
  };
  // La barbería y sus dos cuentas, si este navegador todavía no las tiene
  const sumarBarberia = async () => {
    if (DB.negocios.n2) return false;
    const neg = negocioDemoServ(), sal = nuevaSal(), hash = await hashear("bookea2026", sal);
    DB.negocios.n2 = neg; DB.reservas.n2 = reservasDemoServ(neg);
    if (!DB.cuentas.some((c) => c.email === "barberia@example.com")) DB.cuentas.push({ email: "barberia@example.com", nombre: "Ruiz", negocio: "n2", rol: "dueno", permisos: [], recurso: "p1", sal, hash });
    if (!DB.cuentas.some((c) => c.email === "nahuel@example.com")) DB.cuentas.push({ email: "nahuel@example.com", nombre: "Nahuel", negocio: "n2", rol: "encargado", permisos: ["agenda", "clientes", "turnos"], recurso: "p2", sal, hash });
    return true;
  };

  // Un profe de pádel de ejemplo (modo de prueba, 21/12): da clases en Los Álamos Pádel, con sus alumnos, lo que pagaron
  // y las clases que tomaron. Mati es el dueño (profe@example.com) y Lu, la otra profe, ve solo a sus alumnos (lu@example.com).
  const negocioDemoClases = () => ({
    id: "n3", nombre: "Clases con Mati", rubro: "Clases de pádel", ciudad: "Tunuyán", direccion: "Av. San Martín 1450 (en Los Álamos Pádel)",
    whatsapp: "2622 50 3344", slug: "clasesconmati", foto: "", mapa: "",
    descripcion: "Clases de pádel para todos los niveles, en las canchas de Los Álamos Pádel. Individuales, de a 2 o en grupos de hasta 4. Si no tenés paleta, te presto una.",
    servicios: [{ id: "s1", nombre: "Clase individual", min: 60, precio: 22000 }, { id: "s2", nombre: "Clase de a 2", min: 60, precio: 30000 },
      { id: "s3", nombre: "Clase grupal (hasta 4)", min: 90, precio: 40000 }],
    recursos: [{ id: "p1", nombre: "Mati", detalle: "", servicios: [] }, { id: "p2", nombre: "Lu", detalle: "", servicios: ["s1", "s2"] }],
    duracion: 60,
    horario: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ abre: d === 6 ? "09:00" : "08:00", cierra: d === 6 ? "13:00" : "22:00", cerrado: d === 0 })),
    franjas: [{ desde: "08:00", hasta: "22:00", precio: 22000 }],
    senaPct: 25, cancelarHoras: 12, devolverSena: true,
  });
  // nombre, WhatsApp, nivel, horario fijo [día (0 = domingo), hora], profe, clases que paga cada vez, ¿dejó de pagar?
  // y, a algunos, cuántas clases les quedan hoy (recuperaron alguna), para que el ejemplo tenga de todo
  const ALUMNOS_DEMO = [
    ["Juli Pérez", "2622 51 0141", "6ta", [[2, "19:00"], [4, "19:00"]], "p1", 8, false],
    ["Nico Ferreyra", "2622 51 0277", "7ma", [[1, "18:00"]], "p1", 4, false],
    ["Sofi Lucero", "2622 51 0390", "5ta", [[3, "20:00"], [5, "20:00"]], "p1", 8, true],
    ["Martín Ojeda", "2622 51 0412", "Principiante", [[6, "10:00"]], "p1", 4, false, 1],
    ["Fer Quiroga", "2622 51 0538", "6ta", [[1, "09:00"], [3, "09:00"]], "p1", 8, false],
    ["Lucas Vera", "2622 51 0655", "4ta", [[6, "11:00"]], "p1", 4, true],
    ["Pau Giménez", "2622 51 0763", "7ma", [[2, "20:00"]], "p1", 4, false, 0],
    ["Valen Sosa", "2622 51 0819", "Principiante", [], "p1", 4, false],
    ["Caro Díaz", "2622 51 0924", "6ta", [[2, "18:00"], [4, "18:00"]], "p2", 8, false],
    ["Agus Molina", "2622 51 1046", "8va", [[4, "17:00"]], "p2", 4, true],
    ["Emi Castro", "2622 51 1152", "5ta", [[5, "18:00"]], "p2", 4, false, 1],
  ];
  // Las clases de las últimas semanas, con su pago cada vez que se terminan las pagadas (salvo los que dejaron de pagar,
  // que deben las últimas). Las de hoy quedan sin marcar, para marcarlas en "Hoy".
  const alumnosDemo = () => {
    const r = azar(20261221), hoy = ahora().fecha, alumnos = [], movs = [], t0 = Date.now();
    const medio = () => { const y = r(); return y < 0.5 ? "transferencia" : y < 0.8 ? "efectivo" : "mercadopago"; };
    ALUMNOS_DEMO.forEach(([nombre, celular, nivel, hs, recurso, pack, dejo, queda], i) => {
      const id = "a" + (i + 1), precio = pack >= 8 ? 20000 : 22000, horario = hs.map(([dia, hora]) => ({ dia, hora }));
      const nota = i === 0 ? "Trabajando la bandeja y la salida de pared." : i === 3 ? "Empezó hace poco. Le presto paleta." : "";
      alumnos.push({ id, recurso, nombre, celular, nivel, horario, nota, activo: true, creado: t0 - (60 - i) * 864e5 });
      let pagadas = 0, usadas = 0, k = 0;
      const mov = (m) => movs.push({ id: `${id}-${k++}`, alumno: id, hora: "", clases: 0, monto: 0, medio: "", estado: "", nota: "", creado: t0 - (400 - k) * 6e4, ...m });
      const pagar = (fecha) => { mov({ tipo: "pago", fecha, clases: pack, monto: pack * precio, medio: medio() }); pagadas += pack; };
      const clase = (fecha, hora, estado) => { mov({ tipo: "clase", fecha, hora, estado }); if (estado !== "aviso") usadas++; };
      if (!horario.length) { pagar(sumar(hoy, -20)); clase(sumar(hoy, -16), "17:00", "vino"); clase(sumar(hoy, -9), "17:00", "vino"); return; }
      for (let f = sumar(hoy, -42 + (i % 5)); f < hoy; f = sumar(f, 1)) {
        for (const h of horario.filter((x) => x.dia === dow(f))) {
          if (usadas >= pagadas && (!dejo || diasEntre(f, hoy) > 21)) pagar(f);
          const y = r();
          clase(f, h.hora, y < 0.78 ? "vino" : y < 0.9 ? "aviso" : "falto");
        }
      }
      // las que recuperó (una clase suelta cada tanto) hasta que le quedan las que dice la lista
      for (let d = 3; queda != null && pagadas - usadas > queda && d < 40; d += 5) {
        mov({ tipo: "clase", fecha: sumar(hoy, -d), hora: "17:00", estado: "vino", nota: "Recuperó una clase" }); usadas++;
      }
    });
    return { alumnos, movs };
  };
  // En la agenda, la clase de cada alumno con horario fijo, y alguna clase de prueba reservada por el link
  const reservasDemoClases = (neg, alumnos) => {
    const hoy = ahora(), out = [];
    let n = 1;
    for (let d = -14; d <= 14; d++) {
      const f = sumar(hoy.fecha, d);
      for (const a of alumnos.filter((x) => x.activo)) for (const h of (a.horario || []).filter((x) => x.dia === dow(f))) {
        const t = aMin(h.hora), pasado = f < hoy.fecha || (f === hoy.fecha && t + 60 <= hoy.min);
        out.push({ id: "k" + n++, recurso: a.recurso || "p1", fecha: f, hora: t, minutos: 60, servicio: "Clase individual", cliente: a.nombre, wa: a.celular,
          precio: 22000, sena: 0, estado: pasado ? "jugada" : "confirmada", retenida: false, origen: "fijo", nota: "" });
      }
      if (d > 0 && d % 4 === 2) {
        const cli = CLIENTES[(d * 3) % CLIENTES.length];
        out.push({ id: "k" + n++, recurso: d % 8 === 2 ? "p2" : "p1", fecha: f, hora: 16 * 60, minutos: 60, servicio: "Clase individual", cliente: cli.nombre, wa: cli.wa,
          precio: 22000, sena: senaDe(neg, 22000), estado: "confirmada", retenida: false, origen: "link", nota: "Clase de prueba" });
      }
    }
    return out;
  };
  const sumarClases = async () => {
    if (DB.negocios.n3) return false;
    const neg = negocioDemoClases(), sal = nuevaSal(), hash = await hashear("bookea2026", sal), e = alumnosDemo();
    DB.negocios.n3 = neg; DB.reservas.n3 = reservasDemoClases(neg, e.alumnos);
    DB.alumnos = DB.alumnos || {}; DB.alumnoMovs = DB.alumnoMovs || {};
    DB.alumnos.n3 = e.alumnos; DB.alumnoMovs.n3 = e.movs; DB.alumnosSemilla = ahora().fecha;
    if (!DB.cuentas.some((c) => c.email === "profe@example.com")) DB.cuentas.push({ email: "profe@example.com", nombre: "Mati", negocio: "n3", rol: "dueno", permisos: [], recurso: "p1", sal, hash });
    if (!DB.cuentas.some((c) => c.email === "lu@example.com")) DB.cuentas.push({ email: "lu@example.com", nombre: "Lu", negocio: "n3", rol: "encargado", permisos: ["agenda", "clientes", "turnos"], recurso: "p2", sal, hash });
    return true;
  };
  // Los alumnos de ejemplo se corren al día de hoy mientras nadie los toque (con la agenda, si tampoco se tocó)
  const resembrarAlumnos = () => {
    const hoy = ahora().fecha, n = DB.negocios.n3;
    if (!n || n.slug !== "clasesconmati" || DB.alumnosTocado || DB.alumnosSemilla === hoy) return false;
    const e = alumnosDemo();
    DB.alumnos = DB.alumnos || {}; DB.alumnoMovs = DB.alumnoMovs || {};
    DB.alumnos.n3 = e.alumnos; DB.alumnoMovs.n3 = e.movs; DB.alumnosSemilla = hoy;
    if (!DB.demoTocado3) DB.reservas.n3 = reservasDemoClases(n, e.alumnos);
    return true;
  };

  // ---------- Contraseñas ----------
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const nuevaSal = () => hex(crypto.getRandomValues(new Uint8Array(12)));
  const hashear = async (clave, sal) => {
    const datos = new TextEncoder().encode(`${sal}:${clave}`);
    if (crypto.subtle) return hex(await crypto.subtle.digest("SHA-256", datos));
    let h = 2166136261; for (const b of datos) { h ^= b; h = Math.imul(h, 16777619); } // respaldo si el navegador no tiene crypto.subtle
    return "fnv" + (h >>> 0).toString(16);
  };

  // ---------- Base de datos local ----------
  let DB = null;
  const guardar = () => local.set(CLAVE, JSON.stringify(DB));
  const cargar = async () => {
    try { DB = JSON.parse(local.get(CLAVE)); } catch { DB = null; }
    const hoy = ahora().fecha;
    if (!DB || DB.version !== 1) {
      const neg = negocioDemo(), sal = nuevaSal();
      DB = {
        version: 1, semilla: hoy, demoTocado: false,
        cuentas: [{ email: "demo@example.com", usuario: "losalamos", nombre: "Martín", negocio: "n1", rol: "dueno", sal, hash: await hashear("bookea2026", sal) }],
        negocios: { n1: neg }, reservas: { n1: reservasDemo(neg) }, sig: 100000,
      };
      guardar();
    } else if (diasEntre(DB.semilla, hoy) > 1) {
      // los datos de ejemplo se corren solos al día de hoy mientras nadie los toque
      if (!DB.demoTocado && DB.negocios.n1) DB.reservas.n1 = reservasDemo(DB.negocios.n1);
      if (!DB.demoTocado2 && DB.negocios.n2 && DB.negocios.n2.slug === "donruiz") DB.reservas.n2 = reservasDemoServ(DB.negocios.n2);
      DB.semilla = hoy; guardar();
    }
    if (await sumarBarberia()) guardar();
    if (await sumarClases()) guardar();
    if (resembrarAlumnos()) guardar();
    // cuentas de antes, creadas con usuario: entran con el usuario o con el email de ejemplo
    for (const c of DB.cuentas) if (!c.email) c.email = c.usuario === "losalamos" ? "demo@example.com" : c.usuario;
    if (completarCuentas(DB)) guardar();
  };
  // Cuentas guardadas antes de que existiera Equipo (16/11): no tenían "rol" y eran todas dueñas. Se completa al cargar y
  // al releer los datos (si no, al volver a la pestaña el panel creía que el dueño ya no tenía permisos y dejaba solo Cuenta).
  const completarCuentas = (db) => {
    let cambio = false;
    for (const c of (db && db.cuentas) || []) {
      if (!c.rol) { c.rol = "dueno"; cambio = true; }
      if (!Array.isArray(c.permisos)) { c.permisos = []; cambio = true; }
    }
    return cambio;
  };
  // ids únicos en cualquier dispositivo (la base los usa como clave de cada reserva)
  const nuevoId = () => {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = hex(b); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };

  // ---------- Equipo: qué puede hacer cada persona ----------
  // El dueño puede todo y además maneja el equipo. El resto, lo que le habilitó el dueño.
  // La base hace cumplir "turnos" y "negocio" (ver supabase/esquema.sql); el panel además esconde lo que no corresponde.
  const PERMISOS = [
    { k: "agenda", t: "Ver la agenda", c: "Agenda", d: "Los turnos de cada día y de la semana." },
    { k: "turnos", t: "Cargar y cambiar turnos", c: "Cargar turnos", d: "Cargar turnos y bloqueos, cancelarlos y marcar si pagaron o si no vinieron." },
    { k: "clientes", t: "Ver Clientes", c: "Clientes", d: "La lista de clientes, con su WhatsApp." },
    { k: "finanzas", t: "Ver Finanzas", c: "Finanzas", d: "Lo cobrado, las señas y lo que falta cobrar." },
    { k: "negocio", t: "Cambiar Mi negocio", c: "Mi negocio", d: "Datos, horarios, precios, lo que se reserva y el link de reservas." },
  ];
  const CLAVES_PERMISO = PERMISOS.map((x) => x.k);
  // Sin repetidos ni inventados; cargar turnos incluye ver la agenda (igual que la base)
  const limpiarPermisos = (lista) => {
    const s = new Set((lista || []).filter((x) => CLAVES_PERMISO.includes(x)));
    if (s.has("turnos")) s.add("agenda");
    return [...s].sort();
  };
  const PERMISOS_NUEVO = ["agenda", "turnos"]; // lo que viene tildado al sumar a alguien
  const VENCE_INVITACION = 7 * 864e5;

  // ---------- Dónde se guarda todo ----------
  // Con config.js completo, en la base (Supabase): cada cuenta con su negocio. Si no, modo de prueba en este navegador.
  const CONFIG = window.BOOKEA_CONFIG || {};
  const NUBE = !!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey && window.BookeaNube);
  const correo = (t) => String(t || "").trim().toLowerCase();
  const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const primerNombre = (t) => String(t || "").trim().split(/\s+/)[0] || "";

  const almacenLocal = () => {
    let yo = null, sinNegocio = null;
    // Un profesional con agenda propia recibe solo sus turnos (una copia; al guardar se juntan con los de los demás)
    const propia = (c) => !!(c && c.recurso && c.rol !== "dueno");
    // Alumnos (21/12): con el permiso "clientes"; un profe con su propia agenda, solo los suyos (como ve_recurso en la base)
    const verAlumnos = () => !!yo && (yo.rol === "dueno" || (yo.permisos || []).includes("clientes"));
    const esMioAlumno = (a) => !propia(yo) || (a.recurso || "") === yo.recurso;
    const datosDe = (c) => {
      if (!c.rol) c.rol = "dueno";
      if (!Array.isArray(c.permisos)) c.permisos = [];
      const todas = DB.reservas[c.negocio] || (DB.reservas[c.negocio] = []);
      return { cuenta: c, negocio: DB.negocios[c.negocio], reservas: propia(c) ? todas.filter((r) => r.recurso === c.recurso) : todas };
    };
    const invs = () => (DB.invitaciones = DB.invitaciones || []);
    const vigente = (i) => i && !i.usada && i.vence > Date.now() && DB.negocios[i.negocio];
    const esDueno = () => yo && yo.rol === "dueno";
    // Suma una cuenta al equipo con los permisos de la invitación (como unir_por_invitacion en la base)
    const unir = (c, token) => {
      const i = invs().find((x) => x.token === token);
      if (!vigente(i)) return { ok: false, error: "invitacion-vencida" };
      if (correo(c.email) !== i.email) return { ok: false, error: "invitacion-otro-email" };
      if (c.negocio && DB.negocios[c.negocio]) return { ok: false, error: "ya-en-negocio" };
      Object.assign(c, { negocio: i.negocio, rol: "encargado", permisos: limpiarPermisos(i.permisos), recurso: i.recurso || "" });
      if (!c.nombre) c.nombre = i.nombre;
      i.usada = Date.now();
      guardar();
      return { ok: true };
    };
    return {
      modo: "local",
      async sesionActual() { return { ok: false, error: "sin-sesion" }; },
      async ingresar(email, clave) {
        const c = DB.cuentas.find((x) => x.email === email || x.usuario === email);
        if (!c || (await hashear(clave, c.sal)) !== c.hash) return { ok: false, error: "credenciales" };
        if (!c.negocio || !DB.negocios[c.negocio]) { sinNegocio = c; return { ok: false, error: "sin-negocio" }; }
        yo = c;
        return { ok: true, datos: datosDe(c) };
      },
      async registrar({ nombre, negocio, rubro, email, clave }) {
        if (DB.cuentas.some((c) => c.email === email)) return { ok: false, error: "existe" };
        const id = "n" + Date.now().toString(36), sal = nuevaSal();
        DB.negocios[id] = negocioNuevo(id, negocio, rubro);
        DB.reservas[id] = [];
        const c = { email, nombre, negocio: id, rol: "dueno", sal, hash: await hashear(clave, sal) };
        DB.cuentas.push(c); guardar(); yo = c;
        return { ok: true, datos: datosDe(c) };
      },
      async salir() { yo = null; sinNegocio = null; },
      async guardar(neg, reservas) {
        if (Object.values(DB.negocios).some((o) => o.id !== neg.id && o.slug === neg.slug)) return { ok: false, error: "slug" };
        if (neg.id === "n1") DB.demoTocado = true;
        if (neg.id === "n2") DB.demoTocado2 = true;
        if (neg.id === "n3") DB.demoTocado3 = true;
        if (propia(yo) && reservas) DB.reservas[neg.id] = (DB.reservas[neg.id] || []).filter((r) => r.recurso !== yo.recurso).concat(reservas.filter((r) => r.recurso === yo.recurso));
        guardar();
        return { ok: true };
      },
      async recargar() {
        if (!yo) return { ok: false, error: "sesion" };
        if (!yo.negocio || !DB.negocios[yo.negocio]) return { ok: false, error: "sin-negocio" };
        return { ok: true, datos: datosDe(yo) };
      },
      async cambiarNombre(nombre) { yo.nombre = nombre; guardar(); return { ok: true }; },
      async cambiarClave(actual, nueva) {
        if ((await hashear(actual, yo.sal)) !== yo.hash) return { ok: false, error: "actual-mal" };
        yo.sal = nuevaSal(); yo.hash = await hashear(nueva, yo.sal); guardar();
        return { ok: true };
      },
      async recuperar() { return { ok: false, error: "local" }; },
      alRecuperar() {},
      async ponerClave() { return { ok: false, error: "local" }; },

      // ---------- Equipo ----------
      async equipo() {
        if (!esDueno()) return { ok: false, error: "permiso" };
        const ahora_ = Date.now();
        return {
          ok: true,
          miembros: DB.cuentas.filter((c) => c.negocio === yo.negocio)
            .sort((a, b) => (a.rol === "dueno" ? -1 : b.rol === "dueno" ? 1 : 0))
            .map((c) => ({ id: c.email, rol: c.rol || "dueno", permisos: c.permisos || [], nombre: c.nombre || "", email: c.email, recurso: c.recurso || "", yo: c === yo })),
          invitaciones: invs().filter((i) => i.negocio === yo.negocio && !i.usada && i.vence > ahora_)
            .map((i) => ({ id: i.id, email: i.email, nombre: i.nombre, permisos: i.permisos, recurso: i.recurso || "", token: i.token, vence: new Date(i.vence).toISOString() })),
        };
      },
      async invitar({ email, nombre, permisos, recurso }) {
        if (!esDueno()) return { ok: false, error: "permiso" };
        const e = correo(email);
        if (!EMAIL_OK.test(e)) return { ok: false, error: "email-invalido" };
        if (DB.cuentas.some((c) => c.negocio === yo.negocio && c.email === e)) return { ok: false, error: "ya-en-equipo" };
        DB.invitaciones = invs().filter((i) => !(i.negocio === yo.negocio && i.email === e && !i.usada));
        const token = hex(crypto.getRandomValues(new Uint8Array(32)));
        DB.invitaciones.push({ id: nuevoId(), negocio: yo.negocio, email: e, nombre: String(nombre || "").trim().slice(0, 80), permisos: limpiarPermisos(permisos), recurso: String(recurso || "").slice(0, 40), token, creado: Date.now(), vence: Date.now() + VENCE_INVITACION, usada: null });
        guardar();
        return { ok: true, token };
      },
      async anularInvitacion(id) {
        if (!esDueno()) return { ok: false, error: "permiso" };
        DB.invitaciones = invs().filter((i) => !(i.id === id && i.negocio === yo.negocio && !i.usada));
        guardar();
        return { ok: true };
      },
      async cambiarPermisos(id, permisos) {
        const c = esDueno() && DB.cuentas.find((x) => x.email === id && x.negocio === yo.negocio && x.rol === "encargado");
        if (!c) return { ok: false, error: "permiso" };
        c.permisos = limpiarPermisos(permisos); guardar();
        return { ok: true, permisos: c.permisos };
      },
      async cambiarAgenda(id, recurso) {
        const c = esDueno() && DB.cuentas.find((x) => x.email === id && x.negocio === yo.negocio);
        if (!c) return { ok: false, error: "permiso" };
        c.recurso = String(recurso || "").slice(0, 40); guardar();
        return { ok: true, recurso: c.recurso };
      },
      async quitarMiembro(id) {
        const c = esDueno() && DB.cuentas.find((x) => x.email === id && x.negocio === yo.negocio && x.rol === "encargado");
        if (!c) return { ok: false, error: "permiso" };
        c.negocio = null; c.permisos = []; guardar(); // la cuenta sigue, pero sin negocio
        return { ok: true };
      },
      async verInvitacion(token) {
        const i = invs().find((x) => x.token === token);
        if (!i || !DB.negocios[i.negocio]) return { ok: false, error: "invitacion-no-existe" };
        return { ok: true, invitacion: { negocio: DB.negocios[i.negocio].nombre, email: i.email, nombre: i.nombre, permisos: i.permisos, valida: !!vigente(i) } };
      },
      async unirse({ token, nombre, email, clave }) {
        const i = invs().find((x) => x.token === token);
        if (!vigente(i)) return { ok: false, error: "invitacion-vencida" };
        if (correo(email) !== i.email) return { ok: false, error: "invitacion-otro-email" };
        if (DB.cuentas.some((c) => c.email === correo(email))) return { ok: false, error: "existe" };
        const sal = nuevaSal();
        const c = { email: correo(email), nombre, negocio: null, rol: "encargado", permisos: [], sal, hash: await hashear(clave, sal) };
        DB.cuentas.push(c);
        const r = unir(c, token);
        if (!r.ok) { guardar(); return r; }
        yo = c;
        return { ok: true, datos: datosDe(c) };
      },
      // "Tu página" en el modo de prueba: las fotos quedan dentro del navegador (achicadas: el lugar es poco)
      subirFoto(blob) {
        return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok({ ok: true, url: String(r.result) }); r.onerror = () => ok({ ok: false, error: "otro" }); r.readAsDataURL(blob); });
      },
      async borrarFoto() { return { ok: true }; },
      // ---------- Torneos (4/12): en este navegador (DB.torneos por negocio y DB.torneoParejas). El club de ejemplo
      // arranca con un torneo armado (torneos.js → ejemplo), que se corre al día de hoy mientras nadie lo toque.
      async torneos() {
        if (!yo) return { ok: false, error: "sesion" };
        const hoy = ahora().fecha;
        if (!DB.torneos || (!DB.torneoTocado && DB.torneoSemilla !== hoy)) {
          DB.torneos = {}; DB.torneoParejas = []; DB.torneoSemilla = hoy;
          if (DB.negocios.n1 && window.BookeaTorneos) {
            const e = window.BookeaTorneos.ejemplo(hoy);
            DB.torneos.n1 = [e.torneo];
            DB.torneoParejas = e.parejas.map((p, i) => ({ id: p.id, torneo: e.torneo.id, cat: p.cat, j1: p.j1, j2: p.j2, celular: `261 555 ${pad2(10 + i)}${pad2(i * 7 % 100)}`, origen: i % 3 ? "link" : "panel", creado: Date.now() + i }));
          }
          guardar();
        }
        const ts = DB.torneos[yo.negocio] || [], ids = new Set(ts.map((x) => x.id));
        return { ok: true, torneos: JSON.parse(JSON.stringify(ts)), parejas: (DB.torneoParejas || []).filter((p) => ids.has(p.torneo)).map((p) => ({ ...p })) };
      },
      async guardarTorneo(t) {
        if (!yo || !(yo.rol === "dueno" || (yo.permisos || []).includes("negocio"))) return { ok: false, error: "permiso" };
        DB.torneos = DB.torneos || {};
        const l = DB.torneos[yo.negocio] || (DB.torneos[yo.negocio] = []);
        if (l.some((x) => x.id !== t.id && x.link === t.link)) return { ok: false, error: "link-ocupado" };
        const x = JSON.parse(JSON.stringify(t)), i = l.findIndex((y) => y.id === x.id);
        if (i >= 0) l[i] = x; else l.unshift(x);
        DB.torneoTocado = true; guardar();
        return { ok: true, torneo: JSON.parse(JSON.stringify(x)) };
      },
      // ---------- Alumnos (clases, 21/12): en este navegador (DB.alumnos y DB.alumnoMovs por negocio). Como la base: los ve
      // quien tiene el permiso "clientes"; un profe con su propia agenda, solo los suyos.
      async alumnos() {
        if (!yo) return { ok: false, error: "sesion" };
        if (!verAlumnos()) return { ok: false, error: "permiso" };
        if (resembrarAlumnos()) guardar();
        const als = ((DB.alumnos || {})[yo.negocio] || []).filter(esMioAlumno), ids = new Set(als.map((a) => a.id));
        return { ok: true, alumnos: JSON.parse(JSON.stringify(als)), movs: JSON.parse(JSON.stringify(((DB.alumnoMovs || {})[yo.negocio] || []).filter((m) => ids.has(m.alumno)))) };
      },
      async guardarAlumno(a) {
        if (!yo) return { ok: false, error: "sesion" };
        const x = { id: a.id, recurso: a.recurso || "", nombre: String(a.nombre || "").trim(), celular: a.celular || "", nivel: a.nivel || "",
          horario: a.horario || [], nota: a.nota || "", activo: a.activo !== false, creado: a.creado || Date.now() };
        if (!verAlumnos() || !esMioAlumno(x)) return { ok: false, error: "permiso" };
        if (x.nombre.length < 2) return { ok: false, error: "invalido" };
        DB.alumnos = DB.alumnos || {};
        const l = DB.alumnos[yo.negocio] || (DB.alumnos[yo.negocio] = []), i = l.findIndex((y) => y.id === x.id);
        if (i >= 0 && !esMioAlumno(l[i])) return { ok: false, error: "permiso" };
        if (i >= 0) l[i] = x; else l.push(x);
        DB.alumnosTocado = true; guardar();
        return { ok: true, alumno: JSON.parse(JSON.stringify(x)) };
      },
      async borrarAlumno(id) {
        if (!yo) return { ok: false, error: "sesion" };
        const l = (DB.alumnos || {})[yo.negocio] || [], a = l.find((y) => y.id === id);
        if (!verAlumnos() || (a && !esMioAlumno(a))) return { ok: false, error: "permiso" };
        DB.alumnos[yo.negocio] = l.filter((y) => y.id !== id);
        DB.alumnoMovs[yo.negocio] = ((DB.alumnoMovs || {})[yo.negocio] || []).filter((m) => m.alumno !== id);
        DB.alumnosTocado = true; guardar();
        return { ok: true };
      },
      async guardarMov(m) {
        if (!yo) return { ok: false, error: "sesion" };
        const a = ((DB.alumnos || {})[yo.negocio] || []).find((y) => y.id === m.alumno);
        if (!verAlumnos() || !a || !esMioAlumno(a)) return { ok: false, error: "permiso" };
        const x = { id: m.id, alumno: m.alumno, tipo: m.tipo, fecha: m.fecha, hora: m.hora || "", clases: +m.clases || 0, monto: +m.monto || 0,
          medio: m.medio || "", estado: m.estado || "", nota: m.nota || "", creado: m.creado || Date.now() };
        if (x.tipo === "pago" ? x.estado || !(x.clases > 0 || x.monto > 0) : !x.estado || x.clases || x.monto || x.medio) return { ok: false, error: "invalido" };
        DB.alumnoMovs = DB.alumnoMovs || {};
        const l = DB.alumnoMovs[yo.negocio] || (DB.alumnoMovs[yo.negocio] = []), i = l.findIndex((y) => y.id === x.id);
        if (i >= 0) l[i] = x; else l.push(x);
        DB.alumnosTocado = true; guardar();
        return { ok: true, mov: { ...x } };
      },
      async borrarMov(id) {
        if (!yo) return { ok: false, error: "sesion" };
        const l = (DB.alumnoMovs || {})[yo.negocio] || [], m = l.find((y) => y.id === id), a = m && ((DB.alumnos || {})[yo.negocio] || []).find((y) => y.id === m.alumno);
        if (!verAlumnos() || (a && !esMioAlumno(a))) return { ok: false, error: "permiso" };
        DB.alumnoMovs[yo.negocio] = l.filter((y) => y.id !== id);
        DB.alumnosTocado = true; guardar();
        return { ok: true };
      },
      async borrarTorneo(id) {
        if (!yo) return { ok: false, error: "sesion" };
        DB.torneos[yo.negocio] = (DB.torneos[yo.negocio] || []).filter((x) => x.id !== id);
        DB.torneoParejas = (DB.torneoParejas || []).filter((p) => p.torneo !== id);
        DB.torneoTocado = true; guardar();
        return { ok: true };
      },
      async sumarPareja(torneo, cat, j1, j2, celular) {
        if (!yo) return { ok: false, error: "sesion" };
        const p = { id: nuevoId(), torneo, cat, j1, j2, celular: celular || "", origen: "panel", creado: Date.now() };
        (DB.torneoParejas = DB.torneoParejas || []).push(p);
        DB.torneoTocado = true; guardar();
        return { ok: true, pareja: { ...p } };
      },
      async quitarPareja(id) {
        DB.torneoParejas = (DB.torneoParejas || []).filter((p) => p.id !== id);
        DB.torneoTocado = true; guardar();
        return { ok: true };
      },
      async aceptarInvitacion(token) {
        const c = sinNegocio || yo;
        if (!c) return { ok: false, error: "sesion" };
        const r = unir(c, token);
        if (!r.ok) return r;
        yo = c; sinNegocio = null;
        return { ok: true, datos: datosDe(c) };
      },
    };
  };
  const store = NUBE ? window.BookeaNube.crear(CONFIG) : almacenLocal();
  // El motivo de un error, para mostrar: el mensaje y, si no lo conocemos, lo que dijo la base (para saber qué pasó)
  const motivo = (r) => esc(MENSAJES[r.error] || MENSAJES.otro) + ((r.error === "otro" || r.error === "falta-base") && r.detalle ? ` <small class="err-det">(${esc(String(r.detalle).slice(0, 160))})</small>` : "");

  const MENSAJES = {
    credenciales: "El email o la contraseña no coinciden.",
    "sin-confirmar": "Todavía no confirmaste tu email. Buscá el mail de Bookea (fijate también en spam) y tocá el link.",
    muchos: "Probaste muchas veces seguidas. Esperá unos minutos y volvé a intentar.",
    red: "No hay conexión. Revisá internet y probá de nuevo.",
    libreria: "No pudimos conectarnos con Bookea. Revisá internet y recargá la página.",
    "sin-negocio": "Tu cuenta no está en ningún negocio. Si te invitaron a un equipo, abrí el link que te mandaron.",
    cliente: "Esta cuenta es para reservar turnos: tus turnos están en Mis turnos, en la página de reservas (bookea.ar). ¿Tenés un negocio? Tocá “Crear cuenta” con este mismo email y tu misma contraseña, y lo sumamos a esta cuenta.",
    "existe-clave": "Ya tenés una cuenta de Bookea con ese email (por ejemplo, la de reservar turnos). Escribí la misma contraseña de esa cuenta y sumamos tu negocio. Si no la recordás, pedí una nueva desde “¿Te olvidaste la contraseña?”.",
    permiso: "No tenés permiso para hacer eso. Si lo necesitás, pedíselo al dueño del negocio.",
    "sin-fotos": "Todavía no se pueden guardar fotos: falta un paso de configuración en Bookea.",
    "ya-en-equipo": "Esa persona ya está en tu equipo.",
    "ya-en-negocio": "Esa cuenta ya está en un negocio. Usá otro email.",
    "invitacion-vencida": "Este link ya se usó o venció. Pedile al dueño del negocio uno nuevo.",
    "invitacion-no-existe": "Este link no es válido. Revisá que esté completo o pedile al dueño del negocio uno nuevo.",
    "invitacion-otro-email": "Ese no es el email al que te invitaron.",
    existe: "Ya hay una cuenta con ese email. Ingresá con él o pedí una contraseña nueva.",
    "clave-debil": "Esa contraseña es muy fácil de adivinar. Probá con una más larga, con letras y números.",
    "email-invalido": "Ese email no parece válido. Revisalo.",
    "sin-permiso": "Solo el equipo de Bookea puede hacer eso.",
    "email-no-autorizado": "Por ahora Bookea no puede mandar mails a esa dirección. Probá con otro email o volvé a intentar en unos días.",
    sesion: "Tu sesión venció. Volvé a ingresar.",
    otro: "Algo salió mal. Probá de nuevo en un rato.",
    "falta-base": "Falta actualizar la base de Bookea: hay que correr de nuevo esquema.sql en Supabase.",
    "no-existe": "Ese negocio ya no está en Bookea.",
    "mp-sin-configurar": "Todavía no se puede conectar Mercado Pago: falta un paso de configuración en Bookea.",
    "mp-no-anda": "No pudimos hablar con Mercado Pago. Probá de nuevo en un rato.",
    "mp-ocupado": "Hay un cliente pagando una seña (o una seña por devolver). Probá de nuevo en unos minutos.",
    "link-ocupado": "Ya tenés otro torneo con ese link.",
    invalido: "Hay un dato mal cargado. Revisalo y probá de nuevo.",
  };
  const ocupado = (btn, si, txt) => {
    if (si) { btn.dataset.txt = btn.textContent; btn.textContent = txt; btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
    else { if (btn.dataset.txt) btn.textContent = btn.dataset.txt; btn.disabled = false; btn.removeAttribute("aria-busy"); }
  };

  // ---------- Sesión ----------
  let YO = null, NEG = null, RES = null;
  // Un negocio recién creado en la base llega sin ajustes: se completan con los de un negocio nuevo
  const completarNegocio = (n) => {
    const base = negocioNuevo(n.id, n.nombre || "Mi negocio", n.rubro || "", n.slug);
    // un negocio de servicios de antes (sin lista de servicios): un solo servicio con lo que ya tenía, así no cambia nada
    // de lo que reservan sus clientes hasta que cargue los suyos
    if (esServicio(n) && Array.isArray(n.recursos) && n.recursos.length && !(Array.isArray(n.servicios) && n.servicios.length)) {
      const precio = Array.isArray(n.franjas) && n.franjas[0] ? +n.franjas[0].precio || 0 : 0;
      n.servicios = [{ id: "s1", nombre: "Turno", min: +n.duracion || 30, precio }];
    }
    for (const k of Object.keys(base)) if (n[k] === undefined || n[k] === null) n[k] = base[k];
    if (!Array.isArray(n.recursos) || !n.recursos.length) n.recursos = base.recursos;
    if (!Array.isArray(n.horario) || n.horario.length !== 7) n.horario = base.horario;
    if (!Array.isArray(n.franjas)) n.franjas = base.franjas;
    return n;
  };

  // Guardado: cada cambio se manda en orden, uno detrás del otro
  let cola = Promise.resolve({ ok: true }), reintento = null;
  const sincronizar = () => (cola = cola.then(async () => {
    if (!NEG) return { ok: true };
    let r;
    try { r = await store.guardar(NEG, RES); } catch { r = { ok: false, error: "red" }; }
    if (!r.ok) avisarError(r);
    else if (reintento) { clearTimeout(reintento); reintento = null; }
    return r;
  }));
  const tocar = () => { sincronizar(); };
  const avisarError = (r) => {
    if (r.error === "slug") return; // lo muestra Mi negocio, al lado del campo
    if (r.error === "ocupado") { aviso("Ese horario ya lo ocupó otra reserva, quizás desde otro dispositivo. Actualizamos la agenda."); actualizar(true); return; }
    if (r.error === "sesion") { aviso(MENSAJES.sesion); salir({ vencida: true }); return; }
    // la base no dejó guardar (le sacaron un permiso mientras tenía el panel abierto): se vuelve a lo que hay en la base
    if (r.error === "permiso") { aviso(MENSAJES.permiso); actualizar(true); return; }
    if (r.error === "invalido") { aviso("Ese dato no se pudo guardar: revisá que no sea demasiado largo."); return; }
    aviso(r.error === "red" ? "No se pudo guardar: parece que no hay conexión. Lo volvemos a intentar solo." : "No se pudo guardar el último cambio. Lo volvemos a intentar.");
    clearTimeout(reintento); reintento = setTimeout(() => { reintento = null; sincronizar(); }, 8000);
  };
  window.addEventListener("online", () => { if (NEG) sincronizar(); });

  // Trae lo último de la base (por si se cargó algo desde otro celular o computadora)
  const hayEdicion = () => { const a = document.activeElement; return !!(a && a.closest && a.closest("#vista") && a.matches("input, textarea, select")); };
  const actualizar = async (forzar = false) => {
    if (store.modo !== "nube" || !NEG) return;
    const g = await sincronizar();
    if (!g.ok && !forzar) return; // primero tiene que quedar guardado lo de este dispositivo
    if (!forzar && (dlg.open || hayEdicion())) return;
    const r = await store.recargar();
    if (!r.ok || !NEG) {
      if (r.error === "sesion") { aviso(MENSAJES.sesion); salir({ vencida: true }); }
      if (r.error === "sin-negocio") { await salir({ vencida: true }); aviso("Ya no estás en el equipo de este negocio."); }
      return;
    }
    for (const k of Object.keys(NEG)) delete NEG[k];
    Object.assign(NEG, completarNegocio(r.datos.negocio));
    RES.splice(0, RES.length, ...r.datos.reservas);
    const antes = JSON.stringify([YO.rol, YO.permisos, YO.recurso || ""]);
    YO.rol = r.datos.cuenta.rol; YO.permisos = r.datos.cuenta.permisos || []; YO.recurso = r.datos.cuenta.recurso || "";
    const cambiaron = antes !== JSON.stringify([YO.rol, YO.permisos, YO.recurso]);
    pintarLado(); pintarMenu();
    if (!puedeVer(vistaActual)) { cerrarDlg(); ir(primeraVista()); aviso("Cambiaron tus permisos en este negocio."); return; }
    if (cambiaron && !hayEdicion()) { cerrarDlg(); refrescar(); aviso("Cambiaron tus permisos en este negocio."); return; }
    if (["agenda", "finanzas", "clientes"].includes(vistaActual) && !hayEdicion()) refrescar();
  };
  // En el modo de prueba también: así, si el dueño cambia permisos en otra pestaña, se ve al volver
  document.addEventListener("visibilitychange", () => { if (store.modo === "local" && document.visibilityState === "visible" && NEG) recargarLocal(); });
  const recargarLocal = async () => {
    try { DB = JSON.parse(local.get(CLAVE)) || DB; } catch { /* queda lo que había */ }
    if (completarCuentas(DB)) guardar();
    if (!YO) return;
    const c = DB.cuentas.find((x) => x.email === YO.email);
    if (!c || !c.negocio || !DB.negocios[c.negocio]) { await salir({ vencida: true }); aviso("Ya no estás en el equipo de este negocio."); return; }
    const antes = JSON.stringify([YO.rol, YO.permisos, YO.recurso || ""]);
    YO.rol = c.rol; YO.permisos = c.permisos || []; YO.recurso = c.recurso || "";
    if (antes === JSON.stringify([YO.rol, YO.permisos, YO.recurso])) return;
    if (agendaPropia()) { RES.splice(0, RES.length, ...(DB.reservas[c.negocio] || []).filter((r) => r.recurso === YO.recurso)); }
    pintarMenu();
    if (!puedeVer(vistaActual)) ir(primeraVista()); else if (!hayEdicion()) refrescar();
    aviso("Cambiaron tus permisos en este negocio.");
  };
  if (NUBE) {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") actualizar(); });
    setInterval(() => { if (document.visibilityState === "visible") actualizar(); }, 60000);
  }

  const entrar = (datos, vistaInicial) => {
    YO = datos.cuenta; NEG = completarNegocio(datos.negocio); RES = datos.reservas;
    if (!YO.rol) YO.rol = "dueno";
    if (!Array.isArray(YO.permisos)) YO.permisos = [];
    $("#entrada").hidden = true; $("#cargando").hidden = true; $("#panel").hidden = false;
    pintarLado(); pintarMenu(); pasarAClases(document.body);
    MPE = null; mpEsperando = false; mpConfirmar = false; MPP = null; mppEsperando = false; mppConfirmar = false;
    // Volvió de Mercado Pago en esta misma pestaña (el navegador no dejó abrir otra): a Mi negocio, con lo que pasó
    const mp = MP_AL_ENTRAR; MP_AL_ENTRAR = null;
    ir(primeraVista(mp && agendaPropia() ? "cuenta" : mp && puedeVer("negocio") ? "negocio" : vistaInicial || "agenda"), { foco: false });
    if (mp) setTimeout(() => aviso(MP_VUELTA[mp]), 400);
    if (store.modo === "nube") sincronizar(); // un negocio nuevo guarda acá sus ajustes iniciales
  };
  const salir = async (opc) => {
    const vencida = !!(opc && opc.vencida === true);
    sesion.del(CLAVE_SES); sesion.del(CLAVE_VISTA);
    YO = NEG = RES = null; ESPERA = null;
    $("#ir-solicitudes").hidden = true;
    await store.salir();
    mostrarEntrada();
    if (!vencida) aviso("Cerraste sesión.");
  };
  const FORMS = { ingresar: "#f-ingresar", registro: "#f-registro", olvido: "#f-olvido", nueva: "#f-nueva", espera: "#f-espera", unirse: "#f-unirse" };
  const FOCO = { ingresar: "#i-email", registro: "#r-nombre", olvido: "#o-email", nueva: "#nc-clave", espera: "#es-volver", unirse: "#u-nombre" };
  const mostrarEntrada = (cual = "ingresar") => {
    $("#panel").hidden = true; $("#cargando").hidden = true; $("#entrada").hidden = false;
    for (const [k, sel] of Object.entries(FORMS)) $(sel).hidden = k !== cual;
    const f = $(FOCO[cual]);
    f && f.focus({ preventScroll: true });
  };
  // ---------- Aprobación: un negocio nuevo espera a que el equipo de Bookea lo apruebe ----------
  // Devuelve true si entró al panel. El equipo de Bookea entra siempre (para poder aprobar).
  let ESPERA = null;
  const pasar = (datos, vista, alEntrar) => {
    const n = datos.negocio || {};
    if (store.modo === "nube" && n.estado && n.estado !== "aprobado" && !datos.cuenta.admin) { mostrarEspera(datos); return false; }
    entrar(datos, vista);
    if (alEntrar) alEntrar();
    if (YO.admin) avisarSolicitudes();
    return true;
  };
  const mostrarEspera = (datos) => {
    ESPERA = datos;
    const n = datos.negocio, rech = n.estado === "rechazado";
    $("#t-espera").textContent = rech ? "Tu solicitud no fue aprobada" : "Tu negocio está en revisión";
    $("#es-texto").textContent = rech
      ? `Por ahora ${n.nombre} no puede usar el panel de Bookea. Si creés que es un error, contactá al equipo de Bookea.`
      : `Recibimos la solicitud de ${n.nombre}. El equipo de Bookea la revisa y, cuando esté aprobada, vas a poder entrar al panel con tu email y tu contraseña.`;
    $("#es-volver").hidden = rech;
    $("#es-msg").textContent = "";
    mostrarEntrada("espera");
  };
  $("#es-volver").addEventListener("click", async (e) => {
    const btn = e.currentTarget, msg = $("#es-msg");
    ocupado(btn, true, "Fijándome…");
    const r = await store.recargar();
    ocupado(btn, false);
    if (!r.ok) { msg.className = "form__msg err"; msg.textContent = MENSAJES[r.error] || MENSAJES.otro; return; }
    if (pasar(r.datos, "negocio", saludar)) return;
    msg.className = "form__msg"; msg.textContent = "Todavía está en revisión. Probá de nuevo más tarde.";
  });
  $("#es-salir").addEventListener("click", async () => { ESPERA = null; await store.salir(); mostrarEntrada(); });

  // Equipo de Bookea: cuántas solicitudes esperan respuesta
  const avisarSolicitudes = async () => {
    if (!YO || !YO.admin || !store.solicitudes) return;
    const r = await store.solicitudes();
    if (!r.ok || !YO) return;
    const n = r.lista.filter((x) => x.estado === "pendiente").length;
    $("#ir-solicitudes").hidden = false;
    $("#sol-n").hidden = !n; $("#sol-n").textContent = n;
    if (n) aviso(n === 1 ? "Hay 1 negocio nuevo esperando tu aprobación." : `Hay ${n} negocios nuevos esperando tu aprobación.`);
    if (NEG && NEG.estado !== "aprobado") aviso("Tu propio negocio también está pendiente: aprobalo en Solicitudes para poder guardar.");
  };
  $("#ir-solicitudes").addEventListener("click", async () => { if (await dejarNegocio("solicitudes")) ir("solicitudes"); });

  const pintarLado = () => {
    $("#lado-neg").textContent = NEG.nombre;
    $("#lado-det").textContent = [NEG.rubro, NEG.ciudad].filter(Boolean).join(" · ") || "Completá los datos en Mi negocio";
    $("#lado-mono").innerHTML = fotoPerfil(NEG.foto) ? `<img src="${fotoPerfil(NEG.foto)}" alt="" />` : esc(iniciales(NEG.nombre));
    $("#lado-av").textContent = iniciales(YO.nombre || YO.email).slice(0, 1);
    $("#lado-user").innerHTML = `<b>${esc(YO.nombre || "Tu cuenta")}</b>${esc(YO.email)}`;
  };

  // ---------- Aviso ----------
  let avisoT;
  // Con deshacer, el aviso lleva el botón "Deshacer" y una barra que se acorta mientras se puede (13 · deshacer). Nunca
  // para cancelar un turno: eso manda mails y devuelve señas.
  const AVISO_MS = 3200, DESHACER_MS = 6000;
  let avisoDeshacer = null;
  const aviso = (txt, deshacer) => {
    const a = $("#aviso"), dura = deshacer ? DESHACER_MS : AVISO_MS, yaSeVe = a.classList.contains("is-on");
    a.innerHTML = tilde() + `<span>${esc(txt)}</span>` + (deshacer ? `<button type="button" class="aviso__deshacer">Deshacer</button><i class="aviso__barra" aria-hidden="true"></i>` : "");
    a.style.setProperty("--dura", `${dura}ms`);
    a.classList.toggle("con-deshacer", !!deshacer);
    avisoDeshacer = deshacer || null;
    a.classList.add("is-on");
    if (yaSeVe) Mov.anima(a, [{ scale: "0.96" }, { scale: "1" }], { duration: Mov.t("ui"), tipo: "aviso" });
    clearTimeout(avisoT); avisoT = setTimeout(() => { a.classList.remove("is-on", "con-deshacer"); avisoDeshacer = null; }, dura);
  };
  $("#aviso").addEventListener("click", (e) => {
    if (!e.target.closest(".aviso__deshacer") || !avisoDeshacer) return;
    const f = avisoDeshacer; avisoDeshacer = null; clearTimeout(avisoT);
    $("#aviso").classList.remove("con-deshacer");
    f();
  });

  // ---------- Bienvenida al iniciar sesión ----------
  // Como la carga del sitio: la B se arma sobre fondo noche, saluda y la persiana sube mostrando el panel.
  // Dura menos de 3 segundos y se saltea con un toque o una tecla.
  const B_SVG = `<svg class="bienv__b" viewBox="0 0 1000 1000"><defs><mask id="bv-panzas" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
    <path d="M391,180 H520 A175,175 0 0 1 520,530 H391 Z" fill="#fff"/><path d="M391,426 H545 A197,197 0 0 1 545,820 H391 Z" fill="#fff"/>
    <path d="M391,284 H520 A71,71 0 0 1 520,426 H391 Z" fill="#000"/><path d="M391,530 H545 A93,93 0 0 1 545,716 H391 Z" fill="#000"/></mask></defs>
    <g transform="translate(8,0)"><g mask="url(#bv-panzas)"><polygon class="sp-verde" points="0,0 1000,0 1000,553.38 0,377.06" fill="#1fa08c"/>
    <polygon class="sp-naranja" points="0,377.06 1000,553.38 1000,1000 0,1000" fill="#e4572e"/></g>
    <rect class="sp-asta" x="255" y="180" width="136" height="640" fill="#f5ecd7"/></g></svg>`;
  const bienvenida = (hola, sub, despues) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const v = document.createElement("div");
    v.className = "bienv"; v.setAttribute("aria-hidden", "true");
    v.innerHTML = `<div class="bienv__in">${B_SVG}<p class="bienv__hola">${esc(hola)}</p><p class="bienv__sub">${esc(sub)}</p></div>`;
    document.body.append(v);
    // lectores de pantalla: el saludo se anuncia sin mostrar el aviso
    $("#aviso").textContent = `${hola} ${sub}`;
    let fuera = false;
    const irse = () => {
      if (fuera) return;
      fuera = true;
      document.removeEventListener("keydown", irse);
      v.classList.add("is-out");
      const p = $("#panel");
      if (!reduce) { p.classList.add("is-llega"); setTimeout(() => p.classList.remove("is-llega"), 1400); }
      setTimeout(() => { v.remove(); despues && despues(); }, reduce ? 320 : 800);
    };
    const t = setTimeout(irse, reduce ? 900 : 1900);
    v.addEventListener("click", () => { clearTimeout(t); irse(); });
    document.addEventListener("keydown", irse);
  };

  // ---------- Entrada: ingresar ----------
  let fallos = 0, bloqueadoHasta = 0;
  $$("[data-ver]").forEach((b) => { b.innerHTML = Mov.OJO; b.addEventListener("click", () => Mov.verClave(b, document.getElementById(b.dataset.ver))); });
  $$("[data-ir]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.ir === "olvido") { $("#o-email").value = $("#i-email").value.trim(); $("#o-msg").textContent = ""; }
    mostrarEntrada(b.dataset.ir);
  }));
  const saludar = () => { const p = primerNombre(YO.nombre); bienvenida(p ? `Hola, ${p}.` : "Hola.", NEG.nombre); };
  $("#f-ingresar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#i-msg"), btn = $('button[type="submit"]', e.target);
    const email = correo($("#i-email").value), c = $("#i-clave").value;
    msg.className = "form__msg err";
    if (Date.now() < bloqueadoHasta) { msg.textContent = `Probaste muchas veces. Esperá ${Math.ceil((bloqueadoHasta - Date.now()) / 1000)} segundos.`; return; }
    if (!email || !c) { msg.textContent = "Escribí tu email y tu contraseña."; return; }
    ocupado(btn, true, "Entrando…");
    const r = await store.ingresar(email, c);
    ocupado(btn, false);
    if (!r.ok) {
      if (r.error === "credenciales") {
        fallos++;
        if (fallos >= 5) { bloqueadoHasta = Date.now() + 30000; fallos = 0; msg.textContent = "Probaste muchas veces. Esperá 30 segundos."; }
        else msg.textContent = MENSAJES.credenciales;
        $("#i-clave").select();
      } else msg.textContent = MENSAJES[r.error] || MENSAJES.otro;
      return;
    }
    fallos = 0; msg.textContent = ""; $("#i-clave").value = "";
    pasar(r.datos, "agenda", saludar);
  });
  // Antes de entrar: si la cuenta no tiene negocio y vino con el link de una invitación, la acepta
  const ingresarOriginal = store.ingresar.bind(store);
  store.ingresar = async (email, clave) => {
    const r = await ingresarOriginal(email, clave);
    if (r.ok || r.error !== "sin-negocio" || !INVITACION || !store.aceptarInvitacion) return r;
    const r2 = await store.aceptarInvitacion(INVITACION);
    if (r2.ok) sacarInvitacionDeLaDireccion();
    return r2;
  };

  // ---------- Entrada: me olvidé la contraseña (solo con la base) ----------
  $("#f-olvido").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#o-msg"), btn = $('button[type="submit"]', e.target), email = correo($("#o-email").value);
    msg.textContent = "";
    if (!marcar($("#o-email"), "o-email-err", !EMAIL_OK.test(email))) return;
    ocupado(btn, true, "Mandando…");
    const r = await store.recuperar(email);
    ocupado(btn, false);
    if (!r.ok) { msg.className = "form__msg err"; msg.textContent = MENSAJES[r.error] || MENSAJES.otro; return; }
    msg.className = "form__msg ok";
    msg.textContent = `Listo. Si ${email} tiene una cuenta, te llega un mail con el link para elegir la contraseña nueva. Fijate también en spam.`;
  });
  $("#f-nueva").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#nc-msg"), btn = $('button[type="submit"]', e.target), n = $("#nc-clave").value, n2 = $("#nc-clave2").value;
    msg.textContent = "";
    const ok = [
      marcar($("#nc-clave"), "nc-clave-err", n.length < 8 ? "Usá al menos 8 caracteres." : false),
      marcar($("#nc-clave2"), "nc-clave2-err", n2 !== n || !n2),
    ];
    if (ok.includes(false)) return;
    ocupado(btn, true, "Guardando…");
    const r = await store.ponerClave(n);
    ocupado(btn, false);
    if (!r.ok) {
      if (r.error === "clave-debil") { marcar($("#nc-clave"), "nc-clave-err", MENSAJES["clave-debil"]); return; }
      msg.textContent = r.error === "sesion" ? "El link venció. Pedí uno nuevo desde “¿Te olvidaste la contraseña?”." : MENSAJES[r.error] || MENSAJES.otro;
      return;
    }
    e.target.reset();
    if (pasar(r.datos, "agenda")) aviso("Listo, ya tenés tu contraseña nueva.");
  });
  store.alRecuperar(() => { $("#nc-email").value = (YO && YO.email) || ""; mostrarEntrada("nueva"); });

  // ---------- Entrada: crear cuenta ----------
  const marcar = (input, errId, texto) => {
    const err = document.getElementById(errId);
    if (texto) { if (texto !== true) err.textContent = texto; err.hidden = false; input.classList.add("is-invalid"); input.setAttribute("aria-invalid", "true"); }
    else { err.hidden = true; input.classList.remove("is-invalid"); input.removeAttribute("aria-invalid"); }
    return !texto;
  };
  const slugDe = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24) || "minegocio";
  // Las dos direcciones del negocio (pedido del dueño, 21/11): bookea.ar/nombre es su página y bookea.ar/nombre/reservar,
  // sus turnos (ver 404.html). Desde el panel se abren con ?pagina= y ?lugar=, que andan en cualquier lado.
  // Estos nombres son de páginas de Bookea: ningún negocio los puede usar.
  const linkPagina = (slug) => "./?lugar=" + encodeURIComponent(slug);
  const linkWeb = (slug) => "./?pagina=" + encodeURIComponent(slug);
  const LINKS_DE_BOOKEA = ["admin", "index", "privacidad", "reservar", "assets", "marca"];
  const negocioNuevo = (id, nombre, rubro, slugDado) => {
    let slug = slugDado || slugDe(nombre), k = 2;
    const usados = new Set(!slugDado && DB ? Object.values(DB.negocios).map((n) => n.slug) : []);
    while (usados.has(slug)) slug = slugDe(nombre) + k++;
    const neg = {
      id, nombre, rubro, ciudad: "", direccion: "", whatsapp: "", slug, foto: "", descripcion: "", mapa: "", recursos: [], duracion: 60,
      horario: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ abre: "09:00", cierra: "21:00", cerrado: d === 0 })),
      franjas: [{ desde: "09:00", hasta: "18:00", precio: 10000 }, { desde: "18:00", hasta: "21:00", precio: 12000 }],
      senaPct: 30, cancelarHoras: 12, devolverSena: true,
    };
    neg.recursos = [{ id: "r1", nombre: `${unidad(neg)} 1`, detalle: "" }];
    // servicios: arranca con los de su rubro (los cambia en Mi negocio); el turno más corto es la duración del negocio
    if (esServicio(neg)) { neg.servicios = SERVICIOS_DE(rubro); neg.duracion = Math.min(...neg.servicios.map((x) => x.min)); neg.recursos[0].servicios = []; }
    return neg;
  };
  $("#f-registro").addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = (id) => document.getElementById(id), btn = $('button[type="submit"]', e.target), msg = $("#r-msg");
    const nombre = v("r-nombre").value.trim(), negocio = v("r-negocio").value.trim(), rubro = v("r-rubro").value.trim();
    const email = correo(v("r-email").value), clave = v("r-clave").value, clave2 = v("r-clave2").value;
    msg.textContent = "";
    const checks = [
      marcar(v("r-nombre"), "r-nombre-err", !nombre),
      marcar(v("r-negocio"), "r-negocio-err", !negocio),
      marcar(v("r-rubro"), "r-rubro-err", !rubro),
      marcar(v("r-email"), "r-email-err", !EMAIL_OK.test(email) ? "Escribí un email válido, por ejemplo nombre@gmail.com." : false),
      marcar(v("r-clave"), "r-clave-err", clave.length < 8 ? "Usá al menos 8 caracteres." : false),
      marcar(v("r-clave2"), "r-clave2-err", clave2 !== clave || !clave2),
    ];
    if (checks.includes(false)) { const p = $(".is-invalid", e.target); p && p.focus(); return; }
    ocupado(btn, true, "Creando tu cuenta…");
    const r = await store.registrar({ nombre, negocio, rubro, email, clave });
    ocupado(btn, false);
    if (!r.ok) {
      if (r.error === "existe" || r.error === "existe-clave" || r.error === "email-invalido" || r.error === "email-no-autorizado") { marcar(v("r-email"), "r-email-err", MENSAJES[r.error]); v("r-email").focus(); return; }
      if (r.error === "clave-debil") { marcar(v("r-clave"), "r-clave-err", MENSAJES["clave-debil"]); v("r-clave").focus(); return; }
      msg.textContent = MENSAJES[r.error] || MENSAJES.otro;
      return;
    }
    e.target.reset();
    if (r.confirmar) {
      // la base pide confirmar el email antes de entrar
      mostrarEntrada("ingresar");
      $("#i-email").value = email;
      const m = $("#i-msg"); m.className = "form__msg ok";
      m.textContent = store.modo === "nube"
        ? `Te mandamos un mail a ${email}. Abrilo y tocá el link para confirmar tu email. Después, el equipo de Bookea revisa tu negocio y, cuando esté aprobado, entrás acá con tu email y tu contraseña.`
        : `Te mandamos un mail a ${email}. Abrilo y tocá el link para activar la cuenta; después entrás acá con tu email y tu contraseña.`;
      return;
    }
    const p = primerNombre(nombre);
    pasar(r.datos, "negocio", () => bienvenida(p ? `Hola, ${p}.` : "Hola.", "Tu cuenta está lista.", () => aviso("Completá los datos de tu negocio.")));
  });

  // ---------- Navegación del panel ----------
  const VISTAS = {};
  let vistaActual = "agenda";
  // ¿Puede hacer "p"? El dueño, todo.
  const puede = (p) => !!YO && (YO.rol === "dueno" || (YO.permisos || []).includes(p));
  const esDueno = () => !!YO && YO.rol === "dueno";
  const VISTA_PERMISO = { agenda: "agenda", finanzas: "finanzas", clientes: "clientes", alumnos: "clientes", negocio: "negocio", torneos: "negocio" };
  const puedeVer = (v) => {
    if (v === "cuenta") return true;
    if (v === "equipo") return esDueno();
    if (v === "solicitudes") return !!(YO && YO.admin);
    if (v === "paginade") return !!(YO && YO.admin && PAGINA_DE);
    // la página web del negocio la arma solo el equipo de Bookea (pedido del dueño, 25/11: "la voy a vender como un servicio")
    if (v === "pagina") return false;
    // torneos (4/12): los clubes (no los negocios de servicios), con el permiso de cambiar el negocio
    if (v === "torneos") return !!NEG && !esServicio(NEG) && puede("negocio");
    // alumnos (21/12): los profes y las academias de clases, con el permiso de ver los clientes
    if (v === "alumnos") return !!NEG && esClases(NEG) && puede("clientes");
    return puede(VISTA_PERMISO[v]);
  };
  const primeraVista = (pref) => [pref, "agenda", "clientes", "finanzas", "negocio", "cuenta"].find((v) => v && VISTAS[v] && puedeVer(v));
  const pintarMenu = () => {
    $$(".menu__i").forEach((b) => (b.hidden = !puedeVer(b.dataset.vista)));
    // "Ver tu página de reservas" sirve a todos; "Solicitudes", solo al equipo de Bookea (lo maneja avisarSolicitudes)
  };
  // Si se sale de Mi negocio con cambios sin guardar, primero se guardan; si hay un dato mal cargado, se queda ahí
  let salirNegocio = null;
  const dejarNegocio = async (v) => !(salirNegocio && ["negocio", "pagina", "paginade"].includes(vistaActual) && v !== vistaActual) || (await salirNegocio());
  // 09 · Al cambiar de pestaña, la vista nueva entra del lado hacia el que se fue en el menú (pedido del dueño, 2/1: la
  // opción 3 de los videos). En la compu el menú es vertical: la pestaña de más abajo sube desde abajo y la de más arriba
  // baja. En el celular la barra es horizontal: entra de la derecha o de la izquierda, un poco más lejos. Solo cuando
  // cambia la pestaña (no al volver a dibujar la misma) y nunca con "reducir movimiento" (Mov.anima ya lo respeta).
  const PASO_VISTA = { y: 28, x: 36 }; // px que recorre la vista nueva: compu (menú vertical) y celular (barra de abajo)
  const entrarVista = (de, a) => {
    const bs = $$(".menu__i[data-vista]").filter((b) => b.getClientRects().length);
    const i = bs.findIndex((b) => b.dataset.vista === a), j = bs.findIndex((b) => b.dataset.vista === de);
    if (i < 0 || j < 0 || i === j || $("#panel").classList.contains("is-llega")) return; // recién entrando: ya llega en escalera
    const eje = bs.length > 1 && Math.abs(bs[0].getBoundingClientRect().top - bs[1].getBoundingClientRect().top) < 4 ? "x" : "y";
    const v = $("#vista");
    const desde = (eje === "x" ? "translateX(" : "translateY(") + Math.sign(i - j) * PASO_VISTA[eje] + "px)";
    const an = Mov.anima(v, [{ opacity: 0, transform: desde }, { opacity: 1, transform: "none" }], { tipo: "vista" });
    if (!an) return;
    // Mientras se mueve, lo que va fijo en la pantalla ("Se guarda solo" en el celular) se esconde: si no, viajaría con la vista
    v.classList.add("vista-entra");
    const fin = () => { if (!v.getAnimations().some((x) => x !== an && x.playState === "running")) v.classList.remove("vista-entra"); };
    an.finished.then(fin, fin);
  };
  const ir = (v, { foco = true } = {}) => {
    if (!VISTAS[v] || !puedeVer(v)) v = primeraVista();
    const antes = vistaActual, habia = $("#vista").childElementCount > 0;
    vistaActual = v;
    salirNegocio = null;
    $$(".menu__i").forEach((b) => (b.dataset.vista === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
    VISTAS[v]();
    if (habia && antes !== v) entrarVista(antes, v);
    if (foco) { window.scrollTo(0, 0); $("#vista").focus({ preventScroll: true }); }
  };
  $$(".menu__i").forEach((b) => b.addEventListener("click", async () => { if (await dejarNegocio(b.dataset.vista)) ir(b.dataset.vista); }));
  // Compu: al elegir una sección con el mouse, la barra desplegada se cierra enseguida (si no, tapaba los botones de la
  // izquierda de la vista nueva mientras el cursor seguía arriba). Se vuelve a abrir al sacar el cursor y volver a entrar.
  const lado = $(".lado");
  $(".menu").addEventListener("click", (e) => { if (e.detail > 0 && e.target.closest(".menu__i")) lado.classList.add("is-cerrada"); });
  lado.addEventListener("mouseleave", () => lado.classList.remove("is-cerrada"));
  $("#salir").addEventListener("click", async () => { await dejarNegocio(""); salir(); }); // intenta guardar lo pendiente, pero Salir nunca se traba

  // 05 · La acción clave (naranja) se acerca al mouse; 06 · los bloques noche se iluminan donde está el mouse
  Mov.iman(".pa .btn--naranja");
  Mov.foco(":is(.card.fz-cob, .kpis, .card.cu-yo, .card.eq-guia, .prox1, .card.tor-dest, .card.tor-sigue, .card.alu-hoy)");
  Mov.formatos({ plata });

  // ---------- Un negocio de clases dice "clase", no "turno" ----------
  // Pedido del dueño (30/12): "para los profesores son clases, no turnos". Los textos del panel son los mismos para todos
  // los negocios; en uno de clases (esClases) pasan por esta tabla al aparecer en pantalla: el texto, aria-label,
  // placeholder y title. En dos pasos, para que el género quede bien: primero "turno" y lo que va después ("turno pagado"
  // → "clase pagada"), después lo que va antes ("el próximo clase" → "la próxima clase"). Las canchas y los negocios de
  // servicios no cambian. Un texto nuevo con "turno" pasa solo; si lleva otra palabra que cambia con el género, sumarla
  // en DESPUES o en ANTES. Lo que escribió una persona (un nombre, una nota) también pasa, si dice "turno".
  // 1) "turno" y lo que va después (eso cambia con el género y no siempre está pegado)
  const DESPUES = [
    ["turno es tan alto", "clase es tan alta"], ["turno tan alto", "clase tan alta"], ["turno más corto", "clase más corta"],
    ["turno fijo cargado", "clase fija cargada"], ["turnos jugados", "clases tomadas"], ["turno jugado", "clase tomada"],
    ["turno tuyo", "clase tuya"], ["turnos viejos", "clases viejas"], ["turnos fijos", "clases fijas"], ["turno fijo", "clase fija"],
    ["turno nuevo", "clase nueva"], ["ves los de todos", "ves las de todos"], ["ve los de todos", "ve las de todos"],
    ["próximo:", "próxima:"], // "5 turnos jugados · próximo: Lun 4/1"
  ].map(([de, a]) => [new RegExp(`(?<!\\p{L})[${de[0]}${de[0].toUpperCase()}]${de.slice(1)}(?!\\p{L})`, "gu"), a]);
  const TURNO_DE_CARGADO = /(?<!\p{L})([tT])urno de (.+?) cargado(?!\p{L})/gu; // "Turno de Fer cargado." → "Clase de Fer cargada."
  const TURNO_ADO = /(?<!\p{L})([tT])urno(s?) (\p{L}+?)([ai])do(s?)(?!\p{L})/gu; // "turnos pagados" → "clases pagadas"
  const TURNO = /(?<!\p{L})([tT])urno(s?)(?!\p{L})/gu;
  // 2) lo que va antes: "el próximo clase" → "la próxima clase", "todos los clases" → "todas las clases"
  const ANTES = { el: "la", del: "de la", al: "a la", los: "las", un: "una", este: "esta", ese: "esa", estos: "estas", esos: "esas",
    otro: "otra", otros: "otras", "ningún": "ninguna", "cuántos": "cuántas", todos: "todas", "próximo": "próxima", "próximos": "próximas",
    "último": "última", "últimos": "últimas", primer: "primera", nuevo: "nueva", mismo: "misma" };
  const YA_FEM = ["la", "las", "una", "esta", "esa", "estas", "esas", "otra", "otras", "ninguna", "cuántas", "todas", "próxima", "próximas", "última", "últimas", "primera", "nueva", "misma", "tu", "tus", "su", "sus", "mi", "mis"];
  const CADENA = `(?:(?:${[...Object.keys(ANTES), ...YA_FEM].join("|")}) )*`;
  const ANTES_RE = new RegExp(`(?<!\\p{L})(${Object.keys(ANTES).join("|")})(?= ${CADENA}clases?(?!\\p{L}))`, "giu");
  const comoVino = (vino, nuevo) => (vino[0] !== vino[0].toLowerCase() ? nuevo[0].toUpperCase() + nuevo.slice(1) : nuevo);
  const enClases = (t) => {
    if (!/turno/i.test(t)) return t;
    t = t.replace(TURNO_DE_CARGADO, (m, T, quien) => `${T === "T" ? "C" : "c"}lase de ${quien} cargada`);
    for (const [re, a] of DESPUES) t = t.replace(re, (m) => comoVino(m, a));
    t = t.replace(TURNO_ADO, (m, T, s, raiz, v, s2) => `${T === "T" ? "C" : "c"}lase${s} ${raiz}${v}da${s2}`)
      .replace(TURNO, (m, T, s) => `${T === "T" ? "C" : "c"}lase${s}`);
    return t.replace(ANTES_RE, (m) => comoVino(m, ANTES[m.toLowerCase()]));
  };
  const ATRIBUTOS_TEXTO = ["aria-label", "placeholder", "title"];
  const pasarAClases = (raiz) => {
    if (!NEG || !esClases(NEG)) return;
    if (raiz.nodeType === Node.TEXT_NODE) {
      if (raiz.parentElement && !raiz.parentElement.closest("script, style, textarea, [contenteditable]")) { const n = enClases(raiz.data); if (n !== raiz.data) raiz.data = n; }
      return;
    }
    if (raiz.nodeType !== Node.ELEMENT_NODE || raiz.closest("script, style, textarea, [contenteditable]")) return;
    for (const el of [raiz, ...raiz.querySelectorAll("[aria-label], [placeholder], [title]")])
      for (const a of ATRIBUTOS_TEXTO) { const v = el.getAttribute(a); if (v && /turno/i.test(v)) el.setAttribute(a, enClases(v)); }
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (/turno/i.test(n.data) && !n.parentElement.closest("script, style, textarea, [contenteditable]")) n.data = enClases(n.data);
  };
  new MutationObserver((cambios) => {
    if (!NEG || !esClases(NEG)) return;
    for (const c of cambios) {
      if (c.type === "childList") c.addedNodes.forEach(pasarAClases);
      else if (c.type === "characterData") pasarAClases(c.target);
      else { const v = c.target.getAttribute(c.attributeName); if (v && /turno/i.test(v)) c.target.setAttribute(c.attributeName, enClases(v)); }
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS_TEXTO });

  // ---------- Diálogo ----------
  const dlg = $("#dlg");
  const abrirDlg = (html) => {
    $("#dlg-in").innerHTML = html;
    if (!dlg.open) { dlg.showModal(); Mov.abrio(dlg, $("#dlg-in")); }
    const t = $("#dlg-t"); if (t) { t.setAttribute("tabindex", "-1"); t.focus(); }
  };
  const cerrarDlg = () => { if (dlg.open) { Mov.cierra(dlg); dlg.close(); } };
  dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-cerrar]")) cerrarDlg(); });
  const cabezaDlg = (k, t) => `<div class="dlg__top"><div><p class="dlg__k">${esc(k)}</p><h2 class="dlg__t" id="dlg-t">${esc(t)}</h2></div><button type="button" class="dlg__x" data-cerrar aria-label="Cerrar">${ico("x")}</button></div>`;

  // ---------- Resúmenes ----------
  // Canchas: cuántos turnos entran. Servicios: cuántos minutos atiende (entre todos los profesionales que se ven).
  const capacidad = (desde, hasta) => {
    let total = 0;
    for (let f = desde; f <= hasta; f = sumar(f, 1)) {
      if (esServicio(NEG)) { const ab = abiertoDe(NEG, f); total += ab ? (ab[1] - ab[0]) * recsVista().length : 0; }
      else total += slotsDe(NEG, f).length * recsVista().length;
    }
    return total;
  };
  const resumen = (desde, hasta) => {
    const lista = RES.filter((r) => r.fecha >= desde && r.fecha <= hasta);
    const turnos = lista.filter((r) => ocupa(r) && esTurno(r));
    const serv = esServicio(NEG), cuenta = (l) => (serv ? l.reduce((s, r) => s + durDe(r), 0) : l.length);
    const bloq = cuenta(lista.filter((r) => r.estado === "bloqueo")), usado = cuenta(turnos);
    const capR = Math.max(0, capacidad(desde, hasta) - bloq), cap = Math.max(1, capR);
    return {
      // cap: lo que queda para atender (turnos en canchas; minutos en servicios), libre: lo que sigue sin ocupar
      lista, turnos: turnos.length, cap: capR, libre: Math.max(0, capR - usado), ocupacion: Math.min(1, usado / cap),
      cobrado: lista.reduce((s, r) => s + ingreso(r), 0),
      senas: lista.filter((r) => r.sena && (r.estado !== "cancelada" || r.retenida)).reduce((s, r) => s + r.sena, 0),
      porCobrar: lista.filter((r) => r.estado === "confirmada").reduce((s, r) => s + (r.precio - r.sena), 0),
      jugados: lista.filter((r) => r.estado === "jugada").length,
      ausentes: lista.filter((r) => r.estado === "ausente"),
    };
  };
  // Cada cifra dice qué es (rótulo), cuánto (valor) y contra qué o por qué (una frase corta).
  const kpi = (k, v, n = "", { lider = false, barra = null } = {}) =>
    `<div class="kpi${lider ? " kpi--lider" : ""}"><p class="kpi__k">${k}</p><p class="kpi__v">${v}</p>${barra !== null ? `<span class="kpi__barra" aria-hidden="true"><i style="width:${Math.round(barra * 100)}%"></i></span>` : ""}${n ? `<p class="kpi__n">${n}</p>` : ""}</div>`;
  const kpis = (celdas) => `<div class="kpis kpis--${celdas.length}" style="--k:${celdas.length}">${celdas.join("")}</div>`;
  // Segmentados: la pastilla oscura se desliza de la opción anterior a la nueva
  const SEG = {};
  const animarSegs = () => $$(".seg[data-seg]").forEach((g) => {
    const on = $('[aria-pressed="true"]', g); if (!on) return;
    let p = $(".seg__p", g); if (!p) { p = document.createElement("span"); p.className = "seg__p"; p.setAttribute("aria-hidden", "true"); g.prepend(p); }
    const nuevo = { x: on.offsetLeft, w: on.offsetWidth }, antes = SEG[g.dataset.seg] || nuevo;
    p.style.transition = "none"; p.style.translate = `${antes.x}px 0`; p.style.width = `${antes.w}px`;
    g.classList.add("is-listo"); void p.offsetWidth; p.style.transition = "";
    p.style.translate = `${nuevo.x}px 0`; p.style.width = `${nuevo.w}px`;
    SEG[g.dataset.seg] = nuevo;
  });
  let RECIEN = null; // el turno que se acaba de cambiar hace "pop" en la grilla

  // ---------- Agenda ----------
  const AG = { fecha: ahora().fecha, modo: "dia", rec: "" }; // rec: el profesional que se está mirando ("" = todos)
  let cerrarCalFuera = null; // escucha "tocar afuera" del calendario abierto
  const horasDelDia = (f) => {
    const s = new Set(slotsDe(NEG, f));
    RES.forEach((r) => { if (r.fecha === f && ocupa(r)) s.add(r.hora); }); // turnos viejos que quedaron fuera de la grilla
    return [...s].sort((a, b) => a - b);
  };
  const nombreRec = (id) => (NEG.recursos.find((r) => r.id === id) || { nombre: "Sin lugar" }).nombre;
  // Lo que dura un turno: el suyo (cada servicio dura distinto) o, si no lo tiene (los de antes), lo de Mi negocio
  const durDe = (r) => +r.minutos || NEG.duracion;
  const finDe = (r) => r.hora + durDe(r);
  // Las columnas que ve esta cuenta: un profesional con agenda propia, solo la suya (la base le manda solo esos turnos)
  const agendaPropia = () => !!(YO && YO.recurso && !esDueno() && NEG.recursos.some((r) => r.id === YO.recurso));
  const recsVista = () => (agendaPropia() ? NEG.recursos.filter((r) => r.id === YO.recurso) : NEG.recursos);
  // …y de esas, las que se están mirando en la agenda (el dueño puede elegir un profesional)
  const recsAgenda = () => { const l = recsVista(); return AG.rec && l.some((r) => r.id === AG.rec) ? l.filter((r) => r.id === AG.rec) : l; };
  // Con quién es (servicios) o en qué cancha: "Corte · con Lucho"; en la agenda propia, solo el servicio
  const dondeTxt = (r) => (esServicio(NEG) ? [r.servicio, recsVista().length > 1 ? `con ${nombreRec(r.recurso)}` : ""].filter(Boolean).join(" · ") || nombreRec(r.recurso) : nombreRec(r.recurso));
  // Los ratos libres de un profesional ese día: [desde, hasta] dentro del horario, sin turnos ni bloqueos
  const huecosDe = (f, rec, desde = 0) => {
    const ab = abiertoDe(NEG, f); if (!ab) return [];
    const ocup = RES.filter((r) => r.fecha === f && r.recurso === rec && ocupa(r)).map((r) => [r.hora, finDe(r)]).sort((x, y) => x[0] - y[0]);
    const out = []; let t = Math.max(ab[0], desde);
    for (const [i, fi] of ocup) { if (i > t) out.push([t, Math.min(i, ab[1])]); t = Math.max(t, fi); if (t >= ab[1]) break; }
    if (t < ab[1]) out.push([t, ab[1]]);
    return out.filter(([i, fi]) => fi - i >= 5);
  };
  const minutosLibres = (f, recs, desde = 0) => recs.reduce((s, rec) => s + huecosDe(f, rec.id, desde).reduce((a, [i, fi]) => a + fi - i, 0), 0);
  // Cuándo puede empezar un turno de "dur" minutos con ese profesional ese día: cada 15 minutos, y también justo cuando
  // termina otro turno o justo para terminar cuando empieza el siguiente (así no quedan huecos); sin pisar a nadie.
  const iniciosLibres = (f, rec, dur, desde = 0) => {
    const ab = abiertoDe(NEG, f); if (!ab) return [];
    const [a, c] = ab, ocup = RES.filter((r) => r.fecha === f && r.recurso === rec && ocupa(r)).map((r) => [r.hora, finDe(r)]);
    const cand = new Set();
    for (let t = a; t + dur <= c; t += 15) cand.add(t);
    for (let t = a; t + dur <= c; t += dur) cand.add(t);
    ocup.forEach(([i, fi]) => { cand.add(fi); cand.add(i - dur); });
    return [...cand].filter((t) => t >= a && t + dur <= c && t >= desde && t % 5 === 0 && !ocup.some(([i, fi]) => t < fi && i < t + dur)).sort((x, y) => x - y);
  };

  // Un turno con seña o sin seña que ya terminó y todavía no se marcó si pagaron el resto o si faltaron.
  const terminado = (r, hoy) => r.fecha < hoy.fecha || (r.fecha === hoy.fecha && finDe(r) <= hoy.min);
  // (con un profesional elegido en la agenda, solo los suyos)
  const delQueSeMira = (r) => !AG.rec || r.recurso === AG.rec;
  const pendientes = () => { const hoy = ahora(); return RES.filter((r) => r.estado === "confirmada" && delQueSeMira(r) && terminado(r, hoy)).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora - b.hora); };
  const proximos = () => {
    const hoy = ahora();
    return RES.filter((r) => r.estado === "confirmada" && delQueSeMira(r) && (r.fecha > hoy.fecha || (r.fecha === hoy.fecha && r.hora >= hoy.min)))
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora - b.hora).slice(0, 5);
  };
  const cuandoCorto = (f, hoy) => (f === hoy ? "Hoy" : f === sumar(hoy, 1) ? "Mañana" : f === sumar(hoy, -1) ? "Ayer" : `${DIAS_C[dow(f)]} ${corto(f)}`);
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

  // La frase debajo del título: lo que más importa de ese día, armada con los datos.
  const fraseAgenda = (f, hoy, R, esDia) => {
    if (esServicio(NEG)) return fraseServicio(f, hoy, esDia);
    if (!esDia) { const lib = Math.max(0, R.cap - R.turnos); return `Esta semana tenés <b>${numVivo(R.turnos, "ag-sem-turnos")} ${R.turnos === 1 ? "turno" : "turnos"}</b> y <b>${numVivo(lib, "ag-sem-libres")} ${lib === 1 ? "horario libre" : "horarios libres"}</b>.`; }
    if (!slotsDe(NEG, f).length) return "Ese día el negocio está cerrado. Podés cambiar el horario en Mi negocio.";
    const del = RES.filter((r) => r.fecha === f && ocupa(r) && esTurno(r)).sort((a, b) => a.hora - b.hora);
    const tomadas = new Set(RES.filter((r) => r.fecha === f && ocupa(r)).map((r) => `${r.recurso}|${r.hora}`));
    const libresDesde = (m) => slotsDe(NEG, f).filter((t) => t >= m).reduce((n, t) => n + recsVista().filter((rec) => !tomadas.has(`${rec.id}|${t}`)).length, 0);
    if (f === hoy.fecha) {
      const prox = del.find((r) => r.hora >= hoy.min), libres = libresDesde(hoy.min);
      const p1 = prox ? `El próximo turno es a las <b>${aHora(prox.hora)}</b>: ${esc(prox.cliente)} en ${esc(nombreRec(prox.recurso))}.` : "No quedan turnos por hoy.";
      return `${p1} Te ${libres === 1 ? "queda" : "quedan"} <b>${numVivo(libres, "ag-libres")} ${libres === 1 ? "horario libre" : "horarios libres"}</b> hoy.`;
    }
    if (f < hoy.fecha) return `Ese día hubo <b>${plural(del.length, "turno", "turnos")}</b>.`;
    return `Ese día tenés <b>${plural(del.length, "turno", "turnos")}</b> y <b>${plural(libresDesde(0), "horario libre", "horarios libres")}</b>.`;
  };
  // Servicios: el tiempo libre en horas y minutos (cada turno dura distinto, no se cuentan "horarios")
  const fraseServicio = (f, hoy, esDia) => {
    const recs = recsAgenda(), varios = recs.length > 1;
    const delDia = (d) => RES.filter((r) => r.fecha === d && ocupa(r) && esTurno(r) && recs.some((x) => x.id === r.recurso));
    if (!esDia) {
      const L = lunesDe(f); let turnos = 0, libre = 0;
      for (let i = 0; i < 7; i++) { const d = sumar(L, i); turnos += delDia(d).length; libre += minutosLibres(d, recs); }
      return `Esta semana ${varios ? "hay" : "tenés"} <b>${plural(turnos, "turno", "turnos")}</b> y <b>${tiempo(libre)} libres</b>${varios ? " entre todos" : ""}.`;
    }
    if (!abiertoDe(NEG, f)) return "Ese día el negocio está cerrado. Podés cambiar el horario en Mi negocio.";
    const del = delDia(f).sort((a, b) => a.hora - b.hora);
    if (f === hoy.fecha) {
      const prox = del.find((r) => r.hora >= hoy.min), libre = minutosLibres(f, recs, hoy.min);
      const p1 = prox ? `El próximo turno es a las <b>${aHora(prox.hora)}</b>: ${esc(prox.cliente)}${prox.servicio ? `, ${esc(prox.servicio.toLowerCase())}` : ""}${varios ? ` con ${esc(nombreRec(prox.recurso))}` : ""}.` : "No quedan turnos por hoy.";
      return `${p1} ${libre ? `${varios ? "Quedan" : "Te quedan"} <b>${tiempo(libre)} libres</b> hoy${varios ? " entre todos" : ""}.` : "El resto del día ya está completo."}`;
    }
    if (f < hoy.fecha) return `Ese día hubo <b>${plural(del.length, "turno", "turnos")}</b>.`;
    return `Ese día ${varios ? "hay" : "tenés"} <b>${plural(del.length, "turno", "turnos")}</b> y <b>${tiempo(minutosLibres(f, recs))} libres</b>${varios ? " entre todos" : ""}.`;
  };

  // El riel: lo que hay que hacer (para cerrar) y lo que viene (próximos turnos)
  const htmlRiel = () => {
    const hoy = ahora(), pend = pendientes(), prox = proximos(), edita = puede("turnos");
    const filaPend = (r) => {
      if (!edita) return `<div class="lista__f"><p class="lista__h">${aHora(r.hora)}<small>${cuandoCorto(r.fecha, hoy.fecha)}</small></p>
        <div class="lista__q"><b>${esc(r.cliente)}</b><small>${esc(dondeTxt(r))} · terminó a las ${aHora(finDe(r))}</small></div></div>`;
      return `<div class="lista__f lista__f--acc"><p class="lista__h">${aHora(r.hora)}<small>${cuandoCorto(r.fecha, hoy.fecha)}</small></p>
        <div class="lista__q"><b>${esc(r.cliente)}</b><small>${esc(dondeTxt(r))} · terminó a las ${aHora(finDe(r))}</small></div>
        <div class="lista__acc"><button type="button" class="btn btn--ghost btn--sm" data-rapido="jugada" data-id="${r.id}" aria-label="${esc(`${r.cliente} pagó`)}">${ico("check")}Pagó</button><button type="button" class="btn btn--line btn--sm" data-rapido="ausente" data-id="${r.id}" aria-label="${esc(`${r.cliente} no vino`)}">No vino</button></div></div>`;
    };
    const filaProx = (r) => `<button type="button" class="lista__f lista__f--boton" data-res="${r.id}"><span class="lista__h">${aHora(r.hora)}<small>${cuandoCorto(r.fecha, hoy.fecha)}</small></span>
        <span class="lista__q"><b>${esc(r.cliente)}</b><small>${esc(dondeTxt(r))}</small></span>
        <span class="punto ${r.sena ? "punto--v" : "punto--g"}">${r.sena ? "Con seña" : "Sin seña"}</span></button>`;
    // el próximo turno, grande y en noche: cuánto falta, a qué hora, quién y en qué cancha
    const enCuanto = (r) => {
      if (r.fecha !== hoy.fecha) return cuandoCorto(r.fecha, hoy.fecha);
      const m = r.hora - hoy.min;
      return m <= 0 ? "Ahora" : m < 60 ? `En ${m} min` : `En ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
    };
    const prox1 = (r) => `<button type="button" class="prox1" data-res="${r.id}">
        <span class="prox1__top"><span>Próximo turno</span><span class="prox1__en">${enCuanto(r)}</span></span>
        <span class="prox1__h">${aHora(r.hora)}</span>
        <span class="prox1__q"><b>${esc(r.cliente)}</b><small>${esc(dondeTxt(r))} · ${aHora(r.hora)} a ${aHora(finDe(r))}</small></span>
        <span class="punto ${r.sena ? "punto--v" : "punto--g"}">${r.sena ? "Con seña" : "Sin seña"}</span></button>`;
    const resto = prox.slice(1);
    return `<aside class="riel" aria-label="Para hacer y lo que viene">
        ${prox.length ? `<section class="riel__sec riel__ya" aria-label="Próximo turno">${prox1(prox[0])}</section>` : ""}
        <section class="riel__sec" aria-labelledby="pc-t">
          <h2 id="pc-t" tabindex="-1">Para cerrar ${pend.length ? `<span class="chip-n">${pend.length}</span>` : ""}</h2>
          <p>${pend.length ? (edita ? "Turnos que ya terminaron. Marcá si pagaron el resto o si no vinieron." : "Turnos que ya terminaron y todavía no se marcó si pagaron.") : "Acá aparecen los turnos que ya terminaron, para marcar si pagaron."}</p>
          <div class="lista">${pend.length ? pend.slice(0, 4).map(filaPend).join("") : `<p class="vacio-l">${ico("check")}Todo al día: no hay turnos sin marcar.</p>`}</div>
          ${pend.length > 4 ? `<p>Y ${plural(pend.length - 4, "turno más", "turnos más")}: están en la agenda de cada día.</p>` : ""}
        </section>
        <section class="riel__sec riel__prox" aria-labelledby="px-t">
          <h2 id="px-t">Próximos turnos</h2>
          <div class="lista">${resto.length ? resto.map(filaProx).join("") : `<p class="vacio-l">${prox.length ? "No hay más turnos reservados para los próximos días." : "No hay turnos reservados para los próximos días."}</p>`}</div>
        </section>
      </aside>`;
  };

  // ---------- 11 · Mover un turno a otro horario (canchas) ----------
  // Arrastrándolo en la vista Día (con el mouse, o manteniéndolo apretado en el celular) o, sin arrastrar, con "Cambiar
  // de horario" en el turno y tocando después el horario libre (también otro día). Solo los turnos cargados en el panel
  // que todavía no empezaron (no los del link: el cliente tiene su turno en bookea.ar; ni los fijos), a una cancha del
  // mismo deporte. Se puede deshacer.
  let MOVIENDO = null; // el turno que se está por mover con "Cambiar de horario"
  const recDe = (id) => NEG.recursos.find((x) => x.id === id);
  const movible = (r, hoy = ahora()) => !!r && puede("turnos") && !esServicio(NEG) && r.estado === "confirmada" && r.origen !== "link" && r.origen !== "fijo"
    && (r.fecha > hoy.fecha || (r.fecha === hoy.fecha && r.hora > hoy.min));
  const destinoValido = (r, rec) => { const a = recDe(r.recurso), b = recDe(rec); return !!a && !!b && deporteDe(NEG, a) === deporteDe(NEG, b); };
  const libreEn = (r, fecha, rec, hora) => !RES.some((x) => x !== r && x.fecha === fecha && x.recurso === rec && x.hora === hora && ocupa(x));
  const ponerTurno = (r, donde, conOrden) => {
    const dibujar = () => { Object.assign(r, donde); RECIEN = r.id; tocar(); refrescar(); };
    if (conOrden) Mov.flip(".ag__main", dibujar); else dibujar();
  };
  const moverTurno = (r, fecha, rec, hora, { conOrden = true } = {}) => {
    const antes = { fecha: r.fecha, recurso: r.recurso, hora: r.hora };
    if (antes.fecha === fecha && antes.recurso === rec && antes.hora === hora) return refrescar();
    if (!libreEn(r, fecha, rec, hora)) { refrescar(); return aviso("Ese horario ya está ocupado."); }
    ponerTurno(r, { fecha, recurso: rec, hora }, conOrden);
    const dia = fecha === antes.fecha ? "" : `al ${largo(fecha).toLowerCase()} `;
    aviso(`${r.cliente} pasó ${dia}a las ${aHora(hora)}, en ${nombreRec(rec)}.`, () => {
      if (!libreEn(r, antes.fecha, antes.recurso, antes.hora)) return aviso("No se puede deshacer: su horario de antes ya se ocupó.");
      ponerTurno(r, antes, true);
      aviso(`${r.cliente} volvió a las ${aHora(antes.hora)}, en ${nombreRec(antes.recurso)}.`);
    });
  };
  const avisoMover = () => {
    const r = MOVIENDO && RES.find((x) => x.id === MOVIENDO);
    if (!movible(r)) { MOVIENDO = null; return ""; }
    return `<div class="mover-aviso" role="status"><p>Tocá el horario libre al que querés pasar el turno de <b>${esc(r.cliente)}</b> (ahora es el ${esc(largo(r.fecha).toLowerCase())} a las ${aHora(r.hora)}).</p>
      <button type="button" class="btn btn--line btn--sm" data-mover-no>Cancelar</button></div>`;
  };
  // 13 · volver un turno al estado de antes ("Deshacer" de Pagado o No vino)
  const volverEstado = (r, previo) => { r.estado = previo; RECIEN = r.id; tocar(); refrescar(); aviso(`${r.cliente}: volvió a "${etiqueta(r)}".`); };
  // 09 · lo nuevo entra del lado hacia el que se fue (un día o una semana más adelante, desde la derecha)
  const haciaDe = (de, a) => (a > de ? 1 : a < de ? -1 : 0);

  VISTAS.agenda = () => {
    if (cerrarCalFuera) { document.removeEventListener("pointerdown", cerrarCalFuera); cerrarCalFuera = null; }
    const hoy = ahora(), f = AG.fecha, esDia = AG.modo === "dia";
    const desde = esDia ? f : lunesDe(f), hasta = esDia ? f : sumar(lunesDe(f), 6);
    const R = resumen(desde, hasta);
    const titulo = esDia ? largo(f) + (f === hoy.fecha ? " · hoy" : "") : `Semana del ${corto(desde)} al ${corto(hasta)}`;
    const serv = esServicio(NEG), propia = agendaPropia();
    if (AG.rec && !recsVista().some((r) => r.id === AG.rec)) AG.rec = "";
    // Servicios: el dueño (o quien ve todas) elige a quién mirar; un profesional con agenda propia ve solo la suya
    const filtro = serv && recsVista().length > 1 ? `<div class="ag-quien" role="group" aria-label="Qué agenda ver" data-ind="ag-quien">
        <button type="button" data-ver-rec="" aria-pressed="${!AG.rec}">Todos</button>${recsVista().map((r) => `<button type="button" data-ver-rec="${esc(r.id)}" aria-pressed="${AG.rec === r.id}"><span class="ag-quien__av" aria-hidden="true">${esc(iniciales(r.nombre))}</span>${esc(r.nombre)}</button>`).join("")}</div>` : "";
    $("#vista").innerHTML = `
      <header class="vhead">
        <div><h1>${propia ? `Tu agenda <span class="h1-quien">${esc(nombreRec(YO.recurso))}</span>` : "Agenda"}</h1><p class="vhead__frase">${fraseAgenda(f, hoy, R, esDia)}</p></div>
        <div class="vhead__acc">${puede("turnos") ? `<button type="button" class="btn btn--naranja" data-nuevo>${ico("mas", "ico-mas")}Cargar turno</button>` : `<p class="solo-ver">${ico("candado")}Podés ver la agenda. Para cargar turnos, pedile permiso al dueño.</p>`}</div>
      </header>
      <div class="barra-f">
        <div class="barra-f__izq">
          <div class="nav-fecha">
            <button type="button" data-mover="-1" aria-label="${esDia ? "Día anterior" : "Semana anterior"}">${ico("izq")}</button>
            <button type="button" class="hoy" data-hoy>Hoy</button>
            <button type="button" data-mover="1" aria-label="${esDia ? "Día siguiente" : "Semana siguiente"}">${ico("der")}</button>
          </div>
          <div class="cal">
            <button type="button" class="fecha-btn" id="cal-btn" aria-expanded="false" aria-controls="cal-pop">
              ${ico("agenda")}<span class="fecha-t" aria-live="polite">${titulo}</span>${ico("abajo", "fecha-btn__f")}
              <span class="sr-only">Abrir el calendario</span>
            </button>
            <div class="cal-pop" id="cal-pop" role="dialog" aria-label="Elegí un día" hidden></div>
          </div>
        </div>
        <div class="seg" data-seg="modo" role="group" aria-label="Ver por">
          <button type="button" data-modo="dia" aria-pressed="${esDia}">Día</button>
          <button type="button" data-modo="semana" aria-pressed="${!esDia}">Semana</button>
        </div>
      </div>
      ${filtro}
      ${esDia && !serv ? avisoMover() : ""}
      <div class="ag">
        <section class="card ag__main" aria-labelledby="ag-t"><h2 id="ag-t" class="sr-only">${esDia ? "Turnos por horario" : "Turnos de la semana"}</h2>${esDia ? (serv ? htmlDiaServ(f, hoy) : htmlDia(f, hoy)) : (serv ? (esClases(NEG) ? htmlSemanaClases(f, hoy) : htmlSemanaServ(f, hoy)) : htmlSemana(f, hoy))}</section>
        ${htmlRiel()}
      </div>`;
    const v = $("#vista");
    $$("[data-modo]", v).forEach((b) => b.addEventListener("click", () => { if (AG.modo === b.dataset.modo) return; AG.modo = b.dataset.modo; VISTAS.agenda(); $(`[data-modo="${AG.modo}"]`).focus(); }));
    $$("[data-mover]", v).forEach((b) => b.addEventListener("click", () => { AG.fecha = sumar(AG.fecha, +b.dataset.mover * (AG.modo === "dia" ? 1 : 7)); VISTAS.agenda(); Mov.deslizar($(".ag__main"), +b.dataset.mover); $(`[data-mover="${b.dataset.mover}"]`).focus(); }));
    $("[data-hoy]", v).addEventListener("click", () => { const antes = AG.fecha; AG.fecha = ahora().fecha; VISTAS.agenda(); Mov.deslizar($(".ag__main"), haciaDe(antes, AG.fecha)); $("[data-hoy]").focus(); });
    engancharCalendario();
    const nuevo = $("[data-nuevo]", v);
    nuevo && nuevo.addEventListener("click", () => dlgNuevo({ fecha: AG.fecha }));
    $$("[data-res]", v).forEach((b) => b.addEventListener("click", () => dlgTurno(b.dataset.res)));
    $$("[data-libre]", v).forEach((b) => b.addEventListener("click", () => {
      const r = MOVIENDO && RES.find((x) => x.id === MOVIENDO);
      if (!r) return dlgNuevo({ fecha: f, recurso: b.dataset.rec, hora: +b.dataset.hora });
      MOVIENDO = null;
      if (!destinoValido(r, b.dataset.rec)) { refrescar(); return aviso("Esa cancha es de otro deporte: elegí una del mismo."); }
      moverTurno(r, f, b.dataset.rec, +b.dataset.hora);
    }));
    const noMover = $("[data-mover-no]", v);
    noMover && noMover.addEventListener("click", () => { MOVIENDO = null; VISTAS.agenda(); });
    if (esDia && !serv) Mov.arrastrar($(".ag__main", v), {
      origen: "[data-mueve]", destino: "[data-libre]",
      vale: (o, d) => { const r = RES.find((x) => x.id === o.dataset.res); return movible(r) && destinoValido(r, d.dataset.rec); },
      soltar: (o, d) => { const r = RES.find((x) => x.id === o.dataset.res); if (r) moverTurno(r, f, d.dataset.rec, +d.dataset.hora, { conOrden: false }); },
    });
    $$("[data-ir-dia]", v).forEach((b) => b.addEventListener("click", () => { AG.fecha = b.dataset.irDia; AG.modo = "dia"; if (b.dataset.irRec !== undefined) AG.rec = b.dataset.irRec; VISTAS.agenda(); }));
    $$("[data-ver-rec]", v).forEach((b) => b.addEventListener("click", () => { AG.rec = b.dataset.verRec; VISTAS.agenda(); $(`[data-ver-rec="${AG.rec}"]`).focus(); }));
    $$("[data-rapido]", v).forEach((b) => b.addEventListener("click", () => {
      const r = RES.find((x) => x.id === b.dataset.id); if (!r) return;
      const previo = r.estado;
      r.estado = b.dataset.rapido; RECIEN = r.id; tocar(); VISTAS.agenda();
      aviso(`${r.cliente}: ${etiqueta(r).toLowerCase()}.`, () => volverEstado(r, previo));
      const sig = $("[data-rapido]"); (sig || $("#pc-t")).focus({ preventScroll: true });
    }));
    animarSegs();
    RECIEN = null;
  };


  // ---------- Calendario desplegable: un mes, cada día con una barrita de qué tan lleno está ----------
  const CAL = { mes: "" };
  const llenoDe = (f) => {
    if (esServicio(NEG)) {
      const ab = abiertoDe(NEG, f), recs = recsAgenda(), cap = ab ? (ab[1] - ab[0]) * recs.length : 0;
      if (!cap) return -1;
      return Math.min(1, 1 - minutosLibres(f, recs) / cap);
    }
    const cap = slotsDe(NEG, f).length * recsVista().length;
    if (!cap) return -1;
    return Math.min(1, RES.filter((r) => r.fecha === f && ocupa(r)).length / cap);
  };
  const pintarCalendario = () => {
    const pop = $("#cal-pop"), hoy = ahora().fecha, mes = CAL.mes;
    const d1 = mes + "-01", d = aD(d1), anio = d.getUTCFullYear(), m = d.getUTCMonth();
    const enMes = new Date(Date.UTC(anio, m + 1, 0)).getUTCDate();
    const vacios = (dow(d1) + 6) % 7;
    let h = `<div class="cal__top">
        <button type="button" class="cal__nav" data-cal-mes="-1" aria-label="Mes anterior">‹</button>
        <p class="cal__mes" aria-live="polite">${mayus(MESES[m])} ${anio}</p>
        <button type="button" class="cal__nav" data-cal-mes="1" aria-label="Mes siguiente">›</button>
      </div>
      <div class="cal__grid" role="grid">${["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((x) => `<span class="cal__dsem" aria-hidden="true">${x}</span>`).join("")}`;
    for (let i = 0; i < vacios; i++) h += `<span></span>`;
    for (let n = 1; n <= enMes; n++) {
      const f = `${mes}-${pad2(n)}`, ll = llenoDe(f);
      const cls = ["cal__d", f === hoy ? "es-hoy" : "", f === AG.fecha ? "es-sel" : "", f < hoy ? "es-pasado" : "", ll < 0 ? "es-cerrado" : ""].filter(Boolean).join(" ");
      const txt = ll < 0 ? "cerrado" : `${pct(ll)} ocupado`;
      h += `<button type="button" class="${cls}" data-cal-dia="${f}" aria-label="${esc(`${largo(f)}, ${txt}`)}"${f === AG.fecha ? ' aria-current="date"' : ""}>
        <span>${n}</span><i aria-hidden="true"><i style="width:${ll < 0 ? 0 : Math.round(ll * 100)}%"></i></i></button>`;
    }
    h += `</div><p class="cal__ley">La barrita muestra qué tan lleno está cada día.</p>
      <button type="button" class="link cal__hoy" data-cal-dia="${hoy}">Ir a hoy</button>`;
    pop.innerHTML = h;
    $$("[data-cal-mes]", pop).forEach((b) => b.addEventListener("click", () => {
      const nd = aD(CAL.mes + "-01"); nd.setUTCMonth(nd.getUTCMonth() + +b.dataset.calMes);
      CAL.mes = aISO(nd).slice(0, 7); pintarCalendario(); Mov.deslizar($(".cal__grid", pop), +b.dataset.calMes); $(`[data-cal-mes="${b.dataset.calMes}"]`, pop).focus();
    }));
    $$("[data-cal-dia]", pop).forEach((b) => b.addEventListener("click", () => {
      const antes = AG.fecha; AG.fecha = b.dataset.calDia; VISTAS.agenda(); Mov.deslizar($(".ag__main"), haciaDe(antes, AG.fecha)); $("#cal-btn").focus();
    }));
  };
  const engancharCalendario = () => {
    const btn = $("#cal-btn"), pop = $("#cal-pop");
    const cerrar = (devolver) => {
      pop.hidden = true; btn.setAttribute("aria-expanded", "false");
      if (cerrarCalFuera) { document.removeEventListener("pointerdown", cerrarCalFuera); cerrarCalFuera = null; }
      if (devolver) btn.focus();
    };
    btn.addEventListener("click", () => {
      if (!pop.hidden) return cerrar(false);
      CAL.mes = AG.fecha.slice(0, 7); pintarCalendario();
      pop.hidden = false; btn.setAttribute("aria-expanded", "true");
      ($(".es-sel", pop) || $(".cal__d", pop)).focus();
      cerrarCalFuera = (e) => { if (!e.target.closest(".cal")) cerrar(false); };
      document.addEventListener("pointerdown", cerrarCalFuera);
    });
    pop.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); return cerrar(true); }
      const paso = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
      const act = e.target.closest(".cal__d");
      if (!paso || !act) return;
      e.preventDefault();
      const dest = sumar(act.dataset.calDia, paso);
      if (dest.slice(0, 7) !== CAL.mes) { CAL.mes = dest.slice(0, 7); pintarCalendario(); }
      const b = $(`[data-cal-dia="${dest}"].cal__d`, pop); b && b.focus();
    });
  };

  const htmlDia = (f, hoy) => {
    const horas = horasDelDia(f);
    if (!horas.length) return `<p class="vacio-p">Este día el negocio está cerrado. Podés cambiar el horario en Mi negocio.</p>`;
    const del = RES.filter((r) => r.fecha === f && ocupa(r));
    const recs = recsVista(), moviendo = MOVIENDO ? RES.find((x) => x.id === MOVIENDO) : null;
    let h = `<div class="dia" style="--n:${recs.length}" role="grid" aria-label="Turnos del ${esc(largo(f))}">`;
    h += `<span class="dia__esq">Horario</span>` + recs.map((r) => `<div class="dia__h"><span class="dia__rec">${esc(r.nombre)}</span>${detalleRec(NEG, r) ? `<small title="${esc(detalleRec(NEG, r))}">${esc(detalleRec(NEG, r))}</small>` : ""}</div>`).join("");
    for (const t of horas) {
      const fin = t + NEG.duracion, rangoT = `${aHora(t)} a ${aHora(fin)}`;
      const ahoraAca = f === hoy.fecha && hoy.min >= t && hoy.min < fin;
      h += `<p class="dia__hora${ahoraAca ? " es-ahora" : ""}"><b>${aHora(t)}</b><small>a ${aHora(fin)}</small>${ahoraAca ? `<em>Ahora</em>` : ""}</p>`;
      for (const rec of recs) {
        const r = del.find((x) => x.recurso === rec.id && x.hora === t);
        const donde = `<span class="slot__c">${esc(rec.nombre)} · </span>${rangoT}`;
        const pop = r && r.id === RECIEN ? " recien" : "";
        if (r && r.estado === "bloqueo") h += `<button type="button" class="slot slot--bloqueo${pop}" data-res="${r.id}"><b>Bloqueado</b><small>${esc(r.nota || "Sin turnos")}</small><small class="slot__t">${donde}</small></button>`;
        else if (r) {
          const cerrar = r.estado === "confirmada" && terminado(r, hoy);
          const est = cerrar ? "Terminó: marcá si pagó" : etiqueta(r);
          const extra = r.origen === "fijo" ? " · fijo" : r.origen === "telefono" ? " · por teléfono" : "";
          const mueve = !moviendo && movible(r, hoy);
          h += `<button type="button" class="slot slot--${r.estado}${r.estado === "confirmada" && !r.sena ? " sin-sena" : ""}${cerrar ? " slot--cerrar" : ""}${pop}${mueve ? " slot--mueve" : ""}${moviendo === r ? " slot--moviendo" : ""}" data-res="${r.id}" data-k="${r.id}"${mueve ? " data-mueve" : ""} aria-label="${esc(`${r.cliente}, ${rec.nombre} de ${rangoT}: ${est}`)}"><b>${esc(r.cliente)}</b><small class="slot__e">${est}${cerrar ? "" : extra}</small><small class="slot__t">${donde}</small></button>`;
        }
        else if (f < hoy.fecha || (f === hoy.fecha && t < hoy.min)) h += `<span class="slot slot--pasado" aria-label="${esc(`${rec.nombre} de ${rangoT}: finalizado`)}"><small>Finalizado</small><small class="slot__t">${donde}</small></span>`;
        else if (!puede("turnos")) h += `<span class="slot slot--libre slot--ver" aria-label="${esc(`${rec.nombre} de ${rangoT}: libre`)}"><b>Libre</b><small class="slot__t">${donde}</small></span>`;
        else h += `<button type="button" class="slot slot--libre${moviendo && destinoValido(moviendo, rec.id) ? " slot--elegible" : ""}" data-libre data-rec="${rec.id}" data-hora="${t}" aria-label="Cargar turno en ${esc(rec.nombre)} de ${rangoT}"><b>${ico("mas")}Libre</b><small class="slot__t">${donde}</small></button>`;
      }
    }
    h += `</div><div class="leyenda" style="margin-top:16px">
      <span><i style="background:var(--v100)"></i>Con seña</span>
      <span><i style="background:#fff;box-shadow:inset 0 0 0 1px var(--control)"></i>Sin seña</span>
      <span><i style="background:#eceeee"></i>Pagado</span>
      <span><i style="background:var(--n100)"></i>No vino</span>
      <span><i style="background:var(--tx)"></i>Bloqueado</span>
      <span><i style="background:var(--v50);box-shadow:inset 0 0 0 1px var(--v100)"></i>${puede("turnos") ? "Libre: tocalo para cargar un turno" : "Libre"}</span></div>`;
    return h;
  };

  // Servicios (1/12): una columna por profesional y el día de corrido, cada turno tan alto como dura (cada 5 minutos,
  // una fila de la grilla). Los ratos libres se tocan para cargar un turno; antes de abrir y después de cerrar, gris.
  const htmlDiaServ = (f, hoy) => {
    const recs = recsAgenda(), ab = abiertoDe(NEG, f), edita = puede("turnos");
    const del = RES.filter((r) => r.fecha === f && ocupa(r) && recs.some((x) => x.id === r.recurso));
    if (!ab && !del.length) return `<p class="vacio-p">Este día el negocio está cerrado. Podés cambiar el horario en Mi negocio.</p>`;
    const ini = Math.min(ab ? ab[0] : 1440, ...del.map((r) => r.hora)), fin = Math.max(ab ? ab[1] : 0, ...del.map(finDe));
    const a = Math.floor(ini / 60) * 60, c = Math.ceil(fin / 60) * 60, fila = (t) => Math.round((Math.min(Math.max(t, a), c) - a) / 5) + 2;
    const enGrilla = (desde, hasta, col) => `grid-row:${fila(desde)} / ${Math.max(fila(desde) + 1, fila(hasta))};grid-column:${col}`;
    let h = `<div class="tl" style="--n:${recs.length};--filas:${(c - a) / 5}" role="group" aria-label="Turnos del ${esc(largo(f))}">`;
    h += `<span class="dia__esq">Hora</span>` + recs.map((r, i) => `<div class="dia__h" style="grid-column:${i + 2}"><span class="dia__rec">${esc(r.nombre)}</span>${detalleRec(NEG, r) ? `<small title="${esc(detalleRec(NEG, r))}">${esc(detalleRec(NEG, r))}</small>` : ""}</div>`).join("");
    for (let t = a; t < c; t += 30) h += t % 60
      ? `<span class="tl__linea tl__linea--media" style="grid-row:${fila(t)}" aria-hidden="true"></span>`
      : `<p class="tl__hora" style="grid-row:${fila(t)} / span 12">${aHora(t)}</p><span class="tl__linea" style="grid-row:${fila(t)}" aria-hidden="true"></span>`;
    if (f === hoy.fecha && hoy.min >= a && hoy.min < c) h += `<span class="tl__ahora" style="grid-row:${fila(Math.floor(hoy.min / 5) * 5)}" aria-hidden="true"><em>${aHora(hoy.min)}</em></span>`;
    recs.forEach((rec, i) => {
      const col = i + 2;
      if (!ab) h += `<span class="tl__cerrado" style="${enGrilla(a, c, col)}" aria-hidden="true"></span>`;
      else {
        if (ab[0] > a) h += `<span class="tl__cerrado" style="${enGrilla(a, ab[0], col)}" aria-hidden="true"></span>`;
        if (ab[1] < c) h += `<span class="tl__cerrado" style="${enGrilla(ab[1], c, col)}" aria-hidden="true"></span>`;
      }
      for (const r of del.filter((x) => x.recurso === rec.id)) {
        const dur = durDe(r), rango = `${aHora(r.hora)} a ${aHora(finDe(r))}`, pop = r.id === RECIEN ? " recien" : "";
        // cuánto texto entra: los muy cortos, solo el color; hasta 25 min, una línea; hasta 35, dos; más, todo
        const tam = dur <= 10 ? " tl__t--mini" : dur <= 25 ? " tl__t--1" : dur <= 35 ? " tl__t--2" : "";
        if (r.estado === "bloqueo") {
          h += `<button type="button" class="slot slot--bloqueo tl__t${tam}${pop}" style="${enGrilla(r.hora, finDe(r), col)}" data-res="${r.id}" aria-label="${esc(`${rec.nombre}, bloqueado de ${rango}`)}"><b><span class="tl__h">${aHora(r.hora)}</span>Bloqueado</b><small class="slot__t">${rango}</small><small class="slot__e">${esc(r.nota || "Sin turnos")}</small></button>`;
          continue;
        }
        const cerrar = r.estado === "confirmada" && terminado(r, hoy);
        const est = cerrar ? "Terminó: marcá si pagó" : etiqueta(r);
        h += `<button type="button" class="slot slot--${r.estado}${r.estado === "confirmada" && !r.sena ? " sin-sena" : ""}${cerrar ? " slot--cerrar" : ""} tl__t${tam}${pop}" style="${enGrilla(r.hora, finDe(r), col)}" data-res="${r.id}" aria-label="${esc(`${r.cliente}, ${r.servicio ? r.servicio + ", " : ""}con ${rec.nombre} de ${rango}: ${est}`)}">
          <b><span class="tl__h">${aHora(r.hora)}</span>${esc(r.cliente)}${r.servicio ? `<span class="tl__sv"> · ${esc(r.servicio)}</span>` : ""}</b><small class="slot__t">${aHora(r.hora)} a ${aHora(finDe(r))}${r.servicio ? ` · ${esc(r.servicio)}` : ""}</small><small class="slot__e">${est}</small></button>`;
      }
      // lo libre: desde ahora (hoy) o nada (días que ya pasaron)
      if (f < hoy.fecha) return;
      for (let [i0, f0] of huecosDe(f, rec.id, f === hoy.fecha ? Math.ceil(hoy.min / 5) * 5 : 0)) {
        if (f0 - i0 < 15) continue; // un rato de menos de 15 minutos no se ofrece
        const rango = `${aHora(i0)} a ${aHora(f0)}`, corto = f0 - i0 < 30 ? " tl__l--corto" : "";
        h += edita
          ? `<button type="button" class="slot slot--libre tl__l${corto}" style="${enGrilla(i0, f0, col)}" data-libre data-rec="${esc(rec.id)}" data-hora="${i0}" aria-label="${esc(`Cargar turno con ${rec.nombre}: libre de ${rango}`)}"><b>${ico("mas")}Libre</b><small class="slot__t">${rango} · ${tiempo(f0 - i0)}</small></button>`
          : `<span class="slot slot--libre slot--ver tl__l${corto}" style="${enGrilla(i0, f0, col)}" aria-label="${esc(`${rec.nombre}: libre de ${rango}`)}"><b>Libre</b><small class="slot__t">${rango}</small></span>`;
      }
    });
    h += `</div><div class="leyenda" style="margin-top:16px">
      <span><i style="background:var(--v100)"></i>Con seña</span>
      <span><i style="background:#fff;box-shadow:inset 0 0 0 1px var(--control)"></i>Sin seña</span>
      <span><i style="background:#eceeee"></i>Pagado</span>
      <span><i style="background:var(--n100)"></i>No vino</span>
      <span><i style="background:var(--tx)"></i>Bloqueado</span>
      <span><i style="background:var(--v50);box-shadow:inset 0 0 0 1px var(--v100)"></i>${edita ? "Libre: tocalo para cargar un turno" : "Libre"}</span>
      <span>Cada turno es tan alto como lo que dura.</span></div>`;
    return h;
  };
  // Servicios: la semana, una fila por profesional; cada día, cuántos turnos tiene y cuánto le queda libre
  const htmlSemanaServ = (f, hoy) => {
    const L = lunesDe(f), dias = [0, 1, 2, 3, 4, 5, 6].map((i) => sumar(L, i)), recs = recsAgenda(), varios = recsVista().length > 1;
    if (!dias.some((d) => abiertoDe(NEG, d))) return `<p class="vacio-p">Esta semana el negocio está cerrado.</p>`;
    let h = `<div class="sem-wrap"><table class="sem sem--serv"><caption class="sr-only">Turnos y tiempo libre de cada uno en la semana</caption><thead><tr><th scope="col"><span class="sr-only">Quién</span></th>`;
    h += dias.map((d) => `<th scope="col" class="${d === hoy.fecha ? "es-hoy" : ""}">${DIAS_C[dow(d)]}<small>${corto(d)}</small></th>`).join("") + `</tr></thead><tbody>`;
    for (const rec of recs) {
      h += `<tr><th scope="row">${esc(rec.nombre)}</th>`;
      for (const d of dias) {
        const ab = abiertoDe(NEG, d);
        if (!ab) { h += `<td><span class="sem-c cerr" aria-label="Cerrado">·</span></td>`; continue; }
        const n = RES.filter((r) => r.fecha === d && r.recurso === rec.id && ocupa(r) && esTurno(r)).length, libre = minutosLibres(d, [rec]);
        const lleno = 1 - libre / (ab[1] - ab[0]), cls = lleno < 0.01 ? "" : lleno > 0.99 ? "o3" : lleno >= 0.5 ? "o2" : "o1";
        h += `<td><button type="button" class="${cls}" data-ir-dia="${d}"${varios ? ` data-ir-rec="${esc(rec.id)}"` : ""} aria-label="${esc(`${rec.nombre}, ${DIAS[dow(d)]} ${corto(d)}: ${plural(n, "turno", "turnos")}, ${libre ? tiempo(libre) + " libres" : "completo"}`)}"><b>${n}</b><small>${libre ? tiempo(libre) : "Completo"}</small></button></td>`;
      }
      h += `</tr>`;
    }
    h += `</tbody></table></div><div class="leyenda" style="margin-top:12px">
      <span><i style="background:var(--fondo);box-shadow:inset 0 0 0 1px var(--borde)"></i>Todo libre</span><span><i style="background:var(--v100)"></i>Menos de la mitad</span>
      <span><i style="background:var(--v200)"></i>La mitad o más</span><span><i style="background:var(--v)"></i>Completo</span>
      <span>Cada cuadro dice cuántos turnos hay y cuánto tiempo queda libre. Tocalo para ver ese día.</span></div>`;
    return h;
  };

  // Clases: la semana como lista, cada día con sus clases (la hora y el alumno), no solo cuántas hay
  // (pedido del dueño, 23/12: "su agenda con todos sus turnos")
  const htmlSemanaClases = (f, hoy) => {
    const L = lunesDe(f), dias = [0, 1, 2, 3, 4, 5, 6].map((i) => sumar(L, i)), recs = recsAgenda(), ids = new Set(recs.map((x) => x.id)), varios = recs.length > 1;
    if (!dias.some((d) => abiertoDe(NEG, d))) return `<p class="vacio-p">Esta semana el negocio está cerrado.</p>`;
    const quien = (id) => (NEG.recursos.find((x) => x.id === id) || {}).nombre || "";
    let h = `<div class="semc">`;
    for (const d of dias) {
      const ab = abiertoDe(NEG, d), ts = RES.filter((r) => r.fecha === d && ids.has(r.recurso) && ocupa(r) && esTurno(r)).sort((x, y) => x.hora - y.hora);
      h += `<section class="semc__d${d === hoy.fecha ? " es-hoy" : ""}" aria-label="${esc(`${mayus(DIAS[dow(d)])} ${corto(d)}`)}">
        <button type="button" class="semc__h" data-ir-dia="${d}"><b>${DIAS_C[dow(d)]} <small>${corto(d)}</small></b><span>${ts.length ? plural(ts.length, "clase", "clases") : ab ? "Sin clases" : "Cerrado"}</span></button>`;
      if (ts.length) h += `<ul>${ts.map((r) => {
        const cerrar = r.estado === "confirmada" && terminado(r, hoy), est = cerrar ? "Marcá si pagó" : etiqueta(r);
        return `<li><button type="button" class="slot semc__t slot--${r.estado}${r.estado === "confirmada" && !r.sena ? " sin-sena" : ""}${cerrar ? " slot--cerrar" : ""}" data-res="${r.id}" aria-label="${esc(`${r.cliente}, ${DIAS[dow(d)]} a las ${aHora(r.hora)}${varios ? ` con ${quien(r.recurso)}` : ""}: ${est}`)}">
          <span class="semc__hora">${aHora(r.hora)}${varios ? ` · ${esc(quien(r.recurso))}` : ""}</span><b>${esc(r.cliente)}</b><small class="slot__e">${est}</small></button></li>`;
      }).join("")}</ul>`;
      h += `</section>`;
    }
    return h + `</div><p class="semc__pie">Tocá una clase para verla o cambiarla, o el día para verlo entero.</p>`;
  };

  const htmlSemana = (f, hoy) => {
    const L = lunesDe(f), dias = [0, 1, 2, 3, 4, 5, 6].map((i) => sumar(L, i));
    const horas = [...new Set(dias.flatMap(horasDelDia))].sort((a, b) => a - b);
    if (!horas.length) return `<p class="vacio-p">Esta semana el negocio está cerrado.</p>`;
    const total = recsVista().length;
    let h = `<div class="sem-wrap"><table class="sem"><caption class="sr-only">Lugares ocupados por horario en la semana</caption><thead><tr><th scope="col"><span class="sr-only">Hora</span></th>`;
    h += dias.map((d) => `<th scope="col" class="${d === hoy.fecha ? "es-hoy" : ""}">${DIAS_C[dow(d)]}<small>${corto(d)}</small></th>`).join("") + `</tr></thead><tbody>`;
    for (const t of horas) {
      h += `<tr><th scope="row">${aHora(t)}</th>`;
      for (const d of dias) {
        if (!horasDelDia(d).includes(t)) { h += `<td><span class="sem-c cerr" aria-label="Cerrado">·</span></td>`; continue; }
        const n = RES.filter((r) => r.fecha === d && r.hora === t && ocupa(r)).length;
        const c = n === 0 ? "" : n >= total ? "o3" : n / total >= 0.5 ? "o2" : "o1";
        h += `<td><button type="button" class="${c}" data-ir-dia="${d}" aria-label="${esc(`${mayus(DIAS[dow(d)])} ${corto(d)} a las ${aHora(t)}: ${n} de ${total} ocupados`)}">${n}/${total}</button></td>`;
      }
      h += `</tr>`;
    }
    h += `</tbody></table></div><div class="leyenda" style="margin-top:12px">
      <span><i style="background:var(--fondo);box-shadow:inset 0 0 0 1px var(--borde)"></i>Todo libre</span><span><i style="background:var(--v100)"></i>Menos de la mitad</span>
      <span><i style="background:var(--v200)"></i>La mitad o más</span><span><i style="background:var(--v)"></i>Completo</span>
      <span>Cada cuadro dice cuántos lugares están ocupados. Tocalo para ver ese día.</span></div>`;
    return h;
  };

  // ---------- Detalle de un turno ----------
  const waLink = (r, texto) => {
    let n = String(r.wa || "").replace(/\D/g, "");
    if (!n) return "";
    if (n.startsWith("0")) n = n.slice(1);
    if (!n.startsWith("54")) n = "549" + n;
    return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
  };
  const horasHasta = (r) => { const a = ahora(); return (diasEntre(a.fecha, r.fecha) * 1440 + r.hora - a.min) / 60; };
  const dlgTurno = (id, paso = "") => {
    const r = RES.find((x) => x.id === id); if (!r) return;
    const rec = nombreRec(r.recurso), cuando = `${largo(r.fecha)} · ${aHora(r.hora)} a ${aHora(finDe(r))}`;
    const edita = puede("turnos");
    if (r.estado === "bloqueo") {
      abrirDlg(`${cabezaDlg(`${rec} · ${cuando}`, "Horario bloqueado")}
        <p>${esc(r.nota || "Sin motivo cargado.")}</p>
        <div class="acciones">${edita ? `<button type="button" class="btn btn--warn" data-acc="quitar">Quitar el bloqueo</button>` : ""}<button type="button" class="btn btn--ghost" data-cerrar>Listo</button></div>`);
      return bindAcc(r);
    }
    if (paso === "cancelar" && edita) {
      const h = horasHasta(r), devuelve = NEG.devolverSena && h >= NEG.cancelarHoras;
      abrirDlg(`${cabezaDlg(`${rec} · ${cuando}`, `¿Cancelar el turno de ${r.cliente}?`)}
        <p>${!r.sena ? "Este turno no tiene seña." : devuelve
          ? `Falta más de ${NEG.cancelarHoras} h, así que según tus reglas <b>la seña de ${plata(r.sena)} se le devuelve</b>.`
          : `${NEG.devolverSena ? `Falta menos de ${NEG.cancelarHoras} h` : "Tus reglas no devuelven la seña"}, así que <b>te quedás con la seña de ${plata(r.sena)}</b>.`}
          El horario vuelve a quedar libre.</p>
        <div class="acciones"><button type="button" class="btn btn--warn" data-acc="cancelar-si" data-devuelve="${devuelve}">Sí, cancelar</button><button type="button" class="btn btn--ghost" data-acc="volver">Volver</button></div>`);
      return bindAcc(r);
    }
    const resto = r.precio - r.sena;
    const msj = `Hola ${r.cliente.split(" ")[0]}, te escribimos de ${NEG.nombre} por tu turno del ${largo(r.fecha).toLowerCase()} a las ${aHora(r.hora)} ${esServicio(NEG) ? "con" : "en"} ${rec}.`;
    const wa = waLink(r, msj);
    let acc = "";
    if (!edita) acc = "";
    else if (r.estado === "confirmada") {
      acc = `<button type="button" class="btn btn--ink" data-acc="jugada">${resto > 0 ? `Cobré el resto (${plata(resto)})` : "Marcar como pagado"}</button>
        <button type="button" class="btn btn--line" data-acc="ausente">No vino</button>
        ${movible(r) ? `<button type="button" class="btn btn--line" data-acc="mover">${ico("agenda")}Cambiar de horario</button>` : ""}
        <button type="button" class="btn btn--warn" data-acc="cancelar">Cancelar turno</button>`;
    } else if (r.estado === "jugada" || r.estado === "ausente") {
      acc = `<button type="button" class="btn btn--line" data-acc="deshacer">Deshacer: volver a "${r.sena ? "Seña cobrada" : "Sin seña"}"</button>`;
    }
    abrirDlg(`${cabezaDlg(`${rec} · ${cuando}`, r.cliente)}
      <p class="estado estado--${r.estado}"><i aria-hidden="true"></i>${etiqueta(r)}${r.estado === "cancelada" ? (r.retenida ? " · seña retenida" : " · seña devuelta") : ""}</p>
      <dl class="datos">
        <div><dt>WhatsApp</dt><dd>${esc(r.wa || "—")}</dd></div>
        <div><dt>${r.servicio ? "Servicio" : "Turno"}</dt><dd>${r.servicio ? `${esc(r.servicio)} · ` : ""}${tiempo(durDe(r))} · ${plata(r.precio)}</dd></div>
        <div><dt>Seña</dt><dd>${r.sena ? plata(r.sena) : "Sin seña"}</dd></div>
        ${r.estado === "confirmada" ? `<div class="falta"><dt>Falta cobrar</dt><dd>${plata(resto)}</dd></div>` : ""}
        <div><dt>Cómo reservó</dt><dd>${mayus(ORIGEN[r.origen] || "—")}</dd></div>
      </dl>
      ${edita ? `<div class="field"><label for="d-nota">Nota</label><textarea id="d-nota" rows="2" placeholder="${esServicio(NEG) ? "Por ejemplo, es la primera vez que viene" : "Por ejemplo, traen paletas prestadas"}">${esc(r.nota)}</textarea></div>`
        : r.nota ? `<p class="nota-ver"><b>Nota:</b> ${esc(r.nota)}</p>` : ""}
      <div class="acciones">${acc}${wa ? `<a class="btn btn--ghost" href="${wa}" target="_blank" rel="noopener">${ico("chat")}Escribirle por WhatsApp</a>` : ""}</div>`);
    const nota = $("#d-nota");
    nota && nota.addEventListener("change", (e) => { r.nota = e.target.value.trim(); tocar(); aviso("Nota guardada."); });
    bindAcc(r);
  };
  const bindAcc = (r) => {
    $$("[data-acc]", dlg).forEach((b) => b.addEventListener("click", () => {
      const a = b.dataset.acc, previo = r.estado;
      if (a === "cancelar") return dlgTurno(r.id, "cancelar");
      if (a === "mover") {
        MOVIENDO = r.id; AG.fecha = r.fecha; AG.modo = "dia"; cerrarDlg();
        if (vistaActual === "agenda") VISTAS.agenda(); else ir("agenda");
        const e = $(".slot--elegible"); if (e) e.focus({ preventScroll: true });
        return;
      }
      if (a === "volver") return dlgTurno(r.id);
      if (a === "quitar") { RES.splice(RES.indexOf(r), 1); tocar(); cerrarDlg(); refrescar(); return aviso("Bloqueo quitado. El horario quedó libre."); }
      if (a === "cancelar-si") { r.estado = "cancelada"; r.retenida = b.dataset.devuelve !== "true" && !!r.sena; }
      if (a === "jugada") r.estado = "jugada";
      if (a === "ausente") r.estado = "ausente";
      if (a === "deshacer") r.estado = "confirmada";
      RECIEN = r.id; tocar(); cerrarDlg(); refrescar();
      aviso(a === "cancelar-si" ? "Turno cancelado. El horario quedó libre." : `${r.cliente}: ${etiqueta(r).toLowerCase()}.`,
        a === "jugada" || a === "ausente" ? () => volverEstado(r, previo) : undefined);
    }));
  };
  const refrescar = () => VISTAS[vistaActual]();

  // ---------- Cargar turno o bloqueo ----------
  const dlgNuevo = (pre = {}) => {
    if (!puede("turnos")) return aviso(MENSAJES.permiso);
    if (esServicio(NEG)) return dlgNuevoServ(pre);
    const hoy = ahora();
    abrirDlg(`${cabezaDlg(NEG.nombre, "Cargar turno")}
      <form class="nuevo" id="f-nuevo" novalidate>
        <div class="seg" data-seg="tipo" role="radiogroup" aria-label="Qué querés cargar">
          <button type="button" role="radio" data-tipo="turno" aria-checked="true" aria-pressed="true">Turno</button>
          <button type="button" role="radio" data-tipo="bloqueo" aria-checked="false" aria-pressed="false">Bloquear horario</button>
        </div>
        <div class="field-row">
          <div class="field"><label for="n-rec">${esc(unidad(NEG))}</label><select id="n-rec">${recsVista().map((r) => `<option value="${r.id}" ${r.id === pre.recurso ? "selected" : ""}>${esc(r.nombre)}</option>`).join("")}</select></div>
          <div class="field"><label for="n-fecha">Día</label><input id="n-fecha" type="date" min="${hoy.fecha}" value="${pre.fecha && pre.fecha >= hoy.fecha ? pre.fecha : hoy.fecha}" required /></div>
        </div>
        <div class="field"><label for="n-hora">Hora</label><select id="n-hora" required aria-describedby="n-hora-err"></select><p class="field__err" id="n-hora-err" hidden>Elegí un horario libre.</p></div>
        <div class="solo-turno">
          <div class="field-row">
            <div class="field"><label for="n-cli">Cliente</label><input id="n-cli" autocomplete="off" list="n-clientes" aria-describedby="n-cli-err" /><p class="field__err" id="n-cli-err" hidden>Escribí el nombre.</p></div>
            <div class="field"><label for="n-wa">WhatsApp</label><input id="n-wa" type="tel" inputmode="tel" autocomplete="off" /></div>
          </div>
          <datalist id="n-clientes">${[...new Map(RES.filter((r) => r.cliente).map((r) => [r.cliente, r.wa])).entries()].map(([n]) => `<option value="${esc(n)}"></option>`).join("")}</datalist>
          <p class="nuevo__precio" id="n-precio"></p>
          <label class="chk"><input type="checkbox" id="n-sena" /> <span>Ya cobré la seña</span></label>
          <label class="chk"><input type="checkbox" id="n-fijo" /> <span>Turno fijo: repetir todas las semanas (8 semanas)</span></label>
        </div>
        <div class="field"><label for="n-nota" id="n-nota-l">Nota (opcional)</label><input id="n-nota" autocomplete="off" /></div>
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">${ico("check")}Guardar</button><button type="button" class="btn btn--ghost btn--lg" data-cerrar>Cancelar</button></div>
      </form>`);
    let tipo = "turno";
    const f = $("#f-nuevo"), selH = $("#n-hora"), selR = $("#n-rec"), inF = $("#n-fecha");
    const libres = () => {
      const fecha = inF.value, rec = selR.value, a = ahora();
      const ocup = new Set(RES.filter((r) => r.fecha === fecha && r.recurso === rec && ocupa(r)).map((r) => r.hora));
      return slotsDe(NEG, fecha).filter((t) => !ocup.has(t) && (fecha > a.fecha || t >= a.min));
    };
    const pintarHoras = () => {
      const ls = libres(), antes = +selH.value || pre.hora;
      selH.innerHTML = ls.length ? ls.map((t) => `<option value="${t}" ${t === antes ? "selected" : ""}>${aHora(t)}</option>`).join("") : `<option value="">No hay horarios libres ese día</option>`;
      pintarPrecio();
    };
    const pintarPrecio = () => {
      const t = +selH.value;
      if (!selH.value) { $("#n-precio").textContent = ""; return; }
      const p = precioDe(NEG, t);
      $("#n-precio").textContent = `Turno de ${NEG.duracion} min: ${plata(p)} · seña ${plata(senaDe(NEG, p))}`;
      $("#n-sena").nextElementSibling.textContent = `Ya cobré la seña (${plata(senaDe(NEG, p))})`;
    };
    selR.addEventListener("change", pintarHoras); inF.addEventListener("change", pintarHoras); selH.addEventListener("change", pintarPrecio);
    $("#n-cli").addEventListener("change", (e) => { const c = RES.find((r) => r.cliente === e.target.value && r.wa); if (c && !$("#n-wa").value) $("#n-wa").value = c.wa; });
    $$("[data-tipo]", f).forEach((b) => b.addEventListener("click", () => {
      tipo = b.dataset.tipo;
      $$("[data-tipo]", f).forEach((x) => { const on = x === b; x.setAttribute("aria-checked", String(on)); x.setAttribute("aria-pressed", String(on)); });
      $(".solo-turno", f).hidden = tipo !== "turno";
      $("#n-nota-l").textContent = tipo === "turno" ? "Nota (opcional)" : "Motivo (por ejemplo, torneo o mantenimiento)";
      $("#dlg-t").textContent = tipo === "turno" ? "Cargar turno" : "Bloquear horario";
      animarSegs();
    }));
    pintarHoras();
    SEG.tipo = null; animarSegs();
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const okH = marcar(selH, "n-hora-err", !selH.value);
      const cli = $("#n-cli").value.trim();
      const okC = tipo === "bloqueo" || marcar($("#n-cli"), "n-cli-err", !cli);
      if (!okH || !okC) return;
      const t = +selH.value, rec = selR.value, fecha = inF.value, precio = tipo === "turno" ? precioDe(NEG, t) : 0;
      const base = {
        recurso: rec, hora: t, minutos: NEG.duracion, servicio: "", cliente: tipo === "turno" ? cli : "", wa: tipo === "turno" ? $("#n-wa").value.trim() : "",
        precio, sena: tipo === "turno" && $("#n-sena").checked ? senaDe(NEG, precio) : 0,
        estado: tipo === "turno" ? "confirmada" : "bloqueo", retenida: false,
        origen: tipo === "turno" ? ($("#n-fijo").checked ? "fijo" : "telefono") : "", nota: $("#n-nota").value.trim(),
      };
      const semanas = tipo === "turno" && $("#n-fijo").checked ? 8 : 1;
      let cargados = 0, salteados = 0;
      for (let i = 0; i < semanas; i++) {
        const fi = sumar(fecha, i * 7);
        const choca = RES.some((r) => r.fecha === fi && r.recurso === rec && r.hora === t && ocupa(r));
        if (choca || !slotsDe(NEG, fi).includes(t)) { salteados++; continue; }
        const id = nuevoId(); RES.push({ id, fecha: fi, ...base }); cargados++;
        if (fi === fecha) RECIEN = id;
      }
      tocar(); cerrarDlg();
      AG.fecha = fecha; AG.modo = "dia"; if (vistaActual === "agenda") refrescar();
      aviso(tipo === "bloqueo" ? "Horario bloqueado." : semanas > 1 ? `Turno fijo cargado en ${cargados} semanas${salteados ? ` (${salteados} ya estaban ocupadas)` : ""}.` : `Turno de ${cli} cargado.`);
    });
  };

  // Servicios: con quién, qué servicio (que pone la duración y el precio), el día y la hora. Las horas que se ofrecen son
  // las que entran sin pisar a nadie (iniciosLibres). Un bloqueo va de una hora a otra dentro de un rato libre.
  const dlgNuevoServ = (pre = {}) => {
    const hoy = ahora(), recs = recsVista(), svs = NEG.servicios || [];
    const rec0 = recs.find((r) => r.id === pre.recurso) || recs.find((r) => r.id === AG.rec) || recs[0];
    if (!rec0) return aviso("Primero cargá a los profesionales en Mi negocio.");
    abrirDlg(`${cabezaDlg(NEG.nombre, "Cargar turno")}
      <form class="nuevo" id="f-nuevo" novalidate>
        <div class="seg" data-seg="tipo" role="radiogroup" aria-label="Qué querés cargar">
          <button type="button" role="radio" data-tipo="turno" aria-checked="true" aria-pressed="true">Turno</button>
          <button type="button" role="radio" data-tipo="bloqueo" aria-checked="false" aria-pressed="false">Bloquear horario</button>
        </div>
        <div class="field-row">
          ${recs.length > 1 ? `<div class="field"><label for="n-rec">Con quién</label><select id="n-rec">${recs.map((r) => `<option value="${esc(r.id)}" ${r.id === rec0.id ? "selected" : ""}>${esc(r.nombre)}</option>`).join("")}</select></div>`
            : `<div class="field"><p class="nuevo__quien"><span>Con</span><b>${esc(rec0.nombre)}</b></p><input type="hidden" id="n-rec" value="${esc(rec0.id)}" /></div>`}
          <div class="field"><label for="n-fecha">Día</label><input id="n-fecha" type="date" min="${hoy.fecha}" value="${pre.fecha && pre.fecha >= hoy.fecha ? pre.fecha : hoy.fecha}" required /></div>
        </div>
        <div class="field solo-turno"><label for="n-sv">Servicio</label><select id="n-sv" aria-describedby="n-sv-err"></select><p class="field__err" id="n-sv-err" hidden>Este profesional todavía no tiene servicios. Tildáselos en Mi negocio.</p></div>
        <div class="field-row">
          <div class="field"><label for="n-hora" id="n-hora-l">Hora</label><select id="n-hora" required aria-describedby="n-hora-err"></select><p class="field__err" id="n-hora-err" hidden>Elegí un horario libre.</p></div>
          <div class="field solo-bloqueo" hidden><label for="n-hasta">Hasta</label><select id="n-hasta"></select></div>
        </div>
        <div class="solo-turno">
          <div class="field-row">
            <div class="field"><label for="n-cli">Cliente</label><input id="n-cli" autocomplete="off" list="n-clientes" aria-describedby="n-cli-err" /><p class="field__err" id="n-cli-err" hidden>Escribí el nombre.</p></div>
            <div class="field"><label for="n-wa">WhatsApp</label><input id="n-wa" type="tel" inputmode="tel" autocomplete="off" /></div>
          </div>
          <datalist id="n-clientes">${[...new Map(RES.filter((r) => r.cliente).map((r) => [r.cliente, r.wa])).entries()].map(([n]) => `<option value="${esc(n)}"></option>`).join("")}</datalist>
          <p class="nuevo__precio" id="n-precio"></p>
          <label class="chk"><input type="checkbox" id="n-sena" /> <span>Ya cobré la seña</span></label>
          <label class="chk"><input type="checkbox" id="n-fijo" /> <span>Turno fijo: repetir todas las semanas (8 semanas)</span></label>
        </div>
        <div class="field"><label for="n-nota" id="n-nota-l">Nota (opcional)</label><input id="n-nota" autocomplete="off" /></div>
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">${ico("check")}Guardar</button><button type="button" class="btn btn--ghost btn--lg" data-cerrar>Cancelar</button></div>
      </form>`);
    let tipo = "turno";
    const f = $("#f-nuevo"), selH = $("#n-hora"), selR = $("#n-rec"), inF = $("#n-fecha"), selS = $("#n-sv"), selHasta = $("#n-hasta");
    const recAhora = () => NEG.recursos.find((r) => r.id === selR.value) || rec0;
    const svAhora = () => servDe(NEG, selS.value);
    const desdeHoy = () => (inF.value === hoy.fecha ? Math.ceil(ahora().min / 5) * 5 : 0);
    const pintarServicios = () => {
      const antes = selS.value, ls = svs.filter((x) => hace(recAhora(), x.id));
      selS.innerHTML = ls.map((x) => `<option value="${esc(x.id)}" ${x.id === antes ? "selected" : ""}>${esc(x.nombre)} · ${tiempo(x.min)} · ${plata(x.precio)}</option>`).join("");
      $("#n-sv-err").hidden = !!ls.length; selS.disabled = !ls.length;
    };
    // un bloqueo empieza en un rato libre (cada 15 minutos) y termina a más tardar cuando empieza lo siguiente
    const ratos = () => huecosDe(inF.value, recAhora().id, desdeHoy());
    const pintarHoras = () => {
      const antes = +selH.value || pre.hora;
      let ls;
      if (tipo === "turno") { const x = svAhora(); ls = x ? iniciosLibres(inF.value, recAhora().id, x.min, desdeHoy()) : []; }
      else ls = [...new Set(ratos().flatMap(([i, fi]) => { const o = [i]; for (let t = Math.ceil((i + 1) / 15) * 15; t + 5 <= fi; t += 15) o.push(t); return o; }))];
      const elegido = ls.includes(antes) ? antes : ls.find((t) => t >= antes);
      selH.innerHTML = ls.length ? ls.map((t) => `<option value="${t}" ${t === elegido ? "selected" : ""}>${aHora(t)}</option>`).join("") : `<option value="">No hay horarios libres ese día</option>`;
      pintarHasta(); pintarPrecio();
    };
    const pintarHasta = () => {
      if (tipo !== "bloqueo" || !selH.value) { selHasta.innerHTML = ""; return; }
      const t = +selH.value, r = ratos().find(([i, fi]) => t >= i && t < fi), tope = r ? r[1] : t + 60, o = [];
      for (let x = Math.ceil((t + 5) / 15) * 15; x < tope; x += 15) o.push(x);
      if (!o.includes(tope)) o.push(tope);
      selHasta.innerHTML = o.map((x) => `<option value="${x}" ${x === tope ? "selected" : ""}>${aHora(x)}</option>`).join("");
    };
    const pintarPrecio = () => {
      const x = svAhora();
      if (tipo !== "turno" || !selH.value || !x) { $("#n-precio").textContent = ""; return; }
      $("#n-precio").textContent = `${x.nombre}, ${tiempo(x.min)} (de ${aHora(+selH.value)} a ${aHora(+selH.value + x.min)}): ${plata(x.precio)} · seña ${plata(senaDe(NEG, x.precio))}`;
      $("#n-sena").nextElementSibling.textContent = `Ya cobré la seña (${plata(senaDe(NEG, x.precio))})`;
    };
    selR.addEventListener("change", () => { pintarServicios(); pintarHoras(); });
    inF.addEventListener("change", pintarHoras); selS.addEventListener("change", pintarHoras); selH.addEventListener("change", () => { pintarHasta(); pintarPrecio(); });
    $("#n-cli").addEventListener("change", (e) => { const c = RES.find((r) => r.cliente === e.target.value && r.wa); if (c && !$("#n-wa").value) $("#n-wa").value = c.wa; });
    $$("[data-tipo]", f).forEach((b) => b.addEventListener("click", () => {
      tipo = b.dataset.tipo;
      $$("[data-tipo]", f).forEach((x) => { const on = x === b; x.setAttribute("aria-checked", String(on)); x.setAttribute("aria-pressed", String(on)); });
      $$(".solo-turno", f).forEach((el) => (el.hidden = tipo !== "turno"));
      $(".solo-bloqueo", f).hidden = tipo !== "bloqueo";
      $("#n-hora-l").textContent = tipo === "turno" ? "Hora" : "Desde";
      $("#n-nota-l").textContent = tipo === "turno" ? "Nota (opcional)" : "Motivo (por ejemplo, almuerzo o capacitación)";
      $("#dlg-t").textContent = tipo === "turno" ? "Cargar turno" : "Bloquear horario";
      pintarHoras(); animarSegs();
    }));
    pintarServicios(); pintarHoras();
    SEG.tipo = null; animarSegs();
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const x = svAhora(), cli = $("#n-cli").value.trim();
      const okH = marcar(selH, "n-hora-err", !selH.value);
      const okS = tipo === "bloqueo" || !!x;
      const okC = tipo === "bloqueo" || marcar($("#n-cli"), "n-cli-err", !cli);
      if (!okH || !okS || !okC) return;
      const t = +selH.value, rec = recAhora().id, fecha = inF.value;
      const dur = tipo === "turno" ? x.min : Math.max(5, (+selHasta.value || t + 60) - t), precio = tipo === "turno" ? +x.precio || 0 : 0;
      const base = {
        recurso: rec, hora: t, minutos: dur, servicio: tipo === "turno" ? x.nombre : "", cliente: tipo === "turno" ? cli : "", wa: tipo === "turno" ? $("#n-wa").value.trim() : "",
        precio, sena: tipo === "turno" && $("#n-sena").checked ? senaDe(NEG, precio) : 0,
        estado: tipo === "turno" ? "confirmada" : "bloqueo", retenida: false,
        origen: tipo === "turno" ? ($("#n-fijo").checked ? "fijo" : "telefono") : "", nota: $("#n-nota").value.trim(),
      };
      const semanas = tipo === "turno" && $("#n-fijo").checked ? 8 : 1;
      let cargados = 0, salteados = 0;
      for (let i = 0; i < semanas; i++) {
        const fi = sumar(fecha, i * 7), ab = abiertoDe(NEG, fi);
        const choca = RES.some((r) => r.fecha === fi && r.recurso === rec && ocupa(r) && r.hora < t + dur && t < finDe(r));
        if (choca || !ab || t < ab[0] || t + dur > ab[1]) { salteados++; continue; }
        const id = nuevoId(); RES.push({ id, fecha: fi, ...base }); cargados++;
        if (fi === fecha) RECIEN = id;
      }
      tocar(); cerrarDlg();
      AG.fecha = fecha; AG.modo = "dia"; if (vistaActual === "agenda") refrescar();
      aviso(tipo === "bloqueo" ? "Horario bloqueado." : semanas > 1 ? `Turno fijo cargado en ${cargados} semanas${salteados ? ` (${salteados} ya estaban ocupadas)` : ""}.` : `Turno de ${cli} cargado.`);
    });
  };

  // ---------- Finanzas ----------
  const FIN = { periodo: "mes", todos: false };
  const PERIODOS = { mes: "Este mes", mesAnt: "Mes pasado", d30: "Últimos 30 días", d7: "Últimos 7 días" };
  const periodoBoton = (t) => t.replace("Últimos ", `<span class="largo">Últimos </span>`); // en el celular: "30 días"
  const rango = (p) => {
    const hoy = ahora().fecha, d = aD(hoy);
    if (p === "d7") return [sumar(hoy, -6), hoy];
    if (p === "d30") return [sumar(hoy, -29), hoy];
    const primero = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-01`;
    if (p === "mesAnt") { const fin = sumar(primero, -1); return [fin.slice(0, 8) + "01", fin]; }
    return [primero, hoy];
  };
  const CONCEPTO = (r) => r.estado === "jugada" ? "Turno pagado" : r.estado === "confirmada" ? "Seña" : r.estado === "ausente" ? "Seña retenida (no vino)" : "Seña retenida (canceló tarde)";
  // Finanzas en tarjetas (pedido del dueño, 19/11: "que ocupen menos espacio y se vean en una sola pantalla la mayoría",
  // y un gráfico más fácil de entender). Arriba lo cobrado con su gráfico y los últimos cobros; después cuatro tarjetas
  // chicas con las otras cifras; abajo el reparto por cancha y por horario.
  const enMiles = (v) => (v >= 1e6 ? `${(v / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1 })} M` : v >= 1000 ? `${Math.round(v / 1000).toLocaleString("es-AR")} mil` : String(Math.round(v)));
  const fechaC = (iso) => `${DIAS_C[dow(iso)]} ${corto(iso)}`;
  const mini = (id, k, v, n, { barra = null, alerta = false } = {}) =>
    `<section class="card fz-k${alerta ? " fz-k--alerta" : ""}" aria-labelledby="${id}"><h2 class="fz-k__k" id="${id}">${k}</h2><p class="fz-k__v">${v}</p>${barra !== null ? `<span class="fz-k__barra" aria-hidden="true"><i style="width:${Math.round(barra * 100)}%"></i></span>` : ""}<p class="fz-k__n">${n}</p></section>`;
  const reparto = (filas, total) => {
    if (!filas.length || !total) return `<p class="vacio-p">Todavía no cobraste nada en este período.</p>`;
    const max = Math.max(1, ...filas.map((f) => f.v));
    return `<ul class="rep">${filas.map((f) => `<li class="rep__f"><span class="rep__n">${esc(f.n)}</span><span class="rep__b" aria-hidden="true"><i style="width:${(f.v / max) * 100}%"></i></span><span class="rep__v">${plata(f.v)}</span></li>`).join("")}</ul>`;
  };
  VISTAS.finanzas = () => {
    const [desde, hasta] = rango(FIN.periodo), dias = diasEntre(desde, hasta) + 1;
    const R = resumen(desde, hasta), P = resumen(sumar(desde, -dias), sumar(desde, -1));
    const hoy = ahora().fecha, futuros = RES.filter((r) => r.fecha >= hoy && r.estado === "confirmada");
    const varCob = P.cobrado ? (R.cobrado - P.cobrado) / P.cobrado : 0;
    const porDia = [];
    for (let f = desde; f <= hasta; f = sumar(f, 1)) {
      const l = R.lista.filter((r) => r.fecha === f);
      porDia.push({ iso: f, v: l.reduce((s, r) => s + ingreso(r), 0), n: l.filter((r) => esTurno(r) && ocupa(r)).length, hoy: f === hoy });
    }
    // el promedio y el mejor día se cuentan sin hoy, que todavía está sumando; el promedio, sobre los días que entró plata
    const cerrados = porDia.filter((d) => !d.hoy), conCobro = cerrados.filter((d) => d.v > 0);
    const prom = conCobro.length ? conCobro.reduce((s, d) => s + d.v, 0) / conCobro.length : 0;
    const mejor = cerrados.reduce((a, d) => (d.v > (a ? a.v : 0) ? d : a), null);
    const conHoy = porDia.some((d) => d.hoy);
    const porRec = recsVista().map((rec) => ({ n: rec.nombre, v: R.lista.filter((r) => r.recurso === rec.id).reduce((s, r) => s + ingreso(r), 0) }));
    // Servicios: cuánto dejó cada servicio (los turnos de antes, sin servicio, van juntos); canchas: cada franja de horario
    const serv = esServicio(NEG);
    const porServicio = () => {
      const m = new Map();
      R.lista.filter((r) => esTurno(r)).forEach((r) => { const k = r.servicio || "Sin servicio"; m.set(k, (m.get(k) || 0) + ingreso(r)); });
      (NEG.servicios || []).forEach((x) => { if (!m.has(x.nombre)) m.set(x.nombre, 0); });
      return [...m.entries()].map(([n, v]) => ({ n, v })).sort((a, b) => b.v - a.v);
    };
    const porFranja = serv ? porServicio() : NEG.franjas.map((fr) => {
      const d = aMin(fr.desde); let h = aMin(fr.hasta); if (h <= d) h += 1440;
      return { n: `${fr.desde} a ${fr.hasta}`, v: R.lista.filter((r) => { const m = r.hora % 1440, mm = m < d ? m + 1440 : m; return mm >= d && mm < h; }).reduce((s, r) => s + ingreso(r), 0) };
    });
    const movs = R.lista.filter((r) => ingreso(r) > 0).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.hora - a.hora);
    const prevD = sumar(desde, -dias), prevH = sumar(desde, -1), futPlata = futuros.reduce((s, r) => s + r.precio - r.sena, 0);
    const delta = P.cobrado
      ? `<span class="${varCob >= 0 ? "sube" : "baja"}">${varCob >= 0 ? "▲ +" : "▼ −"}${Math.abs(Math.round(varCob * 100))} %</span> contra los ${dias} días anteriores (${corto(prevD)} al ${corto(prevH)})`
      : `Del ${corto(desde)} al ${corto(hasta)}`;
    const U = unidad(NEG);
    const movFila = (r) => `<li class="mov"><div class="mov__q"><b>${esc(r.cliente)}</b><small>${fechaC(r.fecha)} · ${aHora(r.hora)} · ${CONCEPTO(r)} · ${esc(nombreRec(r.recurso))}</small></div><b class="mov__v">${plata(ingreso(r))}</b></li>`;
    const tablaMovs = () => `<div class="tabla-wrap"><table class="tabla tabla--cards"><thead><tr><th scope="col">Cliente</th><th scope="col">Fecha</th><th scope="col">Concepto</th><th scope="col">${esc(U)}</th><th scope="col" class="num">Monto</th></tr></thead><tbody>
          ${movs.map((r) => `<tr><td class="cli">${esc(r.cliente)}</td><td class="nowrap solo-pc">${fechaC(r.fecha)} · ${aHora(r.hora)}</td><td class="solo-pc">${CONCEPTO(r)}</td><td class="solo-pc gris">${esc(nombreRec(r.recurso))}</td><td class="num"><b>${plata(ingreso(r))}</b></td><td class="dato-2 solo-cel">${fechaC(r.fecha)} ${aHora(r.hora)} · ${CONCEPTO(r)} · ${esc(nombreRec(r.recurso))}</td></tr>`).join("")}
        </tbody></table></div>`;
    $("#vista").innerHTML = `
      <header class="vhead">
        <div><h1>Finanzas</h1><p class="vhead__frase">Del <b>${corto(desde)}</b> al <b>${corto(hasta)}</b> cobraste esto, entre señas y turnos.</p></div>
        <div class="vhead__acc">
          <div class="seg" data-seg="per" role="group" aria-label="Período">${Object.entries(PERIODOS).map(([k, t]) => `<button type="button" data-per="${k}" aria-pressed="${FIN.periodo === k}">${periodoBoton(t)}</button>`).join("")}</div>
        </div>
      </header>
      <div class="fz${FIN.todos ? " fz--todos" : ""}">
        <section class="card fz-cob" aria-labelledby="fz-cob">
          <div class="fz-cob__top">
            <div>
              <h2 class="fz-k__k" id="fz-cob">Cobrado</h2>
              <p class="fz-cob__v">${numVivo(R.cobrado, "fz-cobrado", "plata")}</p>
              <p class="fz-k__n">${delta}</p>
            </div>
            <dl class="fz-datos">
              <div><dt>Un día promedio</dt><dd>${plata(prom)}</dd></div>
              <div><dt>Mejor día</dt><dd>${mejor ? `${fechaC(mejor.iso)}<span class="fz-datos__sep"> · </span><span class="fz-datos__m">${plata(mejor.v)}</span>` : "Todavía ninguno"}</dd></div>
            </dl>
          </div>
          <div class="chart" id="chart"></div>
          <div class="fz-cob__pie">
            <p class="ley"><span><i class="ley__barra"></i>Lo que cobraste cada día</span>${prom ? `<span><i class="ley__prom"></i>Promedio de los días con cobros</span>` : ""}${conHoy ? `<span><i class="ley__hoy"></i>Hoy, todavía suma</span>` : ""}</p>
            <details class="tabla-dias" data-acordeon><summary class="link">Ver cada día en números</summary>
              <div class="tabla-wrap"><table class="tabla"><thead><tr><th scope="col">Día</th><th scope="col" class="num">Turnos</th><th scope="col" class="num">Cobrado</th></tr></thead>
              <tbody>${porDia.map((d) => `<tr><td>${fechaC(d.iso)}${d.hoy ? " (hoy)" : ""}</td><td class="num">${d.n}</td><td class="num">${plata(d.v)}</td></tr>`).join("")}</tbody></table></div>
            </details>
          </div>
        </section>
        <div class="fz-minis">
          ${mini("fz-senas", "Señas cobradas", plata(R.senas), "Ya están sumadas en lo cobrado")}
          ${mini("fz-jug", "Turnos pagados", R.jugados, `Ocupaste el ${pct(R.ocupacion)} ${serv ? "del tiempo de atención" : "de los horarios"}`, { barra: R.ocupacion })}
          ${mini("fz-aus", "No vinieron", R.ausentes.length, R.ausentes.length ? `Te quedaste con ${plata(R.ausentes.reduce((s, r) => s + r.sena, 0))} de seña` : "Nadie faltó en el período", { alerta: R.ausentes.length > 0 })}
          ${mini("fz-falta", "Falta cobrar", plata(futPlata), `${plural(futuros.length, "turno", "turnos")} de hoy en adelante, se cobran en el lugar`)}
        </div>
        <section class="card fz-rep" aria-labelledby="r-t"><h2 id="r-t" class="fz-t">Por ${esc(U.toLowerCase())}</h2><p class="card__sub">Cuánto dejó ${cadaUno(U)} en el período</p>${reparto(porRec, R.cobrado)}</section>
        <section class="card fz-rep" aria-labelledby="f-t"><h2 id="f-t" class="fz-t">${serv ? "Por servicio" : "Por horario"}</h2><p class="card__sub">${serv ? "Cuánto dejó cada servicio en el período" : "Según la hora en que empezó cada turno"}</p>${reparto(porFranja, R.cobrado)}</section>
        <section class="card fz-movs" aria-labelledby="m-t">
          <div class="fz-movs__head"><div><h2 id="m-t" class="fz-t">${FIN.todos ? "Todos los cobros" : "Últimos cobros"}</h2><p class="card__sub">${plural(movs.length, "cobro", "cobros")} en el período</p></div>
            <button type="button" class="btn btn--line btn--sm" id="planilla" ${movs.length ? "" : "disabled"}>${ico("bajar")}Planilla de Excel</button></div>
          ${movs.length ? (FIN.todos ? tablaMovs() : `<ul class="movs">${movs.slice(0, 5).map(movFila).join("")}</ul>`) + (movs.length > 5 ? `<p class="fz-movs__pie"><button type="button" class="link" id="mas">${FIN.todos ? "Ver menos" : `Ver los ${movs.length} cobros`}</button></p>` : "")
          : `<p class="vacio-p">Todavía no cobraste nada en este período. Cuando te paguen una seña o un turno, aparece acá.</p>`}
        </section>
      </div>`;
    $$("[data-per]").forEach((b) => b.addEventListener("click", () => { FIN.periodo = b.dataset.per; FIN.todos = false; VISTAS.finanzas(); $(`[data-per="${FIN.periodo}"]`).focus(); }));
    animarSegs();
    const mas = $("#mas"); if (mas) mas.addEventListener("click", () => { FIN.todos = !FIN.todos; VISTAS.finanzas(); $("#mas").focus(); if (FIN.todos) $(".fz-movs").scrollIntoView({ block: "start", behavior: "smooth" }); });
    const planilla = $("#planilla"); if (planilla) planilla.addEventListener("click", () => descargarPlanilla(movs, desde, hasta));
    const cont = $("#chart");
    graficoBarras(cont, porDia, prom);
    if ("ResizeObserver" in window) {
      let w = cont.clientWidth;
      new ResizeObserver(() => { if (cont.isConnected && Math.abs(cont.clientWidth - w) > 8) { w = cont.clientWidth; graficoBarras(cont, porDia, prom); } }).observe(cont);
    }
  };
  const techo = (max) => {
    if (max <= 0) return { tope: 1000, paso: 250 };
    const crudo = max / 4, mag = 10 ** Math.floor(Math.log10(crudo));
    const paso = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= crudo);
    return { tope: Math.ceil(max / paso) * paso, paso };
  };
  // Columnas de una sola serie (skill dataviz): verde agua, máximo 24 px, punta redondeada y base recta, grilla finita.
  // Para que se lea de un vistazo: la línea del promedio con su monto en el eje, el mejor día con su monto arriba,
  // hoy en verde pálido (el día no terminó), la inicial del día debajo de cada número y el detalle al pasar el cursor o tocar.
  const LETRA_DIA = ["D", "L", "M", "M", "J", "V", "S"];
  const graficoBarras = (cont, datos, prom = 0) => {
    const W = Math.max(280, cont.clientWidth || 640), chico = W < 520, H = chico ? 176 : 212;
    const m = { l: 64, r: 6, t: 24, b: 38 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const { tope, paso } = techo(Math.max(prom, ...datos.map((d) => d.v)));
    const banda = iw / datos.length, ancho = Math.max(2, Math.min(24, banda - 4));
    const y = (v) => m.t + ih - (v / tope) * ih;
    const ancha = banda >= 58, conLetra = banda >= 16; // alcanza para "Sáb 7" / para la inicial debajo
    const cadaCuanto = conLetra ? 1 : Math.max(1, Math.ceil(datos.length / Math.floor(iw / 28)));
    const mejor = datos.filter((d) => !d.hoy).reduce((a, d) => (d.v > (a ? a.v : 0) ? d : a), null);
    const xc = (i) => m.l + i * banda + banda / 2;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Lo que cobraste cada día${prom ? `. Un día promedio: ${plata(prom)}` : ""}${mejor ? `. Mejor día: ${fechaC(mejor.iso)}, ${plata(mejor.v)}` : ""}. Usá las flechas para recorrer los días." tabindex="0">`;
    const yProm = prom ? y(prom) : -99;
    for (let v = 0; v <= tope + 0.5; v += paso) {
      s += `<line class="${v === 0 ? "base" : "grilla"}" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>`;
      if (Math.abs(y(v) - yProm) > 14) s += `<text class="eje" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${v === 0 ? "0" : "$ " + enMiles(v)}</text>`;
    }
    datos.forEach((d, i) => {
      const x = m.l + i * banda + (banda - ancho) / 2, h = (d.v / tope) * ih, b = m.t + ih, rr = Math.min(4, h, ancho / 2);
      if (h > 0) s += `<path class="barra${d.hoy ? " barra--hoy" : ""}" data-i="${i}" d="M${x},${b} V${b - h + rr} Q${x},${b - h} ${x + rr},${b - h} H${x + ancho - rr} Q${x + ancho},${b - h} ${x + ancho},${b - h + rr} V${b} Z"/>`;
      const dia = aD(d.iso).getUTCDate();
      if (i % cadaCuanto === 0 || d.hoy) {
        const cls = d.hoy ? "eje eje--hoy" : "eje";
        if (ancha) s += `<text class="${cls}" x="${xc(i)}" y="${H - 20}" text-anchor="middle">${DIAS_C[dow(d.iso)]} ${dia}</text>${d.hoy ? `<text class="eje eje--hoy" x="${xc(i)}" y="${H - 4}" text-anchor="middle">hoy</text>` : ""}`;
        else {
          s += `<text class="${cls}" x="${xc(i)}" y="${H - 20}" text-anchor="middle">${dia}</text>`;
          if (conLetra || d.hoy) s += `<text class="${d.hoy ? "eje eje--hoy" : "eje eje--letra"}" x="${xc(i)}" y="${H - 4}" text-anchor="middle">${d.hoy && (banda >= 26 || !conLetra) ? "hoy" : LETRA_DIA[dow(d.iso)]}</text>`;
        }
      }
      s += `<rect class="toque" data-i="${i}" x="${m.l + i * banda}" y="${m.t - 20}" width="${banda}" height="${ih + 20}"/>`;
    });
    if (prom) s += `<line class="prom" x1="${m.l}" x2="${W - m.r}" y1="${yProm}" y2="${yProm}"/><text class="eje eje--prom" x="${m.l - 8}" y="${yProm + 4}" text-anchor="end">$ ${enMiles(prom)}</text>`;
    if (mejor && mejor.v) {
      const i = datos.indexOf(mejor), x = Math.max(m.l + 30, Math.min(W - m.r - 30, xc(i)));
      s += `<text class="tope-t" x="${x}" y="${y(mejor.v) - 8}" text-anchor="middle">$ ${enMiles(mejor.v)}</text>`;
    }
    s += `</svg><div class="tip" aria-hidden="true"></div>`;
    cont.innerHTML = s;
    const svg = $("svg", cont), tip = $(".tip", cont);
    let act = -1;
    const mostrar = (i) => {
      act = i;
      $$(".barra", cont).forEach((p) => p.classList.toggle("is-on", +p.dataset.i === i));
      if (i < 0) { tip.classList.remove("is-on"); return; }
      const d = datos[i], escala = svg.getBoundingClientRect().width / W;
      const contra = d.hoy ? "Hoy, todavía suma" : prom && d.v ? (Math.abs(d.v - prom) / prom < 0.05 ? "Como el promedio" : `${pct(Math.abs(d.v - prom) / prom)} ${d.v > prom ? "más" : "menos"} que el promedio`) : "";
      tip.innerHTML = `${fechaC(d.iso)}<b>${plata(d.v)}</b>${plural(d.n, "turno", "turnos")}${contra ? `<small>${contra}</small>` : ""}`;
      tip.style.left = `${Math.max(70, Math.min(W - 70, xc(i))) * escala}px`;
      tip.style.top = `${Math.min(y(d.v), m.t + ih - 4) * escala}px`;
      tip.classList.add("is-on");
    };
    $$(".toque", cont).forEach((r) => { r.addEventListener("pointerenter", () => mostrar(+r.dataset.i)); r.addEventListener("click", () => mostrar(+r.dataset.i)); });
    svg.addEventListener("pointerleave", () => mostrar(-1));
    svg.addEventListener("blur", () => mostrar(-1));
    svg.addEventListener("keydown", (e) => {
      const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (e.key === "Home" || e.key === "End") { e.preventDefault(); return mostrar(e.key === "Home" ? 0 : datos.length - 1); }
      if (!paso) return;
      e.preventDefault(); mostrar(Math.max(0, Math.min(datos.length - 1, (act < 0 ? (paso > 0 ? -1 : datos.length) : act) + paso)));
    });
  };
  // ---------- La planilla de cobros, en Excel (.xlsx) ----------
  // Pedido del dueño (26/11): el CSV se veía todo en una columna al abrirlo en Excel. Un .xlsx es un .zip con unas
  // hojas en XML: se arma acá mismo (sin librerías), con fechas, horas y montos de verdad (se pueden ordenar y sumar),
  // el título, el encabezado fijo con filtros y el total al final.
  let tablaCRC = null;
  const zipSimple = (archivos, tipo) => {
    const enc = new TextEncoder();
    tablaCRC = tablaCRC || Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = tablaCRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const u16 = (n) => [n & 255, (n >>> 8) & 255], u32 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    const partes = [], central = []; let pos = 0;
    for (const [nombre, texto] of archivos) {
      const n = enc.encode(nombre), d = enc.encode(texto);
      // nombres en UTF-8, sin comprimir, fecha 1/1/1980
      const medio = [...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc(d)), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0)];
      const local = Uint8Array.from([...u32(0x04034b50), ...u16(20), ...medio]);
      central.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...medio, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(pos)]), n);
      partes.push(local, n, d); pos += local.length + n.length + d.length;
    }
    const tamC = central.reduce((t, b) => t + b.length, 0);
    const fin = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(archivos.length), ...u16(archivos.length), ...u32(tamC), ...u32(pos), ...u16(0)]);
    return new Blob([...partes, ...central, fin], { type: tipo });
  };
  const xmlEsc = (t) => String(t ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const descargarPlanilla = (movs, desde, hasta) => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', NSR = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const col = (i) => String.fromCharCode(65 + i);
    const dmy = (f) => String(f).split("-").reverse().join("/");
    const serie = (f) => { const [y, m, d] = String(f).split("-").map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5; };
    const txt = (r, c, v, st = 0) => `<c r="${col(c)}${r}" t="inlineStr"${st ? ` s="${st}"` : ""}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
    const num = (r, c, v, st) => `<c r="${col(c)}${r}" s="${st}"><v>${v}</v></c>`;
    const fila = (r, celdas, alto) => `<row r="${r}"${alto ? ` ht="${alto}" customHeight="1"` : ""}>${celdas.join("")}</row>`;
    // estilos: 1 encabezado, 2 fecha, 3 hora, 4 plata, 5 título, 6 bajada, 7 encabezado a la derecha, 8 "Total", 9 total en plata
    const H = 4, ult = H + movs.length, total = movs.reduce((t, r) => t + ingreso(r), 0);
    const cab = ["Fecha", "Hora", "Cliente", "WhatsApp", unidad(NEG), "Concepto", "Monto"];
    const filas = [
      fila(1, [txt(1, 0, `Cobros de ${NEG.nombre}`, 5)], 24),
      fila(2, [txt(2, 0, `Del ${dmy(desde)} al ${dmy(hasta)} · ${plural(movs.length, "cobro", "cobros")} · descargado de Bookea`, 6)]),
      fila(H, cab.map((t, i) => txt(H, i, t, i === 6 ? 7 : 1)), 20),
      ...movs.map((m, k) => {
        const r = H + 1 + k, hora = ((Number(m.hora) || 0) % 1440) / 1440;
        return fila(r, [num(r, 0, serie(m.fecha), 2), num(r, 1, +hora.toFixed(10), 3), txt(r, 2, m.cliente || ""), txt(r, 3, m.wa || ""),
          txt(r, 4, nombreRec(m.recurso)), txt(r, 5, CONCEPTO(m)), num(r, 6, ingreso(m), 4)]);
      }),
      fila(ult + 1, [txt(ult + 1, 5, "Total", 8), `<c r="G${ult + 1}" s="9"><f>SUM(G${H + 1}:G${ult})</f><v>${total}</v></c>`], 20),
    ];
    const anchos = [12, 8, 26, 16, 16, 26, 14].map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
    const hoja = `${XML}<worksheet ${NS} ${NSR}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:G${ult + 1}"/>`
      + `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${H}" topLeftCell="A${H + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${H + 1}" sqref="A${H + 1}"/></sheetView></sheetViews>`
      + `<sheetFormatPr defaultRowHeight="15"/><cols>${anchos}</cols><sheetData>${filas.join("")}</sheetData>`
      + `<autoFilter ref="A${H}:G${ult}"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
    const fuente = (extra = "", tam = 11, color = "") => `<font>${extra}<sz val="${tam}"/>${color ? `<color rgb="${color}"/>` : ""}<name val="Calibri"/><family val="2"/></font>`;
    const xf = (num, font, fill, border, extra = "", alin = "") => `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${extra}${alin ? ` applyAlignment="1"><alignment horizontal="${alin}"/></xf>` : "/>"}`;
    const estilos = `${XML}<styleSheet ${NS}>`
      + `<numFmts count="3"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="hh:mm"/><numFmt numFmtId="166" formatCode="&quot;$ &quot;#,##0"/></numFmts>`
      + `<fonts count="4">${fuente()}${fuente("<b/>")}${fuente("<b/>", 14)}${fuente("", 10, "FF6F6F6F")}</fonts>`
      + `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill></fills>`
      + `<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border><border><left/><right/><top style="thin"><color rgb="FF151515"/></top><bottom/><diagonal/></border></borders>`
      + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">`
      + xf(0, 0, 0, 0)
      + xf(0, 1, 2, 1, ' applyFont="1" applyFill="1" applyBorder="1"')
      + xf(164, 0, 0, 0, ' applyNumberFormat="1"', "left")
      + xf(165, 0, 0, 0, ' applyNumberFormat="1"', "left")
      + xf(166, 0, 0, 0, ' applyNumberFormat="1"')
      + xf(0, 2, 0, 0, ' applyFont="1"')
      + xf(0, 3, 0, 0, ' applyFont="1"')
      + xf(0, 1, 2, 1, ' applyFont="1" applyFill="1" applyBorder="1"', "right")
      + xf(0, 1, 0, 2, ' applyFont="1" applyBorder="1"', "right")
      + xf(166, 1, 0, 2, ' applyNumberFormat="1" applyFont="1" applyBorder="1"')
      + `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const T = "application/vnd.openxmlformats-officedocument";
    const blob = zipSimple([
      ["[Content_Types].xml", `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="${T}.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
        + `<Override PartName="/xl/workbook.xml" ContentType="${T}.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${T}.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}.spreadsheetml.styles+xml"/></Types>`],
      ["_rels/.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `${XML}<workbook ${NS} ${NSR}><bookViews><workbookView/></bookViews><sheets><sheet name="Cobros" sheetId="1" r:id="rId1"/></sheets>`
        + `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Cobros!$A$${H}:$G$${ult}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">Cobros!$${H}:$${H}</definedName></definedNames></workbook>`],
      ["xl/_rels/workbook.xml.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ["xl/worksheets/sheet1.xml", hoja],
      ["xl/styles.xml", estilos],
    ], `${T}.spreadsheetml.sheet`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `bookea-${NEG.slug}-${desde}-a-${hasta}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    aviso("Planilla de Excel descargada.");
  };

  // ---------- Clientes ----------
  const CLI = { q: "", orden: "turnos" };
  const DIAS_NUEVO = 30; // un cliente es "nuevo" si su primera clase es de los últimos 30 días (o todavía la tiene por delante)
  VISTAS.clientes = () => {
    const hoy = ahora().fecha, mapa = new Map();
    RES.filter((r) => esTurno(r) && r.cliente).forEach((r) => {
      const k = (r.wa || "").replace(/\D/g, "") || r.cliente.toLowerCase();
      const c = mapa.get(k) || { k, nombre: r.cliente, wa: r.wa, turnos: 0, ausencias: 0, gastado: 0, ultimo: "", proximo: "", primero: "", fijo: false };
      if (r.estado !== "cancelada" && (!c.primero || r.fecha < c.primero)) c.primero = r.fecha;
      if (r.estado === "jugada") { c.turnos++; if (r.fecha > c.ultimo) c.ultimo = r.fecha; }
      if (r.estado === "ausente") c.ausencias++;
      if (r.estado === "confirmada" && r.fecha >= hoy && (!c.proximo || r.fecha < c.proximo)) c.proximo = r.fecha;
      if (r.origen === "fijo") c.fijo = true;
      c.gastado += ingreso(r);
      mapa.set(k, c);
    });
    const todos = [...mapa.values()];
    const vuelven = todos.filter((c) => c.turnos >= 2).length;
    const faltaron = todos.filter((c) => c.ausencias).length;
    const clases = esClases(NEG);
    const cifraClientes = kpi("Clientes", numVivo(todos.length, "cli-n"), "Reservaron al menos una vez");
    // Un profe ve solo tres cifras (pedido del dueño, 30/12: "ponemos clientes, nuevos clientes, clases totales y listo"):
    // un porcentaje o un número de los que faltaron, sin sus nombres, no le dicen nada; quién faltó está en la lista
    const nuevos = todos.filter((c) => c.primero && diasEntre(c.primero, hoy) <= DIAS_NUEVO).length;
    const clasesDadas = todos.reduce((t, c) => t + c.turnos, 0);
    const cifras = clases ? [
      cifraClientes,
      kpi("Nuevos clientes", numVivo(nuevos, "cli-nuevos"), nuevos ? `Se sumaron en los últimos ${DIAS_NUEVO} días` : `Nadie nuevo en los últimos ${DIAS_NUEVO} días`),
      kpi("Clases totales", numVivo(clasesDadas, "cli-clases"), "Las que ya diste"),
    ] : [
      cifraClientes,
      kpi("Vuelven", todos.length ? pct(vuelven / todos.length) : "—", todos.length ? (esServicio(NEG) ? `${plural(vuelven, "cliente vino", "clientes vinieron")} 2 veces o más` : `${plural(vuelven, "cliente jugó", "clientes jugaron")} 2 veces o más`) : "Todavía no hay datos"),
      kpi("Con turno fijo", numVivo(todos.filter((c) => c.fijo).length, "cli-fijos"), "Reservan todas las semanas"),
      kpi("Faltaron alguna vez", numVivo(faltaron, "cli-faltaron"), faltaron ? "No vinieron al menos a un turno" : "Nadie faltó nunca"),
    ];
    $("#vista").innerHTML = `
      <header class="vhead"><div><h1>Clientes</h1><p class="vhead__frase">Quiénes te reservan, cuánto vuelven y quién falta.</p></div></header>
      ${kpis(cifras)}
      <section class="card" aria-labelledby="c-t">
        <div class="card__head"><div><h2 id="c-t">Todos tus clientes</h2><p class="card__sub">Tocá WhatsApp para escribirle a cualquiera.</p></div></div>
        <div class="herr">
          <div class="buscar-w">${ico("buscar")}<label class="sr-only" for="c-q">Buscar cliente</label><input class="buscar" id="c-q" type="search" placeholder="Buscar por nombre o WhatsApp…" value="${esc(CLI.q)}" autocomplete="off" /></div>
          <label class="sr-only" for="c-orden">Ordenar</label>
          <select class="buscar" id="c-orden">
            <option value="turnos" ${CLI.orden === "turnos" ? "selected" : ""}>${esServicio(NEG) ? "Los que más vienen" : "Los que más juegan"}</option>
            <option value="gastado" ${CLI.orden === "gastado" ? "selected" : ""}>Los que más dejaron</option>
            <option value="ultimo" ${CLI.orden === "ultimo" ? "selected" : ""}>Los que vinieron hace poco</option>
            <option value="ausencias" ${CLI.orden === "ausencias" ? "selected" : ""}>Los que más faltan</option>
          </select>
          <p class="herr__cuenta" id="c-cuenta" aria-live="polite"></p>
        </div>
        <div id="c-lista"></div>
      </section>`;
    const pintar = () => {
      const q = CLI.q.trim().toLowerCase(), qd = q.replace(/\D/g, "");
      const l = todos.filter((c) => !q || c.nombre.toLowerCase().includes(q) || (qd && String(c.wa).replace(/\D/g, "").includes(qd)))
        .sort((a, b) => CLI.orden === "ultimo" ? b.ultimo.localeCompare(a.ultimo) : b[CLI.orden] - a[CLI.orden]);
      $("#c-cuenta").textContent = q ? `${plural(l.length, "cliente", "clientes")} de ${todos.length}` : plural(todos.length, "cliente", "clientes");
      $("#c-lista").innerHTML = l.length ? `<div class="tabla-wrap"><table class="tabla tabla--cards tabla--cli"><thead><tr><th scope="col">Cliente</th><th scope="col" class="num">Turnos jugados</th><th scope="col" class="num">Faltó</th><th scope="col">Último turno</th><th scope="col">Próximo turno</th><th scope="col" class="num">Dejó en total</th><th scope="col"><span class="sr-only">Contacto</span></th></tr></thead><tbody>
        ${l.map((c) => { const wa = waLink(c, `Hola ${c.nombre.split(" ")[0]}, te escribimos de ${NEG.nombre}.`); return `<tr data-k="${esc(c.k)}"><td class="cli"><span class="cli__q"><span class="pro-av" aria-hidden="true">${esc(iniciales(c.nombre))}</span><span class="cli__n"><span class="cli__nom" title="${esc(c.nombre)}">${esc(c.nombre)}</span>${c.fijo && !clases ? `<span class="chip-e">Fijo</span>` : ""}</span></span></td><td class="num solo-pc">${c.turnos}</td><td class="num solo-pc">${c.ausencias ? `<span class="chip-n">${c.ausencias}</span>` : `<span class="gris">0</span>`}</td><td class="solo-pc">${c.ultimo ? cuandoCorto(c.ultimo, hoy) : `<span class="gris">—</span>`}</td><td class="solo-pc">${c.proximo ? cuandoCorto(c.proximo, hoy) : `<span class="gris">—</span>`}</td><td class="num cli-total"><b>${plata(c.gastado)}</b></td><td class="cli-wa">${wa ? `<a class="btn btn--ghost btn--sm btn--ico" href="${esc(wa)}" target="_blank" rel="noopener" aria-label="Escribirle a ${esc(c.nombre)} por WhatsApp" title="WhatsApp">${ico("chat")}</a>` : ""}</td><td class="dato-2 solo-cel">${plural(c.turnos, "turno jugado", "turnos jugados")}${c.ausencias ? ` · faltó ${c.ausencias}` : ""}${c.proximo ? ` · próximo: ${cuandoCorto(c.proximo, hoy)}` : ""}</td></tr>`; }).join("")}
        </tbody></table></div>` : `<p class="vacio-p">${todos.length ? "No hay clientes con ese nombre o número." : "Todavía no hay clientes. Aparecen solos cuando te reservan."}</p>`;
    };
    pintar();
    $("#c-q").addEventListener("input", (e) => { CLI.q = e.target.value; Mov.flip("#c-lista", pintar); });
    $("#c-orden").addEventListener("change", (e) => { CLI.orden = e.target.value; Mov.flip("#c-lista", pintar); });
  };

  // ---------- Mi negocio ----------
  // Link para llegar: el que pegó el dueño, o uno armado con el nombre, la dirección y la ciudad.
  const MAPS_OK = /^https:\/\/((www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i;
  const linkMaps = ({ nombre = "", direccion = "", ciudad = "", mapa = "" }) => {
    if (mapa) return mapa;
    if (!direccion && !ciudad) return "";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([nombre, direccion, ciudad].filter(Boolean).join(", "))}`;
  };
  // La foto se recorta en cuadrado y se achica a 320 px para que pese poco.
  const achicarFoto = (archivo) => new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo), img = new Image();
    img.onload = () => {
      const lado = Math.min(img.naturalWidth, img.naturalHeight), t = Math.min(320, lado);
      const c = document.createElement("canvas"); c.width = c.height = t;
      c.getContext("2d").drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, t, t);
      URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("no es una imagen")); };
    img.src = url;
  });

  const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];
  // Mi negocio en tarjetas (pedido del dueño, 19/11: "hay mucho espacio libre, quiero que sea más compacto y lindo… hacelo
  // de otra forma"). Tres columnas en la compu (dos en pantallas medianas, una en el celular), cada tarjeta con su ícono,
  // el rótulo al costado del campo y los horarios y la duración del turno cada 10 minutos.
  const HORAS_10 = Array.from({ length: 144 }, (_, i) => aHora(i * 10)); // 00:00, 00:10 … 23:50
  const opcHoras = (v) => (v && !HORAS_10.includes(v) ? [...HORAS_10, v].sort() : HORAS_10).map((h) => `<option${h === v ? " selected" : ""}>${h}</option>`).join("");
  const DURACIONES = Array.from({ length: 24 }, (_, i) => (i + 1) * 10); // de 10 minutos a 4 horas, cada 10
  const durTexto = (d) => (d < 60 ? `${d} minutos` : `${d} minutos (${Math.floor(d / 60)} h${d % 60 ? ` ${d % 60}` : ""})`);
  const durCorto = (d) => (d < 60 ? `${d} min` : `${Math.floor(d / 60)} h${d % 60 ? ` ${d % 60}` : ""}`);

  // ---------- Mercado Pago: el negocio cobra la seña con su cuenta (pedido del dueño, 26/11) ----------
  // Una tarjeta a lo ancho en Mi negocio, entre "Seña y cancelaciones" y "Sobre tu lugar": cómo está la conexión y, para
  // el dueño, "Conectar Mercado Pago" (se abre en otra pestaña, así el panel sigue abierto) o "Desconectar". La conexión la
  // hace la función "mp" de Supabase: las llaves de la cuenta nunca pasan por el panel.
  const MP_VUELTA = {
    conectado: "¡Listo! Tu cuenta de Mercado Pago quedó conectada: la seña de cada turno que reservan en bookea.ar entra en tu Mercado Pago.",
    cancelado: "No se conectó: en Mercado Pago no diste el permiso. Podés intentarlo de nuevo cuando quieras.",
    vencido: "Ese pedido venció. Tocá “Conectar Mercado Pago” de nuevo.",
    error: "No pudimos conectar tu cuenta de Mercado Pago. Probá de nuevo en un rato.",
  };
  const MP_PESTANA = "bookea:mp-pestana", MP_RESULTADO = "bookea:mp-resultado";
  let MPE = null, mpEsperando = false, mpConfirmar = false, MP_AL_ENTRAR = null;
  let mpCanal = null;
  try { mpCanal = new BroadcastChannel("bookea-mp"); } catch { /* sin BroadcastChannel: el aviso va por localStorage */ }
  const diaMes = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? "" : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };
  // La seña que pide el negocio (la del campo de Mi negocio mientras la cambia; si no, la guardada). En 0 %, sin seña
  // (pregunta del dueño, 27/11): los turnos se confirman al reservar, sin Mercado Pago. Con o sin Mercado Pago, el
  // negocio está en la lista; sin Mercado Pago, los turnos van sin seña hasta que lo conecte.
  const senaPctAhora = () => { const i = $("#g-sena"); return Math.max(0, i ? +i.value || 0 : +NEG.senaPct || 0); };
  // ¿Se cobra la seña? Solo con Mercado Pago conectado y andando (en la versión de prueba, como si sí)
  const cobraSena = () => store.modo !== "nube" || !MPE || !!MPE.error || (MPE.conectado && !MPE.reconectar);
  let alCambiarMP = null; // Mi negocio repinta "Así te ven" cuando se sabe si cobra
  const htmlMP = () => {
    if (store.modo !== "nube") return `<div class="mpc__info"><span class="estado estado--cancelada"><i></i>Versión de prueba</span><p class="mpc__t">Acá no se conecta Mercado Pago. Con tu cuenta de Bookea, la conectás en este lugar y la seña de cada turno se cobra sola.</p></div>`;
    const m = MPE;
    if (!m) return `<div class="mpc__info"><p class="mpc__t mpc__t--cargando">Mirando tu cuenta de Mercado Pago…</p></div>`;
    if (m.error) return `<div class="mpc__info"><p class="mpc__t">${esc(MENSAJES[m.error] || MENSAJES.otro)}</p></div><div class="mpc__acc"><button type="button" class="btn btn--line" data-mp="ver">Probar de nuevo</button></div>`;
    const dueno = !!m.dueno, anda = m.conectado && !m.reconectar, sin = senaPctAhora() === 0;
    let estado, texto, datos = "", acc = "";
    if (anda) {
      estado = `<span class="estado estado--confirmada"><i></i>Conectada</span>`;
      texto = sin ? "Está conectada, pero tu seña está en 0 %: los turnos se confirman al reservar y no se cobra nada. Si pedís seña, se cobra sola con esta cuenta."
        : "La seña de cada turno que reservan en bookea.ar se paga con Mercado Pago y entra en tu cuenta. Si cancelan con tiempo, se les devuelve sola.";
      if (m.real === false && !sin) texto += " Es una cuenta de prueba de Mercado Pago: tu negocio no aparece en la lista de bookea.ar (sí con tu link).";
      datos = [m.cuenta ? `Cuenta N° ${esc(m.cuenta)}` : "", m.desde ? `conectada el ${diaMes(m.desde)}` : "",
        +m.cobradas ? `${m.cobradas} ${+m.cobradas === 1 ? "seña cobrada" : "señas cobradas"}` : ""].filter(Boolean).join(" · ");
      if (dueno) acc = mpConfirmar
        ? `<p class="mpc__conf">${sin ? "¿Desconectarla? Si más adelante pedís seña, la vas a tener que conectar de nuevo." : "¿Desconectarla? La seña deja de cobrarse: los turnos se toman sin seña."}</p><button type="button" class="btn btn--warn" data-mp="desconectar-si">Sí, desconectar</button><button type="button" class="btn btn--line" data-mp="desconectar-no">No</button>`
        : `<button type="button" class="btn btn--line" data-mp="desconectar">Desconectar</button>`;
    } else if (m.conectado) {
      estado = `<span class="estado estado--ausente"><i></i>Hay que conectarla de nuevo</span>`;
      texto = "Mercado Pago dejó de aceptar la conexión (quizás le quitaste el permiso a Bookea). "
        + (sin ? "Como tu seña está en 0 %, no cambia nada: los turnos se confirman igual." : "Mientras tanto, los turnos se toman sin seña.");
      if (dueno) acc = `<button type="button" class="btn btn--naranja" data-mp="conectar">Conectar de nuevo</button>`;
    } else if (sin) {
      estado = `<span class="estado estado--confirmada"><i></i>Sin seña</span>`;
      texto = "Tu seña está en 0 %: los turnos que reservan en bookea.ar se confirman al momento, sin pasar por Mercado Pago. Si más adelante pedís seña, conectala para cobrarla.";
      if (dueno) acc = `<button type="button" class="btn btn--line" data-mp="conectar">Conectar Mercado Pago</button>`;
    } else {
      estado = `<span class="estado estado--cancelada"><i></i>Sin conectar</span>`;
      texto = (m.profesionales || []).length ? "Mientras no la conectes, los turnos de quien no conectó la suya se toman sin seña. Conectala para cobrarles la seña."
        : "Mientras no la conectes, los turnos que reservan en bookea.ar se toman sin seña. Conectala para cobrar la seña.";
      if (dueno) acc = `<button type="button" class="btn btn--naranja" data-mp="conectar">Conectar Mercado Pago</button>`;
    }
    // Servicios: cada profesional puede cobrar en su propia cuenta (la conecta desde su panel, en Cuenta)
    if (esServicio(NEG) && dueno) {
      const suyas = (m.profesionales || []).filter((x) => !x.reconectar).map((x) => nombreRec(x.recurso));
      datos = [datos, suyas.length ? `Cobran en su propia cuenta: ${suyas.map(esc).join(", ")}` : ""].filter(Boolean).join(" · ");
      texto += " Cada profesional con su agenda puede conectar su propio Mercado Pago desde su panel (Cuenta): la seña de sus turnos entra en su cuenta.";
    }
    if (mpEsperando && dueno && !anda) {
      texto = "Seguí en la pestaña de Mercado Pago: cuando des el permiso, esto se actualiza solo.";
      acc = `<button type="button" class="btn btn--line" data-mp="ver">Ya di el permiso</button><button type="button" class="btn btn--ghost" data-mp="conectar">Abrir Mercado Pago de nuevo</button>`;
    }
    if (!dueno) acc = `<p class="solo-ver">${ico("candado")}Solo el dueño del negocio la conecta o la desconecta.</p>`;
    const sinDev = +m.sin_devolver || 0;
    return `<div class="mpc__info">${estado}<p class="mpc__t">${texto}</p>${datos ? `<p class="mpc__d">${datos}</p>` : ""}${sinDev
      ? `<p class="mpc__alerta">${sinDev === 1 ? "Una seña no se pudo devolver" : `${sinDev} señas no se pudieron devolver`} por Mercado Pago (quizás no había saldo en tu cuenta). Devolvela desde tu Mercado Pago.</p>` : ""}</div>${acc ? `<div class="mpc__acc">${acc}</div>` : ""}`;
  };
  const pintarMP = () => { const c = $("#g-mp"); if (!c) return; c.innerHTML = htmlMP(); if (alCambiarMP) alCambiarMP(); };
  const cargarMP = async () => {
    if (store.modo !== "nube" || !store.mercadoPago) return pintarMP();
    const r = await store.mercadoPago();
    MPE = r.ok ? r.mp : { error: r.error };
    if (MPE.conectado && !MPE.reconectar) mpEsperando = false;
    pintarMP();
  };
  const conectarMP = async (b) => {
    // la pestaña se abre en el toque (si se abre después de esperar a la función, el navegador la bloquea)
    let w = null;
    try { w = window.open("", "_blank"); } catch { w = null; }
    ocupado(b, true, "Abriendo Mercado Pago…");
    const r = await store.conectarMercadoPago();
    ocupado(b, false);
    if (!r.ok) { if (w) w.close(); aviso(MENSAJES[r.error] || MENSAJES.otro); return; }
    local.set(MP_PESTANA, String(Date.now()));
    if (w && !w.closed) {
      try { w.opener = null; } catch { /* igual sigue */ }
      w.location.href = r.url; mpEsperando = true; pintarMP();
      const s = $('#g-mp [data-mp="ver"]'); s && s.focus();
    } else window.location.href = r.url; // el navegador no dejó abrir otra pestaña: en esta, y al volver se entra de nuevo
  };
  const desconectarMP = async (b) => {
    ocupado(b, true, "Desconectando…");
    const r = await store.desconectarMercadoPago();
    mpConfirmar = false;
    if (!r.ok) { aviso(MENSAJES[r.error] || MENSAJES.otro); pintarMP(); return; }
    aviso("Desconectaste Mercado Pago: la seña ya no se cobra.");
    await cargarMP();
    const s = $('#g-mp [data-mp="conectar"]'); s && s.focus();
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("#g-mp [data-mp]");
    if (!b || b.disabled) return;
    const q = b.dataset.mp;
    if (q === "conectar") conectarMP(b);
    else if (q === "ver") { MPE = null; pintarMP(); cargarMP(); }
    else if (q === "desconectar") { mpConfirmar = true; pintarMP(); const s = $('#g-mp [data-mp="desconectar-no"]'); s && s.focus(); }
    else if (q === "desconectar-no") { mpConfirmar = false; pintarMP(); const s = $('#g-mp [data-mp="desconectar"]'); s && s.focus(); }
    else if (q === "desconectar-si") desconectarMP(b);
  });
  // La pestaña de Mercado Pago avisa cuando vuelve: el panel (que siguió abierto en esta) lo dice y se actualiza
  const alVolverMP = (r) => {
    if (!MP_VUELTA[r] || !YO) return;
    mpEsperando = false; mppEsperando = false; aviso(MP_VUELTA[r]);
    if (vistaActual === "negocio") { MPE = null; pintarMP(); cargarMP(); }
    if (vistaActual === "cuenta") { MPP = null; pintarMPPro(); cargarMPPro(); }
  };
  // ---------- Mercado Pago de cada profesional (pedido del dueño, 1/12) ----------
  // Un profesional con su agenda conecta su propia cuenta desde Cuenta: la seña de sus turnos entra en su Mercado Pago (si
  // no la conecta, en la del negocio; si el negocio tampoco tiene, sus turnos van sin seña). La desconecta él o el dueño.
  let MPP = null, mppEsperando = false, mppConfirmar = false;
  const htmlMPPro = () => {
    if (store.modo !== "nube") return `<div class="mpc__info"><span class="estado estado--cancelada"><i></i>Versión de prueba</span><p class="mpc__t">Acá no se conecta Mercado Pago. Con tu cuenta de Bookea, conectás la tuya en este lugar y la seña de tus turnos entra en tu Mercado Pago.</p></div>`;
    const m = MPP;
    if (!m) return `<div class="mpc__info"><p class="mpc__t mpc__t--cargando">Mirando tu cuenta de Mercado Pago…</p></div>`;
    if (m.error) return `<div class="mpc__info"><p class="mpc__t">${esc(MENSAJES[m.error] || MENSAJES.otro)}</p></div><div class="mpc__acc"><button type="button" class="btn btn--line" data-mpp="ver">Probar de nuevo</button></div>`;
    const anda = m.conectado && !m.reconectar, sin = (+NEG.senaPct || 0) === 0;
    let estado, texto, datos = "", acc;
    if (anda) {
      estado = `<span class="estado estado--confirmada"><i></i>Conectada</span>`;
      texto = sin ? "Está conectada, pero el negocio no pide seña (0 %): tus turnos se confirman al reservar." : "La seña de tus turnos entra en tu cuenta de Mercado Pago. Si cancelan con tiempo, se les devuelve sola desde tu cuenta.";
      datos = [m.cuenta ? `Cuenta N° ${esc(m.cuenta)}` : "", m.desde ? `conectada el ${diaMes(m.desde)}` : "",
        +m.cobradas ? `${m.cobradas} ${+m.cobradas === 1 ? "seña cobrada" : "señas cobradas"}` : ""].filter(Boolean).join(" · ");
      acc = mppConfirmar
        ? `<p class="mpc__conf">¿Desconectarla? ${m.negocio_conectado ? "La seña de tus turnos pasa a la cuenta del negocio." : "Tus turnos se toman sin seña."}</p><button type="button" class="btn btn--warn" data-mpp="desconectar-si">Sí, desconectar</button><button type="button" class="btn btn--line" data-mpp="desconectar-no">No</button>`
        : `<button type="button" class="btn btn--line" data-mpp="desconectar">Desconectar</button>`;
    } else if (m.conectado) {
      estado = `<span class="estado estado--ausente"><i></i>Hay que conectarla de nuevo</span>`;
      texto = `Mercado Pago dejó de aceptar la conexión (quizás le quitaste el permiso a Bookea). Mientras tanto, ${m.negocio_conectado ? "la seña de tus turnos entra en la cuenta del negocio" : "tus turnos se toman sin seña"}.`;
      acc = `<button type="button" class="btn btn--naranja" data-mpp="conectar">Conectar de nuevo</button>`;
    } else {
      estado = `<span class="estado estado--cancelada"><i></i>Sin conectar</span>`;
      texto = m.negocio_conectado ? "Mientras no conectes la tuya, la seña de tus turnos entra en la cuenta de Mercado Pago del negocio."
        : "Mientras no conectes la tuya (y el negocio tampoco tenga una), tus turnos se toman sin seña.";
      acc = `<button type="button" class="btn btn--naranja" data-mpp="conectar">Conectar mi Mercado Pago</button>`;
    }
    if (mppEsperando && !anda) {
      texto = "Seguí en la pestaña de Mercado Pago: cuando des el permiso, esto se actualiza solo.";
      acc = `<button type="button" class="btn btn--line" data-mpp="ver">Ya di el permiso</button><button type="button" class="btn btn--ghost" data-mpp="conectar">Abrir Mercado Pago de nuevo</button>`;
    }
    const sinDev = +m.sin_devolver || 0;
    return `<div class="mpc__info">${estado}<p class="mpc__t">${texto}</p>${datos ? `<p class="mpc__d">${datos}</p>` : ""}${sinDev
      ? `<p class="mpc__alerta">${sinDev === 1 ? "Una seña no se pudo devolver" : `${sinDev} señas no se pudieron devolver`} por Mercado Pago (quizás no había saldo en tu cuenta). Devolvela desde tu Mercado Pago.</p>` : ""}</div><div class="mpc__acc">${acc}</div>`;
  };
  const pintarMPPro = () => { const c = $("#g-mp-pro"); if (c) c.innerHTML = htmlMPPro(); };
  const cargarMPPro = async () => {
    if (store.modo !== "nube" || !store.mercadoPago || !agendaPropia()) return pintarMPPro();
    const r = await store.mercadoPago(YO.recurso);
    MPP = r.ok ? r.mp : { error: r.error };
    if (MPP.conectado && !MPP.reconectar) mppEsperando = false;
    pintarMPPro();
  };
  document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("#g-mp-pro [data-mpp]");
    if (!b || b.disabled) return;
    const q = b.dataset.mpp;
    if (q === "conectar") {
      let w = null;
      try { w = window.open("", "_blank"); } catch { w = null; }
      ocupado(b, true, "Abriendo Mercado Pago…");
      const r = await store.conectarMercadoPago(YO.recurso);
      ocupado(b, false);
      if (!r.ok) { if (w) w.close(); aviso(MENSAJES[r.error] || MENSAJES.otro); return; }
      local.set(MP_PESTANA, String(Date.now()));
      if (w && !w.closed) { try { w.opener = null; } catch { /* igual sigue */ } w.location.href = r.url; mppEsperando = true; pintarMPPro(); }
      else window.location.href = r.url;
    } else if (q === "ver") { MPP = null; pintarMPPro(); cargarMPPro(); }
    else if (q === "desconectar") { mppConfirmar = true; pintarMPPro(); }
    else if (q === "desconectar-no") { mppConfirmar = false; pintarMPPro(); }
    else if (q === "desconectar-si") {
      ocupado(b, true, "Desconectando…");
      const r = await store.desconectarMercadoPago(YO.recurso);
      mppConfirmar = false;
      if (!r.ok) { aviso(MENSAJES[r.error] || MENSAJES.otro); pintarMPPro(); return; }
      aviso("Desconectaste tu Mercado Pago.");
      await cargarMPPro();
    }
  });
  if (mpCanal) mpCanal.onmessage = (e) => alVolverMP(e.data);
  else window.addEventListener("storage", (e) => { if (e.key === MP_RESULTADO && e.newValue) alVolverMP(e.newValue.split("|")[0]); });

  // Servicios: cuánto puede durar uno (de a 5 minutos hasta la hora, después de a 15)
  const DURACIONES_SV = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90, 105, 120, 135, 150, 165, 180, 210, 240];
  VISTAS.negocio = () => {
    const n = NEG, U = unidad(n), u = U.toLowerCase(), serv = esServicio(n);
    if (serv && !(n.servicios || []).length) n.servicios = SERVICIOS_DE(n.rubro);
    // Servicios (1/12): cada servicio con su duración y su precio; cada profesional, con los que hace tildados
    const opcDurSv = (v) => (DURACIONES_SV.includes(v) ? DURACIONES_SV : [...DURACIONES_SV, v].sort((a, b) => a - b)).map((d) => `<option value="${d}"${d === v ? " selected" : ""}>${durCorto(d)}</option>`).join("");
    const filaSv = (x) => `<div class="fila fila--sv" data-id="${esc(x.id)}"><input aria-label="Servicio" value="${esc(x.nombre)}" placeholder="Por ejemplo, corte" autocomplete="off" /><select aria-label="Cuánto dura">${opcDurSv(x.min)}</select><div class="pre"><span aria-hidden="true">$</span><input type="number" inputmode="numeric" min="0" step="500" aria-label="Precio" value="${x.precio}" placeholder="Precio" autocomplete="off" /></div><button type="button" class="quitar" data-quitar aria-label="Quitar ${esc(x.nombre || "servicio")}">${ico("x")}</button></div>`;
    const chipSv = (x, on) => `<label class="sv-chip"><input type="checkbox" value="${esc(x.id)}" ${on ? "checked" : ""} /><span>${esc(x.nombre || "Sin nombre")}</span></label>`;
    const filaPro = (r) => `<div class="fila fila--pro" data-id="${esc(r.id)}" data-detalle="${esc(r.detalle || "")}" data-vistos="${esc((n.servicios || []).map((x) => x.id).join(","))}">
        <div class="fila--pro__top"><span class="pro-av" aria-hidden="true">${esc(iniciales(r.nombre))}</span><input aria-label="Nombre del profesional" value="${esc(r.nombre)}" placeholder="Nombre" autocomplete="off" /><button type="button" class="quitar" data-quitar aria-label="Quitar ${esc(r.nombre)}">${ico("x")}</button></div>
        <div class="pro-sv" role="group" aria-label="Servicios que hace ${esc(r.nombre)}">${(n.servicios || []).map((x) => chipSv(x, hace(r, x.id))).join("")}</div></div>`;
    // canchas de varios deportes (11/12): en un negocio de pádel, fútbol o tenis, cada cancha elige el suyo
    const conDep = !serv && U === "Cancha" && !!deporteBase(n.rubro);
    // con un solo deporte, las canchas se ven como siempre y "Canchas de otro deporte" muestra el deporte de cada una
    const verDep = conDep && variosDeportes(n);
    const opcDep = (r) => DEPORTES.map(([k, t]) => `<option value="${k}"${k === deporteDe(n, r) ? " selected" : ""}>${t}</option>`).join("");
    const filaRec = (r) => `<div class="fila fila--rec${conDep ? " con-dep" : ""}" data-id="${r.id}"><input aria-label="Nombre" value="${esc(r.nombre)}" placeholder="${U} 1" autocomplete="off" />${conDep ? `<select class="fila__dep" aria-label="Deporte de ${esc(r.nombre || U)}">${opcDep(r)}</select>` : ""}<input aria-label="Detalle" value="${esc(r.detalle)}" placeholder="Detalle (opcional)" autocomplete="off" /><button type="button" class="quitar" data-quitar aria-label="Quitar ${esc(r.nombre)}">${ico("x")}</button></div>`;
    const filaFr = (f) => `<div class="fila fila--fr"><select aria-label="Desde">${opcHoras(f.desde)}</select><span class="fila__a" aria-hidden="true">a</span><select aria-label="Hasta">${opcHoras(f.hasta)}</select><div class="pre"><span aria-hidden="true">$</span><input type="number" inputmode="numeric" min="0" step="500" aria-label="Precio" value="${f.precio}" placeholder="Precio" autocomplete="off" /></div><button type="button" class="quitar" data-quitar aria-label="Quitar franja">${ico("x")}</button></div>`;
    const filaDia = (d) => { const h = n.horario[d], dis = h.cerrado ? " disabled" : ""; return `<div class="fila fila--hr${h.cerrado ? " is-cerrado" : ""}" data-dia="${d}"><label class="dia-chip"><input type="checkbox" data-abierto aria-label="${mayus(DIAS[d])}: abierto" ${h.cerrado ? "" : "checked"} /><span aria-hidden="true">${DIAS_C[d]}</span></label><select aria-label="${mayus(DIAS[d])}: abre"${dis}>${opcHoras(h.abre)}</select><span class="fila__a" aria-hidden="true">a</span><select aria-label="${mayus(DIAS[d])}: cierra"${dis}>${opcHoras(h.cierra)}</select><span class="fila__cerrado">Cerrado</span></div>`; };
    const tarjeta = (id, icono, t, d, cuerpo, cls = "") => `<section class="card ng-card${cls ? " " + cls : ""}" aria-labelledby="${id}"><header class="ng-card__h">${ico(icono)}<div><h2 id="${id}">${t}</h2><p>${d}</p></div></header>${cuerpo}</section>`;
    const durs = DURACIONES.includes(n.duracion) ? DURACIONES : [...DURACIONES, n.duracion].sort((a, b) => a - b);
    $("#vista").innerHTML = `
      <header class="vhead"><div><h1>Mi negocio</h1><p class="vhead__frase">Lo que ven tus clientes cuando reservan y las reglas de tu agenda.</p></div>
        <div class="vhead__acc"><p class="guardado" id="g-msg" role="status" aria-live="polite">Se guarda solo</p><a class="btn btn--line" id="g-web" href="${linkWeb(n.slug)}" target="_blank" rel="noopener">${ico("web")}Ver tu página web</a><a class="btn btn--line" id="g-ver" href="${linkPagina(n.slug)}" target="_blank" rel="noopener">${ico("afuera")}Ver la página de reservas</a></div></header>
      <form class="ng" id="f-neg" novalidate>
          ${tarjeta("ng-0", "negocio", "Tu negocio", "Lo primero que ven tus clientes al reservar.", `
            <div class="perfil">
              <div class="perfil__foto" id="g-foto-ver">${fotoPerfil(n.foto) ? `<img src="${fotoPerfil(n.foto)}" alt="Foto de perfil de ${esc(n.nombre)}" />` : `<span aria-hidden="true">${esc(iniciales(n.nombre))}</span>`}</div>
              <div class="perfil__acc">
                <div class="perfil__bot">
                  <label class="btn btn--line btn--sm" for="g-foto">${ico("camara")}<span id="g-foto-l">${n.foto ? "Cambiar foto" : "Subir foto"}</span></label>
                  <input class="sr-only" type="file" id="g-foto" accept="image/*" aria-describedby="g-foto-ayuda g-foto-err" />
                  <button type="button" class="btn btn--warn btn--sm" id="g-foto-quitar" ${n.foto ? "" : "hidden"}>Quitar</button>
                </div>
                <p class="field__help" id="g-foto-ayuda">El logo o una foto del lugar, en cuadrado.</p>
                <p class="field__err" id="g-foto-err" hidden></p>
              </div>
            </div>
            <div class="field campo"><label for="g-nombre">Nombre</label><input id="g-nombre" value="${esc(n.nombre)}" required autocomplete="organization" aria-describedby="g-nombre-err" /><p class="field__err" id="g-nombre-err" hidden>El negocio necesita un nombre.</p></div>
            <div class="field campo"><label for="g-rubro">Rubro</label><input id="g-rubro" list="rubros" value="${esc(n.rubro)}" autocomplete="off" /></div>
            <div class="field campo"><label for="g-wa">WhatsApp</label><input id="g-wa" type="tel" inputmode="tel" autocomplete="tel" value="${esc(n.whatsapp)}" /></div>
            <div class="field campo"><label for="g-dir">Dirección</label><input id="g-dir" value="${esc(n.direccion)}" autocomplete="street-address" placeholder="Calle y número…" /></div>
            <div class="field campo"><label for="g-ciudad">Ciudad</label><input id="g-ciudad" value="${esc(n.ciudad)}" autocomplete="address-level2" /></div>
            <div class="field campo campo--arriba"><label for="g-slug">Tu dirección en Bookea</label><div class="slug"><span>bookea.ar/</span><input id="g-slug" value="${esc(n.slug)}" autocapitalize="none" autocomplete="off" spellcheck="false" translate="no" aria-describedby="g-slug-err" /><button type="button" class="btn btn--ghost btn--sm" id="g-copiar">${icoCopiar("Copiar")}</button></div><p class="field__err" id="g-slug-err" hidden></p></div>`)}
          ${tarjeta("ng-3", "agenda", "Horario", "Los días y horas en que se puede reservar.", `
            <div class="filas filas--hr" id="g-hor">${ORDEN_DIAS.map(filaDia).join("")}</div>
            <p class="field__help">¿Cerrás después de medianoche? Elegí la hora igual (00:30).</p>`)}
          ${tarjeta("ng-7", "clientes", "Así te ven", `<span class="prev__lista" id="g-lista">Tu ficha en Bookea, con lo que vas cargando.</span>`, `<div class="prev" id="g-prev" aria-live="off"></div>
            <a class="prev__link" id="g-prev-link" href="${linkPagina(n.slug)}" target="_blank" rel="noopener"></a>`, "ng-card--prev")}
          ${serv ? tarjeta("ng-2", "agenda", "Servicios", "Lo que dura y lo que sale cada uno. Cada turno dura lo que su servicio.", `
            <div class="filas" id="g-svs">${n.servicios.map(filaSv).join("")}</div>
            <p class="field__err" id="g-svs-err" hidden></p>
            <button type="button" class="btn btn--ghost btn--sm agregar" id="g-sv-mas">${ico("mas")}Agregar servicio</button>`)
          + tarjeta("ng-4", "equipo", "Profesionales", "Cada uno tiene su propia agenda. Tildá los servicios que hace.", `
            <div class="filas" id="g-recs">${n.recursos.map(filaPro).join("")}</div>
            <p class="field__err" id="g-recs-err" hidden></p>
            <button type="button" class="btn btn--ghost btn--sm agregar" id="g-rec-mas">${ico("mas")}Agregar profesional</button>
            <p class="field__help">Para que alguien vea solo su agenda desde su celular, sumalo en <b>Equipo</b>.</p>`) : ""}
          ${serv ? "" : tarjeta("ng-2", "cancha", `Tus ${PLURAL_UNIDAD[U]}`, `Cada ${esc(u)} es una columna en tu agenda.`, `
            <div class="field campo"><label for="g-dur">Cada turno dura</label><select id="g-dur">${durs.map((d) => `<option value="${d}"${d === n.duracion ? " selected" : ""}>${durTexto(d)}</option>`).join("")}</select></div>
            <div class="filas${verDep ? " ver-dep" : ""}" id="g-recs">${n.recursos.map(filaRec).join("")}</div>
            <p class="field__err" id="g-recs-err" hidden></p>
            ${conDep ? `<div class="acciones">` : ""}<button type="button" class="btn btn--ghost btn--sm agregar" id="g-rec-mas">${ico("mas")}Agregar ${esc(u)}</button>${conDep ? `<button type="button" class="btn btn--ghost btn--sm" id="g-rec-dep"${verDep ? " hidden" : ""}>Canchas de otro deporte</button></div>` : ""}`)}
          ${serv ? "" : tarjeta("ng-4", "plata", "Precios por horario", "El precio depende de la hora en que empieza el turno.", `
            <div class="filas" id="g-frs">${n.franjas.map(filaFr).join("")}</div>
            <p class="field__err" id="g-frs-err" hidden></p>
            <button type="button" class="btn btn--ghost btn--sm agregar" id="g-fr-mas">${ico("mas")}Agregar franja</button>`)}
          ${tarjeta("ng-5", "candado", "Seña y cancelaciones", "La seña asegura el turno. Vos elegís cuánto y hasta cuándo.", `
            <div class="field campo"><label for="g-sena">Seña</label><div class="pre pre--fin"><input id="g-sena" type="number" inputmode="numeric" min="0" max="100" value="${n.senaPct}" aria-describedby="g-sena-ayuda" /><span aria-hidden="true">% del turno</span></div></div>
            <div class="field campo"><label for="g-canc">Cancelan hasta</label><div class="pre pre--fin"><input id="g-canc" type="number" inputmode="numeric" min="0" max="72" value="${n.cancelarHoras}" aria-label="Pueden cancelar hasta cuántas horas antes" /><span aria-hidden="true">horas antes</span></div></div>
            <label class="chk"><input type="checkbox" id="g-dev" ${n.devolverSena ? "checked" : ""} /> Si cancelan a tiempo, se les devuelve la seña</label>
            <p class="ng-ej" id="g-sena-ayuda"></p>`)}
          ${tarjeta("ng-mp", "plata", "Cobrar la seña con Mercado Pago", "La seña de cada turno que reservan en bookea.ar entra directo en tu cuenta de Mercado Pago.",
            `<div class="mpc" id="g-mp" aria-live="polite">${htmlMP()}</div>`, "ng-card--mp")}
          ${tarjeta("ng-8", "texto", "Sobre tu lugar", "Lo que leen en tu ficha antes de reservar.", `
            <div class="field ng-desc"><label for="g-desc" class="sr-only">Descripción del lugar</label><textarea id="g-desc" rows="4" maxlength="300" placeholder="Qué tiene tu lugar: canchas, servicios, si prestan equipo, cómo es el estacionamiento…" aria-describedby="g-desc-cuenta">${esc(n.descripcion || "")}</textarea><p class="field__help ng-cuenta" id="g-desc-cuenta"></p></div>`, "ng-card--desc")}
          ${tarjeta("ng-6", "pin", "Cómo llegar", "El link que abren tus clientes para llegar. Sale de tu dirección.", `
            <div class="field campo campo--arriba"><label for="g-mapa">Link de Google Maps (opcional)</label><input id="g-mapa" type="url" inputmode="url" autocomplete="off" value="${esc(n.mapa || "")}" placeholder="https://maps.app.goo.gl/…" autocapitalize="none" spellcheck="false" aria-describedby="g-mapa-ayuda g-mapa-err" />
              <p class="field__help" id="g-mapa-ayuda">En Google Maps tocá <b>Compartir</b> y pegá el link acá.</p>
              <p class="field__err" id="g-mapa-err" hidden>Pegá un link de Google Maps: empieza con https://maps.app.goo.gl o https://www.google.com/maps</p></div>
            <div class="mapa" id="g-mapa-ver"></div>`, "ng-card--ubi")}
      </form>`;
    const f = $("#f-neg");
    cargarMP();
    const msg = $("#g-msg");
    const estadoMsg = (tipo, html) => { msg.className = "guardado" + (tipo ? " " + tipo : ""); msg.innerHTML = html; };
    $("#g-copiar").addEventListener("click", async (e) => {
      const b = e.currentTarget, link = `https://bookea.ar/${slugDe($("#g-slug").value)}/reservar`;
      try { await navigator.clipboard.writeText(link); } catch { const i = $("#g-slug"); i.select(); try { document.execCommand("copy"); } catch {} }
      Mov.hecho(b, "Copiado"); aviso(`Link para reservar copiado: ${link}`);
    });
    // foto: se ve enseguida y se guarda sola
    let foto = fotoPerfil(n.foto);
    const pintarFoto = () => {
      $("#g-foto-ver").innerHTML = foto ? `<img src="${foto}" alt="Foto de perfil de ${esc($("#g-nombre").value || n.nombre)}" />` : `<span aria-hidden="true">${esc(iniciales($("#g-nombre").value || n.nombre))}</span>`;
      $("#g-foto-l").textContent = foto ? "Cambiar foto" : "Subir foto";
      $("#g-foto-quitar").hidden = !foto;
    };
    $("#g-foto").addEventListener("change", async (e) => {
      const a = e.target.files && e.target.files[0], err = $("#g-foto-err"); err.hidden = true;
      if (!a) return;
      if (!/^image\//.test(a.type)) { err.textContent = "Elegí una imagen (JPG o PNG)."; err.hidden = false; return; }
      if (a.size > 15 * 1024 * 1024) { err.textContent = "La imagen pesa más de 15 MB. Probá con otra."; err.hidden = false; return; }
      try { foto = await achicarFoto(a); pintarFoto(); $("#g-foto-ver").classList.remove("recien"); void $("#g-foto-ver").offsetWidth; $("#g-foto-ver").classList.add("recien"); programar(0); }
      catch { err.textContent = "No pudimos abrir esa imagen. Probá con otra."; err.hidden = false; }
      e.target.value = "";
    });
    $("#g-foto-quitar").addEventListener("click", () => { foto = ""; pintarFoto(); $("#g-foto").focus(); programar(0); });
    const cuentaDesc = () => { const l = $("#g-desc").value.length; $("#g-desc-cuenta").textContent = `${l} de 300 letras`; };
    cuentaDesc(); $("#g-desc").addEventListener("input", cuentaDesc);
    // ubicación: el botón de Google Maps se arma mientras escribís
    const pintarMapa = () => {
      const datos = { nombre: $("#g-nombre").value.trim(), direccion: $("#g-dir").value.trim(), ciudad: $("#g-ciudad").value.trim(), mapa: $("#g-mapa").value.trim() };
      if (datos.mapa && !MAPS_OK.test(datos.mapa)) datos.mapa = "";
      const url = linkMaps(datos), donde = [datos.direccion, datos.ciudad].filter(Boolean).join(", ");
      const pegado = $("#g-mapa").value.trim() && MAPS_OK.test($("#g-mapa").value.trim());
      $("#g-mapa-ver").innerHTML = url
        ? `<a class="mapa__a" href="${esc(url)}" target="_blank" rel="noopener" id="g-mapa-ir"><span class="mapa__pin">${ico("pin")}</span><span class="mapa__t"><b>${esc(donde || "Ubicación de Google Maps")}</b><small>Abrir en Google Maps${pegado ? " (con tu link)" : ""}</small></span>${ico("afuera")}</a>`
        : `<span class="mapa__pin">${ico("pin")}</span><div class="mapa__t"><b>Todavía sin ubicación</b><small>Completá la dirección para que tus clientes puedan llegar.</small></div>`;
    };
    pintarMapa(); ["#g-dir", "#g-ciudad", "#g-mapa", "#g-nombre"].forEach((id) => $(id).addEventListener("input", pintarMapa));
    $("#g-mapa").addEventListener("blur", (e) => { const v = e.target.value.trim(); marcar(e.target, "g-mapa-err", !!v && !MAPS_OK.test(v)); });
    const ayudaSena = () => {
      const p = serv ? +(($("#g-svs .pre input") || {}).value || 0) : n.franjas[0] ? +n.franjas[0].precio : 0, pc = +$("#g-sena").value || 0;
      $("#g-sena-ayuda").textContent = pc <= 0 ? "En 0 %, sin seña: los turnos se confirman al reservar, sin pasar por Mercado Pago."
        : (p ? `Con un ${serv ? "servicio" : "turno"} de ${plata(p)}, la seña es de ${plata(Math.round((p * pc) / 100 / 100) * 100)}.` : "")
          + (cobraSena() ? "" : `${p ? " " : ""}Se cobra cuando conectes Mercado Pago (abajo); mientras tanto, los turnos van sin seña.`);
      $("#g-sena-ayuda").hidden = !$("#g-sena-ayuda").textContent;
    };
    ayudaSena(); $("#g-sena").addEventListener("input", () => { ayudaSena(); pintarMP(); });
    f.addEventListener("click", (e) => {
      const q = e.target.closest("[data-quitar]"); if (q) { const fila = q.closest(".fila"), cont = fila.parentElement; fila.remove(); const sig = $("input, select", cont); sig && sig.focus(); if (serv) sincroChips(); programar(0); }
    });
    $("#g-rec-mas").addEventListener("click", () => {
      const c = $("#g-recs");
      c.insertAdjacentHTML("beforeend", serv ? filaPro({ id: "", nombre: `${U} ${c.children.length + 1}`, detalle: "", servicios: [] }) : filaRec({ id: "", nombre: `${U} ${c.children.length + 1}`, detalle: "" }));
      if (serv) sincroChips();
      $("input", c.lastElementChild).select(); programar(0);
    });
    const bDep = $("#g-rec-dep");
    if (bDep) bDep.addEventListener("click", () => { $("#g-recs").classList.add("ver-dep"); bDep.hidden = true; $("#g-recs select.fila__dep").focus(); });
    // Servicios: los chips de cada profesional siguen a la lista de servicios (un servicio nuevo viene tildado para todos)
    const svsForm = () => $$("#g-svs .fila").map((fila) => { const [a, b, c] = $$("input, select", fila); return { id: fila.dataset.id, nombre: a.value.trim(), min: +b.value, precio: Math.max(0, Math.round(+c.value || 0)) }; });
    const sincroChips = () => {
      const lista = svsForm();
      $$("#g-recs .fila--pro").forEach((fila) => {
        const cont = $(".pro-sv", fila), vistos = new Set((fila.dataset.vistos || "").split(",").filter(Boolean)), marcados = new Set($$("input:checked", cont).map((i) => i.value));
        cont.innerHTML = lista.map((x) => chipSv(x, marcados.has(x.id) || !vistos.has(x.id))).join("");
        fila.dataset.vistos = lista.map((x) => x.id).join(",");
      });
    };
    if (serv) {
      $("#g-sv-mas").addEventListener("click", () => {
        const c = $("#g-svs");
        c.insertAdjacentHTML("beforeend", filaSv({ id: `s${Date.now().toString(36)}`, nombre: "", min: 30, precio: "" }));
        sincroChips(); $("input", c.lastElementChild).focus();
      });
      $("#g-svs").addEventListener("input", sincroChips);
      $("#g-recs").addEventListener("input", (e) => { const fila = e.target.closest(".fila--pro"); if (fila && e.target.matches(".fila--pro__top input")) $(".pro-av", fila).textContent = iniciales(e.target.value); });
    }
    // la franja nueva arranca donde termina la anterior, por 3 horas; falta el precio
    const frMas = $("#g-fr-mas");
    frMas && frMas.addEventListener("click", () => {
      const c = $("#g-frs"), ult = c.lastElementChild, desde = ult ? $$("select", ult)[1].value : "09:00";
      c.insertAdjacentHTML("beforeend", filaFr({ desde, hasta: aHora(aMin(desde) + 180), precio: "" }));
      $(".pre input", c.lastElementChild).focus();
    });
    $$("[data-abierto]", f).forEach((c) => c.addEventListener("change", () => { const fila = c.closest(".fila"); fila.classList.toggle("is-cerrado", !c.checked); $$("select", fila).forEach((i) => (i.disabled = !c.checked)); }));
    // lo que hay en pantalla al abrir: si al salir cambió algo, se guarda solo (ver salirNegocio)
    const estado = () => JSON.stringify([foto, ...$$("input, select, textarea", f).map((e) => (e.type === "checkbox" ? e.checked : e.value))]);
    let inicial = estado();
    // cada cambio se guarda solo, un segundo después de que se deja de escribir (pedido del dueño, 19/11: sin "Guardar cambios")
    let espera = null;
    const pintarPrev = () => {
      const nombre = $("#g-nombre").value.trim() || n.nombre, lugar = [$("#g-rubro").value.trim(), $("#g-ciudad").value.trim()].filter(Boolean).join(" · ");
      const precios = $$(serv ? "#g-svs .pre input" : "#g-frs .pre input").map((i) => +i.value || 0).filter(Boolean), desde = precios.length ? Math.min(...precios) : 0;
      const pc = Math.min(100, Math.max(0, +$("#g-sena").value || 0)), desc = $("#g-desc").value.trim();
      const dur = serv ? 0 : +$("#g-dur").value || n.duracion, hoyD = dow(ahora().fecha), filaHoy = $(`#g-hor .fila[data-dia="${hoyD}"]`), horas = [];
      if (!serv && filaHoy && $("[data-abierto]", filaHoy).checked) {
        const [a, c] = $$("select", filaHoy).map((x) => aMin(x.value)), hasta = c <= a ? c + 1440 : c; // cierra pasada la medianoche
        for (let t = a; t + dur <= hasta && horas.length < 96; t += dur) horas.push(t % 1440);
      }
      const verHoras = horas.slice(0, 8);
      $("#g-prev").innerHTML = `
        <div class="prev__top"><div class="prev__foto">${foto ? `<img src="${foto}" alt="" />` : `<span aria-hidden="true">${esc(iniciales(nombre))}</span>`}</div>
          <div class="prev__t"><b>${esc(nombre)}</b><small>${esc(lugar || "Completá el rubro y la ciudad")}</small></div></div>
        ${desc ? `<p class="prev__desc">${esc(desc)}</p>` : ""}
        ${serv ? prevServicios(filaHoy, hoyD) : `<div class="prev__hoy"><p>${horas.length ? `Hoy, ${DIAS[hoyD]}: ${plural(horas.length, "turno", "turnos")} de ${durCorto(dur)}` : `Hoy, ${DIAS[hoyD]}, está cerrado`}</p>
          ${horas.length ? `<ul class="prev__horas">${verHoras.map((t) => `<li>${aHora(t)}</li>`).join("")}${horas.length > verHoras.length ? `<li class="prev__mas">+${horas.length - verHoras.length}</li>` : ""}</ul>` : ""}</div>`}
        <dl class="prev__datos">${serv ? `<div><dt>Servicios</dt><dd>${svsForm().length}</dd></div>` : `<div><dt>Turnos de</dt><dd>${durCorto(+$("#g-dur").value)}</dd></div>`}<div><dt>Desde</dt><dd>${desde ? plata(desde) : "Sin precio"}</dd></div><div><dt>Seña</dt><dd>${pc <= 0 || !cobraSena() ? "Sin seña" : desde ? plata(senaDe({ senaPct: pc }, desde)) : `${pc} %`}</dd></div></dl>`;
      const sl = esc(slugDe($("#g-slug").value) || n.slug);
      $("#g-prev-link").innerHTML = `${ico("afuera")}<span>bookea.ar/<b>${sl}</b>/reservar</span>`;
      // ¿Aparece en la lista de bookea.ar? Pedido del dueño (27/11): con ciudad y teléfono "sí o sí", y no las cuentas
      // del equipo de Bookea (como en_la_lista() de la base). Con su link se abre igual.
      const faltan = [$("#g-wa").value.replace(/\D/g, "").length < 8 && "tu WhatsApp", !$("#g-ciudad").value.trim() && "la ciudad"].filter(Boolean);
      const equipo = store.modo === "nube" && YO && YO.admin && YO.rol === "dueno";
      const deMPPrueba = MPE && MPE.conectado && !MPE.reconectar && MPE.real === false && pc > 0;
      const lista = $("#g-lista");
      lista.classList.toggle("prev__lista--falta", !!faltan.length && !equipo);
      lista.innerHTML = equipo ? `${ico("candado")}<span>Es una cuenta del equipo de Bookea: no aparece en la lista de bookea.ar (sí con su link).</span>`
        : faltan.length ? `${ico("pin")}<span>Para aparecer en la lista de bookea.ar, cargá ${faltan.join(" y ")}.</span>`
        : deMPPrueba ? `${ico("candado")}<span>Con una cuenta de prueba de Mercado Pago no aparecés en la lista (sí con tu link).</span>`
        : `${ico("check")}<span>Aparecés en la lista de bookea.ar.</span>`;
      $("#g-prev-link").href = $("#g-ver").href = linkPagina(n.slug); // el link guardado (el que se está escribiendo todavía no existe)
    };
    // Servicios: hoy abre de tal a tal hora, y los servicios con lo que duran y lo que salen
    const prevServicios = (filaHoy, hoyD) => {
      const abre = filaHoy && $("[data-abierto]", filaHoy).checked, [a, c] = filaHoy ? $$("select", filaHoy).map((x) => x.value) : [];
      const lista = svsForm().filter((x) => x.nombre), ver = lista.slice(0, 3);
      return `<div class="prev__hoy"><p>${abre ? `Hoy, ${DIAS[hoyD]}: de ${a} a ${c}` : `Hoy, ${DIAS[hoyD]}, está cerrado`}</p>
        ${ver.length ? `<ul class="prev__svs">${ver.map((x) => `<li><span>${esc(x.nombre)}</span><small>${durCorto(x.min)}${x.precio ? ` · ${plata(x.precio)}` : ""}</small></li>`).join("")}${lista.length > ver.length ? `<li class="prev__mas">y ${plural(lista.length - ver.length, "servicio más", "servicios más")}</li>` : ""}</ul>` : ""}</div>`;
    };
    const programar = (ms = 1100) => { pintarPrev(); clearTimeout(espera); espera = setTimeout(() => { espera = null; if (estado() !== inicial) guardar({ auto: true }); }, ms); };
    f.addEventListener("input", () => programar()); f.addEventListener("change", () => programar());
    pintarPrev(); alCambiarMP = () => { pintarPrev(); ayudaSena(); };
    const guardar = async ({ auto = false } = {}) => {
      // lo que hay en pantalla al guardar: si se sigue escribiendo mientras se guarda, eso se guarda después
      const foto0 = estado();
      const slugAntes = n.slug;
      const nombre = $("#g-nombre").value.trim(), slug = slugDe($("#g-slug").value);
      const svs = serv ? svsForm() : null;
      const recs = serv
        ? $$("#g-recs .fila--pro").map((fila, i) => {
          const marcados = $$(".pro-sv input:checked", fila).map((x) => x.value);
          // todos tildados = hace todos (también los que se agreguen después); vacío lo frena la revisión de abajo
          return { id: fila.dataset.id || `r${Date.now().toString(36)}${i}`, nombre: $(".fila--pro__top input", fila).value.trim() || `${U} ${i + 1}`, detalle: fila.dataset.detalle || "", servicios: marcados.length === svs.length ? [] : marcados, ninguno: !marcados.length };
        })
        : $$("#g-recs .fila").map((fila, i) => {
          const [a, b] = $$("input", fila), sd = $("select.fila__dep", fila), dep = sd ? sd.value : "";
          // el deporte se guarda solo si no es el del negocio (así un negocio de un solo deporte queda igual que siempre)
          return { id: fila.dataset.id || `r${Date.now().toString(36)}${i}`, nombre: a.value.trim() || `${U} ${i + 1}`, detalle: b.value.trim(),
            ...(dep && dep !== deporteBase($("#g-rubro").value) ? { deporte: dep } : {}) };
        });
      const frs = serv ? n.franjas : $$("#g-frs .fila").map((fila) => { const [a, b, c] = $$("select, input", fila); return { desde: a.value, hasta: b.value, precio: Math.max(0, Math.round(+c.value || 0)) }; });
      const hoy = ahora().fecha;
      const quitados = n.recursos.filter((r) => !recs.some((x) => x.id === r.id));
      const conTurnos = quitados.filter((r) => RES.some((x) => x.recurso === r.id && x.fecha >= hoy && ocupa(x) && esTurno(x)));
      const ok = [
        marcar($("#g-nombre"), "g-nombre-err", !nombre),
        marcar($("#g-slug"), "g-slug-err", LINKS_DE_BOOKEA.includes(slug) && "Ese link es de una página de Bookea. Probá con otro."),
        marcar($("#g-mapa"), "g-mapa-err", !!$("#g-mapa").value.trim() && !MAPS_OK.test($("#g-mapa").value.trim())),
      ];
      const eR = $("#g-recs-err"), eF = $(serv ? "#g-svs-err" : "#g-frs-err");
      eR.hidden = eF.hidden = true;
      if (!recs.length) { eR.textContent = "Necesitás al menos uno para tomar reservas."; eR.hidden = false; ok.push(false); }
      else if (conTurnos.length) { eR.textContent = `${conTurnos.map((r) => r.nombre).join(" y ")} tiene turnos de hoy en adelante. Cancelalos antes de quitarlo.`; eR.hidden = false; ok.push(false); }
      else if (serv && recs.some((r) => r.ninguno)) { eR.textContent = `Tildá al menos un servicio de ${recs.filter((r) => r.ninguno).map((r) => r.nombre).join(" y de ")}.`; eR.hidden = false; ok.push(false); }
      if (serv) {
        if (!svs.length) { eF.textContent = "Necesitás al menos un servicio para tomar reservas."; eF.hidden = false; ok.push(false); }
        else if (svs.some((x) => !x.nombre || !x.precio)) { eF.textContent = "Cada servicio necesita su nombre y su precio."; eF.hidden = false; ok.push(false); }
      } else if (!frs.length) { eF.textContent = "Necesitás al menos una franja con su precio."; eF.hidden = false; ok.push(false); }
      else if (frs.some((x) => !x.precio)) { eF.textContent = "Cada franja necesita su precio."; eF.hidden = false; ok.push(false); }
      recs.forEach((r) => delete r.ninguno);
      if (ok.includes(false)) { estadoMsg("err", "Revisá los campos marcados"); const p = $(".is-invalid", f) || $(".field__err:not([hidden])", f); if (!auto && p) p.scrollIntoView({ block: "center" }); return false; }
      Object.assign(n, {
        nombre, rubro: $("#g-rubro").value.trim(), ciudad: $("#g-ciudad").value.trim(), direccion: $("#g-dir").value.trim(),
        whatsapp: $("#g-wa").value.trim(), slug, recursos: recs, franjas: frs,
        // servicios: el turno más corto es la duración del negocio (la usan los turnos de antes, sin servicio)
        duracion: serv ? Math.min(...svs.map((x) => x.min)) : +$("#g-dur").value, ...(serv ? { servicios: svs } : {}),
        foto, descripcion: $("#g-desc").value.trim().slice(0, 300), mapa: $("#g-mapa").value.trim(),
        senaPct: Math.min(100, Math.max(0, Math.round(+$("#g-sena").value || 0))), cancelarHoras: Math.max(0, Math.round(+$("#g-canc").value || 0)),
        devolverSena: $("#g-dev").checked,
      });
      $$("#g-hor .fila").forEach((fila) => { const d = +fila.dataset.dia, [a, b] = $$("select", fila); n.horario[d] = { abre: a.value || "09:00", cierra: b.value || "21:00", cerrado: !$("[data-abierto]", fila).checked }; });
      estadoMsg("", "Guardando…");
      let r = await sincronizar();
      if (!r.ok && r.error === "slug") {
        // el link ya es de otro negocio: se deja el de antes y se guarda todo lo demás
        n.slug = slugAntes;
        r = await sincronizar();
        pintarLado();
        marcar($("#g-slug"), "g-slug-err", "Ese link ya lo usa otro negocio. Probá con otro.");
        estadoMsg("err", r.ok ? "Guardamos todo menos el link" : "No se pudo guardar. " + esc(MENSAJES[r.error] || MENSAJES.otro));
        if (!auto) $("#g-slug").scrollIntoView({ block: "center" });
        inicial = foto0; // lo demás quedó guardado: el link se queda como estaba y no traba el salir
        return r.ok;
      }
      if (!r.ok) { estadoMsg("err", "No se pudo guardar. " + esc(MENSAJES[r.error] || MENSAJES.otro)); return false; }
      if (store.modo === "local" && local.get(CLAVE) && foto && !local.get(CLAVE).includes(foto.slice(-40))) { n.foto = ""; aviso("No entró la foto en este navegador. Probá con una más chica."); }
      pintarLado();
      // las filas nuevas quedan con su id: el próximo guardado no las toma como otras
      $$("#g-recs .fila").forEach((fila, i) => { if (recs[i]) fila.dataset.id = recs[i].id; });
      inicial = foto0;
      estadoMsg("ok", tilde() + "Guardado");
      if (estado() !== inicial) programar(); // cambiaron algo mientras se guardaba
      return true;
    };
    f.addEventListener("submit", (e) => { e.preventDefault(); guardar(); });
    salirNegocio = async () => { clearTimeout(espera); return estado() === inicial ? true : guardar(); };
  };

  // ---------- Tu página (bookea.ar/nombre), pedido del dueño 21/11, rehecha el 25/11 ----------
  // La página web del negocio, que es suya y no de Bookea: portada con su logo, una frase, su historia, sus características
  // (las de Mi negocio y los servicios que marca acá), fotos, dónde queda, sus redes y al final un botón para reservar.
  // Cada cambio se guarda solo.
  // Las fotos van a Supabase Storage (modo nube) o, en el modo de prueba, achicadas dentro de este navegador.
  const FOTOS_MAX = 6;
  // las tres tarjetas anchas de la página (26/11): cada una con una o dos fotos (pagina.tarjetas)
  const TARJETAS_PG = [["lugar", "El lugar", "Las canchas, el lugar"], ["serv", "Servicios", "Vestuarios, buffet, quincho…"], ["ubi", "Dónde estamos", "La entrada, el frente"]];
  // Los servicios que se pueden marcar (los mismos nombres que AM en sitio.js, que es quien los muestra)
  const SERVICIOS = [["est", "Estacionamiento"], ["vest", "Vestuarios"], ["duchas", "Duchas"], ["pileta", "Pileta"], ["quincho", "Quincho"], ["buf", "Buffet"], ["parr", "Parrilla"],
    ["wifi", "Wi-Fi"], ["mate", "Café y mate"], ["qr", "Pago con QR"], ["tv", "TV y música"], ["aire", "Aire acondicionado"],
    ["led", "Iluminación LED"], ["luz", "Iluminación nocturna"], ["cesped", "Césped sintético"], ["polvo", "Polvo de ladrillo"],
    ["palas", "Alquiler de paletas"], ["raq", "Alquiler de raquetas"], ["clases", "Clases"], ["torneos", "Torneos"], ["cumple", "Cumpleaños"]];
  const achicarImagen = (archivo, max, conTransparencia = false) => new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const quiere = conTransparencia ? "image/webp" : "image/jpeg";
      c.toBlob((b) => {
        if (b && b.type === quiere) return ok(b);
        c.toBlob((b2) => (b2 ? ok(b2) : mal(new Error("imagen"))), conTransparencia ? "image/png" : "image/jpeg", 0.85);
      }, quiere, 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("no es una imagen")); };
    img.src = url;
  });
  // "https://www.instagram.com/losalamos/?hl=es" o "@losalamos" → "losalamos" (igual que red_social en la base)
  const usuarioRed = (t) => String(t || "").trim().replace(/^(https?:\/\/)?(www\.|m\.)?(instagram\.com|tiktok\.com|facebook\.com|fb\.com)\//i, "").split("/")[0].split("?")[0].replace(/[^A-Za-z0-9._-]/g, "").slice(0, 60);
  // La página de un negocio la arma solo el equipo de Bookea, desde Solicitudes → "Editar su página" (pedido del dueño,
  // 25/11: "son todas iguales, solo cambia lo que caracteriza a cada lugar", "lo voy a cargar yo" y "lo voy a vender como
  // un servicio más"). Guarda solo la página (guardar_pagina) y las fotos van a la carpeta de ese negocio. El dueño y su
  // equipo no la editan: en Mi negocio tienen "Ver tu página web".
  let PAGINA_DE = null;
  VISTAS.paginade = () => VISTAS.pagina(PAGINA_DE);
  VISTAS.pagina = (otro) => {
    const n = otro || NEG;
    const pg = Object.assign({ frase: "", historia: "", logo: "", portada: "", galeria: [], instagram: "", tiktok: "", facebook: "", mostrar_whatsapp: false, servicios: [] }, n.pagina || {});
    if (!Array.isArray(pg.galeria)) pg.galeria = [];
    if (!Array.isArray(pg.servicios)) pg.servicios = [];
    const tj0 = pg.tarjetas && typeof pg.tarjetas === "object" ? pg.tarjetas : {};
    pg.tarjetas = Object.fromEntries(TARJETAS_PG.map(([k]) => [k, (Array.isArray(tj0[k]) ? tj0[k] : []).slice(0, 2)]));
    const MAX = store.modo === "nube" ? { portada: 1920, galeria: 1600, logo: 512 } : { portada: 960, galeria: 640, logo: 256 };
    const tarjeta = (id, icono, t, d, cuerpo, cls = "") => `<section class="card ng-card${cls ? " " + cls : ""}" aria-labelledby="${id}"><header class="ng-card__h">${ico(icono)}<div><h2 id="${id}">${t}</h2><p>${d}</p></div></header>${cuerpo}</section>`;
    const red = (id, rot, pre, val) => `<div class="field campo"><label for="${id}">${rot}</label><div class="slug"><span>${pre}</span><input id="${id}" value="${esc(val)}" autocapitalize="none" autocomplete="off" spellcheck="false" translate="no" /></div></div>`;
    $("#vista").innerHTML = `
      <header class="vhead"><div>${otro ? `<button type="button" class="btn btn--line btn--sm p-volver" id="p-volver">${ico("izq")}Volver a Solicitudes</button>` : ""}
        <h1>${otro ? `Página de ${esc(n.nombre)}` : "Tu página"}</h1><p class="vhead__frase">${otro ? `Estás armando la página de ${esc(n.nombre)} como equipo de Bookea: sus fotos, su historia y sus servicios. Lo demás (canchas, horarios, dirección) sale de su Mi negocio. Cada cambio se guarda solo.` : "Tu página web en Bookea: tu logo, tus fotos, tu historia y dónde estás, con un botón para reservar al final. Cada cambio se guarda solo."}</p></div>
        <div class="vhead__acc"><p class="guardado" id="p-msg" role="status" aria-live="polite">Se guarda solo</p><a class="btn btn--line" id="p-ver" href="${linkWeb(n.slug)}" target="_blank" rel="noopener">${ico("afuera")}${otro ? "Ver su página" : "Ver tu página"}</a></div></header>
      <form class="ng pg" id="f-pag" novalidate>
        ${tarjeta("pg-1", "camara", "Portada y logo", "Lo primero que se ve: una foto horizontal del lugar, a todo el ancho, con tu logo arriba.", `
          <div class="port" id="p-port"></div>
          <div class="port__acc">
            <label class="btn btn--line btn--sm" for="p-portada">${ico("camara")}<span id="p-portada-l"></span></label>
            <input class="sr-only" type="file" id="p-portada" accept="image/*" />
            <label class="btn btn--line btn--sm" for="p-logo">${ico("negocio")}<span id="p-logo-l"></span></label>
            <input class="sr-only" type="file" id="p-logo" accept="image/*" />
            <button type="button" class="btn btn--warn btn--sm" id="p-portada-quitar">Quitar portada</button>
            <button type="button" class="btn btn--warn btn--sm" id="p-logo-quitar">Quitar logo</button>
          </div>
          <p class="field__help">Sin logo se ven tus iniciales; sin portada, un fondo oscuro liso.</p>
          <p class="field__err" id="p-port-err" hidden></p>`, "pg-card--port")}
        ${tarjeta("pg-2", "afuera", "Tus links", "Para compartir en Instagram, WhatsApp o un QR en el mostrador.", `
          <div class="pg-link"><p>Tu página</p><a href="${linkWeb(n.slug)}" target="_blank" rel="noopener">bookea.ar/<b>${esc(n.slug)}</b></a><button type="button" class="btn btn--line btn--sm" data-copiar="https://bookea.ar/${esc(n.slug)}">${icoCopiar("Copiar")}</button></div>
          <div class="pg-link"><p>Para reservar directo</p><a href="${linkPagina(n.slug)}" target="_blank" rel="noopener">bookea.ar/<b>${esc(n.slug)}</b>/reservar</a><button type="button" class="btn btn--line btn--sm" data-copiar="https://bookea.ar/${esc(n.slug)}/reservar">${icoCopiar("Copiar")}</button></div>
          <p class="pg-link__nota">El de reservar va directo a tus horarios libres: sirve para el botón "Reservar" de Instagram o la respuesta automática de WhatsApp. El nombre se cambia en Mi negocio.</p>`, "ng-card--prev pg-card--links")}
        ${tarjeta("pg-3", "texto", "Tu historia", "Una frase corta para la portada y la historia del lugar.", `
          <div class="field campo campo--arriba"><label for="p-frase">Frase de la portada</label><input id="p-frase" maxlength="160" value="${esc(pg.frase)}" placeholder="Por ejemplo: Pádel entre álamos, desde 2010" /></div>
          <div class="field campo campo--arriba ng-desc"><label for="p-historia">Historia</label><textarea id="p-historia" maxlength="3000" placeholder="Cómo empezó el lugar, qué lo hace distinto, quiénes lo atienden…">${esc(pg.historia)}</textarea><p class="field__help ng-cuenta" id="p-historia-cuenta"></p></div>`, "ng-card--desc")}
        ${tarjeta("pg-4", "ig", "Redes y contacto", "Se ven al final de tu página. Podés pegar el link entero.", `
          ${red("p-ig", "Instagram", "instagram.com/", pg.instagram)}
          ${red("p-tt", "TikTok", "tiktok.com/@", pg.tiktok)}
          ${red("p-fb", "Facebook", "facebook.com/", pg.facebook)}
          <label class="check-pg"><input type="checkbox" id="p-wa" ${pg.mostrar_whatsapp ? "checked" : ""} ${n.whatsapp ? "" : "disabled"} /><span>${n.whatsapp ? `Mostrar mi WhatsApp (${esc(n.whatsapp)})` : "Mostrar mi WhatsApp (cargalo primero en Mi negocio)"}</span></label>`)}
        ${tarjeta("pg-6", "check", "Servicios del lugar", "Marcá lo que tiene el lugar: se ven en la tarjeta Servicios de la página.", `
          <div class="servp" role="group" aria-label="Servicios del lugar">${SERVICIOS.map(([k, t]) => `<label class="servp__i"><input type="checkbox" value="${k}" ${pg.servicios.includes(k) ? "checked" : ""} /><span>${t}</span></label>`).join("")}</div>`, "pg-card--serv")}
        ${tarjeta("pg-7", "camara", "Fotos de las tarjetas", "La página tiene tres tarjetas anchas: el lugar, los servicios y dónde está. Cada una lleva una o dos fotos al costado; si no tiene, usa una de las fotos del lugar.", `
          <div class="tjp">${TARJETAS_PG.map(([k, t, d]) => `<div class="tjp__g"><p class="tjp__t"><b>${t}</b><span>${d}</span></p><div class="galp galp--tj" id="p-tj-${k}"></div><input class="sr-only" type="file" id="p-tjf-${k}" accept="image/*" multiple /></div>`).join("")}</div>
          <p class="field__err" id="p-tj-err" hidden></p>`, "pg-card--gal")}
        ${tarjeta("pg-5", "camara", "Fotos del lugar", `Hasta ${FOTOS_MAX}. Si una tarjeta no tiene fotos propias, usa una de estas; abajo de todo se ven hasta tres más, en una fila.`, `
          <div class="galp" id="p-gal"></div>
          <input class="sr-only" type="file" id="p-fotos" accept="image/*" multiple />
          <p class="field__err" id="p-gal-err" hidden></p>`, "pg-card--gal")}
      </form>`;
    const f = $("#f-pag"), msg = $("#p-msg");
    const estadoMsg = (tipo, html) => { msg.className = "guardado" + (tipo ? " " + tipo : ""); msg.innerHTML = html; };
    const pintarPort = () => {
      const nom = esc(n.nombre), fr = esc($("#p-frase").value.trim());
      $("#p-port").innerHTML = `${pg.portada ? `<img class="port__bg" src="${esc(pg.portada)}" alt="" />` : ""}
        <div class="port__in"><span class="port__logo${pg.logo ? " has-img" : ""}">${pg.logo ? `<img src="${esc(pg.logo)}" alt="Logo de ${nom}" />` : `<span aria-hidden="true">${esc(iniciales(n.nombre))}</span>`}</span>
          <b>${nom}</b>${fr ? `<small>${fr}</small>` : ""}</div><span class="port__bookea" aria-hidden="true">Bookea</span>`;
      $("#p-port").classList.toggle("has-foto", !!pg.portada);
      $("#p-portada-l").textContent = pg.portada ? "Cambiar portada" : "Subir portada";
      $("#p-logo-l").textContent = pg.logo ? "Cambiar logo" : "Subir logo";
      $("#p-portada-quitar").hidden = !pg.portada; $("#p-logo-quitar").hidden = !pg.logo;
    };
    const pintarGal = () => {
      $("#p-gal").innerHTML = pg.galeria.map((u, i) => `<figure class="galp__f"><img src="${esc(u)}" alt="Foto ${i + 1} del lugar" loading="lazy" /><button type="button" class="quitar" data-foto="${i}" aria-label="Quitar la foto ${i + 1}">${ico("x")}</button></figure>`).join("")
        + (pg.galeria.length < FOTOS_MAX ? `<label class="galp__mas" for="p-fotos">${ico("mas")}<span>Agregar fotos</span></label>` : "");
    };
    const pintarTj = (k) => {
      const l = pg.tarjetas[k];
      $(`#p-tj-${k}`).innerHTML = l.map((u, i) => `<figure class="galp__f"><img src="${esc(u)}" alt="Foto ${i + 1} de la tarjeta" loading="lazy" /><button type="button" class="quitar" data-quitar-tj="${i}" aria-label="Quitar la foto ${i + 1}">${ico("x")}</button></figure>`).join("")
        + (l.length < 2 ? `<label class="galp__mas" for="p-tjf-${k}">${ico("mas")}<span>${l.length ? "Otra foto" : "Agregar foto"}</span></label>` : "");
    };
    const cuenta = () => { $("#p-historia-cuenta").textContent = `${$("#p-historia").value.length} de 3000 letras`; };
    pintarPort(); pintarGal(); TARJETAS_PG.forEach(([k]) => pintarTj(k)); cuenta();
    const leer = () => ({
      frase: $("#p-frase").value.trim().slice(0, 160), historia: $("#p-historia").value.trim().slice(0, 3000),
      logo: pg.logo, portada: pg.portada, galeria: pg.galeria.slice(0, FOTOS_MAX),
      instagram: usuarioRed($("#p-ig").value), tiktok: usuarioRed($("#p-tt").value), facebook: usuarioRed($("#p-fb").value),
      mostrar_whatsapp: !!n.whatsapp && $("#p-wa").checked,
      servicios: $$("#f-pag .servp input:checked").map((i) => i.value),
      tarjetas: Object.fromEntries(TARJETAS_PG.map(([k]) => [k, pg.tarjetas[k].slice(0, 2)])),
    });
    const estado = () => JSON.stringify(leer());
    let inicial = estado(), espera = null;
    const guardar = async () => {
      clearTimeout(espera); espera = null;
      const nueva = leer();
      if (JSON.stringify(nueva) === inicial) { estadoMsg("ok", tilde() + "Guardado"); return true; }
      const antes = n.pagina;
      n.pagina = nueva;
      estadoMsg("", "Guardando…");
      const r = otro ? await store.guardarPaginaDe(n.id, nueva) : await sincronizar();
      if (!r.ok) { n.pagina = antes; estadoMsg("err", "No se pudo guardar. " + motivo(r)); return false; }
      // modo de prueba: si una foto no entró en el navegador, se avisa
      const ultima = [nueva.portada, nueva.logo, ...nueva.galeria].filter(Boolean).pop();
      if (store.modo === "local" && ultima && local.get(CLAVE) && !local.get(CLAVE).includes(ultima.slice(-40))) aviso("No entró la foto en este navegador. Probá con una más chica.");
      inicial = JSON.stringify(nueva);
      estadoMsg("ok", tilde() + "Guardado");
      return true;
    };
    const programar = (ms = 1100) => { clearTimeout(espera); espera = setTimeout(guardar, ms); };
    f.addEventListener("input", (e) => { if (e.target.id === "p-historia") cuenta(); if (e.target.id === "p-frase") pintarPort(); programar(); });
    f.addEventListener("change", (e) => { if (e.target.type !== "file") programar(); });
    f.addEventListener("submit", (e) => { e.preventDefault(); guardar(); });
    // las redes quedan como usuario apenas se sale del campo
    ["#p-ig", "#p-tt", "#p-fb"].forEach((id) => $(id).addEventListener("blur", (e) => { e.target.value = usuarioRed(e.target.value); }));
    // fotos: se achican, se suben y la página se guarda enseguida; la que se reemplaza o se quita, se borra
    const subir = async (archivo, tipo, err) => {
      err.hidden = true;
      if (!/^image\//.test(archivo.type)) { err.textContent = "Elegí una imagen (JPG, PNG o WEBP)."; err.hidden = false; return ""; }
      if (archivo.size > 20 * 1024 * 1024) { err.textContent = "La imagen pesa más de 20 MB. Probá con otra."; err.hidden = false; return ""; }
      let blob;
      try { blob = await achicarImagen(archivo, MAX[tipo], tipo === "logo"); } catch { err.textContent = "No pudimos abrir esa imagen. Probá con otra."; err.hidden = false; return ""; }
      const r = await store.subirFoto(blob, tipo, otro ? n.id : undefined);
      if (!r.ok) { err.innerHTML = "No se pudo subir la foto. " + motivo(r); err.hidden = false; return ""; }
      return r.url;
    };
    const cambiarFoto = (tipo) => async (e) => {
      const a = e.target.files && e.target.files[0]; e.target.value = "";
      if (!a) return;
      estadoMsg("", "Subiendo la foto…");
      const url = await subir(a, tipo, $("#p-port-err"));
      if (!url) return estadoMsg("err", "Revisá la foto");
      const vieja = pg[tipo]; pg[tipo] = url; pintarPort();
      if (await guardar() && vieja) store.borrarFoto(vieja, otro ? n.id : undefined);
    };
    $("#p-portada").addEventListener("change", cambiarFoto("portada"));
    $("#p-logo").addEventListener("change", cambiarFoto("logo"));
    const quitarFoto = (tipo) => async () => { const vieja = pg[tipo]; pg[tipo] = ""; pintarPort(); if (await guardar() && vieja) store.borrarFoto(vieja, otro ? n.id : undefined); };
    $("#p-portada-quitar").addEventListener("click", quitarFoto("portada"));
    $("#p-logo-quitar").addEventListener("click", quitarFoto("logo"));
    $("#p-fotos").addEventListener("change", async (e) => {
      const lista = [...(e.target.files || [])].slice(0, FOTOS_MAX - pg.galeria.length); e.target.value = "";
      if (!lista.length) return;
      estadoMsg("", lista.length > 1 ? `Subiendo ${lista.length} fotos…` : "Subiendo la foto…");
      for (const a of lista) { const url = await subir(a, "galeria", $("#p-gal-err")); if (url) { pg.galeria.push(url); pintarGal(); } }
      await guardar();
    });
    $("#p-gal").addEventListener("click", async (e) => {
      const b = e.target.closest("[data-foto]"); if (!b) return;
      const [vieja] = pg.galeria.splice(+b.dataset.foto, 1); pintarGal();
      const sig = $("[data-foto], .galp__mas", $("#p-gal")); sig && sig.focus();
      if (await guardar() && vieja) store.borrarFoto(vieja, otro ? n.id : undefined);
    });
    // las fotos de cada tarjeta: hasta dos; se suben y se guarda enseguida; la que se quita, se borra
    TARJETAS_PG.forEach(([k]) => {
      $(`#p-tjf-${k}`).addEventListener("change", async (e) => {
        const lista = [...(e.target.files || [])].slice(0, 2 - pg.tarjetas[k].length); e.target.value = "";
        if (!lista.length) return;
        estadoMsg("", lista.length > 1 ? `Subiendo ${lista.length} fotos…` : "Subiendo la foto…");
        for (const a of lista) { const url = await subir(a, "galeria", $("#p-tj-err")); if (url) { pg.tarjetas[k].push(url); pintarTj(k); } }
        await guardar();
      });
      $(`#p-tj-${k}`).addEventListener("click", async (e) => {
        const b = e.target.closest("[data-quitar-tj]"); if (!b) return;
        const [vieja] = pg.tarjetas[k].splice(+b.dataset.quitarTj, 1); pintarTj(k);
        const sig = $("[data-quitar-tj], .galp__mas", $(`#p-tj-${k}`)); sig && sig.focus();
        if (await guardar() && vieja) store.borrarFoto(vieja, otro ? n.id : undefined);
      });
    });
    $$("[data-copiar]", f).forEach((b) => b.addEventListener("click", async () => {
      const link = b.dataset.copiar;
      try { await navigator.clipboard.writeText(link); } catch { /* sin portapapeles: el link se ve igual */ }
      Mov.hecho(b, "Copiado"); aviso(`Link copiado: ${link}`);
    }));
    salirNegocio = async () => { clearTimeout(espera); return estado() === inicial ? true : guardar(); };
    if (otro) $("#p-volver").addEventListener("click", async () => { if (await dejarNegocio("solicitudes")) ir("solicitudes"); });
  };

  // ---------- Torneos (pedido del dueño, 4/12) ----------
  // El club arma sus torneos: las categorías con su formato (zonas de 3 o de 4 y cuadro, eliminación directa o todos
  // contra todos), las parejas (se inscriben solas en bookea.ar o las carga el club), el sorteo y los resultados.
  // Las zonas, las posiciones y el cuadro los calcula torneos.js (el mismo que usa la página): al cargar un resultado,
  // el que gana avanza solo. Lo público: bookea.ar/club/link-del-torneo.
  const TT = window.BookeaTorneos;
  const TV = { sel: null, cat: null, datos: null };
  const torneoSel = () => (TV.datos && TV.sel ? TV.datos.torneos.find((x) => x.id === TV.sel) : null);
  const parejasDe = (t, cat) => (TV.datos ? TV.datos.parejas.filter((p) => p.torneo === t.id && (!cat || p.cat === cat)) : []);
  const linkTorneo = (t) => (NUBE ? `https://bookea.ar/${NEG.slug}/${t.link}` : `index.html?pagina=${encodeURIComponent(NEG.slug)}&torneo=${encodeURIComponent(t.link)}`);
  const FORMATO_TXT = (f) => {
    f = TT.formatoDe(f);
    if (f.tipo === "eliminacion") return `Eliminación directa${f.tercer ? " · con 3.er puesto" : ""}`;
    if (f.tipo === "liga") return "Todos contra todos";
    return `Zonas de ${f.tam}${f.tam === 4 ? (f.zona4 === "cruces" ? " (con cruces)" : " (todos contra todos)") : ""} · ${f.clasifican === 1 ? "pasa 1" : "pasan 2"} por zona · cuadro${f.tercer ? " · 3.er puesto" : ""}`;
  };
  const ESTADO_CAT = { inscripcion: "Inscripción", "en-juego": "En juego", terminado: "Terminada" };
  const guardarTorneo = async (t, btn) => {
    if (btn) ocupado(btn, true, "Guardando…");
    const r = await store.guardarTorneo(t);
    if (btn && btn.isConnected) ocupado(btn, false);
    if (!r.ok) { aviso(r.error === "link-ocupado" ? "Ya tenés otro torneo con ese link. Cambiale el nombre o el link." : "No se pudo guardar. " + (MENSAJES[r.error] || MENSAJES.otro)); return false; }
    const i = TV.datos.torneos.findIndex((x) => x.id === r.torneo.id);
    if (i >= 0) TV.datos.torneos[i] = r.torneo; else TV.datos.torneos.unshift(r.torneo);
    return true;
  };
  const copia = (o) => JSON.parse(JSON.stringify(o));

  VISTAS.torneos = async (soloPintar) => {
    const v = $("#vista");
    if (soloPintar !== true || !TV.datos) {
      if (!TV.datos) v.innerHTML = `<header class="vhead"><div><h1>Torneos</h1><p class="vhead__frase">Cargando…</p></div></header>`;
      const r = await store.torneos();
      if (vistaActual !== "torneos") return;
      if (!r.ok) { v.innerHTML = `<header class="vhead"><div><h1>Torneos</h1></div></header><section class="card"><p class="vacio-p">No pudimos traer los torneos. ${motivo(r)}</p></section>`; return; }
      TV.datos = { torneos: r.torneos, parejas: r.parejas };
    }
    const t = torneoSel();
    if (t) pintarTorneo(t); else { TV.sel = null; pintarTorneos(); }
  };

  // Cómo va un torneo: cada categoría con su estado y sus partidos, y el estado del torneo (para los bloques noche)
  const resumenTorneo = (t) => {
    const cats = (t.categorias || []).map((c) => {
      const ps = parejasDe(t, c.id), calc = TT.calcular(c, ps), reales = calc.partidos.filter((p) => !p.bye);
      return { c, ps, calc, est: TT.estado(c, ps), jugados: reales.filter((p) => p.ganador).length, total: reales.length, cargar: reales.filter((p) => p.jugable && !p.ganador) };
    });
    const ests = cats.map((x) => x.est), suma = (k) => cats.reduce((n, x) => n + (Array.isArray(x[k]) ? x[k].length : x[k]), 0);
    const estado = ests.includes("en-juego") ? ["En juego", "vivo"] : ests.length && ests.every((e) => e === "terminado") ? ["Terminado", "fin"]
      : !t.publicado ? ["Borrador", "borrador"] : t.inscripcion && ests.includes("inscripcion") ? ["Inscripción abierta", "abierta"] : ["Inscripción cerrada", "cerrada"];
    return { cats, estado, parejas: suma("ps"), jugados: suma("jugados"), total: suma("total"), cargar: suma("cargar") };
  };
  const campeonDe = (x) => { const p = x.ps.find((q) => q.id === x.calc.campeon); return p ? TT.nombre(p) : ""; };
  const lugarPartido = (calc, p) => (p.zona != null ? `Zona ${String.fromCharCode(65 + p.zona)}` : p.tercerPuesto ? "3.er puesto" : (calc.cuadro[p.ronda] || {}).nombre || "Cuadro");

  // El torneo para mirar primero: el que se está jugando; si no, el próximo; si no, el primero de la lista
  const torneoDestacado = (l) => {
    const hoy = ahora().fecha, rs = l.map((t) => [t, resumenTorneo(t)]);
    return rs.find(([, r]) => r.estado[1] === "vivo")
      || rs.filter(([t]) => (t.hasta || t.desde || "") >= hoy).sort(([a], [b]) => (a.desde || "9").localeCompare(b.desde || "9"))[0] || rs[0];
  };
  const htmlDestacado = (t, r) => `
    <section class="card tor-dest" aria-labelledby="td-t">
      <div class="tor-dest__a">
        <p class="tor-dest__top"><span class="tor-est is-${r.estado[1]}">${r.estado[0]}</span>${t.desde ? `<span>${esc(TT.fechas(t.desde, t.hasta))}</span>` : ""}</p>
        <h2 id="td-t" class="tor-dest__n">${esc(t.nombre)}</h2>
        <p class="tor-dest__cifras"><span><b>${r.cats.length}</b>${r.cats.length === 1 ? "categoría" : "categorías"}</span><span><b>${r.parejas}</b>${r.parejas === 1 ? "pareja" : "parejas"}</span>${r.total ? `<span><b>${r.jugados}<i> de ${r.total}</i></b>partidos jugados</span>` : ""}</p>
        <div class="tor-dest__acc"><button type="button" class="btn btn--crema" data-tor-abrir="${t.id}">Abrir el torneo</button>
          ${t.publicado ? `<a class="tor-dest__link" href="${esc(linkTorneo(t))}" target="_blank" rel="noopener">${ico("afuera")}Ver en bookea.ar</a>` : ""}</div>
      </div>
      ${r.cats.length ? `<ul class="tor-dest__cats">${r.cats.map((x) => `<li><button type="button" class="tor-dest__cat" data-tor-abrir="${t.id}" data-tor-cat="${esc(x.c.id)}">
        <span><b>${esc(x.c.nombre)}</b><small>${ESTADO_CAT[x.est]} · ${plural(x.ps.length, "pareja", "parejas")}${x.total ? ` · ${x.jugados} de ${x.total} jugados` : ""}</small></span>
        <span class="tor-dest__der">${x.est === "en-juego" ? (x.cargar.length ? `<em>${plural(x.cargar.length, "partido por cargar", "partidos por cargar")}</em>` : "Al día")
          : x.est === "terminado" ? `Campeones: ${esc(campeonDe(x))}` : "Falta sortear"}</span>${ico("der")}</button></li>`).join("")}</ul>`
        : `<p class="tor-dest__nada">Todavía no tiene categorías: abrilo y sumá la primera.</p>`}
    </section>`;

  const pintarTorneos = () => {
    const l = TV.datos.torneos, dest = l.length ? torneoDestacado(l) : null, otros = dest ? l.filter((t) => t !== dest[0]) : [];
    $("#vista").innerHTML = `
      <header class="vhead"><div><h1>Torneos</h1><p class="vhead__frase">Armá tus torneos: la gente se inscribe sola en bookea.ar, sorteás y el cuadro se arma solo con cada resultado.</p></div>
        <div class="vhead__acc"><button type="button" class="btn btn--naranja" data-tor-nuevo>${ico("mas", "ico-mas")}Crear torneo</button></div></header>
      ${dest ? htmlDestacado(...dest) : ""}
      ${otros.length ? `<section class="card tor-otros" aria-labelledby="tl-t"><div class="card__head"><h2 id="tl-t">Tus otros torneos</h2></div><ul class="tor-lista">${otros.map((t) => {
        const ps = parejasDe(t), cats = t.categorias || [];
        return `<li><button type="button" class="tor-fila" data-tor-abrir="${t.id}">
          <span class="tor-fila__n"><b>${esc(t.nombre)}</b><small>${esc(TT.fechas(t.desde, t.hasta) || "Sin fecha")} · ${plural(cats.length, "categoría", "categorías")} · ${plural(ps.length, "pareja", "parejas")}</small></span>
          <span class="tor-fila__e">${t.publicado ? `<span class="chip-t chip-t--si">En bookea.ar</span>` : `<span class="chip-t">Borrador</span>`}${t.publicado && t.inscripcion ? `<span class="chip-t chip-t--si">Inscripción abierta</span>` : ""}</span>
          ${ico("der")}</button></li>`;
      }).join("")}</ul></section>` : ""}
      ${l.length ? "" : `<section class="card tor-vacio"><h2>Todavía no armaste ningún torneo</h2><ol class="tor-pasos">
          <li><b>Creás el torneo</b> y sus categorías, cada una con su formato: zonas de 3 o de 4 y después cuadro, eliminación directa o todos contra todos.</li>
          <li><b>La gente se inscribe sola</b> en bookea.ar (o cargás vos las parejas que te escriben).</li>
          <li><b>Sorteás</b> y se arman las zonas y el cuadro. Con cada resultado que cargás, el que gana avanza solo y la página se actualiza.</li></ol>
          <button type="button" class="btn btn--naranja btn--lg" data-tor-nuevo>${ico("mas", "ico-mas")}Crear mi primer torneo</button></section>`}`;
    $$("[data-tor-nuevo]").forEach((b) => b.addEventListener("click", () => dlgTorneo()));
    $$("[data-tor-abrir]").forEach((b) => b.addEventListener("click", () => { TV.sel = b.dataset.torAbrir; TV.cat = b.dataset.torCat || null; VISTAS.torneos(true); window.scrollTo(0, 0); }));
  };

  // Crear o cambiar los datos de un torneo
  const dlgTorneo = (t) => {
    const nuevo = !t;
    abrirDlg(`${cabezaDlg(nuevo ? "Torneos" : t.nombre, nuevo ? "Crear torneo" : "Datos del torneo")}
      <form class="nuevo" id="f-tor" novalidate>
        <div class="field"><label for="t-nom">Nombre</label><input id="t-nom" maxlength="80" value="${esc(t ? t.nombre : "")}" placeholder="Por ejemplo, Torneo de Verano" required aria-describedby="t-nom-err" /><p class="field__err" id="t-nom-err" hidden>Escribí el nombre del torneo.</p></div>
        <div class="field-row">
          <div class="field"><label for="t-desde">Empieza</label><input id="t-desde" type="date" value="${esc(t ? t.desde : "")}" /></div>
          <div class="field"><label for="t-hasta">Termina</label><input id="t-hasta" type="date" value="${esc(t ? t.hasta : "")}" /></div>
        </div>
        <div class="field"><label for="t-desc">Para los jugadores (opcional)</label><textarea id="t-desc" rows="3" maxlength="1500" placeholder="El formato, a cuántos sets, los premios, qué incluye la inscripción…">${esc(t ? t.descripcion : "")}</textarea></div>
        <div class="field"><label for="t-link">Link</label><div class="tor-link"><span>bookea.ar/${esc(NEG.slug)}/</span><input id="t-link" maxlength="40" value="${esc(t ? t.link : "")}" placeholder="se arma con el nombre" aria-describedby="t-link-err" /></div><p class="field__err" id="t-link-err" hidden>Usá letras, números y guiones.</p></div>
        ${nuevo ? "" : `<label class="chk"><input type="checkbox" id="t-pub" ${t.publicado ? "checked" : ""} /> <span>Mostrarlo en bookea.ar (en el inicio y en tu página)</span></label>
        <label class="chk"><input type="checkbox" id="t-ins" ${t.inscripcion ? "checked" : ""} /> <span>Inscripción abierta: la gente se puede anotar desde la página</span></label>`}
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">${ico("check")}${nuevo ? "Crear torneo" : "Guardar"}</button><button type="button" class="btn btn--ghost btn--lg" data-cerrar>Cancelar</button></div>
      </form>`);
    const inN = $("#t-nom"), inL = $("#t-link");
    let linkTocado = !nuevo;
    inL.addEventListener("input", () => (linkTocado = true));
    inN.addEventListener("input", () => { if (!linkTocado) inL.value = TT.link(inN.value); });
    $("#f-tor").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nom = inN.value.trim(), lk = TT.link(inL.value || nom);
      $("#t-nom-err").hidden = nom.length >= 2; $("#t-link-err").hidden = lk.length >= 1;
      if (nom.length < 2 || !lk) return (nom.length < 2 ? inN : inL).focus();
      const x = nuevo ? { id: nuevoId(), publicado: false, inscripcion: true, categorias: [] } : copia(t);
      Object.assign(x, { nombre: nom, link: lk, desde: $("#t-desde").value, hasta: $("#t-hasta").value, descripcion: $("#t-desc").value.trim() });
      if (x.desde && x.hasta && x.hasta < x.desde) [x.desde, x.hasta] = [x.hasta, x.desde];
      if (!nuevo) { x.publicado = $("#t-pub").checked; x.inscripcion = $("#t-ins").checked; }
      if (!(await guardarTorneo(x, e.submitter))) return;
      cerrarDlg();
      TV.sel = x.id;
      aviso(nuevo ? "Torneo creado. Ahora sumale las categorías." : "Guardado.");
      VISTAS.torneos(true);
    });
  };

  // Una categoría: nombre, cupo y formato
  const dlgCategoria = (t, cat) => {
    const nueva = !cat, f = TT.formatoDe(cat && cat.formato), sorteada = !!(cat && cat.sorteo);
    const seg = (nombre, op, val) => `<div class="seg" data-seg="${nombre}" role="radiogroup">${op.map(([v, txt]) => `<button type="button" role="radio" data-v="${v}" aria-checked="${String(v) === String(val)}" aria-pressed="${String(v) === String(val)}">${txt}</button>`).join("")}</div>`;
    abrirDlg(`${cabezaDlg(t.nombre, nueva ? "Sumar categoría" : "Categoría")}
      <form class="nuevo" id="f-cat" novalidate>
        <div class="field-row">
          <div class="field"><label for="c-nom">Categoría</label><input id="c-nom" maxlength="40" value="${esc(cat ? cat.nombre : "")}" placeholder="Por ejemplo, 5ta o 6ta damas" required aria-describedby="c-nom-err" /><p class="field__err" id="c-nom-err" hidden>Escribí el nombre de la categoría.</p></div>
          <div class="field"><label for="c-cupo">Cupo de parejas</label><input id="c-cupo" type="number" min="0" max="256" inputmode="numeric" value="${cat && cat.cupo ? +cat.cupo : ""}" placeholder="Sin límite" /></div>
        </div>
        <fieldset class="tor-fmt" ${sorteada ? "disabled" : ""}><legend>Formato</legend>
          ${sorteada ? `<p class="card__sub">Ya está sorteada: para cambiar el formato, primero volvé a sortear (se borran los resultados).</p>` : ""}
          ${seg("tipo", [["zonas", "Zonas + cuadro"], ["eliminacion", "Eliminación directa"], ["liga", "Todos contra todos"]], f.tipo)}
          <div class="tor-fmt__z" data-solo="zonas">
            <div class="tor-fmt__f"><span>Zonas de</span>${seg("tam", [[3, "3 parejas"], [4, "4 parejas"]], f.tam)}</div>
            <div class="tor-fmt__f"><span>Las zonas de 4</span>${seg("zona4", [["cruces", "Con cruces"], ["todos", "Todos contra todos"]], f.zona4)}</div>
            <div class="tor-fmt__f"><span>Pasan al cuadro</span>${seg("clasifican", [[2, "2 por zona"], [1, "1 por zona"]], f.clasifican)}</div>
          </div>
          <label class="chk" data-solo="zonas eliminacion"><input type="checkbox" id="c-tercer" ${f.tercer ? "checked" : ""} /> <span>Partido por el 3.er puesto</span></label>
          <p class="tor-fmt__ayuda" id="c-ayuda"></p>
        </fieldset>
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">${ico("check")}${nueva ? "Sumar categoría" : "Guardar"}</button>
          ${nueva ? "" : `<button type="button" class="btn btn--warn" data-cat-borrar data-txt0="Borrar categoría">Borrar categoría</button>`}
          <button type="button" class="btn btn--ghost btn--lg" data-cerrar>Cancelar</button></div>
      </form>`);
    const val = { tipo: f.tipo, tam: f.tam, zona4: f.zona4, clasifican: f.clasifican };
    const ayuda = () => {
      $$("[data-solo]").forEach((el) => (el.hidden = !el.dataset.solo.split(" ").includes(val.tipo)));
      const txt = {
        zonas: `Las parejas se sortean en zonas de ${val.tam} (si no da justo, algunas de ${val.tam === 3 ? 4 : 3}). ${+val.tam === 3 || val.zona4 === "todos" ? "En cada zona juegan todos contra todos." : "En las zonas de 4: A-B y C-D, y después ganador contra perdedor; pasan los dos que ganan ese segundo partido."} Pasa${+val.clasifican === 1 ? " el 1.º" : "n el 1.º y el 2.º"} de cada zona a un cuadro de eliminación directa (los de la misma zona, en mitades distintas). Orden en la zona: partidos ganados, diferencia de sets, de games y games a favor.`,
        eliminacion: "Cuadro de eliminación directa desde el primer partido, por sorteo. Si las parejas no dan justo para el cuadro, algunas pasan directo a la segunda ronda.",
        liga: "Una sola zona: juegan todos contra todos y gana el que más partidos gana (después, diferencia de sets, de games y games a favor).",
      };
      $("#c-ayuda").textContent = txt[val.tipo];
    };
    $$(".seg[data-seg]", $("#f-cat")).forEach((g) => g.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]"); if (!b) return;
      $$("button", g).forEach((x) => { const si = x === b; x.setAttribute("aria-pressed", si); x.setAttribute("aria-checked", si); });
      val[g.dataset.seg] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v;
      ayuda();
    }));
    ayuda();
    const borrar = $("[data-cat-borrar]");
    if (borrar) borrar.addEventListener("click", async () => {
      if (!dosToques(borrar)) return;
      const x = copia(t), n = parejasDe(t, cat.id).length;
      x.categorias = x.categorias.filter((c) => c.id !== cat.id);
      if (!(await guardarTorneo(x, borrar))) return;
      for (const p of parejasDe(t, cat.id)) await store.quitarPareja(p.id);
      TV.datos.parejas = TV.datos.parejas.filter((p) => !(p.torneo === t.id && p.cat === cat.id));
      cerrarDlg(); TV.cat = null; aviso(n ? `Categoría borrada, con sus ${n} parejas.` : "Categoría borrada."); VISTAS.torneos(true);
    });
    $("#f-cat").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nom = $("#c-nom").value.trim();
      $("#c-nom-err").hidden = !!nom;
      if (!nom) return $("#c-nom").focus();
      const x = copia(t);
      let c = cat && x.categorias.find((y) => y.id === cat.id);
      if (!c) {
        let id = TT.link(nom) || "cat", k = 2;
        while (x.categorias.some((y) => y.id === id)) id = `${TT.link(nom) || "cat"}-${k++}`;
        c = { id, sorteo: null, partidos: {} }; x.categorias.push(c);
      }
      c.nombre = nom;
      c.cupo = Math.max(0, Math.min(256, Math.round(+$("#c-cupo").value || 0)));
      if (!c.sorteo) c.formato = TT.formatoDe({ tipo: val.tipo, tam: val.tam, zona4: val.zona4, clasifican: val.clasifican, tercer: $("#c-tercer").checked });
      else c.formato = Object.assign(TT.formatoDe(c.formato), { tercer: $("#c-tercer").checked });
      if (!(await guardarTorneo(x, e.submitter))) return;
      cerrarDlg(); TV.cat = c.id; aviso(cat ? "Guardado." : "Categoría sumada."); VISTAS.torneos(true);
    });
  };

  // Sumar una pareja desde el panel (la que te escribió por WhatsApp, por ejemplo)
  const dlgPareja = (t, cat) => {
    abrirDlg(`${cabezaDlg(`${t.nombre} · ${cat.nombre}`, "Sumar pareja")}
      <form class="nuevo" id="f-par" novalidate>
        <div class="field-row">
          <div class="field"><label for="p-j1">Jugador o jugadora 1</label><input id="p-j1" maxlength="60" autocomplete="off" required /></div>
          <div class="field"><label for="p-j2">Jugador o jugadora 2</label><input id="p-j2" maxlength="60" autocomplete="off" required /></div>
        </div>
        <p class="field__err" id="p-err" hidden>Escribí los dos nombres (nombre y apellido, o como los conozcas).</p>
        <div class="field"><label for="p-cel">Celular (opcional)</label><input id="p-cel" type="tel" inputmode="tel" maxlength="30" autocomplete="off" /></div>
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">${ico("check")}Sumar pareja</button><button type="button" class="btn btn--ghost btn--lg" data-cerrar>Cancelar</button></div>
      </form>`);
    $("#f-par").addEventListener("submit", async (e) => {
      e.preventDefault();
      const j1 = $("#p-j1").value.trim().replace(/\s+/g, " "), j2 = $("#p-j2").value.trim().replace(/\s+/g, " ");
      $("#p-err").hidden = j1.length >= 2 && j2.length >= 2;
      if (j1.length < 2 || j2.length < 2) return $(j1.length < 2 ? "#p-j1" : "#p-j2").focus();
      ocupado(e.submitter, true, "Guardando…");
      const r = await store.sumarPareja(t.id, cat.id, j1, j2, $("#p-cel").value.trim());
      if (!r.ok) { ocupado(e.submitter, false); aviso("No se pudo sumar. " + (MENSAJES[r.error] || MENSAJES.otro)); return; }
      TV.datos.parejas.push(r.pareja);
      cerrarDlg(); aviso("Pareja sumada."); VISTAS.torneos(true);
    });
  };

  // Un partido: día, hora y cancha, y el resultado (si ya se sabe quién juega)
  const dlgPartido = (t, cat, p) => {
    const g = (cat.partidos || {})[p.id] || {}, hay = !!p.res;
    const sets = hay && p.res.s ? p.res.s : [];
    const filaSet = (i) => `<div class="tor-set"><span>${i === 2 ? "3.er set o súper tie-break" : `${i + 1}.º set`}</span>
      <input type="number" min="0" max="99" inputmode="numeric" data-set="${i}" data-l="a" value="${sets[i] ? sets[i][0] : ""}" aria-label="${esc(`${p.a.et}, ${i + 1}.º set`)}" />
      <span aria-hidden="true">-</span>
      <input type="number" min="0" max="99" inputmode="numeric" data-set="${i}" data-l="b" value="${sets[i] ? sets[i][1] : ""}" aria-label="${esc(`${p.b.et}, ${i + 1}.º set`)}" /></div>`;
    const lugar = p.zona != null ? `Zona ${String.fromCharCode(65 + p.zona)}` : p.tercerPuesto ? "Partido por el 3.er puesto" : (TT.calcular(cat, parejasDe(t, cat.id)).cuadro[p.ronda] || {}).nombre || "Cuadro";
    abrirDlg(`${cabezaDlg(`${cat.nombre} · ${lugar}`, `P${p.num}: ${p.a.et} vs ${p.b.et}`)}
      <form class="nuevo" id="f-pa" novalidate>
        <div class="field-row field-row--3">
          <div class="field"><label for="pa-dia">Día</label><input id="pa-dia" type="date" value="${esc(g.dia || "")}" /></div>
          <div class="field"><label for="pa-hora">Hora</label><input id="pa-hora" type="time" value="${esc(g.hora || "")}" /></div>
          <div class="field"><label for="pa-cancha">${esc(unidad(NEG))}</label><input id="pa-cancha" list="pa-canchas" maxlength="40" value="${esc(g.cancha || "")}" autocomplete="off" /></div>
        </div>
        <datalist id="pa-canchas">${NEG.recursos.map((r) => `<option value="${esc(r.nombre)}"></option>`).join("")}</datalist>
        ${p.jugable ? `<fieldset class="tor-res"><legend>Resultado</legend>
          <div class="tor-set tor-set--cab"><span></span><b>${esc(p.a.et)}</b><span></span><b>${esc(p.b.et)}</b></div>
          ${[0, 1, 2].map(filaSet).join("")}
          <div class="field"><label for="pa-wo">¿Se jugó?</label><select id="pa-wo"><option value="">Sí, se jugó</option><option value="a" ${g.wo === "a" && hay ? "selected" : ""}>No se presentó ${esc(p.a.et)} (w.o.)</option><option value="b" ${g.wo === "b" && hay ? "selected" : ""}>No se presentó ${esc(p.b.et)} (w.o.)</option></select></div>
          <p class="field__err" id="pa-err" hidden></p>
        </fieldset>` : `<p class="card__sub">El resultado se carga cuando se sepa quién juega (${esc(p.a.et)} y ${esc(p.b.et)}).</p>`}
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">${ico("check")}Guardar</button>
          ${hay ? `<button type="button" class="btn btn--line" data-pa-borrar>Borrar el resultado</button>` : ""}
          <button type="button" class="btn btn--ghost btn--lg" data-cerrar>Cancelar</button></div>
      </form>`);
    const guardarP = async (btn, borrarRes) => {
      const x = copia(t), c = x.categorias.find((y) => y.id === cat.id);
      c.partidos = c.partidos || {};
      const nuevo = { dia: $("#pa-dia").value, hora: $("#pa-hora").value, cancha: $("#pa-cancha").value.trim() };
      if (p.jugable && !borrarRes) {
        const wo = $("#pa-wo").value, err = $("#pa-err");
        if (wo) Object.assign(nuevo, { a: p.a.id, b: p.b.id, wo });
        else {
          const s = [];
          for (let i = 0; i < 3; i++) {
            const a = $(`[data-set="${i}"][data-l="a"]`).value, b = $(`[data-set="${i}"][data-l="b"]`).value;
            if (a === "" && b === "") continue;
            if (a === "" || b === "" || +a === +b) { err.textContent = `Revisá el ${i + 1}.º set: van los games de las dos parejas y no puede quedar empatado.`; err.hidden = false; return; }
            s.push([+a, +b]);
          }
          if (s.length) {
            if (!TT.ganador({ s })) { err.textContent = "Con esos sets nadie ganó: falta el 3.er set (o el súper tie-break)."; err.hidden = false; return; }
            Object.assign(nuevo, { a: p.a.id, b: p.b.id, s });
          }
        }
      }
      c.partidos[p.id] = nuevo;
      if (!(await guardarTorneo(x, btn))) return;
      cerrarDlg();
      const r2 = TT.calcular(x.categorias.find((y) => y.id === cat.id), parejasDe(t, cat.id));
      const pr = r2.partidos.find((q) => q.id === p.id);
      aviso(pr && pr.gan ? (r2.campeon && r2.campeon === pr.gan && p.ronda === r2.cuadro.length - 1 && !p.tercerPuesto ? "¡Listo! Ya hay campeón." : "Resultado guardado: el que ganó ya avanzó.") : "Guardado.");
      VISTAS.torneos(true);
    };
    $("#f-pa").addEventListener("submit", (e) => { e.preventDefault(); guardarP(e.submitter, false); });
    const bb = $("[data-pa-borrar]"); if (bb) bb.addEventListener("click", () => guardarP(bb, true));
  };

  const htmlPartido = (p) => {
    const gana = (l) => (p.ganador === l ? " is-gana" : p.ganador ? " is-pierde" : "");
    const res = p.res ? TT.textoResultado(p.res) : "";
    return `<li><button type="button" class="tor-p${p.ganador ? " is-jugado" : ""}" data-pa="${p.id}">
      <span class="tor-p__n">P${p.num}</span>
      <span class="tor-p__l"><span class="tor-p__eq${gana("a")}${p.a.id ? "" : " is-falta"}">${esc(p.a.et)}</span><span class="tor-p__eq${gana("b")}${p.b.id ? "" : " is-falta"}">${esc(p.b.et)}</span></span>
      <span class="tor-p__r">${res ? `<b>${esc(res)}</b>` : p.jugable ? `<span class="tor-p__cargar">Cargar resultado</span>` : ""}<small>${esc(TT.cuando(p.cuando) || "Sin día ni hora")}</small></span>
    </button></li>`;
  };

  const htmlSigue = (r) => {
    if (!r.cats.length) return "";
    const clave = (x) => `${(x.p.cuando && x.p.cuando.dia) || "9999"} ${(x.p.cuando && x.p.cuando.hora) || "99:99"} ${String(x.p.num).padStart(3, "0")}`;
    const ps = r.cats.flatMap((x) => x.cargar.map((p) => ({ p, x }))).sort((a, b) => clave(a).localeCompare(clave(b))).slice(0, 3);
    const ins = r.cats.filter((x) => x.est === "inscripcion");
    let tit, sub, cuerpo;
    if (ps.length) {
      tit = "Lo que sigue";
      sub = `${plural(r.cargar, "partido listo", "partidos listos")} para cargar el resultado${r.cargar > 3 ? ": estos son los primeros" : ""}. El que gana avanza solo.`;
      cuerpo = ps.map(({ p, x }) => { const cu = p.cuando || {};
        return `<li><button type="button" class="tor-sig" data-sig-cat="${esc(x.c.id)}" data-sig-pa="${esc(p.id)}">
          <span class="tor-sig__top"><span>${esc(x.c.nombre)} · ${esc(lugarPartido(x.calc, p))}</span><span>P${p.num}</span></span>
          <span class="tor-sig__h">${esc(cu.hora || "Sin hora")}</span><small class="tor-sig__d">${esc(TT.cuando({ dia: cu.dia, cancha: cu.cancha }) || "Sin día ni cancha")}</small>
          <span class="tor-sig__eq"><b>${esc(p.a.et)}</b><b>${esc(p.b.et)}</b></span>
          <span class="tor-sig__ir">Cargar resultado</span></button></li>`; }).join("");
    } else if (ins.length) {
      tit = "Lo que sigue";
      sub = "Cuando cierres la inscripción, sorteá: se arman las zonas y el cuadro.";
      cuerpo = ins.map((x) => `<li><button type="button" class="tor-sig" data-sig-cat="${esc(x.c.id)}">
          <span class="tor-sig__top"><span>${esc(x.c.nombre)}</span><span>Inscripción</span></span>
          <span class="tor-sig__h">${x.ps.length}<i>${x.c.cupo ? ` de ${x.c.cupo}` : ""}</i></span><small class="tor-sig__d">${x.ps.length === 1 ? "pareja anotada" : "parejas anotadas"}</small>
          <span class="tor-sig__ir">Ir a sortear</span></button></li>`).join("");
    } else if (r.estado[1] === "fin") {
      tit = "Terminó el torneo";
      sub = "Los campeones de cada categoría.";
      cuerpo = r.cats.map((x) => `<li><button type="button" class="tor-sig" data-sig-cat="${esc(x.c.id)}">
          <span class="tor-sig__top"><span>${esc(x.c.nombre)}</span><span>Campeones</span></span>
          <b class="tor-sig__camp">${esc(campeonDe(x))}</b><span class="tor-sig__ir">Ver el cuadro</span></button></li>`).join("");
    } else return "";
    return `<section class="card tor-sigue" aria-labelledby="ts-t">
      <div class="tor-sig__cab"><div><h2 id="ts-t">${tit}</h2><p>${sub}</p></div>${r.total ? `<span>${r.jugados} de ${r.total} partidos jugados</span>` : ""}</div>
      <ul class="tor-sig__ps">${cuerpo}</ul></section>`;
  };

  const pintarTorneo = (t) => {
    const cats = t.categorias || [], rt = resumenTorneo(t);
    if (!cats.some((c) => c.id === TV.cat)) TV.cat = cats.length ? cats[0].id : null;
    const cat = cats.find((c) => c.id === TV.cat);
    const ps = cat ? parejasDe(t, cat.id) : [];
    const calc = cat ? TT.calcular(cat, ps) : null;
    const link = linkTorneo(t);
    const nombreDe = (id) => { const p = ps.find((x) => x.id === id); return p ? TT.nombre(p) : ""; };
    let cuerpo = "";
    if (cat && !calc.sorteado) {
      const motivoNo = TT.puedeSortear(cat.formato, ps.length);
      cuerpo = `
        <div class="tor-ins">
          <div class="tor-ins__cab"><p><b>${plural(ps.length, "pareja inscripta", "parejas inscriptas")}</b>${cat.cupo ? ` de ${cat.cupo}` : ""}${t.publicado && t.inscripcion ? " · se pueden seguir anotando desde la página" : ""}</p>
            <button type="button" class="btn btn--line btn--sm" data-par-nueva>${ico("mas", "ico-mas")}Sumar pareja</button></div>
          ${ps.length ? `<ol class="tor-pars">${ps.map((p) => `<li><span><b>${esc(TT.nombre(p))}</b><small>${p.origen === "link" ? "Se anotó en bookea.ar" : "La cargaste vos"}${p.celular ? ` · ${esc(p.celular)}` : ""}</small></span>
            ${p.celular ? `<a class="btn btn--ghost btn--sm" href="${esc(waLink({ wa: p.celular }, `Hola, te escribimos de ${NEG.nombre} por el torneo ${t.nombre}.`))}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
            <button type="button" class="btn btn--ghost btn--sm" data-par-quitar="${p.id}" data-txt0="Sacar">Sacar</button></li>`).join("")}</ol>`
          : `<p class="vacio-p">Todavía no hay parejas. ${t.publicado ? "Compartí el link del torneo para que se anoten, o sumalas vos." : "Mostrá el torneo en bookea.ar (Datos del torneo) para que se anoten, o sumalas vos."}</p>`}
          <div class="tor-sortear">
            <button type="button" class="btn btn--naranja btn--lg" data-sortear ${motivoNo ? "disabled" : ""}>Sortear y armar ${cat.formato && TT.formatoDe(cat.formato).tipo === "liga" ? "los partidos" : "el cuadro"}</button>
            <p class="card__sub">${motivoNo ? esc(motivoNo) : "Al sortear se cierra la inscripción de esta categoría y se arman los partidos."}</p>
          </div>
        </div>`;
    } else if (cat) {
      const z = calc.zonas.map((zn) => `
        <section class="tor-zona" aria-label="Zona ${zn.letra}">
          <h4>${calc.formato.tipo === "liga" ? "Tabla" : `Zona ${zn.letra}`}${zn.terminada ? ` <span class="chip-t chip-t--si">Terminada</span>` : ""}</h4>
          <table class="tor-tabla"><thead><tr><th scope="col">Pareja</th><th scope="col" class="num" title="Partidos ganados">PG</th><th scope="col" class="num" title="Partidos perdidos">PP</th><th scope="col" class="num" title="Diferencia de sets">Sets</th><th scope="col" class="num" title="Diferencia de games">Games</th></tr></thead>
            <tbody>${zn.tabla.map((f) => `<tr class="${f.clasifica ? "is-pasa" : ""}"><td><span class="tor-pos">${f.pos}</span>${esc(nombreDe(f.id))}</td><td class="num">${f.pg}</td><td class="num">${f.pp}</td><td class="num">${f.sf - f.sc > 0 ? "+" : ""}${f.sf - f.sc}</td><td class="num">${f.gf - f.gc > 0 ? "+" : ""}${f.gf - f.gc}</td></tr>`).join("")}</tbody></table>
          <ul class="tor-ps">${zn.partidos.map(htmlPartido).join("")}</ul>
        </section>`).join("");
      const cuadro = calc.cuadro.map((r) => `<section class="tor-ronda" aria-label="${esc(r.nombre)}"><h4>${esc(r.nombre)}</h4><ul class="tor-ps">${r.partidos.map((p) => (p.bye
        ? `<li><div class="tor-p tor-p--pase"><span class="tor-p__n"></span><span class="tor-p__l"><span class="tor-p__eq">${esc((p.a.bye ? p.b : p.a).et)}</span></span><span class="tor-p__r"><small>Pasa directo</small></span></div></li>`
        : htmlPartido(p))).join("")}</ul></section>`).join("")
        + (calc.tercer ? `<section class="tor-ronda" aria-label="3.er puesto"><h4>3.er puesto</h4><ul class="tor-ps">${htmlPartido(calc.tercer)}</ul></section>` : "");
      const faltan = calc.partidos.filter((p) => p.jugable && !p.ganador).length;
      cuerpo = `
        ${calc.campeon ? `<div class="tor-campeon">${ico("check")}<p><small>Campeones</small><b>${esc(nombreDe(calc.campeon))}</b>${calc.subcampeon ? `<span>Subcampeones: ${esc(nombreDe(calc.subcampeon))}</span>` : ""}</p></div>` : ""}
        <p class="card__sub tor-guia">Tocá un partido para cargar el día, la hora, la cancha y el resultado: el que gana avanza solo. ${faltan ? `Hay ${plural(faltan, "partido listo", "partidos listos")} para cargar.` : ""}</p>
        ${z ? `<h3 class="tor-sub">${calc.formato.tipo === "liga" ? "Todos contra todos" : "Zonas"}</h3><div class="tor-zonas">${z}</div>` : ""}
        ${cuadro ? `<h3 class="tor-sub">Cuadro</h3><div class="tor-cuadro">${cuadro}</div>` : ""}
        <details class="tor-mas" data-acordeon><summary>${plural(ps.length, "pareja", "parejas")} · volver a sortear</summary>
          <ol class="tor-pars tor-pars--chicas">${ps.map((p) => `<li><span><b>${esc(TT.nombre(p))}</b>${p.celular ? `<small>${esc(p.celular)}</small>` : ""}</span></li>`).join("")}</ol>
          <button type="button" class="btn btn--warn btn--sm" data-resortear data-txt0="Volver a sortear">Volver a sortear</button>
          <p class="card__sub">Se arma todo de nuevo y se borran los resultados de esta categoría.</p></details>`;
    }
    $("#vista").innerHTML = `
      <header class="vhead"><div><button type="button" class="tor-volver" data-tor-volver>${ico("izq")}Torneos</button><h1>${esc(t.nombre)}</h1>
        <p class="vhead__frase">${esc(TT.fechas(t.desde, t.hasta) || "Sin fecha")} · ${t.publicado ? `<b>en bookea.ar</b>${t.inscripcion ? " con la inscripción abierta" : " con la inscripción cerrada"}` : "borrador: todavía no se ve en bookea.ar"}</p></div>
        <div class="vhead__acc">
          <button type="button" class="btn btn--line" data-tor-datos>Datos del torneo</button>
          ${t.publicado ? `<a class="btn btn--line" href="${esc(link)}" target="_blank" rel="noopener">${ico("afuera")}Ver en bookea.ar</a><button type="button" class="btn btn--line" data-tor-copiar>${icoCopiar("Copiar link")}</button>`
            : `<button type="button" class="btn btn--naranja" data-tor-publicar>Mostrarlo en bookea.ar</button>`}
        </div></header>
      ${htmlSigue(rt)}
      <section class="card tor-cats" aria-labelledby="tc-t">
        <div class="card__head"><div><h2 id="tc-t">Categorías</h2><p class="card__sub">${cats.length ? "Cada una con su formato, sus parejas y su cuadro." : "Sumá la primera: por ejemplo, 5ta o 6ta damas."}</p></div>
          <button type="button" class="btn btn--line btn--sm" data-cat-nueva>${ico("mas", "ico-mas")}Sumar categoría</button></div>
        ${cats.length ? `<div class="tor-tabs" role="tablist">${cats.map((c) => `<button type="button" role="tab" aria-selected="${c.id === TV.cat}" data-cat="${c.id}">${esc(c.nombre)}<small>${ESTADO_CAT[TT.estado(c, parejasDe(t, c.id))]} · ${parejasDe(t, c.id).length}</small></button>`).join("")}</div>` : ""}
        ${cat ? `<div class="tor-cat">
          <div class="tor-cat__cab"><p><b>${esc(cat.nombre)}</b> · ${esc(FORMATO_TXT(cat.formato))}</p><button type="button" class="btn btn--ghost btn--sm" data-cat-editar>Formato y cupo</button></div>
          ${cuerpo}</div>` : ""}
      </section>
      <p class="tor-borrar"><button type="button" class="btn btn--warn btn--sm" data-tor-borrar data-txt0="Borrar el torneo">Borrar el torneo</button></p>`;

    const v = $("#vista");
    $("[data-tor-volver]", v).addEventListener("click", () => { TV.sel = null; VISTAS.torneos(true); });
    $("[data-tor-datos]", v).addEventListener("click", () => dlgTorneo(t));
    $("[data-cat-nueva]", v).addEventListener("click", () => dlgCategoria(t));
    const pub = $("[data-tor-publicar]", v);
    if (pub) pub.addEventListener("click", async () => { const x = copia(t); x.publicado = true; if (await guardarTorneo(x, pub)) { aviso("Listo: ya se ve en bookea.ar."); VISTAS.torneos(true); } });
    const cop = $("[data-tor-copiar]", v);
    if (cop) cop.addEventListener("click", () => copiarTexto(link, cop));
    $$("[data-cat]", v).forEach((b) => b.addEventListener("click", () => { TV.cat = b.dataset.cat; VISTAS.torneos(true); }));
    const ed = $("[data-cat-editar]", v); if (ed) ed.addEventListener("click", () => dlgCategoria(t, cat));
    const np = $("[data-par-nueva]", v); if (np) np.addEventListener("click", () => dlgPareja(t, cat));
    $$("[data-par-quitar]", v).forEach((b) => b.addEventListener("click", async () => {
      if (!dosToques(b)) return;
      ocupado(b, true, "Sacando…");
      const r = await store.quitarPareja(b.dataset.parQuitar);
      if (!r.ok) { ocupado(b, false); aviso("No se pudo sacar. " + (MENSAJES[r.error] || MENSAJES.otro)); return; }
      TV.datos.parejas = TV.datos.parejas.filter((p) => p.id !== b.dataset.parQuitar);
      VISTAS.torneos(true);
    }));
    const sor = $("[data-sortear]", v);
    if (sor) sor.addEventListener("click", async () => {
      // antes de sortear, se traen las inscripciones que llegaron desde la página
      ocupado(sor, true, "Sorteando…");
      const r = await store.torneos();
      if (r.ok) TV.datos = { torneos: r.torneos, parejas: r.parejas };
      const t2 = torneoSel() || t, c2 = (t2.categorias || []).find((c) => c.id === cat.id), ids = parejasDe(t2, cat.id).map((p) => p.id);
      const s = c2 && TT.sortear(c2.formato, ids);
      if (!s) { ocupado(sor, false); aviso(TT.puedeSortear(c2 ? c2.formato : {}, ids.length) || "No se pudo sortear."); VISTAS.torneos(true); return; }
      const x = copia(t2), c = x.categorias.find((y) => y.id === cat.id);
      c.sorteo = s; c.partidos = {};
      if (await guardarTorneo(x, sor)) { aviso("¡Sorteado! Ya están las zonas y el cuadro."); VISTAS.torneos(true); }
    });
    const res = $("[data-resortear]", v);
    if (res) res.addEventListener("click", async () => {
      if (!dosToques(res)) return;
      const x = copia(t), c = x.categorias.find((y) => y.id === cat.id);
      c.sorteo = null; c.partidos = {};
      if (await guardarTorneo(x, res)) { aviso("Listo: la categoría volvió a la inscripción. Sorteá de nuevo cuando quieras."); VISTAS.torneos(true); }
    });
    $$("[data-pa]", v).forEach((b) => b.addEventListener("click", () => { const p = calc.partidos.find((q) => q.id === b.dataset.pa); if (p) dlgPartido(t, cat, p); }));
    // "Lo que sigue": un partido abre su resultado; una categoría la muestra abajo
    $$("[data-sig-cat]", v).forEach((b) => b.addEventListener("click", () => {
      const x = rt.cats.find((y) => y.c.id === b.dataset.sigCat); if (!x) return;
      const p = b.dataset.sigPa && x.calc.partidos.find((q) => q.id === b.dataset.sigPa);
      if (p) return dlgPartido(t, x.c, p);
      TV.cat = x.c.id; VISTAS.torneos(true);
      const c = $(".tor-cats"); if (c) c.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }));
    const bor = $("[data-tor-borrar]", v);
    bor.addEventListener("click", async () => {
      if (!dosToques(bor)) return;
      ocupado(bor, true, "Borrando…");
      const r = await store.borrarTorneo(t.id);
      if (!r.ok) { ocupado(bor, false); aviso("No se pudo borrar. " + (MENSAJES[r.error] || MENSAJES.otro)); return; }
      TV.datos.torneos = TV.datos.torneos.filter((x) => x.id !== t.id);
      TV.datos.parejas = TV.datos.parejas.filter((p) => p.torneo !== t.id);
      TV.sel = null; aviso("Torneo borrado."); VISTAS.torneos(true);
    });
  };

  // ---------- Solicitudes (solo el equipo de Bookea) ----------
  const fechaCorta = (ts) => { if (!ts) return ""; const d = new Date(ts); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };
  const ESTADO_SOL = { pendiente: ["Pendiente", "ausente"], aprobado: ["Aprobado", "confirmada"], rechazado: ["Rechazado", "cancelada"] };
  // ---------- Alumnos (clases de pádel; pedido del dueño, 21/12) ----------
  // "Que pueda ver a cada alumno que tiene, cuántas clases le quedan, cuánto ha pagado, cuándo pagó… todo un seguimiento".
  // Arriba, en noche, las clases de hoy (según el horario fijo de cada alumno) para marcar con un toque quién vino. Abajo,
  // todos los alumnos con cuántas clases les quedan y su último pago; al tocar uno, su ficha con todo lo que pagó y las
  // clases que tomó. Le quedan = las pagadas − las que vino − las que faltó sin avisar (la que avisó no se descuenta).
  const AL = { datos: null, q: "", filtro: "todos", rec: "", pagosN: 8, recien: null };
  // lo que acaba de cambiar (una clase marcada, un pago, una clase cargada) se mueve una vez al volver a pintar
  const RECIEN_MS = 1500;
  const marcarRecien = (alumno, mov) => { AL.recien = { alumno, mov: mov || "", t: Date.now() }; };
  const esRecien = (alumno) => !!AL.recien && AL.recien.alumno === alumno && Date.now() - AL.recien.t < RECIEN_MS;
  const movRecien = (mov) => !!AL.recien && !!mov && AL.recien.mov === mov && Date.now() - AL.recien.t < RECIEN_MS;
  const ESTADO_CLASE = { vino: "Vino", aviso: "Avisó que no venía", falto: "Faltó sin avisar" };
  const MEDIOS = { efectivo: "Efectivo", transferencia: "Transferencia", mercadopago: "Mercado Pago", otro: "Otro" };
  const NIVELES = ["Principiante", "8va", "7ma", "6ta", "5ta", "4ta", "3ra", "2da", "1ra"];
  const SEMANA = [1, 2, 3, 4, 5, 6, 0];
  const recienPrimero = (x, y) => y.fecha.localeCompare(x.fecha) || (y.hora || "").localeCompare(x.hora || "") || String(y.creado).localeCompare(String(x.creado));
  const cuentaAlumno = (a) => {
    const ms = AL.datos.movs.filter((m) => m.alumno === a.id), pagos = ms.filter((m) => m.tipo === "pago").sort(recienPrimero);
    const clases = ms.filter((m) => m.tipo === "clase");
    const pagadas = pagos.reduce((s, m) => s + (+m.clases || 0), 0), usadas = clases.filter((m) => m.estado !== "aviso").length;
    return { ms, pagos, saldo: pagadas - usadas, pagado: pagos.reduce((s, m) => s + (+m.monto || 0), 0), ult: pagos[0] || null,
      pagadas, vino: clases.filter((m) => m.estado === "vino").length, falto: clases.filter((m) => m.estado === "falto").length,
      aviso: clases.filter((m) => m.estado === "aviso").length };
  };
  const saldoTexto = (s) => (s < 0 ? `Debe ${plural(-s, "clase", "clases")}` : s === 0 ? "Sin clases" : s === 1 ? "Le queda 1" : `Le quedan ${s}`);
  // Asistencia (pedido del dueño, 23/12: "cuántas veces fue y cuántas faltó")
  const veces = (n) => (n === 1 ? "1 vez" : `${n} veces`);
  const fueTexto = (c) => (c.vino ? `Fue ${veces(c.vino)}` : "Todavía no vino");
  const faltoTexto = (c) => {
    const t = c.falto + c.aviso;
    if (!t) return "No faltó nunca";
    return `Faltó ${veces(t)}${c.aviso === t ? ", con aviso" : !c.aviso ? " sin avisar" : ` · avisó ${c.aviso}`}`;
  };
  const saldoClase = (s) => (s < 0 ? " is-debe" : s <= 1 ? " is-poca" : "");
  // "Mar y Jue 19:00 · Sáb 10:00"
  const horarioTexto = (hs) => {
    const g = new Map();
    (hs || []).slice().sort((x, y) => SEMANA.indexOf(x.dia) - SEMANA.indexOf(y.dia)).forEach((h) => { if (!g.has(h.hora)) g.set(h.hora, []); g.get(h.hora).push(DIAS_C[h.dia]); });
    return [...g].sort(([x], [y]) => x.localeCompare(y)).map(([hora, ds]) => `${ds.length > 1 ? `${ds.slice(0, -1).join(", ")} y ${ds[ds.length - 1]}` : ds[0]} ${hora}`).join(" · ");
  };
  // Lo que sale una clase: la del último pago de ese alumno; si no pagó nunca, la primera clase de Mi negocio
  const precioClase = (a) => {
    const p = cuentaAlumno(a).pagos.find((m) => m.clases > 0 && m.monto > 0);
    if (p) return Math.round(p.monto / p.clases / 100) * 100;
    const sv = (NEG.servicios || [])[0];
    return sv ? +sv.precio || 0 : 0;
  };
  // ¿Ve a los profes de todos? (el dueño, o alguien del equipo sin agenda propia), y ¿hay más de uno para elegir?
  const variosProfes = () => !agendaPropia() && NEG.recursos.length > 1;
  // Las clases de un día: las del horario fijo de cada alumno y las cargadas a mano ese día
  const clasesDelDia = (f, als) => {
    const d = dow(f), out = [], movs = AL.datos.movs.filter((m) => m.tipo === "clase" && m.fecha === f);
    als.filter((a) => a.activo).forEach((a) => (a.horario || []).filter((h) => h.dia === d).forEach((h) => out.push({ a, hora: h.hora })));
    movs.forEach((m) => { const a = als.find((y) => y.id === m.alumno); if (a && !out.some((x) => x.a.id === a.id && x.hora === m.hora)) out.push({ a, hora: m.hora }); });
    return out.map((x) => ({ ...x, mov: movs.find((m) => m.alumno === x.a.id && m.hora === x.hora) || null }))
      .sort((x, y) => (x.hora || "99").localeCompare(y.hora || "99") || x.a.nombre.localeCompare(y.a.nombre));
  };
  const alumnosVista = () => AL.datos.alumnos.filter((a) => !AL.rec || (a.recurso || "") === AL.rec);

  VISTAS.alumnos = async (soloPintar) => {
    const v = $("#vista");
    if (soloPintar !== true || !AL.datos) {
      if (!AL.datos) v.innerHTML = `<header class="vhead"><div><h1>Alumnos</h1><p class="vhead__frase">Cargando…</p></div></header>`;
      const r = await store.alumnos();
      if (vistaActual !== "alumnos") return;
      if (!r.ok) { v.innerHTML = `<header class="vhead"><div><h1>Alumnos</h1></div></header><section class="card"><p class="vacio-p">No pudimos traer tus alumnos. ${motivo(r)}</p></section>`; return; }
      AL.datos = { alumnos: r.alumnos, movs: r.movs };
    }
    if (AL.rec && !NEG.recursos.some((x) => x.id === AL.rec)) AL.rec = "";
    pintarAlumnos();
  };

  const htmlHoy = (als) => {
    const hoy = ahora().fecha, l = clasesDelDia(hoy, als), mes = hoy.slice(0, 7);
    let prox = null;
    for (let i = 1; i <= 7 && !l.length && !prox; i++) { const f = sumar(hoy, i), x = clasesDelDia(f, als); if (x.length) prox = [f, x]; }
    const act = als.filter((a) => a.activo), cuentas = new Map(act.map((a) => [a.id, cuentaAlumno(a)]));
    const deben = act.filter((a) => cuentas.get(a.id).saldo < 0).length;
    const ids = new Set(als.map((a) => a.id));
    const cobrado = AL.datos.movs.filter((m) => m.tipo === "pago" && ids.has(m.alumno) && m.fecha.slice(0, 7) === mes).reduce((s, m) => s + (+m.monto || 0), 0);
    const faltan = l.filter((x) => !x.mov).length;
    const fila = (x, marcar) => {
      const c = cuentas.get(x.a.id) || cuentaAlumno(x.a);
      return `<li class="alu-hoy__c${esRecien(x.a.id) ? " recien" : ""}"><span class="alu-hoy__h">${esc(x.hora || "—")}</span>
        <button type="button" class="alu-hoy__q" data-alu="${esc(x.a.id)}"><b>${esc(x.a.nombre)}</b><small>${esc([saldoTexto(c.saldo), x.a.nivel, variosProfes() ? nombreRec(x.a.recurso) : ""].filter(Boolean).join(" · "))}</small></button>
        ${marcar ? `<span class="alu-marca" role="group" aria-label="¿Vino ${esc(x.a.nombre)}?">${["vino", "aviso", "falto"].map((e) =>
          `<button type="button" data-marca="${e}" data-alu-id="${esc(x.a.id)}" data-hora="${esc(x.hora)}" aria-pressed="${x.mov && x.mov.estado === e ? "true" : "false"}"${x.mov && x.mov.estado === e && movRecien(x.mov.id) ? ' class="recien"' : ""} title="${ESTADO_CLASE[e]}">${{ vino: "Vino", aviso: "Avisó", falto: "Faltó" }[e]}</button>`).join("")}</span>` : ""}</li>`;
    };
    return `<section class="card alu-hoy" aria-labelledby="ah-t">
      <div class="alu-hoy__a">
        <p class="alu-hoy__top">${esc(largo(hoy))}</p>
        <h2 id="ah-t" class="alu-hoy__n">${l.length ? `${plural(l.length, "clase", "clases")} hoy` : "Hoy no tenés clases"}</h2>
        <p class="alu-hoy__sub">${l.length ? (faltan ? "Marcá quién vino: se descuenta solo de sus clases. Si avisó que no venía, no se descuenta." : "Ya marcaste todas las clases de hoy.")
          : prox ? `La próxima es el ${esc(largo(prox[0]).toLowerCase())}.` : "Cargá el horario fijo de tus alumnos y acá vas a ver las clases de cada día."}</p>
        <p class="alu-hoy__cifras"><span><b>${numVivo(act.length, "al-n")}</b>${act.length === 1 ? "alumno" : "alumnos"}</span><span><b>${numVivo(deben, "al-deben")}</b>${deben === 1 ? "debe clases" : "deben clases"}</span><span><b>${numVivo(cobrado, "al-cobrado", "plata")}</b>cobrado en ${MESES[+mes.slice(5) - 1]}</span></p>
      </div>
      ${l.length ? `<ul class="alu-hoy__l">${l.map((x) => fila(x, true)).join("")}</ul>`
        : prox ? `<div><p class="alu-hoy__k">${esc(largo(prox[0]))}</p><ul class="alu-hoy__l">${prox[1].map((x) => fila(x, false)).join("")}</ul></div>` : ""}
    </section>`;
  };

  const pintarAlumnos = () => {
    const todos = AL.datos.alumnos, als = alumnosVista(), puedeElegir = variosProfes();
    $("#vista").innerHTML = `
      <header class="vhead"><div><h1>Alumnos</h1><p class="vhead__frase">Cada alumno con sus clases, lo que pagó y cuántas le quedan. Marcá quién vino y cargá cada pago: el resto se cuenta solo.</p></div>
        <div class="vhead__acc"><button type="button" class="btn btn--naranja" data-alu-nuevo>${ico("mas", "ico-mas")}Sumar alumno</button></div></header>
      ${todos.length ? htmlHoy(als) : ""}
      ${todos.length ? `<section class="card alu-card" aria-labelledby="al-t">
        <div class="card__head"><div><h2 id="al-t">Tus alumnos</h2><p class="card__sub">Tocá un alumno para ver todos sus pagos y sus clases.</p></div></div>
        <div class="herr">
          <div class="buscar-w">${ico("buscar")}<label class="sr-only" for="al-q">Buscar alumno</label><input class="buscar" id="al-q" type="search" placeholder="Buscar por nombre o WhatsApp…" value="${esc(AL.q)}" autocomplete="off" /></div>
          <div class="seg" data-seg="alu" role="group" aria-label="Mostrar" id="al-filtro"></div>
          ${puedeElegir ? `<label class="sr-only" for="al-rec">Profe</label><select class="buscar" id="al-rec"><option value="">Todos los profes</option>${NEG.recursos.map((x) => `<option value="${esc(x.id)}"${x.id === AL.rec ? " selected" : ""}>${esc(x.nombre)}</option>`).join("")}</select>` : ""}
          <p class="herr__cuenta" id="al-cuenta" aria-live="polite"></p>
        </div>
        <ul class="alu-lista" id="al-lista"></ul>
      </section>
      <section class="card alu-pagos" aria-labelledby="ap-t">
        <div class="card__head"><div><h2 id="ap-t">Últimos pagos</h2><p class="card__sub">Quién te pagó, cuándo y cómo. Tocá uno para ver al alumno.</p></div></div>
        <ul class="alu-pagos__l" id="ap-lista"></ul>
        <button type="button" class="btn btn--ghost alu-pagos__mas" id="ap-mas" hidden>Ver más pagos</button>
      </section>` : `<section class="card tor-vacio"><h2>Todavía no sumaste alumnos</h2><ol class="tor-pasos">
          <li><b>Sumá a cada alumno</b> con su WhatsApp, su nivel y el día y la hora de su clase de todas las semanas.</li>
          <li><b>Cargá lo que te paga:</b> cuánto, cuándo, cómo y cuántas clases suma (una, un pack de 4 o de 8, el mes).</li>
          <li><b>Marcá quién vino</b> en las clases de cada día. Se descuentan solas y ves a quién le quedan pocas y quién debe.</li></ol>
          <button type="button" class="btn btn--naranja btn--lg" data-alu-nuevo>${ico("mas", "ico-mas")}Sumar mi primer alumno</button></section>`}`;
    $$("[data-alu-nuevo]").forEach((b) => b.addEventListener("click", () => dlgFormAlumno()));
    $$(".alu-hoy [data-alu]").forEach((b) => b.addEventListener("click", () => dlgAlumno(b.dataset.alu)));
    $$("[data-marca]").forEach((b) => b.addEventListener("click", () => marcarClase(b)));
    if (!todos.length) return;
    const pintarPagos = () => {
      const ids = new Map(als.map((a) => [a.id, a]));
      const ps = AL.datos.movs.filter((m) => m.tipo === "pago" && ids.has(m.alumno)).sort(recienPrimero);
      // en la compu, de a dos columnas que se leen de arriba abajo (el más nuevo arriba a la izquierda)
      $("#ap-lista").style.setProperty("--filas", Math.ceil(Math.min(ps.length, AL.pagosN) / 2) || 1);
      $("#ap-lista").innerHTML = ps.length ? ps.slice(0, AL.pagosN).map((m) => { const a = ids.get(m.alumno); return `<li>
          <button type="button" class="alu-pg" data-alu="${esc(a.id)}">
            <span class="alu-pg__f">${mayus(DIAS_C[dow(m.fecha)])} ${corto(m.fecha)}</span>
            <span class="alu-pg__n"><b>${esc(a.nombre)}</b><small>${esc([m.clases ? plural(m.clases, "clase", "clases") : "", MEDIOS[m.medio] || "", puedeElegir ? nombreRec(a.recurso) : ""].filter(Boolean).join(" · "))}</small></span>
            <b class="alu-pg__m">${plata(m.monto)}</b></button></li>`; }).join("")
        : `<li class="vacio-p">Todavía no cargaste ningún pago.</li>`;
      $("#ap-mas").hidden = ps.length <= AL.pagosN;
      $$("#ap-lista [data-alu]").forEach((b) => b.addEventListener("click", () => dlgAlumno(b.dataset.alu)));
    };
    pintarPagos();
    $("#ap-mas").addEventListener("click", () => { AL.pagosN += 8; pintarPagos(); });
    const pintarLista = () => {
      const q = AL.q.trim().toLowerCase(), qd = q.replace(/\D/g, "");
      const filas = als.map((a) => ({ a, c: cuentaAlumno(a) }));
      const cuenta = { todos: filas.filter((x) => x.a.activo).length, deben: filas.filter((x) => x.a.activo && x.c.saldo < 0).length, pocas: filas.filter((x) => x.a.activo && x.c.saldo >= 0 && x.c.saldo <= 1).length };
      $("#al-filtro").innerHTML = [["todos", "Todos"], ["deben", "Deben"], ["pocas", "Les quedan pocas"]].map(([k, t]) =>
        `<button type="button" data-filtro="${k}" aria-pressed="${AL.filtro === k}">${t} <span class="seg__n">${cuenta[k]}</span></button>`).join("");
      $$("#al-filtro [data-filtro]").forEach((b) => b.addEventListener("click", () => { AL.filtro = b.dataset.filtro; Mov.flip("#al-lista", pintarLista); }));
      animarSegs();
      const l = filas.filter(({ a, c }) => (!q || a.nombre.toLowerCase().includes(q) || (qd && String(a.celular).replace(/\D/g, "").includes(qd)))
        && (AL.filtro === "todos" || (a.activo && (AL.filtro === "deben" ? c.saldo < 0 : c.saldo >= 0 && c.saldo <= 1))))
        .sort((x, y) => (y.a.activo - x.a.activo) || x.a.nombre.localeCompare(y.a.nombre, "es"));
      $("#al-cuenta").textContent = q || AL.filtro !== "todos" ? `${plural(l.length, "alumno", "alumnos")} de ${als.length}` : plural(als.length, "alumno", "alumnos");
      $("#al-lista").innerHTML = l.length ? l.map(({ a, c }) => `<li class="alu${a.activo ? "" : " is-baja"}" data-k="${esc(a.id)}">
          <button type="button" class="alu__b" data-alu="${esc(a.id)}">
            <span class="pro-av" aria-hidden="true">${esc(iniciales(a.nombre))}</span>
            <span class="alu__n"><b>${esc(a.nombre)}</b><small>${esc([a.nivel, horarioTexto(a.horario) || "Sin horario fijo", puedeElegir ? nombreRec(a.recurso) : ""].filter(Boolean).join(" · "))}</small></span>
            <span class="alu__asis"><b>${fueTexto(c)}</b><small${c.falto ? ' class="is-falto"' : ""}>${faltoTexto(c)}</small></span>
            <span class="alu__pago">${c.ult ? `<b>${plata(c.ult.monto)}</b><small>Pagó el ${corto(c.ult.fecha)}${c.ult.medio ? ` · ${MEDIOS[c.ult.medio]}` : ""}</small>` : `<small>Todavía no pagó</small>`}</span>
            <span class="alu-saldo${a.activo ? saldoClase(c.saldo) : " is-baja"}${esRecien(a.id) ? " recien" : ""}"><span>${a.activo ? saldoTexto(c.saldo) : "No viene más"}</span></span>
          </button>
          <button type="button" class="btn btn--line alu__cobrar" data-cobrar="${esc(a.id)}" aria-label="Cobrarle a ${esc(a.nombre)}">Cobrar</button></li>`).join("")
        : `<li class="vacio-p">${AL.filtro === "deben" && !q ? "Nadie debe clases." : AL.filtro === "pocas" && !q ? "A nadie le quedan pocas clases." : "No hay alumnos con ese nombre o número."}</li>`;
      $$("#al-lista [data-alu]").forEach((b) => b.addEventListener("click", () => dlgAlumno(b.dataset.alu)));
      $$("#al-lista [data-cobrar]").forEach((b) => b.addEventListener("click", () => dlgPago(b.dataset.cobrar)));
    };
    pintarLista();
    $("#al-q").addEventListener("input", (e) => { AL.q = e.target.value; Mov.flip("#al-lista", pintarLista); });
    const sr = $("#al-rec"); if (sr) sr.addEventListener("change", () => { AL.rec = sr.value; pintarAlumnos(); });
  };

  // Marcar una clase de hoy con un toque (y, si se toca de nuevo lo mismo, se desmarca)
  const marcarClase = async (b) => {
    const a = AL.datos.alumnos.find((x) => x.id === b.dataset.aluId); if (!a) return;
    const hoy = ahora().fecha, hora = b.dataset.hora, estado = b.dataset.marca;
    const ya = AL.datos.movs.find((m) => m.tipo === "clase" && m.alumno === a.id && m.fecha === hoy && m.hora === hora);
    $$(`[data-alu-id="${CSS.escape(a.id)}"][data-hora="${CSS.escape(hora)}"]`).forEach((x) => (x.disabled = true));
    const r = ya && ya.estado === estado ? await store.borrarMov(ya.id)
      : await store.guardarMov({ ...(ya || { id: nuevoId(), alumno: a.id, tipo: "clase", fecha: hoy, hora, clases: 0, monto: 0, medio: "", nota: "" }), estado });
    if (!r.ok) { aviso(MENSAJES[r.error] || MENSAJES.otro); pintarAlumnos(); return; }
    AL.datos.movs = AL.datos.movs.filter((m) => m !== ya);
    if (r.mov) AL.datos.movs.push(r.mov);
    marcarRecien(a.id, r.mov && r.mov.id);
    pintarAlumnos();
    const c = cuentaAlumno(a);
    const volver = async () => {
      const q = ya ? await store.guardarMov(ya) : r.mov ? await store.borrarMov(r.mov.id) : { ok: true };
      if (!q.ok) return aviso(MENSAJES[q.error] || MENSAJES.otro);
      AL.datos.movs = AL.datos.movs.filter((m) => !(r.mov && m.id === r.mov.id));
      if (ya) AL.datos.movs.push(q.mov || ya);
      marcarRecien(a.id, ya && ya.id);
      if (vistaActual === "alumnos") pintarAlumnos();
      aviso(`Listo: la clase de ${primerNombre(a.nombre)} quedó como estaba.`);
    };
    aviso(r.mov ? `${primerNombre(a.nombre)}: ${ESTADO_CLASE[estado].toLowerCase()}. ${saldoTexto(c.saldo)}${c.saldo > 1 ? " clases" : c.saldo === 1 ? " clase" : ""}.` : `Listo: la clase de ${primerNombre(a.nombre)} quedó sin marcar.`, volver);
  };

  // La ficha del alumno: cuántas le quedan, lo que pagó, las clases que tomó y su historial
  const dlgAlumno = (id) => {
    const a = AL.datos.alumnos.find((x) => x.id === id); if (!a) return;
    const c = cuentaAlumno(a), nom = primerNombre(a.nombre);
    const texto = c.saldo < 0 ? `Hola ${nom}, te escribo de ${NEG.nombre}. Tenés ${plural(-c.saldo, "clase", "clases")} por pagar. ¿Me pasás el pago cuando puedas? ¡Gracias!`
      : c.saldo <= 1 ? `Hola ${nom}, te escribo de ${NEG.nombre}. ${c.saldo === 1 ? "Te queda 1 clase" : "Ya usaste todas tus clases"}. ¿Querés que te cargue las próximas?`
      : `Hola ${nom}, te escribo de ${NEG.nombre}.`;
    const wa = waLink({ wa: a.celular }, texto);
    const n = numVivo(Math.abs(c.saldo), "alu-saldo-" + a.id);
    const grande = c.saldo < 0 ? `Debe <b>${n}</b> ${-c.saldo === 1 ? "clase" : "clases"}` : c.saldo === 0 ? `No le quedan clases` : c.saldo === 1 ? `Le queda <b>${n}</b> clase` : `Le quedan <b>${n}</b> clases`;
    const hist = c.ms.slice().sort(recienPrimero);
    abrirDlg(`${cabezaDlg([a.nivel, horarioTexto(a.horario), variosProfes() ? `con ${nombreRec(a.recurso)}` : ""].filter(Boolean).join(" · ") || "Alumno", a.nombre)}
      <div class="alu-f">
        <p class="alu-f__saldo${saldoClase(c.saldo)}${esRecien(a.id) ? " recien" : ""}">${grande}</p>
        ${a.activo ? "" : `<p class="alu-f__baja">No viene más: no aparece en las clases de cada día.</p>`}
        <dl class="alu-f__datos">
          <div><dt>Pagó en total</dt><dd>${plata(c.pagado)}<small>${c.pagos.length ? ` en ${plural(c.pagos.length, "pago", "pagos")}` : ""}</small></dd></div>
          <div><dt>Último pago</dt><dd>${c.ult ? `${corto(c.ult.fecha)}<small> · ${plata(c.ult.monto)}${c.ult.medio ? ` · ${MEDIOS[c.ult.medio]}` : ""}</small>` : "Todavía no pagó"}</dd></div>
          <div><dt>Clases que pagó</dt><dd>${c.pagadas}<small>${c.pagadas ? ` · usó ${c.vino + c.falto}` : ""}</small></dd></div>
          <div><dt>Fue a clase</dt><dd>${veces(c.vino)}</dd></div>
          <div><dt>Faltó</dt><dd>${c.falto + c.aviso ? veces(c.falto + c.aviso) : "Nunca"}<small>${c.falto + c.aviso ? ` · ${[c.aviso ? `avisó ${c.aviso}` : "", c.falto ? `sin avisar ${c.falto}` : ""].filter(Boolean).join(", ")}` : ""}</small></dd></div>
          <div><dt>WhatsApp</dt><dd>${a.celular ? esc(a.celular) : "<small>Sin cargar</small>"}</dd></div>
        </dl>
        ${a.nota ? `<p class="alu-f__nota">${esc(a.nota)}</p>` : ""}
        <div class="acciones alu-f__acc">
          <button type="button" class="btn btn--naranja" data-f="cobrar">${ico("plata")}Cobrar</button>
          <button type="button" class="btn btn--line" data-f="clase">${ico("check")}Cargar clase</button>
          ${wa ? `<a class="btn btn--line" href="${esc(wa)}" target="_blank" rel="noopener">${ico("chat")}WhatsApp</a>` : ""}
          <button type="button" class="btn btn--ghost" data-f="editar">Cambiar datos</button>
        </div>
        <h3 class="alu-f__h">Pagos y clases</h3>
        ${hist.length ? `<ul class="alu-h">${hist.map((m) => `<li class="alu-h__i${m.tipo === "pago" ? " is-pago" : ""}${movRecien(m.id) ? " recien" : ""}" data-mov="${esc(m.id)}">
          <span class="alu-h__f">${esc(DIAS_C[dow(m.fecha)])} ${corto(m.fecha)}</span>
          <span class="alu-h__t">${m.tipo === "pago" ? `<b>Pagó ${plata(m.monto)}</b><small>${esc([m.clases ? plural(m.clases, "clase", "clases") : "", MEDIOS[m.medio] || "", m.nota].filter(Boolean).join(" · "))}</small>`
            : `<b><span class="alu-e is-${m.estado}">${ESTADO_CLASE[m.estado]}</span></b><small>${esc([m.hora ? `Clase de las ${m.hora}` : "Clase", m.nota].filter(Boolean).join(" · "))}</small>`}</span>
          <button type="button" class="quitar" data-borrar-mov="${esc(m.id)}" aria-label="Borrar ${m.tipo === "pago" ? "este pago" : "esta clase"}">${ico("x")}</button></li>`).join("")}</ul>`
          : `<p class="vacio-p">Todavía no tiene pagos ni clases cargadas.</p>`}
        <div class="alu-f__pie" id="alu-pie"><button type="button" class="btn btn--warn" data-f="borrar">Borrar alumno</button></div>
      </div>`);
    $('[data-f="cobrar"]').addEventListener("click", () => dlgPago(a.id));
    $('[data-f="clase"]').addEventListener("click", () => dlgClase(a.id));
    $('[data-f="editar"]').addEventListener("click", () => dlgFormAlumno(a));
    $('[data-f="borrar"]').addEventListener("click", () => {
      $("#alu-pie").innerHTML = `<p class="alu-f__conf">Se borran también sus pagos y sus clases. ¿Borrar a ${esc(a.nombre)}?</p>
        <button type="button" class="btn btn--warn" data-f="borrar-si">Sí, borrar</button><button type="button" class="btn btn--ghost" data-f="borrar-no">No</button>`;
      $('[data-f="borrar-no"]').addEventListener("click", () => dlgAlumno(a.id));
      $('[data-f="borrar-si"]').addEventListener("click", async (e) => {
        ocupado(e.currentTarget, true, "Borrando…");
        const r = await store.borrarAlumno(a.id);
        if (!r.ok) { aviso(MENSAJES[r.error] || MENSAJES.otro); dlgAlumno(a.id); return; }
        AL.datos.alumnos = AL.datos.alumnos.filter((x) => x.id !== a.id); AL.datos.movs = AL.datos.movs.filter((m) => m.alumno !== a.id);
        cerrarDlg(); pintarAlumnos(); aviso(`Listo: ${a.nombre} ya no está en tus alumnos.`);
      });
    });
    $$("[data-borrar-mov]").forEach((b) => b.addEventListener("click", () => {
      const li = b.closest(".alu-h__i"), m = AL.datos.movs.find((x) => x.id === b.dataset.borrarMov); if (!m || li.querySelector(".alu-h__conf")) return;
      li.insertAdjacentHTML("beforeend", `<span class="alu-h__conf">¿Borrar ${m.tipo === "pago" ? "este pago" : "esta clase"}? <button type="button" class="btn btn--warn" data-si>Sí, borrar</button><button type="button" class="btn btn--ghost" data-no>No</button></span>`);
      li.querySelector("[data-no]").addEventListener("click", () => li.querySelector(".alu-h__conf").remove());
      li.querySelector("[data-si]").addEventListener("click", async (e) => {
        ocupado(e.currentTarget, true, "Borrando…");
        const r = await store.borrarMov(m.id);
        if (!r.ok) { aviso(MENSAJES[r.error] || MENSAJES.otro); dlgAlumno(a.id); return; }
        AL.datos.movs = AL.datos.movs.filter((x) => x.id !== m.id);
        pintarAlumnos(); dlgAlumno(a.id); aviso(m.tipo === "pago" ? "Listo: se borró el pago." : "Listo: se borró la clase.");
      });
    }));
  };

  // Sumar un alumno o cambiar sus datos (con su horario fijo: los días y la hora de su clase de todas las semanas)
  const filaHorarioAlu = (dias, hora) => `<div class="alu-hr" data-hr>
      <div class="alu-hr__d" role="group" aria-label="Días">${SEMANA.map((d) => `<label class="dia-chip"><input type="checkbox" value="${d}"${dias.includes(d) ? " checked" : ""} aria-label="${mayus(DIAS[d])}" /><span aria-hidden="true">${DIAS_C[d]}</span></label>`).join("")}</div>
      <select aria-label="Hora">${opcHoras(hora || "19:00")}</select>
      <button type="button" class="quitar" data-quitar-hr aria-label="Quitar este horario">${ico("x")}</button></div>`;
  const dlgFormAlumno = (a) => {
    const nuevo = !a, propio = agendaPropia(), recs = NEG.recursos;
    // el horario, agrupado por hora: una fila por hora con sus días
    const grupos = new Map(); (a ? a.horario : []).forEach((h) => { if (!grupos.has(h.hora)) grupos.set(h.hora, []); grupos.get(h.hora).push(h.dia); });
    const filas = [...grupos].map(([hora, dias]) => filaHorarioAlu(dias, hora)).join("") || filaHorarioAlu([], "19:00");
    const recDef = a ? a.recurso || "" : propio ? YO.recurso : AL.rec || (recs.length === 1 ? "" : YO.recurso && recs.some((x) => x.id === YO.recurso) ? YO.recurso : "");
    abrirDlg(`${cabezaDlg(nuevo ? "Alumnos" : a.nombre, nuevo ? "Sumar alumno" : "Datos del alumno")}
      <form class="nuevo" id="f-alu" novalidate>
        <div class="field"><label for="a-nom">Nombre y apellido</label><input id="a-nom" maxlength="80" value="${esc(a ? a.nombre : "")}" autocomplete="off" required aria-describedby="a-nom-err" /><p class="field__err" id="a-nom-err" hidden>Escribí el nombre del alumno.</p></div>
        <div class="field-row">
          <div class="field"><label for="a-cel">WhatsApp (opcional)</label><input id="a-cel" type="tel" inputmode="tel" maxlength="30" value="${esc(a ? a.celular : "")}" placeholder="Por ejemplo, 2622 51 0000" autocomplete="off" /></div>
          <div class="field"><label for="a-niv">Nivel (opcional)</label><input id="a-niv" maxlength="40" list="a-niveles" value="${esc(a ? a.nivel : "")}" placeholder="Por ejemplo, 6ta" autocomplete="off" /><datalist id="a-niveles">${NIVELES.map((x) => `<option value="${x}"></option>`).join("")}</datalist></div>
        </div>
        ${!propio && recs.length > 1 ? `<div class="field"><label for="a-rec">Profe</label><select id="a-rec"><option value="">Cualquiera del equipo</option>${recs.map((x) => `<option value="${esc(x.id)}"${x.id === recDef ? " selected" : ""}>${esc(x.nombre)}</option>`).join("")}</select></div>` : ""}
        <fieldset class="field alu-hs"><legend>Horario fijo (opcional)</legend>
          <p class="alu-hs__ayuda">El día y la hora de su clase de todas las semanas. Así aparece en las clases de cada día para marcar si vino.</p>
          <div id="a-hs">${filas}</div>
          <button type="button" class="btn btn--ghost alu-hs__mas" id="a-hs-mas">${ico("mas", "ico-mas")}Otro horario</button></fieldset>
        <div class="field"><label for="a-nota">Nota (opcional)</label><textarea id="a-nota" rows="2" maxlength="500" placeholder="Lo que quieras acordarte: qué está trabajando, con quién viene…">${esc(a ? a.nota : "")}</textarea></div>
        ${nuevo ? "" : `<label class="chk"><input type="checkbox" id="a-baja"${a.activo ? "" : " checked"} /> <span>No viene más (deja de aparecer en las clases de cada día)</span></label>`}
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">${ico("check")}${nuevo ? "Sumar alumno" : "Guardar"}</button><button type="button" class="btn btn--ghost btn--lg" data-volver>${nuevo ? "Cancelar" : "Volver"}</button></div>
      </form>`);
    const hs = $("#a-hs");
    const atarQuitar = () => $$("[data-quitar-hr]", hs).forEach((b) => { b.onclick = () => { if ($$("[data-hr]", hs).length > 1) b.closest("[data-hr]").remove(); else $$("input", b.closest("[data-hr]")).forEach((i) => (i.checked = false)); }; });
    atarQuitar();
    $("#a-hs-mas").addEventListener("click", () => { hs.insertAdjacentHTML("beforeend", filaHorarioAlu([], "19:00")); atarQuitar(); });
    $("[data-volver]").addEventListener("click", () => (a ? dlgAlumno(a.id) : cerrarDlg()));
    $("#f-alu").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nom = $("#a-nom").value.trim().replace(/\s+/g, " ");
      $("#a-nom-err").hidden = nom.length >= 2;
      if (nom.length < 2) { $("#a-nom").focus(); return; }
      const horario = [];
      $$("[data-hr]", hs).forEach((f) => { const hora = $("select", f).value; $$("input:checked", f).forEach((i) => { const dia = +i.value; if (!horario.some((h) => h.dia === dia && h.hora === hora)) horario.push({ dia, hora }); }); });
      const sel = $("#a-rec");
      const x = { ...(a || { id: nuevoId(), creado: Date.now() }), nombre: nom, celular: $("#a-cel").value.trim(), nivel: $("#a-niv").value.trim(), horario,
        nota: $("#a-nota").value.trim(), recurso: propio ? YO.recurso : sel ? sel.value : recDef, activo: !($("#a-baja") && $("#a-baja").checked) };
      const btn = e.submitter || $('#f-alu [type="submit"]');
      ocupado(btn, true, "Guardando…");
      const r = await store.guardarAlumno(x);
      ocupado(btn, false);
      if (!r.ok) { aviso(MENSAJES[r.error] || MENSAJES.otro); return; }
      const i = AL.datos.alumnos.findIndex((y) => y.id === r.alumno.id);
      if (i >= 0) AL.datos.alumnos[i] = r.alumno; else AL.datos.alumnos.push(r.alumno);
      pintarAlumnos();
      if (nuevo) { cerrarDlg(); aviso(`Listo: ${r.alumno.nombre} ya está en tus alumnos. Cargale su primer pago desde su ficha.`); dlgAlumno(r.alumno.id); }
      else { dlgAlumno(r.alumno.id); aviso("Listo: se guardaron los datos."); }
    });
    if (nuevo) $("#a-nom").focus();
  };

  // Cargar un pago: cuánto, cuándo, cómo y cuántas clases suma
  const dlgPago = (id) => {
    const a = AL.datos.alumnos.find((x) => x.id === id); if (!a) return;
    const c = cuentaAlumno(a), precio = precioClase(a), hoy = ahora().fecha;
    const cant = c.ult && c.ult.clases ? c.ult.clases : 4;
    abrirDlg(`${cabezaDlg(a.nombre, "Cargar un pago")}
      <form class="nuevo" id="f-pago" novalidate>
        <p class="alu-p__saldo${saldoClase(c.saldo)}">${c.saldo < 0 ? `Debe ${plural(-c.saldo, "clase", "clases")}: se descuentan de las que pague ahora.` : `${saldoTexto(c.saldo)}${c.saldo > 1 ? " clases" : c.saldo === 1 ? " clase" : ""}.`}</p>
        <div class="field"><label for="p-clases">Cuántas clases paga</label>
          <div class="alu-cant"><input id="p-clases" type="number" inputmode="numeric" min="0" max="100" value="${cant}" />
            <span class="alu-cant__at" role="group" aria-label="Atajos">${[1, 4, 8].map((n) => `<button type="button" class="btn btn--line" data-cant="${n}">${n}</button>`).join("")}</span></div></div>
        <div class="field"><label for="p-monto">Cuánto pagó</label><div class="pre"><span aria-hidden="true">$</span><input id="p-monto" type="number" inputmode="numeric" min="0" step="100" value="${cant * precio || ""}" aria-describedby="p-ayuda" /></div>
          <p class="alu-p__ayuda" id="p-ayuda">${precio ? `A ${plata(precio)} la clase.` : "Escribí cuánto te pagó."}</p></div>
        <div class="field-row">
          <div class="field"><label for="p-fecha">Día</label><input id="p-fecha" type="date" value="${hoy}" /></div>
          <div class="field"><label for="p-medio">Cómo pagó</label><select id="p-medio">${Object.entries(MEDIOS).map(([k, t]) => `<option value="${k}"${k === ((c.ult && c.ult.medio) || "transferencia") ? " selected" : ""}>${t}</option>`).join("")}</select></div>
        </div>
        <div class="field"><label for="p-nota">Nota (opcional)</label><input id="p-nota" maxlength="300" placeholder="Por ejemplo, el pack de ${MESES[+hoy.slice(5, 7) - 1]}" autocomplete="off" /></div>
        <p class="field__err" id="p-err" hidden>Poné cuántas clases paga o cuánto pagó.</p>
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">${ico("check")}Guardar el pago</button><button type="button" class="btn btn--ghost btn--lg" data-volver>Volver</button></div>
      </form>`);
    const inC = $("#p-clases"), inM = $("#p-monto");
    let montoTocado = false;
    inM.addEventListener("input", () => (montoTocado = true));
    const alCambiar = () => { if (!montoTocado && precio) inM.value = Math.max(0, +inC.value || 0) * precio || ""; };
    inC.addEventListener("input", alCambiar);
    $$("[data-cant]").forEach((b) => b.addEventListener("click", () => { inC.value = b.dataset.cant; alCambiar(); }));
    $("[data-volver]").addEventListener("click", () => dlgAlumno(a.id));
    $("#f-pago").addEventListener("submit", async (e) => {
      e.preventDefault();
      const clases = Math.min(100, Math.max(0, Math.round(+inC.value || 0))), monto = Math.min(50000000, Math.max(0, Math.round(+inM.value || 0)));
      $("#p-err").hidden = clases > 0 || monto > 0;
      if (!(clases > 0 || monto > 0)) { inC.focus(); return; }
      const btn = e.submitter || $('#f-pago [type="submit"]');
      ocupado(btn, true, "Guardando…");
      const r = await store.guardarMov({ id: nuevoId(), alumno: a.id, tipo: "pago", fecha: $("#p-fecha").value || hoy, hora: "", clases, monto, medio: $("#p-medio").value, estado: "", nota: $("#p-nota").value.trim() });
      ocupado(btn, false);
      if (!r.ok) { aviso(MENSAJES[r.error] || MENSAJES.otro); return; }
      AL.datos.movs.push(r.mov);
      marcarRecien(a.id, r.mov.id);
      pintarAlumnos(); dlgAlumno(a.id);
      const s = cuentaAlumno(a).saldo;
      aviso(`Listo: ${primerNombre(a.nombre)} pagó ${plata(monto)}. ${saldoTexto(s)}${s > 1 ? " clases" : s === 1 ? " clase" : ""}.`);
    });
  };

  // Cargar una clase a mano (otro día, o una clase fuera de su horario fijo)
  const dlgClase = (id) => {
    const a = AL.datos.alumnos.find((x) => x.id === id); if (!a) return;
    const hoy = ahora().fecha, horaDe = (f) => ((a.horario || []).find((h) => h.dia === dow(f)) || {}).hora || "";
    abrirDlg(`${cabezaDlg(a.nombre, "Cargar una clase")}
      <form class="nuevo" id="f-clase" novalidate>
        <div class="seg" data-seg="clase" role="radiogroup" aria-label="Cómo fue">${["vino", "aviso", "falto"].map((k, i) =>
          `<button type="button" role="radio" data-estado="${k}" aria-checked="${i === 0}" aria-pressed="${i === 0}">${ESTADO_CLASE[k]}</button>`).join("")}</div>
        <p class="alu-p__ayuda">Si vino o faltó sin avisar, se descuenta de sus clases. Si avisó que no venía, no.</p>
        <div class="field-row">
          <div class="field"><label for="c-fecha">Día</label><input id="c-fecha" type="date" value="${hoy}" max="${hoy}" /></div>
          <div class="field"><label for="c-hora">Hora</label><select id="c-hora"><option value="">Sin hora</option>${opcHoras(horaDe(hoy) || "")}</select></div>
        </div>
        <div class="field"><label for="c-nota">Nota (opcional)</label><input id="c-nota" maxlength="300" placeholder="Por ejemplo, trabajamos la volea" autocomplete="off" /></div>
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">${ico("check")}Guardar la clase</button><button type="button" class="btn btn--ghost btn--lg" data-volver>Volver</button></div>
      </form>`);
    const selH = $("#c-hora");
    if (!horaDe(hoy)) selH.value = "";
    let est = "vino";
    $$("[data-estado]").forEach((b) => b.addEventListener("click", () => { est = b.dataset.estado; $$("[data-estado]").forEach((x) => { const on = x === b; x.setAttribute("aria-checked", on); x.setAttribute("aria-pressed", on); }); animarSegs(); }));
    animarSegs();
    $("#c-fecha").addEventListener("change", (e) => { const h = horaDe(e.target.value); if (h) selH.value = h; });
    $("[data-volver]").addEventListener("click", () => dlgAlumno(a.id));
    $("#f-clase").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fecha = $("#c-fecha").value || hoy, hora = selH.value;
      const ya = AL.datos.movs.find((m) => m.tipo === "clase" && m.alumno === a.id && m.fecha === fecha && m.hora === hora);
      const btn = e.submitter || $('#f-clase [type="submit"]');
      ocupado(btn, true, "Guardando…");
      const r = await store.guardarMov({ ...(ya || { id: nuevoId(), alumno: a.id, tipo: "clase", clases: 0, monto: 0, medio: "" }), fecha, hora, estado: est, nota: $("#c-nota").value.trim() || (ya ? ya.nota : "") });
      ocupado(btn, false);
      if (!r.ok) { aviso(MENSAJES[r.error] || MENSAJES.otro); return; }
      AL.datos.movs = AL.datos.movs.filter((m) => m !== ya); AL.datos.movs.push(r.mov);
      marcarRecien(a.id, r.mov.id);
      pintarAlumnos(); dlgAlumno(a.id);
      const s = cuentaAlumno(a).saldo;
      aviso(`Listo: ${ya ? `se cambió la clase del ${corto(fecha)}` : "se cargó la clase"}. ${saldoTexto(s)}${s > 1 ? " clases" : s === 1 ? " clase" : ""}.`);
    });
  };

  VISTAS.solicitudes = async () => {
    if (!YO || !YO.admin) return VISTAS.agenda();
    const v = $("#vista");
    v.innerHTML = `<header class="vhead"><div><h1>Solicitudes</h1><p class="vhead__frase">Los negocios que se registraron en Bookea. Hasta que los aprobás, no pueden usar el panel.</p></div></header>
      <section class="card"><p class="card__sub">Cargando solicitudes…</p></section>`;
    const r = await store.solicitudes();
    if (vistaActual !== "solicitudes") return;
    if (!r.ok) { v.querySelector(".card").innerHTML = `<p class="form__msg err">No se pudieron traer las solicitudes. ${esc(MENSAJES[r.error] || MENSAJES.otro)}</p>`; return; }
    const pend = r.lista.filter((x) => x.estado === "pendiente"), rev = r.lista.filter((x) => x.estado !== "pendiente");
    $("#sol-n").hidden = !pend.length; $("#sol-n").textContent = pend.length;
    const fila = (x) => {
      const [txt, cls] = ESTADO_SOL[x.estado] || ESTADO_SOL.pendiente;
      const quien = [x.nombre_dueno, x.email_dueno].filter(Boolean).map(esc).join(" · ");
      const btns = x.estado === "pendiente"
        ? `<button type="button" class="btn btn--ink" data-revisar="${x.id}" data-ok="1">${ico("check")}Aprobar</button><button type="button" class="btn btn--line" data-revisar="${x.id}" data-ok="0">Rechazar</button>`
        : x.estado === "aprobado"
          ? `<button type="button" class="btn btn--line" data-revisar="${x.id}" data-ok="0">Quitar acceso</button>`
          : `<button type="button" class="btn btn--line" data-revisar="${x.id}" data-ok="1">Aprobar</button>`;
      const editar = x.slug ? `<button type="button" class="btn btn--line" data-pagina="${x.id}">${ico("web")}Editar su página</button>` : "";
      return `<li class="sol">
        <div class="sol__q"><b>${esc(x.nombre)}</b><span>${esc([x.rubro, x.ciudad].filter(Boolean).join(" · ") || "Sin rubro")}</span>
          <span>${quien ? `Lo pidió ${quien}` : ""}${x.creado ? ` · ${x.estado === "pendiente" ? "se registró el" : "desde el"} ${fechaCorta(x.creado)}` : ""}</span></div>
        <span class="estado estado--${cls}"><i></i>${txt}</span>
        <div class="sol__acc">${editar}${btns}</div></li>`;
    };
    v.innerHTML = `<header class="vhead"><div><h1>Solicitudes</h1><p class="vhead__frase">Los negocios que se registraron en Bookea. Hasta que los aprobás, no pueden usar el panel.</p></div></header>
      <section class="card" aria-labelledby="s-1">
        <div class="card__head"><div><h2 id="s-1">Esperan tu respuesta</h2><p class="card__sub">${pend.length ? plural(pend.length, "negocio nuevo", "negocios nuevos") : "No hay negocios esperando. Cuando alguien se registre, aparece acá."}</p></div></div>
        ${pend.length ? `<ul class="sols">${pend.map(fila).join("")}</ul>` : ""}
      </section>
      ${rev.length ? `<section class="card" aria-labelledby="s-2">
        <div class="card__head"><div><h2 id="s-2">Ya revisados</h2><p class="card__sub">Podés quitarle el acceso a un negocio o aprobar uno que habías rechazado.</p></div></div>
        <ul class="sols">${rev.map(fila).join("")}</ul></section>` : ""}`;
    $$("[data-pagina]", v).forEach((b) => b.addEventListener("click", () => {
      const x = r.lista.find((y) => y.id === b.dataset.pagina);
      PAGINA_DE = { id: x.id, nombre: x.nombre, slug: x.slug, whatsapp: x.whatsapp || "", pagina: x.pagina && typeof x.pagina === "object" ? x.pagina : {} };
      ir("paginade");
    }));
    $$("[data-revisar]", v).forEach((b) => b.addEventListener("click", async () => {
      const ok = b.dataset.ok === "1", x = r.lista.find((y) => y.id === b.dataset.revisar);
      if (!ok && b.dataset.seguro !== "1") { b.dataset.seguro = "1"; b.textContent = "Tocá de nuevo para confirmar"; return; }
      $$("[data-revisar]", b.parentElement).forEach((y) => (y.disabled = true));
      const res = await store.revisar(b.dataset.revisar, ok);
      if (!res.ok) { aviso(res.error === "sesion" || res.error === "permiso" ? MENSAJES["sin-permiso"] : "No se pudo guardar. " + (MENSAJES[res.error] || MENSAJES.otro)); VISTAS.solicitudes(); return; }
      aviso(ok ? `${x.nombre} quedó aprobado. Ya puede entrar al panel.` : `${x.nombre} quedó sin acceso al panel.`);
      if (NEG && x.id === NEG.id) NEG.estado = res.estado;
      VISTAS.solicitudes();
    }));
  };

  // ---------- Equipo (solo el dueño) ----------
  // El dueño suma personas con un link que les manda por WhatsApp, elige qué puede hacer cada una,
  // se lo cambia cuando quiere y las saca del equipo.
  const chipsPermisos = (lista, rol) => rol === "dueno"
    ? `<span class="chip-p chip-p--todo">Todo, y maneja el equipo</span>`
    : (lista || []).length
      ? PERMISOS.filter((x) => lista.includes(x.k)).map((x) => `<span class="chip-p">${esc(x.c)}</span>`).join("")
      : `<span class="chip-p chip-p--nada">Solo su cuenta</span>`;
  // Servicios: quien atiende clientes tiene su agenda (un profesional de Mi negocio) y ve solo sus turnos
  const chipAgenda = (rec, rol) => (!esServicio(NEG) ? "" : rol === "dueno" ? "" : rec ? `<span class="chip-p chip-p--ag">${ico("agenda")}Su agenda: ${esc(nombreRec(rec))}</span>` : `<span class="chip-p">Ve todas las agendas</span>`);
  // (nueva: al invitar, viene elegido "Atiende clientes"; al cambiar la de alguien, lo que tiene)
  const campoAgenda = (rec, nueva = false) => {
    const pro = NEG.recursos.find((r) => r.id === rec);
    const atiende = nueva || !!pro;
    return `<fieldset class="permisos ag-elige"><legend>Su agenda</legend>
      <label class="perm"><input type="radio" name="ag" value="si" ${atiende ? "checked" : ""} /><span><b>Atiende clientes</b><small>Tiene su propia agenda: entra y ve solo sus turnos, no los de los demás.</small></span></label>
      <div class="field ag-cual"><label for="ag-rec">Su agenda es</label><select id="ag-rec"><option value="">Una nueva, con su nombre</option>${NEG.recursos.map((r) => `<option value="${esc(r.id)}" ${pro && pro.id === r.id ? "selected" : ""}>La de ${esc(r.nombre)}</option>`).join("")}</select></div>
      <label class="perm"><input type="radio" name="ag" value="no" ${atiende ? "" : "checked"} /><span><b>No atiende clientes</b><small>Ve las agendas de todos. Por ejemplo, quien está en el mostrador.</small></span></label></fieldset>`;
  };
  const engancharAgenda = (f) => {
    const pintar = () => { const c = $(".ag-cual", f); if (c) c.hidden = !$('input[name="ag"][value="si"]', f).checked; };
    f.addEventListener("change", (e) => { if (e.target.name === "ag") pintar(); });
    pintar();
  };
  // Lo elegido: "" (ve todas) o el id de su agenda; si es una nueva, se suma a Profesionales con su nombre y se guarda
  const leerAgenda = async (f, nombre) => {
    if (!esServicio(NEG) || !$('input[name="ag"]', f)) return { ok: true, recurso: undefined };
    if (!$('input[name="ag"][value="si"]', f).checked) return { ok: true, recurso: "" };
    const elegido = $("#ag-rec", f).value;
    if (elegido) return { ok: true, recurso: elegido };
    const nuevo = { id: `r${Date.now().toString(36)}`, nombre: String(nombre || "Profesional").trim().slice(0, 40), detalle: "", servicios: [] };
    NEG.recursos.push(nuevo);
    const r = await sincronizar();
    if (!r.ok) { NEG.recursos.splice(NEG.recursos.indexOf(nuevo), 1); return r; }
    return { ok: true, recurso: nuevo.id };
  };
  const linkInvitacion = (token) => `${location.origin}${location.pathname}?invitacion=${token}`;
  const textoInvitacion = (i) => `Hola${i.nombre ? " " + primerNombre(i.nombre) : ""}, te sumé al equipo de ${NEG.nombre} en Bookea. `
    + `Creá tu cuenta con tu email (${i.email}) desde este link: ${linkInvitacion(i.token)}`;
  const waInvitacion = (i) => `https://wa.me/?text=${encodeURIComponent(textoInvitacion(i))}`;
  const casillasPermisos = (marcados) => `<fieldset class="permisos"><legend>Qué puede hacer en el panel</legend>
    ${PERMISOS.map((x) => `<label class="perm"><input type="checkbox" name="perm" value="${x.k}" ${marcados.includes(x.k) ? "checked" : ""} />
      <span><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span></label>`).join("")}
    <p class="field__help">Cuenta, para cambiar su nombre y su contraseña, la tiene siempre. El equipo lo manejás solo vos.</p></fieldset>`;
  // Cargar turnos necesita ver la agenda: se tildan y destildan juntas
  const engancharCasillas = (cont) => cont.addEventListener("change", (e) => {
    const cb = (k) => $(`input[name="perm"][value="${k}"]`, cont);
    if (e.target.value === "turnos" && e.target.checked) cb("agenda").checked = true;
    if (e.target.value === "agenda" && !e.target.checked) cb("turnos").checked = false;
  });
  const leerCasillas = (cont) => limpiarPermisos($$('input[name="perm"]:checked', cont).map((i) => i.value));
  const venceTxt = (iso) => { const d = Math.ceil((new Date(iso) - Date.now()) / 864e5); return d <= 1 ? "vence hoy" : `vence en ${d} días`; };
  const copiarTexto = async (texto, btn, input) => {
    try { await navigator.clipboard.writeText(texto); } catch { if (input) { input.select(); try { document.execCommand("copy"); } catch { /* queda seleccionado */ } } }
    Mov.hecho(btn, "Copiado");
  };
  // Dos toques para lo que no se deshace (sacar a alguien, anular un link)
  const dosToques = (b) => {
    if (b.dataset.seguro === "1") return true;
    b.dataset.seguro = "1"; b.textContent = "Tocá de nuevo para confirmar";
    setTimeout(() => { if (b.isConnected && b.dataset.seguro === "1") { b.dataset.seguro = ""; b.textContent = b.dataset.txt0; } }, 4000);
    return false;
  };

  VISTAS.equipo = async () => {
    if (!esDueno()) return ir(primeraVista());
    const v = $("#vista");
    const head = `<header class="vhead"><div><h1>Equipo</h1><p class="vhead__frase">${esServicio(NEG) ? "Sumá a quienes atienden en tu negocio. Cada uno entra con su email y tiene su propia agenda: ve solo sus turnos. Vos ves los de todos." : "Sumá a las personas que te ayudan con el negocio. Cada una entra con su email y su contraseña, y ve solo lo que vos le habilitás."}</p></div>
      <div class="vhead__acc"><button type="button" class="btn btn--naranja" data-invitar>${ico("mas", "ico-mas")}Sumar a alguien</button></div></header>`;
    if (!v.querySelector(".eqs")) {
      v.innerHTML = head + `<section class="card"><p class="card__sub">Cargando tu equipo…</p></section>`;
      $("[data-invitar]", v).addEventListener("click", dlgInvitar); // ya responde mientras carga la lista
    }
    const r = await store.equipo();
    if (vistaActual !== "equipo") return;
    if (!r.ok) {
      v.innerHTML = head + `<section class="card"><p class="form__msg err">No se pudo traer tu equipo. ${esc(MENSAJES[r.error] || MENSAJES.otro)}</p></section>`;
      $("[data-invitar]", v).addEventListener("click", dlgInvitar);
      return;
    }
    const otros = r.miembros.filter((m) => m.rol !== "dueno");
    const fila = (m) => `<li class="eq">
        <span class="eq__av" aria-hidden="true">${esc(iniciales(m.nombre || m.email))}</span>
        <div class="eq__q"><b>${esc(m.nombre || m.email)}${m.yo ? " (vos)" : ""}</b><span>${esc(m.email)}</span><div class="eq__p">${chipAgenda(m.recurso, m.rol)}${chipsPermisos(m.permisos, m.rol)}</div></div>
        ${m.rol === "dueno" ? `<span class="estado estado--confirmada eq__rol"><i aria-hidden="true"></i>Dueño</span>`
          : `<div class="eq__acc"><button type="button" class="btn btn--line btn--sm" data-permisos="${esc(m.id)}">${esServicio(NEG) ? "Cambiar agenda y permisos" : "Cambiar permisos"}</button>
             <button type="button" class="btn btn--warn btn--sm" data-quitar="${esc(m.id)}" data-txt0="Sacar del equipo">Sacar del equipo</button></div>`}
      </li>`;
    const filaInv = (i) => `<li class="eq eq--inv">
        <span class="eq__av eq__av--inv" aria-hidden="true">${ico("chat")}</span>
        <div class="eq__q"><b>${esc(i.nombre || i.email)}</b><span>${esc(i.email)} · todavía no creó su cuenta · ${venceTxt(i.vence)}</span><div class="eq__p">${chipAgenda(i.recurso, "encargado")}${chipsPermisos(i.permisos, "encargado")}</div></div>
        <div class="eq__acc"><a class="btn btn--ghost btn--sm" href="${waInvitacion(i)}" target="_blank" rel="noopener">${ico("chat")}Mandar por WhatsApp</a>
          <button type="button" class="btn btn--line btn--sm" data-copiar-inv="${esc(i.token)}">${icoCopiar("Copiar link")}</button>
          <button type="button" class="btn btn--warn btn--sm" data-anular="${esc(i.id)}" data-txt0="Anular">Anular</button></div>
      </li>`;
    // a la derecha, en noche: qué puede hacer cada uno (los mismos permisos que se tildan al invitar)
    const guia = `<aside class="card eq-guia" aria-labelledby="eq-3">
        <h2 id="eq-3">Qué puede hacer cada uno</h2>
        <p class="eq-guia__sub">Al sumar a alguien elegís qué ve y qué hace. Lo podés cambiar cuando quieras.</p>
        <ul class="eq-guia__l">${esServicio(NEG) ? `<li><b>Su agenda</b><span>Quien atiende clientes ve y maneja solo sus turnos. Quien no atiende, como el mostrador, ve los de todos.</span></li>` : ""}${PERMISOS.map((x) => `<li><b>${x.t}</b><span>${x.d}</span></li>`).join("")}
          <li><b>Su cuenta</b><span>Su nombre y su contraseña los cambia cada uno. El equipo lo manejás solo vos.</span></li></ul>
      </aside>`;
    v.innerHTML = head + `<div class="eq-grid"><div class="eq-col">
      <section class="card" aria-labelledby="eq-1">
        <div class="card__head"><div><h2 id="eq-1">En el equipo</h2>${otros.length
          ? `<p class="card__sub">${plural(r.miembros.length, "persona entra", "personas entran")} a este panel.</p>` : ""}</div></div>
        <ul class="eqs">${r.miembros.map(fila).join("")}</ul>
        ${!otros.length && !r.invitaciones.length ? `<div class="eq-vacio"><h3>Así sumás a alguien</h3>
          <ol><li>Tocá <b>Sumar a alguien</b> y escribí su nombre y su email.</li><li>Elegí qué puede ver y hacer en el panel.</li>
          <li>Mandale el link por WhatsApp. Entra con su email y una contraseña que elige.</li></ol></div>` : ""}
      </section>
      ${r.invitaciones.length ? `<section class="card" aria-labelledby="eq-2">
        <div class="card__head"><div><h2 id="eq-2">Invitaciones sin usar</h2><p class="card__sub">Cada link sirve una sola vez, para ese email, y vence a los 7 días.</p></div></div>
        <ul class="eqs">${r.invitaciones.map(filaInv).join("")}</ul></section>` : ""}</div>${guia}</div>`;
    $("[data-invitar]", v).addEventListener("click", dlgInvitar);
    $$("[data-permisos]", v).forEach((b) => b.addEventListener("click", () => dlgPermisos(r.miembros.find((m) => m.id === b.dataset.permisos))));
    $$("[data-copiar-inv]", v).forEach((b) => b.addEventListener("click", () => { copiarTexto(linkInvitacion(b.dataset.copiarInv), b); aviso("Link copiado. Mandáselo por WhatsApp o por mail."); }));
    $$("[data-quitar]", v).forEach((b) => b.addEventListener("click", async () => {
      if (!dosToques(b)) return;
      const m = r.miembros.find((x) => x.id === b.dataset.quitar);
      b.disabled = true;
      const res = await store.quitarMiembro(m.id);
      if (!res.ok) { aviso("No se pudo sacar del equipo. " + (MENSAJES[res.error] || MENSAJES.otro)); VISTAS.equipo(); return; }
      aviso(`${m.nombre || m.email} ya no entra a tu panel.`);
      VISTAS.equipo();
    }));
    $$("[data-anular]", v).forEach((b) => b.addEventListener("click", async () => {
      if (!dosToques(b)) return;
      b.disabled = true;
      const res = await store.anularInvitacion(b.dataset.anular);
      if (!res.ok) { aviso("No se pudo anular. " + (MENSAJES[res.error] || MENSAJES.otro)); VISTAS.equipo(); return; }
      aviso("Invitación anulada: ese link ya no sirve.");
      VISTAS.equipo();
    }));
  };

  const dlgInvitar = () => {
    abrirDlg(`${cabezaDlg(NEG.nombre, "Sumar a alguien al equipo")}
      <form class="nuevo" id="f-invitar" novalidate>
        <p class="dlg__intro">Te damos un link para mandarle. Con ese link crea su cuenta y entra a tu panel con lo que tildes acá.</p>
        <div class="field-row">
          <div class="field"><label for="iv-nombre">Nombre</label><input id="iv-nombre" autocomplete="off" aria-describedby="iv-nombre-err" /><p class="field__err" id="iv-nombre-err" hidden>Escribí su nombre.</p></div>
          <div class="field"><label for="iv-email">Su email</label><input id="iv-email" type="email" autocapitalize="none" spellcheck="false" inputmode="email" autocomplete="off" aria-describedby="iv-email-ayuda iv-email-err" />
            <p class="field__help" id="iv-email-ayuda">Con este email va a entrar.</p><p class="field__err" id="iv-email-err" hidden></p></div>
        </div>
        ${esServicio(NEG) ? campoAgenda("", true) : ""}
        ${casillasPermisos(PERMISOS_NUEVO)}
        <p class="form__msg err" id="iv-msg" role="alert"></p>
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">Crear el link</button><button type="button" class="btn btn--ghost btn--lg" data-cerrar>Cancelar</button></div>
      </form>`);
    const f = $("#f-invitar");
    engancharCasillas(f);
    if (esServicio(NEG)) {
      engancharAgenda(f);
      // si ya está en Profesionales con ese nombre, se elige su agenda sola
      $("#iv-nombre").addEventListener("input", (e) => {
        const pro = NEG.recursos.find((r) => primerNombre(r.nombre).toLowerCase() === primerNombre(e.target.value).toLowerCase());
        if (pro) $("#ag-rec").value = pro.id;
      });
    }
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nombre = $("#iv-nombre").value.trim(), email = correo($("#iv-email").value), permisos = leerCasillas(f);
      $("#iv-msg").textContent = "";
      const ok = [
        marcar($("#iv-nombre"), "iv-nombre-err", !nombre),
        marcar($("#iv-email"), "iv-email-err", !EMAIL_OK.test(email) ? "Escribí un email válido, por ejemplo nombre@gmail.com." : email === correo(YO.email) ? "Ese es tu email: vos ya estás en el equipo." : false),
      ];
      if (ok.includes(false)) { const p = $(".is-invalid", f); p && p.focus(); return; }
      const btn = $('button[type="submit"]', f);
      ocupado(btn, true, "Creando el link…");
      const ag = await leerAgenda(f, nombre);
      if (!ag.ok) { ocupado(btn, false); $("#iv-msg").textContent = MENSAJES[ag.error] || MENSAJES.otro; return; }
      const r = await store.invitar({ email, nombre, permisos, recurso: ag.recurso || "" });
      ocupado(btn, false);
      if (!r.ok) {
        if (r.error === "ya-en-equipo" || r.error === "email-invalido") { marcar($("#iv-email"), "iv-email-err", MENSAJES[r.error]); $("#iv-email").focus(); return; }
        $("#iv-msg").textContent = MENSAJES[r.error] || MENSAJES.otro;
        return;
      }
      dlgInvitacionLista({ token: r.token, nombre, email });
      if (vistaActual === "equipo") VISTAS.equipo();
    });
  };
  const dlgInvitacionLista = (i) => {
    const link = linkInvitacion(i.token), quien = primerNombre(i.nombre) || i.email;
    abrirDlg(`${cabezaDlg(NEG.nombre, `Listo. Mandale el link a ${quien}`)}
      <p>Con este link, ${esc(quien)} crea su cuenta con <b>${esc(i.email)}</b> y entra a tu panel con lo que elegiste. Sirve una sola vez y vence en 7 días.</p>
      <div class="field"><label for="iv-link">Link de invitación</label>
        <div class="slug slug--link"><input id="iv-link" value="${esc(link)}" readonly /><button type="button" class="btn btn--ghost btn--sm" id="iv-copiar">${icoCopiar("Copiar")}</button></div></div>
      <div class="acciones"><a class="btn btn--ink btn--lg" href="${waInvitacion(i)}" target="_blank" rel="noopener">${ico("chat")}Mandar por WhatsApp</a>
        <button type="button" class="btn btn--ghost btn--lg" data-cerrar>Listo</button></div>`);
    $("#iv-copiar").addEventListener("click", (e) => { copiarTexto(link, e.currentTarget, $("#iv-link")); aviso("Link copiado."); });
  };
  const dlgPermisos = (m) => {
    if (!m) return;
    abrirDlg(`${cabezaDlg(m.email, esServicio(NEG) ? `Agenda y permisos de ${m.nombre || m.email}` : `Qué puede hacer ${m.nombre || m.email}`)}
      <form class="nuevo" id="f-perm" novalidate>
        ${esServicio(NEG) ? campoAgenda(m.recurso || "") : ""}
        ${casillasPermisos(m.permisos)}
        <p class="field__help">Vale enseguida. Si tiene el panel abierto, lo ve al volver a la pantalla.</p>
        <p class="form__msg err" id="pm-msg" role="alert"></p>
        <div class="acciones"><button type="submit" class="btn btn--ink btn--lg">Guardar</button><button type="button" class="btn btn--ghost btn--lg" data-cerrar>Cancelar</button></div>
      </form>`);
    const f = $("#f-perm");
    engancharCasillas(f);
    if (esServicio(NEG)) engancharAgenda(f);
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $('button[type="submit"]', f);
      ocupado(btn, true, "Guardando…");
      const ag = await leerAgenda(f, m.nombre || m.email);
      let r = ag.ok ? await store.cambiarPermisos(m.id, leerCasillas(f)) : ag;
      if (r.ok && ag.recurso !== undefined && ag.recurso !== (m.recurso || "")) r = await store.cambiarAgenda(m.id, ag.recurso);
      ocupado(btn, false);
      if (!r.ok) { $("#pm-msg").textContent = MENSAJES[r.error] || MENSAJES.otro; return; }
      cerrarDlg(); aviso(`Listo: cambiaste lo que puede hacer ${m.nombre || m.email}.`);
      VISTAS.equipo();
    });
  };

  // ---------- Cuenta ----------
  VISTAS.cuenta = () => {
    const local_ = store.modo === "local";
    $("#vista").innerHTML = `
      <header class="vhead"><div><h1>Cuenta</h1><p class="vhead__frase">Tus datos para entrar al panel. Cada administrador entra con su email y su contraseña.</p></div></header>
      <div class="cu">
        <section class="card cu-yo" aria-labelledby="cu-0">
          <div class="cu-yo__top"><span class="cu-yo__av" aria-hidden="true">${esc(iniciales(YO.nombre || YO.email))}</span>
            <div class="cu-yo__q"><h2 id="cu-0">${esc(YO.nombre || "Tu cuenta")}</h2><p>${esDueno() ? "Podés hacer todo y manejar el equipo" : "Parte del equipo"}</p></div></div>
          <div class="cu-yo__neg"><span class="mono" aria-hidden="true">${fotoPerfil(NEG.foto) ? `<img src="${fotoPerfil(NEG.foto)}" alt="" />` : esc(iniciales(NEG.nombre))}</span>
            <div><p class="cu-yo__rol">${esDueno() ? "Dueño de" : "En el equipo de"}</p><b>${esc(NEG.nombre)}</b><small>${esc([NEG.rubro, NEG.ciudad].filter(Boolean).join(" · "))}</small></div></div>
          <a class="cu-yo__link" href="${linkWeb(NEG.slug)}" target="_blank" rel="noopener">${ico("afuera")}<span>bookea.ar/<b>${esc(NEG.slug)}</b></span></a>
          ${esDueno() ? `<div class="cu-yo__eq"><h3 id="cu-5">Tu equipo</h3><p>Sumá a las personas que te ayudan y elegí qué puede ver y hacer cada una.</p>
            <button type="button" class="btn btn--crema" id="cu-equipo">${ico("equipo")}Ver y sumar personas</button></div>`
          : `<div class="cu-yo__eq"><h3 id="cu-5">Tu lugar en el equipo</h3><p>Lo que podés hacer lo elige el dueño del negocio. En este panel podés:</p>
            <div class="eq__p">${chipAgenda(YO.recurso || "", YO.rol)}${chipsPermisos(YO.permisos, YO.rol)}</div><p>${agendaPropia() ? "Ves y manejás solo tus turnos. " : ""}Si necesitás algo más, pedíselo al dueño.</p></div>`}
        </section>
        ${agendaPropia() ? `<section class="card cu-c cu-mp" aria-labelledby="cu-6"><div><h2 id="cu-6">Tus señas en Mercado Pago</h2><p class="card__sub">Conectá tu cuenta y la seña de cada turno tuyo que reservan en bookea.ar entra en tu Mercado Pago.</p></div>
          <div class="mpc" id="g-mp-pro" aria-live="polite">${htmlMPPro()}</div></section>` : ""}
        <section class="card cu-c" aria-labelledby="cu-1"><div><h2 id="cu-1">Tus datos</h2><p class="card__sub">Tu nombre aparece en el panel. El email es con el que entrás${local_ ? "" : " y adonde te llega el link si te olvidás la contraseña"}.</p></div>
          <form class="cu-f" id="f-datos" novalidate>
            <div class="field"><label for="cu-nombre">Tu nombre</label><input id="cu-nombre" value="${esc(YO.nombre)}" autocomplete="name" aria-describedby="cu-nombre-err" /><p class="field__err" id="cu-nombre-err" hidden>Escribí tu nombre.</p></div>
            <div class="field"><label for="cu-user">Email</label><input id="cu-user" type="email" value="${esc(YO.email)}" disabled aria-describedby="cu-user-ayuda" /><p class="field__help" id="cu-user-ayuda">El email no se puede cambiar desde acá.</p></div>
            <div class="acciones"><button type="submit" class="btn btn--ink">Guardar</button></div>
          </form></section>
        <section class="card cu-c" aria-labelledby="cu-2"><div><h2 id="cu-2">Cambiar contraseña</h2><p class="card__sub">Usá al menos 8 caracteres. Cada vez que abrís o refrescás el panel te la pide de nuevo.</p></div>
          <form class="cu-f" id="f-clave" novalidate>
            <input type="email" autocomplete="username" value="${esc(YO.email)}" hidden />
            <div class="field"><label for="cu-a">Contraseña actual</label><input id="cu-a" type="password" autocomplete="current-password" aria-describedby="cu-a-err" /><p class="field__err" id="cu-a-err" hidden>La contraseña actual no coincide.</p></div>
            <div class="field"><label for="cu-n">Contraseña nueva</label><input id="cu-n" type="password" autocomplete="new-password" aria-describedby="cu-n-err" /><p class="field__err" id="cu-n-err" hidden>Usá al menos 8 caracteres.</p></div>
            <div class="field"><label for="cu-r">Repetí la nueva</label><input id="cu-r" type="password" autocomplete="new-password" aria-describedby="cu-r-err" /><p class="field__err" id="cu-r-err" hidden>Las dos contraseñas no coinciden.</p></div>
            <p class="form__msg err" id="cu-msg" role="alert"></p>
            <div class="acciones"><button type="submit" class="btn btn--ink">Cambiar contraseña</button></div>
          </form></section>
        ${YO.admin ? `<section class="card cu-c" aria-labelledby="cu-4"><div><h2 id="cu-4">Equipo de Bookea</h2><p class="card__sub">Los negocios que se registran esperan tu aprobación antes de poder usar el panel.</p></div>
          <button type="button" class="btn btn--ink" id="cu-sol">Ver solicitudes de negocios</button></section>` : ""}
        ${local_ ? `<section class="card cu-c peligro" aria-labelledby="cu-3"><div><h2 id="cu-3">Datos de prueba</h2><p class="card__sub">En esta vista de prueba, todo se guarda solo en este navegador. Si borrás todo, vuelve el negocio de ejemplo y se pierden las cuentas que creaste.</p></div>
          <button type="button" class="btn btn--warn" id="cu-reset">Borrar todo y volver al ejemplo</button></section>` : ""}
      </div>`;
    if (agendaPropia()) cargarMPPro(); // su Mercado Pago (profesional con agenda propia)
    $("#f-datos").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nom = $("#cu-nombre").value.trim(), btn = $('button[type="submit"]', e.target);
      if (!marcar($("#cu-nombre"), "cu-nombre-err", !nom ? "Escribí tu nombre." : false)) return;
      ocupado(btn, true, "Guardando…");
      const r = await store.cambiarNombre(nom);
      ocupado(btn, false);
      if (!r.ok) { marcar($("#cu-nombre"), "cu-nombre-err", "No se pudo guardar. " + (MENSAJES[r.error] || MENSAJES.otro)); return; }
      YO.nombre = nom; pintarLado(); aviso("Datos guardados.");
    });
    $("#f-clave").addEventListener("submit", async (e) => {
      e.preventDefault();
      const a = $("#cu-a").value, nn = $("#cu-n").value, rr = $("#cu-r").value, btn = $('button[type="submit"]', e.target), msg = $("#cu-msg");
      msg.textContent = "";
      const okN = marcar($("#cu-n"), "cu-n-err", nn.length < 8 ? "Usá al menos 8 caracteres." : false);
      const okR = marcar($("#cu-r"), "cu-r-err", nn !== rr || !rr);
      const okA = marcar($("#cu-a"), "cu-a-err", !a ? "Escribí tu contraseña actual." : false);
      if (!okA || !okN || !okR) return;
      ocupado(btn, true, "Cambiando…");
      const r = await store.cambiarClave(a, nn);
      ocupado(btn, false);
      if (!r.ok) {
        if (r.error === "actual-mal") { marcar($("#cu-a"), "cu-a-err", "La contraseña actual no coincide."); return; }
        if (r.error === "clave-debil") { marcar($("#cu-n"), "cu-n-err", MENSAJES["clave-debil"]); return; }
        msg.textContent = MENSAJES[r.error] || MENSAJES.otro;
        return;
      }
      e.target.reset(); aviso("Contraseña cambiada.");
    });
    const sol = $("#cu-sol");
    sol && sol.addEventListener("click", () => ir("solicitudes"));
    const eq = $("#cu-equipo");
    eq && eq.addEventListener("click", () => ir("equipo"));
    const reset = $("#cu-reset");
    reset && reset.addEventListener("click", async (e) => {
      if (e.currentTarget.dataset.seguro !== "1") { e.currentTarget.dataset.seguro = "1"; e.currentTarget.textContent = "Tocá de nuevo para confirmar"; return; }
      local.del(CLAVE); await cargar(); await salir(); aviso("Listo. Volvió el negocio de ejemplo.");
    });
  };

  // ---------- Entrada: sumarse a un equipo con el link de una invitación (admin.html?invitacion=…) ----------
  let INVITACION = (() => { const t = new URLSearchParams(window.location.search).get("invitacion"); return t && /^[0-9a-f]{32,128}$/i.test(t) ? t : null; })();
  let INV_DATOS = null;
  // Una vez usado, el link se olvida (de la dirección y del panel), así no se intenta usar de nuevo
  const sacarInvitacionDeLaDireccion = () => {
    INVITACION = null; INV_DATOS = null;
    try { history.replaceState(null, "", window.location.pathname + window.location.hash); } catch { /* queda la dirección */ }
  };
  const listaPermisos = (lista) => PERMISOS.filter((x) => (lista || []).includes(x.k)).map((x) => x.t.toLowerCase());
  const mostrarInvitacion = async () => {
    mostrarEntrada("unirse");
    $("#u-sub").textContent = "Buscando tu invitación…";
    $(".u-campos").hidden = true; $("#u-crear").hidden = true;
    const r = await store.verInvitacion(INVITACION);
    if (!r.ok || !r.invitacion.valida) {
      $("#u-neg").textContent = r.ok ? r.invitacion.negocio : "";
      $("#t-unirse").textContent = "Este link ya no sirve";
      $("#u-sub").textContent = r.ok ? MENSAJES["invitacion-vencida"] : (MENSAJES[r.error] || MENSAJES["invitacion-no-existe"]);
      return;
    }
    INV_DATOS = r.invitacion;
    const puedeHacer = listaPermisos(INV_DATOS.permisos);
    $("#u-neg").textContent = "Invitación de " + INV_DATOS.negocio;
    $("#t-unirse").textContent = `Sumate al equipo de ${INV_DATOS.negocio}`;
    $("#u-sub").textContent = `Te invitaron a usar el panel de Bookea con ${INV_DATOS.email}. Elegí tu contraseña y listo.`
      + (puedeHacer.length ? ` Vas a poder ${puedeHacer.join(", ").replace(/, ([^,]*)$/, " y $1")}.` : "");
    $(".u-campos").hidden = false; $("#u-crear").hidden = false;
    $("#u-nombre").value = INV_DATOS.nombre || "";
    $("#u-email").value = INV_DATOS.email;
    $("#i-email").value = INV_DATOS.email; // por si ya tiene cuenta y toca "Ingresá"
    (INV_DATOS.nombre ? $("#u-clave") : $("#u-nombre")).focus({ preventScroll: true });
  };
  $("#f-unirse").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!INV_DATOS) return;
    const v = (id) => document.getElementById(id), btn = $("#u-crear"), msg = $("#u-msg");
    const nombre = v("u-nombre").value.trim(), email = correo(v("u-email").value), clave = v("u-clave").value, clave2 = v("u-clave2").value;
    msg.textContent = "";
    const ok = [
      marcar(v("u-nombre"), "u-nombre-err", !nombre),
      marcar(v("u-email"), "u-email-err", !EMAIL_OK.test(email) ? "Escribí un email válido." : email !== INV_DATOS.email ? `${MENSAJES["invitacion-otro-email"]} Usá ${INV_DATOS.email}.` : false),
      marcar(v("u-clave"), "u-clave-err", clave.length < 8 ? "Usá al menos 8 caracteres." : false),
      marcar(v("u-clave2"), "u-clave2-err", clave2 !== clave || !clave2),
    ];
    if (ok.includes(false)) { const p = $(".is-invalid", e.target); p && p.focus(); return; }
    ocupado(btn, true, "Creando tu cuenta…");
    const r = await store.unirse({ token: INVITACION, nombre, email, clave });
    ocupado(btn, false);
    if (!r.ok) {
      if (r.error === "existe") { marcar(v("u-email"), "u-email-err", "Ya hay una cuenta con ese email. Tocá “Ingresá” y entrá con tu contraseña."); return; }
      if (r.error === "clave-debil") { marcar(v("u-clave"), "u-clave-err", MENSAJES["clave-debil"]); v("u-clave").focus(); return; }
      if (r.error === "sin-negocio") { msg.textContent = "Tu cuenta se creó, pero no pudimos sumarte al equipo. Pedile al dueño un link nuevo."; return; }
      msg.textContent = MENSAJES[r.error] || MENSAJES.otro;
      return;
    }
    sacarInvitacionDeLaDireccion();
    e.target.reset();
    if (r.confirmar) {
      mostrarEntrada("ingresar");
      $("#i-email").value = email;
      const m = $("#i-msg"); m.className = "form__msg ok";
      m.textContent = `Te mandamos un mail a ${email}. Abrilo y tocá el link para confirmar tu email; después entrás acá con tu email y tu contraseña.`;
      return;
    }
    const p = primerNombre(nombre);
    pasar(r.datos, "agenda", () => bienvenida(p ? `Hola, ${p}.` : "Hola.", `Ya estás en el equipo de ${r.datos.negocio.nombre}.`));
  });

  // ---------- Llegada desde "Sumá tu negocio" (index.html) ----------
  // Ese formulario es el primer paso del registro: trae el nombre, el negocio y el rubro
  // (en la dirección y, por las dudas, anotados en el navegador). Acá se sigue con el email y la contraseña.
  const ALTA = (() => {
    let d = null;
    try { d = JSON.parse(sessionStorage.getItem("bookea:alta") || "null"); sessionStorage.removeItem("bookea:alta"); } catch { /* sin datos */ }
    const q = new URLSearchParams(window.location.search);
    if (q.has("alta")) {
      d = { nombre: q.get("nombre") || (d && d.nombre), negocio: q.get("negocio") || (d && d.negocio), rubro: q.get("rubro") || (d && d.rubro) };
      try { history.replaceState(null, "", window.location.pathname + window.location.hash); } catch { /* queda la dirección larga */ }
    }
    return d && typeof d === "object" ? d : null;
  })();
  const entradaInicial = () => {
    if (INVITACION) return mostrarInvitacion();
    if (!ALTA) return mostrarEntrada();
    mostrarEntrada("registro");
    for (const k of ["nombre", "negocio", "rubro"]) if (ALTA[k]) $("#r-" + k).value = String(ALTA[k]).slice(0, 80);
    const falta = ["#r-nombre", "#r-negocio", "#r-rubro", "#r-email"].map((sel) => $(sel)).find((el) => !el.value);
    falta && falta.focus({ preventScroll: true });
  };

  // ---------- Vuelta de Mercado Pago ----------
  // La función "mp" vuelve a admin.html?mp=conectado (o cancelado, vencido, error). Si es la pestaña que abrió "Conectar
  // Mercado Pago", le avisa al panel (que sigue abierto en la otra), lo dice y se cierra; si no, se dice al entrar.
  const VUELTA_MP = (() => {
    const r = new URLSearchParams(window.location.search).get("mp");
    if (!r || !MP_VUELTA[r]) return null;
    try { history.replaceState(null, "", window.location.pathname + window.location.hash); } catch { /* queda la dirección */ }
    const abierta = Date.now() - (+local.get(MP_PESTANA) || 0) < 30 * 60e3;
    local.del(MP_PESTANA);
    if (mpCanal) { try { mpCanal.postMessage(r); } catch { /* sin aviso: al volver, "Ya di el permiso" */ } }
    else local.set(MP_RESULTADO, `${r}|${Date.now()}`);
    return { r, abierta };
  })();
  const mostrarVueltaMP = (r) => {
    $("#cargando").hidden = true; $("#panel").hidden = true; $("#entrada").hidden = true;
    const ok = r === "conectado", m = document.createElement("main");
    m.className = "mpv"; m.id = "mp-vuelta";
    m.innerHTML = `<div class="mpv__caja"><span class="mpv__ic${ok ? "" : " mpv__ic--no"}">${ok ? tilde() : ico("x")}</span>
      <h1>${ok ? "Mercado Pago quedó conectado" : "Mercado Pago no se conectó"}</h1><p>${ok ? "Desde ahora, la seña de cada turno que reservan en bookea.ar entra en tu cuenta de Mercado Pago." : esc(MP_VUELTA[r])}</p>
      <p class="mpv__sub">Ya podés cerrar esta pestaña: el panel sigue abierto en la otra.</p><a class="btn btn--line" href="admin.html">Ir al panel</a></div>`;
    document.body.append(m);
    setTimeout(() => { try { window.close(); } catch { /* el navegador no deja: queda el mensaje */ } }, 1800);
  };
  if (VUELTA_MP && !VUELTA_MP.abierta) MP_AL_ENTRAR = VUELTA_MP.r;

  // ---------- Arranque ----------
  $$(".solo-nube").forEach((el) => (el.hidden = !NUBE));
  $$(".solo-local").forEach((el) => (el.hidden = NUBE));
  sesion.del(CLAVE_SES); sesion.del(CLAVE_VISTA);
  if (VUELTA_MP && VUELTA_MP.abierta) {
    mostrarVueltaMP(VUELTA_MP.r);
  } else if (!NUBE) {
    // Modo de prueba: cada vez que se carga o se refresca la página, se pide email y contraseña de nuevo
    // (la sesión vive solo en memoria y no se guarda en el navegador).
    cargar().then(entradaInicial);
  } else {
    // Con la base también se pide email y contraseña en cada carga. La excepción son los links de los mails
    // (confirmar la cuenta u "olvidé mi contraseña"), que traen la sesión en la dirección.
    const hash = window.location.hash;
    const vieneDeRecuperar = /type=recovery/.test(hash);
    const linkMalo = /error_description=/.test(hash);
    $("#entrada").hidden = true; $("#cargando").hidden = false;
    store.sesionActual().then((r) => {
      // El link del mail de un cliente (cuenta de bookea.ar) cayó en el panel: sigue en la página de reservas, con la misma sesión
      if (r.error === "cliente" && /access_token=/.test(hash)) { window.location.replace("./?cuenta=" + (vieneDeRecuperar ? "clave" : "confirmada") + hash); return; }
      if (/access_token|error_description|type=/.test(window.location.hash)) history.replaceState(null, "", window.location.pathname + window.location.search);
      if (r.ok && vieneDeRecuperar) { YO = r.datos.cuenta; $("#nc-email").value = r.datos.cuenta.email; mostrarEntrada("nueva"); return; }
      if (r.ok) { pasar(r.datos, "agenda", saludar); return; }
      entradaInicial();
      const msg = $("#i-msg"); msg.className = "form__msg err";
      if (linkMalo) msg.textContent = "Ese link venció o ya se usó. Si querés cambiar la contraseña, pedí uno nuevo.";
      else if (r.error !== "sin-sesion") msg.textContent = MENSAJES[r.error] || MENSAJES.otro;
    });
  }
})();
