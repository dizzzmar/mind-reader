# Mind Reader

**Un archivo visual personal y privado. Guardar sin fricción, encontrar sin esfuerzo.**

Guardas cualquier cosa (un enlace, una imagen, una nota, una cita o un PDF) con un solo gesto. El sistema detecta qué es, le añade contexto y lo etiqueta. Luego lo encuentras por palabra, color, tipo, fecha o parecido visual, sin haber creado nunca una carpeta.

La interfaz está en inglés, como pide el brief. Esta documentación está en español.

> **Privacidad.** No hay analítica ni llamadas a terceros. Todo (tarjetas, archivos, spaces) vive en el IndexedDB de tu navegador. Aunque la web esté publicada, cada visitante ve solo su propio archivo. La única excepción es opcional: si conectas **tu propio** proyecto de Supabase para sincronizar tus dispositivos, tus datos también se guardan allí, y solo tu usuario puede leerlos (ver [`docs/SINCRONIZACION.md`](docs/SINCRONIZACION.md)).

---

## Cómo ejecutarlo

Requisitos: Node 22 o superior.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run build` | Comprueba tipos y genera `dist/` |
| `npm run preview` | Sirve `dist/` para probar la build |
| `npm test` | Tests unitarios (Vitest) |
| `npm run check` | Tipos + tests + build: lo mismo que ejecuta CI |
| `npm run seed:colors` | Recalcula tamaños y colores de las fotos de ejemplo |

El archivo empieza **vacío**. Para ver la app con contenido, pulsa *Explore with sample cards* en la pantalla inicial (o en **Settings**): se cargan 46 tarjetas de ejemplo (20 imágenes, 11 enlaces, 6 notas, 7 citas y 2 PDF), con fechas relativas al momento de cargarlas para que búsquedas como *last week* siempre encuentren algo. *Erase everything* las quita.

### Instalarla como app

Mind Reader es una PWA: desde la URL publicada se instala como app (Chrome/Edge: icono de instalar en la barra de direcciones; Android: *Añadir a pantalla de inicio*; iPhone: Safari → Compartir → *Añadir a pantalla de inicio*). Instalada, abre en su propia ventana, funciona sin conexión y aparece en el menú *Compartir* de Android para guardar enlaces, imágenes y PDF desde otras apps. En iPhone instálala siempre: Safari puede borrar los datos de webs no instaladas tras 7 días sin visitarlas.

### Sincronización entre dispositivos (opcional)

Por defecto todo es local. Para tener el mismo archivo en el ordenador y en el móvil, conecta tu propio proyecto de Supabase con dos variables públicas: `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. La guía completa, con el SQL y las reglas de seguridad, está en [`docs/SINCRONIZACION.md`](docs/SINCRONIZACION.md). Sin esas variables, la app no muestra nada de sincronización.

### Despliegue

Cada push a `main` publica la app en GitHub Pages (`.github/workflows/deploy.yml`), siempre que pasen tipos, tests y build. Solo hay que activarlo una vez: **Settings → Pages → Source: GitHub Actions**. El enrutado usa `#/`, así que funciona en cualquier hosting estático sin reescrituras.

---

## Recorrido rápido

| Gesto | Resultado |
|---|---|
| Pegar en cualquier parte de la página (<kbd>⌘/Ctrl</kbd>+<kbd>V</kbd>) | Se guarda al instante, sin abrir nada |
| Soltar imágenes o PDF sobre la ventana | Se guardan |
| <kbd>N</kbd> o <kbd>⌘/Ctrl</kbd>+<kbd>K</kbd> | Campo de guardado, que muestra el tipo detectado mientras escribes |
| <kbd>/</kbd> | Buscar. Prueba `blue`, `recipes`, `last week`, `quotes about time`, `type:image color:red` |
| Clic en una tarjeta | Detalle: resumen, contenido ampliado, etiquetas, colores, spaces, *Same vibe* |
| <kbd>←</kbd> <kbd>→</kbd> en el detalle | Tarjeta anterior o siguiente |
| <kbd>Shift</kbd>+clic o <kbd>X</kbd> | Selección múltiple para etiquetar, añadir a un space o borrar |
| <kbd>R</kbd> | Serendipity |
| <kbd>?</kbd> | Todos los atajos |

