// ============================================================
// MIRATEA — Retos en familia: reglas y textos
// ------------------------------------------------------------
// Un reto es de toda la familia: se muestra el avance común y quién ha aportado,
// pero nunca un recuento por persona ni una clasificación.
// Los límites coinciden con la migración 20261217121913_family_challenges.sql.
// ============================================================

import type { FamilyChallenge, FamilyChallengeContribution, FamilyChallengeWithProgress } from '@/types';

export const MAX_ACTIVE_CHALLENGES = 5;
export const MAX_DAILY_CONTRIBUTIONS = 5;
export const TARGET_RANGE = { min: 1, max: 50 } as const;
export const CONTRIBUTION_SPARKS_RANGE = { min: 0, max: 5 } as const;
export const BONUS_SPARKS_RANGE = { min: 0, max: 30 } as const;

export const CHALLENGE_EMOJIS = ['🤝', '🏡', '🧺', '🌱', '🍳', '📚', '🚲', '🎨', '🐾', '🧩'] as const;

export interface ChallengeDraft {
  title: string;
  description: string;
  emoji: string;
  target_count: number;
  contribution_sparks: number;
  bonus_sparks: number;
}

export const CHALLENGE_TEMPLATES: ReadonlyArray<ChallengeDraft> = [
  { title: 'Dejar la casa lista para el fin de semana', description: 'Cada cosa que recojas, ordenes o limpies cuenta.', emoji: '🏡', target_count: 10, contribution_sparks: 1, bonus_sparks: 5 },
  { title: 'Cocinar juntos esta semana', description: 'Lavar, cortar, remover, poner la mesa… todo suma.', emoji: '🍳', target_count: 6, contribution_sparks: 1, bonus_sparks: 5 },
  { title: 'Leer en familia', description: 'Un rato de lectura, solo o acompañado, es una aportación.', emoji: '📚', target_count: 12, contribution_sparks: 1, bonus_sparks: 8 },
  { title: 'Cuidar las plantas', description: 'Regar, mirar si tienen sed, quitar hojas secas.', emoji: '🌱', target_count: 8, contribution_sparks: 1, bonus_sparks: 4 },
  { title: 'Salir a movernos', description: 'Un paseo, la bici o el parque. Cada salida cuenta.', emoji: '🚲', target_count: 5, contribution_sparks: 2, bonus_sparks: 6 },
];

