// ============================================================
// MIRA — Partir un paso que cuesta en pasos más pequeños
// ============================================================
// Usa la Edge Function `decompose` (vía callAi). El título del paso y del objetivo no llevan
// datos personales del niño. Si la IA no responde, devuelve pasos de respaldo.

import { callAi } from '@/lib/ai/aiGateway';
import { fallbackSplit } from '@/lib/goals/goalFollowUp';

export function parseSplitResponse(text: string): string[] {
  try {
    const cleaned = text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned) as { steps?: unknown; microtasks?: unknown };
    const list = Array.isArray(parsed.steps) ? parsed.steps : Array.isArray(parsed.microtasks) ? parsed.microtasks : [];
    return list
      .map(item => (typeof item === 'string' ? item : (item as { title?: unknown })?.title))
      .filter((t): t is string => typeof t === 'string')
      .map(t => t.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 4);
  } catch {
    return [];
  }
}

export async function suggestSmallerSteps(stepTitle: string, goalTitle: string): Promise<string[]> {
  const prompt = `Un niño o niña de entre 5 y 12 años está atascado en un paso de su objetivo "${goalTitle}".
El paso es: "${stepTitle}".
Divídelo en 3 pasos más pequeños, concretos y fáciles de empezar hoy. Frases cortas (máximo 8 palabras),
en segunda persona o en infinitivo, sin exclamaciones, sin prisa y sin palabras como "reto", "épico" o "aventura".
Responde solo con JSON: {"steps": ["...", "...", "..."]}`;

  const response = await callAi('decompose', { prompt });
  const steps = response?.text ? parseSplitResponse(response.text) : [];
  return steps.length >= 2 ? steps : fallbackSplit(stepTitle);
}
