// ============================================================
// MIRA — DialogueBank
// Stage × trigger × emotion → dialogue line selection
// Todas las frases siguen docs/GUIA_DE_VOZ.md:
//   - Sin prisa, sin juicio, sin "muy bien SI haces..."
//   - Las emociones difíciles se acompañan y, a veces, se invita a hablar con la familia
//   - Neutras en género y sin crear dependencia de Lumi
//   - Varias opciones por momento para no repetirse
// ============================================================

import type {
  CompanionStage,
  DialogueTrigger,
  DialogueContext,
  DialogueLine,
  EmotionState,
} from '@/types';

// ─────────────────────────────────────────
// Dialogue bank structure
// stage → trigger → lines[]
// Lines are randomly selected to prevent loops
// ─────────────────────────────────────────
type DialogueBank = Partial<Record<
  CompanionStage,
  Partial<Record<DialogueTrigger, string[]>>
>>;

const BANK: DialogueBank = {
  // Huevo: aún no habla. Solo sonidos y gestos.
  egg: {
    greeting: ['...', '✦', '~ ~'],
    idle_presence: ['...', '~ ~', '✦ ✦'],
    routine_complete: ['✦', '~ ✦ ~'],
    checkin_prompt: ['~?'],
    name_chosen: ['✦ ✦ ✦'],
    free_interaction: [
      '... ✦',
      '~ ~ ✦',
      '*se balancea despacito*',
      '✦ *brilla un poquito*',
      '~ *hace un ruidito*',
    ],
  },

  // Brote: frases de dos o tres palabras.
  sprout: {
    greeting: ['Hola.', '¡Hola!', 'Ya estás aquí.', 'Qué bien verte.'],
    idle_presence: ['Aquí estoy.', 'Aquí contigo.', 'Pensando...', 'Mmm...'],
    routine_complete: ['Hecho.', 'Ya está.', 'Lo has hecho.', 'Terminado.'],
    checkin_prompt: ['¿Cómo estás?', '¿Qué tal el día?', '¿Cómo te sientes?'],
    checkin_response: ['Vale.', 'Gracias por contármelo.', 'Te entiendo.', 'Lo entiendo.'],
    difficult_emotion: ['Eso es difícil.', 'Aquí estoy.', 'Puedes sentirte así.', 'No pasa nada.'],
    goal_step_complete: ['Un paso más.', 'Paso hecho.', 'Ya va saliendo.'],
    celebration: ['¡Lo has conseguido!', '¡Lo has hecho!', 'Ya está.'],
    name_chosen: ['Me gusta mi nombre.', 'Qué nombre más bonito.'],
    free_interaction: [
      '¡Hola! Me ha salido una hoja nueva. 🍃',
      'Me gusta cuando sopla el viento.',
      'Estaba mirando las nubes.',
      'Poco a poco vamos creciendo. 🌱',
      '¡Cosquillas!',
    ],
  },

  // Flor: ya conversa. Frases cortas y cercanas.
  bloom: {
    greeting: [
      '¡Hola! Me alegra que vengas.',
      'Hola. ¿Qué tal el día?',
      '¡Qué bien, ya estás aquí!',
      'Hola. Te estaba esperando.',
    ],
    idle_presence: [
      'Aquí estoy, por si me necesitas.',
      'Sin prisa. Aquí estoy.',
      'Si quieres hablar, aquí estoy.',
      'Estoy tranquilo. ¿Y tú?',
    ],
    routine_complete: [
      'Ya has terminado la rutina.',
      'Hecho. Te ha costado y lo has hecho.',
      'Lo has hecho sin ayuda.',
      'Rutina terminada. ¿Cómo te sientes?',
      'No era fácil y lo has hecho.',
    ],
    checkin_prompt: [
      '¿Cómo te sientes ahora?',
      '¿Qué tal estás hoy?',
      'Me gustaría saber cómo estás.',
      '¿Qué tal está siendo el día?',
    ],
    checkin_response: [
      'Gracias por contármelo.',
      'Me alegra que me lo cuentes.',
      'Me acordaré.',
      'Así te entiendo mejor.',
    ],
    difficult_emotion: [
      'Eso suena difícil. Estoy aquí contigo.',
      'Las emociones grandes también valen.',
      'Te escucho. Tiene sentido.',
      'Puedes sentirte así. Respira despacio conmigo.',
      '¿Quieres contárselo a alguien de casa?',
    ],
    goal_step_complete: [
      'Un paso menos. Vas avanzando.',
      'Ese paso ya está.',
      'Lo has hecho tú.',
      'Paso a paso, va saliendo.',
    ],
    celebration: [
      '¡Lo has conseguido!',
      'Esto hay que celebrarlo.',
      'Me alegro mucho por ti.',
      'Lo has hecho tú, de principio a fin.',
    ],
    free_interaction: [
      '¡Hola! Me hacen cosquillas tus dedos.',
      'Estaba mirando las flores. ¿Te gustan? 🌸',
      'Si te faltan fuerzas, también se puede descansar.',
      '¿Miramos un rato tu mundo?',
      'Cada uno crece a su ritmo. Yo también. 🌻',
    ],
  },

  // Brillo: más confianza. Sigue siendo breve y nunca exagera.
  glow: {
    greeting: [
      'Me alegra mucho verte.',
      '¡Hola! ¿Cómo estás hoy?',
      'Hola. Tómate tu tiempo.',
      'Hola. Aquí estoy.',
    ],
    idle_presence: [
      'Aquí, tranquilo.',
      'Sin prisa. Estoy aquí.',
      'Se está bien aquí.',
      'También podemos estar en silencio.',
    ],
    routine_complete: [
      'Otra vez la has hecho. Eso es cuidarte.',
      'Rutina hecha. Lo vas consiguiendo día a día.',
      'Cada vez que la haces, te cuidas un poco.',
      'Te ha costado. Me he dado cuenta.',
    ],
    checkin_prompt: [
      '¿Cómo estás de verdad?',
      'No hace falta buscar la palabra perfecta. ¿Cómo estás?',
      '¿Cómo te sientes por dentro?',
      '¿Qué tal te sientes ahora mismo?',
    ],
    checkin_response: [
      'Gracias por contármelo.',
      'Me alegra que confíes en mí.',
      'Lo que sientes importa.',
      'Te escucho.',
    ],
    difficult_emotion: [
      'Aquí estoy. Vamos despacio.',
      'No tienes que llevarlo a solas. Tu familia puede ayudarte.',
      'Las emociones grandes pasan. Respira conmigo.',
      'Sentémonos un momento.',
      '¿Quieres contárselo a alguien de casa?',
    ],
    goal_step_complete: [
      'Estás haciendo algo que te importa.',
      'Un paso más.',
      'Lo has decidido tú y lo has hecho.',
    ],
    celebration: [
      'Me alegro mucho por ti.',
      'Has trabajado para esto y lo has conseguido.',
      'Esto pasa cuando sigues intentándolo.',
    ],
    free_interaction: [
      '¡Hola! Hoy brillo un poco más.',
      'Qué tranquilo está todo hoy. ✦',
      'Estaba mirando tus recuerdos. Hay muchos.',
      'No hay prisa. Cada paso pequeño cuenta. 🌸',
      'Hoy decides tú qué hacemos.',
    ],
  },

  // Luz: el vínculo es fuerte, pero Lumi no sustituye a la familia.
  radiant: {
    greeting: [
      'Qué bien que estés aquí.',
      'Hola. Me alegra verte.',
      '¡Hola! ¿Qué tal todo?',
    ],
    idle_presence: [
      'Aquí, contigo.',
      'Se está bien así.',
      'Tranquilos. Sin prisa.',
    ],
    routine_complete: [
      'Ya es parte de tu día. Te cuidas.',
      'Te he visto hacerla muchas veces. Cada vez cuenta.',
      'Hecho. Cada vez te sale más fácil.',
    ],
    checkin_prompt: [
      '¿Cómo estás ahora mismo?',
      'Sientas lo que sientas, me lo puedes contar.',
      '¿Cómo te sientes hoy?',
    ],
    checkin_response: [
      'Gracias por contármelo.',
      'Me gusta que me lo cuentes.',
      'Cada vez te entiendo mejor.',
    ],
    difficult_emotion: [
      'Aquí estoy. Respira despacio conmigo.',
      'Esto es difícil. Tu familia también puede ayudarte.',
      'Lo que sientes es importante. Estás a salvo.',
    ],
    goal_step_complete: [
      'Sigues intentándolo. Se nota.',
      'Cada paso suma.',
    ],
    celebration: [
      '¡Lo has conseguido!',
      'Lo has hecho tú. Me alegra haberlo visto.',
    ],
    free_interaction: [
      '¡Hola! Me alegra que vengas a verme.',
      'Esta noche se ven muchas estrellas. ✦',
      'Acuérdate de tratarte bien hoy.',
      '¿Qué te apetece hacer?',
      'Seguimos creciendo, cada uno a su ritmo. 🌱',
    ],
  },
};

