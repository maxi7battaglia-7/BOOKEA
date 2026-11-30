# Revisión: "Bookea · Guía para dueños de canchas" (borrador del 30/11)

Hecha con la skill research-paper-review, adaptada: el documento no es un artículo académico sino un **folleto comercial** de 9 hojas A4 para dueños de canchas. Se juzga por claridad, exactitud contra la app real, coherencia de cifras y nombres entre hojas, y por las reglas de la marca (CLAUDE.md: sin precios de Bookea, sin "gratis" ni "sin comisión", sin testimonios ni cifras inventadas).

## Resumen

La guía explica Bookea en dos mitades: lo que ve el cliente (su página, los horarios libres, pagar la seña y Mis turnos) y lo que ve el dueño (agenda, Mi negocio con Mercado Pago, finanzas, clientes y equipo), y cierra con cinco pasos para empezar. Cada hoja tiene una captura real de la app con números naranjas y una lista que explica cada número. Todas las capturas usan el mismo negocio de ejemplo (Los Álamos Pádel, Tunuyán: 3 canchas, turnos de 90 min, seña del 25 %, se cancela hasta 6 h antes), así que la historia es continua.

## Fortalezas

- S1: Capturas reales y coherentes entre sí: el mismo negocio, los mismos precios ($ 24.000 / $ 28.000 / $ 34.000), la misma seña y el mismo día ("hoy" 30/11) en el panel y en la página.
- S2: Cada pantalla se explica con números sobre la captura: el dueño ve dónde está cada cosa.
- S3: La marca está en todo: noche, naranja, verde agua y crema; Inter Tight, JetBrains Mono y Archivo; la portada sale de la filosofía visual "Ranura Viva" (una grilla de turnos que dibuja la B).
- S4: Respeta las reglas: sin precios de Bookea, sin "gratis", sin testimonios; aclara que los datos son de ejemplo.
- S5: Cierra con una acción concreta (cinco pasos, qué tener a mano y el contacto).

## Debilidades

- W1: La frase de la página del negocio dice "abiertas hasta la medianoche", pero el horario de Mi negocio es de 09:00 a 00:30.
- W2: "Turnos fijos: se repite cada semana" (hojas 2 y 9). En el panel, el turno fijo se repite **8 semanas** ("Turno fijo: repetir todas las semanas (8 semanas)").
- W3: Se dice tres veces que al cliente "le llega el mail", pero ninguna captura lo muestra.
- W4: Algunos números tapan parte de lo que señalan: hoja 3, el 2 sobre "TUNUYÁN" y el 5 sobre la frase.

## Preguntas para el autor

- Q1: ¿hola@bookea.ar ya recibe mails (el reenvío de Cloudflare)? Es el contacto de la última hoja.
- Q2: ¿Se va a hablar de la comisión en persona? La guía no la menciona, a propósito.

## Detalles menores

- Las capturas del panel en modo de prueba muestran "demo@example.com" en Equipo; se lee chico y está aclarado que son datos de ejemplo.
- En la hoja 6, la captura del celular muestra sobre todo "Para cerrar", no las tarjetas de turnos.

## Recomendaciones para el público (dueños de canchas)

- V1: Llevarla impresa o mandarla por WhatsApp como PDF; es de una lectura de 5 minutos.
- V2: Acompañarla con la página real del negocio armada (bookea.ar/su-negocio), que es lo que más convence.

## Evaluación general

Lista para usar después de corregir W1, W2 y W4. Es clara, coherente y fiel a la app. W3 queda como mejora para una próxima versión.

## Las 10 que más rinden

- T1: Cambiar la frase de la página de ejemplo a "todos los días hasta las 00:30" y volver a sacar esa captura (W1).
- T2: "Se repite 8 semanas" en las hojas 2 y 9 (W2).
- T3: Correr los números 2 y 5 de la hoja 3 (W4).
- T4: Confirmar que hola@bookea.ar recibe mails antes de repartir la guía (Q1).
- T5: Volver a validar el PDF con pdf-pro (9 hojas, todas las fuentes cargadas, textos clave presentes).
- T6: Revisar que ninguna hoja se pase de su A4 (el armado lo avisa).
- T7: Para una próxima versión, sumar la captura del mail de confirmación (W3).
- T8: Mantener los datos de ejemplo iguales en las dos capturas (panel en modo de prueba y página con la base local) si se vuelven a sacar.
- T9: Si cambia la app, volver a correr capturas-panel.js, capturas-frente.js y armar-pdf.js: la guía se regenera sola.
- T10: Guardar la guía junto a la marca (marca/guia) para que quede versionada.

## Confianza

Alta en la coherencia y en la fidelidad a la app: cada afirmación se cruzó con el código (admin.js, sitio.js, esquema.sql) y con las capturas. Media en lo comercial: no hay datos de cómo la reciben los dueños.

---

# Revisión: "Bookea · Guía para negocios de servicios" (30/11)

La misma guía, con Barbería Don Ruiz en lugar de Los Álamos Pádel. Se revisó con el mismo criterio: exactitud contra la app, cifras y nombres iguales en todas las hojas, y las reglas de la marca.

## Cifras cruzadas entre hojas

- Seña del 20 %: la ficha ("Seña 20 %"), el pago ("Seña ahora (20 %) $ 4.000" sobre un turno de $ 20.000 a las 18:15), Mi negocio ("20 % del turno"; "Con un turno de $ 18.000, la seña es de $ 3.600") y Mis turnos ("Seña pagada $ 4.000 · A pagar en el lugar $ 16.000").
- Precios: $ 18.000 de 10 a 17 y $ 20.000 de 17 a 21 en Mi negocio; "Desde $ 18.000" en la ficha; "Después de las 17 puede valer más" en las hojas 2 y 7.
- Turnos de 45 min, cancelación hasta 3 h antes y el domingo cerrado, iguales en la ficha, el pago y Mi negocio. La frase de su página dice "de lunes a sábado".
- "Por mañana y tarde" en la hoja 4: la barbería cierra a las 21, así que no hay franja de noche.

## Lo que se corrigió

- La hoja 4 se pasaba 12 mm del A4 (la grilla de horarios de la barbería tiene una fila más): la captura se recorta desde el nombre y el celular quedó en 32 mm de ancho.
- El número 4 de la hoja 3 tapaba el ícono de Instagram, y el 7 de la hoja 8, el botón "Sumar a alguien": se corrieron a la izquierda, también en la guía de canchas.
- En la agenda, el turno verde de la captura es uno cargado por teléfono con la seña cobrada: el 5 dice "Con seña cobrada", no "Reservado en bookea.ar".

## Validación

pdf-pro: 9 hojas, Inter Tight, JetBrains Mono y Archivo cargadas, "Barbería Don Ruiz", "con quién", "bookea.ar/donruiz/reservar" y "hola@bookea.ar" presentes; "cancha", "Álamos", "gratis" y "sin comisión" ausentes.
