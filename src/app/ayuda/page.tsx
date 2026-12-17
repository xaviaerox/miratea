'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MiraLogo } from '@/components/ui/MiraLogo';
import { LegalFooter } from '@/components/ui/LegalFooter';
import { GuideNav } from '@/components/help/GuideNav';
import { GuideStepCard } from '@/components/help/GuideStepCard';
import { GuideFaq } from '@/components/help/GuideFaq';
import { useAuth } from '@/lib/auth/AuthProvider';
import {
  UserPlus,
  Users,
  Sparkles,
  CheckCircle2,
  Target,
  Award,
  Heart,
  ShieldCheck,
  Glasses,
  HelpCircle,
  ArrowLeft,
  Search,
  BookOpen,
  MessageSquare,
  Lock,
  ExternalLink,
} from 'lucide-react';

export default function AyudaPage() {
  const { session } = useAuth();
  const [activeCategory, setActiveCategory] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const backUrl = session
    ? session.profile.role === 'parent'
      ? '/dashboard'
      : '/home'
    : '/landing';

  const backLabel = session
    ? session.profile.role === 'parent'
      ? 'Volver al panel'
      : 'Volver al inicio'
    : 'Volver';

  const isVisible = (catId: string, keywords = '') => {
    const matchesCategory = activeCategory === 'todos' || activeCategory === catId;
    if (!matchesCategory) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return catId.includes(q) || keywords.toLowerCase().includes(q);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-stone-800 flex flex-col font-sans selection:bg-teal-100">
      {/* HEADER */}
      <header className="w-full border-b border-stone-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 py-3 sm:py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href={backUrl} className="flex items-center gap-2">
              <MiraLogo size="sm" showText={true} />
            </Link>
            <span className="text-stone-300 hidden sm:inline">|</span>
            <span className="text-xs font-semibold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200/60 hidden sm:inline-flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5 text-teal-600" />
              Guía de la A a la Z
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href={backUrl}
              className="flex items-center gap-1 text-xs sm:text-sm font-semibold text-stone-600 hover:text-teal-800 px-3 py-2 rounded-xl hover:bg-stone-100 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{backLabel}</span>
            </Link>

            <a
              href="mailto:xavi@miratea.es?subject=Consulta%20sobre%20MIRATEA"
              className="text-xs sm:text-sm font-semibold bg-teal-700 hover:bg-teal-800 text-white px-3.5 py-2 rounded-xl shadow-sm hover:shadow transition-all flex items-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5 text-teal-200" />
              <span className="hidden xs:inline">Contacto</span>
            </a>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="bg-gradient-to-b from-teal-900/5 via-stone-100/40 to-transparent border-b border-stone-200/60 py-8 sm:py-12 px-4">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold border border-amber-300 shadow-soft">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Sin prisa y sin castigos</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-display font-bold text-stone-900 tracking-tight">
            Cómo funciona MIRATEA
          </h1>

          <p className="text-stone-600 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Todo lo que necesitáis para empezar: crear la cuenta, conectar a vuestros hijos, preparar rutinas y entender cada parte de la app.
          </p>

          {/* QUICK SEARCH BAR */}
          <div className="pt-2 max-w-md mx-auto relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar (por ejemplo: invitar, premios, PIN, Lumi…)"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-stone-200 text-xs sm:text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-600/40 shadow-soft"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </section>

      {/* STICKY NAV FILTERS */}
      <div className="sticky top-[57px] sm:top-[65px] z-40 bg-[#FAF9F7]/95 backdrop-blur-md border-b border-stone-200/80 py-2.5">
        <div className="max-w-5xl mx-auto px-4">
          <GuideNav
            activeCategory={activeCategory}
            onSelectCategory={catId => setActiveCategory(catId)}
          />
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <main className="max-w-4xl mx-auto px-4 py-8 sm:py-12 flex-1 space-y-12">
        {/* SECCIÓN 1: FILOSOFÍA Y VALORES */}
        {isVisible('filosofia', 'filosofia valores tea tdah autismo neurodivergente no streaks rachas castigo lumi calma incondicional') && (
          <section id="filosofia" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-teal-100 text-teal-800">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  1. Qué es MIRATEA
                </h2>
                <p className="text-xs text-stone-500">Pensada para niños que necesitan las cosas claras y sin prisa</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-soft space-y-4">
              <p className="text-sm text-stone-700 leading-relaxed">
                MIRATEA es para familias con niños con <strong>autismo (TEA), TDAH o altas capacidades</strong>. Ayuda con las rutinas, los objetivos y las emociones del día a día, y se apoya en <strong>tres ideas que no cambian</strong>:
              </p>

              <div className="grid sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-2xl bg-[#FAF9F7] border border-stone-200/80 space-y-1.5">
                  <span className="text-xl">🚫</span>
                  <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wide">Sin castigos</h3>
                  <p className="text-xs text-stone-600 leading-normal">
                    No hay rachas que se pierdan. Si un día no sale, al día siguiente se empieza de nuevo, sin reproches.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#FAF9F7] border border-stone-200/80 space-y-1.5">
                  <span className="text-xl">🛡️</span>
                  <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wide">Un compañero que no juzga</h3>
                  <p className="text-xs text-stone-600 leading-normal">
                    Lumi nunca pierde nivel ni se enfada. Acompaña y celebra, pero no sustituye a la familia.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#FAF9F7] border border-stone-200/80 space-y-1.5">
                  <span className="text-xl">🌿</span>
                  <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wide">Calma para los sentidos</h3>
                  <p className="text-xs text-stone-600 leading-normal">
                    Colores suaves, letra adaptable, sin ruidos fuertes ni cuentas atrás que metan prisa.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* SECCIÓN 2: REGISTRO PARENTAL */}
        {isVisible('registro') && (
          <section id="registro" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-sky-100 text-sky-800">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  2. Crear la cuenta
                </h2>
                <p className="text-xs text-stone-500">Lo hace una persona adulta, en un par de minutos</p>
              </div>
            </div>

            <div className="space-y-3">
              <GuideStepCard
                stepNumber={1}
                actor="parent"
                title="Registrarte"
                description="El registro lo hace siempre una persona adulta."
                details={[
                  'Entra en /signup o pulsa "Probar MIRATEA" en la página de inicio.',
                  'Escribe tu nombre.',
                  'Pon tu correo y una contraseña de al menos 8 caracteres.',
                ]}
              />

              <GuideStepCard
                stepNumber={2}
                actor="parent"
                title="Confirmar que eres su tutor legal"
                description="Marca la casilla que confirma que eres mayor de edad y tienes la tutela legal de los niños que vas a añadir."
                tip="Lo pide la ley de protección de datos (RGPD). Ningún niño puede registrarse sin una persona adulta."
              />

              <GuideStepCard
                stepNumber={3}
                actor="parent"
                title="Ponerle nombre a vuestra familia"
                description="Por ejemplo, «Los García» o «La familia de Lucas»."
                details={[
                  'Es el nombre del espacio donde estarán vuestras rutinas y objetivos.',
                  'Al terminar, entras en tu panel de padres.',
                ]}
              />

              <div className="p-4 bg-teal-50 border border-teal-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-teal-900">
                <div>
                  <span className="font-bold">¿Quieres probar sin registrarte todavía?</span>
                  <p className="text-teal-700 mt-0.5">
                    ¿Queréis verla antes? En la pantalla de entrar, pulsa el modo demo y prueba la app con datos de ejemplo, sin registrarte.
                  </p>
                </div>
                <Link
                  href="/login"
                  className="bg-teal-700 hover:bg-teal-800 text-white font-semibold px-3.5 py-2 rounded-xl shrink-0 text-center transition-colors"
                >
                  Ir al Acceso Demo →
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* SECCIÓN 3: FAMILIAS E HIJOS */}
        {isVisible('familias') && (
          <section id="familias" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-100 text-purple-800">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  3. Conectar a vuestros hijos
                </h2>
                <p className="text-xs text-stone-500">Y a otra persona adulta, si queréis</p>
              </div>
            </div>

            <div className="space-y-3">
              <GuideStepCard
                stepNumber={1}
                actor="parent"
                title="Crear el código de vuestro hijo"
                description="En tu panel, ve a «Familia»."
                details={[
                  'En «Invitar a alguien», pulsa «+ Código para un peque».',
                  'Te pedirá tu PIN de padres.',
                  'Te dará un código de 8 caracteres (como ABCD1234) que sirve durante 7 días.',
                ]}
                tip="Si tenéis más de un hijo, cread un código para cada uno."
              />

              <GuideStepCard
                stepNumber={2}
                actor="child"
                title="Conectar su tablet o móvil"
                description="En el dispositivo que va a usar, abre MIRATEA."
                details={[
                  'Pulsa «Unirme a mi familia» (o entra en /join).',
                  'Escribe el código.',
                  'Pon su nombre o como le gusta que le llamen y, si queréis, su año de nacimiento.',
                ]}
              />

              <GuideStepCard
                stepNumber={3}
                actor="child"
                title="Conocer a Lumi"
                description="La primera vez que entra, conoce a su compañero."
                details={[
                  'Le pone nombre y después puede elegir su mundo.',
                  'Desde ese momento su perfil queda dentro de vuestra familia.',
                ]}
              />

              <GuideStepCard
                stepNumber={4}
                actor="parent"
                title="Invitar a otra persona adulta"
                description="Por ejemplo, tu pareja, una abuela o su terapeuta:"
                details={[
                  'En «Familia», pulsa «+ Código para un adulto».',
                  'Esa persona entra en /join con el código y podrá ver y gestionar lo mismo que tú.',
                ]}
              />
            </div>
          </section>
        )}

        {/* SECCIÓN 4: COMPAÑERO LUMI */}
        {isVisible('lumi') && (
          <section id="lumi" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-100 text-amber-800">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  4. Lumi, su compañero
                </h2>
                <p className="text-xs text-stone-500">Acompaña, celebra y no juzga los días de descanso</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-soft space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="w-24 h-24 rounded-3xl bg-amber-100/70 border-2 border-amber-300 flex items-center justify-center text-4xl shadow-inner shrink-0 animate-gentle-float">
                  🌟
                </div>
                <div className="space-y-2 text-center sm:text-left">
                  <h3 className="text-base font-bold text-stone-800">¿Quién es Lumi?</h3>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Lumi es el compañero que vive en la app. Habla poco y con calma, nunca da órdenes y crece a medida que vuestro hijo usa MIRATEA. Si algo le preocupa, le anima a contároslo.
                  </p>
                </div>
              </div>

              <div className="border-t border-stone-100 pt-4 grid sm:grid-cols-2 gap-3 text-xs text-stone-600">
                <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/70">
                  <strong className="text-stone-800 block mb-1">✦ El armario</strong>
                  Desde Ajustes → Armario puede cambiar los colores y accesorios de Lumi con sus Sparks ✦.
                </div>
                <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/70">
                  <strong className="text-stone-800 block mb-1">✦ Los mundos</strong>
                  Hay cinco mundos (Lago de la Calma, Valle de los Hábitos, Bosque de la Autonomía, Montañas del Esfuerzo y Reino de la Vida Social). Cada uno crece con lo que hace.
                </div>
              </div>
            </div>
          </section>
        )}

        {/* SECCIÓN 5: RUTINAS VISUALES */}
        {isVisible('rutinas') && (
          <section id="rutinas" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  5. Rutinas
                </h2>
                <p className="text-xs text-stone-500">Saber qué viene ahora: por la mañana, para el cole y antes de dormir</p>
              </div>
            </div>

            <div className="space-y-3">
              <GuideStepCard
                stepNumber={1}
                actor="parent"
                title="Crear una rutina"
                description="En tu panel, ve a «Rutinas» y pulsa «+ Nueva»."
                details={[
                  'Ponle un nombre que entienda (por ejemplo, «Por la mañana», «Preparar la mochila» o «Antes de dormir»).',
                  'Elige para qué hijo es, o para toda la familia.',
                  'Añade los pasos en orden, cortos y claros.',
                ]}
              />

              <GuideStepCard
                stepNumber={2}
                actor="child"
                title="Lo que ve vuestro hijo"
                description="Ve sus rutinas de hoy con tarjetas grandes."
                details={[
                  'Marca cada paso cuando lo hace.',
                  'Las animaciones son suaves y se pueden quitar.',
                  'Al terminar la rutina gana Sparks ✦ y su mundo crece.',
                ]}
                tip="Si necesita parar para calmarse, puede hacerlo. No hay cuentas atrás ni alarmas."
              />
            </div>
          </section>
        )}

        {/* SECCIÓN 6: METAS CON IA */}
        {isVisible('metas') && (
          <section id="metas" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-100 text-indigo-800">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  6. Objetivos: crearlos juntos y no dejarlos a medias
                </h2>
                <p className="text-xs text-stone-500">Metas grandes en pasos pequeños, sin prisas</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-soft space-y-4">
              <p className="text-sm text-stone-700 leading-relaxed">
                &ldquo;Ordenar la habitación&rdquo; puede ser demasiado de golpe. Por eso cada objetivo se parte en pasos pequeños
                y se avanza de uno en uno. Lumi puede proponer los pasos y vosotros los cambiáis como queráis.
              </p>

              <div className="space-y-3">
                <GuideStepCard
                  stepNumber={1}
                  actor="child"
                  title="El niño lo crea solo"
                  description="Desde su pantalla escribe lo que quiere conseguir, pide ideas a Lumi o elige una de la lista. Si el objetivo suma pocas Sparks ✦, empieza al momento."
                  details={['Vosotros decidís el límite en Objetivos → «Objetivos que pueden empezar solos». Si lo ponéis en «Siempre con nosotros», todo pasa por vosotros.']}
                />
                <GuideStepCard
                  stepNumber={2}
                  actor="both"
                  title="Lo veis juntos"
                  description="Si pasa del límite, os llega como propuesta. Podéis aprobarlo, ajustar pasos y Sparks, o dejarlo para otro momento."
                />
                <GuideStepCard
                  stepNumber={3}
                  actor="parent"
                  title="Se lo proponéis vosotros"
                  description="Al crear un objetivo, marca «Que lo vea antes de empezar». En su pantalla podrá aceptarlo, cambiar algún paso o decir «ahora no»."
                />
                <GuideStepCard
                  stepNumber={4}
                  actor="both"
                  title="Si se atasca, se habla"
                  description="Cuando un objetivo lleva 3 días sin avanzar, Lumi le pregunta cómo lo ve: lo hago hoy, me cuesta, quiero ayuda o mejor otro momento."
                  details={[
                    'Si le cuesta, Lumi le propone partir el paso en trocitos.',
                    'En vuestro panel aparece en «Necesitan un empujón»: podéis mandarle un ánimo (se lo dice Lumi), hacer el paso más pequeño o pausarlo.',
                    'Pausar nunca es fallar: el objetivo se queda guardado y se retoma cuando queráis.',
                  ]}
                  tip="Antes de pedir pasos a la IA se quitan el nombre del niño y cualquier dato personal."
                />
                <GuideStepCard
                  stepNumber={5}
                  actor="both"
                  title="Retos en familia"
                  description="Para cosas de todos, como dejar la casa lista o cocinar juntos. Los creáis en Panel → Retos, decidís cuántas aportaciones hacen falta y cuántas Sparks ✦ se ganan."
                  details={[
                    'Cualquiera de la familia aporta con «He aportado algo» y puede contar qué ha hecho.',
                    'Cada aportación de un peque suma Sparks ✦, y al terminar el reto todos los peques reciben el premio.',
                    'Se ve el avance de todos juntos y quién ha aportado, pero no cuántas veces lo ha hecho cada uno: no es una competición.',
                  ]}
                />
              </div>
            </div>
          </section>
        )}

        {/* SECCIÓN 7: SPARKS Y PREMIOS */}
        {isVisible('sparks') && (
          <section id="sparks" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-100 text-amber-800">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  7. Sparks ✦ y premios
                </h2>
                <p className="text-xs text-stone-500">Premios que decidís en familia</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-2xl text-xs text-amber-900">
                <strong>✦ Las Sparks ✦</strong> son lo que se gana en MIRATEA al hacer rutinas, pasos de objetivos, retos en familia o al contar cómo está.
              </div>

              <GuideStepCard
                stepNumber={1}
                actor="child"
                title="Vuestro hijo pide un premio"
                description="Desde su pantalla puede elegir uno de vuestros premios o pedir algo nuevo."
                details={[
                  'Puede ser algo (un libro de dinosaurios) o un plan juntos (ir al cine, hacer un bizcocho).',
                  'Si quiere, dice cuántas Sparks ✦ cree que vale.',
                ]}
              />

              <GuideStepCard
                stepNumber={2}
                actor="parent"
                title="Vosotros lo aprobáis"
                description="Os llega a «Premios» en el panel."
                details={[
                  'Decidís cuántas Sparks ✦ cuesta y lo aprobáis.',
                  'Podéis guardarlo como premio para otras veces.',
                  'Se confirma con vuestro PIN, para que solo lo aprobéis vosotros.',
                ]}
              />

              <GuideStepCard
                stepNumber={3}
                actor="child"
                title="Lo canjea"
                description="Cuando tiene las Sparks ✦ suficientes, lo canjea y lo celebráis."
              />
            </div>
          </section>
        )}

        {/* SECCIÓN 8: CALMA Y SALUD EMOCIONAL */}
        {isVisible('calma') && (
          <section id="calma" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-800">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  8. Rincón de Calma y «Cómo estoy»
                </h2>
                <p className="text-xs text-stone-500">Para calmarse y para contar cómo se siente</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-soft space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-teal-50/50 border border-teal-200/60 space-y-2">
                  <div className="flex items-center gap-2 text-teal-800 font-bold text-sm">
                    <span>🫁</span>
                    <span>Respirar en cuadrado (4-4-4-4)</span>
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Un círculo le guía: 4 segundos coger aire, 4 aguantar, 4 soltar y 4 descansar. Tiene un sonido suave que se puede quitar.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-sky-50/50 border border-sky-200/60 space-y-2">
                  <div className="flex items-center gap-2 text-sky-800 font-bold text-sm">
                    <span>💭</span>
                    <span>Registro &ldquo;Cómo estoy&rdquo;</span>
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Cuenta cuánta energía tiene, cómo se siente y, si quiere, una palabra o una nota. No hay respuestas buenas ni malas.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs text-stone-600 space-y-1.5">
                <strong className="text-stone-800 block text-sm">✦ Informes para consulta:</strong>
                <p>
                  Desde la ficha de cada hijo podéis descargar un <strong>informe en PDF</strong> de cómo ha estado, para llevarlo a psicología, neuropediatría o terapia ocupacional.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* SECCIÓN 9: SEGURIDAD Y PIN */}
        {isVisible('seguridad') && (
          <section id="seguridad" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-slate-100 text-slate-800">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  9. Seguridad y privacidad
                </h2>
                <p className="text-xs text-stone-500">Los datos de vuestros hijos, protegidos</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-soft space-y-4">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="text-xs text-stone-600 space-y-1">
                    <strong className="text-stone-800 text-sm block">El PIN de padres</strong>
                    <p>
                      Son 4 números que protegen lo delicado: crear códigos de invitación, aprobar premios y descargar informes. No se ve en pantalla y lo podéis cambiar en «Familia».
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 border-t border-stone-100 pt-3">
                  <div className="p-2 rounded-xl bg-teal-100 text-teal-800 shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="text-xs text-stone-600 space-y-1">
                    <strong className="text-stone-800 text-sm block">Nada que le identifique llega a la IA</strong>
                    <p>
                      Antes de pedir nada a la IA quitamos su nombre y los datos de la familia, y los cambiamos por marcadores. Su nombre real no sale de MIRATEA.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* SECCIÓN 10: ACCESIBILIDAD */}
        {isVisible('accesibilidad') && (
          <section id="accesibilidad" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-teal-100 text-teal-800">
                <Glasses className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  10. Accesibilidad
                </h2>
                <p className="text-xs text-stone-500">Todo está en la pestaña de Ajustes</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-soft space-y-4">
              <p className="text-sm text-stone-700 leading-relaxed">
                Para no llenar la pantalla de botones, estas opciones están juntas en la <strong>pestaña de Ajustes</strong> de vuestro hijo:
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-1.5">
                  <strong className="text-stone-800 text-xs block uppercase">Letra OpenDyslexic</strong>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Una letra con la base más gruesa, que ayuda a leer a quien tiene dislexia o confunde letras.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-1.5">
                  <strong className="text-stone-800 text-xs block uppercase">Menos movimiento</strong>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Quita animaciones y movimientos para quien se cansa o se marea con ellos.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* SECCIÓN 11: PREGUNTAS FRECUENTES (FAQ) */}
        {isVisible('faq') && (
          <section id="faq" className="space-y-4 scroll-mt-28">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-bloom-100 text-bloom-800">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-stone-800">
                  11. Preguntas frecuentes
                </h2>
                <p className="text-xs text-stone-500">Respuestas directas a las dudas habituales de las familias</p>
              </div>
            </div>

            <GuideFaq filterCategory={activeCategory} />
          </section>
        )}

        {/* HELP FOOTER CALLOUT */}
        <div className="bg-teal-900 text-white rounded-3xl p-6 sm:p-8 space-y-4 shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-teal-800/80 text-amber-300">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">¿Os queda alguna duda?</h3>
              <p className="text-xs sm:text-sm text-teal-200/90">
                Si algo no queda claro, escribidnos.
              </p>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-teal-100 leading-relaxed">
            Si tenéis problemas con los códigos, una idea o cualquier duda, os contesta una persona.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href="mailto:xavi@miratea.es?subject=Soporte%20Familia%20MIRATEA"
              className="bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-2"
            >
              <span>Escribir a xavi@miratea.es</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <Link
              href={backUrl}
              className="bg-teal-800 hover:bg-teal-700 text-teal-100 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition-all"
            >
              {backLabel}
            </Link>
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <LegalFooter />
    </div>
  );
}
