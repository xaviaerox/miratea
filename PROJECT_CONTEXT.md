# PROJECT_CONTEXT.md

---

# Proyecto

* **Nombre**: MIRATEA (anteriormente conocido durante la fase inicial como mira-app).
* **Descripción**: Plataforma digital modular de desarrollo personal, acompañamiento y autorregulación emocional orientada al entorno del Espectro Autista (TEA), TDAH, altas capacidades y sus familias.
* **Objetivo principal**: Facilitar la autonomía personal, la autorregulación sensorial y la coordinación fluida entre familias, profesionales sociosanitarios y centros educativos mediante un entorno digital afirmativo y libre de ansiedad.
* **Problema que resuelve**: Elimina la sobreestimulación, la presión por rachas punitivas, el juicio social y la desestructuración de metas en la vida cotidiana de niños neurodivergentes, proporcionando herramientas visuales, auditivas y adaptativas.
* **Usuarios objetivo**:
  1. **Familias y Cuidadores**: Gestión del hogar, seguimiento diario y dinámicas de autorregulación.
  2. **Niños y Menores**: Entorno lúdico y tranquilo con apoyo de la mascota inmutable *Lumi*.
  3. **Profesionales y Terapeutas**: Seguimiento clínico, análisis de evolución y exportación de informes.
  4. **Administración de Centros (Roadmap v2.0)**: Gobernanza, gestión de permisos y roles sociosanitarios en red.
* **Estado del proyecto**: Producción / Human Voice Release v1.10.0.
* **Nivel de madurez**: Alto (10/10) — 100% verificado sin errores TypeScript, 0 warnings ESLint, 202/202 tests pasando (38 test files), auditoría de seguridad de Supabase del 2026-12-08, Dominio canónico oficial `miratea.es` integrado con GitHub Pages, CNAME permanente y rutas raíz (`/`).
* **Dominio de Producción**: `https://miratea.es` (Apex y `www.miratea.es` sincronizados con DNS de IONOS).
* **Repositorio**: `xaviaerox/miratea-app` (Ruta local: `c:\Users\Xaviaerox\Documents\GitHub\mira-app`).
* **Versión actual**: `1.10.0` (Human Voice Release v1.10.0).
* **Última actualización**: 2026-12-08.

---

# Visión General

MIRATEA es una aplicación web progresiva (PWA) de arquitectura full-stack desarrollada en Next.js 16 App Router con TypeScript. Su propósito es ofrecer una plataforma de salud digital y desarrollo afirmativo orientada a la neurodiversidad.

### Cómo funciona
1. **Acceso y Perfiles**: Los usuarios acceden mediante autenticación basada en Supabase Auth o mediante el *Modo Demo 1-Clic* (que utiliza un adaptador de memoria/estático instantáneo sin latencia).
2. **Navegación y Aislamiento por Roles**: Aislamiento estricto por cuenta y rol (`parent` vs `child`). Los padres acceden a su panel privado de gestión (`/dashboard`) y los menores a su vista adaptada (`/home`).
3. **Núcleo de Autorregulación**: Disponible en 1-clic, el *Rincón de Calma* ofrece dinámicas de respiración guiada (*Box Breathing 4-4-4-4*) acompañadas de sonido sintetizado mediante la Web Audio API a 432Hz.
4. **Inteligencia Adaptativa Local**: El sistema de desintegración de objetivos complejos descompone metas en micropasos mediante llamadas a LLMs anonimizadas mediante el middleware `PiiSanitizer`.
5. **Seguimiento Clínico y Portabilidad**: Generación automática de informes emocionales y conductuales exportables en formato PDF, JSON y CSV desde el rol parental.

### Qué hace
* Gestión de rutinas visuales sin penalizaciones por incumplimiento.
* Registro emocional cualitativo (energía, emoción, factores desencadenantes y notas).
* Cuentos e historias interactivas de acompañamiento generadas con IA.
* Aislamiento multitenant por `family_id` con Row Level Security (RLS) en PostgreSQL.

### Qué NO hace
* **No penaliza la inactividad**: Sin mecánicas de rachas (*streaks*) ni contadores punitivos.
* **No utiliza comparación social**: Cero ránkings, tablas de clasificación o métricas competitivas.
* **No degrada al compañero digital**: *Lumi* jamás sufre regresión de nivel ni muestra abandono.
* **No expone PII**: Nunca envía nombres reales o datos de menores a servidores externos de IA.

### Límites del proyecto
MIRATEA es una herramienta de extensión para el hogar y la consulta terapéutica. No sustituye la atención médica ni el diagnóstico clínico directo.

---

# Arquitectura

### Descripción General
La aplicación adopta un patrón **Dual-Adapter** estructurado en 4 capas desacopladas, lo que permite alternar sin cambios en los componentes UI entre un backend PostgreSQL (Supabase) y un proveedor de datos estático en memoria para demostraciones offline inmediatas.

