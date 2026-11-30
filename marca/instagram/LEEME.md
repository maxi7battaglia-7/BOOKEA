# Instagram de Bookea: el kit para arrancar

Todo está en `salida/`, listo para subir (PNG al tamaño exacto de cada formato). `vista-perfil.png` muestra cómo queda el perfil con las 9 primeras publicaciones.

Hecho con las skills `marca-bookea` (plantilla y reglas de la marca), `canvas-design` (la pieza "La semana", filosofía en `arte/filosofia.md`) y `taste-skill` (fotos reales, nada genérico). Sin fotos hechas con IA (decisión del dueño, 30/11): fotos de pádel del dueño, fotos con licencia libre y capturas reales de bookea.ar.

## Orden para publicar

Publicá del 01 al 09, en ese orden: así la grilla queda como en `vista-perfil.png` (lo último arriba a la izquierda). Los carruseles van con sus 5 imágenes en orden (a, b, c, d, e).

| # | Archivo(s) | Qué es |
|---|---|---|
| 01 | `01-presentacion.png` | Esto es Bookea: "Reservá turnos en segundos." |
| 02 | `02-padel.png` | Pádel: "¿Hay cancha hoy? Fijate en bookea.ar." |
| 03 | `03a` … `03e` | Carrusel "Cómo reservar", con capturas reales del celular |
| 04 | `04-la-semana.png` | Arte: "Cada turno vacío es plata que no vuelve." |
| 05 | `05-barberia.png` | Barberías: "Elegí el horario y con quién te atendés." |
| 06 | `06-futbol.png` | Fútbol: "La cancha de las 22, reservada desde el celu." |
| 07 | `07a` … `07e` | Carrusel para negocios: agenda, seña, finanzas y tu página |
| 08 | `08-cobra-la-sena.png` | Para negocios: "Cobrá la seña al reservar." |
| 09 | `09-todo-con-turno.png` | "Pádel, fútbol, tenis, barberías y todo lo que se reserva con turno." |

- **Foto de perfil:** `perfil.png` (Instagram la recorta en círculo; la B queda entera).
- **Historias:** `historia-1-hola.png`, `historia-2-padel.png`, `historia-3-negocios.png`. Agregales el sticker de link a bookea.ar en la parte de abajo, sobre el pie.
- **Destacadas:** guardá historias en cinco destacadas y poneles estas portadas: `destacada-reservar.png` (Reservar), `destacada-como-funciona.png` (Cómo funciona), `destacada-negocios.png` (Negocios), `destacada-preguntas.png` (Preguntas), `destacada-bookea.png` (Bookea).
- **Bio sugerida:** "Reservá turnos en segundos. Pádel, fútbol, tenis, barberías y más negocios con turnos." y el link a bookea.ar.

## Textos para cada publicación

**01 · Presentación**
Esto es Bookea: la página donde ves los horarios libres de canchas, barberías y otros negocios con turnos, reservás en segundos y pagás la seña con Mercado Pago. Sin llamar y sin esperar respuesta.
Entrá a bookea.ar (link en la bio).

**02 · Pádel**
¿Hay cancha hoy? En bookea.ar ves los horarios libres de cada club y reservás en el momento: elegís el día, el horario y la cancha, y listo.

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
Foto: Nenad Stojković, CC BY 2.0.

**06 · Fútbol**
La cancha de las 22, reservada desde el celu. Fútbol 5 o 7: elegís la cancha y el horario en bookea.ar.
Foto: Nguyendinh Deptrai, CC0.

**07 · Para negocios (carrusel)**
Para negocios que trabajan con turnos:
· Tu agenda online, con cada cancha (o cada profesional) en su columna.
· La seña se cobra con tu Mercado Pago, con tus reglas de cancelación.
· Finanzas: lo que entró, sin hacer cuentas.
· Tu página: bookea.ar/tu-negocio, con tus fotos.
Sumá tu negocio en bookea.ar. Las capturas tienen datos de ejemplo.

**08 · Cobrá la seña**
Cobrá la seña al reservar. Con Mercado Pago, directo a tu cuenta. Si te cancelan a tiempo, la seña se devuelve sola; si no, queda para vos. Vos ponés las reglas.

**09 · Todo con turno**
Pádel, fútbol, tenis, barberías y todo lo que se reserva con turno, en un solo lugar: bookea.ar.
Foto: Nenad Stojković, CC BY 2.0.

Hashtags (opcionales, al final): #turnos #reservas #padel #futbol5 #tenis #barberia #mendoza

## Fotos y créditos

| Pieza | Foto | Autor y licencia |
|---|---|---|
| 02, historia 2 | `assets/p-saque.webp`, `assets/p-espera.webp` | Fotos de pádel del dueño de Bookea |
| 05 | `fotos/barbero.jpg` | Nenad Stojković, CC BY 2.0 (Wikimedia Commons, "Young men with trendy haircut at barber shop") |
| 06 | `fotos/futbol-noche.jpg` | Nguyendinh Deptrai, CC0 (Wikimedia Commons, "Bong da mini") |
| 09 | `fotos/padel-canchas.jpg` | Nenad Stojković, CC BY 2.0 (Wikimedia Commons) |

Las CC BY llevan el crédito en la imagen (abajo a la derecha) y en el texto. No se usaron fotos CC BY-SA: obligarían a publicar el posteo entero con esa licencia.

## Para rearmarlo

1. Si cambió la app: `node marca/guia/capturas-frente.js instagram` y pasar las capturas de `marca/guia/capturas-instagram/` a `capturas/` (JPG).
2. Cambiar textos o fotos en `lote.json` (campos en `.claude/skills/marca-bookea/scripts/render.js`).
3. `node marca/instagram/armar.js`: arma la pieza de arte, todas las del lote y `vista-perfil.png`, y avisa si algún texto no entra.
