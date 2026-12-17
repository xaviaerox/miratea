-- MIRATEA v1.9.0 — Retos en familia. Todo se escribe mediante funciones; las tablas solo tienen políticas de lectura.
ALTER TABLE public.spark_ledger DROP CONSTRAINT IF EXISTS spark_ledger_source_type_check;
ALTER TABLE public.spark_ledger ADD CONSTRAINT spark_ledger_source_type_check CHECK (
  source_type = ANY (ARRAY[
    'routine_complete', 'goal_microtask', 'goal_complete', 'emotional_checkin',
    'parent_bonus', 'redemption', 'customization_purchase', 'seasonal_gift',
    'family_challenge'
  ])
);

CREATE TABLE IF NOT EXISTS public.family_challenges (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id           UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  title               TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 80),
  description         TEXT CHECK (description IS NULL OR char_length(description) <= 300),
  emoji               TEXT NOT NULL DEFAULT '🤝' CHECK (char_length(emoji) BETWEEN 1 AND 8),
  target_count        INTEGER NOT NULL CHECK (target_count BETWEEN 1 AND 50),
  contribution_sparks INTEGER NOT NULL DEFAULT 1 CHECK (contribution_sparks BETWEEN 0 AND 5),
  bonus_sparks        INTEGER NOT NULL DEFAULT 5 CHECK (bonus_sparks BETWEEN 0 AND 30),
  status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_by          UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS family_challenges_family_status_idx
  ON public.family_challenges (family_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS family_challenges_created_by_idx
  ON public.family_challenges (created_by);

CREATE TABLE IF NOT EXISTS public.family_challenge_contributions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES public.family_challenges(id) ON DELETE CASCADE,
  family_id    UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  profile_id   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note         TEXT CHECK (note IS NULL OR char_length(note) <= 140),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS family_challenge_contributions_challenge_idx
  ON public.family_challenge_contributions (challenge_id, created_at DESC);
CREATE INDEX IF NOT EXISTS family_challenge_contributions_profile_idx
  ON public.family_challenge_contributions (profile_id, challenge_id, created_at);
CREATE INDEX IF NOT EXISTS family_challenge_contributions_family_idx
  ON public.family_challenge_contributions (family_id);

ALTER TABLE public.family_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_challenge_contributions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "family_challenges: family read" ON public.family_challenges;
CREATE POLICY "family_challenges: family read"
  ON public.family_challenges FOR SELECT TO authenticated
  USING (family_id = (SELECT public.get_my_family_id()));

DROP POLICY IF EXISTS "challenge_contributions: family read" ON public.family_challenge_contributions;
CREATE POLICY "challenge_contributions: family read"
  ON public.family_challenge_contributions FOR SELECT TO authenticated
  USING (family_id = (SELECT public.get_my_family_id()));

REVOKE ALL ON public.family_challenges FROM anon;
REVOKE ALL ON public.family_challenge_contributions FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.family_challenges FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.family_challenge_contributions FROM authenticated;
GRANT SELECT ON public.family_challenges TO authenticated;
GRANT SELECT ON public.family_challenge_contributions TO authenticated;

-- ── Crear un reto (solo padres) ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_family_challenge(
  p_title               TEXT,
  p_description         TEXT,
  p_emoji               TEXT,
  p_target_count        INTEGER,
  p_contribution_sparks INTEGER,
  p_bonus_sparks        INTEGER
) RETURNS public.family_challenges
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family UUID := public.get_my_family_id();
  v_row    public.family_challenges;
BEGIN
  IF v_family IS NULL OR NOT public.is_parent() THEN
    RAISE EXCEPTION 'Solo una persona adulta de la familia puede crear retos' USING ERRCODE = '42501';
  END IF;
  IF (SELECT count(*) FROM public.family_challenges
       WHERE family_id = v_family AND status = 'active') >= 5 THEN
    RAISE EXCEPTION 'Ya hay 5 retos en marcha. Termina o guarda alguno antes de crear otro.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.family_challenges (
    family_id, title, description, emoji, target_count,
    contribution_sparks, bonus_sparks, created_by
  ) VALUES (
    v_family, btrim(p_title), NULLIF(btrim(COALESCE(p_description, '')), ''),
    COALESCE(NULLIF(btrim(COALESCE(p_emoji, '')), ''), '🤝'), p_target_count,
    COALESCE(p_contribution_sparks, 1), COALESCE(p_bonus_sparks, 5), auth.uid()
  ) RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- ── Guardar un reto sin terminarlo (solo padres) ──────────────────────────────
