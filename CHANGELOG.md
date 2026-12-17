# Changelog — MIRATEA by Solutech

All notable changes to the **MIRATEA** project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
## [1.10.0] - 2026-12-17 (Human Voice Release)

### Changed
- **Guía de voz** (`docs/GUIA_DE_VOZ.md`): español de España, frases cortas, hechos en vez de adjetivos, neutro en género con el niño, sin jerga y una exclamación como mucho. El Brand Book apunta a ella.
- **Lumi**: banco de frases reescrito (`DialogueBank.ts`), recuerdos, bienvenidas a cada mundo, respuestas del chat sin IA y mensajes de insignias. Lumi ya no dice frases que crean dependencia ("no me voy nunca", "no hay otro sitio donde prefiera estar") y, ante emociones difíciles, a veces invita a hablar con alguien de casa.
- **Chat con IA** (Edge Function `companion-chat`, desplegada): nuevas reglas de estilo y de seguridad. Si el niño cuenta que alguien le hace daño o que quiere hacerse daño, Lumi le anima con calma a contárselo a un adulto de confianza.
- Pantallas del niño (inicio, rutinas, objetivos, cómo estoy, ajustes, premios, armario, rincón de calma, buzón, celebraciones) y panel de padres (premios, familia, plan) con textos más naturales y errores sin mensajes técnicos.
- Landing y registro: fuera "Premium", "desintegración" y "middleware".
- **Centro de ayuda** reescrito entero y corregido: describía mundos que no existen ("La Galaxia de Cristal"), "factores desencadenantes" en el registro emocional y exportaciones CSV que no hay. Ahora explica lo que la app hace de verdad.
- Onboarding, guía de primeros pasos, inicio de sesión, ficha de cada hijo y sección Familia (invitaciones, PIN, plan) con textos más claros. Los errores ya no muestran mensajes técnicos.
- Modo Demo: la madre se llama "Mamá" en vez de "Parent".
- Medición de tráfico: las visitas de miratea.es van ahora al proyecto PostHog propio de MIRATEA (266719), con modo sin cookies activado y el dominio autorizado.
- Supabase: longitud mínima de contraseña en el servidor subida a 8 caracteres (igual que en la app) y secretos de IA (`GROQ_API_KEY`, `GEMINI_API_KEY`) configurados.

### Fixed
- La IA de respaldo (Gemini) llamaba a `gemini-2.0-flash`, que Google ya ha retirado. Ahora usa `gemini-3.5-flash-lite` (configurable con el secreto `GEMINI_MODEL`), sin los parámetros que ya no se admiten, y descarta las partes de razonamiento interno de la respuesta. Edge Functions `companion-chat` y `decompose` desplegadas.
- El saludo del chat quitaba las tildes de los rasgos de Lumi ("juguetn").
- En modo oscuro, los mensajes de Lumi casi no se leían (contraste 1,3:1): 13 componentes usaban tonos `stone-150/250/750/850` que no existían en la paleta. Se han añadido a `globals.css` (contraste 5,7:1).
- **MIRATEA es siempre clara.** Solo 9 componentes tenían variante oscura a medias y, con el sistema en modo oscuro, el cuento, el chat y las celebraciones salían como ventanas marrones sobre pantallas claras. Las clases `dark:` ya solo se activan con la clase `.dark` (que hoy no se usa).
- Cuento para dormir: decía «sintiéndose Animado/a» y habría dicho «del Montañas del Esfuerzo». Ahora la emoción se cuenta con una frase neutra («con muchas ganas», «con calma»…), el artículo de cada mundo es correcto y el texto es más sencillo y más grande.
- El chat mostraba la etapa de Lumi en inglés («ETAPA: RADIANT»). Ahora sale en español (Huevo, Brote, Flor, Brillo, Luz).
- Registro emocional: «Enojado/a» pasa a «Enfadado/a» (español de España).
- **Pedir premios desde la pantalla del niño:** al pulsar no aparecía ningún aviso (el mensaje existía pero ninguna pantalla lo mostraba), la lista de peticiones no se actualizaba y se podía pedir lo mismo muchas veces. Ahora el botón dice «Pedirlo», muestra «¡Pedido! Tu familia tiene que darle el visto bueno…», pasa a «Pedido ✓» y no deja repetir una petición pendiente.
- **Tocar a Lumi no sumaba vínculo:** la app intentaba escribir en `companion_interactions`, que solo admite lectura, y cada intento acababa en error. Las interacciones de rutinas, registros y objetivos ya las suman los triggers; tocar a Lumi usa ahora la función `record_free_interaction` (máximo 10 al día). Migración `20261217220402_companion_free_interaction.sql`, ya aplicada.

## [1.9.0] - 2026-12-17 (Family Challenges Release)

### Added
- **Retos en familia**: los padres crean un reto común (por ejemplo, dejar la casa lista para el fin de semana) con el número de aportaciones necesarias, las Sparks ✦ por aportación y un premio al terminar.
- Cualquier miembro de la familia aporta desde su pantalla con «He aportado algo», con una nota opcional. Los niños los ven encima de sus objetivos; los padres, en la nueva pestaña **Retos** del panel.
- Al completarse, cada niño de la familia recibe el premio compartido. Se ve el avance común y quién ha aportado, nunca un recuento por persona ni una clasificación.
- Límites: 5 retos en marcha por familia y 5 aportaciones por persona y reto al día (hora de Madrid).
- Migración `20261217121913_family_challenges.sql` (ya aplicada en producción): tablas `family_challenges` y `family_challenge_contributions` (solo lectura desde la API), funciones `create_family_challenge`, `archive_family_challenge` y `contribute_to_family_challenge`, y nueva fuente de Sparks `family_challenge`.
- Centro de ayuda: paso 5 de la sección de objetivos.

### Changed
- La barra inferior del panel de padres admite seis secciones en móviles pequeños.

## [1.8.0] - 2026-12-17 (Goal Follow-up & Co-creation Release)