// ─────────────────────────────────────────
// Difficult emotion detection
// Low valence → route to difficult_emotion response
// ─────────────────────────────────────────
function isDifficultEmotion(emotion?: EmotionState): boolean {
  if (!emotion) return false;
  return emotion.valence <= 2;
}

// ─────────────────────────────────────────
// Pick a random line from candidates
// Seeded by hour to prevent same response on page refresh
// ─────────────────────────────────────────
function pickLine(lines: string[], seed?: number): string {
  const idx = (seed ?? Math.floor(Math.random() * 100)) % lines.length;
  return lines[idx] ?? lines[0] ?? '~';
}

// ─────────────────────────────────────────
// Main selection function
// ─────────────────────────────────────────
export function selectDialogue(ctx: DialogueContext): DialogueLine {
  const stage = ctx.stage;
  const trigger = isDifficultEmotion(ctx.childEmotion)
    ? 'difficult_emotion'
    : ctx.triggerType;

  const stageBank = BANK[stage] ?? BANK.sprout!;

  // Try exact trigger, fall back to idle_presence, then hardcoded fallback
  const candidates =
    stageBank[trigger] ??
    stageBank['idle_presence'] ??
    ['Aquí estoy.'];

  // Dynamic seed so every tap yields a fresh response
  const seed = Math.floor(Math.random() * 100);
  const text = pickLine(candidates, seed);

  // Replace companion name placeholder
  const resolved = text.replace(/\{name\}/g, ctx.companionName);

  return {
    text: resolved,
    animationCue: resolveAnimationCue(stage, trigger),
    durationMs: resolveDuration(stage, resolved),
  };
}

