# Fotos con IA (skill `banana`, Gemini)

## Cómo se trabaja

1. **Decidir la pieza primero** (formato, estilo, título). La IA hace **solo la foto**: sin texto, sin logos, sin la B.
2. **Pedir la foto con el lugar libre** donde va a ir el texto y con la proporción de la zona de la foto:
   - `posteo`: la foto ocupa el 58 % de arriba → pedila 4:3 (horizontal) con el sujeto arriba y al centro.
   - `historia`: 54 % de arriba → 1:1.
   - `cuadrado`: 50 % → 2:1 o 16:9.
   - `og` / `banner`: el 46 % / 40 % de la derecha → 4:5 (vertical).
3. **Armar la pieza** con `node scripts/render.js --foto la-foto.png …` (y `--foco "50% 30%"` si hay que correr el encuadre).
4. **Mirar el PNG final** y revisar la lista de abajo.

## La clave de Gemini (nunca en el chat)

- banana lee `GEMINI_API_KEY` y la manda en el encabezado `x-goog-api-key` a `generativelanguage.googleapis.com`.
- En una sesión en la nube: pedir la clave con el formulario seguro (`request_credential`, host `generativelanguage.googleapis.com`, encabezado `x-goog-api-key`, sin prefijo). El proxy la agrega solo; banana se corre con un valor de relleno: `GEMINI_API_KEY=relleno-lo-cambia-el-proxy`.
- En la compu del dueño: la clave va en la configuración del plugin o en una variable de entorno, nunca en un archivo del repo.
- Cada imagen cuesta plata: banana muestra el plan y el costo y espera el OK. No se genera nada sin ese OK.

## Prompt base (en inglés: los modelos responden mejor)

```
Documentary photograph, natural colors, real people mid-action, candid, not posed, no eye contact with the camera.
Scene: <qué pasa: two friends playing padel at dusk on an outdoor court / a barber finishing a fade in a small neighborhood barbershop>.
Place: <Mendoza, Argentina: poplar trees, the Andes far in the background, warm late-afternoon light / a small local business in a Latin American town>.
Composition: <subject in the upper/center area>, clean empty area at the <bottom/left> for text, eye level, 35mm lens look, shallow depth of field.
Color: natural, slightly warm; a touch of teal and orange only if it exists in the scene (court, ball, sky). No neon, no heavy grading.
No text, no letters, no logos, no watermarks, no brand names, no jerseys with crests.
Aspect ratio <4:3 | 1:1 | 4:5>.
```

## Reglas

- **No** a: logos o escudos de otras marcas (ni el del Venezia: tomamos sus colores, no su escudo), caras de gente conocida, texto dentro de la imagen, la B dibujada por la IA, pantallas de la app inventadas (las capturas se sacan de la app real).
- Una foto de IA **no** se presenta como un negocio real, un cliente real ni una opinión ("Así está Los Álamos hoy", "Nuestros clientes"): es una ilustración del momento (jugar, cortarse el pelo, reservar).
- Si en la foto aparece gente, que se vea como gente común de acá, variada, haciendo lo suyo.
- Antes de usar una foto: manos y dedos bien, paletas y raquetas enteras, redes y líneas de la cancha derechas, nada de letras fantasma. Si algo falla, se edita con banana o se descarta.
- Si la foto va a quedar en el sitio (`assets/`), anotarla en `assets/credits.json` como hecha con IA.
