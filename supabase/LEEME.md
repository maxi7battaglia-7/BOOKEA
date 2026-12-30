# Cuentas y datos de verdad: conectar Bookea con Supabase

Hoy el panel funciona en **modo de prueba**: las cuentas, el negocio y los turnos se guardan solo en el
navegador de quien lo usa. Para que cada dueño tenga su cuenta, entre desde cualquier celular o compu y vea
siempre su negocio, Bookea usa **Supabase** (una base de datos Postgres con cuentas de usuario incluidas).

## Cómo queda armado

- **Cuenta = email + contraseña.** Las guarda Supabase Auth: guarda solo un hash de la contraseña (bcrypt),
  nunca la contraseña. Si alguien se la olvida, le llega un mail con un link para elegir otra.
- **Cada cuenta queda atada a su negocio.** Al crear la cuenta, la base crea el negocio en el mismo paso y
  anota a esa cuenta como dueña (tabla `miembros`). No hay forma de quedar con una cuenta sin negocio ni de
  anotarse en el negocio de otro.
- **Nadie ve lo de otro negocio.** Las reglas de la base (Row Level Security) solo dejan leer y cambiar los
  datos de los negocios de los que la cuenta es miembro. Lo controla la base, no la página: aunque alguien
  toque el código desde el navegador, no recibe nada ajeno.
- **Vos aprobás quién entra.** Un negocio recién registrado queda **pendiente**: ve "Tu negocio está en
  revisión" y no puede usar el panel. El equipo de Bookea (tabla `admins_bookea`) lo aprueba o lo rechaza
  desde **Solicitudes de negocios** en el panel. La base lo hace cumplir: un negocio pendiente o rechazado no
  puede leer ni guardar turnos, y nadie puede aprobarse solo.
- **Aviso por mail cuando alguien se registra** (opcional, con Resend): `avisos-por-mail.sql`.
- **Un horario no se reserva dos veces.** Si dos dispositivos cargan el mismo turno a la vez, la base acepta
  uno y el otro ve el aviso "Ese horario ya lo ocupó otra reserva" con la agenda actualizada.
- **Equipo.** El dueño suma personas desde **Equipo** en el panel: le da un link (tabla `invitaciones`) y elige qué
  puede hacer cada una (`miembros.permisos`: ver la agenda, cargar turnos, Clientes, Finanzas, Mi negocio). La base hace
  cumplir que sin el permiso "turnos" no se cargan ni cambian turnos, que sin "negocio" no se cambia el negocio, y que solo
  el dueño invita, cambia permisos o saca gente.

Archivos: `esquema.sql` (tablas, reglas y alta automática), `../nube.js` (lo que habla con Supabase desde el
panel), `../config.js` (adónde conectarse) y `pruebas/` (pruebas del esquema y de punta a punta).

## Paso a paso

