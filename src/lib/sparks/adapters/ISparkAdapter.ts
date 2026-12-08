import type { Result, SparkLedgerEntry } from '@/types';

export interface ISparkAdapter {
  getBalance(childId: string): Promise<Result<number>>;
  getHistory(childId: string, limit?: number): Promise<Result<SparkLedgerEntry[]>>;
  awardBonus(
    childId: string,
    familyId: string,
    delta: number,
    note: string,
    parentId: string
  ): Promise<Result<SparkLedgerEntry>>;
  /**
   * Entrega las Sparks ✦ de un regalo de temporada al perfil infantil con sesión iniciada.
   * En Supabase el importe, las fechas y la entrega única los valida el servidor
   * (`claim_seasonal_gift`); el cliente solo indica qué regalo reclama.
   */
  claimSeasonalGift(
    childId: string,
    familyId: string,
    giftId: string,
    sparks: number,
    note: string
  ): Promise<Result<{ sparks: number; alreadyClaimed: boolean }>>;
}
