// ============================================================
// MIRA — IGoalsAdapter
// ============================================================

import type { Goal, GoalCheckinAnswer, GoalEncouragement, GoalMicrotask, GoalWithMicrotasks, Result } from '@/types';
import type { ParsedMicrotask } from '@/lib/goals/MicrotaskEngine';

export interface CreateGoalParams {
  family_id: string;
  child_id: string;
  title: string;
  description?: string;
  why?: string;
  status?: Goal['status'];
  target_date?: string;
  value_dimensions?: Goal['value_dimensions'];
  visibility?: Goal['visibility'];
  co_created?: boolean;
  one_per_day?: boolean;
  created_by: string;
  microtasks?: ParsedMicrotask[];
  /** Origen y motivo de pausa (p. ej. propuesta de los padres que el niño debe aceptar). */
  origin?: Goal['origin'];
  paused_reason?: Goal['paused_reason'];
}

export interface ChildGoalStep {
  title: string;
  spark_value: number;
  effort_level?: 'easy' | 'medium' | 'stretch';
  ai_generated?: boolean;
}

export interface CreateChildGoalParams {
  family_id: string;
  child_id: string;
  title: string;
  why?: string;
  steps: ChildGoalStep[];
  /** Rehacer una propuesta existente (la del niño o una de los padres que quiere cambiar). */
  revise_goal_id?: string;
}

export interface CreateChildGoalResult {
  goal_id: string;
  /** true: empieza ya (cabe en el límite de la familia). false: espera a los padres. */
  started: boolean;
  total_sparks: number;
  limit: number;
}

export interface IGoalsAdapter {
  /** Get all active goals for a child */
  getGoals(childId: string): Promise<Result<GoalWithMicrotasks[]>>;

  /** Get a single goal with microtasks */
  getGoal(goalId: string): Promise<Result<GoalWithMicrotasks>>;

  /** Create a goal with optional pre-decomposed microtasks */
  createGoal(params: CreateGoalParams): Promise<Result<GoalWithMicrotasks>>;

  /** Update goal metadata */
  updateGoal(
    goalId: string,
    updates: Partial<Pick<Goal, 'title' | 'description' | 'why' | 'status' | 'target_date' | 'visibility' | 'co_created' | 'child_id' | 'one_per_day' | 'paused_reason'>>,
    microtasks?: Omit<GoalMicrotask, 'id' | 'goal_id'>[]
  ): Promise<Result<GoalWithMicrotasks>>;

  /** Complete a microtask */
  completeMicrotask(microtaskId: string, completedBy: string): Promise<Result<GoalMicrotask>>;

  /** Uncomplete a microtask */
  uncompleteMicrotask(microtaskId: string): Promise<Result<GoalMicrotask>>;

  /** Add AI-generated microtasks to an existing goal */
  addMicrotasks(goalId: string, microtasks: ParsedMicrotask[]): Promise<Result<GoalMicrotask[]>>;

  // ── Seguimiento y creación compartida (v1.8.0) ──────────────────

  /** El niño crea o rehace un objetivo. Empieza solo si cabe en el límite de su familia. */
  createChildGoal(params: CreateChildGoalParams): Promise<Result<CreateChildGoalResult>>;

  /** Respuesta del niño cuando un objetivo lleva días parado ("later" lo pone en pausa). */
  childCheckin(goalId: string, answer: GoalCheckinAnswer): Promise<Result<void>>;

  /** Pausar o retomar. Para los padres, retomar una propuesta del niño equivale a aprobarla. */
  setGoalPaused(goalId: string, paused: boolean): Promise<Result<void>>;

  /** Partir un paso pendiente en 2 a 4 pasos más pequeños (las Sparks se reparten). */
  splitMicrotask(microtaskId: string, titles: string[]): Promise<Result<void>>;

  /** El niño acepta o descarta un objetivo que le proponen sus padres. */
  respondToParentProposal(goalId: string, accept: boolean): Promise<Result<void>>;

  /** Los padres mandan un ánimo que Lumi entrega al niño. */
  sendEncouragement(params: { family_id: string; child_id: string; goal_id?: string; from_id: string; message: string }): Promise<Result<void>>;

  /** Ánimos pendientes del niño (se marcan como vistos al leerlos). */
  takeEncouragements(childId: string): Promise<Result<GoalEncouragement[]>>;

  /** Límite de Sparks ✦ de un objetivo que el niño puede empezar solo (0 = siempre con los padres). */
  getChildGoalSparkLimit(familyId: string): Promise<number>;
  setChildGoalSparkLimit(familyId: string, limit: number): Promise<Result<void>>;
}
