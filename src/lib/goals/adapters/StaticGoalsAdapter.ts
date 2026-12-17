// ============================================================
// MIRA — StaticGoalsAdapter
// ============================================================

import type { IGoalsAdapter, CreateGoalParams, CreateChildGoalParams, CreateChildGoalResult } from './IGoalsAdapter';
import type { Goal, GoalCheckinAnswer, GoalEncouragement, GoalMicrotask, GoalWithMicrotasks, Result } from '../../../types';
import { DEFAULT_CHILD_GOAL_SPARK_LIMIT, canStartAlone, splitSparks } from '@/lib/goals/goalFollowUp';
import { computeGoalProgress } from '@/lib/goals/MicrotaskEngine';
import type { ParsedMicrotask } from '@/lib/goals/MicrotaskEngine';

const STATIC_GOALS: GoalWithMicrotasks[] = [
  {
    id: 'goal-1',
    family_id: 'static-family-1',
    child_id: 'static-child-1',
    title: 'Aprender a atar mis cordones',
    description: 'Quiero hacerlo por mí mismo/a',
    why: 'Para no necesitar ayuda todas las mañanas',
    status: 'active',
    value_dimensions: ['autonomy', 'courage'],
    total_sparks: 10,
    visibility: 'child_and_parent',
    co_created: true,
    one_per_day: true,
    created_by: 'static-parent-1',
    created_at: new Date(Date.now() - 6 * 86_400_000).toISOString(),
    updated_at: new Date().toISOString(),
    // Demo: lleva 4 días sin avanzar, para enseñar cómo pregunta Lumi.
    last_progress_at: new Date(Date.now() - 4 * 86_400_000).toISOString(),
    origin: 'together',
    progress: 33,
    microtasks: [
      {
        id: 'mt-1', goal_id: 'goal-1', position: 1,
        title: 'Mirar cómo se hace una vez',
        effort_level: 'easy', spark_value: 1,
        value_dimensions: ['curiosity'],
        status: 'complete', ai_generated: false,
        completed_at: new Date().toISOString(),
        completed_by: 'static-child-1',
      },
      {
        id: 'mt-2', goal_id: 'goal-1', position: 2,
        title: 'Intentar hacer el primer lazo',
        effort_level: 'medium', spark_value: 3,
        value_dimensions: ['courage'],
        status: 'in_progress', ai_generated: false,
      },
      {
        id: 'mt-3', goal_id: 'goal-1', position: 3,
        title: 'Atar mis cordones completamente',
        effort_level: 'stretch', spark_value: 6,
        value_dimensions: ['autonomy', 'courage'],
        status: 'pending', ai_generated: false,
      },
    ],
  },
  {
    id: 'goal-2',
    family_id: 'static-family-1',
    child_id: 'static-child-2',
    title: 'Ordenar mis juguetes antes de cenar',
    description: 'Guardar todo en sus cajones',
    why: 'Para mantener mi habitación limpia y ganar Sparks ✦',
    status: 'active',
    value_dimensions: ['autonomy'],
    total_sparks: 6,
    visibility: 'child_and_parent',
    co_created: true,
    one_per_day: true,
    created_by: 'static-parent-1',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    progress: 0,
    microtasks: [
      {
        id: 'mt-201', goal_id: 'goal-2', position: 1,
        title: 'Recoger las piezas de construcción',
        effort_level: 'easy', spark_value: 2,
        value_dimensions: ['autonomy'],
        status: 'pending', ai_generated: false,
      },
      {
        id: 'mt-202', goal_id: 'goal-2', position: 2,
        title: 'Guardar los muñecos en su baúl',
        effort_level: 'medium', spark_value: 4,
        value_dimensions: ['autonomy'],
        status: 'pending', ai_generated: false,
      },
    ],
  },
];

export class StaticGoalsAdapter implements IGoalsAdapter {
  private _goals: GoalWithMicrotasks[] = [...STATIC_GOALS];
  private _idCounter = 200;

  private _nextId(): string { return `static-${++this._idCounter}`; }

  async getGoals(childId: string): Promise<Result<GoalWithMicrotasks[]>> {
    let results = this._goals.filter(
      g => g.child_id === childId && g.status !== 'archived'
    );
    if (results.length === 0) {
      results = this._goals.filter(g => g.status !== 'archived');
    }
    return { ok: true, data: results };
  }

  async getGoal(goalId: string): Promise<Result<GoalWithMicrotasks>> {
    const goal = this._goals.find(g => g.id === goalId);
    if (!goal) return { ok: false, error: { code: 'not_found', message: `Goal ${goalId} not found` } };
    return { ok: true, data: goal };
  }

