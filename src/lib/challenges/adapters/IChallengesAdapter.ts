// ============================================================
// MIRATEA — IChallengesAdapter (Retos en familia, v1.9.0)
// ============================================================

import type { ContributeResult, FamilyChallenge, FamilyChallengeWithProgress, Result } from '@/types';
import type { ChallengeDraft } from '../challengeLogic';

export interface ChallengeActor {
  id: string;
  role: 'parent' | 'child';
}

export interface IChallengesAdapter {
  /** Retos en marcha y conseguidos (los guardados no se devuelven), con sus aportaciones. */
  getChallenges(familyId: string): Promise<Result<FamilyChallengeWithProgress[]>>;
  /** Solo padres. En Supabase lo valida `create_family_challenge`. */
  createChallenge(familyId: string, draft: ChallengeDraft): Promise<Result<FamilyChallenge>>;
  /** Solo padres: guarda el reto sin terminarlo. */
  archiveChallenge(challengeId: string): Promise<Result<void>>;
  /**
   * Cualquier miembro de la familia. En Supabase el servidor usa la sesión, reparte
   * las Sparks ✦ y aplica el límite diario; `actor` solo se usa en el Modo Demo.
   */
  contribute(challengeId: string, actor: ChallengeActor, note?: string): Promise<Result<ContributeResult>>;
}