### Diagrama ASCII de Arquitectura

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                           PRESENTATION LAYER                            │
│   Next.js 16 App Router (React Server/Client Components + Tailwind CSS) │
│    [Dashboard]     [Calm Corner]    [Brandbook]     [Therapeutic Export]│
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│                             SERVICE LAYER                               │
│       DataService Adapter Interface (IDataAdapter / Domain Contracts)   │
│                   │                                 │                   │
│         ┌─────────▼─────────┐             ┌─────────▼─────────┐         │
│         │ SupabaseAdapter   │             │  StaticAdapter    │         │
│         │ (PostgreSQL/RLS)  │             │ (In-Memory Demo)  │         │
│         └─────────┬─────────┘             └───────────────────┘         │
└───────────────────┼─────────────────────────────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────────────────────────────┐
│                       SECURITY & SANITIZATION LAYER                     │
│   - PiiSanitizer Middleware (Masking [CHILD_NAME], [FAMILY_NAME])       │
│   - Sliding-Window Rate Limiter                                         │
│   - Parental PIN Security Guard (4-digit hash verification)            │
└───────────────────┬─────────────────────────────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────────────────────────────┐
│                            DATA STORAGE LAYER                           │
│   Supabase Postgres (RLS enabled) / IndexedDB / WebStorage Offline Queue│
└─────────────────────────────────────────────────────────────────────────┘
```

### Flujo Completo de Datos
1. **Entrada de Usuario**: El usuario interactúa con un componente UI (ej. completar rutina o registrar emoción).
2. **Invocación del Adapter**: El componente invoca los métodos del `DataService` genérico.
3. **Filtro de Seguridad**: Si la acción requiere procesamiento externo (ej. IA o IA de metas), la petición pasa por `PiiSanitizer.sanitize()`, reemplazando variables de PII por tokens opacos.
4. **Persistencia / Respuesta**: Se ejecuta la consulta a Supabase PostgreSQL con token RLS o se actualiza la memoria estática.
5. **Restauración UI**: Los datos retornan a la UI y se des-anonimizan localmente en el dispositivo.

---

# Stack Tecnológico

* **Framework Principal**: Next.js 16.2.7 (App Router con soporte Turbopack).
* **Lenguaje**: TypeScript 5.7+ (Configuración estricta en `tsconfig.json`).
* **Base de Datos**: Supabase PostgreSQL (con Row Level Security y funciones RPC).
* **Cliente de BD / Auth**: `@supabase/supabase-js` v2.49.1 y `@supabase/ssr` v0.5.2.
* **Estilos**: Vanilla CSS + Tailwind CSS 3.4+ con tokens de diseño personalizados en `tailwind.config.ts`.
* **Iconografía**: Lucide React (`lucide-react` v0.479.0).
* **Generación de Informes**: `jspdf` v3.0.1 y `jspdf-autotable` v5.0.2.
* **Motor de Audio**: Web Audio API nativo del navegador (Síntesis de onda armónica a 432Hz).
* **Framework de Pruebas**: Vitest 4.1.8 (`vitest run`).
* **Linter & Calidad**: ESLint 9.x con `eslint-config-next`.

---

# Estructura del Repositorio

```text
miratea-app/
├── docs/                      # Documentación estratégica y técnica detallada
│   └── BRANDBOOK.md           # Brand Book oficial definitivo (Solutech · MIRATEA)
├── public/                    # Archivos estáticos y assets de marca
│   ├── icon.svg               # Isotipo canónico oficial (Beacon Star)
│   ├── solutech-logo.png      # Logotipo oficial corporativo de Solutech
│   └── xavi-alonso.jpg        # Fotografía e identidad del desarrollador
├── src/
│   ├── app/                   # App Router de Next.js
│   │   ├── (auth)/            # Rutas de autenticación (/login, /register)
│   │   ├── api/               # Endpoints API serverless (/api/decompose)
│   │   ├── ayuda/             # Guía completa de la A a la Z para familias (/ayuda)
│   │   ├── brandbook/         # Aplicación interactiva del Brand Book oficial
│   │   ├── dashboard/         # Panel principal (rutinas, objetivos, emociones)
│   │   ├── guide/             # Redirección canónica a /ayuda
│   │   ├── layout.tsx         # Layout raíz con metadatos y enlaces de iconos
│   │   ├── manifest.ts        # PWA Manifest dinámico
│   │   └── page.tsx           # Redirección inteligente por rol (Landing / Dashboard / Home)
│   ├── components/            # Componentes UI organizados por dominio
│   │   ├── emotional/         # Rincón de Calma y autorregulación
│   │   ├── goals/             # Descomposición de metas y micropasos
│   │   ├── help/              # Componentes de la Guía (GuideNav, GuideStepCard, GuideFaq)
│   │   ├── routines/          # Tableros de rutinas visuales
│   │   └── ui/                # Componentes atómicos (BrandLogos, MiraLogo)
│   ├── hooks/                 # Custom React Hooks (useAnalytics, useSensoryAudio)
│   ├── infrastructure/        # Capa de infraestructura desacoplada
│   │   └── analytics/         # Fachada central, providers (Supabase, Sentry, PostHog) y Zero-PII guard
│   ├── lib/                   # Lógica de dominio, adaptadores y seguridad
│   │   ├── adapters/          # Implementación del patrón Dual-Adapter
│   │   ├── companion/         # Sistema del compañero digital Lumi
│   │   ├── emotional/         # Lógica de registros emocionales
│   │   ├── pdf/               # Exportador de informes PDF
│   │   └── security/          # PiiSanitizer y RateLimiter
│   └── types/                 # Definiciones globales de tipos TypeScript
├── next.config.ts             # Configuración Next.js (basePath dinámico raíz: '')
├── package.json               # Dependencias y scripts del proyecto
├── tailwind.config.ts         # Tokens de diseño y colores oficiales
└── tsconfig.json              # Configuración TypeScript estricta
```

---

# Componentes Principales

### 1. Módulo MIRATEA Family
* **`RoutinesToday`**: Vista principal de rutinas diarias con microtareas marcables sin presión.
* **`CalmCorner`**: Espacio de autorregulación emocional en 1-clic con ejercicios de *Box Breathing* (4-4-4-4) y generador de frecuencias armónicas.
* **`EmotionalCheckIn`**: Registro de estados de ánimo y nivel de energía.

### 2. Módulo MIRATEA AI
* **`PiiSanitizer`**: Filtro de sanitización de PII que protege la identidad del menor antes de cualquier consulta externa.
* **`GoalDecomposer`**: Motor que transforma metas complejas en 3 micropasos sin juicio.
* **`StoryGenerator`**: Generador de relatos e historias interactivas de calma.

### 3. Módulo MIRATEA Professional
* **`EmotionalReportExport`**: Generador de informes ejecutivos en PDF/CSV/JSON con métricas emocionales para terapeutas y familias.

---

# Flujo de Funcionamiento

1. **Acceso del Usuario**: El usuario entra en `/miratea/login` o activa el *Modo Demo*.
2. **Carga de Contexto**: El proveedor `Providers` inicializa el adaptador correspondiente (`Static` o `Supabase`).
3. **Navegación Activa**: El usuario accede al Dashboard (`/miratea/dashboard`).
4. **Acción de Autorregulación**: En caso de necesidad emocional, activa el *Rincón de Calma*. La Web Audio API inicia la onda senoidal a 432Hz mientras el temporizador visual guía la respiración.
5. **Finalización y Registro**: Se guarda el registro en el almacenamiento local o base de datos Supabase bajo la política RLS del `family_id`.

---

# Modelo de Datos

### Entidades Principales (PostgreSQL Schema)

* **`families`**: Representa la unidad familiar aislada.
  - `id`: UUID (Primary Key).
  - `name`: Text.
  - `created_at`: Timestamp.
* **`profiles`**: Usuarios del sistema (padres, terapeutas, admin).
  - `id`: UUID (FK a auth.users).
  - `family_id`: UUID (FK a families).
  - `role`: Enum (`parent`, `therapist`, `admin`).
  - `display_name`: Text.
* **`children`**: Perfiles de los menores.
  - `id`: UUID.
  - `family_id`: UUID (FK a families).
  - `name`: Text (sanitizable).
  - `avatar_id`: Text.
* **`routines`** / **`routine_tasks`**: Rutinas diarias y microtareas asociadas.
* **`emotional_checkins`**: Histórico de registros emocionales y niveles de energía.
* **`family_subscriptions`**: Estado de suscripción y licenciamiento de la familia.
  - `family_id`: UUID (Primary Key, FK a families).
  - `plan`: Enum (`free`, `early_access`, `premium_monthly`, `premium_annual`).
  - `status`: Enum (`active`, `trialing`, `past_due`, `canceled`, `incomplete`).
  - `stripe_customer_id`: Text (ID del cliente en Stripe).
  - `stripe_subscription_id`: Text (ID de la suscripción en Stripe).
  - `current_period_end`: Timestamp.
  - `cancel_at_period_end`: Boolean.

---

# API

### Endpoints Internos (`/src/app/api/`)

*Nota arquitectónica*: Todas las rutas API incorporan `export const dynamic = 'force-static'` para garantizar la compatibilidad determinista con la exportación estática de GitHub Pages (`output: 'export'`), implementando respaldos funcionales en tiempo de ejecución o modo cliente cuando aplique.

* **`POST /api/decompose`**:
  - **Función**: Descompone una meta en 3 micropasos sencillos.
  - **Seguridad**: Sanitización de prompt mediante `PiiSanitizer`.
  - **Respuesta**: `{ success: true, steps: [{ id, text, points }] }`.
* **`GET /api/early-access/count`**:
  - **Función**: Devuelve el número de familias creadas en tiempo real para el contador público de la landing.
  - **Seguridad**: RPC PostgreSQL `get_family_count()` con `SECURITY DEFINER`, lectura cliente directa en tiempo real y base de datos verídica (0 mocks).
  - **Respuesta**: `{ ok: true, totalFamilies: number, maxSpots: 20, remainingSpots: number, isEarlyAccessAvailable: boolean }`.
* **`POST /api/stripe/checkout`**:
  - **Función**: Genera una sesión de pago Stripe Checkout para suscripción mensual (4,99 €) o anual (39,99 €).
  - **Respuesta**: `{ ok: true, url: string, simulated?: boolean }`.
* **`POST /api/stripe/portal`**:
  - **Función**: Genera una sesión de Stripe Customer Portal para que los padres gestionen medios de pago o cancelen.
  - **Respuesta**: `{ ok: true, url: string, simulated?: boolean }`.
* **`POST /api/stripe/webhook`**:
  - **Función**: Escucha y valida eventos asíncronos de Stripe (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_succeeded`).
  - **Respuesta**: `{ received: true }`.

---

# Reglas de Negocio e Inmutabilidad de Interfaz

1. **Cero Rachas (No Streaks)**: Prohibido cualquier contador de días consecutivos o penalización por inactividad.
2. **Inmutabilidad del Compañero**: La mascota *Lumi* jamás pierde experiencia o nivel.
3. **Privacidad PII Defendible**: Sistema de anonimización de identificadores directos (nombres registrados, email, teléfono, DNI) mediante `PiiSanitizer` previo a llamadas a LLMs externos, con roadmap hacia NER para entidades contextuales.
4. **Control Parental e Aislamiento por Roles**: Aislamiento por Autenticación de Rol (`parent` vs `child`). Las operaciones de gestión del hogar, aprobación de premios y exportación de informes clínicos quedan restringidas al perfil parental (`role: 'parent'`) con re-autenticación mediante PIN parental verificado en la base de datos (`verify_parent_pin`, hash bcrypt, pausa de 15 minutos tras 5 intentos). Si no hay PIN, el modal permite crearlo; cambiarlo exige la contraseña de la cuenta (`set_parent_pin`). Nunca se da un PIN por bueno si no se ha podido comprobar (salvo en Modo Demo estático). El rol, la familia y el PIN de un perfil no pueden modificarse desde el cliente (trigger `guard_profile_sensitive_columns`).
5. **Denominación Oficial de Moneda**: La moneda principal se denomina exclusivamente **Sparks** (o **Sparks ✦**). NUNCA usar la palabra "chispas".
6. **Propuestas de Premios y Aprobación Parental**: Los niños proponen con o sin estimación opcional de Sparks. Los padres aprueban y asignan/editan la cantidad exacta de Sparks directamente en un modal interactivo en 1-clic sin borrar ni recrear la recompensa.
7. **Modales de Aventuras y Metas**: Los modales de propuesta de aventuras (`GoalProposalModal`) utilizan obligatoriamente el diseño cálido sensorial de MIRATEA (`#FAF9F7`, bordes suaves, sombras `shadow-2xl`, botones Warm Bloom), permitiendo la selección de 2..6 pasos, botón `+ Añadir otro paso` dinámico y desintegrador de IA con Lumi.
8. **Organización Centralizada de Ajustes**: Los ajustes globales de accesibilidad (Fuente de Lectura Adaptada OpenDyslexic y Menos Efectos y Animaciones) residen de forma unificada en la Pestaña de Ajustes (`Tab 5 / profile`). La barra superior del header se mantiene limpia y libre de botones duplicados.
9. **Deducción de Sparks Anti-Abuso (SQL Trigger)**: La deducción de Sparks al desmarcar o borrar un registro de rutina completada es una medida de seguridad anti-abuso deliberada ejecutada en base de datos (`on_routine_deletion()`), que revierte la transacción en el libro contable de la familia para evitar la generación ilimitada de moneda por marcado/desmarcado repetitivo.
10. **Garantía Early Access Vitalicia (Primeras 20 Familias Beta)**: Las primeras 20 familias creadas en la plataforma son familias beta (beta testers) y obtienen automáticamente y de por vida el plan `early_access` a coste 0 € con todas las funcionalidades Premium activadas, como agradecimiento por ayudar a mejorar MIRATEA (DEC-003; no existe precio fundador de pago para esta cohorte) (IA de metas ilimitada, informes clínicos e historias interactivas). Al alcanzar las 20 familias, las siguientes acceden con plan `free` (Core) y opción de suscripción de pago mediante Stripe.
11. **Diferenciación Determinista de Puertas de Entrada (Access Flows)**:
    - **Formulario Modal de la Landing (`early_family_leads`)**: Actúa como canal de captación y lista de espera para consultas previas. NO crea cuenta, NO crea registro en `families` ni inicia sesión (muestra confirmación de contacto en 24h).
    - **Registro Formal (`/signup`)**: Flujo de onboarding legal en 2 fases con verificación explícita de patria potestad/tutela legal. Crea el usuario `auth.users`, la entidad `families`, el perfil `profiles` parental e inicializa la suscripción (asignando `early_access` si es de las primeras 20), redirigiendo inmediatamente a `/dashboard`.
    - **Inicio de Sesión (`/login`)**: Autentica credenciales existentes con enrutamiento inteligente por rol, proporciona acceso instantáneo sin registro vía "Modo Demo 1-Clic" y enlace de bienvenida para códigos de invitación (`/join`).
