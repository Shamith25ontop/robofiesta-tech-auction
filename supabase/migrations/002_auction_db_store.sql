-- Transactional state store for serverless + Supabase deployment
CREATE TABLE IF NOT EXISTS public.auction_db_store (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  rev BIGINT NOT NULL DEFAULT 1,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.auction_db_store ENABLE ROW LEVEL SECURITY;
-- No anon policies: all reads/writes go through Next.js API routes using SUPABASE_SERVICE_ROLE_KEY
