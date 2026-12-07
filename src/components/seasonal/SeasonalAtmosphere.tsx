'use client';

import React from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface SeasonalAtmosphereProps {
  silentMode?: boolean;
}

interface Flake {
  left: string;
  delay: string;
  duration: string;
  size: string;
  opacity: number;
  /** Posición fija usada cuando las animaciones están desactivadas. */
  restTop: string;
}

// Posiciones deterministas (sin aleatoriedad en render) y pocas, para no sobreestimular.
const FLAKES: Flake[] = [
  { left: '6%', delay: '0s', duration: '22s', size: 'text-[10px]', opacity: 0.45, restTop: '14%' },
  { left: '17%', delay: '7s', duration: '26s', size: 'text-xs', opacity: 0.35, restTop: '48%' },
  { left: '29%', delay: '3s', duration: '24s', size: 'text-[9px]', opacity: 0.4, restTop: '30%' },
  { left: '44%', delay: '11s', duration: '28s', size: 'text-[10px]', opacity: 0.3, restTop: '8%' },
  { left: '58%', delay: '5s', duration: '23s', size: 'text-xs', opacity: 0.4, restTop: '62%' },
  { left: '71%', delay: '9s', duration: '27s', size: 'text-[9px]', opacity: 0.35, restTop: '22%' },
  { left: '83%', delay: '2s', duration: '25s', size: 'text-[10px]', opacity: 0.45, restTop: '40%' },
  { left: '93%', delay: '13s', duration: '29s', size: 'text-xs', opacity: 0.3, restTop: '72%' },
];

/**
 * Capa de ambiente navideño: aura invernal suave y nieve lenta.
 * Con "Menos Efectos y Animaciones" o prefers-reduced-motion, la nieve queda quieta.
 */
export function SeasonalAtmosphere({ silentMode = false }: SeasonalAtmosphereProps) {
  const prefersReduced = useReducedMotion();
  const noAnim = silentMode || prefersReduced;

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden select-none -z-0"
      aria-hidden="true"
      data-testid="seasonal-atmosphere"
    >
      {/* Aura invernal muy suave sobre el aura del mundo */}
      <div className="absolute inset-x-0 top-0 h-[300px] bg-gradient-to-b from-sky-100/60 via-white/20 to-transparent" />

      {!noAnim && (
        <style
          dangerouslySetInnerHTML={{
            __html: `
            @keyframes miraSnowfall {
              0% { transform: translateY(-5vh) translateX(0px); }
              50% { transform: translateY(50vh) translateX(10px); }
              100% { transform: translateY(105vh) translateX(-6px); }
            }
            .mira-snowflake { animation: miraSnowfall linear infinite; top: -5vh; }
          `,
          }}
        />
      )}

      {FLAKES.map((f, idx) => (
        <span
          key={`flake-${idx}`}
          className={`absolute ${f.size} text-sky-300 ${noAnim ? '' : 'mira-snowflake'}`}
          style={{
            left: f.left,
            top: noAnim ? f.restTop : undefined,
            opacity: f.opacity,
            animationDelay: noAnim ? undefined : f.delay,
            animationDuration: noAnim ? undefined : f.duration,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}
