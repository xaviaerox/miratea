import { describe, it, expect } from 'vitest';
import type { FamilyChallenge, FamilyChallengeContribution } from '@/types';
import {
  challengeProgress,
  progressSentence,
  rewardSentence,
  contributeMessage,
  contributionFeed,
  contributionsToday,
  canContributeToday,
  normalizeDraft,
  draftError,
  emptyDraft,
  MAX_DAILY_CONTRIBUTIONS,
  visibleForChild,
} from '../challengeLogic';

const base: FamilyChallenge = {
  id: 'c1', family_id: 'f1', title: 'Salón listo', emoji: '🏡',
  target_count: 4, contribution_sparks: 1, bonus_sparks: 5,
  status: 'active', created_at: '2026-12-17T08:00:00.000Z',
};

function contrib(id: string, profile: string | null, at: string, note: string | null = null): FamilyChallengeContribution {
  return { id, challenge_id: 'c1', family_id: 'f1', profile_id: profile, note, created_at: at };
}

describe('Retos en familia', () => {
  it('calcula el avance común y lo que falta', () => {
    const p = challengeProgress(base, [contrib('a', 'p1', '2026-12-17T09:00:00Z')]);
    expect(p).toEqual({ count: 1, target: 4, remaining: 3, percent: 25, done: false });
    expect(progressSentence(p)).toBe('Faltan 3 aportaciones para conseguirlo.');
  });

  it('usa singular cuando falta una', () => {
    const p = challengeProgress(base, ['a', 'b', 'c'].map(id => contrib(id, 'p1', '2026-12-17T09:00:00Z')));
    expect(progressSentence(p)).toBe('Falta una aportación para conseguirlo.');
  });

  it('un reto completado se muestra al 100 % aunque falten filas', () => {
    const p = challengeProgress({ ...base, status: 'completed' }, []);
    expect(p.done).toBe(true);
    expect(p.percent).toBe(100);
    expect(progressSentence(p)).toBe('¡Lo habéis conseguido entre todos!');
  });

  it('describe la recompensa en Sparks ✦ y nunca en "chispas"', () => {
    expect(rewardSentence(base)).toBe('1 Spark ✦ cada vez que aportas y 5 Sparks ✦ para cada peque al terminar.');
    expect(rewardSentence({ contribution_sparks: 0, bonus_sparks: 3 })).toBe('3 Sparks ✦ para cada peque al terminar.');
    expect(rewardSentence({ contribution_sparks: 0, bonus_sparks: 0 })).toBe('');
    expect(rewardSentence(base).toLowerCase()).not.toContain('chispa');
  });

  it('el mensaje tras aportar no presiona', () => {
    expect(contributeMessage({ completed: false, sparks_earned: 1, count: 2, target: 4 }))
      .toBe('¡Gracias por aportar! +1 Spark ✦. Faltan 2.');
    expect(contributeMessage({ completed: false, sparks_earned: 0, count: 3, target: 4 }))
      .toBe('¡Gracias por aportar! Ya solo falta una.');
    expect(contributeMessage({ completed: true, sparks_earned: 6, count: 4, target: 4 }))
      .toBe('¡Reto conseguido entre todos! Te llevas 6 Sparks ✦.');
  });

  it('el historial va de más reciente a más antiguo y no suma por persona', () => {
    const feed = contributionFeed([
      contrib('a', 'p1', '2026-12-17T09:00:00Z', '  '),
      contrib('b', 'k1', '2026-12-17T10:00:00Z', 'cojines'),
      contrib('c', null, '2026-12-17T11:00:00Z'),
    ], { p1: 'Mamá', k1: 'Leo' });
    expect(feed.map(f => f.who)).toEqual(['Alguien de la familia', 'Leo', 'Mamá']);
    expect(feed[1].note).toBe('cojines');
    expect(feed[2].note).toBeNull();
    expect(Object.keys(feed[0])).not.toContain('count');
  });

  it('respeta el límite diario de aportaciones', () => {
    const now = new Date(2026, 11, 17, 18, 0, 0);
    const today = new Date(2026, 11, 17, 10, 0, 0).toISOString();
    const yesterday = new Date(2026, 11, 16, 22, 0, 0).toISOString();
    const list = [
      ...Array.from({ length: MAX_DAILY_CONTRIBUTIONS }, (_, i) => contrib(`t${i}`, 'k1', today)),
      contrib('y', 'k1', yesterday),
    ];
    expect(contributionsToday(list, 'k1', now)).toBe(MAX_DAILY_CONTRIBUTIONS);
    expect(canContributeToday({ ...base, target_count: 50, contributions: list }, 'k1', now)).toBe(false);
    expect(canContributeToday({ ...base, target_count: 50, contributions: list }, 'k2', now)).toBe(true);
    expect(canContributeToday({ ...base, status: 'completed', contributions: [] }, 'k2', now)).toBe(false);
  });

  it('ajusta el borrador a los límites del servidor', () => {
    const d = normalizeDraft({ ...emptyDraft(), title: '  Reto  ', emoji: ' ', target_count: 99, contribution_sparks: -2, bonus_sparks: 40.4 });
    expect(d).toMatchObject({ title: 'Reto', emoji: '🤝', target_count: 50, contribution_sparks: 0, bonus_sparks: 30 });
  });

  it('pide nombre y respeta el máximo de retos activos', () => {
    expect(draftError(emptyDraft(), 0)).toBe('Ponle un nombre al reto.');
    expect(draftError({ ...emptyDraft(), title: 'Algo' }, 5)).toMatch(/Ya hay 5 retos/);
    expect(draftError({ ...emptyDraft(), title: 'Algo' }, 2)).toBeNull();
  });

  it('el niño ve los retos en marcha y los conseguidos en los últimos 2 días', () => {
    const now = Date.parse('2026-12-17T12:00:00Z');
    const list: FamilyChallenge[] = [
      base,
      { ...base, id: 'recent', status: 'completed', completed_at: '2026-12-16T12:00:00Z' },
      { ...base, id: 'old', status: 'completed', completed_at: '2026-12-10T12:00:00Z' },
      { ...base, id: 'arch', status: 'archived' },
    ];
    expect(visibleForChild(list, now).map(c => c.id)).toEqual(['c1', 'recent']);
  });
});
