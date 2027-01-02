// Bookea — las animaciones que comparten la página (sitio.js) y el panel (admin.js). Pedido del dueño (30/12): "button
// press, tab indicator, number counter, expanding cards, magnetic buttons, mouse spotlight, icon morphing, expanding
// buttons, slide direction, animated sorting, drag and drop, interruptible animations, animated undo: quiero que tenga
// todo esto". El toque al apretar está en toque.js; qué turno se puede mover y adónde, y "Deshacer", en admin.js; el
// resto, acá, para que no se repita. Sus estilos, en movimiento.css. Ver "Las 13 animaciones" en DESIGN.md.
// Reglas de todas: la escala de tiempos de la marca (--t-* de sitio.css y styles.css); se pueden interrumpir (si la
// persona cambia de idea a mitad de camino, siguen desde donde están, nunca saltan); se apagan con "reducir movimiento";
// el imán y la luz del mouse, solo con mouse. Lo que se ve siempre es el dato de verdad: un número que cuenta deja el
// valor final en el texto (lo leen el lector de pantalla y las pruebas) y dibuja la cuenta por encima.
(() => {
  "use strict";
  const raiz = document.documentElement;
  const consulta = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false });
  const POCO_MOVIMIENTO = consulta("(prefers-reduced-motion: reduce)");
  const CON_MOUSE = consulta("(hover: hover) and (pointer: fine)");
  const quieto = () => POCO_MOVIMIENTO.matches;
  const conMouse = () => CON_MOUSE.matches && !quieto();

  // ---------- Tiempos y curvas: los de la marca ----------
  const TIEMPOS = { press: 140, hover: 180, ui: 240, panel: 360, lento: 560, escena: 760 }; // si la hoja no los tiene
  const leidos = {};
  const t = (k) => {
    if (!(k in leidos)) { const v = parseFloat(getComputedStyle(raiz).getPropertyValue("--t-" + k)); leidos[k] = v > 0 ? v : TIEMPOS[k]; }
    return leidos[k];
  };
  const CURVA = "cubic-bezier(.22, 1, .36, 1)";          // arranca rápido y frena suave (--ease / --ease-out)
  const CURVA_REBOTE = "cubic-bezier(.34, 1.56, .64, 1)"; // --ease-rebote
  const CURVA_SALIDA = "cubic-bezier(.4, 0, 1, 1)";        // lo que se va, se va más rápido de lo que llegó
  const DESPLAZAMIENTO = 28;       // px que recorre lo que entra de costado
  const IMAN_X = 6, IMAN_Y = 4;    // px, lo más que un botón se acerca al mouse
  const ORIGEN_VIGENTE = 1500;     // ms: lo último que se tocó vale como origen de una ventana que se abre
  const MAX_ESCALON = 8, ESCALON = 24; // lo nuevo de una lista aparece de a uno, como mucho 8 escalones de 24 ms
  const UMBRAL_ARRASTRE = 6;       // px que se mueve el mouse antes de que empiece a arrastrar (si no, es un clic)
  const ESPERA_TACTIL = 380;       // ms que hay que mantener apretado en el celular para arrastrar (si no, es un toque o
                                   // se desplaza la pantalla)
  const BORDE_DESPLAZA = 64;       // px: arrastrando cerca del borde de la pantalla, la pantalla se mueve sola
  const CLIC_TRAS_SOLTAR = 400;    // ms: el clic que el navegador manda al soltar no abre nada

  // Una animación por elemento y por tipo: la nueva reemplaza a la anterior (las de las hojas de estilo no se tocan)
  const PROPIAS = new WeakMap();
  const propias = (el) => { let m = PROPIAS.get(el); if (!m) PROPIAS.set(el, (m = {})); return m; };
  const anima = (el, cuadros, opc = {}) => {
    if (!el || !el.animate || quieto()) return null;
    const m = propias(el), { tipo = "base", ...resto } = opc;
    if (m[tipo]) m[tipo].cancel();
    return (m[tipo] = el.animate(cuadros, { duration: t("panel"), easing: CURVA, ...resto }));
  };

  // ---------- 03 · Números que cuentan hasta su valor ----------
  // contar(el, 12500, { formato, clave }): el texto queda en el valor final al instante; encima se ve la cuenta desde el
  // número de antes (el que mostraba ese elemento, o el último con esa clave si la vista se volvió a dibujar; la primera
  // vez, desde 0). Si cambia a mitad de camino, sigue desde el número que se ve.
  const VISTOS = new Map();
  const entero = (n) => Math.round(n).toLocaleString("es-AR");
  const contar = (el, hasta, { formato = entero, clave = "" } = {}) => {
    hasta = +hasta;
    if (!el || !Number.isFinite(hasta)) return;
    const previo = el._movNumero != null ? el._movNumero : clave ? (VISTOS.has(clave) ? VISTOS.get(clave) : 0) : null;
    if (clave) VISTOS.set(clave, hasta);
    cancelAnimationFrame(el._movCuadro || 0);
    el.classList.add("mov-num");
    el.textContent = formato(hasta);
    if (previo == null || Math.round(previo) === Math.round(hasta) || quieto()) { el._movNumero = hasta; el.classList.remove("contando"); return; }
    const ini = performance.now(), dur = t("lento");
    const paso = (ahora) => {
      // el primer cuadro puede traer una hora anterior a "ini": sin el piso en 0, la cuenta arrancaba por debajo del
      // número de antes (se veía un instante "$ -9.456" camino a lo cobrado)
      const p = Math.min(1, Math.max(0, (ahora - ini) / dur)), suave = 1 - Math.pow(1 - p, 3);
      el._movNumero = p < 1 ? previo + (hasta - previo) * suave : hasta;
      el.dataset.ver = formato(el._movNumero);
      if (p < 1) el._movCuadro = requestAnimationFrame(paso); else el.classList.remove("contando");
    };
    el.dataset.ver = formato(previo);
    el.classList.add("contando");
    el._movCuadro = requestAnimationFrame(paso);
  };
  // Los números marcados con data-contar cuentan solos cuando aparecen (ver revisar(), abajo); data-contar-f elige uno
  // de estos formatos (la página y el panel suman "plata" con el suyo).
  const FORMATOS = { n: entero };
  const formatos = (f) => Object.assign(FORMATOS, f);
  // Todos los [data-contar="valor"] de una vista recién dibujada (con data-contar-k = su clave y data-contar-f = el
  // formato, de los que pasa cada página)
  const contarTodos = (donde = document, formatos = {}) => donde.querySelectorAll("[data-contar]").forEach((el) =>
    contar(el, el.dataset.contar, { clave: el.dataset.contarK || "", formato: formatos[el.dataset.contarF] || FORMATOS[el.dataset.contarF] || entero }));

  // ---------- 02 · Indicador que se desliza al elegido ----------
  // Todo grupo con [data-ind] (días, rubros, el menú, la barra de abajo) lleva un fondo que viaja al botón elegido
  // (aria-pressed, aria-current o aria-selected; o el de data-ind-sel, si en el grupo hay otros botones prendidos). Se
  // arma solo cuando aparece un grupo o cambia el elegido. Si el grupo se
  // vuelve a dibujar entero, el fondo nuevo arranca donde estaba el de antes con la misma clave (el valor de data-ind).
  const ELEGIDO = '[aria-pressed="true"], [aria-current="page"], [aria-current="true"], [aria-selected="true"]';
  const DONDE_ESTABA = new Map();
  const MIRADOS = new WeakSet();
  // si un grupo cambia de tamaño (una letra que tardó en cargar, los horarios de otro día), su fondo se acomoda sin
  // viajar; solo el de ese grupo, así no les corta el viaje a los otros. La primera medida de un grupo nuevo no cuenta.
  const SALTAN = new Set();
  const tamanos = window.ResizeObserver ? new ResizeObserver((es) => es.forEach(({ target: g, contentRect: r }) => {
    if (g._movTam && (Math.abs(g._movTam.w - r.width) > 0.5 || Math.abs(g._movTam.h - r.height) > 0.5)) { SALTAN.add(g); pedir(); }
    g._movTam = { w: r.width, h: r.height };
  })) : null;
  const medir = (grupo, el) => {
    const g = grupo.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - g.left + grupo.scrollLeft - grupo.clientLeft, y: r.top - g.top + grupo.scrollTop - grupo.clientTop, w: r.width, h: r.height };
  };
  const ubicar = (ind, m) => { for (const k of ["x", "y", "w", "h"]) ind.style.setProperty("--" + k, m[k] + "px"); };
  const indicador = (grupo, sinAnim) => {
    const act = [...grupo.querySelectorAll(grupo.dataset.indSel || ELEGIDO)].find((e) => e.closest("[data-ind]") === grupo && e.getClientRects().length);
    let ind = grupo.querySelector(":scope > .mov-ind");
    if (!act || !grupo.getClientRects().length) { grupo.classList.remove("con-ind"); if (ind) ind.classList.add("is-off"); return; }
    const m = medir(grupo, act), clave = grupo.dataset.ind;
    if (!MIRADOS.has(grupo)) { MIRADOS.add(grupo); tamanos && tamanos.observe(grupo); }
    if (!ind || sinAnim || ind.classList.contains("is-off")) {
      // uno nuevo (o que vuelve a verse): arranca donde estaba el de antes, sin animar, y desde ahí viaja
      if (!ind) { ind = document.createElement("span"); ind.className = "mov-ind"; ind.setAttribute("aria-hidden", "true"); grupo.append(ind); }
      ind.classList.add("sin-anim"); ind.classList.remove("is-off");
      ubicar(ind, (!sinAnim && clave && DONDE_ESTABA.get(clave)) || m);
      void ind.offsetWidth;
      ind.classList.remove("sin-anim");
    }
    grupo.classList.add("con-ind");
    ubicar(ind, m);
    if (clave) DONDE_ESTABA.set(clave, m);
  };

  // ---------- 07 · El ojo de la contraseña ----------
  // Cada campo de contraseña sin botón propio suma uno: al tocarlo el ojo parpadea y se dibuja (o se borra) la raya.
  const OJO = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="ojo__ojo"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></g><path class="ojo__tacha" pathLength="1" d="M4 4l16 16"/></svg>';
  const ojos = () => {
    document.querySelectorAll('input[type="password"]:not([data-sin-ojo])').forEach((i) => {
      if (i.closest(".clave, .ojo-campo")) return;
      const caja = document.createElement("span"); caja.className = "ojo-campo";
      i.replaceWith(caja); caja.append(i);
      const b = document.createElement("button");
      b.type = "button"; b.className = "ojo"; b.innerHTML = OJO;
      b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", "Mostrar la contraseña");
      if (i.id) b.setAttribute("aria-controls", i.id);
      caja.append(b);
    });
  };
  const verClave = (b, input) => {
    const ver = b.getAttribute("aria-pressed") !== "true";
    if (input) input.type = ver ? "text" : "password";
    b.setAttribute("aria-pressed", String(ver));
    b.setAttribute("aria-label", ver ? "Ocultar la contraseña" : "Mostrar la contraseña");
    anima(b.querySelector(".ojo__ojo"), [{ transform: "scaleY(1)" }, { transform: "scaleY(.12)", offset: 0.45 }, { transform: "scaleY(1)" }], { duration: t("ui"), tipo: "parpadeo" });
    return ver;
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".ojo-campo > .ojo");
    if (b) verClave(b, b.parentElement.querySelector("input"));
  });

  // ---------- 07 · Copiar → listo ----------
  // hecho(boton, "Copiado"): el ícono de copiar se va girando y llega la tilde, que se dibuja; a los 2 s vuelve. El botón
  // lleva ICONO_COPIAR y su texto en <span class="mov-morph-t">.
  const HECHO_MS = 2200;
  const ICONO_COPIAR = '<span class="mov-morph" aria-hidden="true"><svg class="mov-morph__a" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></svg><svg class="mov-morph__b" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M5 12.5 10 17.5 19.5 7"/></svg></span>';
  const hecho = (b, texto) => {
    if (!b) return;
    const txt = b.querySelector(".mov-morph-t");
    if (txt && b._movTexto == null) b._movTexto = txt.textContent;
    b.classList.add("is-hecho");
    if (txt && texto) txt.textContent = texto;
    clearTimeout(b._movHecho);
    b._movHecho = setTimeout(() => { b.classList.remove("is-hecho"); if (txt && b._movTexto != null) txt.textContent = b._movTexto; b._movTexto = null; }, HECHO_MS);
  };

  // ---------- 09 · Lo nuevo entra del lado hacia el que se fue ----------
  // deslizar(el, +1): entra desde la derecha (el día siguiente); -1: desde la izquierda (el anterior).
  const deslizar = (el, dir) => {
    if (!el || !dir) return;
    anima(el, [{ opacity: 0, transform: `translateX(${Math.sign(dir) * DESPLAZAMIENTO}px)` }, { opacity: 1, transform: "none" }], { tipo: "lado" });
  };

  // ---------- 10 · Ordenar con movimiento ----------
  // flip("#lista", () => volverADibujar()): cada [data-k] viaja de donde estaba a donde queda, aunque la lista se dibuje
  // de nuevo; los nuevos aparecen de a uno. El selector se busca otra vez después de dibujar.
  const flip = (selector, cambiar) => {
    const lista = () => document.querySelectorAll(`${selector} [data-k]`);
    if (quieto()) return void cambiar();
    const antes = new Map();
    lista().forEach((e) => antes.set(e.dataset.k, e.getBoundingClientRect()));
    cambiar();
    let nuevos = 0;
    lista().forEach((e) => {
      const a = antes.get(e.dataset.k), b = e.getBoundingClientRect();
      if (!b.width) return;
      if (!a) {
        anima(e, [{ opacity: 0, transform: "scale(.97)" }, { opacity: 1, transform: "none" }], { duration: t("ui"), delay: Math.min(nuevos++, MAX_ESCALON) * ESCALON, fill: "backwards", tipo: "flip" });
        return;
      }
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      anima(e, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { tipo: "flip" });
    });
  };

  // ---------- 04 y 08 · Ventanas que se abren desde lo que se tocó y vuelven a él ----------
  // Lo último que se tocó (con el dedo, el mouse o el teclado) es el origen de la ventana que se abre: la tarjeta de un
  // turno, el botón "Cargar turno". Se recuerda también cómo volver a encontrarlo si la vista se dibujó de nuevo.
  const TOCABLE = "button, a, summary, [role='button'], [data-res], label";
  let tocado = null, tocadoT = 0;
  const anotar = (e) => { const el = e.target.closest && e.target.closest(TOCABLE); if (el) { tocado = el; tocadoT = performance.now(); } };
  document.addEventListener("pointerdown", anotar, true);
  document.addEventListener("click", anotar, true);
  const firma = (el) => {
    if (!el) return null;
    if (el.id) return { el, sel: "#" + CSS.escape(el.id) };
    const datos = [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
    return { el, sel: datos && el.tagName.toLowerCase() + datos };
  };
  const encontrar = (f) => {
    const el = !f ? null : f.el && f.el.isConnected ? f.el : f.sel ? document.querySelector(f.sel) : null;
    return el && el.getClientRects().length ? el : null;
  };
  const hasta = (o, d) => `translate(${o.left - d.left}px, ${o.top - d.top}px) scale(${o.width / d.width}, ${o.height / d.height})`;
  // abrio(caja, contenido): llamar justo después de showModal(). La caja crece desde lo tocado; su contenido aparece
  // cuando ya casi llegó. Sin origen, sube un poco.
  const abrio = (caja, contenido) => {
    if (!caja) return;
    if (!quieto()) caja.classList.add("mov-abre"); // su entrada es esta (la de la hoja de estilos queda apagada)
    caja._movOrigen = performance.now() - tocadoT < ORIGEN_VIGENTE ? firma(tocado) : null;
    const o = encontrar(caja._movOrigen), d = caja.getBoundingClientRect();
    if (!o || !d.width || !d.height || caja.contains(o)) {
      anima(caja, [{ opacity: 0, transform: "translateY(12px) scale(.98)" }, { opacity: 1, transform: "none" }], { tipo: "ventana" });
      return;
    }
    if (contenido) anima(contenido, [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { tipo: "contenido" });
    anima(caja, [{ transformOrigin: "0 0", transform: hasta(o.getBoundingClientRect(), d), opacity: 0.4 }, { transformOrigin: "0 0", transform: "none", opacity: 1 }], { tipo: "ventana" });
  };
  // cierra(caja): llamar justo antes de close(). La ventana se cierra de verdad al instante (nada queda esperando) y una
  // copia vuelve hacia lo que la abrió, desde donde se la ve: si todavía se estaba abriendo, da la vuelta ahí mismo.
  const cierra = (caja) => {
    if (!caja || quieto() || !caja.isConnected) return;
    const m = propias(caja), visto = caja.getBoundingClientRect(), opac = +getComputedStyle(caja).opacity || 1;
    if (!visto.width) return;
    for (const k of ["ventana", "contenido"]) if (m[k]) { m[k].cancel(); m[k] = null; }
    const d = caja.getBoundingClientRect(), o = encontrar(caja._movOrigen);
    const fondo = document.createElement("div");
    fondo.className = "mov-fondo"; fondo.style.background = getComputedStyle(caja, "::backdrop").backgroundColor;
    const copia = caja.cloneNode(true);
    copia.removeAttribute("id"); copia.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
    copia.setAttribute("aria-hidden", "true"); copia.inert = true; copia.classList.add("mov-copia");
    Object.assign(copia.style, { left: d.left + "px", top: d.top + "px", width: d.width + "px", height: d.height + "px" });
    document.body.append(fondo, copia);
    copia.scrollTop = caja.scrollTop;
    const fin = o ? hasta(o.getBoundingClientRect(), d) : "translateY(10px) scale(.98)";
    fondo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: t("ui"), easing: CURVA_SALIDA, fill: "forwards" });
    const a = copia.animate([{ transform: hasta(visto, d), opacity: opac }, { transform: fin, opacity: 0 }], { duration: t("ui"), easing: CURVA_SALIDA, fill: "forwards" });
    a.onfinish = a.oncancel = () => { copia.remove(); fondo.remove(); };
  };
  // Escape cierra cualquier ventana: también vuelve a su origen
  document.addEventListener("cancel", (e) => { if (e.target instanceof HTMLDialogElement && e.target.open) cierra(e.target); }, true);

  // ---------- 04 · Una tarjeta que se abre en su pantalla ----------
  // transicion(cambiar, [[el, "nombre"]], () => [[el2, "nombre"]]): la foto y el nombre de la tarjeta viajan a la
  // pantalla nueva (View Transitions). Donde el navegador no lo tiene, o con "reducir movimiento", cambia como siempre.
  const transicion = (cambiar, antes = [], despues = () => []) => {
    if (quieto() || !document.startViewTransition) return void cambiar();
    const nombrar = (lista, si) => lista.forEach(([el, n]) => { if (el) el.style.viewTransitionName = si ? n : ""; });
    nombrar(antes, true);
    let nuevos = [];
    raiz.classList.add("en-transicion");
    const vt = document.startViewTransition(() => { nombrar(antes, false); cambiar(); nuevos = despues(); nombrar(nuevos, true); });
    vt.finished.finally(() => { nombrar(nuevos, false); raiz.classList.remove("en-transicion"); });
  };

  // ---------- 05 y 06 · Imán y luz del mouse ----------
  // Los botones de iman(selector) se acercan un poco al mouse y vuelven con un rebote al salir; en los bloques de
  // foco(selector) una luz suave sigue al mouse (la dibuja la hoja con --fx y --fy). Solo con mouse.
  let SEL_IMAN = "[data-iman]", SEL_FOCO = "[data-foco]";
  const iman = (sel) => { SEL_IMAN += ", " + sel; };
  const foco = (sel) => { SEL_FOCO += ", " + sel; };
  let pegado = null;
  const llevar = (el, x, y, dur, curva) => {
    const m = propias(el), ahora = getComputedStyle(el).translate;
    if (m.iman) m.iman.cancel();
    m.iman = el.animate([{ translate: !ahora || ahora === "none" ? "0px 0px" : ahora }, { translate: `${x}px ${y}px` }], { duration: dur, easing: curva, fill: "forwards" });
    el._movIman = { x, y };
  };
  const soltar = (el) => { if (el && el._movIman) { llevar(el, 0, 0, t("lento"), CURVA_REBOTE); el._movIman = null; } };
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !conMouse() || !e.target.closest) return;
    const f = e.target.closest(SEL_FOCO);
    if (f) { const r = f.getBoundingClientRect(); f.classList.add("mov-foco"); f.style.setProperty("--fx", `${e.clientX - r.left}px`); f.style.setProperty("--fy", `${e.clientY - r.top}px`); }
    const el = e.target.closest(SEL_IMAN);
    if (pegado && pegado !== el) soltar(pegado);
    pegado = el && !el.disabled ? el : null;
    if (!pegado) return;
    const r = pegado.getBoundingClientRect(), ya = pegado._movIman || { x: 0, y: 0 };
    const cx = r.left - ya.x + r.width / 2, cy = r.top - ya.y + r.height / 2;
    const lim = (v) => Math.max(-1, Math.min(1, v));
    llevar(pegado, lim((e.clientX - cx) / (r.width / 2)) * IMAN_X, lim((e.clientY - cy) / (r.height / 2)) * IMAN_Y, t("hover"), CURVA);
  }, { passive: true });
  document.addEventListener("pointerout", (e) => { if (pegado && !pegado.contains(e.relatedTarget)) { soltar(pegado); pegado = null; } });
  window.addEventListener("blur", () => { soltar(pegado); pegado = null; });

  // ---------- 11 · Arrastrar y soltar ----------
  // arrastrar(contenedor, { origen, destino, vale(o, d), soltar(o, d) }): lo que coincide con "origen" (con su data-k) se
  // arrastra con el mouse o, en pantallas táctiles, manteniéndolo apretado. Una copia sigue al puntero y el destino que
  // vale se resalta; cerca del borde, la pantalla se mueve sola. Al soltar en uno que vale, soltar(o, d) cambia los datos
  // y vuelve a dibujar, y el elemento nuevo (el del mismo data-k) llega desde donde se lo soltó. Si no vale, la copia
  // vuelve a su lugar. Escape cancela. Quien lo usa tiene que ofrecer otra forma de hacer lo mismo sin arrastrar.
  let arr = null, arrSolto = -Infinity; // cuándo se soltó lo último arrastrado (nunca, al cargar la página)
  const marcoDe = (el) => el.getBoundingClientRect();
  const destinoEn = (x, y) => {
    const el = document.elementFromPoint(x, y), d = el && el.closest(arr.opc.destino);
    return d && arr.cont.contains(d) && arr.opc.vale(arr.el, d) ? d : null;
  };
  const marcarDestino = () => {
    const d = destinoEn(arr.x, arr.y);
    if (d === arr.destino) return;
    if (arr.destino) arr.destino.classList.remove("mov-destino");
    arr.destino = d;
    if (d) d.classList.add("mov-destino");
  };
  const empezarArrastre = () => {
    const el = arr.el, r = marcoDe(el), copia = el.cloneNode(true);
    copia.removeAttribute("id"); copia.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
    copia.setAttribute("aria-hidden", "true"); copia.inert = true; copia.classList.add("mov-copia-arrastre");
    Object.assign(copia.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    document.body.append(copia);
    Object.assign(arr, { activo: true, copia, r, dx: arr.x - r.left, dy: arr.y - r.top });
    el.classList.add("mov-arrastrado"); raiz.classList.add("mov-arrastrando");
    anima(copia, [{ scale: "1" }, { scale: "1.04" }], { duration: t("hover"), tipo: "alzar", fill: "forwards" });
    seguir();
  };
  const seguir = () => {
    if (!arr || !arr.activo) return;
    arr.copia.style.translate = `${arr.x - arr.dx - arr.r.left}px ${arr.y - arr.dy - arr.r.top}px`;
    marcarDestino();
  };
  const desplazar = () => {
    if (!arr || !arr.activo) return;
    const v = arr.y < BORDE_DESPLAZA ? arr.y - BORDE_DESPLAZA : arr.y > innerHeight - BORDE_DESPLAZA ? arr.y - innerHeight + BORDE_DESPLAZA : 0;
    if (v) { window.scrollBy(0, v / 4); marcarDestino(); }
    arr.cuadro = requestAnimationFrame(desplazar);
  };
  const terminarArrastre = (soltarAca) => {
    const a = arr; arr = null;
    clearTimeout(a.espera); cancelAnimationFrame(a.cuadro || 0);
    if (!a.activo) return;
    arrSolto = performance.now();
    a.el.classList.remove("mov-arrastrado"); raiz.classList.remove("mov-arrastrando");
    if (a.destino) a.destino.classList.remove("mov-destino");
    const desde = marcoDe(a.copia), k = a.el.dataset.k;
    if (soltarAca && a.destino) {
      a.copia.remove();
      a.opc.soltar(a.el, a.destino);
      const nuevo = k && document.querySelector(`[data-k="${CSS.escape(k)}"]`);
      if (nuevo) { const n = marcoDe(nuevo); anima(nuevo, [{ transformOrigin: "0 0", transform: hasta(desde, n) }, { transformOrigin: "0 0", transform: "none" }], { tipo: "llega" }); }
      return;
    }
    const vuelta = anima(a.copia, [{ translate: a.copia.style.translate || "0px 0px", scale: "1.04" }, { translate: "0px 0px", scale: "1" }], { duration: t("ui"), tipo: "vuelve" });
    if (vuelta) vuelta.onfinish = () => a.copia.remove(); else a.copia.remove();
  };
  const arrastrar = (cont, opc) => {
    if (!cont) return;
    cont._movArrastre = opc;
    if (cont._movArrastreListo) return;
    cont._movArrastreListo = true;
    cont.addEventListener("pointerdown", (e) => {
      const o = cont._movArrastre, el = o && e.target.closest && e.target.closest(o.origen);
      if (!el || arr || quieto() || (e.pointerType === "mouse" && e.button !== 0)) return;
      arr = { cont, opc: o, el, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, tactil: e.pointerType !== "mouse", activo: false, destino: null };
      if (arr.tactil) arr.espera = setTimeout(() => { if (arr && !arr.activo) { empezarArrastre(); desplazar(); } }, ESPERA_TACTIL);
    });
  };
  window.addEventListener("pointermove", (e) => {
    if (!arr || e.pointerId !== arr.id) return;
    arr.x = e.clientX; arr.y = e.clientY;
    const lejos = Math.hypot(arr.x - arr.x0, arr.y - arr.y0) > UMBRAL_ARRASTRE;
    if (!arr.activo) {
      if (lejos && arr.tactil) return terminarArrastre(false); // se movió antes de tiempo: desplaza la pantalla
      if (lejos) { empezarArrastre(); desplazar(); }
      return;
    }
    seguir();
  });
  window.addEventListener("pointerup", (e) => { if (arr && e.pointerId === arr.id) terminarArrastre(true); });
  window.addEventListener("pointercancel", (e) => { if (arr && e.pointerId === arr.id) terminarArrastre(false); });
  window.addEventListener("keydown", (e) => { if (arr && arr.activo && e.key === "Escape") terminarArrastre(false); });
  // mientras se arrastra en el celular, la pantalla no se desplaza ni aparece el menú del toque largo
  window.addEventListener("touchmove", (e) => { if (arr && arr.activo) e.preventDefault(); }, { passive: false });
  window.addEventListener("contextmenu", (e) => { if (arr) e.preventDefault(); });
  document.addEventListener("click", (e) => { if (performance.now() - arrSolto < CLIC_TRAS_SOLTAR) { e.preventDefault(); e.stopPropagation(); } }, true);

  // ---------- 12 · Acordeón que se puede interrumpir (details[data-acordeon]) ----------
  // Abre y cierra con su altura; si se lo toca otra vez a mitad de camino, vuelve desde donde está. Los del mismo grupo
  // (data-acordeon="faq") se cierran solos, también con movimiento. El ícono sigue la intención (data-estado), no el final
  // de la animación.
  const moverAcordeon = (d, abrir) => {
    const m = propias(d), desdeAlto = d.getBoundingClientRect().height;
    if (m.acordeon) { m.acordeon.cancel(); m.acordeon = null; }
    d.dataset.estado = abrir ? "abierto" : "cerrado";
    if (quieto()) { d.open = abrir; return; }
    d.open = false; const cerrado = d.getBoundingClientRect().height;
    d.open = true; const abierto = d.getBoundingClientRect().height;
    d.style.overflow = "hidden";
    const a = anima(d, [{ height: `${desdeAlto}px` }, { height: `${abrir ? abierto : cerrado}px` }], { duration: t("panel"), tipo: "acordeon" });
    if (!a) { d.style.overflow = ""; d.open = abrir; return; }
    a.onfinish = () => { d.style.overflow = ""; if (!abrir) d.open = false; a.cancel(); };
  };
  document.addEventListener("click", (e) => {
    const s = e.target.closest && e.target.closest("details[data-acordeon] > summary");
    if (!s) return;
    e.preventDefault();
    const d = s.parentElement, abrir = d.dataset.estado ? d.dataset.estado !== "abierto" : !d.open;
    if (abrir && d.dataset.acordeon) {
      document.querySelectorAll(`details[data-acordeon="${CSS.escape(d.dataset.acordeon)}"]`).forEach((o) => {
        if (o !== d && (o.dataset.estado ? o.dataset.estado === "abierto" : o.open)) moverAcordeon(o, false);
      });
    }
    moverAcordeon(d, abrir);
  });

  // ---------- Se arma solo: indicadores, ojos y acordeones que aparecen ----------
  let pendiente = 0, sinAnimPend = false;
  const revisar = () => {
    pendiente = 0;
    const sinAnim = sinAnimPend; sinAnimPend = false;
    document.querySelectorAll("[data-ind]").forEach((g) => indicador(g, sinAnim || SALTAN.has(g)));
    SALTAN.clear();
    ojos();
    document.querySelectorAll("[data-contar]:not(.mov-num)").forEach((el) =>
      contar(el, el.dataset.contar, { clave: el.dataset.contarK || "", formato: FORMATOS[el.dataset.contarF] || entero }));
    // el grupo lo maneja el acordeón (con movimiento), no el navegador
    document.querySelectorAll("details[data-acordeon][name]").forEach((d) => d.removeAttribute("name"));
  };
  const pedir = (sinAnim) => { if (sinAnim === true) sinAnimPend = true; if (!pendiente) pendiente = requestAnimationFrame(revisar); };
  new MutationObserver(() => pedir()).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "aria-current", "aria-selected", "hidden"] });
  window.addEventListener("resize", () => pedir(true), { passive: true });
  pedir();

  window.Mov = { quieto, conMouse, t, anima, contar, contarTodos, formatos, entero, deslizar, flip, abrio, cierra, transicion, hecho, verClave, OJO, iman, foco, arrastrar, ICONO_COPIAR, indicadores: pedir };
})();
