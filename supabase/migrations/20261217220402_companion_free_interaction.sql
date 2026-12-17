-- MIRATEA v1.10.0 — Tocar a Lumi suma vínculo.
-- companion_interactions solo tiene política de lectura: las interacciones de rutinas, registros
-- emocionales y objetivos las escriben los triggers. Tocar a Lumi (free_interaction) se registra
-- con esta función: solo el propio niño, como mucho 10 veces al día (hora de Madrid).
CREATE OR REPLACE FUNCTION public.record_free_interaction(p_companion_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_child UUID;
  v_today INTEGER;
BEGIN
  SELECT child_id INTO v_child FROM public.companions WHERE id = p_companion_id;
  IF v_child IS NULL OR v_child IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;

  SELECT count(*) INTO v_today FROM public.companion_interactions
   WHERE companion_id = p_companion_id AND type = 'free_interaction'
     AND occurred_at >= date_trunc('day', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF v_today >= 10 THEN
    RETURN false;
  END IF;

  INSERT INTO public.companion_interactions (companion_id, child_id, type, bonding_delta, context)
  VALUES (p_companion_id, v_child, 'free_interaction', 1, '{}'::jsonb);
  UPDATE public.companions SET bonding_score = bonding_score + 1 WHERE id = p_companion_id;
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_free_interaction(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_free_interaction(UUID) TO authenticated;
