# Fitness Challenge Tracker

App web móvil para registrar sesiones del circuito IFBB Fitness Challenge (Bronce, Plata, Oro) y ver el progreso. Funciona sin cuenta (datos en el navegador) o con cuenta (datos en base de datos). Usuarios y equipos quedan en Costa Rica (`CR`).

Stack: Next.js 16, Auth.js v5 (credenciales), Drizzle ORM + libsql (SQLite local o Turso), Vitest y Playwright.

## Mapa

GitHub no ejecuta HTML. Estos enlaces abren el diagrama ya dibujado:

- [Arquitectura](https://htmlpreview.github.io/?https://github.com/bradguillen15/ifbb-fitness-tracker/blob/main/.archify/architecture-app-20261214-095833/arquitectura.html) — de la pantalla a libSQL, y el invitado en `localStorage`.
- [Flujo de uso](https://htmlpreview.github.io/?https://github.com/bradguillen15/ifbb-fitness-tracker/blob/main/.archify/workflow-flujo-20261214-095833/flujo.html) — cada atleta registra su sesión y, si ese día hay equipo, elige «Lo hice con».

En el repositorio: [arquitectura.html](.archify/architecture-app-20261214-095833/arquitectura.html) y [flujo.html](.archify/workflow-flujo-20261214-095833/flujo.html).

## Desarrollo local

Requisitos: Node 20+ y pnpm.

```bash
pnpm install
pnpm dev:local
```

`pnpm dev:local` crea (o reutiliza) `ifbb-local.db`, aplica las migraciones, siembra el catálogo y los usuarios demo, y arranca `next dev` contra esa base. No necesita credenciales de Turso ni de ningún servicio externo, y no toca la base en la nube.

Usuarios demo (contraseña `password`):

| Correo | Rol | Notas |
| --- | --- | --- |
| `admin@demo.local` | admin | Hombre, Oro |
| `atleta@demo.local` | competidor | Hombre, Plata, historial Bronce a Plata |
| `atleta2@demo.local` | competidor | Mujer, Bronce, pocas sesiones |

Sin iniciar sesión la app sigue funcionando como invitado (datos en `localStorage`).

### Equipos de demostración

`pnpm dev:local`, `pnpm db:seed` y `pnpm db:reset` también crean dos equipos con datos ficticios para probar cada rol sin armar nada a mano. Se siembran solo con estos scripts locales: las pruebas (unitarias y e2e) usan únicamente los usuarios de arriba. Además de los usuarios anteriores, todos con contraseña `password`:

| Correo | Nombre | Equipo Demo | Equipo de Atleta Dos |
| --- | --- | --- | --- |
| `atleta@demo.local` | Atleta Demo | Líder | Miembro |
| `atleta2@demo.local` | Atleta Dos | Miembro | Líder |
| `sublider@demo.local` | Sofía Sublíder | Sublíder | — |
| `miembro@demo.local` | Mateo Miembro | Miembro | — |
| `miembro2@demo.local` | Marta Miembro | Miembro | — |
| `invitado@demo.local` | Ivo Invitado | Invitación pendiente (la envió Sofía) | — |
| `exmiembro@demo.local` | Ernesto Exmiembro | Ya no es miembro, pero su asistencia sigue en el registro | — |

Qué probar con cada cuenta (en **Equipos**):

- **Líder** (`atleta@demo.local` en Equipo Demo): nombrar y quitar sublíderes, ceder el liderazgo, quitar a cualquiera, invitar, cancelar invitaciones y crear o borrar sesiones de equipo.
- **Sublíder** (`sublider@demo.local`): invita, cancela invitaciones, crea y borra sesiones de equipo y solo puede quitar a miembros; no ve los botones de líder, sublíder ni ceder el liderazgo.
- **Miembro** (`miembro@demo.local`): solo ve miembros, sesiones y el ranking del día; no gestiona nada y puede salir del equipo.
- **Invitado** (`invitado@demo.local`): acepta o rechaza la invitación; ve "Te invitó Sofía Sublíder", quien la envió de verdad.
- **Mismo usuario, dos roles**: `atleta@demo.local` es líder del Equipo Demo y miembro del Equipo de Atleta Dos; `atleta2@demo.local`, al revés.

Al abrir un equipo se ven primero las sesiones. El ranking es el de ese día y solo incluye a quien vinculó su sesión; no hay un ranking global del equipo. Cada miembro carga el entrenamiento en Registrar y elige el equipo en «Lo hice con».

El Equipo Demo tiene tres sesiones de equipo (noviembre y diciembre de 2026, una sin nombre) con personas de ambos sexos y de las tres categorías en la misma fecha, un empate en repeticiones (comparten lugar), una sesión incompleta (sin lugar en el ranking) y una persona que ya salió del equipo. Prueba los filtros de categoría y sexo en el ranking del día.

Para ver a dos personas a la vez, abre una ventana privada (o un perfil de navegador distinto) por cada usuario: la sesión vive en cookies, así que en la misma ventana solo cabe una.

Si en la demo cambias roles, quitas miembros o borras sesiones, volver a ejecutar `pnpm db:seed` no deshace nada: un equipo solo se vuelve a crear si borraste el equipo entero. Para empezar de cero, usa `pnpm db:reset` (borra `ifbb-local.db` y vuelve a sembrar todo). Cada vez que se siembra se vacían los contadores de límite de intentos locales, para que cambiar de usuario seguido no te bloquee.

### Scripts de base de datos

| Script | Qué hace |
| --- | --- |
| `pnpm db:generate` | Genera una migración SQL en `drizzle/` a partir de `src/db/schema.ts`. |
| `pnpm db:migrate` | Aplica las migraciones a la base de `TURSO_DATABASE_URL`. |
| `pnpm db:seed` | Migra y siembra la base local, con los equipos de demostración (idempotente). Solo acepta URLs `file:`. |
| `pnpm db:catalog` | Inserta solo el catálogo en la base de `TURSO_DATABASE_URL` (local o Turso). |
| `pnpm db:reset` | Borra `ifbb-local.db` (y `-wal`/`-shm`), migra y siembra de nuevo. |

El seed se niega a ejecutarse si `TURSO_DATABASE_URL` no empieza con `file:`: nunca siembra Turso.

### Variables de entorno

Copia estas variables a `.env.local` (los archivos `.env*` están ignorados por git; nunca subas valores reales).

```bash
# Destino de los datos: local o Turso
TURSO_DATABASE_URL=            # file:./ifbb-local.db  |  libsql://<base>.turso.io
TURSO_AUTH_TOKEN=              # solo con libsql://
AUTH_SECRET=                   # openssl rand -base64 32
# BCRYPT_ROUNDS=10             # opcional
# Opcional: inicio de sesión con Google (el botón solo aparece si ambas están definidas)
# AUTH_GOOGLE_ID=
# AUTH_GOOGLE_SECRET=
# Producción: URL pública canónica de la app (ver abajo)
# AUTH_URL=https://tu-dominio.com
```

- En desarrollo, si `TURSO_DATABASE_URL` no está definida se usa `file:./ifbb-local.db`. En producción es obligatoria y la app falla con un error claro si falta.
- `AUTH_SECRET` es obligatorio. Solo `pnpm dev:local` usa un secreto de desarrollo cuando `NODE_ENV=development` y la URL es `file:`.
- Google: crea un cliente OAuth ("Aplicación web") en Google Cloud Console y registra el URI de redirección `<origen>/api/auth/callback/google` (por ejemplo `http://localhost:3000/api/auth/callback/google`). Si el correo de Google ya tiene cuenta, se vincula a ella; los correos no verificados se rechazan.
- `AUTH_URL`: en producción debe definirse con la URL pública de la app. Auth.js la usa para construir las URLs de callback y redirección e ignora la cabecera `Host` de la petición; sin ella, con `trustHost` activo, esas URLs dependen del `Host` recibido. `trustHost` se mantiene porque plataformas como Vercel lo requieren.
- Límite de intentos: inicio de sesión (5 fallos/15 min por correo, 20/15 min por IP) y registro (5/hora por IP), guardados en la tabla `rate_limits`. La IP sale de `x-forwarded-for`/`x-real-ip`, fiable solo detrás de un proxy que la fije.
- Al iniciar sesión con Google en una cuenta creada con contraseña, esa contraseña se elimina (el registro no verifica el correo); desde entonces solo entra con Google.
- El build (`pnpm build`) no necesita ninguna de estas variables.

## Modo Turso

Con la misma base de código, solo cambia el entorno:

```bash
export TURSO_DATABASE_URL=libsql://<tu-base>.turso.io
export TURSO_AUTH_TOKEN=<token>
export AUTH_SECRET=$(openssl rand -base64 32)
pnpm db:migrate        # aplica el esquema a Turso
pnpm db:catalog        # solo la primera vez: carga el catálogo
pnpm build && pnpm start
```

`pnpm db:catalog` inserta categorías y ejercicios si faltan; no crea usuarios ni sesiones y es seguro repetirlo.

La semilla de demostración (`db:seed`) es solo local.

## Pruebas

| Comando | Qué ejecuta |
| --- | --- |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | TypeScript |
| `pnpm test` | Pruebas unitarias (Vitest, sin e2e) |
| `pnpm test:e2e` | Playwright contra una base `file:./temp-e2e.db` desechable |

Primera vez con e2e: `pnpm exec playwright install chromium`. Las pruebas e2e crean `temp-e2e.db`, la migran y la siembran con hashes de coste bajo, y la borran al terminar. Nunca leen ni escriben la base en la nube.

Hook `pre-push` (`.githooks/pre-push`): antes de cada `git push` corre `pnpm test` y `pnpm test:e2e`. `pnpm install` lo activa (el script `prepare` apunta `core.hooksPath` a `.githooks`). En una emergencia se salta con `git push --no-verify`; el CD igual corre los e2e antes de desplegar.

## CI/CD

- **CI** (`.github/workflows/ci.yml`): lint, pruebas unitarias, build y typecheck en cada pull request.
- **CD** (`.github/workflows/cd.yml`): en cada push a `main` ejecuta CI, luego las pruebas e2e y, si todo pasa, migra Turso y despliega en Vercel.

### Despliegue

El despliegue está apagado hasta que la variable de repositorio `DEPLOY_ENABLED` valga `true` en GitHub. `./scripts/setup-production.sh` configura todas estas claves y lo enciende:

| Dónde | Valores |
| --- | --- |
| GitHub, secretos de Actions | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` |
| Vercel, entorno Production | `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `AUTH_URL` |
