-- ============================================================
-- MIRA — Migration 20261208001453: Disable Family Hub API Access
-- ============================================================
-- El proyecto Family Hub (bebés, alimentación, alérgenos, vacunas) comparte la base de datos
-- con MIRATEA pero está en desuso. Se conservan los datos, pero se retira cualquier acceso
-- desde la API pública (antes `family_hub.accept_family_invite` era ejecutable por `anon`).
-- Aplicada en el proyecto vrdurepiazvavuvmeoth el 2026-12-08 (UTC).
DO $$
DECLARE s TEXT;
BEGIN
  FOREACH s IN ARRAY ARRAY['family_hub', 'family_hub_private'] LOOP
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = s) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM anon, authenticated', s);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM anon, authenticated', s);
      EXECUTE format('REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA %I FROM PUBLIC, anon, authenticated', s);
      EXECUTE format('REVOKE USAGE ON SCHEMA %I FROM PUBLIC, anon, authenticated', s);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I REVOKE ALL ON TABLES FROM anon, authenticated', s);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated', s);
      EXECUTE format('COMMENT ON SCHEMA %I IS %L', s, 'En desuso desde 2026-12-08. Datos conservados, sin acceso desde la API. No forma parte de MIRATEA.');
    END IF;
  END LOOP;
END;
$$;
