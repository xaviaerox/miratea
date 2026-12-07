'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CompanionBlob } from '@/components/companion/CompanionBlob';
import { CUSTOMIZATION_ITEMS } from '@/lib/customization/CustomizationItems';
import type { SeasonalGiftSet } from '@/lib/seasonal/seasonalEvents';
import type { CompanionStage } from '@/types';

interface SeasonalGiftOverlayProps {
  gift: SeasonalGiftSet;
  companionName?: string;
  companionStage?: CompanionStage;
  silentMode?: boolean;
  /** Equipa la piel exclusiva en el compañero. Devuelve true si se aplicó. */
  onEquipSkin?: (themeValue: string) => Promise<boolean>;
  onClose: () => void;
}

/**
 * Tarjeta de regalo de temporada: tono tranquilo, sin urgencia ni condiciones.
 * Diseño sensorial cálido MIRATEA (#FAF9F7, bordes suaves, shadow-2xl, botón Warm Bloom).
 */
export function SeasonalGiftOverlay({
  gift,
  companionName = 'Lumi',
  companionStage = 'sprout',
  silentMode = false,
  onEquipSkin,
  onClose,
}: SeasonalGiftOverlayProps) {
  const [equipping, setEquipping] = useState(false);
  const items = CUSTOMIZATION_ITEMS.filter((i) => gift.itemIds.includes(i.id));
  const skin = items.find((i) => i.type === 'theme');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  async function handleEquip() {
    if (!skin || !onEquipSkin) {
      onClose();
      return;
    }
    setEquipping(true);
    await onEquipSkin(skin.value);
    setEquipping(false);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/30 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seasonal-gift-title"
    >
      <motion.div
        initial={silentMode ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: silentMode ? 0 : 0.4, ease: 'easeOut' }}
        className="w-full max-w-sm bg-[#FAF9F7] rounded-3xl shadow-2xl border border-stone-200/80 overflow-hidden"
      >
        <div className="px-6 pt-6 pb-4 flex flex-col items-center text-center bg-gradient-to-b from-sky-50 to-[#FAF9F7]">
          <p className="text-[11px] font-bold uppercase tracking-widest text-sky-700">
            Un regalo de invierno
          </p>
          <div className="my-4">
            <CompanionBlob
              stage={companionStage}
              size="lg"
              customTheme={skin?.value ?? null}
              silentMode={silentMode}
              aria-label={`${companionName} con la ${skin?.name ?? 'piel de invierno'}`}
            />
          </div>
          <h2 id="seasonal-gift-title" className="font-display text-xl font-bold text-stone-900 leading-tight">
            {gift.achievementEmoji} {gift.achievementTitle}
          </h2>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">
            Gracias por estar con {companionName} estas fiestas. Esto es para ti y se queda contigo
            para siempre.
          </p>
        </div>

        <ul className="px-6 py-3 space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-3 p-3 bg-white rounded-2xl border border-stone-200/80"
            >
              <span className="text-2xl" aria-hidden="true">{item.emoji}</span>
              <div className="flex flex-col text-left">
                <span className="text-xs font-bold text-stone-800">{item.name}</span>
                <span className="text-[11px] text-stone-500 leading-tight">{item.description}</span>
              </div>
            </li>
          ))}
          {gift.sparks > 0 && (
            <li className="flex items-center gap-3 p-3 bg-white rounded-2xl border border-stone-200/80">
              <span className="text-2xl text-amber-500" aria-hidden="true">✦</span>
              <div className="flex flex-col text-left">
                <span className="text-xs font-bold text-stone-800">{gift.sparks} Sparks ✦</span>
                <span className="text-[11px] text-stone-500 leading-tight">Para lo que tú quieras.</span>
              </div>
            </li>
          )}
        </ul>

        <div className="px-6 pb-6 pt-2 flex flex-col gap-2">
          {skin && onEquipSkin && (
            <button
              onClick={handleEquip}
              disabled={equipping}
              className="w-full py-3 bg-bloom-500 hover:bg-bloom-600 text-white font-bold text-sm rounded-2xl shadow-soft transition-colors cursor-pointer disabled:opacity-70"
            >
              {equipping ? 'Poniéndosela…' : `Ponerle la piel a ${companionName}`}
            </button>
          )}
          <button
            onClick={onClose}
            className="w-full py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-sm rounded-2xl transition-colors cursor-pointer"
          >
            Guardarlo en mi armario
          </button>
        </div>
      </motion.div>
    </div>
  );
}