En [`docs/RECORRIDO.md`](docs/RECORRIDO.md) hay un texto de 3 minutos para recorrer la aplicación.

---

## Decisiones de diseño

**Un cuaderno de recortes, no una herramienta.** El mundo visual es el de un archivista: papel cálido y tinta. Hay un único acento, un rojo caqui tipo *lápiz rojo*, que solo aparece para el foco del teclado, la selección, el trabajo en curso y las sugerencias automáticas. Todo lo demás es casi neutro, para que el color lo pongan las imágenes.

**Cada tipo tiene su forma** (principio 5):
- **Imagen:** ocupa toda la tarjeta. Mientras carga, la tarjeta muestra su color dominante, así que la cuadrícula nunca parpadea en gris. Las etiquetas aparecen al pasar el ratón o al enfocar.
- **Enlace:** miniatura, título en serif, dominio y, según el caso, precio (producto), tiempo y raciones (receta) o duración (vídeo). Sin miniatura se convierte en una tarjeta tipográfica con borde fino.
- **Nota:** hoja de papel con serif y una sombra suave. Es el único elemento con sombra, porque es el único que "es" un objeto físico.
- **Cita:** texto grande en cursiva, comilla colgada y autor pequeño. Sin caja.
- **PDF:** la primera página real, renderizada como una hoja sobre una bandeja.

**Tipografía.** Dos familias: *Newsreader*, una serif editorial con eje óptico que sirve igual para titulares que para lectura larga, y *Hanken Grotesk*, una grotesca neutra para la interfaz. La escala es corta: 12.5, 14, 16, 19, 24 y un tamaño display fluido. La lectura va a 20 px con interlineado 1.7 y unos 66 caracteres por línea. El buscador usa la serif en cursiva para que se lea como una pregunta y no como un campo de formulario.

**Cabecera mínima.** Solo buscador, *Save* y ajustes. La navegación (*Everything · Spaces · Serendipity*) queda debajo, en texto pequeño. Los filtros de tipo y color aparecen al enfocar el buscador, no antes.

**La búsqueda explica lo que ha entendido.** Debajo de la cabecera, *“blue” · last year (Jan 1 – Dec 31)* muestra cómo se ha interpretado la consulta, y cada parte se puede quitar con un clic. Así la búsqueda asociativa no es una caja negra. Desde ahí se puede guardar la búsqueda como *smart space*.

**Movimiento con significado.** Hay tres momentos, entre 150 y 300 ms:
1. Al guardar, la tarjeta nueva cae arriba y las demás se deslizan a su sitio.
2. Mientras se procesa una tarjeta, una línea de lápiz se dibuja bajo ella. No hay spinner.
3. En Serendipity, cada hallazgo "se revela" de borroso a nítido, como una foto en la cubeta.

Al filtrar, las tarjetas se reorganizan con transiciones de `transform`. Con `prefers-reduced-motion` desaparece el desplazamiento y se mantienen los cambios de opacidad que comunican estado.

**Calma.** No hay contadores de nada más allá de "12 cards" en una búsqueda, ni notificaciones ni rachas. Borrar se hace con deshacer, no con un diálogo de confirmación. Serendipity no lleva la cuenta de lo visto. Los spaces son opcionales y la página lo dice.

**Accesibilidad.** Contraste AA medido en ambos temas: el texto más tenue queda en 4.78:1 en claro y 5.72:1 en oscuro. Todo funciona con teclado, con el orden del DOM cronológico aunque la cuadrícula sea masonry. Cada tarjeta es una sola parada de tabulación, con su casilla de selección aparte. Hay *skip link*, diálogos nativos (`<dialog>`) con gestión de foco, `aria-live` para resultados y avisos, y `scroll-padding` para que el foco nunca quede bajo la cabecera fija.

