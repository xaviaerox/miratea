import type { SupabaseClient } from '@supabase/supabase-js';
import { ISparkAdapter } from './ISparkAdapter';
import type { Result, SparkLedgerEntry } from '@/types';

export class SupabaseSparkAdapter implements ISparkAdapter {
  constructor(private readonly client: SupabaseClient) {}

  async getBalance(childId: string): Promise<Result<number>> {
    const { data, error } = await this.client
      .from('spark_ledger')
      .select('delta')
      .eq('child_id', childId);

    if (error) {
      return { ok: false, error: { code: 'fetch_failed', message: error.message } };
    }

    const sum = (data ?? []).reduce((acc, row) => acc + (row.delta || 0), 0);
    return { ok: true, data: sum };
  }

  async getHistory(childId: string, limit = 20): Promise<Result<SparkLedgerEntry[]>> {
    const { data, error } = await this.client
      .from('spark_ledger')
      .select('*')
      .eq('child_id', childId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return { ok: false, error: { code: 'fetch_failed', message: error.message } };
    }

    return { ok: true, data: data as SparkLedgerEntry[] ?? [] };
  }

  async awardBonus(
    childId: string,
    familyId: string,
    delta: number,
    note: string,
    parentId: string
  ): Promise<Result<SparkLedgerEntry>> {
    const { data, error } = await this.client.rpc('award_sparks', {
      p_child_id: childId,
      p_delta: delta,
      p_source_type: 'parent_bonus',
      p_source_id: null,
      p_note: note,
      p_awarded_by: parentId,
    });

    if (error) {
      return { ok: false, error: { code: 'rpc_failed', message: error.message } };
    }

    return { ok: true, data: data as SparkLedgerEntry };
  }

  async claimSeasonalGift(
    _childId: string,
    _familyId: string,
    giftId: string
  ): Promise<Result<{ sparks: number; alreadyClaimed: boolean }>> {
    const { data, error } = await this.client.rpc('claim_seasonal_gift', { p_gift_id: giftId });
    if (error) {
      return { ok: false, error: { code: 'rpc_failed', message: error.message } };
    }
    const result = (data ?? {}) as { ok?: boolean; code?: string; sparks?: number; already_claimed?: boolean };
    if (!result.ok) {
      return { ok: false, error: { code: result.code ?? 'gift_not_available', message: 'Regalo no disponible' } };
    }
    return { ok: true, data: { sparks: result.sparks ?? 0, alreadyClaimed: !!result.already_claimed } };
  }
}
