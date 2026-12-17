'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useFamily } from '@/lib/family/FamilyProvider';
import { useAuth } from '@/lib/auth/AuthProvider';
import { getGoalsAdapter } from '@/lib/adapters';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SparkBadge } from '@/components/ui/SparkBadge';
import { cn } from '@/lib/utils';
import {
  CHECKIN_ANSWER_LABELS,
  DEFAULT_CHILD_GOAL_SPARK_LIMIT,
  daysWithoutProgress,
  isAwaitingChild,
  isChildProposal,
  isResting,
  isStalled,
  nextStep,
  parentStallSentence,
  remaining,
} from '@/lib/goals/goalFollowUp';
import { suggestSmallerSteps } from '@/lib/goals/splitStepAI';
import type { GoalWithMicrotasks } from '@/types';

const goalsAdapter = getGoalsAdapter();

const ENCOURAGEMENT_PRESETS = [
  'Estoy muy orgulloso de ti, vas genial.',
  'Si quieres, mañana lo hacemos juntos.',
  'No hay prisa. Cuando te apetezca, aquí estamos.',
];

const LIMIT_OPTIONS = [
  { value: 0, label: 'Siempre con nosotros' },
  { value: 10, label: 'Hasta 10 Sparks ✦' },
  { value: 15, label: 'Hasta 15 Sparks ✦' },
  { value: 25, label: 'Hasta 25 Sparks ✦' },
  { value: 40, label: 'Hasta 40 Sparks ✦' },
];