---

## Decisiones técnicas

**Stack: Preact + TypeScript + Vite, sin framework de estilos.**
- **Preact** (unos 4 KB) da componentes con la API de React a una fracción del peso. Su estado con **@preact/signals** hace que la búsqueda en vivo se recalcule solo cuando cambian sus entradas.
- **CSS plano con tokens** (`src/styles/tokens.css`): color en OKLCH, espaciado con base 4, tipografía y movimiento centralizados. Los componentes solo leen roles semánticos (`--ink`, `--paper`, `--space-5`…), y los temas claro y oscuro reasignan esos roles en vez de invertir colores.
- **Sin backend:** IndexedDB guarda tarjetas, spaces y archivos. Se eligió en vez de localStorage porque las imágenes y los PDF superan enseguida sus ~5 MB.
- **Sincronización opcional y local-first** (`src/lib/sync.ts`, `changes.ts`): cada cambio local queda anotado en una cola persistente. Al sincronizar, primero se traen los cambios del servidor desde el último cursor (marcado por el servidor, no por el reloj del dispositivo) y después se suben los pendientes. Un cambio local sin subir gana; si no, gana el último. Los archivos se suben antes que la tarjeta que los usa y se descargan bajo demanda en los otros dispositivos. El SQL con Row Level Security está en `supabase/schema.sql`. Hay tests con dos dispositivos simulados contra un Supabase falso.
- **Peso:** el bundle principal ocupa 46 KB gzip; el cliente de Supabase solo se descarga si la sincronización está configurada. pdf.js (unos 130 KB gzip más su worker) y fflate (zip) se cargan solo la primera vez que hacen falta.

**Etiquetado intercambiable.** `src/lib/enrich/` separa dos cosas:
- `media.ts` hace el análisis de píxeles, siempre en local: paleta dominante, miniatura y texto de los PDF.
- La interfaz `Enricher` aporta la "comprensión": etiquetas, título y resumen. La versión por defecto (`simulated.ts`) usa reglas por dominio, un diccionario de temas y la paleta de la imagen. `remote.ts` es un adaptador listo para un servicio real: basta con definir `VITE_ENRICH_ENDPOINT` (ver `.env.example`). Ese endpoint debe ser **tuyo**, por ejemplo una función serverless. La clave del proveedor vive allí y nunca en el cliente ni en el repo. Si el servicio falla, se vuelve a las reglas locales.

**Búsqueda** (`src/lib/search/`):
- Indexa título, etiquetas, dominio o fuente y texto completo, así que las tarjetas sin etiquetas también se encuentran.
- Entiende frases de fecha en inglés y algunas en español (*last week*, *3 days ago*, *in march*, *2025*, *la semana pasada*), sintaxis `type:` y `color:`, y frases entre comillas.
- Las palabras de color y de tipo funcionan de forma asociativa: `blue` encuentra fotos azules aunque la palabra no aparezca en ningún sitio.
- Filtrar más de 1.000 tarjetas tarda menos de 5 ms.

**Color.** La paleta dominante se agrupa en OKLab y cada color se asigna a una de 12 familias para buscar. *Same vibe* compara paletas por distancia perceptual y, si una tarjeta no tiene color, compara etiquetas compartidas (Jaccard).

**Masonry propio** (`Masonry.tsx`):
- Coloca cada tarjeta en la columna más corta usando `transform`, sin columnas CSS, para que el orden de lectura y de tabulación siga siendo cronológico.
- Estima las alturas y luego las mide con un único `ResizeObserver`. Cuando una tarjeta crece (porque llegan sus etiquetas), las vecinas se deslizan en vez de saltar.
- Renderiza por tandas de 24 a medida que haces scroll, con imágenes `loading="lazy"` y `srcset`.
- Con 600 tarjetas, el scroll se mantiene a 60 fps de mediana.