  async createGoal(params: CreateGoalParams): Promise<Result<GoalWithMicrotasks>> {
    const id = this._nextId();
    const microtasks: GoalMicrotask[] = (params.microtasks ?? []).map((m, i) => ({
      id: this._nextId(),
      goal_id: id,
      position: m.position ?? i + 1,
      title: m.title,
      description: m.description,
      effort_level: m.effort_level,
      spark_value: m.spark_value,
      value_dimensions: m.value_dimensions,
      status: 'pending' as const,
      ai_generated: true,
    }));

    const goal: GoalWithMicrotasks = {
      id,
      family_id: params.family_id,
      child_id: params.child_id,
      title: params.title,
      description: params.description,
      why: params.why,
      status: params.status ?? 'active',
      target_date: params.target_date,
      value_dimensions: params.value_dimensions,
      total_sparks: microtasks.reduce((s, m) => s + m.spark_value, 0),
      visibility: params.visibility ?? 'child_and_parent',
      co_created: params.co_created ?? false,
      one_per_day: params.one_per_day ?? true,
      created_by: params.created_by,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_progress_at: new Date().toISOString(),
      origin: params.origin ?? 'parent',
      paused_reason: params.paused_reason ?? null,
      microtasks,
      progress: 0,
    };

    this._goals.push(goal);
    return { ok: true, data: goal };
  }

  async updateGoal(
    goalId: string,
    updates: Partial<Pick<Goal, 'title' | 'description' | 'why' | 'status' | 'target_date' | 'visibility' | 'co_created' | 'child_id' | 'one_per_day' | 'paused_reason'>>,
    microtasks?: Omit<GoalMicrotask, 'id' | 'goal_id'>[]
  ): Promise<Result<GoalWithMicrotasks>> {
    const idx = this._goals.findIndex(g => g.id === goalId);
    if (idx === -1) return { ok: false, error: { code: 'not_found', message: 'Goal not found' } };

    const currentGoal = this._goals[idx]!;
    let updatedMicrotasks: GoalMicrotask[] = currentGoal.microtasks;

    if (microtasks) {
      updatedMicrotasks = microtasks.map((t, i) => {
        const existingId = 'id' in t && typeof (t as { id?: string }).id === 'string'
          ? (t as { id: string }).id
          : this._nextId();
        return {
          ...t,
          id: existingId,
          goal_id: goalId,
          position: t.position ?? i + 1,
          status: t.status ?? 'pending',
          ai_generated: t.ai_generated ?? false,
        };
      });
    }

    const updated: GoalWithMicrotasks = {
      ...currentGoal,
      ...updates,
      updated_at: new Date().toISOString(),
      microtasks: updatedMicrotasks,
      total_sparks: updatedMicrotasks.reduce((sum, t) => sum + t.spark_value, 0),
      progress: Math.round(
        (updatedMicrotasks.filter(t => t.status === 'complete').length / Math.max(updatedMicrotasks.length, 1)) * 100
      ),
    };

    this._goals[idx] = updated;
    return { ok: true, data: updated };
  }

  async completeMicrotask(microtaskId: string, completedBy: string): Promise<Result<GoalMicrotask>> {
    for (let i = 0; i < this._goals.length; i++) {
      const goal = this._goals[i]!;
      const taskIdx = goal.microtasks.findIndex(t => t.id === microtaskId);
      if (taskIdx !== -1) {
        const task = goal.microtasks[taskIdx]!;
        const updatedTask: GoalMicrotask = {
          ...task,
          status: 'complete',
          completed_at: new Date().toISOString(),
          completed_by: completedBy,
        };
        const updatedMicrotasks = [...goal.microtasks];
        updatedMicrotasks[taskIdx] = updatedTask;

        const completedCount = updatedMicrotasks.filter(t => t.status === 'complete').length;
        const progress = Math.round((completedCount / updatedMicrotasks.length) * 100);
        const isGoalDone = completedCount === updatedMicrotasks.length;

        this._goals[i] = {
          ...goal,
          microtasks: updatedMicrotasks,
          progress,
          status: isGoalDone ? 'completed' : goal.status,
          updated_at: new Date().toISOString(),
          last_progress_at: new Date().toISOString(),
          child_checkin: null,
          child_checkin_at: null,
        };

        return { ok: true, data: updatedTask };
      }
    }

    return { ok: false, error: { code: 'not_found', message: 'Microtask not found' } };
  }