export default function GoalsPage() {
  const { children, family } = useFamily();
  const { profile } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>(children[0]?.id ?? '');
  const [goals, setGoals] = useState<GoalWithMicrotasks[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyGoalId, setBusyGoalId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [sparkLimit, setSparkLimit] = useState(DEFAULT_CHILD_GOAL_SPARK_LIMIT);

  const childId = selectedChildId || children[0]?.id || '';
  const childName = children.find(c => c.id === childId)?.display_name ?? 'tu hijo/a';

  const refresh = useCallback(async () => {
    if (!childId) {
      setLoading(false);
      return;
    }
    const result = await goalsAdapter.getGoals(childId);
    if (result.ok) setGoals(result.data.filter(g => g.child_id === childId || !g.child_id));
    setLoading(false);
  }, [childId]);

  useEffect(() => {
    queueMicrotask(() => { void refresh(); });
  }, [refresh]);

  useEffect(() => {
    if (!family?.id) return;
    goalsAdapter.getChildGoalSparkLimit(family.id).then(setSparkLimit);
  }, [family?.id]);

  async function run(goalId: string, action: () => Promise<{ ok: boolean }>, okText: string) {
    setBusyGoalId(goalId);
    const res = await action();
    setBusyGoalId(null);
    setNotice(res.ok ? okText : 'No se ha podido guardar. Prueba otra vez en un momento.');
    if (res.ok) await refresh();
  }

  async function changeLimit(value: number) {
    if (!family?.id) return;
    const res = await goalsAdapter.setChildGoalSparkLimit(family.id, value);
    if (res.ok) {
      setSparkLimit(value);
      setNotice(value === 0
        ? 'Hecho. Todos los objetivos nuevos pasarán por vosotros.'
        : `Hecho. Podrán empezar solos objetivos de hasta ${value} Sparks ✦.`);
    }
  }

  const stalled   = goals.filter(g => isStalled(g));
  const proposals = goals.filter(isChildProposal);
  const awaiting  = goals.filter(isAwaitingChild);
  const active    = goals.filter(g => g.status === 'active' && !isStalled(g));
  const resting   = goals.filter(isResting);
  const completed = goals.filter(g => g.status === 'completed');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl text-stone-800">Objetivos</h1>
        <Link href="/dashboard/goals/new">
          <Button variant="primary" size="sm">+ Nuevo</Button>
        </Link>
      </div>

      {children.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {children.map(child => (
            <button
              key={child.id}
              onClick={() => { setSelectedChildId(child.id); setNotice(''); }}
              className={cn(
                'px-4 py-2 rounded-full text-sm font-medium border transition-all',
                childId === child.id
                  ? 'bg-bloom-50 border-bloom-300 text-bloom-700'
                  : 'bg-white border-stone-200 text-stone-500'
              )}
            >
              {child.display_name}
            </button>
          ))}
        </div>
      )}

      {notice && (
        <p role="status" className="text-sm text-moss-800 bg-moss-50 border border-moss-200 rounded-2xl px-4 py-2.5">{notice}</p>
      )}

      {loading && <p className="text-stone-400 text-sm text-center py-8">Cargando...</p>}

      {!loading && goals.length === 0 && (
        <Card variant="warm" className="text-center py-10">
          <p className="text-stone-500 mb-4">{childName} todavía no tiene objetivos.</p>
          <Link href="/dashboard/goals/new">
            <Button variant="calm">Proponerle el primero</Button>
          </Link>
        </Card>
      )}

      {stalled.length > 0 && (
        <Section title="Necesitan un empujón" hint={`Llevan unos días sin moverse. Un mensaje, un paso más pequeño o una pausa suelen bastar.`}>
          {stalled.map(goal => (
            <StalledGoalCard
              key={goal.id}
              goal={goal}
              busy={busyGoalId === goal.id}
              onEncourage={(message) => run(goal.id, () => goalsAdapter.sendEncouragement({
                family_id: goal.family_id, child_id: goal.child_id, goal_id: goal.id, from_id: profile?.id ?? '', message,
              }), `Enviado. Lumi se lo dirá a ${childName} cuando entre.`)}
              onSplit={(stepId, titles) => run(goal.id, () => goalsAdapter.splitMicrotask(stepId, titles), 'Listo, el paso ahora es más pequeño.')}
              onPause={() => run(goal.id, () => goalsAdapter.setGoalPaused(goal.id, true), 'En pausa. Lo podéis retomar cuando queráis.')}
            />
          ))}
        </Section>
      )}

      {proposals.length > 0 && (
        <Section title={`Lo propone ${childName}`}>
          {proposals.map(goal => (
            <ProposedGoalCard
              key={goal.id}
              goal={goal}
              busy={busyGoalId === goal.id}
              onApprove={() => run(goal.id, () => goalsAdapter.setGoalPaused(goal.id, false), `Aprobado. ${childName} ya puede empezar.`)}
              onReject={() => run(goal.id, () => goalsAdapter.updateGoal(goal.id, { status: 'archived', paused_reason: null }), 'Descartado. Podéis hablarlo con calma.')}
            />
          ))}
        </Section>
      )}

      {awaiting.length > 0 && (
        <Section title={`Esperando a ${childName}`} hint="Lo verá en su pantalla y podrá aceptarlo, cambiar algún paso o dejarlo para otro momento.">
          {awaiting.map(goal => <GoalCard key={goal.id} goal={goal} />)}
        </Section>
      )}

      {active.length > 0 && (
        <Section title="En marcha">
          {active.map(goal => <GoalCard key={goal.id} goal={goal} />)}
        </Section>
      )}

      {resting.length > 0 && (
        <Section title="En pausa">
          {resting.map(goal => (
            <GoalCard key={goal.id} goal={goal}>
              <Button
                size="sm"
                variant="secondary"
                loading={busyGoalId === goal.id}
                onClick={() => run(goal.id, () => goalsAdapter.setGoalPaused(goal.id, false), 'Retomado. Volverá a aparecerle en su pantalla.')}
              >
                Retomar
              </Button>
            </GoalCard>
          ))}
        </Section>
      )}

      {completed.length > 0 && (
        <Section title="Conseguidos">
          {completed.map(goal => <GoalCard key={goal.id} goal={goal} />)}
        </Section>
      )}

      <Card variant="bordered" className="p-4 flex flex-col gap-2">
        <p className="text-sm font-semibold text-stone-700">Objetivos que pueden empezar solos</p>
        <p className="text-xs text-stone-500">
          Si un objetivo que crean ellos suma estas Sparks ✦ o menos, empieza sin esperar. Si suma más, os llega aquí para verlo juntos.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {LIMIT_OPTIONS.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => changeLimit(opt.value)}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs border transition-colors',
                sparkLimit === opt.value
                  ? 'bg-bloom-50 border-bloom-300 text-bloom-700 font-semibold'
                  : 'bg-white border-stone-200 text-stone-500 hover:border-stone-300'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-xs text-stone-500 font-semibold uppercase tracking-widest">{title}</h2>
        {hint && <p className="text-xs text-stone-400 mt-0.5">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function StalledGoalCard({
  goal, busy, onEncourage, onSplit, onPause,
}: {
  goal: GoalWithMicrotasks;
  busy: boolean;
  onEncourage: (message: string) => void;
  onSplit: (stepId: string, titles: string[]) => void;
  onPause: () => void;
}) {
  const [mode, setMode] = useState<'idle' | 'encourage' | 'split'>('idle');
  const [message, setMessage] = useState('');
  const [pieces, setPieces] = useState<string[]>([]);
  const [thinking, setThinking] = useState(false);
  const step = nextStep(goal);

  async function openSplit() {
    if (!step) return;
    setMode('split');
    setThinking(true);
    setPieces(await suggestSmallerSteps(step.title, goal.title));
    setThinking(false);
  }

  return (
    <Card variant="bordered" className="p-4 border-amber-200 bg-amber-50/30 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-stone-700 text-sm">{goal.title}</p>
          <p className="text-xs text-stone-500 mt-0.5">{parentStallSentence(goal)}</p>
          {goal.child_checkin && (
            <p className="text-xs text-amber-800 mt-1">{CHECKIN_ANSWER_LABELS[goal.child_checkin].parent}.</p>
          )}
        </div>
        <SparkBadge count={remaining(goal).sparks} size="sm" />
      </div>

      {mode === 'idle' && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="primary" disabled={busy} onClick={() => setMode('encourage')}>Mandarle ánimo</Button>
          {step && <Button size="sm" variant="secondary" disabled={busy} onClick={openSplit}>Hacer el paso más pequeño</Button>}
          <Button size="sm" variant="ghost" loading={busy} onClick={onPause} className="text-stone-500">Pausar</Button>
        </div>
      )}

      {mode === 'encourage' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {ENCOURAGEMENT_PRESETS.map(p => (
              <button key={p} type="button" onClick={() => setMessage(p)}
                className="text-xs px-3 py-1.5 rounded-full border border-stone-200 bg-white text-stone-600 hover:border-bloom-300">
                {p}
              </button>
            ))}
          </div>
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value.slice(0, 200))}
            rows={2}
            placeholder="O escríbele algo tuyo"
            className="w-full px-3 py-2 rounded-2xl border border-stone-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-bloom-300 resize-none"
          />
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => setMode('idle')}>Cancelar</Button>
            <Button size="sm" loading={busy} disabled={!message.trim()} onClick={() => { onEncourage(message.trim()); setMode('idle'); setMessage(''); }}>
              Enviar
            </Button>
          </div>
        </div>
      )}

      {mode === 'split' && step && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-stone-500">«{step.title}» se convertiría en:</p>
          {thinking ? (
            <p className="text-xs text-stone-400">Buscando pasos más pequeños...</p>
          ) : (
            pieces.map((p, i) => (
              <input
                key={i}
                value={p}
                onChange={e => setPieces(prev => prev.map((x, j) => (j === i ? e.target.value : x)))}
                className="w-full px-3 py-2 rounded-2xl border border-stone-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-bloom-300"
              />
            ))
          )}
          <p className="text-[11px] text-stone-400">Las {step.spark_value} Sparks ✦ del paso se reparten entre los nuevos.</p>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => setMode('idle')}>Cancelar</Button>
            <Button
              size="sm"
              loading={busy}
              disabled={thinking || pieces.filter(p => p.trim()).length < 2}
              onClick={() => { onSplit(step.id, pieces.map(p => p.trim()).filter(Boolean)); setMode('idle'); }}
            >
              Cambiarlo
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function ProposedGoalCard({
  goal, busy, onApprove, onReject,
}: {
  goal: GoalWithMicrotasks;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <Card variant="bordered" className="p-4 border-indigo-200 bg-indigo-50/10 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-stone-700 text-sm">{goal.title}</p>
          {goal.why && <p className="text-xs text-stone-500 mt-1">«{goal.why}»</p>}
        </div>
        <SparkBadge count={goal.total_sparks} size="sm" />
      </div>
      <ol className="flex flex-col gap-1 pl-5 list-decimal text-xs text-stone-600">
        {goal.microtasks.map(task => (
          <li key={task.id}>
            {task.title} <span className="text-stone-400">· {task.spark_value} Sparks ✦</span>
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-2 justify-end border-t border-stone-100/50 pt-3">
        <Button variant="ghost" size="sm" disabled={busy} onClick={onReject} className="text-stone-400 text-xs">
          Ahora no
        </Button>
        <Link href={`/dashboard/goals/edit?id=${goal.id}`}>
          <Button variant="secondary" size="sm" disabled={busy} className="text-xs">Ajustar</Button>
        </Link>
        <Button variant="primary" size="sm" loading={busy} onClick={onApprove} className="text-xs">
          Aprobar
        </Button>
      </div>
    </Card>
  );
}

function GoalCard({ goal, children }: { goal: GoalWithMicrotasks; children?: React.ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const done = goal.microtasks.filter(t => t.status === 'complete').length;
  const total = goal.microtasks.length;
  const days = daysWithoutProgress(goal);
  const status =
    goal.status === 'completed' ? 'Conseguido' :
    goal.status !== 'active' ? null :
    days === 0 ? 'Ha avanzado hoy' :
    days === 1 ? 'Último avance: ayer' :
    `Último avance: hace ${days} días`;

  return (
    <Card variant="bordered" className="p-4">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setExpanded(e => !e)}>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-medium text-stone-700 text-sm truncate">{goal.title}</p>
            {goal.origin === 'child_solo' && (
              <span className="text-[10px] text-lavender-600 bg-lavender-50 px-1.5 py-0.5 rounded-full border border-lavender-200">lo empezó solo</span>
            )}
          </div>
          <div className="mt-2 flex items-center gap-3">
            <ProgressBar value={goal.progress} color="lavender" className="flex-1" />
            <span className="text-xs text-stone-400 flex-shrink-0">{done}/{total}</span>
          </div>
          {status && <p className="text-[11px] text-stone-400 mt-1">{status}</p>}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <SparkBadge count={goal.total_sparks} size="sm" />
          <Link href={`/dashboard/goals/edit?id=${goal.id}`} aria-label={`Editar ${goal.title}`} className="text-xs text-stone-300 hover:text-bloom-500 transition-colors">
            ✎
          </Link>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 flex flex-col gap-2 border-t border-stone-100 pt-4 animate-slide-up">
          {goal.microtasks.map(task => (
            <div key={task.id} className="flex items-center gap-2 text-xs">
              <div className={cn(
                'w-4 h-4 rounded-full border flex-shrink-0 flex items-center justify-center',
                task.status === 'complete' ? 'bg-moss-400 border-moss-400' : 'border-stone-300'
              )} />
              <span className={cn(task.status === 'complete' ? 'text-stone-400 line-through' : 'text-stone-600')}>
                {task.title}
              </span>
            </div>
          ))}
        </div>
      )}

      {children && <div className="mt-3 flex justify-end">{children}</div>}
    </Card>
  );
}