12. **Gestión Centralizada de Credenciales (.env Maestro)**: Todas las claves de API, tokens de acceso y credenciales compartidas con el agente deben ser almacenadas y mantenidas de forma inmediata y obligatoria en el archivo de entorno centralizado ubicado en `C:\Users\xavia\Documents\GitHub\.env`, asegurando su preservación fuera del repositorio de Git y su disponibilidad transversal para todos los proyectos.

13. **Temporadas y Regalos de Agradecimiento (Seasonal Events)**: La lógica vive en `src/lib/seasonal/seasonalEvents.ts`. La temporada navideña va del 1 de diciembre al 6 de enero. Los regalos se entregan solos al abrir `/home` con un perfil infantil durante la temporada, una única vez (`useSeasonalGift`), sin tareas, cuentas atrás ni mensajes de urgencia, y se conservan para siempre. Persistencia sin migraciones: los ids de objetos y del logro se añaden a `profile.unlocked_accessories` (Static y Supabase) y los Sparks ✦ de regalo usan `ISparkAdapter.claimSeasonalGift`: en Supabase los entrega la función `claim_seasonal_gift` (`source_type: seasonal_gift`), que fija el importe, las fechas y la entrega única en servidor. Cada regalo nuevo debe añadirse también a esa función. Los objetos `exclusive: true` de `CUSTOMIZATION_ITEMS` no se venden y solo aparecen en el armario si ya se tienen (`getVisibleItems`). Cada año define sus propios objetos en `SEASONAL_GIFTS`; un año sin entrada solo muestra decoración. La decoración (`SeasonalAtmosphere`) se desactiva en Ajustes (`mira_seasonal_decor`) y la nieve queda quieta con "Menos Efectos y Animaciones" o `prefers-reduced-motion`.

---

# Configuración

### Rutas Base y Despliegue de Dominio
* **Dominio Oficial**: `https://miratea.es` (Apex y `www.miratea.es` vinculados a GitHub Pages con DNS IONOS).
* **`basePath`**: Por defecto raíz vacía `''` (`process.env.NEXT_PUBLIC_BASE_PATH || ''`) alojado en la raíz del dominio personalizado.
* **Persistencia CNAME**: `public/CNAME` configurado con `miratea.es` y copiado automáticamente a `out/CNAME` durante `next build` (`output: 'export'`).

### Variables de Entorno (.env.local)
```env
NEXT_PUBLIC_DATA_SOURCE=static
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
ANTHROPIC_API_KEY=tu-anthropic-key
GROQ_API_KEY=tu-groq-key
GROQ_MODEL=openai/gpt-oss-20b
GROQ_MAX_TOKENS=500
GROQ_REASONING_EFFORT=low
DATABASE_URL=postgresql://postgres.tu-proyecto:password@aws-0-eu-west-1.pooler.supabase.com:5432/postgres
# Correo Corporativo Oficial IONOS
CORPORATE_EMAIL=xavi@miratea.es
SMTP_HOST=smtp.ionos.es
SMTP_PORT=587
SMTP_USER=xavi@miratea.es
SMTP_PASS=tu-password-seguro
IMAP_HOST=imap.ionos.es
IMAP_PORT=993
IMAP_USER=xavi@miratea.es
IMAP_PASS=tu-password-seguro
```

---

# Seguridad

* **Row Level Security (RLS)**: En Supabase Postgres, todas las tablas imponen aislamiento estricto por `family_id`.
* **Funciones SECURITY DEFINER (v1.7.0)**: todas las funciones de `public` tienen `search_path` fijo. `anon` solo puede ejecutar `get_family_count`, `create_family_with_parent`, `join_family_with_invite` (solo para cuentas recién creadas y sin perfil) y las funciones auxiliares de RLS. `award_sparks` solo lo usan padres de la misma familia (un niño solo puede gastar sus propias Sparks ✦), `get_family_snapshot` solo el propio usuario y `process_offline_entry` solo entradas propias. `spark_balances` y `emotional_weekly_summary` son vistas `security_invoker` que respetan el RLS.
* **Objetivos: quién puede escribir qué (v1.8.0)**: el trigger `guard_child_goal_writes` impide que un niño cree objetivos activos por su cuenta, añada pasos a objetivos ya aprobados, cambie las Sparks ✦ de sus pasos o complete pasos de una propuesta sin aprobar. El niño crea objetivos solo con `create_child_goal` (1–8 pasos, 1–10 Sparks por paso), que lo arranca si el total no supera el límite de la familia (`families.settings.child_goal_spark_limit`, 15 por defecto, 0 = siempre pasa por los padres). `goal_encouragements` solo lo escriben padres de la familia.
* **Retos en familia (v1.9.0)**: `family_challenges` y `family_challenge_contributions` solo tienen políticas de lectura para la familia; toda escritura pasa por `create_family_challenge` / `archive_family_challenge` (solo padres) y `contribute_to_family_challenge` (cualquier miembro, máx. 5 al día por reto). Las Sparks ✦ (`source_type = 'family_challenge'`) las reparte el servidor.
* **Regla para nuevas funciones**: Supabase concede EXECUTE a `anon` por defecto. Toda función nueva debe revocar `anon` explícitamente si no es necesaria antes de iniciar sesión.
* **Sanitización Pre-LLM**: Ninguna API externa recibe datos identificativos personales.
* **Protección CSRF y Rate Limiting**: Limitación de peticiones por ventana deslizante en endpoints clave.
* **Gobernanza de Confidencialidad y Límite de Privacidad (Zero Leak Boundary)**:
  - **Capa Pública y Funcional**: El código fuente en `src/`, las páginas legales en producción (`/privacy`, `/terms`), la documentación técnica en `docs/` y las plantillas operativas en `commercial-validation/` forman la superficie técnica pública y reproducible.
  - **Capa Interna y Confidencial (`/internal/`)**: Toda la propiedad intelectual estratégica, modelos de negocio (`commercial/MIRATEA_COMMERCIALIZATION_BLUEPRINT_v0.1.md`), operativas de validación con familias (`commercial/MIRATEA_COMMERCIAL_VALIDATION_KIT_v0.1.md`), guiones de venta en vivo (`commercial/GUION_DEMO_MIRATEA.md`), presentaciones ejecutivas (`presentations/MIRATEA_Pitch_Deck.pptx`, `presentations/MIRATEA_OnePager_Tecnico.pdf`) y borradores legales editables (`legal/*.docx`) se gestionan en `/internal/`.
  - **Aislamiento Determinista por Git**: `/internal/`, formatos de oficina (`*.docx`, `*.pptx`, `*.xlsx`), PDFs no públicos y respuestas reales de familias están permanentemente ignorados en `.gitignore` para garantizar cero fugas de datos hacia GitHub.

---

# Analytics, Observabilidad & Telemetría (Arquitectura v1.2.0)

MIRATEA implementa una arquitectura de telemetría y analítica estrictamente desacoplada en `src/infrastructure/analytics/`, diseñada bajo los principios de **Zero-PII, Fail-Safe No Bloqueante, Privacidad Reforzada para Menores con Neurodivergencia y Desconexión de Proveedores**.

### 1. Principio de Separación de Capas
* **A. Observabilidad Técnica**: Monitoreo de errores no controlados, excepciones de cliente y SSR, Web Vitals y trazas de regresión. Adaptador Sentry (`SentryTelemetryProvider`) con fallback local en memoria y sanitización preventiva en `beforeSend`.
* **B. Product Analytics**: Métricas de activación, uso de rutinas, adopción del Rincón de Calma y funnels. Adaptador persistente Supabase (`SupabaseAnalyticsProvider`) con cola offline en `localStorage` (max 100 eventos) y adaptador opcional PostHog (`PostHogAnalyticsProvider`).
* **C. Business Analytics**: Suscripciones, leads de validación y registros familiares aislados exclusivamente en la base de datos PostgreSQL de Supabase. Prohibido almacenar métricas de negocio en Sentry.

