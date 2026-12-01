# Instagram de Bookea: el kit para arrancar

Todo está en `salida/`, listo para subir (PNG al tamaño exacto de cada formato). `vista-perfil.png` muestra cómo queda el perfil con las 9 primeras publicaciones.

Hecho con las skills `marca-bookea` (plantilla y reglas de la marca), `canvas-design` (la pieza "La semana", filosofía en `arte/filosofia.md`) y `taste-skill` (fotos reales, nada genérico). Sin fotos hechas con IA (decisión del dueño, 30/11): una foto de pádel del dueño, fotos de dominio público y capturas reales de bookea.ar.

## Orden para publicar

Publicá del 01 al 09, en ese orden: así la grilla queda como en `vista-perfil.png` (lo último arriba a la izquierda). Los carruseles van con sus 5 imágenes en orden (a, b, c, d, e). Hay de dos tamaños: verticales (1080×1350) y cuadradas (1080×1080); las cuadradas tienen más margen a los costados porque en la grilla del perfil Instagram las muestra en 3:4.

| # | Archivo(s) | Qué es |
|---|---|---|
| 01 | `01-presentacion.png` | Esto es Bookea: "Reservá turnos en segundos." |
| 02 | `02-padel.png` | Pádel, la foto al costado: "¿Hay cancha hoy? Fijate en bookea.ar." |
| 03 | `03a` … `03e` | Carrusel "Cómo reservar", con capturas reales del celular |
| 04 | `04-la-semana.png` | Arte: "Cada turno vacío es plata que no vuelve." |
| 05 | `05-barberia.png` | Barberías, el sillón al costado: "Elegí el horario y con quién te atendés." |
| 06 | `06-futbol.png` | Fútbol, la foto grande arriba: "La cancha de las 22, reservada desde el celu." |
| 07 | `07a` … `07e` | Carrusel para negocios: agenda, seña, finanzas y tu página |
| 08 | `08-cobra-la-sena.png` | Cuadrada, solo letra: "Cobrá la seña al reservar." |
| 09 | `09-sin-llamar.png` | Cuadrada: "Sin llamar ni esperar respuesta." |
| 10 | `10a` … `10d` | Carrusel "Atención personalizada" (1/12): del otro lado hay una persona, vamos a tu local, te lo dejamos andando, te armamos tu página. Va después del 09 (o antes del Reel) |

## El perfil

| Campo | Qué poner |
|---|---|
| Nombre | Bookea · Turnos online (entra en la búsqueda) |
| Usuario | @bookea (si está tomado: @bookea.ar o @bookeaok) |
| Categoría | Sitio web (o una parecida: Empresa de internet, Servicio de reservas) |
| Presentación (bio) | La elegida (1/12, con la atención personalizada; 146 caracteres de 150): ⚡ Reservá turnos en segundos / 🎾 Pádel · ⚽ Fútbol · 💈 Barberías y más / 📅 Ves lo libre, reservás y pagás la seña / 🤝 Negocios: te lo dejamos andando. Otras: la misma con "👇 Reservá o sumá tu negocio" en el último renglón; "¿Seguís llamando para pedir turno? 📞 / En Bookea ves los horarios libres y reservás en segundos ⚡ / Canchas, barberías y más 👇"; y "Reservá turnos en segundos ⚡ / 🙋 Clientes: elegís horario y pagás la seña al toque / 🏪 Negocios: tu agenda online, con la seña cobrada / 👇 Entrá". El link no hace falta escribirlo: va en "Enlaces" y se ve abajo |
| Enlace | https://bookea.ar |
| Mail de contacto | hola@bookea.ar, solo si ya te llega (el reenvío de Cloudflare) |
| Foto de perfil | `perfil.png` (Instagram la recorta en círculo; la B queda entera) |

## Reel de presentación

