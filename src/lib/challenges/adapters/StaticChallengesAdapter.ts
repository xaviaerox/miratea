// ============================================================
// MIRATEA — StaticChallengesAdapter (Modo Demo, en memoria)
// Imita las reglas de la migración: límite de retos activos, límite diario
// y Sparks ✦ por aportación y al completar.
// ============================================================

import type {
  ContributeResult, FamilyChallenge, FamilyChallengeContribution, FamilyChallengeWithProgress, Result,
} from '@/types';
import type { ChallengeActor, IChallengesAdapter } from './IChallengesAdapter';
import {
  MAX_ACTIVE_CHALLENGES, MAX_DAILY_CONTRIBUTIONS, contributionsToday, normalizeDraft, type ChallengeDraft,
} from '../challengeLogic';

const FAMILY = 'static-family-1';
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

export class StaticChallengesAdapter implements IChallengesAdapter {
  private challenges: FamilyChallenge[] = [
    {
      id: 'challenge-demo-1',
      family_id: FAMILY,
      title: 'Dejar la casa lista para el fin de semana',
      description: 'Cada cosa que recojas, ordenes o limpies cuenta.',
      emoji: '🏡',
      target_count: 8,
      contribution_sparks: 1,
      bonus_sparks: 5,
      status: 'active',
      created_by: 'static-parent-1',
      created_at: hoursAgo(30),
    },
  ];

  private contributions: FamilyChallengeContribution[] = [
    { id: 'cc-1', challenge_id: 'challenge-demo-1', family_id: FAMILY, profile_id: 'static-parent-1', note: 'He puesto una lavadora', created_at: hoursAgo(26) },
    { id: 'cc-2', challenge_id: 'challenge-demo-1', family_id: FAMILY, profile_id: 'static-child-2', note: 'Mis juguetes al baúl', created_at: hoursAgo(20) },
    { id: 'cc-3', challenge_id: 'challenge-demo-1', family_id: FAMILY, profile_id: 'static-child-1', note: null, created_at: hoursAgo(5) },
  ];

  async getChallenges(familyId: string): Promise<Result<FamilyChallengeWithProgress[]>> {
    const list = this.challenges
      .filter(c => (c.family_id === familyId || familyId.startsWith('static')) && c.status !== 'archived')
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(c => ({ ...c, contributions: this.contributions.filter(x => x.challenge_id === c.id) }));
    return { ok: true, data: list };
  }

  async createChallenge(familyId: string, draft: ChallengeDraft): Promise<Result<FamilyChallenge>> {
    const d = normalizeDraft(draft);
    if (!d.title) return { ok: false, error: { code: 'invalid', message: 'Ponle un nombre al reto.' } };
    if (this.challenges.filter(c => c.status === 'active').length >= MAX_ACTIVE_CHALLENGES) {
      return { ok: false, error: { code: 'too_many', message: `Ya hay ${MAX_ACTIVE_CHALLENGES} retos en marcha.` } };
    }
    const challenge: FamilyChallenge = {
      id: `challenge-${Date.now()}`,
      family_id: familyId,
      title: d.title,
      description: d.description || null,
      emoji: d.emoji,
      target_count: d.target_count,
      contribution_sparks: d.contribution_sparks,
      bonus_sparks: d.bonus_sparks,
      status: 'active',
      created_by: 'static-parent-1',
      created_at: new Date().toISOString(),
    };
    this.challenges.push(challenge);
    return { ok: true, data: challenge };
  }

  async archiveChallenge(challengeId: string): Promise<Result<void>> {
    const c = this.challenges.find(x => x.id === challengeId && x.status === 'active');
    if (!c) return { ok: false, error: { code: 'not_found', message: 'No se ha encontrado el reto' } };
    c.status = 'archived';
    return { ok: true, data: undefined };
  }

  async contribute(challengeId: string, actor: ChallengeActor, note?: string): Promise<Result<ContributeResult>> {
    const c = this.challenges.find(x => x.id === challengeId);
    if (!c) return { ok: false, error: { code: 'not_found', message: 'No se ha encontrado el reto' } };
    if (c.status !== 'active') return { ok: false, error: { code: 'not_active', message: 'Este reto ya no está en marcha' } };

    const mine = this.contributions.filter(x => x.challenge_id === challengeId);
    if (contributionsToday(mine, actor.id) >= MAX_DAILY_CONTRIBUTIONS) {
      return { ok: false, error: { code: 'daily_limit', message: 'Hoy ya has aportado mucho a este reto. Mañana puedes seguir.' } };
    }

    this.contributions.push({
      id: `cc-${Date.now()}`,
      challenge_id: challengeId,
      family_id: c.family_id,
      profile_id: actor.id,
      note: note?.trim().slice(0, 140) || null,
      created_at: new Date().toISOString(),
    });

    const count = mine.length + 1;
    let earned = actor.role === 'child' ? c.contribution_sparks : 0;
    const completed = count >= c.target_count;
    if (completed) {
      c.status = 'completed';
      c.completed_at = new Date().toISOString();
      if (actor.role === 'child') earned += c.bonus_sparks;
    }
    return { ok: true, data: { count, target: c.target_count, completed, sparks_earned: earned } };
  }
}