// ─────────────────────────────────────────
// Animation cue resolution
// Maps stage + trigger → animation key
// Animation system consumes these keys
// ─────────────────────────────────────────
export function resolveAnimationCue(stage: CompanionStage, trigger: DialogueTrigger): string {
  if (trigger === 'difficult_emotion') return 'pulse_gentle';
  if (trigger === 'celebration') return 'float_up';
  if (trigger === 'routine_complete') return 'bloom_brief';
  if (trigger === 'checkin_prompt') return 'oscillate_soft';
  if (stage === 'egg') return 'pulse_dormant';
  if (stage === 'sprout') return 'sway_small';
  if (stage === 'bloom') return 'breathe';
  if (stage === 'glow') return 'glow_pulse';
  if (stage === 'radiant') return 'radiate';
  return 'idle';
}

// ─────────────────────────────────────────
// Duration: longer lines stay on screen longer
// ─────────────────────────────────────────
function resolveDuration(stage: CompanionStage, text: string): number {
  const BASE = stage === 'egg' ? 1500 : 2500;
  const PER_CHAR = 40;
  return Math.min(6000, BASE + text.length * PER_CHAR);
}

// ─────────────────────────────────────────
// Get all triggers a stage supports (for testing)
// ─────────────────────────────────────────
export function getSupportedTriggers(stage: CompanionStage): DialogueTrigger[] {
  return Object.keys(BANK[stage] ?? {}) as DialogueTrigger[];
}
