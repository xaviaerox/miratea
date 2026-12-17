// ============================================================
// MIRA — Seguimiento de objetivos
// ============================================================
// Lógica pura (sin red) para saber en qué punto está un objetivo y cómo contárselo
// al niño y a sus padres. Sin rachas, sin prisas y sin lenguaje de fracaso: una pausa
// es una opción válida y un objetivo parado solo es una invitación a hablar.

import type { GoalCheckinAnswer, GoalWithMicrotasks, GoalMicrotask } from '@/types';

/** Días sin avanzar a partir de los cuales Lumi pregunta y los padres lo ven. */
export const STALL_DAYS = 3;
/** Tras responder "lo hago hoy", Lumi no vuelve a preguntar hasta pasado este tiempo. */
export const CHECKIN_QUIET_HOURS = 24;
/** Límite por defecto de Sparks ✦ de un objetivo que el niño puede empezar solo. */
export const DEFAULT_CHILD_GOAL_SPARK_LIMIT = 15;

const DAY_MS = 24 * 60 * 60 * 1000;

export function lastProgressAt(goal: GoalWithMicrotasks): Date {
  if (goal.last_progress_at) return new Date(goal.last_progress_at);
  const completed = goal.microtasks
    .map(t => t.completed_at)
    .filter((d): d is string => !!d)
    .map(d => new Date(d).getTime());
  return new Date(completed.length > 0 ? Math.max(...completed) : new Date(goal.created_at).getTime());
}

export function daysWithoutProgress(goal: GoalWithMicrotasks, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - lastProgressAt(goal).getTime()) / DAY_MS));
}

export function pendingSteps(goal: GoalWithMicrotasks): GoalMicrotask[] {
  return goal.microtasks.filter(t => t.status !== 'complete');
}

export function nextStep(goal: GoalWithMicrotasks): GoalMicrotask | null {
  return [...pendingSteps(goal)].sort((a, b) => a.position - b.position)[0] ?? null;
}

export function remaining(goal: GoalWithMicrotasks): { steps: number; sparks: number } {
  const pending = pendingSteps(goal);
  return { steps: pending.length, sparks: pending.reduce((sum, t) => sum + (t.spark_value || 0), 0) };
}

/** Propuesta del niño esperando a los padres (también las creadas por versiones antiguas). */
export function isChildProposal(goal: GoalWithMicrotasks): boolean {
  if (goal.status !== 'paused') return false;
  if (goal.paused_reason) return goal.paused_reason === 'proposal';
  return goal.co_created && goal.origin !== 'parent_proposal';
}

/** Propuesta de los padres esperando a que el niño la acepte. */
export function isAwaitingChild(goal: GoalWithMicrotasks): boolean {
  return goal.status === 'paused' && goal.paused_reason === 'awaiting_child';
}

/** En pausa para descansar (decidido por el niño o por los padres). */
export function isResting(goal: GoalWithMicrotasks): boolean {
  return goal.status === 'paused' && (goal.paused_reason === 'child_rest' || goal.paused_reason === 'parent_pause');
}

export function isStalled(goal: GoalWithMicrotasks, now: Date = new Date()): boolean {
  return goal.status === 'active' && pendingSteps(goal).length > 0 && daysWithoutProgress(goal, now) >= STALL_DAYS;
}

/** ¿Debe Lumi preguntar al niño cómo lo lleva? */
export function needsChildCheckin(goal: GoalWithMicrotasks, now: Date = new Date()): boolean {
  if (!isStalled(goal, now)) return false;
  if (!goal.child_checkin || !goal.child_checkin_at) return true;
  // Si pidió ayuda o dijo que le cuesta, ya hay una conversación abierta: no se insiste.
  if (goal.child_checkin === 'help' || goal.child_checkin === 'hard') return false;
  const hours = (now.getTime() - new Date(goal.child_checkin_at).getTime()) / (60 * 60 * 1000);
  return hours >= CHECKIN_QUIET_HOURS;
}

function sparksText(n: number): string {
  return `${n} ${n === 1 ? 'Spark' : 'Sparks'} ✦`;
}

