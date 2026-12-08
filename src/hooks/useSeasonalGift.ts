'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { getSparkAdapter } from '@/lib/adapters';
import { useSparks } from '@/lib/sparks/SparkProvider';
import {
  getPendingSeasonalGift,
  mergeSeasonalUnlocks,
  type SeasonalGiftSet,
} from '@/lib/seasonal/seasonalEvents';

/**
 * Entrega automáticamente el regalo de temporada al perfil infantil (una sola vez).
 *
 * Orden: 1) se guardan los objetos exclusivos y el logro en `unlocked_accessories`
 * (esto marca el regalo como entregado), 2) se añaden los Sparks ✦ de regalo.
 * Funciona con ambos adaptadores (Static y Supabase) a través de AuthProvider y SparkAdapter.
 */
export function useSeasonalGift() {
  const { profile, updateProfile } = useAuth();
  const { refreshBalance } = useSparks();
  const [deliveredGift, setDeliveredGift] = useState<SeasonalGiftSet | null>(null);
  const attemptedRef = useRef(false);

  useEffect(() => {
    if (!profile || profile.role !== 'child' || attemptedRef.current) return;
    const gift = getPendingSeasonalGift(profile.unlocked_accessories);
    if (!gift) return;
    attemptedRef.current = true;

    const childId = profile.id;
    const familyId = profile.family_id || 'static-family-id';
    const updated = mergeSeasonalUnlocks(profile.unlocked_accessories, gift);

    (async () => {
      const res = await updateProfile({ unlocked_accessories: updated });
      if (!res.ok) {
        // Se reintentará en la próxima visita; no se muestra ningún error al niño.
        attemptedRef.current = false;
        return;
      }
      if (gift.sparks > 0) {
        // El servidor valida importe, fechas y entrega única (claim_seasonal_gift).
        await getSparkAdapter().claimSeasonalGift(
          childId,
          familyId,
          gift.achievementId,
          gift.sparks,
          `Regalo de MIRATEA: ${gift.achievementTitle}`
        );
        // En modo Supabase el saldo llega por Realtime; en modo demo se refresca aquí.
        await refreshBalance();
      }
      setDeliveredGift(gift);
    })();
  }, [profile, updateProfile, refreshBalance]);

  return {
    deliveredGift,
    dismissGift: () => setDeliveredGift(null),
  };
}
