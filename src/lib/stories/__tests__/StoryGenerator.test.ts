import { describe, it, expect } from 'vitest';
import { generateMicroStory } from '../StoryGenerator';

describe('StoryGenerator Engine', () => {
  it('generates a 3-chapter micro-story with personalized child name and companion', () => {
    const story = generateMicroStory({
      childName: 'Leo',
      companionName: 'Lumi',
      worldName: 'Bosque de la Autonomía',
      recentEmotion: 'contento',
      valueDimensionLabel: 'Autonomía',
    });

    expect(story.id).toMatch(/^story_\d+/);
    expect(story.title).toContain('Bosque de la Autonomía');
    expect(story.chapters).toHaveLength(3);
    expect(story.chapters[0]?.content).toContain('Leo');
    expect(story.chapters[0]?.content).toContain('Lumi');
    expect(story.chapters[1]?.content).toContain('Autonomía');
  });

  it('provides safe fallbacks when options are omitted', () => {
    const story = generateMicroStory({ childName: '' });

    expect(story.chapters).toHaveLength(3);
    expect(story.moral).toContain('Alex');
  });
});

describe('StoryGenerator: textos naturales y neutros', () => {
  it('pone bien el artículo de cada mundo', async () => {
    const { ofWorld } = await import('../StoryGenerator');
    expect(ofWorld('Lago de la Calma')).toBe('del Lago de la Calma');
    expect(ofWorld('Montañas del Esfuerzo')).toBe('de las Montañas del Esfuerzo');
    expect(ofWorld('Reino de la Vida Social')).toBe('del Reino de la Vida Social');
  });

  it('nunca muestra palabras con «/a» ni en mayúscula a mitad de frase', () => {
    for (const emotion of ['Animado/a', 'Cansado/a', 'Triste', 'En paz', 'Frustrado/a', 'algo raro', '']) {
      const story = generateMicroStory({ childName: 'Leire', recentEmotion: emotion, worldName: 'Montañas del Esfuerzo' });
      const text = story.chapters.map(c => c.content).join(' ');
      expect(text).not.toMatch(/\/a\b/);
      expect(text).not.toContain('del Montañas');
      expect(story.chapters[0]?.content).not.toMatch(/, [A-ZÁÉÍÓÚ][a-z]+\/?/);
    }
  });

  it('describe la emoción según cómo se siente, sin juzgar', async () => {
    const { feelingPhrase } = await import('../StoryGenerator');
    expect(feelingPhrase('Animado/a')).toBe('con muchas ganas');
    expect(feelingPhrase('cansado/a')).toBe('con poca energía');
    expect(feelingPhrase('Tranquilo/a')).toBe('con calma');
    expect(feelingPhrase('Nervioso/a')).toBe('con un nudo de nervios por dentro');
  });
});
