'use client';

// ============================================================
// MIRA — Tarjetas de seguimiento de objetivos (vista del niño)
// ============================================================
// - GoalCheckinCard: Lumi pregunta, sin presión, cuando un objetivo lleva días parado.
// - ParentProposalCard: objetivo que proponen los padres; el niño lo acepta, lo cambia o lo deja.
// - WaitingProposalCard: propuesta del niño que espera a su familia.
// - RestingGoalCard: objetivo en pausa (nunca es un fracaso).

import { useState } from 'react';
import { Clock, Heart, Moon, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SparkBadge } from '@/components/ui/SparkBadge';
import { getGoalsAdapter } from '@/lib/adapters';
import { CHECKIN_ANSWER_LABELS, nextStep } from '@/lib/goals/goalFollowUp';
import { suggestSmallerSteps } from '@/lib/goals/splitStepAI';
import type { GoalCheckinAnswer, GoalWithMicrotasks } from '@/types';

const goalsAdapter = getGoalsAdapter();

interface CheckinProps {
  goal: GoalWithMicrotasks;
  /** Se llama al terminar, con un texto para que Lumi lo diga. */
  onDone: (lumiSays: string) => void;
}

export function GoalCheckinCard({ goal, onDone }: CheckinProps) {
  const step = nextStep(goal);
  const [busy, setBusy] = useState(false);
  const [smaller, setSmaller] = useState<string[] | null>(null);
  const [error, setError] = useState('');

  if (!step) return null;

  async function answer(choice: GoalCheckinAnswer) {
    setBusy(true);
    setError('');
    const res = await goalsAdapter.childCheckin(goal.id, choice);
    if (!res.ok) {
      setBusy(false);
      setError('No he podido guardarlo. Prueba otra vez en un momento.');
      return;
    }
    if (choice === 'hard') {
      setSmaller(await suggestSmallerSteps(step!.title, goal.title));
      setBusy(false);
      return;
    }
    setBusy(false);
    onDone(
      choice === 'today' ? `Vale. Cuando lo hagas, márcalo aquí.` :
      choice === 'help'  ? 'Se lo he contado a tu familia. Lo veréis juntos.' :
                           'Lo dejamos en pausa. Cuando te apetezca, lo retomamos.'
    );
  }

  async function acceptSmaller() {
    if (!smaller) return;
    setBusy(true);
    const res = await goalsAdapter.splitMicrotask(step!.id, smaller);
    setBusy(false);
    if (!res.ok) {
      setError('No he podido cambiar el paso. Prueba otra vez en un momento.');
      return;
    }
    onDone('Ahora el paso es más pequeño. Empieza por el primero.');
  }

  return (
    <div className="rounded-3xl border border-lavender-200 bg-lavender-50/60 p-4 shadow-soft flex flex-col gap-3">
      <div className="flex items-start gap-2.5">
        <Sparkles className="w-4 h-4 text-lavender-600 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-stone-800">¿Cómo vas con «{step.title}»?</p>
          <p className="text-xs text-stone-500 mt-0.5">Lleva unos días esperando. No pasa nada, dime cómo lo ves.</p>
        </div>
      </div>

      {!smaller ? (
        <div className="grid grid-cols-2 gap-2">
          {(['today', 'hard', 'help', 'later'] as GoalCheckinAnswer[]).map(choice => (
            <button
              key={choice}
              type="button"
              disabled={busy}
              onClick={() => answer(choice)}
              className="rounded-2xl border border-stone-200 bg-white px-3 py-2.5 text-xs font-semibold text-stone-700 hover:border-lavender-300 hover:bg-lavender-50 transition-colors disabled:opacity-60"
            >
              {CHECKIN_ANSWER_LABELS[choice].child}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-stone-600">Vale. ¿Y si lo hacemos en trocitos?</p>
          <ol className="flex flex-col gap-1.5">
            {smaller.map((s, i) => (
              <li key={i} className="flex items-center gap-2 text-xs text-stone-700 bg-white rounded-2xl border border-stone-200 px-3 py-2">
                <span className="w-5 h-5 rounded-full bg-lavender-100 text-lavender-700 text-[10px] font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <div className="flex gap-2 pt-1">
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => onDone('Lo dejamos como estaba. Cuando quieras, seguimos.')} className="flex-1">
              Mejor como estaba
            </Button>
            <Button size="sm" loading={busy} onClick={acceptSmaller} className="flex-1">
              Así mejor
            </Button>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-xl p-2">{error}</p>}
    </div>
  );
}

interface ParentProposalProps {
  goal: GoalWithMicrotasks;
  onAccepted: () => void;
  onChange: (goal: GoalWithMicrotasks) => void;
  onDeclined: () => void;
}

export function ParentProposalCard({ goal, onAccepted, onChange, onDeclined }: ParentProposalProps) {
  const [busy, setBusy] = useState(false);

  async function respond(accept: boolean) {
    setBusy(true);
    const res = await goalsAdapter.respondToParentProposal(goal.id, accept);
    setBusy(false);
    if (res.ok) {
      if (accept) onAccepted();
      else onDeclined();
    }
  }

  return (
    <div className="rounded-3xl border border-sky-200 bg-sky-50/60 p-4 shadow-soft flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Heart className="w-4 h-4 text-sky-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-[11px] font-semibold text-sky-700">Tu familia te propone</p>
            <h4 className="font-display font-semibold text-stone-800 text-sm">{goal.title}</h4>
            {goal.why && <p className="text-xs text-stone-500 mt-0.5">{goal.why}</p>}
          </div>
        </div>
        <SparkBadge count={goal.total_sparks} size="sm" />
      </div>
      {goal.microtasks.length > 0 && (
        <ol className="flex flex-col gap-1 pl-6 list-decimal text-xs text-stone-600">
          {goal.microtasks.map(t => <li key={t.id}>{t.title}</li>)}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={busy} onClick={() => respond(true)} className="flex-1 min-w-[7rem]">Vale, empiezo</Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => onChange(goal)} className="flex-1 min-w-[7rem]">Cambiar algo</Button>
        <button type="button" disabled={busy} onClick={() => respond(false)} className="text-xs text-stone-400 hover:text-stone-600 px-2">
          Ahora no
        </button>
      </div>
    </div>
  );
}

export function WaitingProposalCard({ goal }: { goal: GoalWithMicrotasks }) {
  return (
    <div className="bg-amber-50/80 border border-amber-200/80 rounded-3xl p-4 shadow-soft flex items-start gap-3">
      <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="font-display font-semibold text-stone-800 text-sm">{goal.title}</h4>
          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">Lo está mirando tu familia</span>
        </div>
        {goal.why && <p className="text-xs text-stone-500 mt-0.5">{goal.why}</p>}
        <p className="text-[11px] text-amber-700 mt-1">Cuando le den el visto bueno, aparecerá aquí para empezar.</p>
      </div>
    </div>
  );
}

interface RestingProps {
  goal: GoalWithMicrotasks;
  onResumed: () => void;
}

export function RestingGoalCard({ goal, onResumed }: RestingProps) {
  const [busy, setBusy] = useState(false);
  const childCanResume = goal.paused_reason === 'child_rest';

  async function resume() {
    setBusy(true);
    const res = await goalsAdapter.setGoalPaused(goal.id, false);
    setBusy(false);
    if (res.ok) onResumed();
  }

  return (
    <div className="bg-stone-50 border border-stone-200 rounded-3xl p-4 flex items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <Moon className="w-4 h-4 text-stone-500 shrink-0 mt-0.5" />
        <div>
          <h4 className="font-display font-semibold text-stone-700 text-sm">{goal.title}</h4>
          <p className="text-[11px] text-stone-500 mt-0.5">
            {childCanResume ? 'En pausa. Sigue aquí, esperándote.' : 'Lo habéis dejado en pausa en familia.'}
          </p>
        </div>
      </div>
      {childCanResume && (
        <Button size="sm" variant="secondary" loading={busy} onClick={resume}>Retomar</Button>
      )}
    </div>
  );
}
