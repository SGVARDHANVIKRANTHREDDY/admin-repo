-- Secret, hashed invitation tokens.
ALTER TABLE public.buildx_organization_invitations
  ADD COLUMN IF NOT EXISTS token_hash text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_buildx_org_inv_token_hash
  ON public.buildx_organization_invitations(token_hash);

-- Old links used the row id as the secret. Kill every unused one.
UPDATE public.buildx_organization_invitations
  SET status = 'revoked'
  WHERE token_hash IS NULL AND lower(status) = 'pending';

-- Only super admins create or change invitations.
DROP POLICY IF EXISTS bx_org_inv_all ON public.buildx_organization_invitations;
DROP POLICY IF EXISTS bx_org_inv_read ON public.buildx_organization_invitations;
DROP POLICY IF EXISTS bx_org_inv_write ON public.buildx_organization_invitations;
CREATE POLICY bx_org_inv_read ON public.buildx_organization_invitations FOR SELECT TO authenticated
  USING (invited_student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin']));
CREATE POLICY bx_org_inv_write ON public.buildx_organization_invitations FOR ALL TO authenticated
  USING (public.has_buildx_role(ARRAY['super_admin']))
  WITH CHECK (public.has_buildx_role(ARRAY['super_admin']));
