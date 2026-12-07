/**
 * Seasonal Events — MIRATEA
 *
 * Temporadas festivas con decoración ambiental y regalos de agradecimiento.
 *
 * Principios (Neurodivergent-First):
 * - Los regalos son un agradecimiento, nunca una condición: se entregan solos al abrir la app
 *   durante la temporada, sin tareas, sin cuenta atrás y sin mensajes de urgencia.
 * - Lo regalado se conserva para siempre (se guarda en `profile.unlocked_accessories`).
 * - La decoración se puede desactivar en Ajustes y respeta "Menos Efectos y Animaciones".
 *
 * Persistencia: los ids de regalo y de logro se añaden a `unlocked_accessories`, que ya funciona
 * con StaticAuthAdapter y SupabaseAuthAdapter, por lo que no requiere migraciones.
 */

export interface SeasonalGiftSet {
  /** Año de la temporada (la Navidad 2026 abarca del 1 dic 2026 al 6 ene 2027). */
  seasonYear: number;
  /** Id del logro; también actúa como marca de "regalo ya entregado". */
  achievementId: string;
  achievementTitle: string;
  achievementEmoji: string;
  achievementDescription: string;
  /** Ids de CUSTOMIZATION_ITEMS exclusivos que se regalan. */
  itemIds: string[];
  /** Sparks ✦ de regalo. */
  sparks: number;
}

/** Temporada navideña: del 1 de diciembre al 6 de enero (Reyes), ambos incluidos. */
export function getChristmasSeasonYear(date: Date = new Date()): number | null {
  const month = date.getMonth(); // 0 = enero, 11 = diciembre
  const day = date.getDate();
  if (month === 11) return date.getFullYear();
  if (month === 0 && day <= 6) return date.getFullYear() - 1;
  return null;
}

export function isChristmasSeason(date: Date = new Date()): boolean {
  return getChristmasSeasonYear(date) !== null;
}

/**
 * Regalos por temporada. Cada año tiene sus propios objetos exclusivos:
 * si una temporada no tiene entrada aquí, solo se muestra la decoración.
 */
export const SEASONAL_GIFTS: Record<number, SeasonalGiftSet> = {
  2026: {
    seasonYear: 2026,
    achievementId: 'ach_navidad_2026',
    achievementTitle: 'Estrella de Invierno 2026',
    achievementEmoji: '🌟',
    achievementDescription: 'Por acompañar a Lumi durante la primera Navidad de MIRATEA.',
    itemIds: ['theme_aurora_invernal_2026', 'acc_bufanda_2026'],
    sparks: 25,
  },
};

/** Lista de logros especiales (para mostrar los que el niño ya tiene). */
export const SEASONAL_ACHIEVEMENTS = Object.values(SEASONAL_GIFTS).map((g) => ({
  id: g.achievementId,
  title: g.achievementTitle,
  emoji: g.achievementEmoji,
  description: g.achievementDescription,
  seasonYear: g.seasonYear,
}));

/** Devuelve el regalo pendiente de entregar, o null si no hay temporada, no hay regalo o ya se entregó. */
export function getPendingSeasonalGift(
  unlocked: readonly string[] | null | undefined,
  date: Date = new Date()
): SeasonalGiftSet | null {
  const seasonYear = getChristmasSeasonYear(date);
  if (seasonYear === null) return null;
  const gift = SEASONAL_GIFTS[seasonYear];
  if (!gift) return null;
  if ((unlocked ?? []).includes(gift.achievementId)) return null;
  return gift;
}

/** Lista de desbloqueos resultante tras entregar el regalo (sin duplicados). */
export function mergeSeasonalUnlocks(unlocked: readonly string[] | null | undefined, gift: SeasonalGiftSet): string[] {
  const merged = new Set(unlocked ?? []);
  gift.itemIds.forEach((id) => merged.add(id));
  merged.add(gift.achievementId);
  return Array.from(merged);
}

/** Logros especiales que el niño ya ha recibido. */
export function getOwnedSeasonalAchievements(unlocked: readonly string[] | null | undefined) {
  const owned = new Set(unlocked ?? []);
  return SEASONAL_ACHIEVEMENTS.filter((a) => owned.has(a.id));
}