  async uncompleteMicrotask(microtaskId: string): Promise<Result<GoalMicrotask>> {
    for (let i = 0; i < this._goals.length; i++) {
      const goal = this._goals[i]!;
      const taskIdx = goal.microtasks.findIndex(t => t.id === microtaskId);
      if (taskIdx !== -1) {
        const task = goal.microtasks[taskIdx]!;
        const updatedTask: GoalMicrotask = {
          ...task,
          status: 'pending',
          completed_at: undefined,
          completed_by: undefined,
        };
        const updatedMicrotasks = [...goal.microtasks];
        updatedMicrotasks[taskIdx] = updatedTask;

        const completedCount = updatedMicrotasks.filter(t => t.status === 'complete').length;
        const progress = Math.round((completedCount / updatedMicrotasks.length) * 100);

        this._goals[i] = {
          ...goal,
          microtasks: updatedMicrotasks,
          progress,
          status: 'active',
          updated_at: new Date().toISOString(),
        };

        return { ok: true, data: updatedTask };
      }
    }

    return { ok: false, error: { code: 'not_found', message: 'Microtask not found' } };
  }

  async addMicrotasks(goalId: string, microtasks: ParsedMicrotask[]): Promise<Result<GoalMicrotask[]>> {
    const idx = this._goals.findIndex(g => g.id === goalId);
    if (idx === -1) return { ok: false, error: { code: 'not_found', message: 'Goal not found' } };

    const goal = this._goals[idx]!;
    const startPos = goal.microtasks.length + 1;
    const createdTasks: GoalMicrotask[] = microtasks.map((m, i) => ({
      id: this._nextId(),
      goal_id: goalId,
      position: startPos + i,
      title: m.title,
      description: m.description,
      effort_level: m.effort_level,
      spark_value: m.spark_value,
      value_dimensions: m.value_dimensions,
      status: 'pending' as const,
      ai_generated: true,
    }));

    const updatedMicrotasks = [...goal.microtasks, ...createdTasks];
    this._goals[idx] = {
      ...goal,
      microtasks: updatedMicrotasks,
      total_sparks: updatedMicrotasks.reduce((sum, t) => sum + t.spark_value, 0),
      updated_at: new Date().toISOString(),
    };

    return { ok: true, data: createdTasks };
  }

  async deleteGoal(goalId: string): Promise<Result<void>> {
    const idx = this._goals.findIndex(g => g.id === goalId);
    if (idx === -1) return { ok: false, error: { code: 'not_found', message: 'Goal not found' } };

    this._goals.splice(idx, 1);
    return { ok: true, data: undefined };
  }

  // ── Seguimiento y creación compartida (v1.8.0), mismas reglas que la base de datos ──

  private _limits = new Map<string, number>();
  private _encouragements: (GoalEncouragement & { child_id: string; seen: boolean })[] = [];

  private _patch(goalId: string, patch: Partial<GoalWithMicrotasks>): GoalWithMicrotasks | null {
    const idx = this._goals.findIndex(g => g.id === goalId);
    if (idx === -1) return null;
    const next = { ...this._goals[idx]!, ...patch, updated_at: new Date().toISOString() };
    next.total_sparks = next.microtasks.reduce((sum, t) => sum + t.spark_value, 0);
    next.progress = computeGoalProgress(next.microtasks);
    this._goals[idx] = next;
    return next;
  }

  async createChildGoal(params: CreateChildGoalParams): Promise<Result<CreateChildGoalResult>> {
    const title = params.title.trim();
    if (!title || params.steps.length < 1 || params.steps.length > 8) {
      return { ok: false, error: { code: 'invalid', message: 'El objetivo necesita un nombre y entre 1 y 8 pasos' } };
    }
    const steps = params.steps.map(s => ({ ...s, spark_value: Math.min(10, Math.max(1, Math.round(s.spark_value))) }));
    const total = steps.reduce((sum, s) => sum + s.spark_value, 0);
    const limit = await this.getChildGoalSparkLimit(params.family_id);
    const started = canStartAlone(total, limit);
    const goalId = params.revise_goal_id ?? this._nextId();
    const microtasks: GoalMicrotask[] = steps.map((s, i) => ({
      id: this._nextId(), goal_id: goalId, position: i + 1, title: s.title.trim(),
      effort_level: s.effort_level ?? 'medium', spark_value: s.spark_value, value_dimensions: ['autonomy'],
      status: 'pending', ai_generated: !!s.ai_generated,
    }));
    const base = {
      title, why: params.why?.trim() || undefined, microtasks,
      status: (started ? 'active' : 'paused') as Goal['status'],
      paused_reason: started ? null : 'proposal' as const,
      origin: (started && !params.revise_goal_id ? 'child_solo' : 'together') as Goal['origin'],
      co_created: true, last_progress_at: new Date().toISOString(),
    };
    if (params.revise_goal_id) {
      if (!this._patch(params.revise_goal_id, base)) {
        return { ok: false, error: { code: 'not_found', message: 'No se puede cambiar este objetivo' } };
      }
    } else {
      this._goals.push({
        ...base, id: goalId, family_id: params.family_id, child_id: params.child_id,
        total_sparks: total, visibility: 'child_and_parent', one_per_day: true,
        created_by: params.child_id, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        value_dimensions: ['autonomy'], progress: 0,
      });
    }
    return { ok: true, data: { goal_id: goalId, started, total_sparks: total, limit } };
  }

