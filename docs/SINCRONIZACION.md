# Sincronización entre tus dispositivos (opcional)

Mind Reader funciona sin cuenta y sin servidor. Si además quieres el mismo archivo en el ordenador y en el móvil, puedes conectarlo a **tu propio proyecto de Supabase**. Es gratuito para uso personal y solo tú puedes entrar.

## Cómo funciona

- **Primero lo local.** Tu archivo sigue guardado en cada dispositivo y funciona sin conexión. Cuando hay red y has iniciado sesión, los cambios viajan en ambos sentidos: al abrir la app, al volver a ella, un par de segundos después de cada cambio y cada 5 minutos.
- **Qué se sincroniza:** tarjetas, spaces, imágenes y PDF. Las tarjetas de ejemplo nunca se sincronizan.
- **Conflictos:** gana el último cambio. Si un dispositivo tenía cambios sin enviar, se suben y se imponen. La primera vez que un dispositivo con tarjetas propias inicia sesión, se mezclan las dos partes y, para cada tarjeta, se queda la versión más reciente.
- **Cerrar sesión** conserva la copia de ese dispositivo. **Borrar el archivo** con la sesión iniciada lo borra en todos tus dispositivos (la app lo advierte antes).
- **Sin configurar, no existe.** Si la app se compila sin las dos variables de abajo, no muestra nada de sincronización y no descarga la librería de Supabase.

## Seguridad: qué protege qué

| Dato | ¿Es secreto? | Dónde va |
|---|---|---|
| URL del proyecto (`https://xxxx.supabase.co`) | No | Variable `VITE_SUPABASE_URL` |
| Clave **publishable** (`sb_publishable_…`; en proyectos antiguos, *anon public*) | No, está pensada para el navegador | Variable `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Clave **secret** / *service_role* | **Sí, total** | **En ningún sitio de esta app.** No la copies nunca. |
| Tu contraseña | Sí | Solo la escribes en la pantalla de inicio de sesión |

Lo que de verdad protege tus datos es:

1. **Row Level Security.** `supabase/schema.sql` hace que cada fila y cada archivo solo los pueda leer o cambiar su dueño. Con la clave publishable sola no se ve nada.
2. **Registro cerrado.** Desactivas que se creen cuentas nuevas, así que nadie más puede entrar aunque encuentre la web.

Ten en cuenta también que los datos no van cifrados de extremo a extremo: viven en tu proyecto de Supabase, en sus servidores. Para un archivo personal es razonable, pero no guardes ahí nada que no guardarías en un servicio en la nube.

## Puesta en marcha (unos 10 minutos)

Los nombres de los menús de Supabase pueden cambiar un poco con el tiempo. Los pasos son estos:

1. **Crea el proyecto.** En [supabase.com](https://supabase.com), crea una cuenta y un proyecto nuevo. Elige una región cercana (p. ej. Europa) y guarda la contraseña de la base de datos en tu gestor de contraseñas. La app no la necesita.
2. **Crea las tablas y las reglas.** En *SQL Editor → New query*, pega todo el contenido de [`supabase/schema.sql`](../supabase/schema.sql) y pulsa *Run*. Se puede ejecutar más de una vez sin problema.
3. **Cierra el registro.** En *Authentication → Sign In / Providers*, desactiva *Allow new users to sign up*. Deja activado el proveedor *Email*.
4. **Crea tu usuario.** En *Authentication → Users → Add user → Create new user*, pon tu email y una contraseña larga y marca *Auto Confirm User*.
5. **Copia los dos valores públicos.** En *Project Settings → API Keys* (o *Data API*), copia la URL del proyecto y la clave **publishable**. No copies la secreta.
6. **Para usarla en local:** crea un archivo `.env.local` en la raíz del proyecto. Ya está en `.gitignore`, no se sube. Ponle:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
   ```
   Después ejecuta `npm run dev`.
7. **Para la web publicada:** en GitHub, ve a *Settings → Secrets and variables → Actions → pestaña Variables → New repository variable* y crea las dos variables con esos mismos nombres. Después vuelve a lanzar el despliegue (*Actions → Deploy to GitHub Pages → Run workflow*).
8. **Inicia sesión.** En la app, *Settings → Sync*, entra con tu email y contraseña en cada dispositivo. El estado («Synced just now», «Offline…», «Couldn't sync…») aparece ahí mismo.

## Límites del plan gratuito de Supabase

- 500 MB de base de datos (las tarjetas ocupan muy poco) y 1 GB de archivos. Las fotos grandes son lo que más ocupa.
- **Si el proyecto pasa una semana sin actividad, Supabase lo pausa.** La app sigue funcionando en local y Settings mostrará *Couldn't sync*. Se reactiva desde el panel de Supabase con *Restore project*, y la siguiente sincronización se pone al día sola.
- Sigue haciendo **Export everything** de vez en cuando: la sincronización no es una copia de seguridad, porque un borrado también se sincroniza.

## Si algo va mal

- **«That email and password don't match».** Revisa el usuario en *Authentication → Users* y que esté confirmado.
- **«Couldn't sync: …» justo después de entrar.** Comprueba que ejecutaste `schema.sql` completo (tablas `cards` y `spaces` y bucket `files`).
- **¿Has copiado por error la clave secreta en algún sitio?** Rótala ya en *Project Settings → API Keys* y borra la variable.
