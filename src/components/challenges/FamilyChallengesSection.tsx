'use client';

// ============================================================
// MIRATEA — Retos en familia en la pantalla del niño
// Carga los retos de la familia y los muestra encima de sus objetivos.
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useFamily } from '@/lib/family/FamilyProvider';
import { getChallengesAdapter } from '@/lib/adapters';
import { FamilyChallengeCard } from './FamilyChallengeCard';
import { visibleForChild } from '@/lib/challenges/challengeLogic';
import type { ContributeResult, FamilyChallengeWithProgress } from '@/types';

const challengesAdapter = getChallengesAdapter();

interface Props {
  onContributed?: (result: ContributeResult, message: string) => void;
}

export function FamilyChallengesSection({ onContributed }: Props) {
  const { profile } = useAuth();
  const { family } = useFamily();
  const [challenges, setChallenges] = useState<FamilyChallengeWithProgress[]>([]);

  const familyId = profile?.family_id ?? family?.id;

  const load = useCallback(async () => {
    if (!familyId) return;
    const res = await challengesAdapter.getChallenges(familyId);
    if (!res.ok) return;
    setChallenges(visibleForChild(res.data));
  }, [familyId]);

  useEffect(() => {
    let cancelled = false;
    if (!familyId) return;
    challengesAdapter.getChallenges(familyId).then(res => {
      if (cancelled || !res.ok) return;
      setChallenges(visibleForChild(res.data));
    });
    return () => { cancelled = true; };
  }, [familyId]);

  const namesById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of family?.members ?? []) map[m.id] = m.display_name;
    if (profile) map[profile.id] = 'Tú';
    return map;
  }, [family?.members, profile]);

  if (!profile || challenges.length === 0) return null;

  return (
    <section className="flex flex-col gap-3 w-full" aria-label="Retos en familia">
      {challenges.map(c => (
        <FamilyChallengeCard
          key={c.id}
          challenge={c}
          actor={{ id: profile.id, role: profile.role === 'parent' ? 'parent' : 'child' }}
          namesById={namesById}
          onContributed={(result, message) => {
            void load();
            onContributed?.(result, message);
          }}
        />
      ))}
    </section>
  );
}
