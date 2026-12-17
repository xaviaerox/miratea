import type { SupabaseClient } from '@supabase/supabase-js';

import type { IGoalsAdapter, CreateGoalParams, CreateChildGoalParams, CreateChildGoalResult } from './IGoalsAdapter';
import type { Goal, GoalCheckinAnswer, GoalEncouragement, GoalMicrotask, GoalWithMicrotasks, Result } from '@/types';
import { DEFAULT_CHILD_GOAL_SPARK_LIMIT } from '@/lib/goals/goalFollowUp';
import { computeGoalProgress } from '@/lib/goals/MicrotaskEngine';
import type { ParsedMicrotask } from '@/lib/goals/MicrotaskEngine';

export class SupabaseGoalsAdapter implements IGoalsAdapter {
  constructor(private readonly client: SupabaseClient) {}

  async getGoals(childId: string): Promise<Result<GoalWithMicrotasks[]>> {
    const { data, error } = await this.client
      .from('goals')
      .select('*, microtasks:goal_microtasks(*)')
      .eq('child_id', childId)
      .neq('status', 'archived')
      .order('created_at', { ascending: false });

    if (error) return { ok: false, error: { code: 'fetch_failed', message: error.message } };

    const goals = (data ?? []).map(g => ({
      ...g,
      microtasks: (g.microtasks as GoalMicrotask[] ?? []).sort((a, b) => a.position - b.position),
      progress: computeGoalProgress(g.microtasks as GoalMicrotask[] ?? []),
    }));

    return { ok: true, data: goals };
  }

  async getGoal(goalId: string): Promise<Result<GoalWithMicrotasks>> {
    const { data, error } = await this.client
      .from('goals')
      .select('*, microtasks:goal_microtasks(*)')
      .eq('id', goalId)
      .single();

    if (error || !data) {
      return { ok: false, error: { code: 'not_found', message: error?.message ?? 'Not found' } };
    }

    const microtasks = (data.microtasks as GoalMicrotask[] ?? []).sort((a, b) => a.position - b.position);
    return { ok: true, data: { ...data, microtasks, progress: computeGoalProgress(microtasks) } };
  }

  async createGoal(params: CreateGoalParams): Promise<Result<GoalWithMicrotasks>> {
    const { microtasks: taskDrafts, ...goalData } = params;
    const { data: { user } } = await this.client.auth.getUser();
    const creatorId = user?.id ?? goalData.created_by;

    const { data: goal, error: goalError } = await this.client
      .from('goals')
      .insert({
        family_id:   goalData.family_id,
        child_id:    goalData.child_id,
        title:       goalData.title,
        description: goalData.description,
        why:         goalData.why,
        status:      goalData.status ?? 'active',
        target_date: goalData.target_date,
        value_dimensions: goalData.value_dimensions ?? ['autonomy'],
        visibility:  goalData.visibility ?? 'child_and_parent',
        co_created:  goalData.co_created ?? true,
        one_per_day: goalData.one_per_day ?? true,
        created_by:  creatorId,
        ...(goalData.origin ? { origin: goalData.origin } : {}),
        ...(goalData.paused_reason !== undefined ? { paused_reason: goalData.paused_reason } : {}),
      })
      .select()
      .single();

    if (goalError || !goal) {
      return { ok: false, error: { code: 'create_failed', message: goalError?.message ?? 'Failed' } };
    }

    let microtasks: GoalMicrotask[] = [];
    if (taskDrafts && taskDrafts.length > 0) {
      const { data: tasks, error: tasksError } = await this.client
        .from('goal_microtasks')
        .insert(taskDrafts.map(t => ({
          goal_id:          goal.id,
          position:         t.position,
          title:            t.title,
          description:      t.description,
          effort_level:     t.effort_level,
          spark_value:      t.spark_value,
          value_dimensions: t.value_dimensions,
          ai_generated:     true,
        })))
        .select();

      if (tasksError) {
        return { ok: false, error: { code: 'tasks_failed', message: tasksError.message } };
      }
      microtasks = (tasks ?? []).sort((a, b) => a.position - b.position);
    }

    return { ok: true, data: { ...goal, microtasks, progress: 0 } };
  }