  async childCheckin(goalId: string, answer: GoalCheckinAnswer): Promise<Result<void>> {
    const now = new Date().toISOString();
    const patch: Partial<GoalWithMicrotasks> = answer === 'later'
      ? { status: 'paused', paused_reason: 'child_rest', child_checkin: answer, child_checkin_at: now }
      : { child_checkin: answer, child_checkin_at: now };
    return this._patch(goalId, patch) ? { ok: true, data: undefined } : { ok: false, error: { code: 'not_found', message: 'Objetivo no encontrado' } };
  }

  async setGoalPaused(goalId: string, paused: boolean): Promise<Result<void>> {
    const patch: Partial<GoalWithMicrotasks> = paused
      ? { status: 'paused', paused_reason: 'parent_pause' }
      : { status: 'active', paused_reason: null, last_progress_at: new Date().toISOString(), child_checkin: null, child_checkin_at: null };
    return this._patch(goalId, patch) ? { ok: true, data: undefined } : { ok: false, error: { code: 'not_found', message: 'Objetivo no encontrado' } };
  }

  async splitMicrotask(microtaskId: string, titles: string[]): Promise<Result<void>> {
    const goal = this._goals.find(g => g.microtasks.some(t => t.id === microtaskId));
    const task = goal?.microtasks.find(t => t.id === microtaskId);
    const clean = titles.map(t => t.trim()).filter(Boolean);
    if (!goal || !task || task.status === 'complete' || clean.length < 2 || clean.length > 4) {
      return { ok: false, error: { code: 'invalid', message: 'Este paso no se puede partir' } };
    }
    const sparks = splitSparks(task.spark_value, clean.length);
    const pieces: GoalMicrotask[] = clean.map((title, i) => ({
      id: this._nextId(), goal_id: goal.id, position: 0, title, effort_level: 'easy',
      spark_value: sparks[i]!, value_dimensions: task.value_dimensions, status: 'pending', ai_generated: true,
    }));
    const ordered = [...goal.microtasks].sort((a, b) => a.position - b.position);
    const at = ordered.findIndex(t => t.id === microtaskId);
    const merged = [...ordered.slice(0, at), ...pieces, ...ordered.slice(at + 1)].map((t, i) => ({ ...t, position: i + 1 }));
    this._patch(goal.id, { microtasks: merged, last_progress_at: new Date().toISOString(), child_checkin: null, child_checkin_at: null });
    return { ok: true, data: undefined };
  }

  async respondToParentProposal(goalId: string, accept: boolean): Promise<Result<void>> {
    const patch: Partial<GoalWithMicrotasks> = accept
      ? { status: 'active', paused_reason: null, last_progress_at: new Date().toISOString() }
      : { status: 'archived', paused_reason: null };
    return this._patch(goalId, patch) ? { ok: true, data: undefined } : { ok: false, error: { code: 'not_found', message: 'Propuesta no encontrada' } };
  }

  async sendEncouragement(params: { family_id: string; child_id: string; goal_id?: string; from_id: string; message: string }): Promise<Result<void>> {
    this._encouragements.push({
      id: this._nextId(), goal_id: params.goal_id ?? null, child_id: params.child_id,
      message: params.message.trim().slice(0, 200), from_name: 'Tu familia', created_at: new Date().toISOString(), seen: false,
    });
    return { ok: true, data: undefined };
  }

  async takeEncouragements(childId: string): Promise<Result<GoalEncouragement[]>> {
    const pending = this._encouragements.filter(e => !e.seen && e.child_id === childId);
    pending.forEach(e => { e.seen = true; });
    return { ok: true, data: pending.map(({ id, goal_id, message, from_name, created_at }) => ({ id, goal_id, message, from_name, created_at })) };
  }

  async getChildGoalSparkLimit(familyId: string): Promise<number> {
    return this._limits.get(familyId) ?? DEFAULT_CHILD_GOAL_SPARK_LIMIT;
  }

  async setChildGoalSparkLimit(familyId: string, limit: number): Promise<Result<void>> {
    this._limits.set(familyId, Math.max(0, Math.min(100, Math.round(limit))));
    return { ok: true, data: undefined };
  }
}
