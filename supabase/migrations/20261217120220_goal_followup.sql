-- ============================================================
-- MIRA — Migration 20261217120220: Goal Follow-up & Co-creation (v1.8.0)
-- ============================================================
-- Seguimiento de objetivos y creación compartida entre hijos y padres:
--  1. Progreso real: `last_progress_at` se actualiza al completar un paso (antes se usaba updated_at).
--  2. Origen y pausa: `origin` (parent, together, child_solo, parent_proposal) y `paused_reason`
--     (proposal, awaiting_child, child_rest, parent_pause). Una pausa nunca es un fracaso.
--  3. Respuesta del niño cuando un objetivo se atasca: `child_checkin` (today, hard, help, later).
--  4. Ánimos de los padres que entrega Lumi (`goal_encouragements`).
--  5. Autonomía: el niño puede empezar solo objetivos cuya suma de Sparks ✦ no supere el límite
--     de su familia (`families.settings.child_goal_spark_limit`, 15 por defecto; 0 = siempre con los padres).
--  6. Seguridad: un niño ya no puede cambiar las Sparks ni el contenido de sus pasos, añadir pasos
--     a objetivos aprobados ni completar pasos de objetivos que no están activos.

-- ------------------------------------------------------------
-- 1. Columnas nuevas en goals
-- ------------------------------------------------------------
ALTER TABLE public.goals
  ADD COLUMN IF NOT EXISTS last_progress_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS origin TEXT,
  ADD COLUMN IF NOT EXISTS paused_reason TEXT,
  ADD COLUMN IF NOT EXISTS child_checkin TEXT,
  ADD COLUMN IF NOT EXISTS child_checkin_at TIMESTAMPTZ;

UPDATE public.goals g
   SET last_progress_at = COALESCE(
         (SELECT MAX(m.completed_at) FROM public.goal_microtasks m WHERE m.goal_id = g.id),
         g.created_at)
 WHERE g.last_progress_at IS NULL;

UPDATE public.goals
   SET origin = CASE WHEN created_by = child_id THEN 'together' ELSE 'parent' END
 WHERE origin IS NULL;

UPDATE public.goals
   SET paused_reason = 'proposal'
 WHERE status = 'paused' AND co_created AND paused_reason IS NULL;

ALTER TABLE public.goals
  ALTER COLUMN last_progress_at SET DEFAULT NOW(),
  ALTER COLUMN last_progress_at SET NOT NULL,
  ALTER COLUMN origin SET DEFAULT 'parent',
  ALTER COLUMN origin SET NOT NULL;

ALTER TABLE public.goals DROP CONSTRAINT IF EXISTS goals_origin_check;
ALTER TABLE public.goals ADD CONSTRAINT goals_origin_check
  CHECK (origin IN ('parent', 'together', 'child_solo', 'parent_proposal'));
ALTER TABLE public.goals DROP CONSTRAINT IF EXISTS goals_paused_reason_check;
ALTER TABLE public.goals ADD CONSTRAINT goals_paused_reason_check
  CHECK (paused_reason IS NULL OR paused_reason IN ('proposal', 'awaiting_child', 'child_rest', 'parent_pause'));
ALTER TABLE public.goals DROP CONSTRAINT IF EXISTS goals_child_checkin_check;
ALTER TABLE public.goals ADD CONSTRAINT goals_child_checkin_check
  CHECK (child_checkin IS NULL OR child_checkin IN ('today', 'hard', 'help', 'later'));

CREATE INDEX IF NOT EXISTS idx_goals_family_status_progress
  ON public.goals (family_id, status, last_progress_at);

-- ------------------------------------------------------------
-- 2. Progreso real al completar un paso
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.on_microtask_progress()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'complete' AND (OLD.status IS DISTINCT FROM 'complete') THEN
    UPDATE public.goals
       SET last_progress_at = NOW(), child_checkin = NULL, child_checkin_at = NULL
     WHERE id = NEW.goal_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_microtask_progress ON public.goal_microtasks;
CREATE TRIGGER trg_microtask_progress
  AFTER UPDATE OF status ON public.goal_microtasks
  FOR EACH ROW EXECUTE FUNCTION public.on_microtask_progress();

