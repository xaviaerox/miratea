-- ============================================================
-- MIRA — Migration 20261208001735: AI Usage Rate Limit
-- ============================================================
-- Registro mínimo (usuario, función, hora) de las llamadas a las Edge Functions de IA
-- (`decompose`, `companion-chat`) para limitar el uso por usuario. No guarda el contenido
-- de los mensajes. Solo accesible con service role desde las propias funciones.
-- Aplicada en el proyecto vrdurepiazvavuvmeoth el 2026-12-08 (UTC).
CREATE TABLE IF NOT EXISTS public.ai_usage (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fn TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.ai_usage_id_seq FROM anon, authenticated;
CREATE INDEX IF NOT EXISTS idx_ai_usage_user_fn_created ON public.ai_usage (user_id, fn, created_at DESC);
COMMENT ON TABLE public.ai_usage IS 'Registro mínimo de llamadas a las Edge Functions de IA para limitar el uso por usuario. Solo service role. Sin contenido de mensajes.';
