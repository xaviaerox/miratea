// MIRATEA — Edge Function `decompose`
// Divide una meta en micropasos con IA. Sustituye a /api/decompose en la web estática (GitHub Pages).
// Sesión obligatoria, límite de uso por usuario y datos personales anonimizados antes de llamar al modelo.
import { authorize, callGemini, callGroq, json, corsHeaders, restorePii, sanitizePii } from '../_shared/common.ts';

const EMPTY = '{"microtasks":[]}';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Método no permitido' }, 405);

  const auth = await authorize(req, 'decompose', { perMinute: 10, perDay: 100 });
  if (auth instanceof Response) return auth;

  const body = await req.json().catch(() => ({}));
  const rawPrompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  if (!rawPrompt || rawPrompt.length > 2000) {
    return json(req, { error: 'Datos no válidos' }, 400);
  }

  const { text: prompt, replacements } = sanitizePii(rawPrompt);
  const opts = { maxTokens: 4000, temperature: 0.3, json: true };

  const raw =
    (await callGroq([{ role: 'user', content: prompt }], opts)) ??
    (await callGemini(prompt, opts));

  return json(req, { text: raw ? restorePii(raw, replacements) : EMPTY, source: raw ? 'ai' : 'fallback' });
});