-- ------------------------------------------------------------
-- 3. Lo que puede hacer un niño directamente desde el cliente
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_child_goal_writes()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_is_child BOOLEAN;
  v_goal public.goals%ROWTYPE;
BEGIN
  -- Las funciones SECURITY DEFINER (RPCs y triggers) se ejecutan como su propietario.
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'child') INTO v_is_child;
  IF NOT v_is_child THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_TABLE_NAME = 'goals' THEN
    -- Inserción directa (versiones antiguas de la web): siempre como propuesta.
    NEW.status := 'paused';
    NEW.paused_reason := 'proposal';
    NEW.origin := 'together';
    NEW.last_progress_at := NOW();
    RETURN NEW;
  END IF;

  -- goal_microtasks
  SELECT * INTO v_goal FROM public.goals WHERE id = NEW.goal_id;

  IF TG_OP = 'INSERT' THEN
    IF v_goal.status <> 'paused' OR COALESCE(v_goal.paused_reason, 'proposal') <> 'proposal' THEN
      RAISE EXCEPTION 'Solo puedes añadir pasos a una propuesta' USING ERRCODE = '42501';
    END IF;
    NEW.spark_value := LEAST(GREATEST(COALESCE(NEW.spark_value, 1), 1), 10);
    NEW.status := 'pending';
    NEW.completed_at := NULL;
    NEW.completed_by := NULL;
    RETURN NEW;
  END IF;

  -- UPDATE: solo marcar o desmarcar, en objetivos activos o recién completados.
  IF NEW.goal_id IS DISTINCT FROM OLD.goal_id
     OR NEW.title IS DISTINCT FROM OLD.title
     OR NEW.description IS DISTINCT FROM OLD.description
     OR NEW.spark_value IS DISTINCT FROM OLD.spark_value
     OR NEW.position IS DISTINCT FROM OLD.position
     OR NEW.effort_level IS DISTINCT FROM OLD.effort_level
     OR NEW.value_dimensions IS DISTINCT FROM OLD.value_dimensions
     OR NEW.ai_generated IS DISTINCT FROM OLD.ai_generated THEN
    RAISE EXCEPTION 'Este paso solo lo puede cambiar tu familia' USING ERRCODE = '42501';
  END IF;
  IF v_goal.status NOT IN ('active', 'completed') THEN
    RAISE EXCEPTION 'Este objetivo todavía no está en marcha' USING ERRCODE = '42501';
  END IF;
  IF NEW.status = 'complete' THEN
    NEW.completed_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_child_goals ON public.goals;
CREATE TRIGGER trg_guard_child_goals
  BEFORE INSERT ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.guard_child_goal_writes();

DROP TRIGGER IF EXISTS trg_guard_child_microtasks ON public.goal_microtasks;
CREATE TRIGGER trg_guard_child_microtasks
  BEFORE INSERT OR UPDATE ON public.goal_microtasks
  FOR EACH ROW EXECUTE FUNCTION public.guard_child_goal_writes();

-- ------------------------------------------------------------
-- 4. Ánimos de la familia
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.goal_encouragements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  goal_id UUID REFERENCES public.goals(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  from_profile UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  seen_at TIMESTAMPTZ
);
ALTER TABLE public.goal_encouragements ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_goal_encouragements_child_unseen
  ON public.goal_encouragements (child_id) WHERE seen_at IS NULL;

DROP POLICY IF EXISTS "encouragements: parent insert" ON public.goal_encouragements;
CREATE POLICY "encouragements: parent insert"
  ON public.goal_encouragements FOR INSERT TO authenticated
  WITH CHECK (
    from_profile = (SELECT auth.uid())
    AND family_id = public.get_my_family_id()
    AND public.is_parent()
    AND child_id IN (SELECT id FROM public.profiles WHERE family_id = public.get_my_family_id() AND role = 'child')
  );
DROP POLICY IF EXISTS "encouragements: family read" ON public.goal_encouragements;
CREATE POLICY "encouragements: family read"
  ON public.goal_encouragements FOR SELECT TO authenticated
  USING (family_id = public.get_my_family_id() AND (public.is_parent() OR child_id = (SELECT auth.uid())));