### 2. Privacidad Absoluta y Protección de Menores (Zero-PII Guard)
Implementado en `privacy.guard.ts`:
* **Claves Prohibidas**: Rechazo automático de claves que contengan `name`, `email`, `phone`, `dni`, `clinical`, `diag`, `password`, `token`.
* **Valores Sanitizados**: Prohibición estricta de textos libres > 100 caracteres, emails, teléfonos y términos clínicos sensibles (`autismo`, `tea`, `tdah`, `diagnóstico`, `terapia`, `psicología`).
* **Sanitización de Errores Técnicos (`sanitizeError`)**: Neutralización de emails, teléfonos y DNI en mensajes de error y stack traces antes de registrar en observabilidad o despachar a Sentry.
* **Sanitización de URLs (`sanitizeUrl`)**: Eliminación de parámetros sensibles en query strings (`token`, `email`, `child_name`, `auth`).
* **Identidad Opaca**: Solo se admiten identificadores sintéticos (`familyId`, `childId` UUIDs). Prohibido taxativamente el uso de correos o nombres en `analytics.identify()`.

### 3. Registro y Taxonomía Centralizada de Eventos (Snake_Case)

| Evento | Categoría | Propiedades Permitidas | Sensibilidad |
| :--- | :--- | :--- | :--- |
| `app_opened` | Ciclo de Vida | `source`, `isPwa` | Baja |
| `page_viewed` | Navegación | `path`, `referrer` | Baja |
| `feature_used` | Adopción | `featureName` | Baja |
| `routine_created` | Rutinas | `taskCount` | Baja |
| `routine_task_completed`| Rutinas | `sparkEarned` | Baja |
| `routine_completed` | Rutinas | `taskCount`, `totalSparks` | Baja |
| `calm_space_opened` | Sensorial | `source` | Baja |
| `breathing_started` | Sensorial | `mode` | Baja |
| `breathing_completed` | Sensorial | `durationSeconds` | Baja |
| `emotion_logged` | Sensorial | `valence` (1..5), `energyLevel` (1..5) | Media (Anonimizado) |
| `goal_created` | Metas | `stepCount` | Baja |
| `goal_completed` | Metas | `totalSparks` | Baja |
| `goal_decomposition_used`| Metas IA | `targetCount` | Baja |
| `spark_earned` | Economía Sparks | `amount`, `reason` | Baja |
| `spark_spent` | Economía Sparks | `amount` | Baja |
| `reward_redeemed` | Premios | `cost` | Baja |
| `onboarding_started` | Onboarding | `totalSteps` | Baja |
| `onboarding_step_completed`| Onboarding | `stepId`, `stepIndex` | Baja |
| `activation_completed`| Onboarding | `durationSeconds` | Baja |
| `early_family_signup` | Validación | `billingCycle`, `childAgeRange` | Baja |

### 4. Error Boundaries Sensorialmente Adaptados
* **`src/app/error.tsx`**: Error Boundary de ruta de Next.js App Router con reporte automático a `analytics.error()` y diseño visual calmado (`#FAF9F7`, sin alarmismos visuales para el usuario neurodivergente).
* **`src/app/global-error.tsx`**: Error Boundary para fallos críticos en el Root Layout con interfaz tranquilizadora y botón de reinicio suave.

### 5. Resiliencia y Comportamiento Offline
* La aplicación encola eventos en `localStorage` (`miratea_analytics_queue`, cap 100) si la red no está disponible.
* Al recuperar conexión (`window.addEventListener('online')`), se vacía automáticamente la cola de forma no bloqueante hacia Supabase.
* Todos los métodos de `analytics` son **fail-safe**: si un proveedor externo falla o arroja una excepción, la UI de MIRATEA continúa funcionando sin degradación.

### 6. Tráfico Web de Páginas Públicas (v1.6.0)
* **Módulo**: `src/infrastructure/analytics/webTraffic.ts` + `src/components/analytics/WebTrafficTracker.tsx` (montado en el layout raíz).
* **Qué mide**: visitas (`$pageview` / `$pageleave`), origen (referrer y parámetros `utm_*`), dispositivo, navegador y país aproximado, con el SDK oficial `posthog-js` en PostHog EU.
* **Dónde**: SOLO en rutas públicas (`/landing`, `/login`, `/signup`, `/join`, `/ayuda`, `/privacy`, `/terms`, `/cookies`). `before_send` descarta cualquier evento fuera de ellas. Nunca en `/home`, `/dashboard` ni ninguna vista infantil o parental.
* **Privacidad**: `cookieless_mode: 'always'` (sin cookies ni localStorage; hash diario en servidor), `person_profiles: 'never'`, sin autocaptura, sin grabación de sesión, sin encuestas ni flags. De las URLs solo se conservan los `utm_*`. Divulgado en `/privacy` (sección 5) y `/cookies`.
* **Atribución**: la redirección de `/` a `/landing` conserva la query string. Enlaces de Instagram con UTM, p. ej. `https://miratea.es/landing?utm_source=instagram&utm_medium=bio&utm_campaign=perfil`.
* **Eventos de uso dentro de la app**: el proveedor HTTP `PostHogAnalyticsProvider` queda desactivado salvo opt-in explícito (`NEXT_PUBLIC_POSTHOG_PRODUCT_EVENTS=true`); la analítica de producto vive en Supabase (`analytics_events`).
* **Puesta en marcha**: secretos de GitHub `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` y `NEXT_PUBLIC_SENTRY_DSN` (inyectados en `.github/workflows/deploy.yml`) y activar "Cookieless server hash mode" en el proyecto PostHog. `NEXT_PUBLIC_POSTHOG_DEBUG=true` solo para pruebas locales.

### 7. Variables de Entorno de Telemetría (.env.local)
```env
# Telemetría & Observabilidad Técnica (Sentry / Fail-Safe)
NEXT_PUBLIC_SENTRY_DSN=

# Analítica de Producto (PostHog EU Cloud / Desacoplado Zero-PII)
NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=
NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com
# Opcional: enviar también eventos de uso de la app a PostHog (desactivado por defecto)
NEXT_PUBLIC_POSTHOG_PRODUCT_EVENTS=false
```

# Rendimiento

* **Modo Estático Instantáneo**: Carga en < 50ms sin dependencia de red para demostraciones.
* **Compilación Turbopack**: Tiempo de arranque en desarrollo < 1200ms.
* **Optimización PWA**: Service Worker (`/miratea/sw.js`) para soporte offline.

---

# Estado Actual

* **Funcionalidades Completadas**: 100% del core de la aplicación (Rutinas, Rincón de Calma, Diario Emocional, Informes PDF, Brandbook interactivo).
* **Calidad de Código**: 0 errores de TypeScript, 0 advertencias de ESLint, 180/180 pruebas unitarias pasando (36 archivos).
* **Temporada activa**: Navidad 2026 (1 dic 2026 – 6 ene 2027) con decoración opcional y regalo de agradecimiento único.

---

# Roadmap

1. **Stripe sin servidor**: portar checkout, portal y webhooks a Edge Functions cuando se llenen las 20 plazas beta.
2. **Memoria semántica de Lumi**: crear de verdad `companion_embeddings` y `match_companion_memories` (migración 20260727 nunca ejecutada).
3. **Módulo de Análisis Avanzado de Tendencias**: Métricas gráficas agregadas para terapeutas.
4. **Sincronización Multi-Dispositivo Real-time**: Actualizaciones en vivo de rutinas mediante Supabase Realtime Channels.

---

# Decisiones Técnicas

### Registro Cronológico Retroactivo de Decisiones

* **2026-06-01 — Principios de Diseño Neurodiversity-First**:
  - **Descripción**: Eliminación total de rachas (*streaks*), comparaciones sociales, puntuaciones negativas y regresión de avatares.
  - **Motivo**: Evitar el rechazo sensorial y la ansiedad por inactividad en niños con TEA y TDAH.
  - **Alternativas descartadas**: Mecánicas estándar de gamificación con rachas de días consecutivos y tablas de clasificación.
  - **Consecuencias**: El sistema utiliza un modelo de avance incremental acumulativo que celebra el esfuerzo sin castigos.

* **2026-06-15 — Adopción de PostgreSQL con Row Level Security (RLS)**:
  - **Descripción**: Implementación de Supabase PostgreSQL con políticas de aislamiento multitenant a nivel de fila mediante `family_id`.
  - **Motivo**: Garantizar el cumplimiento estricto de privacidad para los datos sensibles de los menores y sus familias.
  - **Alternativas descartadas**: Base de datos relacional monolítica centralizada sin RLS.
  - **Consecuencias**: Todas las consultas quedan aisladas automáticamente por contexto de sesión con políticas RLS enforced.

* **2026-07-05 — Creación del Middleware de Sanitización PII (`PiiSanitizer`)**:
  - **Descripción**: Obfuscación y anonimización de nombres propios y marcadores personales por tokens opacos (`[CHILD_NAME]`, `[FAMILY_NAME]`) previo al envío a motores de IA externos.
  - **Motivo**: Cumplimiento riguroso de normativas internacionales de protección infantil (COPPA y GDPR-K).
  - **Alternativas descartadas**: Enviar prompts directamente con nombres reales del usuario a los modelos de lenguaje.
  - **Consecuencias**: Transmisión 100% anonimizada hacia APIs de IA externas (Groq, Gemini, Anthropic) y restauración local de nombres en la interfaz del cliente.

* **2026-07-18 — Integración de la Web Audio API (Sintetizador 432Hz)**:
  - **Descripción**: Generación de sonido armónico en el temporizador visual de respiración *Box Breathing 4-4-4-4*.
  - **Motivo**: Proveer una señal sonora sutil y relajante sin depender del procesamiento o carga de archivos de audio pesados.
  - **Alternativas descartadas**: Reproductor HTML5 tradicional cargando archivos MP3/WAV estáticos.
  - **Consecuencias**: Respuesta auditiva instantánea, ultra ligera e insensible a fallos de red.