### Added
- **Seguimiento de objetivos**: si un objetivo lleva 3 días sin avanzar, Lumi pregunta al niño cómo lo ve (lo hago hoy, me cuesta, quiero ayuda, mejor otro momento). Si le cuesta, le propone partir el paso en trocitos.
- **Cuánto queda**: el niño ve siempre los pasos y las Sparks ✦ que le faltan.
- **Ánimos de la familia**: los padres pueden mandar un mensaje corto que Lumi entrega al niño la próxima vez que entre.
- **Objetivos creados por el niño**: con ideas de Lumi o plantillas. Empiezan solos si suman pocas Sparks ✦ (límite que eligen los padres, 15 por defecto); si no, llegan como propuesta.
- **Propuestas de los padres**: opción «Que lo vea antes de empezar»; el niño acepta, cambia algo o dice «ahora no».
- Panel de objetivos para padres reorganizado: necesitan un empujón, propuestas, en marcha, en pausa y conseguidos.
- Migración `20261217120220_goal_followup.sql` (ya aplicada en producción).

### Security
- Un niño ya no puede subir las Sparks ✦ de sus propios pasos, añadir pasos a objetivos aprobados ni completar pasos de propuestas sin aprobar (trigger `guard_child_goal_writes`).

### Changed
- La detección de objetivos atascados usa el último paso completado en lugar de `updated_at`.
- Textos de objetivos más cercanos («Paso» en lugar de «Capítulo», «Ya lo he hecho ✓»); sección 6 del centro de ayuda reescrita.
- Se elimina un `GoalProposalModal` que se renderizaba dos veces en la pantalla de inicio.

## [1.7.0] - 2026-12-08 (Security Hardening & Parent PIN Release)

### Security
- **PIN parental real en producción**: en GitHub Pages no existen las rutas `/api/*`, y `ConfirmParentPinModal` daba por bueno cualquier PIN cuando la verificación fallaba. Ahora se verifica en la base de datos (`verify_parent_pin`, hash bcrypt, pausa de 15 minutos tras 5 intentos) y nunca se acepta un PIN que no se ha podido comprobar (salvo en el Modo Demo estático).
- **Perfiles protegidos**: un perfil ya no puede cambiar su propio rol, su familia ni su PIN desde el cliente (trigger `guard_profile_sensitive_columns`). Se elimina la política que permitía insertar perfiles directamente.
- **Funciones SECURITY DEFINER endurecidas** (`20261208001306_security_hardening_parent_pin.sql`):
  - `award_sparks`: solo padres de la misma familia; un niño solo puede gastar sus propias Sparks ✦.
  - `get_family_snapshot`: solo el propio usuario.
  - `create_family_with_parent` y `join_family_with_invite`: solo cuentas recién creadas, sin perfil y nunca en nombre de otra cuenta.
  - `process_offline_entry`: solo entradas propias.
  - `search_path` fijo en todas las funciones y EXECUTE retirado a `anon` salvo las necesarias antes de iniciar sesión.
- **Vistas**: `spark_balances` y `emotional_weekly_summary` respetan el RLS (`security_invoker`). La vista materializada de resúmenes emocionales era legible por cualquiera con la clave pública.

