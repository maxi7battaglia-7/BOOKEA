---
name: marca-bookea
description: "Marca de Bookea (turnos online para canchas, barberías y todo negocio que trabaja con turnos): colores de la camiseta del Venezia, letras, logo B, tono rioplatense, reglas de lo que nunca se dice, y un armador de piezas en PNG al tamaño exacto (posteo, historia, cuadrado, vista previa de link OG, banner, foto de perfil). Usala SIEMPRE que se haga cualquier imagen, pieza gráfica, posteo, historia, flyer, banner, anuncio, afiche, presentación, GIF, ilustración o foto con IA para Bookea, o cuando otra skill (banana, canvas-design, algorithmic-art, slack-gif-creator, theme-factory, pdf-pro) trabaje con la marca Bookea. Triggers: Bookea brand, brand image, social media post, Instagram, story, WhatsApp, banner, logo, marca."
---

# Marca Bookea

Bookea es la página donde los clientes ven los horarios libres de un negocio, reservan solos y pagan la seña con
Mercado Pago; el negocio lo ve todo en su panel. Sitio: **bookea.ar**. Esta skill es la marca entera: lo que no se
negocia, cómo se ve y una herramienta que arma piezas listas para subir.

## Lo que no se rompe nunca

1. **Colores fijos** (la camiseta del Venezia): noche `#11151c`, naranja `#e4572e`, verde agua `#1fa08c`, crema `#f5ecd7`. Más blanco y grises. Ningún otro color de marca, sin degradés ni brillos.
2. **El logo no se redibuja.** Siempre los archivos de `assets/` (nunca le pidas a una IA que dibuje la B ni que escriba "Bookea": la deforma). Sin estirar, rotar, cambiar colores ni ponerle sombra.
3. **Textos en castellano rioplatense, con voseo** ("Reservá", "Sumá tu negocio", "Elegí"). Frases cortas, directas, sin humo.
4. **Nunca:** precios de Bookea, planes, "gratis", "sin comisión"; "sin bajar una app" ni "sin crear cuenta"; testimonios, reseñas, puntajes, cifras de clientes o logos de clientes inventados.
5. **Bookea no es solo canchas ni solo Mendoza:** se habla de "negocios que trabajan con turnos"; pádel, fútbol, tenis y barbería son los ejemplos de hoy.
6. **Lo que se muestra es verdad:** capturas reales de la app (no maquetas inventadas); los negocios de ejemplo (Los Álamos Pádel, Barbería Don Ruiz) se presentan como ejemplo; una foto hecha con IA nunca se presenta como un negocio, un cliente o un lugar real.

## La marca en 30 segundos

| Color | Hex | Para qué |
|---|---|---|
| Noche | `#11151c` | fondo oscuro, texto principal, botón principal |
| Naranja | `#e4572e` | acento: la segunda parte del título, el botón clave |
| Verde agua | `#1fa08c` | disponible, confirmado, el punto del rótulo |
| Crema | `#f5ecd7` | fondos cálidos, texto sobre noche, el asta de la B |

- **Letras:** Inter Tight (títulos en 700, interletrado −0,035 em; texto en 500), JetBrains Mono (rótulos chicos en mayúscula con aire, horarios, precios, códigos) y Archivo 700 al 112 % de ancho solo para la palabra "Bookea" junto al isotipo. Están en `assets/fuentes/` (OFL).
- **Título en dos tonos:** la primera parte en tinta (noche o crema) y el remate en naranja: "Cada turno vacío es **plata que no vuelve.**" / "Reservá turnos **en segundos.**"
- **Logo:** la B geométrica (asta crema, panza de arriba verde agua y la de abajo naranja, cortadas por una diagonal de 10°) sobre su baldosa noche. Variantes en `assets/`: `isotipo.svg` (principal), `isotipo-crema.svg` (sobre crema), `isotipo-sin-fondo.svg` (sobre blanco), `isotipo-mono-noche.svg` y `isotipo-mono-crema.svg` (una sola tinta).
- **Firma:** el **corte a 10°** (una sola diagonal por pieza, por ejemplo entre la foto y el texto) y la **Ranura Viva**: una grilla de turnos donde las ranuras ocupadas dibujan la B.
- Todo lo demás (grises, radios, fotos, la filosofía "Franja Exacta", ejemplos de textos) está en `references/marca.md`.

## Armar una pieza (sin IA y sin clave)

`scripts/render.js` arma la pieza con `plantillas/pieza.html` y saca un PNG al tamaño exacto (necesita Node y Playwright, que ya están en el entorno):

```bash
node .claude/skills/marca-bookea/scripts/render.js --formato posteo --estilo noche \
  --rotulo "Para negocios" --titulo "Cada turno vacío es" --resaltado "plata que no vuelve." \
  --boton "Sumá tu negocio" --salida posteo.png
```

