'use client';

import { useState, useEffect } from 'react';
import { getRewardsAdapter } from '@/lib/adapters';
import type { Reward, RewardRequest } from '@/types';

const rewardsAdapter = getRewardsAdapter();

export function useChildRewardsState(
  familyId?: string | null,
  childId?: string | null,
  sparkBalance: number = 0
) {
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [lastRedemptions] = useState<Record<string, string>>({});
  const [rewardRequests, setRewardRequests] = useState<RewardRequest[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (familyId && childId) {
      rewardsAdapter.getRewards(familyId).then(res => {
        if (res.ok) setRewards(res.data);
      });
      rewardsAdapter.getRewardRequests(familyId).then(res => {
        if (res.ok && childId) {
          const pending = res.data.filter(r => r.status === 'pending' && r.child_id === childId);
          setRewardRequests(pending);
        }
      });
    }
  }, [familyId, childId]);

  /** ¿Hay ya una petición pendiente de este premio? (por título, que es lo que guarda la petición) */
  function isPending(rewardTitle: string): boolean {
    const key = rewardTitle.trim().toLowerCase();
    return rewardRequests.some(r => r.status === 'pending' && r.title.trim().toLowerCase() === key);
  }

  async function handleRedeem(rewardId: string, rewardTitle: string, cost: number, emoji: string) {
    if (!childId || !familyId || redeemingId) return;
    if (isPending(rewardTitle)) {
      setToastMessage(`Ya se lo has pedido. Tu familia lo verá pronto.`);
      return;
    }
    if (sparkBalance < cost) {
      setToastMessage(`Todavía te faltan ${cost - sparkBalance} Sparks ✦ para «${rewardTitle}».`);
      return;
    }
    setRedeemingId(rewardId);

    const res = await rewardsAdapter.createRewardRequest(familyId, childId, {
      title: rewardTitle,
      emoji: emoji || '🎁',
      cost: cost,
    });

    setRedeemingId(null);
    if (res.ok) {
      setRewardRequests(prev => [res.data, ...prev]);
      setToastMessage(`¡Pedido! Tu familia tiene que darle el visto bueno a «${rewardTitle}». Las Sparks ✦ se descuentan cuando lo aprueben.`);
    } else {
      setToastMessage('No se ha podido pedir. Prueba otra vez en un momento.');
    }
  }

  // El aviso se va solo a los 6 segundos.
  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 6000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  return {
    redeemingId,
    setRedeemingId,
    rewards,
    lastRedemptions,
    rewardRequests,
    setRewardRequests,
    handleRedeem,
    isPending,
    toastMessage,
    clearToast: () => setToastMessage(null),
  };
}
