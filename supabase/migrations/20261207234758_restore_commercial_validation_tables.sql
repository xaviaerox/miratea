-- ============================================================
-- MIRA — Migration 20261207234758: Restore Commercial Validation Tables
-- ============================================================
-- Restaura las tablas de 20260821_commercial_validation_kit, que nunca llegaron a
-- crearse en producción: la FK child_id apuntaba a public.children, que no existe
-- (los menores viven en public.profiles). El historial remoto marcaba 20260821 como
-- aplicada, pero analytics_events, early_family_leads y feedback_responses faltaban,
-- así que el formulario de la landing y el widget de opiniones fallaban sin avisar.
-- Aplicada en el proyecto vrdurepiazvavuvmeoth el 2026-12-07 (UTC).

-- 1. Eventos de producto (sin datos personales)
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  child_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Families can insert their own analytics events" ON public.analytics_events;
CREATE POLICY "Families can insert their own analytics events"
  ON public.analytics_events FOR INSERT
  WITH CHECK (
    family_id IS NULL
    OR family_id IN (SELECT family_id FROM public.profiles WHERE id = (SELECT auth.uid()))
  );
DROP POLICY IF EXISTS "Families can select their own analytics events" ON public.analytics_events;
CREATE POLICY "Families can select their own analytics events"
  ON public.analytics_events FOR SELECT
  USING (family_id IN (SELECT family_id FROM public.profiles WHERE id = (SELECT auth.uid())));
CREATE INDEX IF NOT EXISTS idx_analytics_events_name_created ON public.analytics_events (event_name, created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_family ON public.analytics_events (family_id);

-- 2. Familias interesadas desde la landing (solo inserción pública; nadie anónimo puede leer)
CREATE TABLE IF NOT EXISTS public.early_family_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_name TEXT NOT NULL,
  email TEXT NOT NULL,
  child_age TEXT,
  neurodivergence TEXT,
  billing_cycle TEXT DEFAULT 'monthly',
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.early_family_leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can submit early family lead" ON public.early_family_leads;
CREATE POLICY "Anyone can submit early family lead"
  ON public.early_family_leads FOR INSERT
  WITH CHECK (true);

-- 3. Opiniones de familias
CREATE TABLE IF NOT EXISTS public.feedback_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  feedback_type TEXT NOT NULL,
  value_rating INT,
  disappear_impact TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.feedback_responses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Families can submit feedback" ON public.feedback_responses;
CREATE POLICY "Families can submit feedback"
  ON public.feedback_responses FOR INSERT
  WITH CHECK (
    family_id IS NULL
    OR family_id IN (SELECT family_id FROM public.profiles WHERE id = (SELECT auth.uid()))
  );
CREATE INDEX IF NOT EXISTS idx_feedback_responses_family ON public.feedback_responses (family_id);
