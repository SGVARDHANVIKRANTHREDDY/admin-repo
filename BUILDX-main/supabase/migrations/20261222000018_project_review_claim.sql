-- One reviewer at a time: who has started reviewing a project.
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS review_claimed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

-- The claim ends as soon as the project leaves "under_review" (decision or resubmission).
CREATE OR REPLACE FUNCTION public.clear_project_review_claim()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status::text <> 'under_review' THEN
    NEW.review_claimed_by := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS clear_project_review_claim ON public.projects;
CREATE TRIGGER clear_project_review_claim
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.clear_project_review_claim();