* **2026-07-27 — Arquitectura Dual-Adapter (`Static` vs `Supabase`)**:
  - **Descripción**: Creación de la interfaz `DataService` con una implementación estática en memoria y un adaptador de producción en Supabase.
  - **Motivo**: Permitir demostraciones interactivas instantáneas en 1-clic sin requerir conexión a servidor ni credenciales previas.
  - **Alternativas descartadas**: Requerir autenticación obligatoria y base de datos activa para todas las vistas.
  - **Consecuencias**: Capacidad de ejecutar el producto 100% offline o en modo demo local sin fricción.

* **2026-08-12 — Rediseño Sensorial y Pasos Dinámicos en el Panel de Sugerencia de Aventuras (`GoalProposalModal`)**:
  - **Descripción**: Rediseño integral de `GoalProposalModal.tsx` adaptándolo a la paleta cálida y sensorial de MIRATEA (`#FAF9F7`, bordes suaves, sombras `shadow-2xl`, botones Warm Bloom y tipografía `font-display`). Incorporación de selector de número de pasos (`2..6`), botón interactivo `+ Añadir otro paso` para ampliación dinámica y eliminación individual de micropasos.
  - **Motivo**: Eliminar la desalineación estética del modo oscuro estricto anterior y la restricción rígida a 3 pasos fijos que limitaba las aventuras propuestas por los niños.
  - **Alternativas descartadas**: Mantener modales oscuros desacoplados del sistema de diseño o limitar los micropasos a arreglos de longitud fija sin interacción del usuario.
  - **Consecuencias**: Experiencia de propuesta de metas coherente, flexible y altamente accesible tanto para niños como para padres.

* **2026-08-12 — Flujo Parental de Aprobación de Premios y Asignación de Sparks en 1-Clic**:
  - **Descripción**: Rediseño del flujo de peticiones de recompensas en `RewardsDashboardPage.tsx` y `useRewardRequests.ts`, implementando un modal interactivo de aprobación de 1-clic (`ApprovalModal`) donde los padres asignan o editan el coste exacto en Sparks directamente al aprobar la propuesta, añadiéndola al catálogo activo y deduciendo los Sparks sin borrar ni recrear el premio.
  - **Motivo**: Corregir la fricción anterior donde los premios propuestos por los niños se creaban automáticamente con un coste fijo mínimo o forzaban al padre a borrar y recrear la recompensa.
  - **Alternativas descartadas**: Permitir que las propuestas de los niños fijen costes definitivos sin supervisión o forzar la recreación manual del premio.
  - **Consecuencias**: Gestión de recompensas fluida, colaborativa y transparente entre padres e hijos.

* **2026-08-12 — Reubicación de Ajustes Globales (Fuente de Lectura & Menos Efectos) y Estandarización de Sparks ✦**:
  - **Descripción**: Migración de la opción de fuente adaptada para dislexia (`OpenDyslexic`) desde la pantalla de respiración (`CalmModeModal`) a la pestaña general de Ajustes (`Tab 5 / profile`). Eliminación del botón "Menos efectos" de la barra superior derecha del header e integración en la pestaña de Ajustes. Estandarización obligatoria del término **Sparks ✦** como moneda principal del sistema (reemplazando cualquier mención a "chispas").
  - **Motivo**: Centralizar todas las preferencias globales de accesibilidad y personalización visual en una única sección de Ajustes clara, manteniendo la barra superior limpia y el vocabulario unificado.
  - **Alternativas descartadas**: Dispersar ajustes de accesibilidad en modales de respiración o mantener controles duplicados en el header principal.
  - **Consecuencias**: Interfaz más limpia, consistencia terminológica absoluta y experiencia de configuración accesible centralizada.

* **2026-08-12 — Restricción de Acceso al Brand Book (Privacidad Institucional)**:
  - **Descripción**: Eliminación del enlace público al Brand Book en la pantalla de autenticación (`/miratea/login`). La ruta `/miratea/brandbook` queda restringida a uso interno corporativo y no es accesible para clientes finales.
  - **Motivo**: Proteger los activos de marca e identidad corporativa de Solutech frente al acceso no autorizado de usuarios finales.
  - **Alternativas descartadas**: Mantener el Brand Book visible en el pie de la pantalla de login para cualquier usuario.
  - **Consecuencias**: Mayor privacidad de los recursos de diseño de la empresa y pantalla de login limpia y enfocada en la autenticación.

* **2026-08-12 — Actualización de Iconografía Profesional (`lucide-react`)**:
  - **Descripción**: Reemplazo de emojis planos y símbolos de texto en la barra de navegación inferior, el header, la pestaña de Ajustes, los botones de acción rápida y los modales de respiración por iconos vectoriales profesionales y sobrios de la librería `lucide-react` (`Home`, `CheckCircle2`, `Compass`, `Heart`, `Settings`, `Gift`, `BookOpen`, `MessageSquare`, `Award`, `Clock`, `Wind`, `Mic`, `Palette`).
  - **Motivo**: Elevar la calidad estética y coherencia visual del infoproducto a un estándar profesional idéntico al del catálogo de premios y paneles de administración, reduciendo el desorden sensorial que generaba el uso masivo de emojis de texto.
  - **Alternativas descartadas**: Mantener caracteres unicode o emojis genéricos en la interfaz principal.
  - **Consecuencias**: Aspecto mucho más pulido, elegante, accesible e integrado con el sistema de diseño de MIRATEA.

* **2026-08-12 — Sistema de Anclajes Anatómicos y Rediseño Sensorial del Armario de Avatares**:
  - **Descripción**: Implementación de una matriz de anclajes anatómicos (`ANCHOR_MAP`) en `ChildAvatar.tsx` calibrada por par de `(baseEmoji, accessory)` para posicionar exactamente los auriculares, coronas, gafas y sombreros sobre la cabeza, ojos y orejas de cada uno de los 12 animales base (`🐒`, `🦊`, `🐼`, `🐨`, `🦁`, `🐯`, `🐸`, `🐰`, `🐙`, `🦄`, `🦖`, `🦉`). Rediseño del modal del Armario (`CustomizationModal.tsx`) con previsualizador radial animado, tarjeta de vista previa flotante con auras de luz y reajuste de la escala de accesorios de Lumi (`CompanionBlob.tsx`) por etapa de crecimiento.
  - **Motivo**: Eliminar los fallos de superposición donde los accesorios flotaban fuera de la cabeza o cubrían la cara de los animales (ej. mono con auriculares en el cuello) y ofrecer una experiencia lúdica, estimulante y divertida para los niños.
  - **Alternativas descartadas**: Mantener posiciones CSS porcentuales genéricas idénticas para animales con diferentes formas de cabeza.
  - **Consecuencias**: Alineación anatómica perfecta en cualquier sistema operativo, estética enriquecida y mayor interacción lúdica infantil.

* **2026-08-12 — Inmutabilidad Constitucional del Ícono Oficial de MIRATEA y Presencia Global**:
  - **Descripción**: Definición como regla inmutable del proyecto de que el icono oficial de MIRATEA (`public/icon.svg`, `public/favicon.ico`, `public/icon-192x192.png`, `public/icon-512x512.png`, `src/components/ui/MiraLogo.tsx`) es **definitivo, permanente e inalterable** salvo indicación explícita del usuario. Configuración obligatoria como Favicon universal, icono de app instalable PWA (`manifest.ts`) e insignia visual institucional en pantallas de autenticación y navegadores.
  - **Motivo**: Consolidar la identidad visual del producto, evitar alteraciones accidentales del logo por parte de futuros agentes/refactorizaciones y garantizar coherencia total en todas las plataformas.
  - **Alternativas descartadas**: Permitir la generación o sustitución automatizada del logo institucional.
  - **Consecuencias**: Protección absoluta del activo de marca principal de MIRATEA y presencia visual estandarizada en todos los entornos.

* **2026-08-12 — Catálogo Ilustrado y Selector Categorizado de Iconos de Recompensas (`RewardIconPicker`)**:
  - **Descripción**: Sustitución de los símbolos monocromáticos rígidos (`☆`, `✈`, `☘`, `✎`) por un catálogo estructurado de emojis expresivos y coloridos clasificados en 3 categorías temáticas en `RewardIcons.ts` (`Salidas y Comida 🍦`, `Juegos y Tiempo Libre 🎮`, `Premios y Privilegios ⭐`). Creación del componente `RewardIconPicker.tsx` con filtros por categoría, tarjeta de vista previa flotante en tiempo real y compatibilidad con emojis personalizados.
  - **Motivo**: Eliminar la baja calidad visual de los símbolos monocromáticos anteriores y ofrecer una representación altamente motivadora y clara de los premios reales en la dinámica familiar.
  - **Alternativas descartadas**: Mantener caracteres de texto planos monocromáticos.
  - **Consecuencias**: Creación y edición de recompensas mucho más visual, atractiva, motivadora e intuitiva tanto para niños como para padres.