REVOKE ALL ON public.goal_encouragements FROM anon;

CREATE OR REPLACE FUNCTION public.take_goal_encouragements()
RETURNS TABLE (id UUID, goal_id UUID, message TEXT, from_name TEXT, created_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH taken AS (
    UPDATE public.goal_encouragements e
       SET seen_at = NOW()
     WHERE e.child_id = auth.uid() AND e.seen_at IS NULL
    RETURNING e.id, e.goal_id, e.message, e.from_profile, e.created_at
  )
  SELECT t.id, t.goal_id, t.message, p.display_name, t.created_at
    FROM taken t LEFT JOIN public.profiles p ON p.id = t.from_profile
   ORDER BY t.created_at;
END;
$$;

-- ------------------------------------------------------------
-- 5. Acciones sobre objetivos (validadas en servidor)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.child_goal_spark_limit(p_family_id UUID)
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT LEAST(GREATEST(COALESCE((settings->>'child_goal_spark_limit')::INT, 15), 0), 100)
    FROM public.families WHERE id = p_family_id;
$$;

-- El niño crea (o rehace) un objetivo. Empieza ya si cabe en el límite de su familia.
CREATE OR REPLACE FUNCTION public.create_child_goal(
  p_title TEXT,
  p_why TEXT,
  p_steps JSONB,
  p_revise_goal_id UUID DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_child   public.profiles%ROWTYPE;
  v_goal_id UUID;
  v_limit   INT;
  v_total   INT := 0;
  v_count   INT;
  v_started BOOLEAN;
  v_step    JSONB;
  v_pos     INT := 0;
  v_title   TEXT := btrim(COALESCE(p_title, ''));
BEGIN
  SELECT * INTO v_child FROM public.profiles WHERE id = auth.uid() AND role = 'child';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solo un perfil infantil puede crear sus objetivos aquí' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_title) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'El objetivo necesita un nombre corto' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_steps) <> 'array' THEN
    RAISE EXCEPTION 'Faltan los pasos' USING ERRCODE = '22023';
  END IF;
  v_count := jsonb_array_length(p_steps);
  IF v_count NOT BETWEEN 1 AND 8 THEN
    RAISE EXCEPTION 'Un objetivo tiene entre 1 y 8 pasos' USING ERRCODE = '22023';
  END IF;

  FOR v_step IN SELECT * FROM jsonb_array_elements(p_steps) LOOP
    IF char_length(btrim(COALESCE(v_step->>'title', ''))) NOT BETWEEN 1 AND 120 THEN
      RAISE EXCEPTION 'Cada paso necesita un nombre corto' USING ERRCODE = '22023';
    END IF;
    v_total := v_total + LEAST(GREATEST(COALESCE((v_step->>'spark_value')::INT, 1), 1), 10);
  END LOOP;

  v_limit := public.child_goal_spark_limit(v_child.family_id);
  v_started := v_limit > 0 AND v_total <= v_limit;

  IF p_revise_goal_id IS NOT NULL THEN
    SELECT id INTO v_goal_id FROM public.goals
     WHERE id = p_revise_goal_id AND child_id = v_child.id
       AND status = 'paused' AND paused_reason IN ('proposal', 'awaiting_child')
     FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'No se puede cambiar este objetivo' USING ERRCODE = '42501';
    END IF;
    DELETE FROM public.goal_microtasks WHERE goal_id = v_goal_id;
    UPDATE public.goals
       SET title = v_title,
           why = NULLIF(btrim(COALESCE(p_why, '')), ''),
           status = CASE WHEN v_started THEN 'active' ELSE 'paused' END,
           paused_reason = CASE WHEN v_started THEN NULL ELSE 'proposal' END,
           origin = 'together',
           co_created = TRUE,
           last_progress_at = NOW()
     WHERE id = v_goal_id;
  ELSE
    INSERT INTO public.goals (family_id, child_id, title, why, status, paused_reason, origin,
                              co_created, one_per_day, created_by, value_dimensions, last_progress_at)
    VALUES (v_child.family_id, v_child.id, v_title, NULLIF(btrim(COALESCE(p_why, '')), ''),
            CASE WHEN v_started THEN 'active' ELSE 'paused' END,
            CASE WHEN v_started THEN NULL ELSE 'proposal' END,
            CASE WHEN v_started THEN 'child_solo' ELSE 'together' END,
            TRUE, TRUE, v_child.id, ARRAY['autonomy'], NOW())
    RETURNING id INTO v_goal_id;
  END IF;

  FOR v_step IN SELECT * FROM jsonb_array_elements(p_steps) LOOP
    v_pos := v_pos + 1;
    INSERT INTO public.goal_microtasks (goal_id, position, title, effort_level, spark_value, value_dimensions, ai_generated)
    VALUES (
      v_goal_id, v_pos, btrim(v_step->>'title'),
      CASE WHEN v_step->>'effort_level' IN ('easy', 'medium', 'stretch') THEN v_step->>'effort_level' ELSE 'medium' END,
      LEAST(GREATEST(COALESCE((v_step->>'spark_value')::INT, 1), 1), 10),
      ARRAY['autonomy'],
      COALESCE((v_step->>'ai_generated')::BOOLEAN, FALSE)
    );
  END LOOP;

  RETURN jsonb_build_object('goal_id', v_goal_id, 'started', v_started, 'total_sparks', v_total, 'limit', v_limit);
END;
$$;

-- Respuesta del niño cuando un objetivo lleva días sin avanzar.
CREATE OR REPLACE FUNCTION public.goal_child_checkin(p_goal_id UUID, p_answer TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_answer NOT IN ('today', 'hard', 'help', 'later') THEN
    RAISE EXCEPTION 'Respuesta no válida' USING ERRCODE = '22023';
  END IF;
  IF p_answer = 'later' THEN
    UPDATE public.goals
       SET status = 'paused', paused_reason = 'child_rest',
           child_checkin = 'later', child_checkin_at = NOW()
     WHERE id = p_goal_id AND child_id = auth.uid() AND status = 'active';
  ELSE
    UPDATE public.goals
       SET child_checkin = p_answer, child_checkin_at = NOW()
     WHERE id = p_goal_id AND child_id = auth.uid() AND status = 'active';
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se ha encontrado el objetivo' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object('ok', true, 'answer', p_answer);
END;
$$;

-- Pausar o retomar. El niño puede retomar sus propias pausas; las de los padres, solo los padres.
-- Un padre también usa "retomar" para aprobar una propuesta del niño.
CREATE OR REPLACE FUNCTION public.set_goal_paused(p_goal_id UUID, p_paused BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_goal public.goals%ROWTYPE;
  v_parent BOOLEAN;
BEGIN
  SELECT * INTO v_goal FROM public.goals WHERE id = p_goal_id FOR UPDATE;
  IF NOT FOUND OR v_goal.family_id IS DISTINCT FROM public.get_my_family_id() THEN
    RAISE EXCEPTION 'No se ha encontrado el objetivo' USING ERRCODE = '42501';
  END IF;
  v_parent := public.is_parent();
  IF NOT v_parent AND v_goal.child_id <> auth.uid() THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;

  IF p_paused THEN
    IF v_goal.status <> 'active' THEN
      RAISE EXCEPTION 'Solo se puede pausar un objetivo en marcha' USING ERRCODE = '22023';
    END IF;
    UPDATE public.goals
       SET status = 'paused', paused_reason = CASE WHEN v_parent THEN 'parent_pause' ELSE 'child_rest' END
     WHERE id = p_goal_id;
  ELSE
    IF v_goal.status <> 'paused' THEN
      RAISE EXCEPTION 'Este objetivo no está en pausa' USING ERRCODE = '22023';
    END IF;
    IF NOT v_parent AND v_goal.paused_reason IS DISTINCT FROM 'child_rest' THEN
      RAISE EXCEPTION 'Este objetivo lo retoma tu familia' USING ERRCODE = '42501';
    END IF;
    UPDATE public.goals
       SET status = 'active', paused_reason = NULL, last_progress_at = NOW(),
           child_checkin = NULL, child_checkin_at = NULL
     WHERE id = p_goal_id;
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Partir un paso que cuesta en 2 a 4 pasos más pequeños. Las Sparks del paso se reparten
-- (mínimo 1 por paso), así que partir no sirve para ganar más.
CREATE OR REPLACE FUNCTION public.split_goal_step(p_microtask_id UUID, p_titles TEXT[])
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task  public.goal_microtasks%ROWTYPE;
  v_goal  public.goals%ROWTYPE;
  v_n     INT := COALESCE(array_length(p_titles, 1), 0);
  v_base  INT;
  v_extra INT;
  i       INT;
BEGIN
  SELECT * INTO v_task FROM public.goal_microtasks WHERE id = p_microtask_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se ha encontrado el paso' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_goal FROM public.goals WHERE id = v_task.goal_id FOR UPDATE;
  IF v_goal.family_id IS DISTINCT FROM public.get_my_family_id()
     OR (NOT public.is_parent() AND v_goal.child_id <> auth.uid()) THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;
  IF v_task.status = 'complete' OR v_goal.status NOT IN ('active', 'paused') THEN
    RAISE EXCEPTION 'Este paso ya no se puede partir' USING ERRCODE = '22023';
  END IF;
  IF v_n NOT BETWEEN 2 AND 4 THEN
    RAISE EXCEPTION 'Un paso se parte en 2, 3 o 4 pasos' USING ERRCODE = '22023';
  END IF;
  FOR i IN 1..v_n LOOP
    IF char_length(btrim(COALESCE(p_titles[i], ''))) NOT BETWEEN 1 AND 120 THEN
      RAISE EXCEPTION 'Cada paso necesita un nombre corto' USING ERRCODE = '22023';
    END IF;
  END LOOP;

  v_base := GREATEST(v_task.spark_value / v_n, 1);
  v_extra := GREATEST(v_task.spark_value - v_base * v_n, 0);

  -- (goal_id, position) es único: los pasos siguientes se mueven en dos fases.
  UPDATE public.goal_microtasks
     SET position = -(position + (v_n - 1))
   WHERE goal_id = v_task.goal_id AND position > v_task.position;
  DELETE FROM public.goal_microtasks WHERE id = v_task.id;

  FOR i IN 1..v_n LOOP
    INSERT INTO public.goal_microtasks (goal_id, position, title, effort_level, spark_value, value_dimensions, ai_generated)
    VALUES (v_task.goal_id, v_task.position + i - 1, btrim(p_titles[i]), 'easy',
            v_base + CASE WHEN i = v_n THEN v_extra ELSE 0 END,
            v_task.value_dimensions, TRUE);
  END LOOP;

  UPDATE public.goal_microtasks
     SET position = -position
   WHERE goal_id = v_task.goal_id AND position < 0;

  UPDATE public.goals
     SET last_progress_at = NOW(), child_checkin = NULL, child_checkin_at = NULL
   WHERE id = v_task.goal_id;

  RETURN jsonb_build_object('ok', true, 'steps', v_n);
END;
$$;

-- El niño responde a un objetivo que le proponen sus padres.
CREATE OR REPLACE FUNCTION public.respond_goal_proposal(p_goal_id UUID, p_accept BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.goals
     SET status = CASE WHEN p_accept THEN 'active' ELSE 'archived' END,
         paused_reason = NULL,
         last_progress_at = NOW()
   WHERE id = p_goal_id AND child_id = auth.uid()
     AND status = 'paused' AND paused_reason = 'awaiting_child';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se ha encontrado la propuesta' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object('ok', true, 'accepted', p_accept);
END;
$$;

-- ------------------------------------------------------------
-- 6. Permisos
-- ------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.on_microtask_progress() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_child_goal_writes() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.take_goal_encouragements() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.child_goal_spark_limit(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_child_goal(TEXT, TEXT, JSONB, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.goal_child_checkin(UUID, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_goal_paused(UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.split_goal_step(UUID, TEXT[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.respond_goal_proposal(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.take_goal_encouragements() TO authenticated;
GRANT EXECUTE ON FUNCTION public.child_goal_spark_limit(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_child_goal(TEXT, TEXT, JSONB, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.goal_child_checkin(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_goal_paused(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.split_goal_step(UUID, TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_goal_proposal(UUID, BOOLEAN) TO authenticated;