### Added
- **IA en producción sin servidor**: Edge Functions de Supabase `decompose` y `companion-chat` (`supabase/functions/`), desplegadas. Exigen sesión (`verify_jwt`), limitan el uso por usuario (tabla `public.ai_usage`, `20261208001735_ai_usage_rate_limit.sql`), anonimizan los datos del menor antes de llamar a Groq o Gemini y solo aceptan peticiones desde `miratea.es`. Las versiones anteriores de esas funciones no tenían autenticación ni anonimización y nunca se habían desplegado.
- **`callAi()`** (`src/lib/ai/aiGateway.ts`): punto único de llamada a la IA. Usa las Edge Functions en modo Supabase y las rutas `/api/*` en desarrollo local. Lo usan la creación y edición de metas, `decomposeAI`, el saludo de Lumi en `/home` y el chat con Lumi. Tests en `src/lib/ai/__tests__/aiGateway.test.ts`.
- **Medición de tráfico sin secretos**: `webTraffic.ts` incluye el token público de PostHog y solo lo usa en `miratea.es` (si el build trae `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, tiene prioridad). Test en `webTraffic.test.ts`.
- **Reglas para agentes**: `CLAUDE.md` y `AGENTS.md` documentan el despliegue estático, la seguridad en Supabase y las migraciones sincronizadas. Nuevas instrucciones del Project en `docs/PROJECT_INSTRUCTIONS.md`.

### Fixed
- **Proyecto antiguo `family_hub`** (en desuso) sin acceso desde la API (`20261208001453_disable_family_hub_api_access.sql`); los datos se conservan.
- **Tablas de validación comercial** (`20261207234758_restore_commercial_validation_tables.sql`): `analytics_events`, `early_family_leads` y `feedback_responses` no existían en producción porque `20260821` referenciaba la tabla `children`, que no existe. El formulario de la landing y el widget de opiniones fallaban sin avisar.
- **Consentimiento legal**: las columnas `consent_given` y `consent_timestamp` no existían; ahora se crean y `create_family_with_parent` registra el consentimiento en la misma transacción.
- **Regalo de Navidad 2026**: las 25 Sparks ✦ las entrega el servidor (`claim_seasonal_gift`, `source_type: seasonal_gift`) con importe, fechas y entrega única validados; nuevo método `ISparkAdapter.claimSeasonalGift`.
- **Cambio de PIN en Familia**: confirma la contraseña de la cuenta con Supabase Auth y guarda el PIN con `set_parent_pin`; muestra el error en lugar de simular éxito.

### Changed
- **Moneda unificada**: "Sparks ✦" en la celebración, el armario, el historial y los botones del panel parental, el check-in y el informe PDF (antes "Estrellas"). La etiqueta "Chispas de esfuerzo" pasa a "Destellos de esfuerzo".
- **Tono sin urgencia**: la landing deja de usar "🔥 ¡Solo quedan…!" y "% ocupado"; se suavizan los mensajes de insignias, Sparks insuficientes y metas diarias.
- `CACHE_NAME` actualizado a `miratea-v1.7.0` en `public/sw.js`.

### Notes
- Las migraciones `20261207234758` y `20261208001306` ya están aplicadas en producción (2026-12-08) y probadas con peticiones simuladas de padre, niño y visitante anónimo: 20 de 20 comprobaciones correctas, incluidas las Sparks ✦ por rutina mediante trigger.
- La web v1.6.0 publicada sigue funcionando con la base de datos nueva, salvo las Sparks del regalo de Navidad (que ahora entrega el servidor). Publicar la v1.7.0 activa el PIN real.

---

## [1.6.0] - 2026-12-07 (Beta Families & Web Traffic Analytics Release)

### Changed
- **Familias beta gratis de por vida (DEC-003)**: las 20 primeras familias son beta testers con MIRATEA completo a 0 € para siempre, como agradecimiento. Alineados la landing, `EARLY_FAMILY_OFFER.md`, `DECISIONS.md`, `EXPERIMENTS.md` y `PROJECT_CONTEXT.md` (se elimina el "precio fundador" de pago).
- **Eventos de uso dentro de la app**: `PostHogAnalyticsProvider` solo envía con opt-in explícito (`NEXT_PUBLIC_POSTHOG_PRODUCT_EVENTS=true`). La actividad de niños y padres no sale a terceros por defecto.
- `CACHE_NAME` actualizado a `miratea-v1.6.0` en `public/sw.js`.

### Added
- **Medición de tráfico web en páginas públicas (`webTraffic.ts`, `WebTrafficTracker.tsx`)** con `posthog-js` en PostHog EU, modo sin cookies, sin perfiles, sin autocaptura ni grabación. Registra visitas, origen (referrer y UTM), dispositivo y país aproximado solo en landing, registro, login, invitación, ayuda y páginas legales.
- **Despliegue**: `deploy.yml` inyecta `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST` y `NEXT_PUBLIC_SENTRY_DSN` (antes no se pasaban al build, por lo que PostHog y Sentry nunca enviaban datos en producción).
- **Legal**: nueva sección "Estadísticas de Visitas a la Web Pública" en `/privacy` y mención en `/cookies`.
- **Tests**: `webTraffic.test.ts` (rutas medidas y excluidas, limpieza de parámetros de URL).

### Fixed
- La redirección de `/` a `/landing` perdía los parámetros `utm_*`, lo que impedía saber qué visitas venían de Instagram.
- El plan anual mostraba 3,99 €/mes; 39,99 €/año equivalen a 3,33 €/mes.

---

## [1.5.0] - 2026-12-07 (Winter Season & Seasonal Gifts Release)

### Added
- **Tema navideño opcional (`src/components/seasonal/SeasonalAtmosphere.tsx`)**: aura invernal suave y nieve lenta en `/home` del 1 de diciembre al 6 de enero. La nieve queda quieta con "Menos Efectos y Animaciones" o `prefers-reduced-motion`, y la decoración se puede desactivar en Ajustes ("Decoración de Navidad").
- **Regalo de agradecimiento Navidad 2026 (`src/lib/seasonal/seasonalEvents.ts`, `src/hooks/useSeasonalGift.ts`)**: cada perfil infantil que abre MIRATEA durante la temporada recibe, una sola vez y sin condiciones:
  - Logro **Estrella de Invierno 2026** 🌟, visible en la nueva sección "Logros especiales" de Ajustes.
  - Piel exclusiva de Lumi **Aurora Invernal** ❄️ (azul de noche de invierno con copos de luz dibujados en `CompanionBlob`).
  - Accesorio exclusivo **Bufanda de Invierno** 🧣 para el avatar y el compañero.
  - **25 Sparks ✦** de regalo.
- **Tarjeta de regalo (`SeasonalGiftOverlay`)** con diseño sensorial cálido (`#FAF9F7`, `shadow-2xl`, botón Warm Bloom) y opción de ponerle la piel a Lumi en 1 clic.
- **Objetos exclusivos en el armario**: nuevo campo `exclusive` en `CustomizationItem`; no se venden y solo aparecen si ya se tienen (`getVisibleItems`), con la etiqueta "❄ Regalo de Navidad 2026".
- **Tests**: `src/lib/__tests__/seasonalEvents.test.ts` (ventana de temporada, entrega única, exclusividad, terminología Sparks).

### Fixed
- **Colisión de degradados en `CompanionBlob`**: los ids del degradado SVG incluyen ahora la piel, de modo que dos compañeros en la misma pantalla (armario, tarjeta de regalo) ya no muestran el color del otro.

### Changed
- `CACHE_NAME` actualizado a `miratea-v1.5.0` en `public/sw.js`.

### Notes
- Sin migraciones: los desbloqueos se guardan en `profile.unlocked_accessories` y los Sparks ✦ usan `ISparkAdapter.awardBonus`, compatible con Static y Supabase.

---

## [1.4.0] - 2026-09-12 (Stripe Subscriptions & Early Access 20-Families Live Counter Release)

### Added
- **Integración de Suscripciones Familiares con Stripe (`/api/stripe/*`)**:
  - `POST /api/stripe/checkout`: Creación de sesiones de checkout seguro en Stripe para planes de suscripción mensual (4,99 €/mes) y anual (39,99 €/año), con modo de simulación determinista para desarrollo y testing sin credenciales activas.
  - `POST /api/stripe/portal`: Generación de enlaces de acceso directo al Portal de Clientes de Stripe para gestión de facturación, actualización de métodos de pago y cancelación.
  - `POST /api/stripe/webhook`: Receptor y validador de webhooks asíncronos de Stripe (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_succeeded`) con actualización automática en Supabase.
  - Cliente e inicialización segura `src/lib/stripe/stripe.ts` y servicio de suscripciones `src/lib/subscriptions/subscriptionService.ts`.
- **Garantía Early Access Vitalicia & Contador Público en Tiempo Real**:
  - `GET /api/early-access/count`: Endpoint en tiempo real que consulta mediante RPC con `SECURITY DEFINER` (`get_family_count()`) las familias registradas contra el cupo inmutable de 20 familias Early Access a coste 0 € con todas las funcionalidades activas.
  - Contador visual en vivo integrado en la landing page (`src/app/landing/page.tsx`) con badge de plazas restantes y llamada a la acción contextualizada.
- **Flujo de Onboarding & Registro Formal de Familias (`/signup`)**:
  - Flujo legal en 2 pasos con verificación obligatoria de patria potestad/tutela legal, creación de cuenta familiar y asignación automática del plan (`early_access` si está dentro de las 20 plazas o `free` Core).
- **Gestión Parental de Suscripción en Dashboard (`/dashboard/family`)**:
  - Panel visual en la pestaña familiar que muestra el plan activo, estado de la suscripción, fecha de renovación y botón de acceso al portal de Stripe.
- **Base de Datos & Seguridad (`20260912_family_subscriptions.sql`)**:
  - Tabla `family_subscriptions` con enumerados `plan` y `status`, claves foráneas a `families` y políticas de Row Level Security (RLS) estrictas para consulta parental.
  - Función RPC segura `get_family_count()` para lectura pública sin comprometer datos personales.
- **Suite de Pruebas Unitarias de Suscripciones**:
  - Creado `src/lib/__tests__/subscriptions.test.ts` para verificar la lógica de elegibilidad Early Access, transición de estados de suscripción y cálculo de planes.
- **Gobernanza PWA**:
  - Actualizado `CACHE_NAME` a `miratea-v1.4.0` en `public/sw.js`.

### Fixed & Improved
- **Compatibilidad de Despliegue Estático en GitHub Pages (`STATIC_EXPORT`)**:
  - Sustituido `force-dynamic` por `force-static` en las rutas de Stripe y Early Access (`/api/early-access/count`, `/api/stripe/checkout`, `/api/stripe/portal`, `/api/stripe/webhook`), permitiendo la generación limpia y sin fallos del artefacto estático para GitHub Pages.
  - Refactorizado `/api/early-access/count` para utilizar directamente el cliente `@supabase/supabase-js` sin invocar `cookies()`, eliminando advertencias y bailouts de generación estática.
- **Calidad de Código y Cumplimiento ESLint**:
  - Resuelto error `react-hooks/set-state-in-effect` en `/signup` encapsulando la lectura de parámetros en `useSearchParams()` con Suspense boundary.
  - Eliminados todos los tipos `any` en los servicios de Stripe y suscripciones, alcanzando 0 errores y 0 warnings en ESLint.
- **Eliminación Total de Datos Simulados en el Contador de Familias Early Access**:
  - Fijado el valor base real en 0 familias y 20 plazas reales en `src/app/landing/page.tsx` y `src/app/api/early-access/count/route.ts`, eliminando completamente el número simulado preliminar de 7 familias.
  - Integrada consulta reactiva en vivo desde el navegador directamente contra Supabase (`get_family_count` RPC con fallback directo a `families`), sincronizando el contador público en tiempo real con la base de datos de producción.
- **Sincronización Bidireccional de Migraciones Supabase (`Supabase Preview CI`)**:
  - Resuelto fallo en el Check Run de la GitHub App de Supabase (`Remote migration versions not found in local migrations directory`) alineando las 6 migraciones del historial remoto de Supabase (`20260706181927`, `20260706181956`, `20260706182015`, `20260707220253`, `20260709165452`, `20260713140324`) con el directorio local `supabase/migrations/`.
  - Verificado el estado de sincronización con `supabase migration list`, eliminando discrepancias y asegurando ejecuciones verdes en GitHub Actions.

---

## [1.3.3] - 2026-09-10 (AI Step Decomposition & Reliability Fix Release)

### Fixed & Improved
- **Resolución de Agotamiento de Tokens y Validación JSON en Groq (`400 json_validate_failed`)**:
  - Incorporado el parámetro `reasoning_effort: 'low'` en `src/app/api/decompose/route.ts` para el modelo `openai/gpt-oss-20b` (y modelos de razonamiento compatibles), mitigando la explosión de miles de tokens de razonamiento interno oculto.
  - Incrementado `max_tokens` de 1.024 a 4.000 tokens en la ruta de descomposición, permitiendo la generación completa y sin truncamiento de hasta 21-30 micropasos detallados en formato JSON estructurado.
  - Comprobación y verificación de rendimiento: generación completa de 21 tareas completada con éxito en 1,4 segundos (tiempo de respuesta API < 400ms).
- **Protección contra Respuestas Vacías y Activación de Respaldo**:
  - Modificado `parseDecompositionResponse` en `src/lib/goals/MicrotaskEngine.ts` para retornar `null` cuando la lista de microtareas recibida sea vacía (`[]`), activando de forma determinista la función de respaldo `fallbackDecomposition`.
  - Blindadas las vistas de creación y edición (`src/app/dashboard/goals/new/page.tsx` y `src/app/dashboard/goals/edit/page.tsx`) verificando `result?.microtasks && result.microtasks.length > 0` antes de su asignación para evitar pantallas de revisión con 0 pasos.
- **Sincronización Asíncrona de `childId` en la Creación de Objetivos**:
  - Incorporado `useEffect` en `NewGoalPage` para sincronizar `childId` de forma reactiva en cuanto la lista de menores `children` termina de cargar desde `FamilyProvider`.
- **Estandarización de Prompt y Compatibilidad Multillm**:
  - Limpiada la sintaxis del esquema JSON en el prompt de descomposición eliminando caracteres de unión TypeScript (`|`), sustituyéndolos por JSON canónico estricto.
  - Actualizado el endpoint de reserva a `gemini-2.0-flash` y añadido soporte para `ANTHROPIC_API_KEY` (`claude-3-haiku-20240307`).
- **Canal de Instagram (@miratea.app) & Trilogía de Videos Google Omni / Veo**:
  - Lanzamiento y documentación del canal oficial de difusión educativa y familiar `@miratea.app` con enlace a `https://miratea.es`.
  - Documentación del plan audiovisual de 3 videos de presentación generados con Google Omni y Veo bajo estética sensorial `#FAF9F7` y principios sin punición (`commercial-validation/marketing/INSTAGRAM_STRATEGY.md`).
  - Incorporación del enlace a Instagram en el pie de página institucional (`src/components/ui/LegalFooter.tsx`).
- **Gobernanza PWA y Calidad**:
  - Actualizado `CACHE_NAME` a `miratea-v1.3.3` en `public/sw.js`.
  - Suite de tests unitarios e integración ampliada a 161/161 tests pasando (32 archivos).

---

## [1.3.2] - 2026-09-09 (Emotional Worlds Sensory Atmosphere & Accessibility Release)

### Changed & Improved
- **Preservación del Fondo Sensorial Cálido (`#FAF9F7`)**:
  - Eliminadas las variantes oscuras agresivas (`dark:from-*-950`, `dark:via-*-950`) en `src/components/worlds/worldThemes.ts` que se activaban de forma involuntaria cuando el sistema o navegador tenía activado el modo oscuro (`prefers-color-scheme: dark`), rompiendo la interfaz y la legibilidad.
  - El contenedor principal de `/home` mantiene de forma constante y serena el fondo cálido `#FAF9F7` (`bg-stone-50`) con contraste tipográfico AAA en el saludo, nombre del menor y textos de acompañamiento.
- **Nueva Capa de Atmósfera Ambiental (`WorldAtmosphere`)**:
  - Incorporado el componente modular `WorldAtmosphere.tsx` con un aura superior difusa y sutil (`auraGradient`) que tiñe delicadamente la zona del terrario sin sobrecargar.
  - Integradas partículas flotantes temáticas (burbujas en el Lago de la Calma, pétalos en el Valle de los Hábitos, hojas y luciérnagas en el Bosque de la Autonomía, chispas estelares en las Montañas del Esfuerzo y corazones en el Reino Social) con baja opacidad (25%-40%) y `pointer-events-none`.
  - Soporte de accesibilidad estricto: en modo "Menos Efectos y Animaciones" (`silentMode`) o con `prefers-reduced-motion`, todas las partículas y animaciones quedan desactivadas de inmediato.
- **Píldoras y Controles de Interfaz Pulidos**:
  - Rediseñado el botón selector de mundo y la tarjeta de progreso para garantizar tipografía nítida y contraste perfecto sobre el lienzo cálido.
  - Ajustados los botones de acción inferior ("Recuerdos", "Cuento", "Hablar") con colores pastel armónicos de alto contraste.
- **Gobernanza PWA**:
  - Actualizado `CACHE_NAME` a `miratea-v1.3.2` en `public/sw.js`.
  - Incremento de versión canónica a `1.3.2` en `package.json`.
- **Seguridad & Blindaje de Confidencialidad**:
  - Blindaje estricto en `.gitignore` bloqueando el directorio `/internal/`, formatos ofimáticos confidenciales (`*.docx`, `*.pptx`, `*.xlsx`), PDFs de trabajo fuera de activos web públicos y registros privados de validación comercial.
- **Higiene Git & Consistencia Multi-dispositivo**:
  - Des-rastreo y eliminación de binarios de caché Python (`.pyc`) y resolución limpia de marcadores de merge en `.gitignore` y `PROJECT_CONTEXT.md`.
  - Incorporación de `.gitattributes` para forzar normalización de saltos de línea LF y consistencia binaria multiplataforma entre ordenadores.
  - Exclusión sistemática de carpetas de configuración de IDE (`.vscode/`, `.idea/`).
- **Infraestructura CI/CD en GitHub Pages**:
  - Concesión explícita de permisos `id-token: write` y `pages: write` a nivel de job en `.github/workflows/deploy.yml` para garantizar la autorización OIDC en el despliegue automático de GitHub Pages.
- **Validación Regional e Institucional (Murcia)**:
  - Ejecución y archivado de la campaña de validación y outreach institucional a 20 asociaciones clave de neurodivergencia en la Región de Murcia (`commercial-validation/OUTREACH_ASOCIACIONES_MURCIA.md` y `commercial-validation/outreach_log.json`).
- **Canal de Instagram (@miratea.app) & Videos Google Omni / Veo**:
  - Lanzamiento del canal oficial de difusión educativa y familiar `@miratea.app` con enlace a `https://miratea.es`.
  - Documentación y archivado de la trilogía de videos de presentación generados con Google Omni y Veo, optimizados para Reels con estética sensorial `#FAF9F7` y principios sin punición (`commercial-validation/marketing/INSTAGRAM_STRATEGY.md`).
  - Incorporación del enlace a Instagram en el pie de página institucional (`src/components/ui/LegalFooter.tsx`).

---

## [1.3.1] - 2026-09-08 (Custom Domain & Production Architecture Release)

### Added
- **Dominio Propio Canónico (`miratea.es`)**:
  - Incorporación del archivo `public/CNAME` con `miratea.es` para persistencia nativa y automática en GitHub Pages durante el pipeline de despliegue (`output: 'export'`).
  - Verificación y enlace DNS con registros A/AAAA para el dominio raíz `miratea.es` y registro CNAME para `www.miratea.es` hacia `xaviaerox.github.io`.

### Changed & Maintained
- **Migración de `basePath` a la Raíz (`/`)**:
  - Actualizado `next.config.ts` para que `basePath` utilice por defecto la raíz (`''`), permitiendo URLs limpias (`/login`, `/dashboard`, `/ayuda`, `/home`) sin el prefijo `/miratea`.
  - Actualización de metadatos SEO y OpenGraph (`metadataBase: https://miratea.es`) y tarjetas sociales de Twitter en `src/app/layout.tsx`.
  - Adaptación de rutas de iconos y favicon en `src/app/layout.tsx` y `src/app/manifest.ts` (`start_url: '/'`, `scope: '/'`).
  - Registro de Service Worker unificado en `/sw.js` en `src/components/PwaUpdater.tsx`.
  - Actualización de `CACHE_NAME` a `miratea-v1.3.1` en `public/sw.js` con cacheo determinista de `icon.svg` y `manifest.webmanifest`.
  - Normalización de rutas de activos en `BrandLogos.tsx` y URLs de retorno en autenticación parental (`reset-pin` y `ConfirmParentPinModal`).
  - Incremento de versión canónica a `1.3.1` en `package.json`.

---

## [1.3.0] - 2026-09-05 (Family Guide & Knowledge Architecture Release)

### Added
- **Centro de Ayuda y Guía Completa de la A a la Z (`/ayuda`, `/guide`)**:
  - Nueva página pública y sensorial (`src/app/ayuda/page.tsx`) estructurada en 11 áreas temáticas: Filosofía neurodivergente sin punición, Registro parental paso a paso, Familias e invitación de hijos (códigos de 8 caracteres), El compañero Lumi inmutable, Rutinas visuales amables, Desintegrador de metas con IA y Zero-PII, Moneda Sparks ✦ y catálogo de premios, Rincón de Calma a 432Hz y Box Breathing 4-4-4-4, Seguridad con PIN parental de 4 dígitos, Accesibilidad adaptada (OpenDyslexic y Menos Efectos) y Preguntas Frecuentes.
  - Redirección automática transparente desde `/guide` y `/miratea/guide` a `/ayuda` en Next.js App Router (`src/app/guide/page.tsx`) y configuración `next.config.ts`.
- **Componentes Modulares de Ayuda (`src/components/help/`)**:
  - `GuideNav.tsx`: Selector de categorías interactivo con chips/píldoras y scroll accesible.
  - `GuideStepCard.tsx`: Tarjeta ilustrada de pasos secuenciales distinguiendo roles ("Acción del Adulto", "Acción del Menor", "En Familia").
  - `GuideFaq.tsx`: Acordeón interactivo de preguntas frecuentes filtrable por categoría.
- **Puntos de Integración del Icono y Enlaces de Ayuda**:
  - Cabecera del panel parental (`src/app/dashboard/layout.tsx`): Botón accesible con icono `HelpCircle` de Lucide y enlace directo a la guía.
  - Pantalla de Familia (`src/app/dashboard/family/page.tsx`): Banner didáctico explicando cómo generar códigos para hijos e invitaciones.
  - Pestaña de Ajustes (`Tab 5 / profile` en `src/app/home/page.tsx`): Tarjeta destacada "Guía de MIRATEA (de la A a la Z)".
  - Cabecera de Landing (`src/app/landing/page.tsx`): Enlace "Guía para Familias".
  - Formularios de Autenticación (`/login`, `/signup`, `/join`): Enlaces de orientación contextual para nuevos tutores.
  - Pie de página legal (`src/components/ui/LegalFooter.tsx`): Enlace unificado a la Guía para Familias.
- **Suite de Pruebas Unitarias (`src/app/ayuda/__tests__/ayudaLogic.test.ts`)**:
  - 6 tests unitarios verificando la presencia de categorías, cumplimiento inmutable de denominación Sparks (0 menciones a "chispas"), filosofía sin punición, código de 8 caracteres y política Zero-PII (total suite: 155/155 tests pasando).

### Changed & Maintained
- **Versionado SemVer & Caché PWA**: Incremento de versión canónica a `1.3.0` en `package.json` y actualización de `CACHE_NAME` a `miratea-v1.3.0` en `public/sw.js`.

---

## [1.2.0] - 2026-09-05 (Decoupled Analytics & Observability Architecture Release)

### Added
- **Decoupled Analytics & Observability Infrastructure (`src/infrastructure/analytics/`)**: Centralized facade (`analytics.track`, `analytics.identify`, `analytics.page`, `analytics.error`, `analytics.message`, `analytics.flush`) isolating transport providers from business logic and preventing direct vendor lock-in.
- **Strict Anti-PII & Privacy Guard (`privacy.guard.ts`)**: Enforced Zero-PII sanitization blocking parent/child names, emails, phones, national IDs, and clinical diagnostics (TEA/TDAH) in event payloads and error stack traces.
- **Provider Architecture (`providers/`)**:
  - `SupabaseAnalyticsProvider`: Persistent product analytics with local storage queue (max 100 events), offline resilience, and automatic flush on reconnection.
  - `SentryTelemetryProvider`: Sentry-compatible technical observability with sanitized `beforeSend` scrubbing and in-memory report buffer for static/SSR environments.
  - `PostHogAnalyticsProvider`: Pluggable, decoupled product analytics adapter activated only when environment keys are provided.
- **Sensory-Adapted Error Boundaries (`src/app/error.tsx`, `src/app/global-error.tsx`)**: Calming, neurodiversity-affirmative error boundaries (`#FAF9F7`) in Next.js 16 App Router routing errors to `analytics.error()` without disrupting user experience or triggering sensory overload.
- **Dedicated Test Suite (`src/infrastructure/analytics/__tests__/analytics.test.ts`)**: 11 automated unit tests verifying Zero-PII blocking, URL sanitization, fail-safe non-blocking execution, and offline queueing (total tests: 149/149).

### Fixed & AI Migration
- **Groq Deprecated Model Migration (`openai/gpt-oss-20b`)**: Replaced decommissioned models `llama-3.1-8b-instant` and `llama-3.3-70b-versatile` (which returned HTTP 404 model_not_found) with the active high-speed reasoning model `openai/gpt-oss-20b` across API routes (`/api/companion/chat`, `/api/decompose`) and Supabase Edge Functions (`companion-chat`, `decompose`).
- **AI Streaming & Reasoning Tuning**: Configured `reasoning_effort: 'low'` and calibrated `max_tokens` to `500` to prevent truncation during token generation while preserving safe Zero-PII streaming filtering (reasoning tokens filtered before child exposure).
- **Environment Alignment & Key Verification**: Synchronized and verified production `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_MAX_TOKENS`, and `GROQ_REASONING_EFFORT` across `.env.local` and `.env.local.example`.

### Refactored & Enhanced
- **Legacy Compatibility Bridges (`tracker.ts`, `telemetry.ts`, `errorTracker.ts`, `useAnalytics.ts`)**: Transparent re-exports maintaining 100% backward compatibility for existing components and tests.
- **PWA Service Worker Cache Refresh (`public/sw.js`)**: Bumped `CACHE_NAME` to `miratea-v1.2.0`.

---

## [1.1.4] - 2026-08-31 (OpenGraph, Favicon & SEO Optimization Release)

### Fixed & Optimized
- **Official MIRATEA Beacon Star Favicon & App Icons Unification (`public/favicon.ico`, `src/app/favicon.ico`, `public/icon-192x192.png`, `public/icon-512x512.png`)**: Replaced outdated legacy assets and placeholder favicons with clean, crisp multi-resolution icons rendered directly from the canonical vector [`public/icon.svg`](file:///c:/Users/Xaviaerox/Documents/GitHub/mira-app/public/icon.svg) (16x16, 32x32, 48x48, 192x192, 512x512).
- **OpenGraph & Twitter Card Image Dimensions (`public/mira-banner.jpg`)**: Resized and optimized hero banner to exactly `1200×630` px (1.91:1 standard aspect ratio), eliminating social crawler aspect ratio warnings, mobile card letterboxing, and unwanted cropping while compressing asset size from 777 KB to 152 KB.
- **Search Engine Snippet Title Optimization (`src/app/layout.tsx`)**: Shortened root `<title>` from 71 characters to 48 characters (`MIRATEA 🌟 — Autonomía y Autorregulación Familiar`), staying strictly under Google's ~60 character truncation threshold for clean, complete display on SERP snippets across mobile and desktop.

---

## [1.1.3] - 2026-08-23 (Production Audit & Compliance Hardening Release)

### Fixed & Compliance
- **Privacy Policy Statement Correction (`/privacy`)**: Replaced imprecise text claiming local-only storage with explicit statement explaining `PiiSanitizer` anonymization prior to transmission to external LLM providers.
- **Brandbook Values Alignment (`/brandbook`)**: Updated "Confianza y Seguridad" value description to specify pre-anonymization prior to external processing.
- **OpenGraph Metadata Social Card (`src/app/layout.tsx`)**: Configured `metadataBase` and absolute production URL `https://xaviaerox.github.io/miratea/mira-banner.jpg` for `openGraph` and `twitter` cards.

### Added
- **Verifiable Parent Legal Consent Checkbox (`src/app/(auth)/signup/page.tsx`)**: Added mandatory, non-prechecked checkbox for parent age majority and legal guardianship confirmation.
- **Consent Timestamp & DB Tracking (`IAuthAdapter`, `StaticAuthAdapter`, `SupabaseAuthAdapter`, `profiles`)**: Persisted `consent_given` (boolean) and `consent_timestamp` (ISO timestamp) in profiles table, added Supabase migration (`20260823_add_parent_consent.sql`), and added unit tests in `phase1.test.ts`.

---

## [1.1.2] - 2026-08-23 (Commercial Validation Hardening Release)

### Security & Anti-PII
- **Centralized Privacy-First Analytics Architecture (`src/lib/analytics/tracker.ts`)**: Built a strictly typed analytics engine with `EventPayloadMap`, two-tier Anti-PII validator blocking names, emails, phones, national IDs, and clinical text, local `localStorage` queue (max 100 events), deduplication by event UUID, network recovery flush, and Supabase `analytics_events` transport.
- **Adversarial RLS Security Suite (`rlsSecurityAdversarial.test.ts`)**: Added 63 security tests proving A→A ALLOW, A→B DENY, and B→A DENY for SELECT, INSERT, UPDATE, and DELETE operations across all domain tables.

### Commercial & Data Minimization
- **Early Family Lead Persistence & Data Minimization (`src/app/landing/page.tsx`)**: Removed `neurodivergence` health data field from lead submission (GDPR Art. 9 compliance), adopted `childAgeRange`, added an explicit legal privacy notice consent checkbox linking to `/privacy` and `/terms`, and enabled real Supabase `early_family_leads` persistence.
- **Feedback Widget Real Persistence (`src/components/feedback/FeedbackWidget.tsx`)**: Enabled direct Supabase `feedback_responses` table persistence for child sentiment and parent D30 evaluation with semantically correct event names (`child_sentiment_submitted`, `parent_value_evaluated`).
- **Activation Instrumentation (`src/components/onboarding/OnboardingGuide.tsx`)**: Instrument `onboarding_started`, `onboarding_step_completed`, `activation_completed`, and `onboarding_dismissed` events.

---

## [1.1.1] - 2026-08-21 (Demo Mode & API Key Robustness Release)

### Fixed
- **Dynamic Delegating Adapters**: Implemented `Delegating*Adapter` classes for all 9 core domain modules in `src/lib/adapters.ts`, eliminating state freezes from module-level singleton instantiations and allowing seamless zero-latency switches between Supabase and Static Demo modes.
- **Demo Mode 1-Click Activation**: Enhanced `signIn` in `DelegatingAuthAdapter` and login handlers to automatically set `mira_demo_mode` in `localStorage` when demo credentials (`child@demo.app`, `parent@mira.app`, `demo`) are provided, preventing erroneous 400 Bad Request calls to Supabase.
- **Supabase 400 Bad Request Elimination**: Replaced static `DATA_SOURCE === 'supabase'` checks across components (`SparkProvider`, `ChildDetailClient`, `dashboard/page`, `rewards/page`, `CustomizationModal`, `ChildFeedbackModal`, `MemoryEngine`, `VectorMemoryEngine`, `decomposeAI`) with dynamic `isUseSupabase()`, stopping Realtime channels and RPC invocations when in demo mode or when Supabase keys are placeholder values.
- **Sensory Audio Synthesis for Breathing (`useSensoryAudio` & `CalmModeModal`)**: Integrated phase-aware 432Hz harmonic Web Audio synthesis into `CalmModeModal.tsx` and `CalmCornerModal.tsx`, added user-gesture AudioContext resume handlers on pointer/click events to overcome browser autoplay restrictions, and added a visual Mute/Unmute audio control toggle.

---

## [1.1.0] - 2026-08-21 (Commercial Product Release)

### Added
- **Commercialization Blueprint & Validation Kit Integration**: Embedded the complete operational commercial validation framework in `commercial-validation/` (`VALIDATION_PLAN.md`, `HYPOTHESES.md`, `METRICS.md`, `EXPERIMENTS.md`, `DECISIONS.md`, `CUSTOMER_INSIGHTS.md`, `INTERVIEWS/`, `COMMERCIAL/`).
- **Commercial Landing Page (`/landing`)**: Built high-converting public landing page featuring "Menos recordatorios. Más autonomía.", three commercial pillars (Lumi Companion, Adaptive Routines, Sparks ✦), value cycle infographic, dual benefits, trust stack, pricing comparison, Early Families modal, and FAQ.
- **Legal & Compliance Infrastructure**: Published `/privacy`, `/terms`, `/cookies` pages and integrated `LegalFooter.tsx` with medical disclaimer and GDPR/COPPA compliance notices.
- **Product Analytics Telemetry (`src/lib/analytics/tracker.ts` & `useAnalytics.ts`)**: Built privacy-first event tracking for user activation, routines, goals, sparks, calm corner, and conversion funnels.
- **In-App Onboarding & Value Loop Guide (`OnboardingGuide.tsx`)**: Added <10 minute activation checklist for new parent & child profiles.
- **In-App Feedback & Value Survey Widget (`FeedbackWidget.tsx`)**: Created child sentiment check-in and parent D30 value evaluation forms.
- **Supabase Commercial Migration (`20260821_commercial_validation_kit.sql`)**: Created tables for `analytics_events`, `early_family_leads`, and `feedback_responses` with RLS policies.

---

## [1.0.0] - 2026-08-18 (Commercial Release Gold v1.0)

### Added
- **Centralized Settings & Accessibility Panel (`Tab 5 / profile`)**: Integrated generic **Fuente de Lectura Adaptada (OpenDyslexic)** and **Menos Efectos y Animaciones** toggles directly into the Settings tab in `src/app/home/page.tsx`, storing state in `localStorage` (`mira_font`) and applying `data-font="dyslexic"` globally.
- **Dynamic Step Count Selector in Adventure Proposals (`GoalProposalModal`)**: Added dynamic step count pills (`2..6` steps) and a `+ Añadir otro paso` button allowing children and parents to dynamically expand or trim microtasks when proposing new goals.
- **Dynamic AI Decomposition**: Updated `decomposeGoalWithAI` in `src/lib/goals/decomposeAI.ts` to accept a dynamic `targetCount` parameter and generate the exact number of steps requested by the user.

### Changed
- **Sparks Terminology Standardization**: Enforced the official system currency name **Sparks** (or **Sparks ✦**) across all UI components, modals, catalog cards, companion chat responses, and static adapters, completely eliminating the legacy term "chispas".
- **Header Cleanliness**: Removed the top-right "Menos efectos" toggle button from the main header in `src/app/home/page.tsx`, leaving a clean, uncluttered top bar with avatar, greeting, rewards button, and `SparkBadge`.
- **Breathing Modal Simplification**: Removed the duplicate font toggle button from `CalmModeModal.tsx` in favor of the unified setting in the Settings tab.
- **Login Privacy Protection**: Removed the public Brandbook link from `src/app/(auth)/login/page.tsx` to keep internal brand assets restricted from client user access.

---

## [1.3.2] - 2026-07-31

### Added
- **Parent 1-Click Reward Approval Modal (`RewardsDashboardPage`)**: Implemented an interactive `ApprovalModal` on `/dashboard/rewards` allowing parents to review child proposals, set/edit the exact spark cost in 1 click, save to the catalog, and deduct sparks immediately without needing to delete and recreate rewards.
- **Child Suggested Cost Field**: Updated `useRewardRequests.ts` and the "Proponer un premio" modal in `home/page.tsx` to allow children to optionally suggest a spark amount while clearly explaining that parents set the final cost.

### Fixed
- **Fixed Reward Cost Lock**: Eliminated default 10-spark fallback locking on pending proposals, preventing parent frustration and unnecessary reward deletion.

---

## [1.3.1] - 2026-07-30

### Added
- **Sensory Audio Autoplay & Harmonic Oscillator (`useSensoryAudio`)**: Integrated user-gesture initialization (`initAudio()`), raised peak gain to `0.25`, added a 216Hz sub-octave harmonic to 432Hz sine synthesis, and added a completion chime in `CalmCornerModal.tsx`.

### Fixed
- **Autoplay Policy Audio Blocking**: Resolved Chrome/Edge/Safari browser autoplay policy blocking by binding `AudioContext` resume calls directly to user click gestures upon opening the Calm Corner modal.

---

## [1.3.0] - 2026-07-31

### Added
- **Playwright E2E Test Suite Expansion**: Added `calm_corner.spec.ts` and `emotional_checkin.spec.ts` to test full user journeys for guided breathing and emotional check-in.
- **Sensory & Reduced Motion Controls**: Enhanced accessible sensory response options for children with hyper-sensory visual profiles.

### Fixed
- **CI/CD Prepare & package-lock.json Fix**: Updated `package-lock.json` with `husky` & `lint-staged` dependencies and implemented cross-platform Node.js CI-guard script `"prepare": "node -e \"if (!process.env.CI) ...\""` in `package.json` to guarantee failure-proof `npm ci` runs across Linux/Windows.

---

## [1.2.0] - 2026-07-31

### Added
- **Modular Domain Stores**: Extracted state domain logic into `routineStore.ts` and `goalStore.ts` to unburden `useHomeState.ts` and prevent unnecessary UI re-evaluations.
- **Enhanced PII NER Patterns**: Upgraded `PiiSanitizer.ts` with Named Entity Recognition patterns for Spanish DNI/NIE/SSN (`[NATIONAL_ID]`) and Dates of Birth (`[DATE_OF_BIRTH]`).
- **WAI-ARIA Accessibility**: Integrated `Escape` key handling and `role="dialog"` modal accessibility in `CalmCornerModal.tsx`.

---

## [1.1.0] - 2026-07-31

### Added
- **Content Security Policy (CSP)**: Added strict CSP headers in `next.config.ts` protecting against XSS and unauthorized script injection.
- **Automated Pre-Commit DX**: Configured `husky` prepare script and `lint-staged` execution in `package.json`.
- **GitHub Contribution Templates**: Added `.github/ISSUE_TEMPLATE/bug_report.md`, `feature_request.md`, and `.github/PULL_REQUEST_TEMPLATE.md`.

---

## [1.0.0] - 2026-07-23

### Added
- **Real-Time LLM Streaming (SSE)**: Native streaming proxy for Groq, Gemini, and Anthropic APIs achieving ~300ms Time-to-First-Token in `/api/companion/chat`.
- **Accessibility & Sensory Comfort (`prefers-reduced-motion`)**: Reactive hook `useReducedMotion.ts` integrated into `WorldAmbientVisuals.tsx` to automatically pause keyframe animations and continuous particles for users with vestibular sensitivities.
- **RAG Semantic Memory (`pgvector`)**: Supabase Postgres migration `20260727000000_companion_vector_memories.sql` with HNSW vector index and `match_companion_memories` RPC search for contextual memory retrieval in `MemoryEngine.ts`.
- **Voice Assistant STT (`useSpeechRecognition`)**: Native Web Speech API voice input hook and 🎙️ dictation button in `CompanionChatModal.tsx` for hands-free child interaction.
- **Therapeutic AI Micro-Stories**: Engine `StoryGenerator.ts` and interactive reader `StoryReaderModal.tsx` to generate personalized 3-chapter bedtime stories based on weekly routine achievements and value milestones.
- **PWA Service Worker (`public/sw.js`)**: Network-first with cache-fallback strategy for PWA offline shell capability.
- **PDF Emotional Evolution Report**: Client-side PDF generation engine using `jspdf` for printing child emotional check-in trends and value growth.
- **GitHub Actions CI (`ci.yml`)**: Continuous integration workflow validating lint, TypeScript typecheck, and Vitest test suite on every PR and main commit.
- **Security Policies (`SECURITY.md`)**: Comprehensive COPPA / GDPR child privacy policy, PII obfuscation specification, and vulnerability disclosure SLA.

### Refactored
- **Home Page Modularization**: Extracted state orchestration, Supabase realtime channels (`spark_ledger`, `child_badges`), and side-effects from `src/app/home/page.tsx` into clean custom hook `src/hooks/useHomeState.ts`.
- **Distributed Rate Limiting**: Upgraded `RateLimiter.ts` to support Upstash Redis REST pipelines in Serverless (Vercel) environments with zero-config in-memory fallback for local development.

### Fixed
- Fixed memory leakage in `useReducedMotion` and `useSpeechRecognition` hooks.
- Eliminated all ESLint warnings and errors across the codebase (0 errors, 0 warnings).
- Resolved security definer search path vulnerabilities in Supabase migrations (`SET search_path = public, extensions, pg_temp`).

### Security
- COPPA & GDPR compliant PII sanitization middleware (`PiiSanitizer.ts`).
- Enforced Row Level Security (RLS) across all Supabase tables (`companion_memories`, `child_badges`, `companion_embeddings`).