CREATE OR REPLACE FUNCTION public.archive_family_challenge(p_challenge_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_parent() THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;
  UPDATE public.family_challenges
     SET status = 'archived'
   WHERE id = p_challenge_id
     AND family_id = public.get_my_family_id()
     AND status = 'active';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se ha encontrado el reto' USING ERRCODE = '22023';
  END IF;
END;
$$;

-- ── Aportar (cualquier miembro de la familia) ─────────────────────────────────
-- Máximo 5 aportaciones por persona y reto cada día, para que el reto sea de todos.
CREATE OR REPLACE FUNCTION public.contribute_to_family_challenge(p_challenge_id UUID, p_note TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me        public.profiles%ROWTYPE;
  v_challenge public.family_challenges%ROWTYPE;
  v_today     INTEGER;
  v_count     INTEGER;
  v_earned    INTEGER := 0;
  v_completed BOOLEAN := false;
  v_child     RECORD;
BEGIN
  SELECT * INTO v_me FROM public.profiles WHERE id = auth.uid();
  IF NOT FOUND OR v_me.family_id IS NULL THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_challenge FROM public.family_challenges WHERE id = p_challenge_id FOR UPDATE;
  IF NOT FOUND OR v_challenge.family_id IS DISTINCT FROM v_me.family_id THEN
    RAISE EXCEPTION 'No se ha encontrado el reto' USING ERRCODE = '42501';
  END IF;
  IF v_challenge.status <> 'active' THEN
    RAISE EXCEPTION 'Este reto ya no está en marcha' USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO v_today
    FROM public.family_challenge_contributions
   WHERE challenge_id = p_challenge_id
     AND profile_id = v_me.id
     AND created_at >= date_trunc('day', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF v_today >= 5 THEN
    RAISE EXCEPTION 'Hoy ya has aportado mucho a este reto. Mañana puedes seguir.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.family_challenge_contributions (challenge_id, family_id, profile_id, note)
  VALUES (p_challenge_id, v_me.family_id, v_me.id,
          NULLIF(left(btrim(COALESCE(p_note, '')), 140), ''));

  PERFORM set_config('miratea.internal_award', 'on', true);

  IF v_me.role = 'child' AND v_challenge.contribution_sparks > 0 THEN
    PERFORM public.award_sparks(v_me.id, v_challenge.contribution_sparks, 'family_challenge',
                                p_challenge_id, 'Aportación al reto: ' || v_challenge.title, NULL);
    v_earned := v_challenge.contribution_sparks;
  END IF;

  SELECT count(*) INTO v_count
    FROM public.family_challenge_contributions WHERE challenge_id = p_challenge_id;

  IF v_count >= v_challenge.target_count THEN
    UPDATE public.family_challenges
       SET status = 'completed', completed_at = now()
     WHERE id = p_challenge_id;
    v_completed := true;

    IF v_challenge.bonus_sparks > 0 THEN
      FOR v_child IN
        SELECT id FROM public.profiles WHERE family_id = v_me.family_id AND role = 'child'
      LOOP
        PERFORM public.award_sparks(v_child.id, v_challenge.bonus_sparks, 'family_challenge',
                                    p_challenge_id, 'Reto en familia conseguido: ' || v_challenge.title, NULL);
      END LOOP;
      IF v_me.role = 'child' THEN
        v_earned := v_earned + v_challenge.bonus_sparks;
      END IF;
    END IF;
  END IF;

  PERFORM set_config('miratea.internal_award', '', true);

  RETURN jsonb_build_object(
    'count', v_count,
    'target', v_challenge.target_count,
    'completed', v_completed,
    'sparks_earned', v_earned
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_family_challenge(TEXT, TEXT, TEXT, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.archive_family_challenge(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.contribute_to_family_challenge(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_family_challenge(TEXT, TEXT, TEXT, INTEGER, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_family_challenge(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.contribute_to_family_challenge(UUID, TEXT) TO authenticated;
