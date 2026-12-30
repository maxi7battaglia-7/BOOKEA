// Bookea — el toque al apretar, igual en el frente (index.html) y en el panel (admin.html).
// Mientras el dedo apoya, el botón se aprieta (.is-apreta); al soltar se agranda un poco y el color
// queda un momento (.is-suelta) antes de apagarse despacio. Los estilos están en sitio.css y en styles.css + admin.css.
// Si el dedo arrastra para hacer scroll, no queda marcado.
// Con mouse (30/12, "button press"): todo lo que se toca se hunde un poco mientras se aprieta y vuelve con un rebote. Lo
// que ya se hunde con su :active de las hojas (los .btn y otros, HUNDE_CSS) queda como está. Va con la propiedad "scale"
// animada desde acá (Web Animations), así no pisa las transiciones de cada botón; si se suelta a mitad de camino, vuelve
// desde donde está.
(() => {
  const tactil = window.matchMedia("(hover: none), (pointer: coarse)");
  const SEL = [
    ".brand", ".btn", ".tlink", ".copy", ".pill", ".day", ".qslot", ".unit", ".cupo", // frente
    ".rubro", ".now", ".vcard", ".tabbar button", ".back", ".link", ".item__x", ".stepper button",
    ".mini", ".menu__i", ".slot", ".nav-fecha button", ".lado__salir",                  // panel (y .slot del frente)
  ].join(", ");
  const QUEDA = 450; // ms que el color queda prendido después de soltar
  const SEL_MOUSE = SEL + ", .chipx, .rcard__ph, .secs button, .seg button, .switch-rubro button, .clave__ver, .ojo, .alu__b, .alu-hoy__q, .alu-marca button, [data-filtro], .lista__i";
  const HUNDE_CSS = ".btn, .mini, .call__copy, .loc__btn, .mapbox--ir, .menu__i, .pa .slot, .nav-fecha button, .cal__d, .sem button, .quitar, .prox1, .ag-quien button, .tor-sig, .brand, .foot__copy";
  const HUNDIDO = 0.96, HUNDIDO_ANCHO = 0.985, ANCHO = 240; // lo ancho (una tarjeta) se hunde menos
  const BAJA = 140, SUBE = 360;                                // ms: lo de la escala de la marca (--t-press, --t-panel)
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
  let hundido = null;
  const escala = (el, hasta, ms, curva) => {
    const ahora = getComputedStyle(el).scale;
    if (el._hunde) el._hunde.cancel();
    el._hunde = el.animate([{ scale: !ahora || ahora === "none" ? "1" : ahora }, { scale: String(hasta) }], { duration: ms, easing: curva, fill: "forwards" });
    return el._hunde;
  };
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || quieto.matches || !e.target.closest) return;
    const el = e.target.closest(SEL_MOUSE);
    if (!el || el.disabled || el.matches(HUNDE_CSS) || !el.animate) return;
    hundido = el;
    escala(el, el.offsetWidth > ANCHO ? HUNDIDO_ANCHO : HUNDIDO, BAJA, "cubic-bezier(.22, 1, .36, 1)");
  });
  const levantar = () => {
    const el = hundido; if (!el) return;
    hundido = null;
    const a = escala(el, 1, SUBE, "cubic-bezier(.34, 1.56, .64, 1)");
    a.onfinish = () => { if (el._hunde === a) { a.cancel(); el._hunde = null; } };
  };
  document.addEventListener("pointerup", levantar);
  document.addEventListener("pointercancel", levantar);
  window.addEventListener("blur", levantar);
  let apretado = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !tactil.matches) return;
    const el = e.target.closest(SEL);
    if (!el || el.disabled) return;
    clearTimeout(el._toque);
    el.classList.remove("is-suelta");
    el.classList.add("is-apreta");
    apretado = el;
  }, { passive: true });
  const soltar = (e) => {
    const el = apretado;
    if (!el) return;
    apretado = null;
    el.classList.remove("is-apreta");
    if (e.type === "pointercancel") return;
    el.classList.add("is-suelta");
    el._toque = setTimeout(() => el.classList.remove("is-suelta"), QUEDA);
  };
  document.addEventListener("pointerup", soltar, { passive: true });
  document.addEventListener("pointercancel", soltar, { passive: true });
  // Un link que lleva a otra página espera un instante, así se llega a ver el toque.
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || !a.classList.contains("is-suelta") || e.defaultPrevented) return;
    const href = a.getAttribute("href");
    if (href.startsWith("#") || a.target || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    setTimeout(() => { window.location.href = a.href; }, 260);
  });
})();