`salida/reel-presentacion.mp4` (1080×1920, 16,8 s, sin sonido) con su portada `salida/reel-portada.png` (la pregunta; otra con la B: `reel-portada-b.png`). Arranca con la pregunta "¿Seguís llamando para pedir turno?" (y el cartelito "Llamando…" que pasa a "Sin respuesta"), la grilla de turnos dibuja la B con "Reservá turnos en segundos.", la cortina naranja (la única diagonal) trae el celular con las capturas reales en cuatro pasos (elegí el lugar, tocá el horario, pagá la seña, listo), cortes con fotos de pádel, fútbol y barbería, "Todo negocio que trabaja con turnos." y cierra con la B que se arma como en la pantalla de carga del sitio y "Entrá a bookea.ar".

Para subirlo: Crear → Reel → elegir el video → sumarle música de la biblioteca de Instagram (algo con ritmo; el video no trae sonido) → Siguiente → "Editar portada" → "Agregar desde el carrete" → `reel-portada.png` → dejar prendido "Compartir también en Feed" (así queda en la grilla).

Texto del Reel:
¿Seguís llamando para pedir turno? En Bookea ves los horarios libres, reservás en segundos y pagás la seña con Mercado Pago.
Pádel, fútbol, barberías y todo negocio que trabaja con turnos.
Entrá a bookea.ar (link en la bio).
Las capturas son de bookea.ar, con un lugar de ejemplo.
#turnos #reservas #turnosonline #padel #barberia

Se rearma con `node marca/instagram/reel/armar-reel.js` (necesita ffmpeg; tarda un minuto). La animación está en `reel/reel.html` (`render(t)` cuadro por cuadro; `reel.html#7.2` muestra el segundo 7,2) y `--cuadros 2,7.5 --a carpeta` saca solo esos cuadros para mirarlos.

## Historias y destacadas

Las historias duran 24 horas; guardadas en una destacada quedan fijas debajo de la bio. A cada historia ponele el sticker de "Enlace" abajo.

| Destacada (nombre) | Portada | Historias que van adentro | Enlace del sticker |
|---|---|---|---|
| Bookea | `destacada-bookea.png` | `historia-1-hola.png` (el saludo del primer día) | https://bookea.ar |
| Reservar | `destacada-reservar.png` | `historia-2-padel.png`, `historia-3-barberia.png` | https://bookea.ar |
| Cómo funciona | `destacada-como-funciona.png` | `historia-como-1.png` a `historia-como-4.png`, en orden | https://bookea.ar |
| Negocios | `destacada-negocios.png` | `historia-4-negocios.png` y `historia-5-atencion.png` (vamos a tu local y te lo dejamos andando) | https://bookea.ar/#sumate (la 5: https://bookea.ar/#atencion) |
| Preguntas | `destacada-preguntas.png` | `historia-pregunta-1.png` a `historia-pregunta-4.png` | https://bookea.ar |

La portada se cambia en "Editar destacada" → "Editar portada". Las capturas de "Cómo funciona" son de un lugar de ejemplo y lo dicen abajo.

Hay una guía con cada imagen, su texto y botones para copiar en https://claude.ai/artifact/2JDtPiRv37tb7GFJTBNSmN (privada).

## Textos para cada publicación

**01 · Presentación**
Esto es Bookea: ves los horarios libres, reservás en segundos y pagás la seña con Mercado Pago. Sin llamar y sin esperar respuesta.
Entrá a bookea.ar (link en la bio).

**02 · Pádel**
¿Hay cancha hoy? En bookea.ar ves qué horarios están libres y reservás en el momento.

**03 · Cómo reservar (carrusel)**
Reservar un turno en Bookea, paso a paso:
1. Elegí el lugar y el día.
2. Tocá el horario y la cancha.
3. Pagá la seña con Mercado Pago (te guardamos el turno 10 minutos).
4. Listo: te llega el mail y lo tenés en Mis turnos.
Las capturas son de un lugar de ejemplo.

**04 · La semana**
Cada turno vacío es plata que no vuelve. Con Bookea, tus horarios libres se ven en bookea.ar todo el día y tus clientes reservan solos, con la seña paga.
¿Tenés un negocio con turnos? Entrá a bookea.ar → Sumá tu negocio.

**05 · Barberías**
Elegí el horario y con quién te atendés, desde el celu, en bookea.ar.