* **2026-08-12 — Fase 2: Motor Abierto de Avatares Vectoriales Gamificados (`@dicebear/core` + `@dicebear/collection`)**:
  - **Descripción**: Integración de las librerías open-source `@dicebear/core` y `@dicebear/collection` en `ChildAvatar.tsx` y `CustomizationModal.tsx`, sustituyendo los emojis planos por **ilustraciones vectoriales SVG dinámicas** (`adventurer`, `bottts`, `funEmoji`, `lorelei`). Creación de 14 configuraciones de personajes gamificados (`Zorro Felix`, `Panda Max`, `LumiBot 3000`, `Mago de la Calma`, `Dino Hero`, `Espacial`, etc.) con renders vectoriales fluidos y superposición precisa de accesorios.
  - **Motivo**: Cumplir con la Fase 2 del plan de mejora reemplazando completamente los emojis de texto por una biblioteca gráfica gamificada, interactiva y divertida que no aburra a los niños.
  - **Alternativas descartadas**: Depender de emojis del sistema operativo.
  - **Consecuencias**: Estética de videojuego infantil de alta gama, renderizado SVG 100% vectorial nítido en cualquier resolución y cero problemas de desalineación.

* **2026-08-17 — Auditoría de Seguridad Pre-Inversores, Hardening de Privacidad PII y Sincronización Runtime**:
  - **Descripción**: Confirmación del modelo de Aislamiento por Autenticación de Rol (`parent` vs `child`) eliminando el componente flotante `ParentPinModal`. Eliminación de fallbacks cliente que exponían llaves `NEXT_PUBLIC_GROQ_API_KEY` en el navegador en la creación/edición de metas. Anonimización total mediante `PiiSanitizer` de mensajes e historial de usuarios en `/api/companion/chat`. Integración del listener de sincronización offline `OfflineSyncListener` en `RootLayout`. Estandarización de la denominación oficial **Sparks ✦** y refactorización del tipo interno `routine_streak_milestone` a `routine_constancy_milestone`.
  - **Motivo**: Corregir vulnerabilidades de seguridad crítica, filtración de llaves secretas y datos PII identificados en la auditoría senior pre-inversores.
  - **Alternativas descartadas**: Forzar modales de PIN redundantes sobre usuarios ya autenticados en su rol parental o permitir peticiones IA directas desde el frontend cliente.
* **2026-08-21 — Commercial Product Release v1.1.0: Integración del Blueprint y Commercial Validation Kit**:
  - **Descripción**: Integración de la arquitectura de validación comercial basada en `MIRATEA_COMMERCIALIZATION_BLUEPRINT_v0.1.md` y `MIRATEA_COMMERCIAL_VALIDATION_KIT_v0.1.md`. Creación de la carpeta `commercial-validation/` (`VALIDATION_PLAN.md`, `HYPOTHESES.md`, `METRICS.md`, `EXPERIMENTS.md`, `DECISIONS.md`, `CUSTOMER_INSIGHTS.md`, `INTERVIEWS/`, `COMMERCIAL/`). Desarrollo de la Landing Page pública en `/landing` ("Menos recordatorios. Más autonomía.", 3 pilares comerciales, ciclo de valor infográfico, tabla de pricing experimental 4,99€ / 7,99€ / 9,99€ y modal de captación Early Families). Publicación de páginas legales en `/privacy`, `/terms` y `/cookies` con `LegalFooter.tsx`. Implementación de analítica de telemetría (`tracker.ts`), guía de activación en <10 min (`OnboardingGuide.tsx`), widget de feedback familiar (`FeedbackWidget.tsx`) y migración SQL de Supabase. Sincronización de versión a `1.1.0` en `package.json`, `public/sw.js` y `CHANGELOG.md`.
  - **Motivo**: Convertir la aplicación técnica MIRATEA en un infoproducto comercial estructurado y listo para mercado con evidencias empíricas de disposición a pago.
  - **Alternativas descartadas**: Mantener la app sin landing comercial ni marco operativo de validación con familias externas.
  - **Consecuencias**: Producto 100% preparado para la cohorte fundadora Early Families.

---

# Problemas Conocidos

* **Aviso de Deprecación en Next.js 16**: El archivo `middleware.ts` muestra un aviso recomendando la convención `proxy` en futuras versiones de Next.js. El código actual funciona correctamente sin afectar el rendimiento.
* **Exportación estática en GitHub Pages (sin servidor)**: con `output: 'export'` Next.js desactiva las rutas `/api/*` y el middleware.
  - Resuelto para la IA (v1.7.0): `callAi()` (`src/lib/ai/aiGateway.ts`) usa las Edge Functions de Supabase `decompose` y `companion-chat`. Exigen sesión, limitan el uso (`public.ai_usage`: 10/min y 100/día para metas, 12/min y 300/día para Lumi) y anonimizan los datos del menor.
  - Responden con IA gracias a los secretos `GROQ_API_KEY` y `GEMINI_API_KEY` (añadidos el 2026-12-17 en Supabase → Edge Functions → Secrets). Sin ellos responden con la plantilla de respaldo y la app sigue funcionando.
  - Stripe (checkout, portal y webhooks) sigue sin funcionar en producción. No afecta mientras haya plazas beta gratuitas; cuando haga falta, se portará a Edge Functions.
  - La protección de rutas depende de las comprobaciones de sesión en el cliente y del RLS.
* **Historial de migraciones desalineado (detectado 2026-12-08)**: 008, 009, 20260821, 20260823 y 20260727 constaban como aplicadas en Supabase sin que sus objetos existieran (probablemente por un `migration repair` al sincronizar el historial). 20260821 se restauró con `20261207234758_restore_commercial_validation_tables.sql`; 008, 009 y 20260823 quedan cubiertas por `20261208001306_security_hardening_parent_pin.sql`. La memoria vectorial de Lumi (20260727: `companion_embeddings`, `match_companion_memories`) sigue sin existir; el código la trata como opcional.
* **Rutas `/api/auth/verify-pin` y `/api/auth/reset-pin`**: ya no se usan en modo Supabase (el PIN vive en la base de datos con bcrypt). Se conservan para el modo demo y un posible despliegue con servidor; su hash SHA-256 no es compatible con el nuevo PIN.
* **Esquema `family_hub` en la misma base de datos**: proyecto antiguo en desuso (bebés, alimentación, alérgenos, vacunas). Desde el 2026-12-08 no tiene acceso desde la API (`20261208001453_disable_family_hub_api_access.sql`), pero sus datos se conservan. Si no se van a necesitar, se pueden exportar y borrar.
* **Medición de tráfico**: desde v1.10.0 las visitas van al proyecto PostHog **MIRATEA (266719, EU)**, cuyo token público está en `src/infrastructure/analytics/webTraffic.ts` y solo se usa en `miratea.es`. En ese proyecto están activados "Cookieless server hash mode" (2026-12-17) y el dominio autorizado `https://miratea.es`. El proyecto 266843 (organización "Solutech - AeroGym") ya no se usa para MIRATEA.

---

# Historial Relevante

### Evolución Histórica del Proyecto por Fases

* **Fase 1 (Fundación & Autenticación Multitenant)**:
  - Definición de la visión Neurodiversity-First.
  - Configuración del esquema relacional en PostgreSQL con políticas RLS.
  - Creación de perfiles familiares y autenticación segura con Supabase Auth SSR.
* **Fase 2 (Gestión de Rutinas & Mascotas Inmutables)**:
  - Desarrollo de los tableros visuales de rutinas adaptativas sin rachas punitivas.
  - Sistema de acompañamiento del avatar *Lumi* con inmutabilidad de experiencia alcanzada.
  - Mecánica afirmativa de Sparks ✦ y medallas acumulativas.
* **Fase 3 (Autorregulación Sensorial & Rincón de Calma)**:
  - Implementación del *Rincón de Calma* accesible en 1-clic.
  - Desarrollo del temporizador visual de respiración guiada *Box Breathing 4-4-4-4*.
  - Integración de síntesis sonora a 432Hz mediante la Web Audio API nativa.
* **Fase 4 (Descomposición de Metas con IA Anonimizada)**:
  - Implementación de `/api/decompose` para la desintegración de objetivos complejos en micropasos.
  - Integración del middleware `PiiSanitizer` para la anonimización de nombres de menores pre-LLM.
  - Generador de relatos e historias interactivas de calma (*StoryGenerator*).
* **Fase 5 (Informes Terapéuticos & Portabilidad GDPR)**:
  - Desarrollo del motor de exportación de informes emocionales en PDF (`jspdf`), CSV y JSON.
  - Aislamiento y protección mediante Autenticación de Rol Parental (`role: 'parent'`).
  - Cumplimiento de portabilidad total según GDPR Art. 20.
* **Fase 6 (Gold Release v1.0 & Rebranding MIRATEA by Solutech)**:
  - Evolución estratégica global a **MIRATEA by Solutech**.
  - Adopción del Isotipo Canónico Oficial **Beacon Star** (`public/icon.svg`).
  - Creación del Brand Book interactivo oficial en `/miratea/brandbook` y documento maestro `docs/BRANDBOOK.md`.
  - Sistema de PIN parental personalizable con invisibilidad en pantalla, verificación de contraseña de cuenta, protección anti fuerza bruta (RateLimiter) y recuperación mediante token/código seguro por correo (soporte PKCE `?code=...` y almacenamiento en `sessionStorage` para persistencia tras refresco manual F5).
  - Resiliencia de sesión en `SupabaseAuthAdapter` (`.maybeSingle()` con fallbacks para `Profile` y `Family`) evitando bloqueos de interfaz o cargadores colgados.
  - Cobertura completa de verificación por PIN parental en todas las acciones de Premios (aprobación, cobro de Sparks, rechazo, creación, edición y eliminación de recompensas).
  - Auditoría integral de seguridad, eliminación de credenciales de prueba y formalización del licenciamiento comercial propietario.
