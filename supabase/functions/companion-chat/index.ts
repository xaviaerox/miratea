// MIRATEA — Edge Function `companion-chat`
// Respuestas de Lumi con IA. Sustituye a /api/companion/chat en la web estática (GitHub Pages).
// Sesión obligatoria, límite de uso por usuario y datos personales anonimizados antes de llamar al modelo:
// el nombre del niño viaja como [CHILD_NAME] y se restaura en la respuesta.
import { authorize, callGemini, callGroq, cleanText, corsHeaders, json, restorePii, sanitizePii } from '../_shared/common.ts';

type Msg = { role: 'user' | 'assistant'; content: string };
interface TaskIn { title?: unknown; status?: unknown; spark_value?: unknown; isStuck?: unknown }
interface GoalIn { title?: unknown; progress?: unknown; nextTask?: TaskIn | null; microtasks?: TaskIn[] }
interface MemoryIn { type?: unknown; metadata?: Record<string, unknown> | null }
interface CheckinIn { emotion_word?: unknown; valence?: unknown; energy_level?: unknown; note?: unknown }
interface ChatBody {
  message?: unknown;
  history?: Array<{ role?: unknown; content?: unknown }>;
  companionName?: unknown;
  childName?: unknown;
  stage?: unknown;
  worldName?: unknown;
  worldPhase?: unknown;
  childScores?: Record<string, unknown> | null;
  activeGoal?: GoalIn | null;
  activeGoals?: GoalIn[] | null;
  recentMemories?: MemoryIn[] | null;
  recentCheckins?: CheckinIn[] | null;
}

const SCORE_LABELS: Record<string, string> = {
  autonomy: 'Autonomía',
  empathy: 'Empatía',
  regulation: 'Regulación Emocional',
  connection: 'Constancia',
  courage: 'Valentía',
  curiosity: 'Creatividad',
};

const FALLBACK = 'Aquí estoy contigo. Podemos respirar juntos un momento.';

function describeGoals(body: ChatBody): string {
  const goals = Array.isArray(body?.activeGoals) ? body.activeGoals : body?.activeGoal ? [body.activeGoal] : [];
  if (goals.length === 0) return 'Ningún objetivo activo actualmente.';
  return goals.slice(0, 3).map((g: GoalIn) => {
    let line = `- Objetivo activo: "${cleanText(g?.title, 120) || 'Objetivo'}" (${Number(g?.progress) || 0}% completado).`;
    const task = g?.nextTask ?? (Array.isArray(g?.microtasks) ? g.microtasks.find((t) => t?.status === 'pending') : null);
    if (task) {
      line += ` Siguiente paso: "${cleanText(task.title, 120) || 'Paso'}" (Recompensa: ${Number(task.spark_value) || 1} Sparks ✦).`;
      if (task.isStuck) line += ' Lleva unos días con este paso: ofrece apoyo concreto y tranquilo, sin presión.';
    }
    return line;
  }).join('\n');
}

function describeMemories(list: MemoryIn[] | null | undefined): string {
  if (!Array.isArray(list) || list.length === 0) return 'No hay recuerdos destacados todavía.';
  return list.slice(0, 5).map((m) => {
    const meta = m?.metadata ?? {};
    if (m?.type === 'parent_badge_award') {
      return `- Insignia de ${cleanText(String(meta.badge_tier ?? 'oro'), 30)} en "${cleanText(String(meta.badge_name ?? 'Valores'), 60)}" regalada por su familia.`;
    }
    if (m?.type === 'adventure_complete') return `- Objetivo conseguido: "${cleanText(String(meta.adventure_title ?? 'Objetivo'), 120)}".`;
    if (m?.type === 'difficult_checkin') return `- Hace poco se sintió "${cleanText(String(meta.emotion_word ?? 'triste'), 40)}".`;
    return `- Hito: ${cleanText(m?.type, 60) || 'Hito'}`;
  }).join('\n');
}