**06 · Fútbol**
La cancha de las 22, reservada desde el celu. Elegís la cancha y el horario en bookea.ar.

**07 · Para negocios (carrusel)**
Para negocios que trabajan con turnos:
· Tu agenda online, con cada cancha (o cada profesional) en su columna.
· La seña se cobra con tu Mercado Pago, con tus reglas de cancelación.
· Finanzas: lo que entró, sin hacer cuentas.
· Tu página: bookea.ar/tu-negocio, con tus fotos.
Sumá tu negocio en bookea.ar. Las capturas tienen datos de ejemplo.

**08 · Cobrá la seña**
Cobrá la seña al reservar. Con Mercado Pago, directo a tu cuenta. Si te cancelan a tiempo, la seña se devuelve sola; si no, queda para vos. Vos ponés las reglas.

**09 · Sin llamar**
Sin llamar ni esperar respuesta: en bookea.ar ves lo libre y reservás en el momento.

**10 · Atención personalizada (carrusel)**
Del otro lado hay una persona. Cuando te sumás a Bookea:
· Vamos a tu local y vemos cómo trabajás hoy (por ahora, en Mendoza; si estás lejos, por videollamada).
· Te lo dejamos andando: cargamos con vos lo que se reserva, los horarios, los precios y la seña, y te ayudamos a conectar tu Mercado Pago.
· Te armamos tu página en bookea.ar, con tus fotos y tu historia.
Sumá tu negocio en bookea.ar. La página y el panel de las capturas son de ejemplo.

Hashtags (opcionales, al final): #turnos #reservas #turnosonline

## Fotos

Cada foto se usa una sola vez. Ninguna lleva nombres en la imagen ni pide crédito: la de pádel es del dueño de Bookea y las demás son de dominio público (CC0, Wikimedia Commons).

| Pieza | Foto | De dónde sale |
|---|---|---|
| 02 | `assets/p-espera.webp` | Fotos de pádel del dueño de Bookea |
| 05 | `fotos/sillon-barberia.jpg` | Wikimedia Commons, "Bluegrass Heritage Museum - barbershop exhibit" (CC0) |
| 06 | `fotos/futbol-noche.jpg` | Wikimedia Commons, "Bong da mini" (CC0) |
| 09 | `fotos/celu-cafe.jpg` | Wikimedia Commons, "Hands-coffee-smartphone-technology" (CC0) |
| Historia 2 | `fotos/padel-techada.jpg` | Wikimedia Commons, "Padel court12" (CC0) |
| Historia 3 | `fotos/barberia-noche.jpg` | Wikimedia Commons, "Fashion stylists - Jorj Barber shop" (CC0) |
| 10a | `fotos/sillones-barberia.jpg` | Wikimedia Commons, "Phoenix Old Spaghetti Factory restaurant barber chairs" de Tomwsulcer (CC0) |
| 10b | `fotos/padel-techada.jpg` | La misma de la historia 2 (CC0) |
| 10d | `capturas/celu-pagina-taglio.jpg` | La página de ejemplo TAGLIO FINO (barbería inventada, con fotos CC0 y dos de Nenad Stojković, CC BY 2.0, que en la captura no se ven) |
| Reel | `assets/p-espera.webp`, `fotos/futbol-noche.jpg` y `fotos/barbero-sombrero.jpg` | La de pádel es del dueño; la de fútbol, la de arriba; la de barbería, Wikimedia Commons, "Hair fashion - Barbershop In Iran - Mashhad city" de Mostafa Meraji (CC0) |

## Para rearmarlo

1. Si cambió la app: `node marca/guia/capturas-frente.js instagram` y pasar las capturas de `marca/guia/capturas-instagram/` a `capturas/` (JPG).
2. Cambiar textos, fotos o la forma de cada pieza en `lote.json` (`formato`: posteo o cuadrado; con foto, `disposicion`: arriba, completa o lado, y `altoFoto`; campos en `.claude/skills/marca-bookea/scripts/render.js`).
3. `node marca/instagram/armar.js`: arma la pieza de arte, todas las del lote y `vista-perfil.png`, y avisa si algún texto no entra.
