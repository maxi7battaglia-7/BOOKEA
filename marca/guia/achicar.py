# Achica las capturas de marca/guia/capturas (PNG a 2x) a ~285 dpi según el ancho que ocupan en la hoja, en JPG de
# calidad 90, en marca/guia/impresion/ (lo que usa guia.html). Correr después de las capturas y antes de armar-pdf.js.
# Con "servicios", de capturas-servicios/ a impresion-servicios/ (lo que usa guia-servicios.html).
# Uso: python3 marca/guia/achicar.py [servicios]
import glob, os, sys
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__))
SUF = '-servicios' if 'servicios' in sys.argv[1:] else ''
ANCHO = {'pagina-segunda': 1100, 'panel-clientes': 1000, 'panel-equipo': 1000, 'ficha-celu': 520, 'panel-agenda-celu': 520}
os.makedirs(os.path.join(AQUI, 'impresion' + SUF), exist_ok=True)
for f in sorted(glob.glob(os.path.join(AQUI, 'capturas' + SUF, '*.png'))):
    n = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGB')
    w = ANCHO.get(n, 2000)
    if im.width > w:
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(os.path.join(AQUI, 'impresion' + SUF, n + '.jpg'), 'JPEG', quality=90, subsampling=0, optimize=True)
    print(n, im.size)
