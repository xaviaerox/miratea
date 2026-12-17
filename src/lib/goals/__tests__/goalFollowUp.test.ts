import { describe, it, expect } from 'vitest';
import type { GoalWithMicrotasks, GoalMicrotask } from '@/types';
import {
  STALL_DAYS,
  canStartAlone,
  childProgressSentence,
  daysWithoutProgress,
  fallbackSplit,
  isAwaitingChild,
  isChildProposal,
  isResting,
  isStalled,
  needsChildCheckin,
  parentStallSentence,
  remaining,
  splitSparks,
} from '@/lib/goals/goalFollowUp';

const NOW = new Date('2026-12-17T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

function step(position: number, spark_value: number, done = false): GoalMicrotask {
  return {
    id: `m${position}`, goal_id: 'g', position, title: `Paso ${position}`, spark_value,
    status: done ? 'complete' : 'pending', ai_generated: false,
    completed_at: done ? daysAgo(10) : undefined,
  };
}

function goal(over: Partial<GoalWithMicrotasks> = {}): GoalWithMicrotasks {
  return {
    id: 'g', family_id: 'f', child_id: 'c', title: 'Hacer la cama', status: 'active', total_sparks: 12,
    visibility: 'child_and_parent', co_created: true, one_per_day: true, created_by: 'c',
    created_at: daysAgo(10), updated_at: daysAgo(0), last_progress_at: daysAgo(0), origin: 'child_solo',
    microtasks: [step(1, 2, true), step(2, 4), step(3, 6)], progress: 33,
    ...over,
  };
}

describe('Seguimiento de objetivos — estado', () => {
  it('cuenta los días desde el último avance real, no desde la última edición', () => {
    const g = goal({ last_progress_at: daysAgo(5), updated_at: daysAgo(0) });
    expect(daysWithoutProgress(g, NOW)).toBe(5);
    expect(isStalled(g, NOW)).toBe(true);
  });

  it(`no considera atascado un objetivo con menos de ${STALL_DAYS} días o que no está en marcha`, () => {
    expect(isStalled(goal({ last_progress_at: daysAgo(STALL_DAYS - 1) }), NOW)).toBe(false);
    expect(isStalled(goal({ last_progress_at: daysAgo(9), status: 'paused', paused_reason: 'child_rest' }), NOW)).toBe(false);
  });

  it('distingue propuestas del niño, propuestas de los padres y pausas', () => {
    expect(isChildProposal(goal({ status: 'paused', paused_reason: 'proposal' }))).toBe(true);
    // Propuestas creadas por versiones anteriores (sin paused_reason)
    expect(isChildProposal(goal({ status: 'paused', paused_reason: null, co_created: true, origin: 'together' }))).toBe(true);
    expect(isChildProposal(goal({ status: 'paused', paused_reason: 'child_rest' }))).toBe(false);
    expect(isAwaitingChild(goal({ status: 'paused', paused_reason: 'awaiting_child' }))).toBe(true);
    expect(isResting(goal({ status: 'paused', paused_reason: 'parent_pause' }))).toBe(true);
  });
});

describe('Seguimiento de objetivos — cuándo pregunta Lumi', () => {
  it('pregunta si está atascado y el niño no ha respondido', () => {
    expect(needsChildCheckin(goal({ last_progress_at: daysAgo(4) }), NOW)).toBe(true);
  });

  it('no insiste durante 24 horas tras "lo hago hoy"', () => {
    const answered = goal({ last_progress_at: daysAgo(4), child_checkin: 'today', child_checkin_at: daysAgo(0.5) });
    expect(needsChildCheckin(answered, NOW)).toBe(false);
    expect(needsChildCheckin({ ...answered, child_checkin_at: daysAgo(2) }, NOW)).toBe(true);
  });

  it('no vuelve a preguntar si pidió ayuda o dijo que le cuesta', () => {
    expect(needsChildCheckin(goal({ last_progress_at: daysAgo(6), child_checkin: 'help', child_checkin_at: daysAgo(3) }), NOW)).toBe(false);
    expect(needsChildCheckin(goal({ last_progress_at: daysAgo(6), child_checkin: 'hard', child_checkin_at: daysAgo(3) }), NOW)).toBe(false);
  });
});

describe('Seguimiento de objetivos — textos', () => {
  it('dice cuántos pasos y Sparks quedan', () => {
    const g = goal();
    expect(remaining(g)).toEqual({ steps: 2, sparks: 10 });
    expect(childProgressSentence(g)).toBe('Te quedan 2 pasos y 10 Sparks ✦ para terminarlo.');
    expect(childProgressSentence(goal({ microtasks: [step(1, 2, true), step(2, 1)] }))).toBe('Te queda un paso y 1 Spark ✦ para terminarlo.');
    expect(childProgressSentence(goal({ status: 'completed' }))).toBe('¡Lo has conseguido! ✦');
  });

  it('cuenta a los padres dónde se ha parado', () => {
    expect(parentStallSentence(goal({ last_progress_at: daysAgo(5) }), NOW)).toBe('Lleva 5 días en «Paso 2».');
  });

  it('nunca usa la palabra "chispas" ni lenguaje de fracaso', () => {
    const texts = [childProgressSentence(goal()), parentStallSentence(goal({ last_progress_at: daysAgo(5) }), NOW)].join(' ');
    expect(texts.toLowerCase()).not.toMatch(/chispa|fallaste|perdiste|racha/);
  });
});

describe('Seguimiento de objetivos — autonomía y pasos', () => {
  it('el niño empieza solo si cabe en el límite; 0 significa siempre con los padres', () => {
    expect(canStartAlone(12, 15)).toBe(true);
    expect(canStartAlone(16, 15)).toBe(false);
    expect(canStartAlone(1, 0)).toBe(false);
  });

  it('partir un paso reparte sus Sparks sin dar de más (mínimo 1 por paso)', () => {
    expect(splitSparks(4, 3)).toEqual([1, 1, 2]);
    expect(splitSparks(6, 2)).toEqual([3, 3]);
    expect(splitSparks(10, 4).reduce((a, b) => a + b, 0)).toBe(10);
    expect(splitSparks(1, 2)).toEqual([1, 1]);
  });

  it('tiene pasos de respaldo si la IA no responde', () => {
    expect(fallbackSplit('Atar los cordones.')).toHaveLength(3);
    expect(fallbackSplit('Atar los cordones.')[0]).toContain('«Atar los cordones»');
  });
});
