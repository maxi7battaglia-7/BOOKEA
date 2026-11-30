# Marca Bookea: todo el detalle

Fuente: `DESIGN.md` y `marca/` del repo de Bookea (dirección elegida por el dueño: Stripe + Figma + Trello, sin copiar sus marcas, con los colores de la camiseta del Venezia). Si algo de acá choca con `DESIGN.md`, manda `DESIGN.md`.

## Colores

| Token | Hex | Rol |
|---|---|---|
| Noche | `#11151c` | tinta, texto principal, botón principal, bloques oscuros |
| Noche 800 | `#1d232b` | superficies oscuras de segundo nivel |
| Naranja | `#e4572e` | acento principal, energía, el CTA destacado, el remate del título |
| Naranja 600 | `#cf4a24` | naranja apretado (hover) |
| Naranja tinta | `#9c3412` | texto naranja sobre fondo claro chico (links, "Abrir en Google Maps") |
| Naranja 50 | `#fdf0ec` | fondo suave de lo elegido |
| Verde agua | `#1fa08c` | disponible, confirmado, libre, "sí" |
| Verde tinta | `#0f5e52` | texto verde sobre fondo claro |
| Verde 50 | `#eef7f5` | fondo de avisos positivos |
| Crema | `#f5ecd7` | superficies cálidas, texto sobre noche, el asta de la B |
| Crema tinta | `#6f6656` | texto chico sobre crema (pie de los mails) |
| Grises | `#4a525e` `#6b7280` `#9097a2` `#c9ced6` `#e3e6ea` `#f0f2f4` `#f8f9fa` | texto secundario, rótulos, bordes de 1 px, fondos |

- Base neutra (blanco o noche) y el color en **bloques vivos y planos**: naranja, verde agua, crema. Sin degradés, sin brillos, sin sombras pesadas.
- El naranja grande es un evento: una pieza toda naranja de vez en cuando, no todas.
- Contraste: el naranja como texto chico sobre blanco no alcanza; para texto chico usá naranja tinta `#9c3412`. En títulos grandes, `#e4572e` va bien sobre blanco, crema y noche.
- **La franja diagonal** naranja + verde del pecho de la camiseta es el motivo propio: se usa poco y con intención (el corte de la B, una diagonal entre foto y texto).

## Letras

- **Inter Tight** (todo el frente): títulos 700 con interletrado −0,035 em y renglón 1,0–1,1; texto 400–500, renglón 1,4–1,5.
- **JetBrains Mono**: rótulos chicos en MAYÚSCULA con interletrado ancho (0,14–0,16 em) y en gris; horarios (`18:15`), precios (`$ 18.000`), códigos (`BK-9FA28`), cotas.
- **Archivo** (variable, ancho 112 %, 700, −0,03 em): la palabra "Bookea" al lado del isotipo y la portada de piezas grandes. El panel también la usa en títulos.
- Nunca: fuentes de otras marcas (Söhne, figmaSans, Charlie), cursivas decorativas, todo en negrita pesada.

## Logo

- **Isotipo:** una B geométrica de regla y compás (lienzo de 1000: asta de 136, panzas de radio 175 y 197 con huecos de 71 y 93, extremos izquierdos rectos contra el asta). Asta crema; panzas divididas por una diagonal de 10°: verde agua arriba, naranja abajo; los huecos dejan ver el fondo noche. Baldosa noche con radio 200/1000.
- **Variantes** (`assets/`): `isotipo.svg` (principal, baldosa noche), `isotipo-crema.svg` (sobre crema: asta noche), `isotipo-sin-fondo.svg` (sobre blanco), `isotipo-mono-noche.svg` / `isotipo-mono-crema.svg` (una sola tinta: sobre naranja, sobre fotos muy cargadas, sellos).
- **Logotipo:** isotipo + "Bookea" en Archivo 700 ancho 112 %, separados por ~0,3 del alto del isotipo, centrados en altura.
- **Aire:** alrededor del isotipo, al menos 1/4 de su lado libre. Tamaño mínimo: 16 px de pantalla.
- **No:** estirar, rotar, recolorear fuera de las variantes, poner sombra o contorno, dibujarlo de nuevo, pedírselo a una IA, encerrarlo en otra forma, ponerlo sobre una foto sin su baldosa.
- La lámina de construcción está en el repo de Bookea: `marca/lamina.png` (y `marca/generar_lamina.py`).

## Filosofías visuales (para piezas de arte)

- **Franja Exacta** (`marca/filosofia.md`): toda figura nace de una retícula estricta, como una planilla de horarios; cada curva es un semicírculo con centro señalable. Los vacíos son huecos reservados, ranuras con extremos redondeados, "lugares que esperan a alguien". El color separa estados: base noche y tres voces planas (naranja, verde agua, crema). Donde dos voces se tocan, una diagonal leve (10°), una sola vez por pieza. Texto escaso y técnico (rótulos, cotas), alineado a la retícula. Mucho aire; nada toca el borde.
- **Ranura Viva** (`marca/guia/filosofia.md`): una superficie de ranuras iguales (turnos); las llenas dibujan la forma (la B). Vacías = contorno tenue; llenas = planas. Rótulos de días y horas como en una planilla. Es la portada de las guías y el motivo `ranura` de `render.js`.

## Fotos

- Reales, a color, con gente haciendo lo suyo (jugando, cortando el pelo), luz natural; nada de fotos de stock con gente posando a cámara ni oficinas.
- Las fotos de pádel del dueño (`assets/p-*.webp` del sitio) son propias: sin crédito.
- Las demás del sitio son de Wikimedia Commons / Openverse y **llevan crédito** (en `credito`). Datos en `assets/credits.json` del repo; por ejemplo: `m-barbero.webp` y `m-barberia-peine.webp` y `m-padel-canchas.webp`: Nenad Stojkovic (CC BY 2.0); `r-barberia.webp`: Ekaterina Kvelidze (CC BY-SA 4.0); `r-futbol.webp`: Christopherjeffrey04 (CC BY-SA 4.0); `m-paletas.webp`: Anton Gustafsson (CC BY 2.0); `r-padel.webp`: CC0 (sin crédito obligatorio).
- Fotos con IA: ver `imagenes-ia.md`.

## Voz y textos

- Castellano rioplatense con voseo: "Reservá", "Elegí", "Sumá tu negocio", "Te lo guardamos 10 minutos".
- Cercano y directo (Trello), con la seriedad de Stripe: frases cortas, sin signos de exclamación de más, sin humo ("revolucionario", "la mejor plataforma").
- Le habla primero al cliente que reserva; la parte para negocios habla de "tu agenda", "tu seña", "tu página".
- Lema: **"Reservá turnos en segundos."** Frase para negocios: **"Cada turno vacío es plata que no vuelve."**
- Ejemplos que ya se usan: "Tu agenda online, con la seña cobrada." · "Elegí el día, el horario y con quién." · "La seña entra directo en tu cuenta de Mercado Pago." · "Si cancelan con tiempo, la seña vuelve sola." · "¿Hay cancha hoy?" · "¿Tenés turno hoy?"
- **Prohibido** (CLAUDE.md del repo): precios o planes de Bookea, "gratis", "sin comisión"; "sin bajar una app", "sin crear cuenta" (va a haber app y registro); testimonios, reseñas, puntajes, cifras de clientes o logos de clientes inventados; limitar Bookea a canchas, barberías o Mendoza (son la muestra actual: "negocios que trabajan con turnos").
