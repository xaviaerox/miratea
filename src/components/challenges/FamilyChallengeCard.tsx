'use client';

// ============================================================
// MIRATEA — Tarjeta de un reto en familia (vista de padres y de niños)
// Muestra el avance de todos juntos y las últimas aportaciones.
// Nunca muestra cuántas veces ha aportado cada uno.
// ============================================================

import { useState } from 'react';
import { Check, Users } from 'lucide-react';
import { getChallengesAdapter } from '@/lib/adapters';
import {
  canContributeToday,
  challengeProgress,
  contributeMessage,
  contributionFeed,
  progressSentence,
  rewardSentence,
} from '@/lib/challenges/challengeLogic';
import type { ChallengeActor } from '@/lib/challenges/adapters/IChallengesAdapter';
import type { ContributeResult, FamilyChallengeWithProgress } from '@/types';

const challengesAdapter = getChallengesAdapter();

export function timeAgo(iso: string, now: Date = new Date()): string {
  const diffMin = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (diffMin < 2) return 'ahora mismo';
  if (diffMin < 60) return `hace ${diffMin} min`;
  const hours = Math.round(diffMin / 60);
  if (hours < 24) return hours === 1 ? 'hace 1 hora' : `hace ${hours} horas`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'ayer';
  return `hace ${days} días`;
}

interface Props {
  challenge: FamilyChallengeWithProgress;
  actor: ChallengeActor;
  namesById: Record<string, string>;
  /** Tras aportar: resultado y frase para Lumi o para la tarjeta. */
  onContributed: (result: ContributeResult, message: string) => void;
  /** Solo en el panel de padres. */
  onArchive?: () => void;
}

export function FamilyChallengeCard({ challenge, actor, namesById, onContributed, onArchive }: Props) {
  const progress = challengeProgress(challenge, challenge.contributions);
  const feed = contributionFeed(challenge.contributions, namesById, 3);
  const reward = rewardSentence(challenge);
  const canContribute = canContributeToday(challenge, actor.id);

  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await challengesAdapter.contribute(challenge.id, actor, note);
    setBusy(false);
    if (!res.ok) {
      setError(res.error.message.includes('aportado mucho')
        ? 'Hoy ya has aportado mucho a este reto. Mañana puedes seguir.'
        : 'No se ha podido apuntar. Prueba otra vez en un momento.');
      return;
    }
    const text = contributeMessage(res.data);
    setMessage(text);
    setNote('');
    setWriting(false);
    onContributed(res.data, text);
  }

  return (
    <div
      className={`w-full rounded-3xl border p-5 shadow-soft flex flex-col gap-3 text-left ${
        progress.done ? 'bg-emerald-50/80 border-emerald-200' : 'bg-white border-stone-200/90'
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="text-3xl leading-none" aria-hidden>{challenge.emoji}</span>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
            <Users className="w-3 h-3" /> Reto en familia
          </p>
          <h3 className="font-display font-bold text-stone-800 text-base leading-snug">{challenge.title}</h3>
          {challenge.description && (
            <p className="text-xs text-stone-600 font-body mt-0.5 leading-relaxed">{challenge.description}</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div
          className="w-full h-3 bg-stone-100 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={progress.target}
          aria-valuenow={Math.min(progress.count, progress.target)}
          aria-label={`${Math.min(progress.count, progress.target)} de ${progress.target} aportaciones`}
        >
          <div
            className={`h-full rounded-full transition-all duration-700 ${progress.done ? 'bg-emerald-500' : 'bg-amber-400'}`}
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        <div className="flex justify-between text-xs font-body">
          <span className="font-semibold text-stone-700">{progressSentence(progress)}</span>
          <span className="text-stone-500">{Math.min(progress.count, progress.target)} / {progress.target}</span>
        </div>
        {reward && !progress.done && <p className="text-[11px] text-amber-800 font-body">{reward}</p>}
      </div>

      {feed.length > 0 && (
        <ul className="flex flex-col gap-1 border-t border-stone-100 pt-2">
          {feed.map(item => (
            <li key={item.id} className="text-xs text-stone-600 font-body flex gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong className="text-stone-700">{item.who}</strong>
                {item.note ? `: ${item.note}` : ' ha aportado'}
                <span className="text-stone-400"> · {timeAgo(item.created_at)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {message && <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 rounded-2xl px-3 py-2">{message}</p>}
      {error && <p className="text-xs text-amber-900 bg-amber-50 rounded-2xl px-3 py-2">{error}</p>}

      {challenge.status === 'active' && (
        writing ? (
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-stone-700" htmlFor={`note-${challenge.id}`}>
              ¿Qué has hecho? (si quieres contarlo)
            </label>
            <input
              id={`note-${challenge.id}`}
              value={note}
              maxLength={140}
              onChange={e => setNote(e.target.value)}
              placeholder="He recogido mis juguetes"
              className="w-full rounded-2xl border border-stone-200 px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={submit}
                className="flex-1 text-sm font-bold py-2.5 rounded-2xl bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busy ? 'Apuntando…' : 'Apuntarlo'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => { setWriting(false); setNote(''); }}
                className="text-sm font-semibold px-4 py-2.5 rounded-2xl border border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer"
              >
                Ahora no
              </button>
            </div>
          </div>
        ) : canContribute ? (
          <button
            type="button"
            onClick={() => { setWriting(true); setMessage(null); setError(null); }}
            className="w-full text-sm font-bold py-2.5 rounded-2xl bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 transition-colors cursor-pointer"
          >
            He aportado algo ✓
          </button>
        ) : (
          <p className="text-xs text-stone-500 font-body text-center">Por hoy ya has aportado mucho. Mañana puedes seguir.</p>
        )
      )}

      {onArchive && challenge.status === 'active' && (
        confirmArchive ? (
          <div className="flex items-center justify-between gap-2 text-xs bg-stone-50 rounded-2xl px-3 py-2">
            <span className="text-stone-600">¿Lo guardamos sin terminar? Nadie pierde lo que ya ha ganado.</span>
            <div className="flex gap-1.5 shrink-0">
              <button type="button" onClick={onArchive} className="font-bold text-stone-700 px-2 py-1 rounded-lg hover:bg-stone-200 cursor-pointer">Sí</button>
              <button type="button" onClick={() => setConfirmArchive(false)} className="text-stone-500 px-2 py-1 rounded-lg hover:bg-stone-200 cursor-pointer">No</button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmArchive(true)}
            className="self-end text-[11px] text-stone-500 hover:text-stone-700 underline underline-offset-2 cursor-pointer"
          >
            Guardar sin terminar
          </button>
        )
      )}
    </div>
  );
}