export function emptyDraft(): ChallengeDraft {
  return { title: '', description: '', emoji: '🤝', target_count: 8, contribution_sparks: 1, bonus_sparks: 5 };
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Devuelve el borrador con los números dentro de los límites del servidor. */
export function normalizeDraft(draft: ChallengeDraft): ChallengeDraft {
  return {
    title: draft.title.trim().slice(0, 80),
    description: draft.description.trim().slice(0, 300),
    emoji: draft.emoji.trim() || '🤝',
    target_count: clamp(draft.target_count, TARGET_RANGE.min, TARGET_RANGE.max),
    contribution_sparks: clamp(draft.contribution_sparks, CONTRIBUTION_SPARKS_RANGE.min, CONTRIBUTION_SPARKS_RANGE.max),
    bonus_sparks: clamp(draft.bonus_sparks, BONUS_SPARKS_RANGE.min, BONUS_SPARKS_RANGE.max),
  };
}

/** Mensaje de error para el formulario, o null si se puede crear. */
export function draftError(draft: ChallengeDraft, activeCount: number): string | null {
  if (!draft.title.trim()) return 'Ponle un nombre al reto.';
  if (activeCount >= MAX_ACTIVE_CHALLENGES) {
    return `Ya hay ${MAX_ACTIVE_CHALLENGES} retos en marcha. Termina o guarda alguno antes de crear otro.`;
  }
  return null;
}

export interface ChallengeProgress {
  count: number;
  target: number;
  remaining: number;
  /** 0–100 */
  percent: number;
  done: boolean;
}

export function challengeProgress(challenge: FamilyChallenge, contributions: FamilyChallengeContribution[]): ChallengeProgress {
  const count = contributions.length;
  const target = Math.max(1, challenge.target_count);
  const done = challenge.status === 'completed' || count >= target;
  return {
    count,
    target,
    remaining: done ? 0 : target - count,
    percent: done ? 100 : Math.round((count / target) * 100),
    done,
  };
}

function sparksLabel(n: number): string {
  return n === 1 ? '1 Spark ✦' : `${n} Sparks ✦`;
}

/** «Faltan 3 aportaciones» / «Falta una» / «¡Lo habéis conseguido entre todos!» */
export function progressSentence(progress: ChallengeProgress): string {
  if (progress.done) return '¡Lo habéis conseguido entre todos!';
  if (progress.remaining === 1) return 'Falta una aportación para conseguirlo.';
  return `Faltan ${progress.remaining} aportaciones para conseguirlo.`;
}

/** Qué se gana, en una línea. Vacío si el reto no da Sparks. */
export function rewardSentence(challenge: Pick<FamilyChallenge, 'contribution_sparks' | 'bonus_sparks'>): string {
  const parts: string[] = [];
  if (challenge.contribution_sparks > 0) parts.push(`${sparksLabel(challenge.contribution_sparks)} cada vez que aportas`);
  if (challenge.bonus_sparks > 0) parts.push(`${sparksLabel(challenge.bonus_sparks)} para cada peque al terminar`);
  if (parts.length === 0) return '';
  const text = parts.join(' y ');
  return text.charAt(0).toUpperCase() + text.slice(1) + '.';
}

/** Lo que dice Lumi después de aportar. */
export function contributeMessage(result: { completed: boolean; sparks_earned: number; count: number; target: number }): string {
  if (result.completed) {
    return result.sparks_earned > 0
      ? `¡Reto conseguido entre todos! Te llevas ${sparksLabel(result.sparks_earned)}.`
      : '¡Reto conseguido entre todos!';
  }
  const left = result.target - result.count;
  const leftText = left === 1 ? 'Ya solo falta una.' : `Faltan ${left}.`;
  return result.sparks_earned > 0
    ? `¡Gracias por aportar! +${sparksLabel(result.sparks_earned)}. ${leftText}`
    : `¡Gracias por aportar! ${leftText}`;
}

export interface ContributionFeedItem {
  id: string;
  who: string;
  note: string | null;
  created_at: string;
}

/** Últimas aportaciones, de la más reciente a la más antigua. Sin totales por persona. */
export function contributionFeed(
  contributions: FamilyChallengeContribution[],
  namesById: Record<string, string>,
  limit = 5,
): ContributionFeedItem[] {
  return [...contributions]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit)
    .map(c => ({
      id: c.id,
      who: (c.profile_id && namesById[c.profile_id]) || 'Alguien de la familia',
      note: c.note?.trim() ? c.note.trim() : null,
      created_at: c.created_at,
    }));
}

/** Aportaciones que una persona ha hecho hoy (hora local) a un reto. Solo para el límite diario. */
export function contributionsToday(
  contributions: FamilyChallengeContribution[],
  profileId: string,
  now: Date = new Date(),
): number {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return contributions.filter(c => c.profile_id === profileId && new Date(c.created_at).getTime() >= start).length;
}

export function canContributeToday(challenge: FamilyChallengeWithProgress, profileId: string, now: Date = new Date()): boolean {
  return challenge.status === 'active' && contributionsToday(challenge.contributions, profileId, now) < MAX_DAILY_CONTRIBUTIONS;
}

/** Un reto conseguido se sigue viendo 2 días para celebrarlo. */
export const SHOW_COMPLETED_MS = 2 * 24 * 3600_000;

/** Retos en marcha y conseguidos hace poco (lo que ve el niño). */
export function visibleForChild<T extends FamilyChallenge>(list: T[], now: number = Date.now()): T[] {
  return list.filter(c =>
    c.status === 'active' ||
    (c.status === 'completed' && !!c.completed_at && now - new Date(c.completed_at).getTime() < SHOW_COMPLETED_MS),
  );
}
