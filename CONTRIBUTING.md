# Guía de contribución

¡Gracias por querer mejorar Bookly! Esta guía explica cómo proponer cambios en
**el backend**.

## Antes de empezar

- Para algo chico (un bug, un texto, una mejora puntual), abrí directamente un
  pull request.
- Para una funcionalidad nueva o un cambio grande, abrí primero un
  [issue](../../issues) contando qué querés hacer, así lo charlamos antes de que
  inviertas tiempo.
- Si no sabés por dónde empezar, buscá issues con la etiqueta `good first issue`.

## Cómo contribuir

1. Hacé un **fork** del repositorio (o, si tenés permiso de escritura, trabajá en
   una rama del propio repo).
2. Creá una rama desde `develop` con un nombre que diga qué hace:
   `feature/nombre-corto`, `fix/nombre-corto` o `docs/nombre-corto`.
3. Hacé tus cambios en commits chicos, con mensajes en el formato
   `tipo: descripción corta`, por ejemplo `feat: agregar filtro por idioma`.
   Tipos usados: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`.
4. Antes de abrir el PR, corré:

   ```bash
   npm run format
   npm test
   ```

5. Abrí el pull request **hacia `develop`** (no hacia `main`/`master`) y explicá
   qué cambia, por qué, y cómo lo probaste. Un PR = un cambio: si hacés dos cosas
   distintas, mejor dos PRs.

## Cómo se revisa

- `develop` y la rama principal están protegidas: no se puede pushear directo ni
  mergear sin la **aprobación del dueño del repositorio**.
- El PR tiene que pasar el chequeo de CI (`build`) y respondé o corregí los
  comentarios del revisor automático.
- Es posible que te pidamos cambios; es parte normal del proceso.

## Cambios en la base de datos

Cada cambio de esquema va en **dos lugares**: `db/init/01_schema.sql` y un archivo
nuevo en `db/migrations/` (nunca edites una migración ya subida). Los detalles
están en el [README](README.md#cambios-de-esquema-migraciones).

## Convenciones

- Código y comentarios en español, igual que el resto del proyecto.
- Formateá con Prettier (`npm run format`); la configuración está en `.prettierrc`.
- No subas secretos: claves de API, contraseñas ni archivos `.env`. Usá siempre el
  `.env.example` con valores de ejemplo.
- Sé respetuoso con las demás personas que participan.
