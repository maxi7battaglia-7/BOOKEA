"""Piezas compartidas por scripts/preview.py y scripts/sin-internet.py.

- leer(n): un archivo del proyecto como texto.
- pagina(n): una página sin los ?v=N con que pide sus archivos (el número es solo para el navegador) ni la regla CSP.
- adentro(html, archivo, contenido): cambia el <link> o el <script> que pide `archivo` por su contenido.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def leer(nombre):
    return (ROOT / nombre).read_text(encoding="utf-8")


# La regla de contenido (CSP, scripts/csp.py) permite solo los archivos de bookea.ar y los scripts en línea con su
# huella: una copia con el CSS y el JS adentro la rompería, así que las copias van sin ella (son de muestra, en modo
# de prueba).
SIN_CSP = re.compile(r'\n[ \t]*<!-- Regla de contenido \(CSP\)[^\n]*-->\n[ \t]*<meta http-equiv="Content-Security-Policy"[^>]*>')


def pagina(nombre):
    html = SIN_CSP.sub("", leer(nombre))
    assert "Content-Security-Policy" not in html, f"{nombre}: quedó una regla CSP"
    return re.sub(r"(\.(?:css|js))\?v=\d+", r"\1", html)


def adentro(html, archivo, contenido=None):
    contenido = leer(archivo) if contenido is None else contenido
    if archivo.endswith(".css"):
        pedido, puesto = f'<link rel="stylesheet" href="{archivo}" />', f"<style>\n{contenido}\n</style>"
    else:
        pedido, puesto = f'<script src="{archivo}"></script>', f"<script>\n{contenido}\n</script>"
    assert pedido in html, f"no encontré {pedido}"
    return html.replace(pedido, puesto)
