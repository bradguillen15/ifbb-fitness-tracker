<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Guía del agente

Next.js 16, React 19, Auth.js, Drizzle y libSQL. El paquete es pnpm. El idioma de la UI y de estos docs es español; los identificadores de código quedan en inglés.

## Antes de tocar código

1. Lee la guía de Next en `node_modules/next/dist/docs/` antes de usar una API de Next. El bloque de arriba no se borra.
2. Instala y ejecuta con pnpm. No uses npm ni yarn.
3. TypeScript estricto. Tipa lo que no se infiera. No uses `any`.
4. Cambia solo lo que pidieron. No reformatees al pasar.
5. No hagas commit ni push salvo que te lo pidan.
6. Si cambias un texto, actualiza `src/i18n/es.ts` y `src/i18n/en.ts`. `Dictionary` es `typeof es`, así que `en` tiene que tener las mismas claves.

## Dónde vive cada cosa

| Capa | Ruta | Qué hace |
| --- | --- | --- |
| Dominio | `src/domain/` | Reglas puras: sesión, ranking, país, vínculo por fecha. Sin base de datos ni UI. |
| Persistencia | `src/data/` | `Repository`. Invitado: `localStorage`. Cuenta: Server Actions. La pantalla no elige. |
| Acciones | `src/server/actions/` | Comprueban la sesión de Auth.js y llaman al repositorio. |
| Repositorios | `src/server/data/` | Escriben con Drizzle. El id del usuario sale de la sesión, no del body. |
| Esquema | `src/db/schema.ts`, `drizzle/` | Tablas y migraciones. |
| UI | `src/components/`, `src/app/` | Pantallas. El equipo abre en Sesiones. |

## SOLID, KISS y DRY

Aplícalos como ya está hecho el código, no como capas nuevas.

| Principio | En este repo |
| --- | --- |
| Una responsabilidad | Una función de dominio decide una regla. La acción autentica. El repositorio persiste. La pantalla dibuja. |
| Abierto a extensión | Otro país es una fila en `countries` y un `country_code` en usuarios o equipos nuevos. No reescribas sesiones para eso. |
| Misma interfaz | `Repository` tiene dos implementaciones. La UI llama `load` y `upsertSession` en las dos. |
| Depende de la abstracción | Las pantallas no importan libSQL. El id del usuario lo pone el servidor. |
| KISS | No hay selector de país: el default es `CR`. No añadas una abstracción para un solo llamador. |
| DRY | La regla vive en `src/domain/` y la reutilizan la UI, el repositorio y las pruebas. No la copies en el componente. |

La sesión guarda el nombre y el peso de cada estación. Un cambio del catálogo no reescribe el historial.

## Decisiones de producto

- El ranking de un equipo es el del día de esa sesión de equipo (`rankAttendees`). Solo asistentes. No hay ranking global en la UI.
- Cada miembro registra el entrenamiento en Registrar. «Lo hice con» asocia por fecha. Si el vínculo falla, la sesión ya guardada se queda.
- Usuarios y equipos guardan `country_code` (`DEFAULT_COUNTRY_CODE` = `CR`). Sesiones, pesos y miembros no lo repiten.
- El catálogo Bronce, Plata y Oro es compartido.
- En e2e, la ficha del equipo abre en Sesiones. El panel de miembros no está montado hasta abrir esa pestaña.

## Verificación

| Comando | Qué cubre |
| --- | --- |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | TypeScript |
| `pnpm test` | Vitest |
| `pnpm test:e2e` | Playwright, base `file:` desechable |

El hook `pre-push` corre `pnpm test` y `pnpm test:e2e`. Una migración nueva sale de `pnpm db:generate`. Si la clave foránea necesita una fila (como Costa Rica), ese `INSERT` va en el SQL antes del `ALTER`.

## Diagramas

- [Arquitectura](https://htmlpreview.github.io/?https://github.com/bradguillen15/ifbb-fitness-tracker/blob/main/.archify/architecture-app-20261214-095833/arquitectura.html)
- [Flujo de uso](https://htmlpreview.github.io/?https://github.com/bradguillen15/ifbb-fitness-tracker/blob/main/.archify/workflow-flujo-20261214-095833/flujo.html)

Los HTML están en `.archify/`. GitHub no los ejecuta; esos enlaces los muestran dibujados.
