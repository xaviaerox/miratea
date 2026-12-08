/**
 * MIRATEA — Puerta de entrada única a la IA.
 *
 * La web de producción es una exportación estática (GitHub Pages), donde las rutas /api/* no
 * existen. En modo Supabase se usan las Edge Functions (`decompose`, `companion-chat`), que exigen
 * sesión, limitan el uso por usuario y anonimizan los datos del menor antes de llamar al modelo.
 * En desarrollo local (o si la Edge Function falla) se prueba la ruta /api equivalente.
 * Si nada responde, devuelve null y cada pantalla usa su respuesta de respaldo.
 */
import { supabase } from '@/lib/supabase';
import { isUseSupabase } from '@/lib/adapters';
import { getApiUrl } from '@/lib/utils';

export type AiFunction = 'decompose' | 'companion-chat';

const API_ROUTES: Record<AiFunction, string> = {
  decompose: '/api/decompose',
  'companion-chat': '/api/companion/chat',
};

export interface AiTextResponse {
  text: string;
  source?: 'ai' | 'fallback';
}

export async function callAi(fn: AiFunction, body: Record<string, unknown>): Promise<AiTextResponse | null> {
  if (isUseSupabase()) {
    try {
      const { data, error } = await supabase.functions.invoke<AiTextResponse>(fn, { body });
      if (!error && data && typeof data.text === 'string') return data;
    } catch {
      // Se prueba la ruta /api a continuación.
    }
  }

  try {
    const res = await fetch(getApiUrl(API_ROUTES[fn]), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, stream: false }),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as AiTextResponse | null;
    return data && typeof data.text === 'string' ? data : null;
  } catch {
    return null;
  }
}
