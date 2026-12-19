# Mantener y usar Mind Reader en GitHub

Propuesta pensada para una sola persona y un proyecto pequeño: poca ceremonia, pero con red de seguridad.

## 1. Dos cosas distintas: el código y tu archivo

Conviene no mezclarlas:

| | Dónde vive | Cómo se protege |
|---|---|---|
| **El código** | Este repositorio | Ramas, PR, CI, historial de git |
| **Tu archivo** (tarjetas, fotos, PDF) | El IndexedDB de *tu* navegador | Exportaciones periódicas |

La web publicada en GitHub Pages es pública, pero **solo contiene la aplicación**. Lo que guardas no sale de tu navegador, y nadie que abra el enlace ve tus tarjetas. Por eso:

- **Nunca subas tus exportaciones al repositorio.** Un `.zip` exportado contiene tu archivo personal. Guárdalo fuera del repo, en tu disco o en una nube privada.
- **Haz copia con *Settings → Export everything*** de vez en cuando, por ejemplo una vez al mes o antes de borrar datos del navegador o cambiar de equipo. Para restaurarla: *Settings → Import an export*.
- Para llevar el archivo a otro ordenador, exporta en uno e importa en el otro.

## 2. Flujo de trabajo con ramas

```
main  ──●────────●────────●──►  (siempre desplegable; cada push publica)
         \      /  \      /
          feat/…    fix/…        (una rama por cambio, fusionada con PR)
```

1. Crea una rama por cambio: `feat/same-vibe-embeddings`, `fix/pdf-thumbnail`, `docs/readme`.
2. Abre un Pull Request hacia `main`. CI (`.github/workflows/ci.yml`) ejecuta tipos, tests y build.
3. Fusiona solo con CI en verde, preferiblemente con *Squash and merge*, para que `main` tenga un commit por cambio.
4. Al fusionar se ejecuta `deploy.yml`, que vuelve a comprobarlo todo y publica en Pages.

Antes de abrir el PR, en local:

```bash
npm run check   # tipos + tests + build: lo mismo que CI
```

## 3. Ajustes recomendados del repositorio (una sola vez)

Estos ajustes los haces tú en GitHub. No están en el código.

- **Settings → Pages → Source: GitHub Actions.** Activa el despliegue.
- **Settings → Rules → Rulesets → New branch ruleset** para `main`:
  - *Require a pull request before merging*.
  - *Require status checks to pass*: el job `check` de CI.
  - *Block force pushes*.
- **Settings → Code security**: activa *Secret scanning* y *Push protection*. Si alguna vez se cuela una clave en un commit, GitHub lo bloquea antes de que llegue al repo.
- **Settings → General → Pull Requests**: deja solo *Allow squash merging* y marca *Automatically delete head branches*.

## 4. Dependencias

El proyecto tiene muy pocas dependencias a propósito: 6 de ejecución y 5 de desarrollo.

- **Una vez al mes:** `npm outdated` y `npm audit`. Actualiza en una rama propia y deja que CI lo valide.
- **Propuesta (pendiente de tu aprobación):** activar **Dependabot** con un archivo `.github/dependabot.yml` que abra cada mes un PR agrupado para npm y otro para las GitHub Actions. Es un servicio de GitHub, solo abre PR y no fusiona nada por sí mismo. Aun así no lo he añadido sin preguntarte.
- Antes de añadir una dependencia nueva, pregúntate si cabe en unas decenas de líneas propias. El peso del bundle es una de las cualidades del proyecto.

## 5. Secretos

- **Sincronización (opcional):** la URL del proyecto de Supabase y su clave *publishable* van como **variables** del repositorio (*Settings → Secrets and variables → Actions → Variables*), no en el código. No son secretas: las protege Row Level Security. La clave *secret*/*service_role* no se usa nunca en esta app. Detalle en [`SINCRONIZACION.md`](SINCRONIZACION.md).

- La app **no necesita ningún secreto** para funcionar.
- Si conectas un servicio real de etiquetado, la clave va en **tu servidor o función**, nunca en el cliente. Las variables `VITE_*` se compilan dentro del JavaScript público. Lo único que va en `VITE_ENRICH_ENDPOINT` es la URL de tu función.
- `.env`, `.env.local` y similares están en `.gitignore`. El único archivo de entorno versionado es `.env.example`, y no lleva valores reales.
- Si un secreto llega a publicarse, **revócalo primero** y limpia el historial después. Revocar es lo que de verdad protege.

## 6. Versiones y cambios

- Sigue [SemVer](https://semver.org/lang/es/) en `package.json`: *patch* para arreglos, *minor* para funciones nuevas y *major* si cambia el formato de exportación.
- Al publicar una versión, crea un tag (`v1.1.0`) y una *Release* en GitHub con las notas generadas automáticamente a partir de los PR.
- **Si cambias el modelo de tarjeta** (`src/lib/types.ts`), sube `DB_VERSION` en `src/lib/db.ts` y añade una migración en `onupgradeneeded`, o los archivos guardados en navegadores existentes dejarán de leerse bien. Mantén también la importación capaz de leer exportaciones antiguas (`version` en `archive.json`).

## 7. Datos de ejemplo

- Para añadir fotos de ejemplo:
  1. Ponlas en `public/samples/photos/` como `p<id>-640.webp` y `p<id>-1280.webp`.
  2. Añade su autoría a `scripts/photo-credits.json` y a `CREDITS.md`.
  3. Ejecuta `npm run seed:colors`.
- Los PDF de ejemplo se regeneran con `node scripts/make-sample-pdfs.mjs`.
- Revisa que ningún dato de ejemplo contenga información personal real.

## 8. Checklist antes de fusionar en `main`

- [ ] `npm run check` en verde
- [ ] Revisado en claro, oscuro, móvil y escritorio ancho
- [ ] Navegable con teclado; el foco siempre visible
- [ ] Sin secretos, exportaciones ni datos personales en el diff
- [ ] README actualizado si cambia el comportamiento o el stack
