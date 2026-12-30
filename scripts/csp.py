"""La regla de contenido (Content-Security-Policy) de cada página de bookea.ar, en un solo lugar.

Le dice al navegador de dónde puede venir cada cosa: los programas solo de bookea.ar y de la librería de Supabase en
jsDelivr (ese archivo exacto), las conexiones solo con la base, las fotos de bookea.ar y de Supabase Storage, el mapa
de Google y nada de programas metidos en un texto. Si algún día se escapa un texto con HTML (como la ciudad del 30/12),
el navegador no lo ejecuta igual. Revisión de seguridad ISO 27001 / 5055 (30/12).

GitHub Pages no deja poner cabeceras, así que la regla va en un <meta> al principio de cada página (antes de cualquier
script; con un <meta> no se pueden usar frame-ancestors ni report-uri). Los dos scripts en línea de index.html y los de
404.html y reservar.html van con su huella (sha256): si se cambia uno, hay que correr esto de nuevo o el navegador no
lo ejecuta. La dirección de la base sale de config.js y la de la librería de cuenta.js / nube.js.

Uso:  python3 scripts/csp.py            pone o actualiza la regla en cada página
      python3 scripts/csp.py --revisar  solo revisa que esté al día (lo usa pruebas/csp.js); sale con 1 si no
"""
import base64
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MARCA = "<!-- Regla de contenido (CSP): se arma con scripts/csp.py; no se edita a mano -->"
META = re.compile(r'\n[ \t]*' + re.escape(MARCA) + r'\n[ \t]*<meta http-equiv="Content-Security-Policy"[^>]*>')
EN_LINEA = re.compile(r"<script>(.*?)</script>", re.S)
GOOGLE_MAPAS = "https://maps.google.com https://www.google.com"  # el mapa de la ficha (maps.google.com lleva a www)
LETRAS_GOOGLE = ("https://fonts.googleapis.com", "https://fonts.gstatic.com")  # Archivo, en el panel


def leer(nombre):
    return (ROOT / nombre).read_text(encoding="utf-8")


def base_de_datos():
    m = re.search(r'supabaseUrl:\s*"(https://[a-z0-9-]+\.supabase\.co)/?"', leer("config.js"))
    return m.group(1) if m else ""  # config.js vacío = modo de prueba: no hay base


def libreria():
    urls = {re.search(r'const LIBRERIA = "([^"]+)"', leer(f)).group(1) for f in ("cuenta.js", "nube.js")}
    assert len(urls) == 1, f"cuenta.js y nube.js piden librerías distintas: {urls}"
    url = urls.pop()
    assert url.startswith("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@"), url
    return url


def huellas(html):
    return [f"'sha256-{base64.b64encode(hashlib.sha256(s.encode('utf-8')).digest()).decode()}'" for s in EN_LINEA.findall(html)]


def regla(pagina, html):
    db, lib, h = base_de_datos(), libreria(), " ".join(huellas(html))
    comun = ["object-src 'none'", "base-uri 'self'", "form-action 'self'"]
    if pagina == "index.html":
        d = ["default-src 'self'", f"script-src 'self' {h} {lib}", "style-src 'self' 'unsafe-inline'",
             f"img-src 'self' data: {db}", "font-src 'self'", f"connect-src 'self' {db}", f"frame-src {GOOGLE_MAPAS}"]
    elif pagina == "admin.html":
        d = ["default-src 'self'", f"script-src 'self' {lib}", f"style-src 'self' 'unsafe-inline' {LETRAS_GOOGLE[0]}",
             f"img-src 'self' data: blob: {db}", f"font-src 'self' {LETRAS_GOOGLE[1]}", f"connect-src 'self' {db}", "frame-src 'none'"]
    elif pagina == "privacidad.html":
        d = ["default-src 'self'", "script-src 'none'", "style-src 'self'", "img-src 'self' data:", "font-src 'self'"]
    elif pagina in ("404.html", "reservar.html"):
        d = ["default-src 'none'", f"script-src {h}", "style-src 'unsafe-inline'", "img-src 'self'"]
    else:
        raise ValueError(pagina)
    assert (pagina in ("privacidad.html", "admin.html")) or h, f"{pagina}: esperaba scripts en línea"
    return "; ".join(re.sub(r"\s+", " ", x).strip() for x in d + comun)


PAGINAS = ["index.html", "admin.html", "privacidad.html", "404.html", "reservar.html"]


def armada(pagina):
    html = leer(pagina)
    sin = META.sub("", html)
    assert "Content-Security-Policy" not in sin, f"{pagina}: tiene otra regla CSP escrita a mano"
    pie = '<meta charset="utf-8" />\n'
    assert sin.count(pie) == 1, f"{pagina}: no encontré {pie!r}"
    meta = f'  {MARCA}\n  <meta http-equiv="Content-Security-Policy" content="{regla(pagina, sin)}" />'
    return html, sin.replace(pie, pie + meta + "\n", 1)


def main():
    revisar = "--revisar" in sys.argv
    viejas = []
    for p in PAGINAS:
        antes, despues = armada(p)
        if antes != despues:
            viejas.append(p)
            if not revisar:
                (ROOT / p).write_text(despues, encoding="utf-8")
    if revisar and viejas:
        print("La regla de contenido (CSP) no está al día en: " + ", ".join(viejas) + ". Corré: python3 scripts/csp.py")
        sys.exit(1)
    print(("Regla al día en " if revisar or not viejas else "Regla puesta en ") + ", ".join(viejas or PAGINAS) + ".")


if __name__ == "__main__":
    main()