1. **Crear el proyecto.** Entrá a [supabase.com](https://supabase.com), creá una cuenta y un proyecto nuevo.
   Elegí la región más cercana (São Paulo, `sa-east-1`) y guardá la contraseña de la base en un lugar seguro.
2. **Crear las tablas.** En el proyecto: **SQL Editor → New query**, pegá todo `supabase/esquema.sql` y tocá
   **Run**. Se puede volver a correr sin romper nada.
3. **Contraseñas.** En **Authentication → Sign In / Providers → Email**:
   - dejá **Confirm email** prendido (así se verifica que el email es de quien crea la cuenta, y el link para
     recuperar la contraseña llega a la persona correcta);
   - poné **Minimum password length** en 8, igual que el panel.
4. **Adónde vuelven los links de los mails.** En **Authentication → URL Configuration**:
   - **Site URL**: la dirección del panel publicado, por ejemplo `https://tu-dominio.com/admin.html`;
   - **Redirect URLs**: agregá esa misma dirección.
5. **Mails.** El envío de mails que trae Supabase es para probar y tiene un límite bajo por hora. Antes de
   sumar negocios reales, configurá un servicio de mails propio en **Authentication → Emails → SMTP Settings**.
   Ahí también podés cambiar el texto de los mails ("Confirmá tu cuenta", "Elegí una contraseña nueva").
6. **Conectar el panel.** En **Project Settings → API Keys** copiá la **Publishable key** (`sb_publishable_…`;
   en proyectos viejos, la **anon public**) y en **Data API** la **Project URL**, y pegalas en `config.js`.
   Esa clave es pública a propósito (va en la página); la que **nunca** va en la página es la **Secret key**
   (o `service_role`).
7. **Publicar.** El panel tiene que estar en una dirección `https://` (por ejemplo GitHub Pages o Netlify).
   Abierto como archivo desde la compu no puede recibir los links de los mails.

8. **Hacerte del equipo de Bookea.** Registrate desde el panel con tu email y confirmalo. Después, en el
   **SQL Editor**, corré (con tu email):

       insert into public.admins_bookea (user_id) select id from auth.users where email = 'tu@email.com';

   Entrá al panel: vas a ver **Solicitudes de negocios** (abajo a la izquierda, o en **Cuenta** desde el
   celular). Aprobá tu propio negocio para poder usarlo.
9. **Aviso por mail cuando alguien se registra (opcional).** Creá una cuenta en [resend.com](https://resend.com)
   con tu email, generá una **API key** y guardala en Supabase (SQL Editor):

       select vault.create_secret('re_TU_API_KEY', 'resend_api_key');
       select vault.create_secret('tu@email.com', 'aviso_bookea_email');

   y corré todo `supabase/avisos-por-mail.sql`. Mientras no verifiques un dominio propio en Resend, el aviso
   solo puede llegarte a vos (al email de tu cuenta de Resend). Con dominio propio, sumá
   `select vault.create_secret('Bookea <no-responder@bookea.ar>', 'resend_remitente');` y al aprobar o rechazar un negocio
   también le llega un mail a su dueño.

## Mails de verdad, para abrirlo a negocios reales

Sin esto, Supabase solo manda mails (confirmar la cuenta, contraseña nueva) a los emails de tu equipo en Supabase y
muy pocos por hora: un negocio de afuera no puede registrarse. Hace falta un **dominio propio** y **Resend**.

1. **Dominio.** Comprá uno (por ejemplo `bookea.com.ar` en [nic.ar](https://nic.ar), con tu clave fiscal, o un `.com`).
   Los mails van a salir de ahí (`no-responder@tudominio`).
2. **Resend.** En [resend.com](https://resend.com) → **Domains → Add domain**, poné `tudominio` y elegí la región São Paulo
   (`sa-east-1`). Resend te muestra unos registros DNS (TXT y MX): cargalos en el lugar donde compraste el dominio
   (en nic.ar, en "Delegar" a un DNS como Cloudflare, que es gratis). Esperá a que diga **Verified**.
3. **Clave.** En Resend → **API Keys → Create API key**, con permiso **Sending access**. Copiala (empieza con `re_`).
   Es secreta: no va en la página ni en el repo.
4. **Supabase manda por Resend.** En **Authentication → Emails → SMTP Settings** prendé **Enable custom SMTP**:
   - Sender email: `no-responder@tudominio` · Sender name: `Bookea`
   - Host: `smtp.resend.com` · Port: `465` · Username: `resend` · Password: la clave `re_…`
5. **Límite de mails.** En **Authentication → Rate Limits**, subí "emails por hora" (por ejemplo a 100).
6. **Mails en castellano.** En **Authentication → Emails → Templates**:
   - **Confirm signup**: asunto `Confirmá tu email en Bookea`, cuerpo: todo `mails/confirmar-cuenta.html`.
   - **Reset password**: asunto `Elegí una contraseña nueva en Bookea`, cuerpo: todo `mails/contrasena-nueva.html`.
7. **Avisos (vos y los negocios).** En el **SQL Editor**, una vez:

       select vault.create_secret('re_TU_API_KEY', 'resend_api_key');
       select vault.create_secret('tu@email.com', 'aviso_bookea_email');
       select vault.create_secret('Bookea <no-responder@bookea.ar>', 'resend_remitente');

   y corré todo `avisos-por-mail.sql`. Desde ahí te llega un mail cuando alguien se registra, y al negocio cuando lo aprobás o lo rechazás
   (o le quitás el acceso). Todos con la misma cara que los mails de `mails/`.
8. **Que `hola@bookea.ar` reciba.** Los mails de rechazo y el pie de la página dicen "escribinos a hola@bookea.ar".
   En Cloudflare: bookea.ar → **Email** → **Email Routing** → activalo (agrega solo los registros MX) →
   **Routing rules** → **Create address**: `hola` → reenviar a tu mail personal (te llega un mail para confirmarlo).
9. **Probar:** registrá una cuenta con un email que no sea del equipo (en una ventana de incógnito). Tiene que llegar
   "Confirmá tu email en Bookea" de `no-responder@tudominio`, y a vos el aviso de negocio nuevo.

Resend gratis alcanza para empezar (3.000 mails por mes, 100 por día).

**Si ya tenías corrido `esquema.sql`:** volvé a correrlo entero (se puede correr más de una vez). Agrega lo nuevo
(aprobación, equipo y permisos) sin borrar nada; los negocios que ya existían quedan pendientes hasta que los apruebes,
y cada dueño sigue siendo dueño de su negocio.

Para probar que quedó bien: creá una cuenta desde el panel, confirmá el mail, aprobala desde Solicitudes,
cargá un turno y abrí el panel desde otro dispositivo con la misma cuenta.

## Clientes que reservan en bookea.ar (cuentas para pagar la seña)

Desde el 19/11, para pagar la seña el cliente crea su cuenta (nombre, email, celular y contraseña) o entra con la suya.
Las cuentas son de Supabase Auth, igual que las de los negocios, y la base guarda sus datos (tabla `clientes`) y sus
turnos (tabla `turnos`). Cada cliente ve solo lo suyo. La página es `../cuenta.js`.

Para que funcione en bookea.ar, una vez:

1. **SQL Editor:** pegá todo `esquema.sql` y tocá **Run** (agrega `clientes` y `turnos` sin tocar lo que ya hay).
2. **SQL Editor:** pegá todo `avisos-por-mail.sql` y tocá **Run** (agrega los mails "Tu turno está confirmado" y
   "Cancelaste tu turno"). Necesita las claves en Vault (`resend_api_key`, `aviso_bookea_email` y `resend_remitente`,
   ver arriba): sin `resend_remitente` no se le manda nada a los clientes.
3. **Authentication → URL Configuration → Redirect URLs:** agregá `https://bookea.ar/**`. Así el link del mail de
   confirmación (y el de contraseña nueva) vuelve a la página de reservas, donde el cliente paga su turno. Si falta,
   el link cae en el panel, que lo reenvía a la página igual, pero es un paso de más.
4. **Authentication → Emails → Templates → Confirm signup:** pegá de nuevo todo `mails/confirmar-cuenta.html`
   (ahora tiene un texto para los clientes y otro para los negocios).
5. **Probar:** en una ventana de incógnito, en bookea.ar reservá un turno, creá una cuenta con un email tuyo,
   confirmala desde el mail y pagá (es simulado). Te tiene que llegar "Tu turno está confirmado" y verse en Mis turnos.

Los negocios que todavía no conectaron Mercado Pago toman los turnos **sin seña** (la página, los mails y la agenda
dicen "Sin seña"); en los que lo conectaron, la seña se cobra de verdad: ver "Cobrar la seña con Mercado Pago", abajo.
"Bookea está en prueba" queda solo para los lugares de ejemplo de la página.

**Datos personales (Ley 25.326):** antes de abrir el registro a clientes reales, inscribí la base en el Registro
Nacional de Bases de Datos (AAIP, por Trámites a Distancia, con tu clave fiscal) y completá en `../privacidad.html`
quién es el responsable, su domicilio y el número de inscripción.

## Negocios de verdad en bookea.ar (20/11)

La página muestra cada negocio aprobado con lo que cargó en **Mi negocio**: canchas, duración del turno, horarios
de cada día, precios por franja, seña, cancelación, dirección y foto de perfil. Los horarios libres son los de su
agenda: la base le pasa a la página solo qué horarios están ocupados (`lugares_publicos`, `horarios_ocupados`), sin
nombres, emails ni teléfonos.

- **Dónde aparece:** con su link, `bookea.ar/su-link` (el que ve en Mi negocio; `../404.html` lo lleva a
  `bookea.ar/?lugar=su-link`). En la lista de la página (inicio y resultados) aparece apenas lo aprobás y tiene
  canchas, horarios, **ciudad y teléfono** (el WhatsApp de Mi negocio, con 8 números o más), con Mercado Pago o sin él
  (pedido del dueño, 27/11); sin Mercado Pago, sus turnos van sin seña. No aparecen los negocios cuyo dueño es del
  equipo de Bookea (`admins_bookea`) ni el que cobra con una cuenta de **prueba** de Mercado Pago: esos, solo con su link
  (`lista_faltan()` dice qué le falta; `en_la_lista()`). En el panel, "Así te ven" lo dice debajo del título.
- **Al reservar:** la base arma el turno con los datos del negocio (no con lo que manda la página): controla que la
  cancha exista, que el horario sea uno de los suyos y que esté libre, y calcula el precio y la seña. El turno entra
  en su agenda como "por el link", con el nombre y el celular del cliente. Si el negocio no cobra con Mercado Pago,
  en la agenda va sin seña (no se cobró) y con una nota que lo dice; si cobra, dice "Esperando la seña" hasta que se
  acredita el pago.
- **Si el cliente cancela,** el horario se libera en la agenda. **Si el negocio lo cancela desde el panel** (o borra
  la fila), se cancela también el del cliente y le llega el mail.
- **Mails nuevos** (`avisos-por-mail.sql`): al negocio, "Tenés un turno nuevo" (con el cliente y su WhatsApp) y "Se
  canceló un turno"; al cliente, "El lugar canceló tu turno" cuando cancela el negocio.

Para que funcione en bookea.ar, una vez: **SQL Editor**, pegá todo `esquema.sql` → **Run**; después todo
`avisos-por-mail.sql` → **Run** (en ese orden).

Para probarlo: aprobá un negocio de prueba en **Solicitudes**, entrá con esa cuenta, completá Mi negocio (canchas,
horarios y precios) y abrí **Ver la página de reservas**. Reservá desde otra cuenta de cliente en una ventana de
incógnito: el turno tiene que aparecer en la agenda del negocio (se actualiza sola cada minuto) y llegar los dos mails.

Los links `admin`, `index`, `privacidad`, `reservar`, `assets` y `marca` son de páginas de Bookea: el panel no los
deja elegir.

## La página de cada negocio y "Tu página" (21/11)

Cada negocio tiene dos direcciones: `bookea.ar/nombre` es su página (su portada, su historia, sus características y
servicios, sus fotos, dónde queda y sus redes, con un botón para reservar al final) y `bookea.ar/nombre/reservar`, sus
turnos para reservar. La arma solo el equipo de Bookea, como un servicio: en el panel, **Solicitudes → "Editar su página"**.

- **Base:** la columna `negocios.pagina` (frase, historia, redes, si muestra su WhatsApp, sus servicios y las
  direcciones de sus fotos). `lugares_publicos` la manda a la página, pero solo con fotos de su propia carpeta, su
  WhatsApp si lo eligió y sus servicios como claves cortas (`vest`, `est`…). Los servicios se suman el 25/11: hasta
  correr de nuevo `esquema.sql`, se guardan pero no se ven en la página.
- **Fotos:** Supabase Storage, bucket público `negocios`. Cada negocio sube a su carpeta (`negocios/<id del negocio>/`) y
  solo el equipo de Bookea (`puede_subir_foto`). `esquema.sql` crea el bucket y sus permisos.
- **La carga el equipo de Bookea (25/11):** en el panel, **Solicitudes → "Editar su página"** abre la página de cualquier
  negocio para cargarle fotos, frase, historia y servicios. Guarda con `guardar_pagina` (solo la página, nada más del
  negocio). El negocio no la puede cambiar: `pagina` no está entre las columnas que puede tocar. Hace falta correr de nuevo
  `esquema.sql`.
- **Las fotos de sus tres tarjetas (26/11):** en el mismo editor, "Fotos de las tarjetas" (el lugar, servicios, dónde estamos;
  hasta dos cada una) se guardan en `pagina.tarjetas`, y `lugar_publico` las devuelve solo si son de la carpeta del negocio
  (`fotos_publicas`). Hasta correr de nuevo `esquema.sql`, la página las reemplaza por las fotos del lugar.
- **Para que funcione en bookea.ar:** correr de nuevo `esquema.sql` y después `avisos-por-mail.sql` (en ese orden).

### Pasar el sitio a Cloudflare Pages (para que las direcciones queden limpias y Google las encuentre)

Hoy el sitio está en GitHub Pages: `bookea.ar/nombre` anda gracias a `404.html`, pero Google ve esa página como "no
encontrada" y no la muestra. En Cloudflare Pages, cualquier dirección abre `index.html` como una página normal. El dominio
ya está en Cloudflare, así que es gratis y son unos clics:

1. En Cloudflare: **Workers & Pages** → **Create** → pestaña **Pages** → **Connect to Git** → GitHub → elegí el repo
   **BOOKEA** (si te pide permiso para ver tus repos, dáselo solo a ese).
2. Configuración: rama **main**, *Framework preset* **None**, *Build command* vacío, *Build output directory* `/`.
   **Save and Deploy**. Te da una dirección de prueba (`algo.pages.dev`): abrila y fijate que ande.
3. En ese proyecto: **Custom domains** → **Set up a custom domain** → `bookea.ar`. Cloudflare cambia solo el registro
   DNS que hoy apunta a GitHub. Hacé lo mismo con `www.bookea.ar` si lo usás.
4. Avisame: borro `404.html` del repo (sin ese archivo, Cloudflare abre `index.html` en cualquier dirección) y reviso
   bookea.ar/nombre en vivo.
5. Cuando todo ande, en GitHub: el repo → **Settings** → **Pages** → apagar GitHub Pages.

Nada cambia en Supabase: los links de los mails (`bookea.ar/admin.html`, `bookea.ar/?cuenta=…`) siguen andando.
Cloudflare abre `admin.html` también como `bookea.ar/admin`.

De paso, Cloudflare Pages sí deja poner cabeceras (un archivo `_headers` en la raíz). Ahí conviene sumar lo que la regla
de contenido no puede tener mientras vaya en un `<meta>` (ver `scripts/csp.py`): `Content-Security-Policy:
frame-ancestors 'none'` (que nadie meta bookea.ar en un marco de otra página para engañar con clics),
`X-Content-Type-Options: nosniff` y `Referrer-Policy: strict-origin-when-cross-origin`. Avisame y lo armo.

## Cobrar la seña con Mercado Pago (26/11)

Cada negocio conecta **su** cuenta de Mercado Pago desde el panel (Mi negocio → "Cobrar la seña con Mercado Pago") y la
seña de cada turno que le reservan en bookea.ar entra directo en esa cuenta. Mercado Pago le descuenta su costo y la
comisión de Bookea, que llega a la cuenta de Bookea (la de la aplicación BOOKEA). La comisión no se ve en la página.

Cómo anda:

1. **Conectar:** el dueño toca "Conectar Mercado Pago"; se abre Mercado Pago en otra pestaña, da el permiso y vuelve.
   La función `mp` (`functions/mp/index.ts`) guarda las llaves de su cuenta en **Vault**, cifradas (tabla
   `mp_cuentas`, que solo guarda dónde están). Con PKCE y un "estado" que sirve una vez: nadie puede colarle otra cuenta.
2. **Cobrar:** el cliente reserva y toca "Pagar seña": el turno queda **esperando el pago 20 minutos** (en su agenda
   dice "Esperando la seña") y la función arma el link para pagar (Checkout Pro con **preferencias**, desde el 28/11) con
   la cuenta del negocio y la comisión de Bookea (`marketplace_fee`). El cliente paga en Mercado Pago y vuelve a bookea.ar.
   Si la tarjeta se rechaza, el mismo link sirve para probar con otra.
3. **Confirmar:** Mercado Pago avisa (aviso firmado del evento **Pagos**), la página pregunta al volver (con el id del
   pago que trae la dirección) y, por si el aviso no llegó, la función repasa cada 5 minutos los cobros abiertos. Siempre
   le pregunta a Mercado Pago cómo salió (nunca le cree al navegador) y el turno queda **confirmado**: llegan los dos
   mails y la seña aparece en la agenda. Si nadie paga a tiempo, el horario se libera solo. Si el mismo turno se paga dos
   veces, el segundo pago se devuelve solo.
4. **Devolver:** si un turno pagado se cancela con tiempo (o lo cancela el negocio sin quedarse con la seña), la seña
   se devuelve sola por Mercado Pago, desde la cuenta del negocio. Si Mercado Pago no deja (por ejemplo, sin saldo), se
   vuelve a intentar; después de 48 intentos el panel le avisa al negocio que la devuelva él.
5. **Renovar:** las llaves duran 180 días; la función las renueva sola un mes antes. Si el dueño le quita el permiso a
   Bookea desde Mercado Pago, el panel le pide que la conecte de nuevo (mientras tanto, la seña no se cobra).

**Sin seña (27/11):** si el negocio pone la seña en **0 %** en Mi negocio, o todavía **no conectó Mercado Pago**, no
hay nada que cobrar: el turno queda **confirmado al reservar**, sin pasar por Mercado Pago, y en la página dice "Sin
seña" y "Confirmar turno" en vez de "Pagar seña" (la base manda la seña en 0: `lugar_publico`, `reservar_turno`). Igual
aparece en la lista (`en_la_lista()`). De esos turnos Bookea no cobra comisión: la comisión sale de la seña.

### Ponerlo en marcha (una vez, en este orden)

1. **Mercado Pago → Tus integraciones → BOOKEA:**
   - **Configuración avanzada → URL de redireccionamiento:** cambiala por
     `https://vpxzuutavdjwglglbvdt.supabase.co/functions/v1/mp/oauth` (PKCE: Sí). Tiene que ser exactamente esa.
   - **Webhooks → Configurar notificaciones:** en la URL (la de prueba y la de producción) poné
     `https://vpxzuutavdjwglglbvdt.supabase.co/functions/v1/mp/avisos` y marcá el evento **Pagos** (desde el 28/11;
     el de **Order (Mercado Pago)** ya no hace falta).
     Al guardar aparece la **clave secreta** de los avisos: la vas a pegar en Supabase en el paso 4.
   - **Credenciales de producción:** ahí están el **Client ID** (el número de la aplicación) y el **Client Secret**.
2. **Supabase → Database → Extensions:** activá **pg_cron** (pg_net ya está, por los mails). Con pg_cron, cada minuto
   se liberan los turnos que nadie pagó, cada 5 minutos se repasan los cobros abiertos, cada 15 minutos se reintentan
   las devoluciones y una vez por día se renuevan las llaves.
3. **Supabase → SQL Editor:** pegá todo `esquema.sql` → **Run**; después todo `avisos-por-mail.sql` → **Run**.
4. **Supabase → Edge Functions → Secrets:** agregá tres secretos (los valores se pegan ahí, nunca en un chat ni en el
   repo): `MP_CLIENT_ID` (el Client ID), `MP_CLIENT_SECRET` (el Client Secret) y `MP_WEBHOOK_SECRET` (la clave secreta
   de los avisos). Si en Supabase apagaste las claves viejas (legacy), sumá `BOOKEA_SECRET_KEY` con tu Secret key.
5. **Supabase → Edge Functions → Deploy a new function → Via Editor:** nombre **`mp`**, borrá el ejemplo, pegá todo
   `functions/mp/index.ts` y tocá **Deploy**. Después, en la función → **Details** (o Settings): apagá **Verify JWT**
   ("Enforce JWT verification"): cada ruta controla quién la llama (la página, el panel, Mercado Pago o la base).
6. **La comisión de Bookea:** en `esquema.sql`, `bookea_comision_pct()`: hoy **1 %** de cada seña (redondeado a pesos:
   en una seña de $ 1.000, $ 10). Para cambiarla (por ejemplo a `0.5`), cambiá el número y corré de nuevo `esquema.sql`.
   Vale para los turnos que se reserven desde ese momento (cada turno guarda su comisión al reservarse).

### Pasar a preferencias (28/11, una vez)

El cobro pasó de la API de Orders a **preferencias** de Checkout Pro, la forma que Mercado Pago documenta para
marketplaces, y con eso vuelve la comisión del 1 %. Para que quede andando, en este orden y seguido:

1. **Supabase → SQL Editor:** pegá todo `esquema.sql` → **Run** (suma la columna `pago`, el repaso de cada 5 minutos y
   la comisión en 1 %).
2. **Supabase → Edge Functions → mp → Code:** reemplazá todo `index.ts` por el nuevo → **Deploy** (Verify JWT sigue
   apagado). Entre el paso 1 y este, un cobro en curso podría fallar: hacelos seguidos.
3. **Mercado Pago → Tus integraciones → BOOKEA → Webhooks:** marcá el evento **Pagos** (en producción) y guardá. La
   clave secreta no cambia.
4. **Mercado Pago → Tus integraciones → BOOKEA → Detalles de la aplicación:** si dice **API integrada: Orders** y deja
   cambiarla, pasala a **Preferencias**.
5. Probalo como el 27/11 (abajo, "A"): un turno nuevo, una seña chica pagada con una tarjeta de verdad, y cancelarlo.
   En el SQL Editor, `select orden, estado, pago, comision, pagos from mp_cobros order by creado desc limit 3;` tiene
   que mostrar el cobro `aprobado` y, en `pagos`, la `comision` que dice Mercado Pago (la parte de Bookea). En **Edge
   Functions → mp → Logs**, "cobro bk-… armado: preferencia … · comisión 10 · MP-MKT-…" dice que Mercado Pago tomó la
   comisión. Los cobros viejos (`ORD…`) son de la API de Orders y quedan como registro.

### Probarlo (27/11: lo que aprendimos)

**Mercado Pago no deja mezclar cuentas de prueba con cuentas reales en un mismo pago** (su error 145: "Una de las partes
con la que intentás hacer el pago es de prueba y la otra es usuario real"). En Bookea, la aplicación BOOKEA (que arma
el cobro y recibe la comisión) es de una cuenta **real**; con un **vendedor de prueba** conectado, Mercado Pago rechaza
la tarjeta con el genérico "Algo salió mal... No pudimos procesar tu pago". Pasó el 27/11 de todas las formas: con y
sin comisión, con y sin mail, sin sesión o con el comprador de prueba, y con `test_token`. El código y la orden están
bien (Mercado Pago rechaza al crearla lo que esté mal armado, y las órdenes se crean). Hay dos formas de probarlo:

**A. Con plata de verdad, chiquito (la recomendada):**
1. En Supabase → Edge Functions → Secrets, que **no** esté `MP_TEST_TOKEN` (no sirve para esto: la llave de un
   vendedor conectado es siempre `APP_USR-`).
2. Un negocio de prueba en Bookea conecta la cuenta **real** de Mercado Pago de alguien de confianza (no la dueña de
   BOOKEA). Precio bajo y seña chica: por ejemplo, turno de $ 1.000 con seña del 10 % = $ 100.
3. Otra persona reserva y paga con su tarjeta. Tiene que volver con el turno **confirmado**, llegar los dos mails y verse
   la seña en la agenda; al negocio le llega la seña menos el costo de Mercado Pago y el 1 % de Bookea.
4. Cancelalo desde Mis turnos con tiempo: la seña tiene que volver sola (y el 1 % también).

**B. Todo de prueba (sin plata, más trabajo):** todas las partes tienen que ser de prueba, también la aplicación.
1. En Cuentas de prueba, usá tres cuentas de Argentina: **Integrador** (o "Marketplace"), **Vendedor** y **Comprador**.
2. En una ventana de incógnito, entrá a Mercado Pago Developers con el **Integrador** y creá otra aplicación (Checkout
   Pro, preferencias, marketplace) con la misma URL de redireccionamiento y el mismo webhook que BOOKEA; activá
   producción para tener su Client ID y su Client Secret.
3. Por un rato, cambiá en los Secrets `MP_CLIENT_ID`, `MP_CLIENT_SECRET` y `MP_WEBHOOK_SECRET` por los de esa aplicación
   (anotá antes los de BOOKEA). Mientras tanto, ningún negocio real puede conectar.
4. Conectá un negocio de prueba con el **Vendedor**, y pagá en otra ventana de incógnito **sin iniciar sesión**, con
   la tarjeta `APRO` (Mastercard 5031 7557 3453 0604, 11/30, 123, DNI 12345678). Con un vendedor de prueba, el cobro
   lleva un mail de prueba (`test_user_bookea@testuser.com`), nunca el del cliente.
5. Al terminar, volvé a poner los secretos de BOOKEA.

**Probado de punta a punta el 27/11 con cuentas reales, sin comisión:** el cliente pagó la seña, volvió con el turno
confirmado, llegaron los dos mails, y al cancelarlo desde Mis turnos la seña se devolvió sola ("Devuelto" en el
Mercado Pago del negocio) y llegó el mail de cancelación.

**Lo que se encontró (27/11, con cuentas reales):** con la API de Orders el pago anduvo **sin comisión**; **con**
`marketplace_fee` Mercado Pago mostraba "No pudimos procesar tu pago" y no registraba ningún pago (`pagos = []`). Por
eso el 28/11 el cobro pasó a **preferencias** (`/checkout/preferences` con `marketplace_fee`), la forma que Mercado Pago
documenta para marketplaces, y la comisión volvió al 1 % (ver "Pasar a preferencias", arriba).

**En las dos:** cada prueba con un **turno nuevo**: la comisión queda fija al reservar y, si el turno ya tiene un cobro
abierto, se vuelve a usar ese mismo. **Para ver por qué no se pudo pagar**, en el SQL Editor:
`select orden, estado, detalle, pagos, creado from mp_cobros order by creado desc limit 5;` — `pagos` tiene cada
intento con su motivo (`detalle`: por ejemplo `cc_rejected_high_risk`, `cc_rejected_other_reason`) y la comisión que
tomó Mercado Pago. También lo dice **Edge Functions → mp → Logs** (nunca muestra llaves): el cobro armado, sus
intentos, qué llave dio Mercado Pago al conectar (solo `APP_USR` o `TEST`) y los avisos mal firmados.

## Servicios y agenda propia de cada profesional (1/12)

Pedido del dueño: diferenciar el panel de un negocio de servicios (barbería, peluquería…) del de canchas, que cada
profesional tenga su propia agenda y el dueño vea todas, y que cada negocio cargue sus servicios con su duración.

- **Servicios:** en `negocios.ajustes.servicios`, cada uno con `id`, `nombre`, `min` (lo que dura) y `precio`. Cada
  profesional (un elemento de `ajustes.recursos`) tiene `servicios` con los ids que hace (vacío = todos). Con la lista
  cargada, `reservar_turno` toma la duración, el precio y el nombre del servicio elegido (`servicio_id`), revisa que ese
  profesional lo haga, y el turno puede empezar a cualquier hora de a 5 minutos dentro del horario.
- **Cada turno dura lo suyo:** `reservas.minutos` y `reservas.servicio`. El disparador `reserva_sin_pisar` no deja que
  dos turnos de la misma columna se pisen (aunque duren distinto) y rellena `minutos` con la duración del negocio si
  llega vacío. Marcar si pagó o una nota no revisa nada (los turnos de antes se siguen pudiendo marcar).
- **Agenda propia:** `miembros.recurso` (y `invitaciones.recurso`) ata la cuenta a su columna. `ve_recurso` hace que la
  base le muestre y le deje tocar solo sus turnos; el dueño (y quien no tiene agenda propia) ve todas. La elige el
  dueño al invitar ("Atiende clientes") o después (`cambiar_agenda`).
- **La página:** `lugares_publicos` manda los servicios y qué hace cada profesional; `horarios_ocupados` manda además
  cuánto dura cada turno ocupado.

**Para que funcione en bookea.ar, una vez:** SQL Editor → pegá todo `esquema.sql` → **Run** (se puede correr más de una
vez; no borra nada). Hasta correrlo, el panel guarda como antes (sin la duración de cada turno), las invitaciones
con agenda propia avisan "Falta actualizar la base" y la página reserva con la duración única del negocio.

Pruebas: `supabase/pruebas/correr.sh` (esquema y permisos), `node supabase/pruebas/e2e/nube-e2e.js` (la parte
"Servicios y agenda propia") y `node pruebas/servicios.js` (el panel en modo de prueba).

## Una misma cuenta para reservar y para el negocio (1/12)

Si alguien ya tiene cuenta en Bookea (por ejemplo, la que usa para reservar turnos) y registra su negocio en el panel con
el mismo email, escribe **la misma contraseña** de esa cuenta y el negocio se suma a ella (queda en revisión, como todo
negocio nuevo). Con el mismo email y la misma contraseña reserva turnos en bookea.ar y entra al panel. Con otra contraseña,
el registro le pide la de su cuenta (o que pida una nueva). Base: `crear_mi_negocio` (y `negocio_para`, que usa también el
alta de una cuenta nueva). Hace falta correr de nuevo `esquema.sql`.

## Mercado Pago de cada profesional (1/12)

Pedido del dueño: "que cada uno de los profesionales reciba su propio Mercado Pago". Un profesional con su agenda propia
entra a su panel → **Cuenta → Tus señas en Mercado Pago → Conectar mi Mercado Pago** (con su propia cuenta de Mercado
Pago). Desde ahí, la seña de sus turnos entra en su cuenta (con la comisión de Bookea, igual que siempre). Si no conectó la
suya, la seña va a la cuenta del negocio; si el negocio tampoco tiene, sus turnos van sin seña. El dueño ve en Mi negocio
quién cobra en su propia cuenta. Las devoluciones salen de la misma cuenta que cobró, y las llaves de cada una se renuevan
solas.

- Base: `mp_cuentas`, `mp_estados` y `mp_cobros` tienen `recurso` ('' = la cuenta del negocio); `cuenta_cobro(negocio,
  recurso)` dice con cuál se cobra cada turno. Las llaves de cada cuenta van aparte en Vault
  (`mercadopago_llave_<negocio>_<recurso>`).
- Función `mp`: conecta con `{ negocio, recurso }`, cobra con la cuenta que dice la base y consulta, devuelve y renueva con
  la de cada cobro (`mp_cuentas_de_usuario`, `mp_cuentas_por_renovar`).

**Para que funcione en bookea.ar, una vez y en este orden:**
1. **SQL Editor:** pegá todo `supabase/esquema.sql` → **Run**.
2. **Edge Functions → mp → Code:** reemplazá todo `index.ts` por el de `supabase/functions/mp/index.ts` → **Deploy**
   (Verify JWT sigue apagado; los secretos no cambian).

Si se hace al revés (primero la función), la función nueva no encuentra `mp_cuentas_de_usuario` hasta que corras el SQL.
Hasta hacer los dos pasos, todo sigue cobrando con la cuenta del negocio, como antes.

Pruebas: `supabase/pruebas/correr.sh` ("Mercado Pago de cada profesional") y `node supabase/pruebas/e2e/mp-e2e.js`
(la parte "profesional": conectar, cobrar, el aviso, devolver, renovar y desconectar con la cuenta de un profesional).

## Torneos (4/12)

El club arma sus torneos en el panel (**Torneos**, en el menú; solo los clubes, no los negocios de servicios, y quien
tenga el permiso "negocio"): cada torneo con sus categorías (5ta, 6ta damas…) y cada categoría con su formato: zonas de 3
o de 4 y después cuadro (con 1 o 2 clasificados por zona; las zonas de 4 con el sistema de cruces de la planilla del
circuito o todos contra todos), eliminación directa o todos contra todos, y si se juega el 3.er puesto. Las parejas se
inscriben solas en bookea.ar (sin cuenta, con un celular que ve solo el club) o las carga el club. Al sortear se arman las
zonas y el cuadro; con cada resultado que carga el club, el que gana avanza solo (lo calcula `torneos.js`, el mismo
archivo en el panel y en la página).

En bookea.ar: "Próximos torneos" en el inicio (en Deportes, debajo de los lugares) y en la página de cada club, y la
página de cada torneo en **bookea.ar/club/link-del-torneo** (en GitHub Pages llega por `404.html` como
`?pagina=club&torneo=link`), que se actualiza sola cada 45 segundos.

**Para que ande en bookea.ar: correr de nuevo `supabase/esquema.sql`** en el SQL Editor (agrega las tablas `torneos` y
`torneo_parejas` con sus reglas, y las funciones `inscribir_pareja` y `torneos_publicos`). No hace falta nada más.

- `torneos`: un torneo por fila (link único en el club, nombre, descripción, fechas, `publicado`, `inscripcion` y
  `categorias`, con el formato, el sorteo y los partidos de cada una). La ve el equipo del club; la arma el dueño o quien
  tenga el permiso "negocio".
- `torneo_parejas`: las parejas (dos nombres, el celular y si se anotó en la página o la cargó el club). Sin cuenta no se
  pueden leer: la página las recibe por `torneos_publicos`, sin el celular.
- `inscribir_pareja`: la inscripción desde la página (torneo publicado, inscripción abierta y sin terminar, categoría sin
  sortear y con lugar, sin repetir la pareja).
- Pruebas: los permisos en `supabase/pruebas/pruebas.sql` (corre con `correr.sh`) y todo de punta a punta en
  `node supabase/pruebas/e2e/torneos-e2e.js`; el motor solo, en `node pruebas/torneos.js`.

## Canchas de varios deportes (11/12)

Un club de pádel que también tiene canchas de fútbol (o de tenis): en Mi negocio, cada cancha elige su deporte. Se
guarda en `negocios.ajustes.recursos[].deporte` ("padel", "futbol" o "tenis") solo si no es el del negocio; la duración,
los precios, el horario y la seña siguen siendo los del negocio. `lugar_publico` le da a la página el deporte de cada
cancha ("" = el del negocio), y la página muestra el negocio en cada deporte que tiene.

**Para que ande en bookea.ar: correr de nuevo `supabase/esquema.sql`** en el SQL Editor. Sin eso, el panel lo guarda
igual, pero la página toma todas las canchas como del deporte del negocio. Prueba:
`node supabase/pruebas/e2e/deportes-e2e.js`.

## Clases de pádel y Alumnos (21/12)

Un profe (o una escuela) de pádel se registra con el rubro "Clases de pádel": es un negocio de servicios donde cada
profe es un profesional (con su agenda propia si se lo suma desde Equipo con "Atiende clientes") y las clases son los
servicios. En la página aparece en Pádel → Clases. En el panel tiene la vista **Alumnos**, para llevar a cada alumno:
lo que pagó, cuántas clases le quedan o debe, y si vino a cada clase.

- Tablas `alumnos` (el alumno, su profe en `recurso`, su horario fijo, nivel y nota) y `alumno_movs` (cada pago o
  clase; la base le pone el negocio del alumno y revisa que un pago tenga clases o plata y una clase no tenga plata).
- `ve_alumnos(negocio, recurso)`: los ve y los carga quien tiene el permiso "clientes"; un profe con agenda propia,
  solo los suyos (no puede cambiar el profe de un alumno ni cargarle nada a uno de otro). Nada de esto llega a la
  página: `lugares_publicos` no cambió.

**Para que ande en bookea.ar: correr de nuevo `supabase/esquema.sql`** en el SQL Editor. Sin eso, la vista Alumnos
avisa que falta actualizar la base. Pruebas: `node pruebas/clases.js` (modo de prueba) y
`node supabase/pruebas/e2e/clases-e2e.js` (con la base).

## Que Supabase no pause el proyecto (25/11)

En el plan gratis, Supabase pausa un proyecto que pasa 7 días casi sin uso (avisa por mail antes). Pausado, bookea.ar
se sigue viendo pero no andan el panel, las cuentas, las reservas ni los mails; se reactiva desde supabase.com
(**Restore**) dentro de los 90 días, sin perder datos.

Para evitarlo mientras no haya complejos usándolo todos los días, `.github/workflows/mantener-supabase.yml` hace cada
3 días (8:23 de Argentina) la misma lectura que bookea.ar al abrirse (`lugares_publicos`, sin datos de nadie, con la
clave publishable de `config.js`).

- **Ver que anda:** en GitHub, el repo → **Actions** → "Mantener Supabase activo": cada corrida en verde es una lectura
  que funcionó. Si queda en rojo, fijate en supabase.com si el proyecto quedó pausado.
- **Correrlo a mano:** en esa misma pantalla, **Run workflow**.
- **Ojo:** GitHub apaga las tareas programadas de un repo que pasa 60 días sin cambios. Si pasa, en esa pantalla
  aparece un botón para volver a prenderla.

## Qué falta para la siguiente etapa

- **Mercado Pago en producción:** probarlo de punta a punta con las cuentas de prueba (arriba) y completar el
  formulario de homologación de la aplicación en Mercado Pago antes de cobrar a clientes reales.
- **Pasar los mails de Supabase (confirmar cuenta, contraseña nueva) al castellano** en Authentication → Emails → Templates.
- **Fotos**: hoy la foto de perfil se guarda chica dentro del negocio; más adelante conviene Supabase Storage.

## Probar sin Supabase

- `bash supabase/pruebas/correr.sh` (como un usuario que pueda crear bases en un Postgres local): prueba el
  esquema, la aprobación, las reglas de permisos con dos negocios y los avisos por mail (con Vault y pg_net
  simulados).
- `node supabase/pruebas/e2e/nube-e2e.js`: prueba el panel real y la cuenta de los clientes en el frente contra ese Postgres (ver `pruebas/e2e/LEEME.md`).
- `node supabase/pruebas/e2e/mp-e2e.js`: el cobro de la seña con Mercado Pago de punta a punta: la función `mp` tal
  cual se publica, contra ese Postgres y un Mercado Pago de juguete (conectar con PKCE, cobrar con la comisión, el
  aviso firmado, la vuelta con el id del pago, el repaso de cada 5 minutos, pagos rechazados, tardíos y dobles,
  devoluciones, renovar las llaves), y en el navegador el panel y la página.
