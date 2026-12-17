// MIRATEA — utilidades compartidas de las Edge Functions de IA.
// - CORS limitado a la web pública y al entorno local.
// - Sesión obligatoria (JWT de Supabase Auth).
// - Límite de uso por usuario (tabla public.ai_usage, solo accesible con service role).
// - Anonimización de datos personales antes de llamar a cualquier modelo externo (PiiSanitizer).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = [
  'https://miratea.es',
  'https://www.miratea.es',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

export interface AuthorizedUser {
  id: string;
  role: 'parent' | 'child' | string;
  displayName: string | null;
}

/** Comprueba la sesión y el límite de uso. Devuelve el usuario o una Response de error. */
export async function authorize(
  req: Request,
  fn: string,
  limits: { perMinute: number; perDay: number }
): Promise<AuthorizedUser | Response> {
  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json(req, { error: 'No autorizado' }, 401);

  const admin = createClient(url, serviceKey);
  const { data: profile } = await admin
    .from('profiles')
    .select('role, display_name')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile) return json(req, { error: 'No autorizado' }, 401);

  const now = Date.now();
  const [{ count: lastMinute }, { count: lastDay }] = await Promise.all([
    admin.from('ai_usage').select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).eq('fn', fn).gte('created_at', new Date(now - 60_000).toISOString()),
    admin.from('ai_usage').select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).eq('fn', fn).gte('created_at', new Date(now - 86_400_000).toISOString()),
  ]);
  if ((lastMinute ?? 0) >= limits.perMinute || (lastDay ?? 0) >= limits.perDay) {
    return json(req, { error: 'Vamos a descansar un momento. Puedes volver a intentarlo en un ratito.' }, 429);
  }
  await admin.from('ai_usage').insert({ user_id: user.id, fn });

  return { id: user.id, role: profile.role, displayName: profile.display_name };
}

// ─── PiiSanitizer (misma lógica que src/lib/security/PiiSanitizer.ts) ───────────
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function sanitizePii(text: string, childName?: string | null): { text: string; replacements: Record<string, string> } {
  if (!text) return { text: '', replacements: {} };
  let out = text;
  const replacements: Record<string, string> = {};
  const name = childName?.trim();
  if (name) {
    const re = new RegExp(`\\b${escapeRegExp(name)}\\b`, 'gi');
    if (re.test(out)) {
      replacements['[CHILD_NAME]'] = name;
      out = out.replace(re, '[CHILD_NAME]');
    }
  }
  out = out
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL]')
    .replace(/(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g, '[PHONE]')
    .replace(/\b[0-9]{8}[A-Z]\b|\b[XYZ][0-9]{7}[A-Z]\b/gi, '[NATIONAL_ID]')
    .replace(
      /\b(0?[1-9]|[12][0-9]|3[01])[\/.-](0?[1-9]|1[012])[\/.-]\d{4}\b|\b\d{4}[\/.-](0?[1-9]|1[012])[\/.-](0?[1-9]|[12][0-9]|3[01])\b/g,
      '[DATE_OF_BIRTH]'
    );
  return { text: out, replacements };
}

export function restorePii(text: string, replacements: Record<string, string>): string {
  let out = text ?? '';
  for (const [placeholder, original] of Object.entries(replacements)) out = out.replaceAll(placeholder, original);
  return out;
}

/** Texto libre seguro para incrustar en un prompt: una línea, sin etiquetas, longitud limitada. */
export function cleanText(input: unknown, max = 300): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\r\n]+/g, ' ').replace(/[<>]/g, '').trim().slice(0, max);
}

// ─── Llamadas a modelos ──────────────────────────────────────────────────────────
interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string }

export async function callGroq(
  messages: ChatMessage[],
  opts: { maxTokens: number; temperature: number; json?: boolean }
): Promise<string | null> {
  const key = Deno.env.get('GROQ_API_KEY');
  if (!key) return null;
  const model = Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-20b';
  const payload: Record<string, unknown> = {
    model,
    messages,
    max_tokens: opts.maxTokens,
    temperature: opts.temperature,
  };
  if (opts.json) payload.response_format = { type: 'json_object' };
  if (/gpt-oss|o1|o3/.test(model)) payload.reasoning_effort = Deno.env.get('GROQ_REASONING_EFFORT') || 'low';
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error('[groq]', res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? null;
  } catch (err) {
    console.error('[groq] fetch error', err);
    return null;
  }
}

export async function callGemini(prompt: string, opts: { maxTokens: number; temperature: number; json?: boolean }): Promise<string | null> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return null;
  try {
    // gemini-2.0-flash dejó de existir (dic. 2026). El modelo se puede cambiar con el secreto GEMINI_MODEL.
    const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          // Los modelos Gemini 3.5+ ya no admiten temperature/top_p/top_k. Se deja margen de salida
          // porque el razonamiento interno también consume tokens.
          generationConfig: {
            maxOutputTokens: Math.max(opts.maxTokens, 1024),
            ...(opts.json ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      }
    );
    if (!res.ok) {
      console.error('[gemini]', res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data = await res.json();
    const parts: Array<{ text?: string; thought?: boolean }> = data.candidates?.[0]?.content?.parts ?? [];
    const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('').trim();
    return text || null;
  } catch (err) {
    console.error('[gemini] fetch error', err);
    return null;
  }
}
