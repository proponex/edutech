-- ==============================================================================
-- Migration: User Reported Issues & Admin Triage
-- Description: Stores issues reported from the global footer modal with optional
--              photo proof stored in Supabase Storage (`issue_proofs` bucket).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.user_issues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_name TEXT NOT NULL,
  reporter_contact TEXT NOT NULL,
  description TEXT NOT NULL,
  photo_url TEXT,
  photo_storage_path TEXT,
  page_path TEXT,
  reporter_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reporter_role TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'resolved')),
  admin_notes TEXT,
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_issues_status ON public.user_issues(status);
CREATE INDEX IF NOT EXISTS idx_user_issues_created_at ON public.user_issues(created_at DESC);

ALTER TABLE public.user_issues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage user_issues" ON public.user_issues;
CREATE POLICY "Admins manage user_issues"
  ON public.user_issues
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Public bucket for optional photo proof uploads (written via server API)
INSERT INTO storage.buckets (id, name, public)
VALUES ('issue_proofs', 'issue_proofs', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read access to issue proofs" ON storage.objects;
CREATE POLICY "Public read access to issue proofs"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'issue_proofs');