/** Frase de progreso para el niño. */
export function childProgressSentence(goal: GoalWithMicrotasks): string {
  if (goal.status === 'completed') return '¡Lo has conseguido! ✦';
  const { steps, sparks } = remaining(goal);
  if (steps === 0) return 'Ya está todo hecho.';
  const done = goal.microtasks.length - steps;
  if (done === 0) return `Son ${goal.microtasks.length === 1 ? 'un paso' : `${goal.microtasks.length} pasos`} y ${sparksText(sparks)} esperándote.`;
  if (steps === 1) return `Te queda un paso y ${sparksText(sparks)} para terminarlo.`;
  return `Te quedan ${steps} pasos y ${sparksText(sparks)} para terminarlo.`;
}

/** Frase para los padres cuando un objetivo lleva días parado. */
export function parentStallSentence(goal: GoalWithMicrotasks, now: Date = new Date()): string {
  const days = daysWithoutProgress(goal, now);
  const step = nextStep(goal);
  const when = days === 1 ? '1 día' : `${days} días`;
  return step ? `Lleva ${when} en «${step.title}».` : `Lleva ${when} sin moverse.`;
}

export const CHECKIN_ANSWER_LABELS: Record<GoalCheckinAnswer, { child: string; parent: string }> = {
  today: { child: 'Lo hago hoy', parent: 'Ha dicho que lo hace hoy' },
  hard:  { child: 'Me cuesta', parent: 'Ha dicho que le cuesta' },
  help:  { child: 'Quiero ayuda', parent: 'Ha pedido ayuda' },
  later: { child: 'Mejor otro momento', parent: 'Ha preferido dejarlo para otro momento' },
};

/** ¿Puede el niño empezarlo solo? (el servidor vuelve a comprobarlo). */
export function canStartAlone(totalSparks: number, limit: number): boolean {
  return limit > 0 && totalSparks <= limit;
}

/** Sparks por paso para un objetivo creado por el niño: crecen poco a poco y nunca pasan de 10. */
export function suggestedStepSparks(index: number, count: number): number {
  if (count <= 1) return 3;
  return Math.min(10, (index + 1) * 2);
}

/**
 * Reparto de las Sparks de un paso al partirlo en varios (mismo criterio que la base de datos):
 * mínimo 1 por paso y el resto al último, para que partir un paso no dé Sparks de más.
 */
export function splitSparks(total: number, parts: number): number[] {
  const base = Math.max(Math.floor(total / parts), 1);
  const extra = Math.max(total - base * parts, 0);
  return Array.from({ length: parts }, (_, i) => base + (i === parts - 1 ? extra : 0));
}

/** Pasos de respaldo para partir un paso cuando la IA no responde. */
export function fallbackSplit(stepTitle: string): string[] {
  const t = stepTitle.trim().replace(/[.!¡]+$/, '');
  return [`Preparar lo que necesito para «${t}»`, `Hacer una parte de «${t}»`, `Terminar «${t}»`];
}

export interface GoalTemplate {
  title: string;
  why: string;
  steps: string[];
}

/** Ideas para no empezar de cero. Pasos pequeños, concretos y sin prisa. */
export const GOAL_TEMPLATES: GoalTemplate[] = [
  { title: 'Hacer mi cama', why: 'Para que mi cuarto esté a gusto', steps: ['Estirar la sábana', 'Colocar la almohada', 'Hacerla entera yo solo'] },
  { title: 'Preparar la mochila', why: 'Para no correr por las mañanas', steps: ['Mirar qué toca mañana', 'Meter libros y estuche', 'Dejarla en la puerta'] },
  { title: 'Leer un cuento', why: 'Porque me gustan las historias', steps: ['Elegir el cuento', 'Leer la mitad', 'Terminarlo y contarlo en casa'] },
  { title: 'Lavarme los dientes solo', why: 'Para cuidar mi sonrisa', steps: ['Poner la pasta', 'Cepillar arriba y abajo', 'Hacerlo yo solo dos minutos'] },
  { title: 'Ordenar mis juguetes', why: 'Para encontrar todo cuando lo busco', steps: ['Recoger lo del suelo', 'Guardar cada cosa en su caja', 'Dejarlo todo en su sitio'] },
  { title: 'Ayudar a poner la mesa', why: 'Para echar una mano en casa', steps: ['Poner los vasos', 'Poner los cubiertos', 'Ponerla entera'] },
];
