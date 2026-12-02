# BRD: App de seguimiento IFBB Fitness Challenge

Dec 1, 2026 · @Brad Guillen

## Resumen y objetivo

Una app web para que atletas del IFBB Fitness Challenge registren sus sesiones del circuito de 6 estaciones y vean con una gráfica si sus repeticiones suben o bajan, por categoría o con todas juntas (nivel Bronce, Plata u Oro).

Objetivos del negocio:

- Dar al atleta una forma simple de medir su progreso entre competencias, sesión a sesión.
- Mostrar en un vistazo la tendencia de repeticiones totales y el detalle por ejercicio.
- Construir una base de usuarios con datos de perfil (edad, estatura, peso) que permita, en una fase futura, promedios y comparaciones.

**Costo cero.** La app es 100% gratis para el usuario, sin pagos ni anuncios, y debe operar dentro de los planes gratuitos de Vercel (Hobby) y Turso.

## Contexto: cómo funciona la competencia

El Fitness Challenge de la IFBB es un circuito de 6 estaciones de fuerza: en cada una el atleta hace el máximo de repeticiones válidas en 2 minutos ([sistema de competencia](https://ifbbfitnesschallenge.com/competition-system)).

- 2 minutos de trabajo + 2 minutos de cambio y descanso por estación, 24 minutos en total.
- Se puede pausar y retomar dentro de los 2 minutos.
- Puntaje individual = suma de repeticiones de las 6 estaciones.
- Desempate: gana quien tenga más repeticiones en el último ejercicio (Burpee & Devil Press en Oro, Snatch en Plata, Swing en Bronce).
- También hay modalidad en parejas (hombres, mujeres o mixta) y equipos de 6; el MVP cubre solo la individual.

## Categorías: ejercicios y pesos

Cada categoría tiene 6 ejercicios propios, en orden fijo, y algunos llevan peso distinto para hombre y mujer. La app debe precargar este catálogo; el usuario no lo escribe.

**Oro** ([fuente](https://ifbbfitnesschallenge.com/gold-level))

| # | Ejercicio | Peso hombre | Peso mujer |
| --- | --- | --- | --- |
| 1 | Chin ups (prono, estricto) | Corporal | Corporal |
| 2 | Kettlebell squat and pull | 32 kg | 24 kg |
| 3 | Dips (pies al frente) | Corporal | Corporal |
| 4 | Walking lunges con barra | 50 kg | 30 kg |
| 5 | Toes to bar | Corporal | Corporal |
| 6 | Burpees & devil press (mancuernas) | 15 kg | 10 kg |

**Plata** ([fuente](https://ifbbfitnesschallenge.com/silver-level))

| # | Ejercicio | Peso hombre | Peso mujer |
| --- | --- | --- | --- |
| 1 | Pull ups acostado | Corporal | Corporal |
| 2 | Jefferson squat | 60 kg | 40 kg |
| 3 | Dips en banco | Corporal | Corporal |
| 4 | Lunges estáticos con mancuernas | 15 kg | 10 kg |
| 5 | Sit ups con disco en el pecho | 10 kg | 10 kg |
| 6 | Snatch con kettlebell | 12 kg | 8 kg |

**Bronce** ([fuente](https://ifbbfitnesschallenge.com/bronze-level))

| # | Ejercicio | Peso hombre | Peso mujer |
| --- | --- | --- | --- |
| 1 | Chin ups supino (talones en el piso) | Corporal | Corporal |
| 2 | Kettlebell squat | 32 kg | 24 kg |
| 3 | Push ups (codos abiertos) | Corporal | Corporal |
| 4 | Lunges hacia atrás con mancuerna | 12.5 kg | 7.5 kg |
| 5 | Sit ups | Corporal | Corporal |
| 6 | Kettlebell swing completo | 12 kg | 8 kg |

Los pesos se guardan como datos de configuración, no en el código, y un administrador los actualiza desde la app si la IFBB cambia el reglamento.

## Usuarios y perfil

Los usuarios son prioridad: cada atleta tiene su cuenta y solo ve sus propios datos en el MVP.

**Roles.** La app tiene dos roles, suficientes para el MVP:

| Rol | Quién es | Qué puede hacer |
| --- | --- | --- |
| Competidor | Cada atleta registrado (rol por defecto) | Gestionar su perfil, registrar sus sesiones y ver sus gráficas |
| Administrador | Quien mantiene la app | Todo lo del competidor, más editar categorías, ejercicios y pesos, y asignar el rol de administrador |

**Modo sin cuenta.** Una persona puede usar la app sin registrarse. Sus sesiones se guardan en el navegador (localStorage). Si luego crea una cuenta, la app ofrece subir esos datos a su cuenta. El catálogo de ejercicios siempre viene del servidor, así los cambios del administrador también le llegan.

Riesgo: si la persona borra los datos del navegador sin crear una cuenta, pierde su historial. La app lo advierte y sugiere crear una cuenta para no perderlo.

| Campo | Obligatorio | Para qué sirve |
| --- | --- | --- |
| Nombre | Sí | Identificar al atleta |
| Usuario (username) | Sí | Inicio de sesión y perfil público futuro |
| Correo y contraseña | Sí | Autenticación y recuperación de cuenta (con Google no se pide contraseña) |
| Sexo | Sí | Define los pesos de cada ejercicio |
| Categoría principal | Sí | Nivel con el que abre la app (se puede cambiar) |
| Edad o fecha de nacimiento | No | Promedios por grupo de edad (futuro) |
| Estatura (cm) | No | Contexto para promedios (futuro) |
| Peso corporal (kg) | No | Relacionar repeticiones con peso corporal |

**Peso corporal con historial.** El peso se guarda con fecha, no como un solo valor. La app recuerda actualizarlo una vez al mes, el usuario puede cambiarlo cuando quiera y, si no lo actualiza, se usa el último registrado. Cada sesión queda ligada al peso vigente ese día.

## Requerimientos funcionales

El centro de la app es el home con una gráfica general de repeticiones totales, que se ve por categoría o con todas juntas, con selectores para bajar al detalle por ejercicio.

**Cuentas y perfil**

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-01 | Registro, inicio y cierre de sesión con correo y contraseña o con Google | Alta |
| RF-02 | Recuperar contraseña por correo | Alta |
| RF-03 | Editar perfil (campos de la sección Usuarios) | Alta |
| RF-04 | Registrar peso corporal con fecha y ver su historial | Media |
| RF-05 | Recordatorio mensual para actualizar el peso | Baja |

**Registro de sesiones**

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-06 | Crear una sesión eligiendo fecha y categoría (Bronce, Plata, Oro) | Alta |
| RF-07 | La app muestra los 6 ejercicios de esa categoría en orden, con el peso que corresponde al sexo del usuario | Alta |
| RF-08 | Ingresar las repeticiones de cada estación; la app calcula el total | Alta |
| RF-09 | Temporizador opcional de 2 min trabajo + 2 min descanso por estación | Media |
| RF-10 | Marcar la sesión como entrenamiento o competencia, y agregar notas | Media |
| RF-11 | Editar o borrar una sesión | Alta |
| RF-12 | Guardar sesiones incompletas (no todas las estaciones) sin contarlas en el total comparativo | Baja |

**Home y gráficas**

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-13 | Home con una gráfica general: repeticiones totales por sesión a lo largo del tiempo. Al pasar el mouse o tocar un punto se ve la fecha, la categoría y las repeticiones de esa sesión | Alta |
| RF-14 | Selector de categoría en el home: Bronce, Plata, Oro o Todas. Con Todas, la gráfica junta todas las sesiones y cada punto lleva el color de su categoría (Bronce anaranjado, Plata gris plateado, Oro amarillo), así una baja de repeticiones por subir de nivel se entiende | Alta |
| RF-15 | Selector de rango de tiempo: todo el historial, 1 año, 6 meses, 3 meses (por defecto) y 1 mes; aplica a todas las gráficas | Alta |
| RF-16 | Selector de ejercicio: muestra en el home una segunda gráfica con las repeticiones de ese ejercicio por sesión, con el mismo detalle al pasar el mouse | Alta |
| RF-17 | Indicador de cambio frente a la sesión anterior (sube, baja o igual) en el total y por ejercicio | Media |
| RF-18 | Mejor marca personal por categoría y por ejercicio | Media |
| RF-19 | Historial de sesiones: lista de la más reciente a la más vieja, filtrable por categoría y fecha; al abrir una sesión se ven sus 6 ejercicios, repeticiones y notas | Media |

La navegación es un menú lateral con Inicio, Registrar sesión, Historial, Perfil. En pantallas de escritorio (1024 px o más) el menú es una barra lateral fija; en pantallas menores es un panel que se abre con un botón. El rango de tiempo se elige en un menú desplegable, y las gráficas muestran la escala de repeticiones a la izquierda.

**Administración**

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-20 | Panel de administración visible solo para el rol administrador | Alta |
| RF-21 | Crear, editar, reordenar y desactivar ejercicios de cada categoría, con su peso para hombre y para mujer, sin cambios de código | Alta |
| RF-22 | Cambiar el ejercicio de desempate de una categoría | Media |
| RF-23 | Asignar o quitar el rol de administrador a un usuario | Media |

Un cambio en el catálogo aplica a sesiones nuevas. Las sesiones ya registradas conservan el ejercicio y el peso con que se hicieron, para que el historial y las gráficas no se alteren.

**Modo sin cuenta y datos**

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-24 | Usar la app sin cuenta, guardando sesiones y perfil en localStorage | Alta |
| RF-25 | Movido a una fase futura: importación asistida por IA desde distintos formatos (hojas de cálculo, notas, fotos) | Fase 2 |
| RF-26 | Al crear una cuenta, ofrecer subir los datos guardados en el navegador | Media |
| RF-27 | Aviso de que los datos viven solo en ese navegador | Media |

## Requerimientos no funcionales

| ID | Requerimiento |
| --- | --- |
| RNF-01 | Web responsive, sin app nativa, pensada primero para el teléfono: registrar una sesión completa en menos de 1 minuto desde el teléfono, en el gimnasio |
| RNF-02 | Home y gráficas cargan en menos de 2 segundos con un año de sesiones |
| RNF-03 | Contraseñas con hash, sesiones seguras, cada usuario ve solo sus datos |
| RNF-04 | Los datos de perfil opcionales (edad, estatura, peso) son privados por defecto |
| RNF-05 | Interfaz en español, con unidades en kg y cm |
| RNF-06 | Catálogo de ejercicios y pesos editable por un administrador desde la app, sin cambios de código ni despliegues |
| RNF-07 | Accesible: contraste suficiente y gráficas legibles en pantalla pequeña |

## Stack técnico propuesto

Next.js con Turso como base de datos, desplegado en Vercel.

| Capa | Tecnología | Nota |
| --- | --- | --- |
| Frontend y backend | Next.js (App Router, TypeScript) | Server Actions o rutas API para sesiones y administración |
| Base de datos | Turso (libSQL) | Cliente HTTP, funciona bien con funciones serverless de Vercel |
| ORM | Drizzle | Esquema tipado y migraciones; buen soporte para Turso |
| Autenticación | Auth.js o Better Auth | Proveedores de Google y de correo y contraseña; rol guardado en el usuario |
| Gráficas | Recharts o similar | Línea por sesión, colores por categoría |
| Hosting | Vercel | Despliegues desde Git y previews por rama |

## Diseño de la interfaz

El diseño aprobado es la opción A, tema oscuro y pensado primero para el teléfono (390 px de ancho). Las tres pantallas interactivas están en el canvas [Fitness Challenge Tracker: diseño](https://claude.ai/artifact/DcmSGKeGJfXadEa8D7nMVn); los datos que muestran son de ejemplo.

**Tokens de color**

| Token | Valor | Uso |
| --- | --- | --- |
| bg | #0F1115 | Fondo de página y de campos |
| surface | #1A1D23 | Tarjetas, campos sobre tarjeta |
| surface-menu | #15181D | Panel del menú lateral |
| border | #2A2F38 | Bordes, líneas de la gráfica, opción activa del menú |
| text | #F3F4F6 | Texto principal |
| text-muted | #A1A7B0 | Etiquetas, ejes, texto secundario |
| bronce | #C8742B | Categoría Bronce (texto sobre fondo oscuro: #E8955A) |
| plata | #9AA3AD | Categoría Plata |
| oro / acento | #E2B33C | Categoría Oro, botón principal, enlaces |
| positivo | #6FD39A | Subidas de repeticiones |
| negativo | #F08A7E | Bajadas de repeticiones, borrar |

**Tipografía y forma**

- Títulos y números grandes: Space Grotesk 700. Texto: Inter 400, 500 y 600.
- Tamaños: título de pantalla 24 px, total 30 px, texto 14 px, etiquetas 12 px.
- Radios: tarjetas 16 px, campos y botones 10 a 12 px, píldoras de categoría 20 px. Padding de página 24 px arriba y abajo, 20 px a los lados; separación entre bloques 16 px.
- Áreas táctiles de al menos 44 px.

**Pantallas**

| Pantalla | Contenido | Comportamiento |
| --- | --- | --- |
| Home | Botón de menú y título "Tu progreso"; aviso de modo sin cuenta con Crear cuenta; píldoras Todas, Bronce, Plata, Oro; tarjeta de gráfica general con total de la última sesión, cambio contra la anterior y desplegable de rango; tarjeta de ejercicio con desplegable, gráfica y tres datos (última, cambio, mejor); botón "+ Registrar sesión" | Rango por defecto: últimos 3 meses. Con Todas, la línea cambia de color por categoría y un tramo punteado une los cambios de nivel. Al pasar el mouse o tocar un punto aparece una etiqueta con repeticiones, categoría y fecha. Escala de repeticiones a la izquierda con 3 marcas y conteo de sesiones bajo la gráfica |
| Registrar sesión | Fecha, tipo (entrenamiento o competencia), categoría en píldoras, aviso del sexo usado para los pesos, 6 filas de ejercicio (número, nombre, peso, botones − y + y campo numérico), total, notas, botones Cancelar y Guardar | Al cambiar de categoría se cargan sus 6 ejercicios y las repeticiones vuelven a 0. El total se calcula solo |
| Historial | Botón de menú y título; píldoras de categoría; texto con la cantidad de sesiones; lista de tarjetas con color de categoría, fecha, tipo, total y cambio | Orden de la más reciente a la más vieja. Al tocar una tarjeta se despliega el detalle de los 6 ejercicios con Editar y Borrar |
| Menú lateral | Panel de 280 px desde la izquierda con Inicio, Registrar sesión, Historial, Perfil y Crear cuenta; fondo oscurecido al lado | En móvil se abre con el botón ☰ y se cierra tocando el fondo; en escritorio es una barra fija sin botón. La opción actual se marca con fondo #2A2F38 |

Pendiente de diseñar: Perfil, inicio de sesión y registro, y el panel de administrador.

## Modelo de datos

Seis entidades cubren el MVP; la categoría vive en cada sesión, así todo se puede filtrar por nivel.

| Entidad | Campos principales | Relación |
| --- | --- | --- |
| Usuario | id, nombre, username, rol (competidor o administrador), correo, hash de contraseña, sexo, categoría principal, fecha de nacimiento, estatura\_cm | Tiene muchas sesiones y registros de peso |
| RegistroPeso | id, usuario\_id, peso\_kg, fecha | Pertenece a un usuario |
| Categoría | id, nombre (Bronce, Plata, Oro), ejercicio de desempate | Tiene 6 ejercicios |
| Ejercicio | id, categoría\_id, orden (1 a 6), nombre, peso\_hombre\_kg, peso\_mujer\_kg | Pertenece a una categoría |
| Sesión | id, usuario\_id, categoría\_id, fecha, tipo (entrenamiento o competencia), peso\_corporal\_kg, total\_reps, notas | Tiene 6 resultados |
| ResultadoEstación | id, sesión\_id, ejercicio\_id, repeticiones | Pertenece a una sesión |

La sesión guarda una copia del peso corporal vigente y del total, para que las gráficas no cambien si luego se edita el perfil y para consultas rápidas.

## Alcance: MVP y fases futuras

El MVP cubre lo individual: cuentas con dos roles, registro de sesiones, administración del catálogo y el home con gráficas por categoría.

| Fase | Incluye |
| --- | --- |
| MVP | RF-01 a RF-27 (excepto RF-25), roles competidor y administrador, solo modalidad individual, modo sin cuenta |
| Fase 2 | Promedios por peso corporal, edad y sexo; repeticiones por kg de peso corporal; importación asistida por IA desde distintos formatos (hojas de cálculo, notas, fotos), RF-25 |
| Fase 3 | Modalidad en parejas y equipos de 6; ranking entre usuarios, solo si se cargan datos de competencias; perfiles públicos opcionales |
| Fase 4 | Categorías Speed Fit y niños; descarga de datos a CSV o PDF |

Fuera del MVP: pagos, integración con wearables y uso por jueces durante competencias oficiales.

## Métricas, supuestos y decisiones

**Métricas de éxito**

- Usuarios que registran al menos 2 sesiones al mes.
- Tiempo promedio para registrar una sesión por debajo de 1 minuto.
- Usuarios activos a los 3 meses del registro.

**Supuestos**

- Los ejercicios y pesos son los publicados por la IFBB en su sitio oficial a la fecha de este documento.
- El atleta registra sus repeticiones a mano; no hay conteo automático.
- Una sesión corresponde a una sola categoría.

**Decisiones tomadas**

- Un atleta puede registrar sesiones en varias categorías (por ejemplo, pasar de Bronce a Plata) y verlas por separado o juntas, con un color por categoría.
- Plataforma: web responsive; no se necesita app nativa.
- Ranking: fuera del MVP; se evaluará si en el futuro se cargan datos de competencias.
- Uso: por ahora, entrenamiento; competencias en una fase futura.

## Fuentes

- [IFBB Fitness Challenge](https://ifbbfitnesschallenge.com/)
- [Sistema de competencia](https://ifbbfitnesschallenge.com/competition-system)
- [Nivel Oro](https://ifbbfitnesschallenge.com/gold-level), [Nivel Plata](https://ifbbfitnesschallenge.com/silver-level), [Nivel Bronce](https://ifbbfitnesschallenge.com/bronze-level)
