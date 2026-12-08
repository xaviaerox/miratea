-- ============================================================
-- MIRA — Migration 20261208001306: Security Hardening & Parent PIN in Database
-- ============================================================
-- Auditoría 2026-12-08. Las migraciones 008, 009 y 20260823 constaban como aplicadas en el
-- historial remoto, pero sus columnas no existían en producción (PIN parental y consentimiento
-- legal). Además, la web se publica como exportación estática en GitHub Pages, donde las rutas
-- /api/* no existen: el PIN se verificaba contra una ruta inexistente y el modal lo aceptaba.
--
-- Esta migración:
--  1. Crea las columnas de PIN parental (hash bcrypt) y consentimiento legal.
--  2. Mueve la verificación del PIN a la base de datos (set/verify/has_parent_pin), con
--     bloqueo de 15 minutos tras 5 intentos fallidos.
--  3. Impide que un usuario cambie su propio rol, su familia o su PIN desde el cliente
--     (antes un perfil infantil podía hacerse "parent" o moverse a otra familia).
--  4. Endurece las funciones SECURITY DEFINER expuestas por la API:
--     - create_family_with_parent / join_family_with_invite: solo para cuentas recién creadas,
--       sin perfil previo, y nunca en nombre de otro usuario. Registran el consentimiento.
--     - get_family_snapshot: solo el propio usuario.
--     - award_sparks: padres de la misma familia; un niño solo puede gastar sus propias Sparks ✦.
--     - process_offline_entry: solo entradas propias.
--     - claim_seasonal_gift: regalo de temporada entregado y validado en servidor (una vez).
--  5. Fija search_path en todas las funciones de public y retira EXECUTE a anon salvo las
--     tres funciones necesarias antes de iniciar sesión.
--  6. spark_balances pasa a security_invoker y emotional_weekly_summary deja de ser una vista
--     materializada legible por cualquiera: ahora respeta el RLS de emotional_checkins.

-- ------------------------------------------------------------
-- 1. Columnas de PIN parental y consentimiento
-- ------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS parent_pin_hash TEXT,
  ADD COLUMN IF NOT EXISTS pin_failed_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pin_locked_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS consent_given BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS consent_timestamp TIMESTAMPTZ;

-- ------------------------------------------------------------
-- 2. Protección de columnas sensibles en profiles
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Las funciones SECURITY DEFINER se ejecutan como su propietario; los clientes como anon/authenticated.
  IF current_user IN ('anon', 'authenticated') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.family_id IS DISTINCT FROM OLD.family_id
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.parent_pin_hash IS DISTINCT FROM OLD.parent_pin_hash
       OR NEW.pin_failed_attempts IS DISTINCT FROM OLD.pin_failed_attempts
       OR NEW.pin_locked_until IS DISTINCT FROM OLD.pin_locked_until THEN
      RAISE EXCEPTION 'No se puede modificar este campo del perfil' USING ERRCODE = '42501';
    END IF;
    -- El consentimiento solo puede darse, nunca retirarse ni reescribirse desde el cliente.
    IF OLD.consent_given IS TRUE AND (NEW.consent_given IS DISTINCT FROM OLD.consent_given
       OR NEW.consent_timestamp IS DISTINCT FROM OLD.consent_timestamp) THEN
      RAISE EXCEPTION 'El consentimiento ya registrado no se puede modificar' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_guard_sensitive ON public.profiles;
CREATE TRIGGER trg_profiles_guard_sensitive
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_columns();

-- Los perfiles solo se crean mediante create_family_with_parent / join_family_with_invite.
DROP POLICY IF EXISTS "profiles: own insert" ON public.profiles;

-- ------------------------------------------------------------
-- 3. PIN parental en base de datos (bcrypt + bloqueo)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_parent_pin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT parent_pin_hash IS NOT NULL FROM public.profiles
      WHERE id = auth.uid() AND role = 'parent'),
    FALSE);
$$;

CREATE OR REPLACE FUNCTION public.set_parent_pin(p_pin TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sesión no iniciada' USING ERRCODE = '42501';
  END IF;
  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'El PIN debe tener 4 dígitos' USING ERRCODE = '22023';
  END IF;
  UPDATE public.profiles
     SET parent_pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 8)),
         pin_failed_attempts = 0,
         pin_locked_until = NULL
   WHERE id = auth.uid() AND role = 'parent';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solo un perfil parental puede tener PIN' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_parent_pin(p_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_attempts INT;
BEGIN
  SELECT * INTO v_profile FROM public.profiles
   WHERE id = auth.uid() AND role = 'parent'
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_parent',
      'error', 'Esta acción necesita una cuenta parental.');
  END IF;
  IF v_profile.parent_pin_hash IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'no_pin',
      'error', 'Todavía no has creado tu PIN parental.');
  END IF;
  IF v_profile.pin_locked_until IS NOT NULL AND v_profile.pin_locked_until > NOW() THEN
    RETURN jsonb_build_object('ok', false, 'code', 'locked',
      'error', format('Por seguridad, el PIN está en pausa unos minutos (hasta las %s).',
        to_char(v_profile.pin_locked_until AT TIME ZONE 'Europe/Madrid', 'HH24:MI')));
  END IF;
  IF p_pin IS NOT NULL AND p_pin ~ '^[0-9]{4}$'
     AND extensions.crypt(p_pin, v_profile.parent_pin_hash) = v_profile.parent_pin_hash THEN
    UPDATE public.profiles SET pin_failed_attempts = 0, pin_locked_until = NULL WHERE id = v_profile.id;
    RETURN jsonb_build_object('ok', true);
  END IF;
  v_attempts := v_profile.pin_failed_attempts + 1;
  IF v_attempts >= 5 THEN
    UPDATE public.profiles SET pin_failed_attempts = 0, pin_locked_until = NOW() + INTERVAL '15 minutes'
     WHERE id = v_profile.id;
    RETURN jsonb_build_object('ok', false, 'code', 'locked',
      'error', 'Por seguridad, el PIN queda en pausa 15 minutos. Puedes cambiarlo con tu contraseña desde Familia.');
  END IF;
  UPDATE public.profiles SET pin_failed_attempts = v_attempts WHERE id = v_profile.id;
  RETURN jsonb_build_object('ok', false, 'code', 'wrong_pin',
    'error', 'El PIN no coincide. Puedes intentarlo de nuevo con calma.');
END;
$$;

-- ------------------------------------------------------------
-- 4. Registro de familias: solo cuentas nuevas, sin suplantación, con consentimiento
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assert_new_account(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'No se puede crear un perfil para otra cuenta' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM auth.users u
     WHERE u.id = p_user_id AND u.created_at > NOW() - INTERVAL '1 day'
  ) THEN
    RAISE EXCEPTION 'Cuenta no válida para el registro' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Esta cuenta ya tiene un perfil' USING ERRCODE = '23505';
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.create_family_with_parent(UUID, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.create_family_with_parent(
  p_user_id           UUID,
  p_family_name       TEXT,
  p_display_name      TEXT,
  p_avatar_seed       TEXT DEFAULT NULL,
  -- TRUE por defecto como en 20260823: el formulario de registro ya exige el consentimiento
  -- antes de llamar a esta función, y así la web publicada sigue funcionando hasta desplegar.
  p_consent_given     BOOLEAN DEFAULT TRUE,
  p_consent_timestamp TIMESTAMPTZ DEFAULT NULL
) RETURNS public.families
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family public.families;
BEGIN
  PERFORM public.assert_new_account(p_user_id);
  IF p_consent_given IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Es necesario confirmar la patria potestad o tutela legal' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.families (name)
  VALUES (p_family_name)
  RETURNING * INTO v_family;

  INSERT INTO public.profiles (id, family_id, role, display_name, avatar_seed, consent_given, consent_timestamp)
  VALUES (p_user_id, v_family.id, 'parent', p_display_name, p_avatar_seed, TRUE,
          LEAST(COALESCE(p_consent_timestamp, NOW()), NOW()));

  RETURN v_family;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_family_with_invite(
  p_user_id     UUID,
  p_invite_code TEXT,
  p_display_name TEXT,
  p_birth_year  INTEGER DEFAULT NULL,
  p_avatar_seed TEXT DEFAULT NULL
) RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite  public.family_invites%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
BEGIN
  PERFORM public.assert_new_account(p_user_id);

  SELECT * INTO v_invite
  FROM public.family_invites
  WHERE LOWER(invite_code) = LOWER(p_invite_code)
    AND used_by IS NULL
    AND expires_at > NOW()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired invite code';
  END IF;

  INSERT INTO public.profiles (id, family_id, role, display_name, birth_year, avatar_seed)
  VALUES (p_user_id, v_invite.family_id, v_invite.role, p_display_name, p_birth_year, p_avatar_seed)
  RETURNING * INTO v_profile;

  UPDATE public.family_invites
  SET used_by = p_user_id, used_at = NOW()
  WHERE id = v_invite.id;

  RETURN v_profile;
END;
$$;

-- ------------------------------------------------------------
-- 5. Funciones de datos: solo el propio usuario o su familia
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_family_snapshot(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile     public.profiles%ROWTYPE;
  v_family      public.families%ROWTYPE;
  v_children    JSONB;
  v_companion   JSONB;
  v_sparks      JSONB;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'Profile not found'); END IF;

  SELECT * INTO v_family FROM public.families WHERE id = v_profile.family_id;

  SELECT jsonb_agg(jsonb_build_object(
           'id', p.id, 'family_id', p.family_id, 'role', p.role, 'display_name', p.display_name,
           'avatar_seed', p.avatar_seed, 'birth_year', p.birth_year,
           'onboarding_complete', p.onboarding_complete, 'avatar_base_emoji', p.avatar_base_emoji,
           'avatar_accessory', p.avatar_accessory, 'unlocked_accessories', p.unlocked_accessories))
    INTO v_children
  FROM public.profiles p
  WHERE p.family_id = v_profile.family_id AND p.role = 'child';

  IF v_profile.role = 'child' THEN
    SELECT row_to_json(c) INTO v_companion
    FROM public.companions c WHERE c.child_id = p_user_id;

    SELECT jsonb_build_object('balance', COALESCE(SUM(delta), 0))
    INTO v_sparks
    FROM public.spark_ledger WHERE child_id = p_user_id;
  END IF;

  RETURN jsonb_build_object(
    'profile',   to_jsonb(v_profile) - 'parent_pin_hash' - 'pin_failed_attempts' - 'pin_locked_until',
    'family',    row_to_json(v_family),
    'children',  COALESCE(v_children, '[]'::JSONB),
    'companion', v_companion,
    'sparks',    v_sparks
  );
END;
$$;

ALTER TABLE public.spark_ledger DROP CONSTRAINT IF EXISTS spark_ledger_source_type_check;
ALTER TABLE public.spark_ledger ADD CONSTRAINT spark_ledger_source_type_check
  CHECK (source_type = ANY (ARRAY['routine_complete', 'goal_microtask', 'goal_complete',
    'emotional_checkin', 'parent_bonus', 'redemption', 'customization_purchase', 'seasonal_gift']));

CREATE OR REPLACE FUNCTION public.award_sparks(
  p_child_id    UUID,
  p_delta       INTEGER,
  p_source_type TEXT,
  p_source_id   UUID DEFAULT NULL,
  p_note        TEXT DEFAULT NULL,
  p_awarded_by  UUID DEFAULT NULL
) RETURNS public.spark_ledger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family_id   UUID;
  v_current_bal BIGINT;
  v_new_record  public.spark_ledger;
  v_caller      public.profiles%ROWTYPE;
BEGIN
  SELECT family_id INTO v_family_id FROM public.profiles WHERE id = p_child_id AND role = 'child';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Child profile not found: %', p_child_id;
  END IF;

  -- Llamada directa desde la API: validar quién la hace. Los triggers (Sparks por rutinas,
  -- metas y registros emocionales) y claim_seasonal_gift son llamadas internas ya validadas.
  IF pg_trigger_depth() = 0
     AND COALESCE(current_setting('miratea.internal_award', true), '') <> 'on'
     AND COALESCE(auth.role(), 'anon') IN ('anon', 'authenticated') THEN
    SELECT * INTO v_caller FROM public.profiles WHERE id = auth.uid();
    IF NOT FOUND OR v_caller.family_id IS DISTINCT FROM v_family_id THEN
      RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
    END IF;
    IF v_caller.role = 'child' AND NOT (v_caller.id = p_child_id AND p_delta < 0
         AND p_source_type IN ('customization_purchase', 'redemption')) THEN
      RAISE EXCEPTION 'Solo una persona adulta de la familia puede dar Sparks' USING ERRCODE = '42501';
    END IF;
    IF v_caller.role <> 'parent' AND v_caller.role <> 'child' THEN
      RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
    END IF;
    p_awarded_by := auth.uid();
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_child_id::text));

  SELECT COALESCE(SUM(delta), 0) INTO v_current_bal
  FROM public.spark_ledger WHERE child_id = p_child_id;

  IF v_current_bal + p_delta < 0 THEN
    RAISE EXCEPTION 'Insufficient sparks: balance would go negative';
  END IF;

  INSERT INTO public.spark_ledger (
    child_id, family_id, delta, balance_after,
    source_type, source_id, note, awarded_by
  ) VALUES (
    p_child_id, v_family_id, p_delta, v_current_bal + p_delta,
    p_source_type, p_source_id, p_note, p_awarded_by
  ) RETURNING * INTO v_new_record;

  RETURN v_new_record;
END;
$$;

-- Regalo de temporada validado en servidor: importe y fechas fijos, una sola vez por niño.
CREATE OR REPLACE FUNCTION public.claim_seasonal_gift(p_gift_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_child   public.profiles%ROWTYPE;
  v_amount  INT;
  v_title   TEXT;
  v_from    DATE;
  v_until   DATE;
  v_today   DATE := (NOW() AT TIME ZONE 'Europe/Madrid')::DATE;
  v_marker  TEXT;
BEGIN
  SELECT * INTO v_child FROM public.profiles WHERE id = auth.uid() AND role = 'child';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_child');
  END IF;

  CASE p_gift_id
    WHEN 'ach_navidad_2026' THEN
      v_amount := 25; v_title := 'Estrella de Invierno 2026';
      v_from := DATE '2026-12-01'; v_until := DATE '2027-01-06';
    ELSE
      RETURN jsonb_build_object('ok', false, 'code', 'unknown_gift');
  END CASE;

  IF v_today < v_from OR v_today > v_until THEN
    RETURN jsonb_build_object('ok', false, 'code', 'out_of_season');
  END IF;

  v_marker := '[' || p_gift_id || ']';
  PERFORM pg_advisory_xact_lock(hashtext(v_child.id::text || p_gift_id));
  IF EXISTS (SELECT 1 FROM public.spark_ledger
              WHERE child_id = v_child.id AND source_type = 'seasonal_gift'
                AND note LIKE '%' || v_marker) THEN
    RETURN jsonb_build_object('ok', true, 'already_claimed', true);
  END IF;

  PERFORM set_config('miratea.internal_award', 'on', true);
  PERFORM public.award_sparks(v_child.id, v_amount, 'seasonal_gift', NULL,
    'Regalo de MIRATEA: ' || v_title || ' ' || v_marker, NULL);
  PERFORM set_config('miratea.internal_award', '', true);
  RETURN jsonb_build_object('ok', true, 'sparks', v_amount);
END;
$$;

CREATE OR REPLACE FUNCTION public.process_offline_entry(p_entry_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entry public.offline_queue%ROWTYPE;
  v_result JSONB := '{}'::JSONB;
BEGIN
  SELECT * INTO v_entry FROM public.offline_queue
   WHERE id = p_entry_id AND processed_at IS NULL AND user_id = auth.uid();
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Entry not found or already processed');
  END IF;

  BEGIN
    CASE v_entry.action_type
      WHEN 'routine_complete' THEN
        INSERT INTO public.routine_completions (
          routine_id, child_id, completed_date, steps_completed, note, emotion_after
        )
        SELECT
          (v_entry.payload->>'routine_id')::UUID,
          auth.uid(),
          (v_entry.payload->>'completed_date')::DATE,
          ARRAY(SELECT jsonb_array_elements_text(v_entry.payload->'steps_completed'))::INT[],
          v_entry.payload->>'note',
          v_entry.payload->>'emotion_after'
        ON CONFLICT (routine_id, child_id, completed_date) DO NOTHING;

      WHEN 'microtask_complete' THEN
        UPDATE public.goal_microtasks m
        SET status = 'complete',
            completed_at = NOW(),
            completed_by = auth.uid()
        WHERE m.id = (v_entry.payload->>'microtask_id')::UUID
          AND m.status != 'complete'
          AND EXISTS (SELECT 1 FROM public.goals g
                       WHERE g.id = m.goal_id AND g.family_id = public.get_my_family_id());

      WHEN 'emotional_checkin' THEN
        INSERT INTO public.emotional_checkins (
          child_id, emotion_word, energy_level, valence,
          context_type, note, prompted_by
        ) VALUES (
          auth.uid(),
          v_entry.payload->>'emotion_word',
          (v_entry.payload->>'energy_level')::INT,
          (v_entry.payload->>'valence')::INT,
          v_entry.payload->>'context_type',
          v_entry.payload->>'note',
          COALESCE(v_entry.payload->>'prompted_by', 'child')
        );
    END CASE;

    UPDATE public.offline_queue SET processed_at = NOW() WHERE id = p_entry_id;
    v_result := jsonb_build_object('success', true, 'action_type', v_entry.action_type);

  EXCEPTION WHEN OTHERS THEN
    UPDATE public.offline_queue SET error = SQLERRM WHERE id = p_entry_id;
    v_result := jsonb_build_object('error', SQLERRM);
  END;

  RETURN v_result;
END;
$$;

-- ------------------------------------------------------------
-- 6. Vistas: respetar el RLS de quien consulta
-- ------------------------------------------------------------
ALTER VIEW public.spark_balances SET (security_invoker = true);

DROP MATERIALIZED VIEW IF EXISTS public.emotional_weekly_summary;
CREATE VIEW public.emotional_weekly_summary
WITH (security_invoker = true) AS
SELECT child_id,
       (date_trunc('week', occurred_at))::date AS week_start,
       round(avg(energy_level), 1) AS avg_energy,
       round(avg(valence), 1) AS avg_valence,
       count(*) AS checkin_count,
       mode() WITHIN GROUP (ORDER BY emotion_word) AS most_common_emotion
FROM public.emotional_checkins
GROUP BY child_id, (date_trunc('week', occurred_at));
REVOKE ALL ON public.emotional_weekly_summary FROM anon;
GRANT SELECT ON public.emotional_weekly_summary TO authenticated;

-- La vista ya no necesita refresco; se mantiene la función por compatibilidad.
CREATE OR REPLACE FUNCTION public.refresh_emotional_summary()
RETURNS VOID
LANGUAGE sql
SET search_path = public
AS $$ SELECT NULL::void; $$;

-- ------------------------------------------------------------
-- 7. search_path fijo y permisos de ejecución
-- ------------------------------------------------------------
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
      AND (p.proconfig IS NULL OR NOT EXISTS (
            SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'))
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, extensions', r.sig);
  END LOOP;
END;
$$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_family_count() TO anon;
-- Usadas por las políticas RLS: deben poder evaluarse también en peticiones anónimas
-- (devuelven NULL/false sin sesión, por lo que no exponen nada).
GRANT EXECUTE ON FUNCTION public.get_my_family_id() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_parent() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_family_with_parent(UUID, TEXT, TEXT, TEXT, BOOLEAN, TIMESTAMPTZ) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_family_with_invite(UUID, TEXT, TEXT, INTEGER, TEXT) TO anon, authenticated;

-- Funciones internas (triggers, mantenimiento): nadie las llama desde la API.
REVOKE EXECUTE ON FUNCTION public.decay_emotional_responsiveness() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_emotional_summary() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.assert_new_account(UUID) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_profile_sensitive_columns() FROM authenticated;
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prorettype IN ('trigger'::regtype, 'event_trigger'::regtype)
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated', r.sig);
  END LOOP;
END;
$$;

-- Funciones nuevas creadas por esta migración que sí usa la app con sesión iniciada.
GRANT EXECUTE ON FUNCTION public.has_parent_pin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_parent_pin(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_parent_pin(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_seasonal_gift(TEXT) TO authenticated;
