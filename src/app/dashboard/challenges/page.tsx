'use client';

// ============================================================
// MIRATEA — Retos en familia (panel de padres)
// Los padres crean retos comunes; toda la familia aporta y lo celebra junta.
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFamily } from '@/lib/family/FamilyProvider';
import { useAuth } from '@/lib/auth/AuthProvider';
import { getChallengesAdapter } from '@/lib/adapters';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { FamilyChallengeCard } from '@/components/challenges/FamilyChallengeCard';
import {
  BONUS_SPARKS_RANGE,
  CHALLENGE_EMOJIS,
  CHALLENGE_TEMPLATES,
  CONTRIBUTION_SPARKS_RANGE,
  MAX_DAILY_CONTRIBUTIONS,
  TARGET_RANGE,
  draftError,
  emptyDraft,
  normalizeDraft,
  rewardSentence,
  type ChallengeDraft,
} from '@/lib/challenges/challengeLogic';
import type { FamilyChallengeWithProgress } from '@/types';

const challengesAdapter = getChallengesAdapter();

export default function ChallengesPage() {
  const { family } = useFamily();
  const { profile } = useAuth();
  const [challenges, setChallenges] = useState<FamilyChallengeWithProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<ChallengeDraft>(emptyDraft());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const familyId = family?.id ?? profile?.family_id ?? '';

  const refresh = useCallback(async () => {
    if (!familyId) {
      setLoading(false);
      return;
    }
    const res = await challengesAdapter.getChallenges(familyId);
    if (res.ok) setChallenges(res.data);
    setLoading(false);
  }, [familyId]);

  useEffect(() => {
    queueMicrotask(() => { void refresh(); });
  }, [refresh]);

  const namesById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of family?.members ?? []) map[m.id] = m.display_name;
    if (profile) map[profile.id] = 'Tú';
    return map;
  }, [family?.members, profile]);

  const active = challenges.filter(c => c.status === 'active');
  const completed = challenges.filter(c => c.status === 'completed');

  function update<K extends keyof ChallengeDraft>(key: K, value: ChallengeDraft[K]) {
    setDraft(prev => ({ ...prev, [key]: value }));
    setFormError('');
  }

  async function create() {
    const err = draftError(draft, active.length);
    if (err) { setFormError(err); return; }
    setSaving(true);
    const res = await challengesAdapter.createChallenge(familyId, normalizeDraft(draft));
    setSaving(false);
    if (!res.ok) {
      setFormError('No se ha podido crear el reto. Prueba otra vez en un momento.');
      return;
    }
    setNotice(`Reto creado: «${res.data.title}». Ya lo ve toda la familia.`);
    setDraft(emptyDraft());
    setShowForm(false);
    await refresh();
  }

  async function archive(id: string) {
    const res = await challengesAdapter.archiveChallenge(id);
    setNotice(res.ok ? 'Reto guardado. Las Sparks ✦ que ya se ganaron se quedan.' : 'No se ha podido guardar. Prueba otra vez.');
    if (res.ok) await refresh();
  }

  if (!profile) return null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-stone-800">Retos en familia</h1>
          <p className="text-sm text-stone-500 mt-1 max-w-md">
            Algo que hacéis entre todos. Cada uno aporta lo que puede y se celebra juntos.
          </p>
        </div>
        {!showForm && (
          <Button variant="primary" size="sm" className="shrink-0 whitespace-nowrap" onClick={() => { setShowForm(true); setNotice(''); }}>
            + Nuevo
          </Button>
        )}
      </div>

      {notice && (
        <p role="status" className="text-sm text-moss-800 bg-moss-50 border border-moss-200 rounded-2xl px-4 py-2.5">{notice}</p>
      )}

      {showForm && (
        <div className="bg-white rounded-3xl border border-stone-200 shadow-soft p-5 flex flex-col gap-4">
          <div>
            <p className="text-xs font-semibold text-stone-600 mb-2">¿Os doy alguna idea?</p>
            <div className="flex flex-wrap gap-2">
              {CHALLENGE_TEMPLATES.map(t => (
                <button
                  key={t.title}
                  type="button"
                  onClick={() => { setDraft({ ...t }); setFormError(''); }}
                  className="text-xs px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 text-stone-700 cursor-pointer"
                >
                  {t.emoji} {t.title}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-stone-700">¿Qué queréis conseguir?</span>
            <input
              value={draft.title}
              maxLength={80}
              onChange={e => update('title', e.target.value)}
              placeholder="Dejar el salón listo para la cena del sábado"
              className="rounded-2xl border border-stone-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-stone-700">¿Qué cuenta como aportación? <span className="font-normal text-stone-400">(si queréis)</span></span>
            <textarea
              value={draft.description}
              maxLength={300}
              rows={2}
              onChange={e => update('description', e.target.value)}
              placeholder="Recoger, ordenar, poner la mesa… todo suma."
              className="rounded-2xl border border-stone-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300 resize-none"
            />
          </label>

          <div>
            <span className="text-sm font-semibold text-stone-700">Un dibujo</span>
            <div className="flex flex-wrap gap-1.5 mt-1.5" role="radiogroup" aria-label="Elige un dibujo">
              {CHALLENGE_EMOJIS.map(e => (
                <button
                  key={e}
                  type="button"
                  role="radio"
                  aria-checked={draft.emoji === e}
                  onClick={() => update('emoji', e)}
                  className={cn(
                    'w-10 h-10 rounded-xl text-xl border transition-all cursor-pointer',
                    draft.emoji === e ? 'bg-amber-50 border-amber-400 scale-105' : 'bg-white border-stone-200',
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <NumberField
              label="Aportaciones para conseguirlo"
              hint="Entre toda la familia"
              value={draft.target_count}
              min={TARGET_RANGE.min}
              max={TARGET_RANGE.max}
              onChange={v => update('target_count', v)}
            />
            <NumberField
              label="Sparks ✦ por aportación"
              hint="Solo para los peques"
              value={draft.contribution_sparks}
              min={CONTRIBUTION_SPARKS_RANGE.min}
              max={CONTRIBUTION_SPARKS_RANGE.max}
              onChange={v => update('contribution_sparks', v)}
            />
            <NumberField
              label="Premio al terminar"
              hint="Sparks ✦ para cada peque"
              value={draft.bonus_sparks}
              min={BONUS_SPARKS_RANGE.min}
              max={BONUS_SPARKS_RANGE.max}
              onChange={v => update('bonus_sparks', v)}
            />
          </div>

          {rewardSentence(draft) && <p className="text-xs text-amber-800">{rewardSentence(draft)}</p>}
          <p className="text-xs text-stone-400">
            Cada persona puede aportar hasta {MAX_DAILY_CONTRIBUTIONS} veces al día a un mismo reto. Nadie ve cuántas veces ha aportado cada uno.
          </p>

          {formError && <p className="text-sm text-amber-900 bg-amber-50 rounded-2xl px-3 py-2">{formError}</p>}

          <div className="flex gap-2">
            <Button variant="primary" size="md" onClick={create} disabled={saving}>
              {saving ? 'Creando…' : 'Crear reto'}
            </Button>
            <Button variant="secondary" size="md" onClick={() => { setShowForm(false); setFormError(''); }} disabled={saving}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-stone-400">Cargando…</p>
      ) : (
        <>
          <Section title="En marcha">
            {active.length === 0 ? (
              <p className="text-sm text-stone-500 bg-white rounded-3xl border border-stone-200 p-5">
                No hay ningún reto en marcha. Podéis empezar con algo sencillo, como recoger la casa para el fin de semana.
              </p>
            ) : (
              active.map(c => (
                <FamilyChallengeCard
                  key={c.id}
                  challenge={c}
                  actor={{ id: profile.id, role: 'parent' }}
                  namesById={namesById}
                  onContributed={() => { void refresh(); }}
                  onArchive={() => { void archive(c.id); }}
                />
              ))
            )}
          </Section>

          {completed.length > 0 && (
            <Section title="Conseguidos">
              {completed.map(c => (
                <FamilyChallengeCard
                  key={c.id}
                  challenge={c}
                  actor={{ id: profile.id, role: 'parent' }}
                  namesById={namesById}
                  onContributed={() => { void refresh(); }}
                />
              ))}
            </Section>
          )}
        </>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xs text-stone-500 font-semibold uppercase tracking-widest">{title}</h2>
      {children}
    </div>
  );
}

function NumberField({
  label, hint, value, min, max, onChange,
}: { label: string; hint: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-stone-700 leading-tight">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Menos: ${label}`}
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="w-9 h-9 rounded-xl border border-stone-200 text-lg text-stone-700 disabled:opacity-40 cursor-pointer"
        >
          −
        </button>
        <span className="w-8 text-center font-bold text-stone-800" aria-live="polite">{value}</span>
        <button
          type="button"
          aria-label={`Más: ${label}`}
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="w-9 h-9 rounded-xl border border-stone-200 text-lg text-stone-700 disabled:opacity-40 cursor-pointer"
        >
          +
        </button>
      </div>
      <span className="text-[11px] text-stone-400">{hint}</span>
    </div>
  );
}
