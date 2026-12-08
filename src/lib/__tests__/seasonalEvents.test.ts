import { describe, it, expect } from 'vitest';
import {
  getChristmasSeasonYear,
  isChristmasSeason,
  getPendingSeasonalGift,
  mergeSeasonalUnlocks,
  getOwnedSeasonalAchievements,
  SEASONAL_GIFTS,
} from '@/lib/seasonal/seasonalEvents';
import { CUSTOMIZATION_ITEMS, COMPANION_THEME_COLORS, getVisibleItems } from '@/lib/customization/CustomizationItems';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12, 0, 0);

describe('Seasonal Events — Navidad', () => {
  it('detecta la temporada del 1 de diciembre al 6 de enero', () => {
    expect(getChristmasSeasonYear(d(2026, 11, 30))).toBeNull();
    expect(getChristmasSeasonYear(d(2026, 12, 1))).toBe(2026);
    expect(getChristmasSeasonYear(d(2026, 12, 25))).toBe(2026);
    expect(getChristmasSeasonYear(d(2027, 1, 6))).toBe(2026);
    expect(getChristmasSeasonYear(d(2027, 1, 7))).toBeNull();
    expect(isChristmasSeason(d(2026, 7, 15))).toBe(false);
  });

  it('entrega el regalo de 2026 una sola vez', () => {
    const gift = getPendingSeasonalGift([], d(2026, 12, 7));
    expect(gift?.achievementId).toBe('ach_navidad_2026');

    const after = mergeSeasonalUnlocks(['acc_crown'], gift!);
    expect(after).toEqual(expect.arrayContaining(['acc_crown', 'ach_navidad_2026', ...gift!.itemIds]));
    expect(new Set(after).size).toBe(after.length);
    expect(getPendingSeasonalGift(after, d(2027, 1, 3))).toBeNull();
  });

  it('no entrega nada fuera de temporada ni en años sin regalo definido', () => {
    expect(getPendingSeasonalGift([], d(2026, 10, 1))).toBeNull();
    expect(SEASONAL_GIFTS[2031]).toBeUndefined();
    expect(getPendingSeasonalGift([], d(2031, 12, 20))).toBeNull();
  });

  it('los objetos regalados existen, son exclusivos y la piel tiene colores', () => {
    const gift = SEASONAL_GIFTS[2026]!;
    gift.itemIds.forEach((id) => {
      const item = CUSTOMIZATION_ITEMS.find((i) => i.id === id);
      expect(item).toBeDefined();
      expect(item!.exclusive).toBe(true);
      if (item!.type === 'theme') expect(COMPANION_THEME_COLORS[item!.value]).toBeDefined();
    });
  });

  it('los objetos exclusivos solo aparecen en el armario si ya se tienen', () => {
    expect(getVisibleItems('theme', []).some((i) => i.exclusive)).toBe(false);
    expect(getVisibleItems('theme', ['theme_aurora_invernal_2026']).some((i) => i.id === 'theme_aurora_invernal_2026')).toBe(true);
  });

  it('lista los logros especiales que ya se tienen', () => {
    expect(getOwnedSeasonalAchievements(['ach_navidad_2026']).map((a) => a.id)).toEqual(['ach_navidad_2026']);
    expect(getOwnedSeasonalAchievements(undefined)).toEqual([]);
  });

  it('respeta la terminología oficial Sparks', () => {
    const text = JSON.stringify(SEASONAL_GIFTS).toLowerCase();
    expect(text).not.toContain('chispa');
  });
});

describe('Seasonal Events — entrega única de Sparks ✦ (modo demo)', () => {
  it('claimSeasonalGift entrega las Sparks una sola vez por niño y regalo', async () => {
    const { StaticSparkAdapter } = await import('@/lib/sparks/adapters/StaticSparkAdapter');
    const adapter = new StaticSparkAdapter();
    const before = await adapter.getBalance('static-child-id');

    const first = await adapter.claimSeasonalGift('static-child-id', 'static-family-id', 'ach_navidad_2026', 25, 'Regalo de MIRATEA: Estrella de Invierno 2026');
    const second = await adapter.claimSeasonalGift('static-child-id', 'static-family-id', 'ach_navidad_2026', 25, 'Regalo de MIRATEA: Estrella de Invierno 2026');
    const after = await adapter.getBalance('static-child-id');

    expect(first.ok && first.data).toEqual({ sparks: 25, alreadyClaimed: false });
    expect(second.ok && second.data).toEqual({ sparks: 0, alreadyClaimed: true });
    expect(before.ok && after.ok && after.data - before.data).toBe(25);
  });
});
