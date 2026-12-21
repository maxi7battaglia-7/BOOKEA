# Prueba de punta a punta del modo "nube"

Prueba el panel real (`admin.html`) contra un Postgres local con `supabase/esquema.sql`, sin Supabase:

- `puente.js` sirve la carpeta de Bookea y responde como un Supabase de juguete. Cada consulta corre con el
  rol `authenticated` y el id de la cuenta, así las reglas de permisos (RLS) se aplican de verdad. También
  contesta como la API de Supabase lo que la página pide directo sin cuenta (`/rest/v1/rpc/lugares_publicos` y
  `horarios_ocupados`, con el rol `anon`), como GitHub Pages muestra `404.html` en una dirección que no existe, y un
  Storage de juguete para las fotos de "Tu página" (las sube como la cuenta, así se aplican los permisos del bucket, y
  las sirve en `/storage/v1/object/public/…`).
- `falso-supabase.js` reemplaza a supabase-js en el navegador con la misma forma que usa `nube.js`.
- `nube-e2e.js` (Playwright) crea cuentas (de negocios y de clientes del frente), carga turnos, prueba que una cuenta no vea ni toque el negocio de
  otra, el link repetido, el cambio y la recuperación de contraseña, y dos dispositivos reservando el mismo horario.
  Al final abre un negocio de verdad (`/nombre` es su página y `/nombre/reservar`, sus turnos), reserva un turno que
  entra en su agenda, prueba que si el negocio lo cancela se cancela también el del cliente, y que lo que la dueña
  carga en "Tu página" (portada, logo, historia, Instagram) se ve en su página.

- `mp-falso.js` (lo usa `puente.js`): un Mercado Pago de juguete (permiso con PKCE, cobros de la API de Orders, avisos
  firmados, devoluciones) y la función `supabase/functions/mp/index.ts` corriendo adentro, tal cual se publica, con
  Supabase Auth y la clave secreta simulados. Nada sale de la compu; las llaves son inventadas.
- `torneos-e2e.js` (4/12): un club arma un torneo en el panel, la gente se inscribe sin cuenta en la página (sin ver los
  celulares de nadie), el club sortea y carga los 9 resultados de a uno (cada partido aparece cuando se sabe quién juega) y la
  página muestra las zonas, el cuadro y el campeón.
- `deportes-e2e.js` (11/12): un club de pádel suma una cancha de fútbol en Mi negocio (cada cancha elige su deporte), la
  base lo guarda y lo da a la página, y el club aparece en Pádel y en Fútbol; la ficha pregunta "¿Qué querés jugar?" y
  cada deporte muestra solo sus canchas; su página dice "2 de pádel y 1 de fútbol".
- `clases-e2e.js` (21/12): un profe con su negocio de clases suma alumnos en Alumnos, les cobra, carga sus clases (la
  misma fecha y hora corrige la anterior) y borra un movimiento; la base lo guarda con sus reglas. Lu, con su agenda
  propia, ve y cobra solo a sus alumnos (y la base no la deja cargarle nada a uno de Mati). En la página, el profe
  aparece en Pádel → Clases y su ficha ofrece las clases, "por clase".
- `mp-e2e.js`: el cobro de la seña con Mercado Pago de punta a punta: conectar la cuenta, cobrar con la comisión, el
  aviso firmado (y uno mal firmado), pagos rechazados y tardíos, devoluciones (y sin saldo), renovar las llaves y
  reconectar; y en el navegador, la tarjeta de Mi negocio, la pestaña que vuelve de Mercado Pago, pagar desde la
  página, volver con el turno confirmado y "Pagar seña" desde Mis turnos.

Necesita Postgres (con `su postgres`), Node (22 o más nuevo, que lee TypeScript) y Playwright con Chromium:

    node supabase/pruebas/e2e/nube-e2e.js
    node supabase/pruebas/e2e/mp-e2e.js
    node supabase/pruebas/e2e/torneos-e2e.js
    node supabase/pruebas/e2e/deportes-e2e.js
    node supabase/pruebas/e2e/clases-e2e.js

Las capturas quedan en `supabase/pruebas/e2e/capturas/` (no se suben al repo).