* **Fase 7 (Decoupled Analytics, Observability & Groq Migration Release v1.2.0)**:
  - Fachada desacoplada de Analytics & Observabilidad Zero-PII (`src/infrastructure/analytics/`).
  - Error Boundaries adaptados sensorialmente (`src/app/error.tsx`, `src/app/global-error.tsx`).
  - Migración del proveedor Groq ante la descatalogación de `llama-3.1-8b-instant` y `llama-3.3-70b-versatile` hacia el modelo de alta velocidad `openai/gpt-oss-20b`.
  - Calibración de streaming SSE y tokens de razonamiento (`reasoning_effort: 'low'`, `max_tokens: 500`) preservando el filtrado Zero-PII en el chat de Lumi y soporte JSON estricto en `/api/decompose`.
  - Sincronización y validación de la clave de producción `GROQ_API_KEY` en `.env.local` y variables de entorno del ecosistema.
* **Fase 8 (Family Guide & Knowledge Architecture Release v1.3.0)**:
  - Creación del Centro de Ayuda y Guía Completa de la A a la Z en `/ayuda` (con soporte y redirección desde `/guide`).
  - Cobertura pedagógica estructurada en 11 áreas temáticas: Filosofía neurodivergente sin punición, Registro parental paso a paso, Gestión familiar y códigos de 8 caracteres para vincular a menores, Mascota Lumi inmutable, Rutinas visuales amables, Desintegrador de metas con IA y Zero-PII, Moneda Sparks ✦ y premios de 1-clic con PIN, Rincón de Calma con audio armónico a 432Hz y Box Breathing 4-4-4-4, PIN parental de 4 dígitos, Accesibilidad sensorial adaptada (OpenDyslexic y Menos Efectos) y Preguntas Frecuentes.
  - Componentes modulares accesibles: `GuideNav` (filtros con chips), `GuideStepCard` (pasos distinguidos por roles) y `GuideFaq` (acordeones desplegables).
  - Integración del icono de ayuda y puntos de acceso: Botón con icono `HelpCircle` en la cabecera del panel parental (`/dashboard`), tarjeta formativa en `/dashboard/family`, botón destacado en la Pestaña de Ajustes (`Tab 5 / profile` en `/home`), enlace en `LegalFooter` y guías en pantallas de autenticación (`/login`, `/signup`, `/join`).
* **Fase 9 (Custom Domain & Production Architecture Release v1.3.1)**:
  - Vinculación canónica del dominio oficial de producción `miratea.es` (Apex y `www.miratea.es` con servidores autoritativos IONOS y registros DNS A/AAAA/CNAME hacia GitHub Pages).
  - Creación de `public/CNAME` persistente para regeneración continua en pipelines de GitHub Actions (`output: 'export'`).
  - Migración limpia de `basePath` de `/miratea` a la raíz vacía `''` (`process.env.NEXT_PUBLIC_BASE_PATH || ''`) eliminando el subpath innecesario en producción.
  - Estandarización de metadatos SEO y OpenGraph (`https://miratea.es`), URLs de Twitter, Web App Manifest (`start_url: '/'`, `scope: '/'`), Service Worker (`/sw.js`, `miratea-v1.3.1`) y rutas relativas de activos institucionales y logos.
  - Actualización de redirecciones de autenticación parental y confirmación de PIN en la raíz del dominio.
* **Fase 10 (Emotional Worlds Sensory Atmosphere & Accessibility Release v1.3.2)**:
  - Eliminación de fondos oscuros accidentales (`dark:from-*-950`) en la pantalla de inicio infantil (`/home`) causados por la preferencia de modo oscuro a nivel de sistema.
  - Preservación inmutable del fondo base sensorial cálido `#FAF9F7` (`bg-stone-50`) con contraste tipográfico AAA.
  - Nueva capa de ambientación sutil `WorldAtmosphere.tsx` con halo difuso superior (`auraGradient`) y partículas flotantes temáticas de baja opacidad (25%-40%) con `pointer-events-none`.
  - Integración con `silentMode` (Menos Efectos y Animaciones) y `prefers-reduced-motion` para desactivación instantánea de movimiento.
  - Píldoras de mundo y controles con contraste pulido. Actualización del Service Worker a `miratea-v1.3.2`.
* **Fase 10 (Institutional Outreach & Regional Validation Campaign)**:
  - Ejecución integral y automatizada de la campaña de outreach institucional a 20 asociaciones clave de neurodivergencia (TEA, TDAH, Altas Capacidades) de la Región de Murcia desde la cuenta corporativa oficial `xavi@miratea.es`.
  - Aplicación estricta de guardarraíles operativos: deduplicación territorial y de buzones (fusión de sedes ASTEAMUR Lumbreras/Murcia, reserva de buzón secundario ADAHI), espaciado escalonado seguro (180 segundos por envío vía SMTP IONOS), verificación continua de bandeja de entrada IMAP y enlaces canónicos oficiales a `https://miratea.es`.
  - Entrega exitosa de 15 envíos (93.75%), detección y catalogación de 1 rebote técnico de servidor (Lorca Activa TDAH), 1 contacto deduplicado en reserva y 2 solicitudes estructuradas preparadas para formulario web (FEAADAH y aMuACI).
  - Trazabilidad y gobernanza archivadas en `commercial-validation/OUTREACH_ASOCIACIONES_MURCIA.md` y `commercial-validation/outreach_log.json`.
* **Organización y Blindaje de Activos Confidenciales y Multi-dispositivo**:
  - Integración y ordenación de documentación interna, estratégica y comercial en el directorio protegido `/internal/`.
  - Blindaje completo en `.gitignore` bloqueando `/internal/` y formatos ofimáticos confidenciales.
  - Higiene Git multi-dispositivo: des-rastreo de binarios de caché Python (`.pyc`), resolución limpia de marcadores de merge en `.gitignore`, incorporación de `.gitattributes` para normalización LF y exclusión de configuraciones de IDE (`.vscode/`, `.idea/`).
  - Despliegue continuo GitHub Pages: blindaje explícito de permisos `id-token: write` y `pages: write` a nivel de job en `.github/workflows/deploy.yml` para autorización OIDC de Pages.
* **Estrategia Audiovisual y Lanzamiento en Instagram (`@miratea.app`)**:
  - Activación del canal oficial de difusión educativa y familiar `@miratea.app` con bio y enlace directo a la web oficial `https://miratea.es`.
  - Documentación de la trilogía de videos de presentación generados con Google Omni y Veo bajo estética sensorial `#FAF9F7` y principios *Neurodiversity-First*: Video 1 (Rutinas visuales matutinas sin fricción), Video 2 (Desintegrador de metas con IA y Rincón de Calma a 432Hz) y Video 3 (Progreso acumulativo con Sparks ✦ y compañerismo inmutable con Lumi).
  - Gobernanza de copys, guiones, dirección de arte Veo/Omni y calendario editorial archivados en `commercial-validation/marketing/INSTAGRAM_STRATEGY.md`.
  - Enlace al perfil de Instagram integrado en el pie de página (`src/components/ui/LegalFooter.tsx`).
* **Fase 11 (AI Step Decomposition & Reliability Release v1.3.3)**:
  - Reparación integral del motor de descomposición de metas con IA (`/api/decompose`): incorporación de `reasoning_effort: 'low'` y aumento a 4.000 max_tokens para el modelo de razonamiento `openai/gpt-oss-20b` en Groq, eliminando la sobrecarga de miles de tokens de pensamiento interno y el error de validación JSON `400 json_validate_failed`. Rendimiento verificado en 1,4s para 21 pasos.
  - Blindaje en `MicrotaskEngine`: normalización del schema JSON en el prompt y retorno de `null` en `parseDecompositionResponse` ante microtareas vacías para activar determinísticamente el generador de pasos de respaldo (`fallbackDecomposition`).
  - Protección de vistas (`new/page.tsx` y `edit/page.tsx`): comprobación de pasos no vacíos antes de asignar en la revisión de objetivos y reactividad asíncrona de `childId` con `useEffect`.
  - Actualización de fallbacks: actualización de Gemini a `gemini-2.0-flash` y soporte para Anthropic (`claude-3-haiku-20240307`).
  - Gobernanza PWA y suite de tests: actualización de caché a `miratea-v1.3.3` en `public/sw.js` y 161/161 pruebas superadas (32 archivos).
* **Fase 12 (Stripe Subscriptions, Early Access 20-Families Live Counter & Credentials Governance v1.4.0)**:
  - Integración de pasarela de pago Stripe (Checkout Sessions, Customer Portal y Webhooks `/api/stripe/*`).
  - Modalidad Dual: Modo Simulado inteligente (Zero-Config para desarrollo offline y demo) y Modo Real con Stripe Test/Live API.
  - Conexión y verificación directa con Stripe API verificada en EUR y sesión de Checkout generada con éxito.
  - Erradicación de datos simulados/mock: contador de plazas Early Access (límite 20 familias) conectado en tiempo real a Supabase PostgreSQL mediante la RPC `get_family_count()`.
  - Migración `family_subscriptions` aplicada y verificada en el proyecto `vrdurepiazvavuvmeoth`.
  - Sincronización del historial de migraciones Supabase: alineadas las 6 migraciones remotas en `supabase/migrations/` resolviendo el error del check run de Supabase Preview en GitHub.
  - Gobernanza estricta de credenciales en `C:\Users\xavia\Documents\GitHub\.env` como Single Source of Truth para API keys y tokens.
  - Gobernanza PWA y suite de tests: 164/164 pruebas superadas en 33 archivos, build estático limpio y SW en `miratea-v1.4.0`.

