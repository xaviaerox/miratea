/**
 * StoryGenerator — cuento corto para antes de dormir (3 capítulos).
 * Usa el nombre del niño, su compañero, su mundo y cómo se ha sentido.
 * Textos según docs/GUIA_DE_VOZ.md: frases cortas, sin palabras grandes y neutro en género.
 */

import { EMOTION_WORD_SUGGESTIONS } from '@/lib/emotional/EmotionModel';

export interface StoryChapter {
  chapterNumber: number;
  title: string;
  content: string;
  illustrationHint: string;
}

export interface MicroStory {
  id: string;
  title: string;
  moral: string;
  chapters: StoryChapter[];
  createdAt: string;
}

export interface GenerateStoryOptions {
  childName: string;
  companionName?: string;
  worldName?: string;
  recentEmotion?: string;
  valueDimensionLabel?: string;
}

/**
 * «del Lago de la Calma», «de las Montañas del Esfuerzo»…
 * Los mundos son nombres propios sin artículo; aquí se le pone el que toca.
 */
export function ofWorld(world: string): string {
  const name = world.trim();
  if (/^(el|la|los|las)\s/i.test(name)) return `de ${name}`;
  if (/^monta[ñn]as\b/i.test(name)) return `de las ${name}`;
  if (/^(isla|playa|selva|cueva|pradera)\b/i.test(name)) return `de la ${name}`;
  return `del ${name}`;
}

/**
 * Convierte la palabra del registro emocional en una frase neutra en género.
 * «Animado/a» → «con muchas ganas»; una palabra escrita por el niño que no
 * esté en la lista se cuenta sin juzgarla.
 */
export function feelingPhrase(emotion?: string): string {
  const word = (emotion ?? '').trim();
  if (!word) return 'a su ritmo';
  const quadrant = (Object.keys(EMOTION_WORD_SUGGESTIONS) as Array<keyof typeof EMOTION_WORD_SUGGESTIONS>)
    .find(q => EMOTION_WORD_SUGGESTIONS[q].some(w => w.toLowerCase() === word.toLowerCase()));
  switch (quadrant) {
    case 'high_energy_pleasant': return 'con muchas ganas';
    case 'high_energy_unpleasant': return 'con un nudo de nervios por dentro';
    case 'low_energy_pleasant': return 'con calma';
    case 'low_energy_unpleasant': return 'con poca energía';
    default: return 'a su ritmo, pensando en su día';
  }
}

export function generateMicroStory(options: GenerateStoryOptions): MicroStory {
  const child = options.childName?.trim() || 'Alex';
  const companion = options.companionName?.trim() || 'Lumi';
  const world = options.worldName?.trim() || 'Lago de la Calma';
  const dimension = options.valueDimensionLabel?.trim() || 'Constancia';
  const feeling = feelingPhrase(options.recentEmotion);
  const where = ofWorld(world);

  const chapters: StoryChapter[] = [
    {
      chapterNumber: 1,
      title: 'Capítulo 1: Se va la tarde',
      content: `El sol se escondía detrás de las colinas ${where}. ${child} caminaba despacio, ${feeling}. A su lado iba ${companion}, con una luz suave que alumbraba el camino.`,
      illustrationHint: 'atardecer_dorado',
    },
    {
      chapterNumber: 2,
      title: 'Capítulo 2: Una semilla pequeña',
      content: `Junto al río encontraron una semilla pequeña. «Es la semilla de la ${dimension}», dijo ${companion}. «Cada vez que haces tus rutinas, crece un poco.» ${child} la regó con cuidado.`,
      illustrationHint: 'semilla_magica',
    },
    {
      chapterNumber: 3,
      title: 'Capítulo 3: Noche de estrellas',
      content: `Cuando llegó la noche, la semilla ya tenía un brote. ${companion} se acurrucó al lado de ${child}. «Mañana seguimos, sin prisa», dijo bajito. «Que descanses.»`,
      illustrationHint: 'noche_estrellada',
    },
  ];

  return {
    id: `story_${Date.now()}`,
    title: `El secreto ${where}`,
    moral: `Los pasos pequeños de ${child} también hacen crecer las cosas.`,
    chapters,
    createdAt: new Date().toISOString(),
  };
}