  async updateGoal(
    goalId: string,
    updates: Partial<Pick<Goal, 'title' | 'description' | 'why' | 'status' | 'target_date' | 'visibility' | 'co_created' | 'child_id' | 'one_per_day' | 'paused_reason'>>,
    microtasks?: Omit<GoalMicrotask, 'id' | 'goal_id'>[]
  ): Promise<Result<GoalWithMicrotasks>> {
    const { data: goal, error } = await this.client
      .from('goals')
      .update(updates)
      .eq('id', goalId)
      .select()
      .single();

    if (error || !goal) {
      return { ok: false, error: { code: 'update_failed', message: error?.message ?? 'Failed' } };
    }

    let updatedTasks: GoalMicrotask[] = [];
    if (microtasks) {
      // Delete existing microtasks
      const { error: deleteError } = await this.client
        .from('goal_microtasks')
        .delete()
        .eq('goal_id', goalId);

      if (deleteError) {
        return { ok: false, error: { code: 'tasks_delete_failed', message: deleteError.message } };
      }

      if (microtasks.length > 0) {
        const { data: tasksData, error: insertError } = await this.client
          .from('goal_microtasks')
          .insert(microtasks.map(t => ({
            goal_id:      goalId,
            position:     t.position,
            title:        t.title,
            description:  t.description,
            effort_level: t.effort_level,
            spark_value:  t.spark_value,
            value_dimensions: t.value_dimensions,
            status:       t.status ?? 'pending',
            ai_generated: t.ai_generated ?? false,
            completed_at: t.completed_at || null,
            completed_by: t.completed_by || null,
          })))
          .select();

        if (insertError) {
          return { ok: false, error: { code: 'tasks_insert_failed', message: insertError.message } };
        }
        updatedTasks = (tasksData ?? []).sort((a, b) => a.position - b.position);
      }
    } else {
      // Fetch existing microtasks
      const { data: tasksData, error: fetchError } = await this.client
        .from('goal_microtasks')
        .select('*')
        .eq('goal_id', goalId);

      if (!fetchError && tasksData) {
        updatedTasks = (tasksData ?? []).sort((a, b) => a.position - b.position);
      }
    }

    return { ok: true, data: { ...goal, microtasks: updatedTasks, progress: computeGoalProgress(updatedTasks) } };
  }

  async completeMicrotask(microtaskId: string, completedBy: string): Promise<Result<GoalMicrotask>> {
    const { data, error } = await this.client
      .from('goal_microtasks')
      .update({ status: 'complete', completed_at: new Date().toISOString(), completed_by: completedBy })
      .eq('id', microtaskId)
      .select()
      .single();

    if (error || !data) {
      return { ok: false, error: { code: 'complete_failed', message: error?.message ?? 'Failed' } };
    }

    if (data.goal_id) {
      const { data: allTasks } = await this.client
        .from('goal_microtasks')
        .select('status')
        .eq('goal_id', data.goal_id);

      if (allTasks && allTasks.length > 0 && allTasks.every(t => t.status === 'complete')) {
        await this.client
          .from('goals')
          .update({ status: 'completed' })
          .eq('id', data.goal_id);
      }
    }

    return { ok: true, data };
  }

  async uncompleteMicrotask(microtaskId: string): Promise<Result<GoalMicrotask>> {
    const { data, error } = await this.client
      .from('goal_microtasks')
      .update({ status: 'pending', completed_at: null, completed_by: null })
      .eq('id', microtaskId)
      .select()
      .single();

    if (error || !data) {
      return { ok: false, error: { code: 'uncomplete_failed', message: error?.message ?? 'Failed' } };
    }

    if (data.goal_id) {
      await this.client
        .from('goals')
        .update({ status: 'active' })
        .eq('id', data.goal_id)
        .eq('status', 'completed');
    }

    return { ok: true, data };
  }

