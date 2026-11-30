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
