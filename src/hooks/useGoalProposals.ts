'use client';

import { useEffect, useState } from 'react';
import { decomposeGoalWithAI } from '@/lib/goals/decomposeAI';
import { getGoalsAdapter } from '@/lib/adapters';
import { DEFAULT_CHILD_GOAL_SPARK_LIMIT, suggestedStepSparks, type GoalTemplate } from '@/lib/goals/goalFollowUp';
import type { CreateChildGoalResult } from '@/lib/goals/adapters/IGoalsAdapter';
import type { GoalWithMicrotasks } from '@/types';

const goalsAdapter = getGoalsAdapter();

/**
 * Creación de objetivos por parte del niño. Si la suma de Sparks ✦ cabe en el límite de su
 * familia, empieza ya; si no, se lo enseña a sus padres. También sirve para rehacer una
 * propuesta (la suya o una que le proponen sus padres).
 */
export function useGoalProposals(
  familyId?: string,
  childId?: string,
  onSubmitted?: (result: CreateChildGoalResult, title: string) => void
) {
  const [isProposingGoal, setIsProposingGoal] = useState(false);
  const [goalPropTitle, setGoalPropTitle] = useState('');
  const [goalPropWhy, setGoalPropWhy] = useState('');
  const [goalPropSteps, setGoalPropSteps] = useState<string[]>(['', '', '']);
  const [goalPropSubmitting, setGoalPropSubmitting] = useState(false);
  const [goalPropError, setGoalPropError] = useState('');
  const [isGeneratingAIDecompose, setIsGeneratingAIDecompose] = useState(false);
  const [reviseGoalId, setReviseGoalId] = useState<string | null>(null);
  const [sparkLimit, setSparkLimit] = useState(DEFAULT_CHILD_GOAL_SPARK_LIMIT);

  useEffect(() => {
    if (!familyId) return;
    let cancelled = false;
    goalsAdapter.getChildGoalSparkLimit(familyId).then(limit => {
      if (!cancelled) setSparkLimit(limit);
    });
    return () => { cancelled = true; };
  }, [familyId, isProposingGoal]);

  const resetGoalProposalForm = () => {
    setGoalPropTitle('');
    setGoalPropWhy('');
    setGoalPropSteps(['', '', '']);
    setGoalPropError('');
    setGoalPropSubmitting(false);
    setIsGeneratingAIDecompose(false);
    setReviseGoalId(null);
  };

  /** Abrir el formulario con una idea de la lista. */
  const startFromTemplate = (template: GoalTemplate) => {
    setGoalPropTitle(template.title);
    setGoalPropWhy(template.why);
    setGoalPropSteps([...template.steps]);
  };

  /** Abrir el formulario para cambiar una propuesta (propia o de los padres). */
  const startRevision = (goal: GoalWithMicrotasks) => {
    resetGoalProposalForm();
    setGoalPropTitle(goal.title);
    setGoalPropWhy(goal.why ?? '');
    setGoalPropSteps(goal.microtasks.length > 0 ? goal.microtasks.map(t => t.title) : ['', '', '']);
    setReviseGoalId(goal.id);
    setIsProposingGoal(true);
  };

  const setGoalPropStepValue = (index: number, value: string) => {
    setGoalPropSteps((prev) => {
      const next = [...prev];
      if (index >= next.length) {
        while (next.length <= index) next.push('');
      }
      next[index] = value;
      return next;
    });
  };

  const addGoalPropStep = () => {
    setGoalPropSteps((prev) => [...prev, '']);
  };

  const removeGoalPropStep = (index: number) => {
    setGoalPropSteps((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  };

  const setTargetStepCount = (count: number) => {
    const validCount = Math.max(1, Math.min(10, count));
    setGoalPropSteps((prev) => {
      if (prev.length === validCount) return prev;
      if (prev.length < validCount) {
        const next = [...prev];
        while (next.length < validCount) next.push('');
        return next;
      }
      return prev.slice(0, validCount);
    });
  };

  const handleAIDecomposeInModal = async () => {
    if (!goalPropTitle.trim()) return;
    setIsGeneratingAIDecompose(true);
    const targetCount = goalPropSteps.length > 0 ? goalPropSteps.length : 3;
    const result = await decomposeGoalWithAI(goalPropTitle, targetCount);
    setIsGeneratingAIDecompose(false);

    if (result.microtasks.length > 0) {
      setGoalPropSteps(result.microtasks.map((m) => m.title));
    }
  };

  const handleProposeGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = goalPropTitle.trim();
    if (!title) {
      setGoalPropError('Ponle un nombre a lo que quieres conseguir.');
      return;
    }
    if (!childId || !familyId) {
      setGoalPropError('Parece que se ha cerrado la sesión. Vuelve a entrar e inténtalo otra vez.');
      return;
    }

    const steps = goalPropSteps.map(s => s.trim()).filter(Boolean);
    if (steps.length === 0) {
      setGoalPropError('Escribe al menos un paso, o pídele ideas a Lumi.');
      return;
    }

    setGoalPropSubmitting(true);
    setGoalPropError('');

    const result = await goalsAdapter.createChildGoal({
      family_id: familyId,
      child_id: childId,
      title,
      why: goalPropWhy.trim() || undefined,
      revise_goal_id: reviseGoalId ?? undefined,
      steps: steps.slice(0, 8).map((t, idx, all) => ({
        title: t,
        spark_value: suggestedStepSparks(idx, all.length),
        effort_level: idx === 0 ? 'easy' : idx === all.length - 1 ? 'stretch' : 'medium',
      })),
    });

    setGoalPropSubmitting(false);

    if (!result.ok) {
      setGoalPropError('No se ha podido guardar. Prueba otra vez en un momento.');
      return;
    }

    resetGoalProposalForm();
    setIsProposingGoal(false);
    onSubmitted?.(result.data, title);
  };

  /** Sparks que sumaría el objetivo tal como está escrito ahora. */
  const draftTotalSparks = (() => {
    const count = goalPropSteps.map(s => s.trim()).filter(Boolean).length;
    return Array.from({ length: count }, (_, i) => suggestedStepSparks(i, count)).reduce((a, b) => a + b, 0);
  })();

  return {
    isProposingGoal,
    setIsProposingGoal: (open: boolean) => {
      if (open) resetGoalProposalForm();
      setIsProposingGoal(open);
    },
    goalPropTitle,
    setGoalPropTitle,
    goalPropWhy,
    setGoalPropWhy,
    goalPropSteps,
    setGoalPropSteps,
    setGoalPropStepValue,
    addGoalPropStep,
    removeGoalPropStep,
    setTargetStepCount,
    // Legacy getters/setters for backwards compatibility
    goalPropStep1: goalPropSteps[0] || '',
    setGoalPropStep1: (v: string) => setGoalPropStepValue(0, v),
    goalPropStep2: goalPropSteps[1] || '',
    setGoalPropStep2: (v: string) => setGoalPropStepValue(1, v),
    goalPropStep3: goalPropSteps[2] || '',
    setGoalPropStep3: (v: string) => setGoalPropStepValue(2, v),
    goalPropSubmitting,
    setGoalPropSubmitting,
    goalPropError,
    setGoalPropError,
    isGeneratingAIDecompose,
    handleAIDecomposeInModal,
    handleProposeGoalSubmit,
    resetGoalProposalForm,
    startFromTemplate,
    startRevision,
    isRevisingGoal: reviseGoalId !== null,
    childGoalSparkLimit: sparkLimit,
    draftTotalSparks,
  };
}