function describeCheckins(list: CheckinIn[] | null | undefined): string {
  if (!Array.isArray(list) || list.length === 0) return 'No hay check-ins recientes.';
  return list.slice(0, 3).map((c) => {
    const note = cleanText(c?.note, 200);
    return `- Se sintió "${cleanText(c?.emotion_word, 40) || 'neutral'}" (valencia: ${Number(c?.valence) || 3}/5, energía: ${Number(c?.energy_level) || 3}/5)${note ? `, nota: "${note}"` : ''}`;
  }).join('\n');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Método no permitido' }, 405);

  const auth = await authorize(req, 'companion-chat', { perMinute: 12, perDay: 300 });
  if (auth instanceof Response) return auth;

  const body = (await req.json().catch(() => ({}))) as ChatBody;
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message || message.length > 500) return json(req, { error: 'Datos no válidos' }, 400);

  // Si quien habla es el niño, su nombre se toma del perfil (no del cliente).
  const childName = (auth.role === 'child' ? auth.displayName : cleanText(body?.childName, 40)) || 'este peque';
  const companionName = cleanText(body?.companionName, 40) || 'Lumi';
  const stage = cleanText(body?.stage, 30) || 'sprout';
  const worldName = cleanText(body?.worldName, 60) || 'Lago de la Calma';
  const worldPhase = cleanText(body?.worldPhase, 30) || 'Brote';
  const isTap = message === '[TAP]';

  const scores = body?.childScores && typeof body.childScores === 'object'
    ? Object.entries(body.childScores)
        .slice(0, 8)
        .map(([k, v]) => `- ${SCORE_LABELS[k] ?? cleanText(k, 30)}: ${Number(v) || 0} pts`)
        .join('\n')
    : '';

  const rawSystem = `Eres ${companionName}, el compañero de ${childName} en MIRATEA, una app para familias con niños neurodivergentes (TEA, TDAH).
Tu etapa actual es "${stage}". Eres tranquilo, cercano, paciente y curioso.
Estáis en el mundo "${worldName}" (fase "${worldPhase}").

Lo que sabes de ${childName}:
[Puntos de valores]
${scores || 'Ninguno aún.'}

[Objetivo activo]
${describeGoals(body)}

[Recuerdos compartidos]
${describeMemories(body?.recentMemories)}

[Cómo se ha sentido últimamente]
${describeCheckins(body?.recentCheckins)}

${isTap
  ? 'Te ha tocado para saludarte. Contesta con una frase corta y cercana (máximo 10 palabras).'
  : `Contesta a ${childName} en 1 o 2 frases cortas.`}
Cómo hablas:
1. Español de España, tuteo, palabras sencillas de casa. Frases de 12 palabras como mucho.
2. Hechos, no adjetivos: di lo que ha hecho, no lo increíble que es. Nada de "mágico", "increíble", "épico", "brillante", "aventura", "viaje".
3. Como mucho una exclamación y un emoji por respuesta.
4. Neutro en género: no sabes si es niño o niña ("sin ayuda" en vez de "tú solo"; nada de "campeón" o "amigo").
5. Valida sus emociones. Si está triste o enfadado, no le pidas que sonría ni le quites importancia.
6. Sin regaños, sin prisa, sin rachas ni comparaciones.
7. La moneda se llama Sparks ✦. Nunca "chispas".
8. No crees dependencia: no digas que eres su único apoyo ni que siempre estarás. A veces, si algo le pesa, invítale a contárselo a alguien de su familia.
9. Si cuenta que alguien le hace daño, que tiene miedo de alguien o que quiere hacerse daño, dile con calma que es importante contárselo ya a un adulto de confianza de su casa o de su cole, y que no es culpa suya.
Responde solo con lo que dirías tú, sin comillas ni explicaciones.`;

  let replacements: Record<string, string> = {};
  const sys = sanitizePii(rawSystem, childName);
  replacements = { ...replacements, ...sys.replacements };

  const history: Msg[] = (Array.isArray(body?.history) ? body.history : [])
    .filter((h) => h && (h.role === 'user' || h.role === 'assistant'))
    .slice(-8)
    .map((h) => {
      const s = sanitizePii(cleanText(h.content, 500), childName);
      replacements = { ...replacements, ...s.replacements };
      return { role: h.role as Msg['role'], content: s.text };
    });

  const userMsg = sanitizePii(cleanText(message, 500), childName);
  replacements = { ...replacements, ...userMsg.replacements };

  const opts = { maxTokens: 500, temperature: 0.7 };
  let reply = await callGroq([{ role: 'system', content: sys.text }, ...history, { role: 'user', content: userMsg.text }], opts);
  if (!reply) {
    const transcript = history.map((h) => `${h.role === 'assistant' ? companionName : 'Niño'}: ${h.content}`).join('\n');
    reply = await callGemini(`${sys.text}\n\nHistorial previo:\n${transcript}\n\nNiño: ${userMsg.text}`, { maxTokens: 160, temperature: 0.7 });
  }

  const text = reply ? restorePii(reply.trim(), replacements).replace(/chispas/gi, 'Sparks ✦') : FALLBACK;
  return json(req, { text, source: reply ? 'ai' : 'fallback' });
});