**Calidad.** Hay 25 tests que cubren detección de tipo, fechas, búsqueda sobre el archivo de ejemplo, color, Markdown (incluido el escapado de HTML) y el etiquetado simulado. TypeScript va en modo estricto. CI ejecuta tipos, tests y build en cada PR.

**Estructura**

```
src/
  styles/      tokens.css (fuente única), base, prose
  lib/         modelo, store (signals), db, assets, router, theme, markdown
    search/    query, dates, index, vibe
    enrich/    types, simulated, remote, rules, media
    color/     palette (OKLab, familias, distancias)
  components/  Card, Masonry, Header, Search, SaveDialog, DetailPanel, Reader, Focus…
  views/       Everything, Spaces, Serendipity
  data/        seed.ts + photo-meta.json (generado)
scripts/       seed-colors.ts, make-sample-pdfs.mjs
```

---

## Limitaciones conocidas

- **Enlaces sin vista previa real.** Sin servidor, un navegador no puede leer páginas de otros dominios (CORS). Los enlaces que guardas obtienen título y tipo a partir de la URL, pero no miniatura ni texto. El modo lectura lo explica y enlaza al original. Los enlaces de ejemplo sí traen texto y miniatura.
- **Texto en imágenes (OCR) no implementado.** El campo `textInImage` existe en el modelo y se indexa, pero el etiquetado simulado no reconoce texto en las fotos.
- **Etiquetas en inglés.** El diccionario de temas es pequeño y está en inglés, y la heurística de fechas de búsqueda solo entiende algunas frases en español.
- **Sin sincronización, un solo navegador.** Sin Supabase configurado, el archivo vive en el navegador donde se crea y se pierde si se borran los datos del sitio. Con o sin sincronización, para copias de seguridad están *Export everything* (zip con CSV, JSON y archivos) e *Import an export*.
- **Sincronización sin cifrado de extremo a extremo ni tiempo real.** Los datos sincronizados se guardan legibles en tu proyecto de Supabase, y los cambios llegan al abrir o volver a la app, o cada 5 minutos, no al instante.
- **Rendimiento con miles de tarjetas.** Medido con 600: mediana de 60 fps, con algún fotograma lento mientras se decodifica una tanda de imágenes en un navegador sin GPU. Para miles de tarjetas haría falta virtualizar (ver abajo).
- **Imágenes de URLs externas.** Solo se copian al archivo si el servidor de origen lo permite (CORS). Si no, se guarda el enlace a la imagen, sin paleta de color.

## Qué haría con más tiempo

1. **Un servicio real detrás de `Enricher`**: embeddings de imagen para *Same vibe* por contenido (no solo por color), OCR y resúmenes de verdad, con un proxy serverless que guarde la clave.
2. **Vista previa de enlaces** mediante esa misma función: metadatos Open Graph, miniatura y texto legible (Readability).
3. **Virtualización** de la cuadrícula: las posiciones ya se conocen, así que se podrían montar solo las tarjetas cercanas al viewport.
4. **Cifrado de extremo a extremo** de la sincronización, y cambios en tiempo real (Supabase Realtime).
5. **Tests de extremo a extremo** con Playwright en CI (ya se usaron durante el desarrollo para revisar flujos, contraste y rendimiento) y pruebas con lector de pantalla real.

---

## Mantenimiento

En [`docs/MANTENIMIENTO.md`](docs/MANTENIMIENTO.md) está la propuesta para mantener el proyecto y usarlo bien en GitHub: flujo de ramas, CI, despliegue, dependencias, copias de seguridad y versiones.

## Créditos

Fotografías de Unsplash, tipografías bajo SIL OFL y textos de ejemplo originales. El detalle está en [`CREDITS.md`](CREDITS.md).
