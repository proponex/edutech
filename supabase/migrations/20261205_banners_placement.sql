-- Add banner page visibility target ('home' | 'login')
ALTER TABLE public.banners
  ADD COLUMN IF NOT EXISTS placement TEXT DEFAULT 'home';

ALTER TABLE public.banners DROP CONSTRAINT IF EXISTS chk_banners_placement;
ALTER TABLE public.banners ADD CONSTRAINT chk_banners_placement
  CHECK (placement IN ('home', 'login'));

CREATE INDEX IF NOT EXISTS idx_banners_placement ON public.banners(placement);