* **Fase 13 (Winter Season & Seasonal Gifts v1.5.0)** — 2026-12-07:
  - Tema navideño opcional en `/home`: aura invernal y nieve lenta (`SeasonalAtmosphere`), etiqueta "❄ Felices fiestas" y ajuste "Decoración de Navidad" en la Pestaña de Ajustes (`Tab 5 / profile`).
  - Regalo único Navidad 2026 para perfiles infantiles: logro "Estrella de Invierno 2026", piel exclusiva de Lumi "Aurora Invernal" (con copos de luz en `CompanionBlob`), accesorio exclusivo "Bufanda de Invierno" y 25 Sparks ✦ (`SeasonalGiftOverlay`, `useSeasonalGift`).
  - Sección "Logros especiales" en Ajustes. Sin migraciones de base de datos.
  - Suite de tests: 171/171 en 34 archivos (nuevo `seasonalEvents.test.ts`). SW en `miratea-v1.5.0`.

* **Fase 14 (Beta Families & Web Traffic Analytics v1.6.0)** — 2026-12-07:
  - Las 20 primeras familias son familias beta con MIRATEA gratis de por vida (DEC-003); oferta, landing y documentos comerciales alineados. Corregido el precio mensual equivalente del plan anual (3,33 €).
  - Medición de tráfico web solo en páginas públicas con PostHog EU sin cookies; conservación de UTM en la redirección raíz; secretos de PostHog y Sentry inyectados en el despliegue; política de privacidad y de cookies actualizadas.
  - Suite de tests: 175/175 en 35 archivos (nuevo `webTraffic.test.ts`). SW en `miratea-v1.6.0`.

* **Fase 15 (Security Hardening & Parent PIN v1.7.0)** — 2026-12-08:
  - Auditoría de la base de datos de producción: migraciones marcadas como aplicadas sin ejecutar, funciones SECURITY DEFINER ejecutables sin sesión y perfiles que podían cambiar su propio rol o familia.
  - Tablas de validación comercial restauradas (`analytics_events`, `early_family_leads`, `feedback_responses`): el formulario de la landing y el widget de opiniones vuelven a guardar datos.
  - PIN parental real en la base de datos (bcrypt, pausa tras 5 intentos, creación guiada si no existe, cambio con contraseña). El modal ya no acepta cualquier PIN en producción.
  - Consentimiento legal registrado en la misma transacción que crea la familia.
  - Sparks ✦: solo padres de la misma familia pueden darlas; regalo de temporada validado en servidor (`claim_seasonal_gift`).
  - IA en producción: Edge Functions `decompose` y `companion-chat` (sesión obligatoria, límite de uso en `public.ai_usage`, anonimización), desplegadas en Supabase, y `callAi()` en el cliente.
  - Esquema `family_hub` (proyecto antiguo en desuso) sin acceso desde la API.
  - Token público de PostHog en `webTraffic.ts` (solo en `miratea.es`): la medición de tráfico funciona sin secretos en GitHub.
  - Reglas nuevas para agentes en `CLAUDE.md` y `AGENTS.md` (despliegue estático, seguridad en Supabase, migraciones sincronizadas) e instrucciones del Project en `docs/PROJECT_INSTRUCTIONS.md`.
  - Lenguaje: moneda unificada como Sparks ✦ (se eliminan "estrellas" y "Chispas de esfuerzo") y textos de la landing y de la app sin urgencia ni presión.
  - Suite de tests: 180/180 en 36 archivos (nuevos tests de entrega única del regalo, de `callAi` y del token de tráfico). SW en `miratea-v1.7.0`.
* **Fase 16 (Goal Follow-up & Co-creation v1.8.0)** — 2026-12-17:
  - Problema: 5 de 5 objetivos activos llevaban más de 3 días sin avanzar y nadie se enteraba (la detección usaba `updated_at` y solo la veía Lumi).
  - Seguimiento real: `goals.last_progress_at` (se actualiza al completar un paso). A los 3 días sin avance (`STALL_DAYS`, `src/lib/goals/goalFollowUp.ts`) Lumi pregunta al niño: «lo hago hoy», «me cuesta», «quiero ayuda» o «mejor otro momento» (pausa amable, `paused_reason = child_rest`). «Me cuesta» ofrece partir el paso en trocitos (`split_goal_step`, IA con alternativa local).
  - El niño siempre ve cuánto le queda: «Te quedan 2 pasos y 10 Sparks ✦ para terminarlo».
  - Panel de padres (`/dashboard/goals`) por secciones: «Necesitan un empujón» (mandar un ánimo que entrega Lumi, partir el paso, pausar), propuestas del niño, propuestas esperando al niño, en marcha, en pausa y conseguidos. Límite de autonomía configurable.
  - Co-creación: el niño puede crear objetivos solo (con ideas de Lumi o plantillas); los padres pueden proponerle uno («Que lo vea antes de empezar») y el niño lo acepta, lo cambia o dice «ahora no».
  - Migración `20261217120220_goal_followup.sql` (aplicada en producción): columnas `last_progress_at`, `origin`, `paused_reason`, `child_checkin`; tabla `goal_encouragements`; RPCs `create_child_goal`, `goal_child_checkin`, `set_goal_paused`, `split_goal_step`, `respond_goal_proposal`, `take_goal_encouragements`, `child_goal_spark_limit`.
  - Centro de ayuda (sección 6) reescrito con el nuevo flujo.
  - Suite de tests: 192/192 en 37 archivos (nuevo `goalFollowUp.test.ts`). SW en `miratea-v1.8.0`.
* **Fase 17 (Family Challenges v1.9.0)** — 2026-12-17:
  - Retos comunes que crean los padres y a los que aporta toda la familia (`/dashboard/challenges` y pestaña Objetivo del niño). Componentes en `src/components/challenges/`, reglas y textos en `src/lib/challenges/challengeLogic.ts`, adaptadores `Static`/`Supabase` en `src/lib/challenges/adapters/`.
  - Sin competición: avance común, historial de quién ha aportado, ningún recuento por persona.
  - Sparks ✦ por aportación (0–5) para los niños y premio compartido (0–30) para cada niño al completar.
  - Migración `20261217121913_family_challenges.sql` aplicada en producción y probada (10 comprobaciones en una transacción revertida).
  - Suite de tests: 202/202 en 38 archivos (nuevo `challengeLogic.test.ts`). SW en `miratea-v1.9.0`.
* **Fase 18 (Human Voice v1.10.0)** — 2026-12-17:
  - Guía de voz en `docs/GUIA_DE_VOZ.md`: es la referencia obligatoria para cualquier texto nuevo de la interfaz, de Lumi o de los prompts de IA.
  - Reescritura de Lumi (`DialogueBank.ts`, `MemoryEngine.ts`, chat sin IA, insignias) y de las pantallas del niño y del panel de padres.
  - Centro de ayuda (`/ayuda`, `GuideFaq`, `GuideNav`) reescrito y corregido para que solo describa funciones reales.
  - Prompt de `companion-chat` con reglas de estilo, sin crear dependencia y con derivación a un adulto de confianza ante señales de daño. Edge Function desplegada (versión 3).
  - Suite de tests: 202/202 en 38 archivos. SW en `miratea-v1.10.0`.

---

# Convenciones del Proyecto

* **Formato de Archivos**: Nombres descriptivos en PascalCase para componentes React (`BrandLogos.tsx`) y camelCase para utilidades (`piiSanitizer.ts`).
* **Enlaces Markdown**: Todos los enlaces a código en respuestas o documentación deben usar la sintaxis `[Nombre](file:///ruta/absoluta)`.
* **Cero Tolerancia a Errores**: Todo commit o cambio debe mantener `npm run typecheck` y `npm run lint` en 0 errores.

---

# Guía para Agentes IA

* **Single Source of Truth**: Mantén este archivo (`PROJECT_CONTEXT.md`) actualizado al finalizar CUALQUIER cambio significativo.
* **Regla de Oro Neurodiversity-First**: NUNCA añadas mecánicas de rachas, contadores punitivos o ránkings competitivos.
* **Verificación Obligatoria**: Tras modificar código, ejecuta `npm run typecheck` y `npm run lint` antes de dar la tarea por finalizada.

---

# Resumen Ejecutivo

**MIRATEA by Solutech** es una plataforma digital de autorregulación emocional y autonomía para menores en el Espectro Autista (TEA), TDAH y sus familias. Construida con **Next.js 16**, **TypeScript** y **Supabase PostgreSQL**, ofrece rutinas visuales amables, un Rincón de Calma con respiración guiada sonora (432Hz), descomposición de metas mediante IA con protección PII, suscripciones y pasarela Stripe con plazas Early Access reales y exportación de informes clínicos en PDF. El proyecto cuenta con un estado de madurez de **Production Release v1.10.0**, verificado con 0 errores de tipado, 0 advertencias de linter y 202/202 pruebas unitarias superadas.