  async addMicrotasks(goalId: string, microtasks: ParsedMicrotask[]): Promise<Result<GoalMicrotask[]>> {
    const { data, error } = await this.client
      .from('goal_microtasks')
      .insert(microtasks.map(t => ({
        goal_id:      goalId,
        position:     t.position,
        title:        t.title,
        description:  t.description,
        effort_level: t.effort_level,
        spark_value:  t.spark_value,
        value_dimensions: t.value_dimensions,
        ai_generated: true,
      })))
      .select();

    if (error) return { ok: false, error: { code: 'insert_failed', message: error.message } };
    return { ok: true, data: (data ?? []).sort((a, b) => a.position - b.position) };
  }

  // ── Seguimiento y creación compartida (v1.8.0) ──────────────────

  private fail<T>(code: string, message: string): Result<T> {
    return { ok: false, error: { code, message } };
  }

  async createChildGoal(params: CreateChildGoalParams): Promise<Result<CreateChildGoalResult>> {
    const { data, error } = await this.client.rpc('create_child_goal', {
      p_title: params.title,
      p_why: params.why ?? null,
      p_steps: params.steps,
      p_revise_goal_id: params.revise_goal_id ?? null,
    });
    if (error || !data) return this.fail('create_failed', error?.message ?? 'No se pudo crear el objetivo');
    return { ok: true, data: data as CreateChildGoalResult };
  }

  async childCheckin(goalId: string, answer: GoalCheckinAnswer): Promise<Result<void>> {
    const { error } = await this.client.rpc('goal_child_checkin', { p_goal_id: goalId, p_answer: answer });
    return error ? this.fail('checkin_failed', error.message) : { ok: true, data: undefined };
  }

  async setGoalPaused(goalId: string, paused: boolean): Promise<Result<void>> {
    const { error } = await this.client.rpc('set_goal_paused', { p_goal_id: goalId, p_paused: paused });
    return error ? this.fail('pause_failed', error.message) : { ok: true, data: undefined };
  }

  async splitMicrotask(microtaskId: string, titles: string[]): Promise<Result<void>> {
    const { error } = await this.client.rpc('split_goal_step', { p_microtask_id: microtaskId, p_titles: titles });
    return error ? this.fail('split_failed', error.message) : { ok: true, data: undefined };
  }

  async respondToParentProposal(goalId: string, accept: boolean): Promise<Result<void>> {
    const { error } = await this.client.rpc('respond_goal_proposal', { p_goal_id: goalId, p_accept: accept });
    return error ? this.fail('respond_failed', error.message) : { ok: true, data: undefined };
  }

  async sendEncouragement(params: { family_id: string; child_id: string; goal_id?: string; from_id: string; message: string }): Promise<Result<void>> {
    const { error } = await this.client.from('goal_encouragements').insert({
      family_id: params.family_id,
      child_id: params.child_id,
      goal_id: params.goal_id ?? null,
      from_profile: params.from_id,
      message: params.message.trim().slice(0, 200),
    });
    return error ? this.fail('encouragement_failed', error.message) : { ok: true, data: undefined };
  }

  async takeEncouragements(): Promise<Result<GoalEncouragement[]>> {
    const { data, error } = await this.client.rpc('take_goal_encouragements');
    if (error) return this.fail('encouragements_failed', error.message);
    return { ok: true, data: (data ?? []) as GoalEncouragement[] };
  }

  async getChildGoalSparkLimit(familyId: string): Promise<number> {
    const { data, error } = await this.client.rpc('child_goal_spark_limit', { p_family_id: familyId });
    return error || typeof data !== 'number' ? DEFAULT_CHILD_GOAL_SPARK_LIMIT : data;
  }

  async setChildGoalSparkLimit(familyId: string, limit: number): Promise<Result<void>> {
    const value = Math.max(0, Math.min(100, Math.round(limit)));
    const { data: fam, error: readError } = await this.client.from('families').select('settings').eq('id', familyId).single();
    if (readError) return this.fail('limit_failed', readError.message);
    const settings = { ...((fam?.settings as Record<string, unknown> | null) ?? {}), child_goal_spark_limit: value };
    const { error } = await this.client.from('families').update({ settings }).eq('id', familyId);
    return error ? this.fail('limit_failed', error.message) : { ok: true, data: undefined };
  }
}
