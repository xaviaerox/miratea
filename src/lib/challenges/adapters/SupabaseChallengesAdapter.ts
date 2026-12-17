// ============================================================
// MIRATEA — SupabaseChallengesAdapter
// Las escrituras pasan por funciones (create/archive/contribute); las tablas solo se leen.
// ============================================================

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ContributeResult, FamilyChallenge, FamilyChallengeContribution, FamilyChallengeWithProgress, Result,
} from '@/types';
import type { ChallengeActor, IChallengesAdapter } from './IChallengesAdapter';
import { normalizeDraft, type ChallengeDraft } from '../challengeLogic';

type ChallengeRow = FamilyChallenge & { family_challenge_contributions: FamilyChallengeContribution[] | null };

export class SupabaseChallengesAdapter implements IChallengesAdapter {
  constructor(private readonly client: SupabaseClient) {}

  async getChallenges(familyId: string): Promise<Result<FamilyChallengeWithProgress[]>> {
    const { data, error } = await this.client
      .from('family_challenges')
      .select('*, family_challenge_contributions(*)')
      .eq('family_id', familyId)
      .in('status', ['active', 'completed'])
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) return { ok: false, error: { code: 'fetch_failed', message: error.message } };

    const rows = (data as unknown as ChallengeRow[]) ?? [];
    return {
      ok: true,
      data: rows.map(({ family_challenge_contributions, ...challenge }) => ({
        ...challenge,
        contributions: family_challenge_contributions ?? [],
      })),
    };
  }

  async createChallenge(_familyId: string, draft: ChallengeDraft): Promise<Result<FamilyChallenge>> {
    const d = normalizeDraft(draft);
    const { data, error } = await this.client.rpc('create_family_challenge', {
      p_title: d.title,
      p_description: d.description,
      p_emoji: d.emoji,
      p_target_count: d.target_count,
      p_contribution_sparks: d.contribution_sparks,
      p_bonus_sparks: d.bonus_sparks,
    });
    if (error || !data) {
      return { ok: false, error: { code: 'create_failed', message: error?.message ?? 'No se ha podido crear el reto' } };
    }
    return { ok: true, data: data as unknown as FamilyChallenge };
  }

  async archiveChallenge(challengeId: string): Promise<Result<void>> {
    const { error } = await this.client.rpc('archive_family_challenge', { p_challenge_id: challengeId });
    if (error) return { ok: false, error: { code: 'update_failed', message: error.message } };
    return { ok: true, data: undefined };
  }

  async contribute(challengeId: string, _actor: ChallengeActor, note?: string): Promise<Result<ContributeResult>> {
    const { data, error } = await this.client.rpc('contribute_to_family_challenge', {
      p_challenge_id: challengeId,
      p_note: note?.trim() || null,
    });
    if (error || !data) {
      return { ok: false, error: { code: 'contribute_failed', message: error?.message ?? 'No se ha podido guardar la aportación' } };
    }
    return { ok: true, data: data as unknown as ContributeResult };
  }
}