| Campo | Valores |
|---|---|
| `formato` | `posteo` 1080×1350 · `cuadrado` 1080×1080 · `historia` 1080×1920 · `og` 1200×630 (vista previa de link) · `banner` 1500×500 · `perfil` 1080×1080 (solo el isotipo) · `destacada` 1080×1920 (portada de destacada: un ícono, `icono` = `b`, `calendario`, `celu`, `local`, `pregunta`, `pelota` o `tijera`) |
| `estilo` | `noche` (el de siempre) · `crema` · `blanco` · `naranja` (para algo que tiene que gritar; uno cada tanto) |
| `motivo` | `ranura` (la grilla con la B, por defecto) · `ninguno` (solo texto, centrado) |
| `foto` | ruta a una imagen, con el corte a 10° hacia el texto; reemplaza a la grilla. `disposicion`: `arriba` (por defecto; `altoFoto` cambia cuánto ocupa, ej. `"66%"`), `completa` (la foto en toda la pieza y el texto en una tarjeta abajo) o `lado` (la foto en la mitad derecha). En `og`/`banner` va a la derecha |
| `captura` | una pantalla real de la app debajo del texto, en marco de celular (`marco: celu`) o de compu (`marco: compu`, con `url` en la barra); `recorte` = `"y0,y1"` o `"x0,y0,x1,y1"` (fracciones de la imagen); `pin` = `"x,y"` dentro del recorte: un círculo naranja que señala, como los números de las guías |
| texto | `rotulo` (chico, mono), `titulo` + `resaltado` (el remate en naranja), `texto` (una línea de apoyo), `boton`, `esquina` (rótulo arriba a la derecha), `pie` (por defecto bookea.ar), `credito` (de la foto), `foco` (qué parte de la foto se ve, ej. `"50% 30%"`) |

- **Ejemplo completo:** el kit de Instagram del repo (`marca/instagram/lote.json` y `armar.js`, con un LEEME): grilla de 9 posteos, dos carruseles con capturas reales, historias, destacadas y perfil.
- **Varias de una vez:** `--lote piezas.json` con una lista de piezas (cada una con sus campos y `salida`; las rutas, relativas al JSON). Hay un ejemplo en `ejemplos/lote.json`.
- **El título se achica solo** hasta entrar; si se achica mucho o algo no entra, el script avisa (y sale con 1): acortá el texto, no lo dejes así.
- **Que no sean todas iguales:** en una grilla, alterná formato (posteo y cuadrado), disposición de la foto y fondo, y usá cada foto una sola vez. Sin nombres de fotógrafos en la imagen: preferí fotos propias o de dominio público (CC0); si una pide crédito (CC BY), el crédito va en el texto de la publicación. Nada de CC BY-SA en piezas con texto.
- **Mirá siempre el PNG** (con Read) antes de entregarlo: que el título se lea, que nada tape la cara de la foto y que no haya dos diagonales.
- Medidas, zonas seguras de cada red y cuál usar para qué: `references/formatos.md`.

## Con las otras skills

- **banana (fotos con IA de Gemini):** la IA hace solo la foto, sin texto ni logo y con lugar libre para el título; después la pieza se arma con `render.js --foto`. Prompts, la clave y las reglas: `references/imagenes-ia.md`. Cada imagen paga necesita el OK del dueño (banana lo pide solo).
- **canvas-design / algorithmic-art:** pasales la paleta de arriba, las letras y la filosofía "Franja Exacta" (`references/marca.md`); el lenguaje es grilla, ranuras redondeadas, una diagonal de 10° y rótulos técnicos chicos. Nada de colores fuera de la paleta.
- **slack-gif-creator:** el movimiento de la marca es el de la pantalla de carga: sobre noche aparece el asta crema, baja el verde agua, sube el naranja y la B queda armada (1,5 s); o la grilla que se va llenando hasta dibujar la B.
- **theme-factory:** tema "Bookea" = fondo blanco o crema, títulos Inter Tight 700 en noche, acento naranja, verde agua para lo positivo, rótulos JetBrains Mono.
- **Capturas de la app:** nunca dibujadas: se sacan de la app real (`marca/guia/capturas-panel.js` y `capturas-frente.js` en el repo de Bookea).

## Antes de entregar

- [ ] Solo colores de la paleta; el logo es un archivo de `assets/`, entero y sin tocar.
- [ ] Textos en voseo, cortos, sin ninguna de las palabras prohibidas de arriba.
- [ ] Una sola diagonal; nada pegado al borde; el título en dos tonos.
- [ ] Fotos con su crédito si la licencia lo pide (las de `assets/` del sitio: ver `references/marca.md`).
- [ ] Miraste el PNG final.
