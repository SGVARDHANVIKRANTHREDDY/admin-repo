-- =============================================================================
-- BuildX Production Schema Alignment Migration
-- Aligns public schema, RLS policies, view security, storage buckets, and RPCs
-- 100% with @buildx/db (packages/db/src/database.types.ts).
-- Safe to run idempotently on a clean or partially migrated Supabase database.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Core Identity & Academic Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_code text NOT NULL UNIQUE,
  department_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_registry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roll_number text NOT NULL UNIQUE,
  college_email text NOT NULL UNIQUE,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  academic_year text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_registry_department_id ON public.student_registry(department_id);
CREATE INDEX IF NOT EXISTS idx_student_registry_college_email_lower ON public.student_registry((lower(college_email)));

CREATE TABLE IF NOT EXISTS public.buildx_media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_type text NOT NULL,
  provider text NOT NULL DEFAULT 'supabase',
  provider_asset_id text,
  storage_bucket text,
  object_key text,
  original_filename text,
  mime_type text,
  file_size_bytes bigint,
  visibility text NOT NULL DEFAULT 'private',
  owner_id uuid,
  related_table text,
  related_record_id text,
  processing_status text NOT NULL DEFAULT 'ready',
  image_delivery_url text,
  image_variant text,
  stream_uid text,
  stream_hls_url text,
  stream_dash_url text,
  stream_thumbnail_url text,
  video_duration_seconds numeric,
  cloudflare_account_reference text,
  storage_reservation_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_media_assets_owner_id ON public.buildx_media_assets(owner_id);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  roll_number text,
  phone_number text,
  student_registry_id uuid REFERENCES public.student_registry(id) ON DELETE SET NULL,
  headline text,
  bio text,
  avatar_path text,
  avatar_media_asset_id uuid REFERENCES public.buildx_media_assets(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_student_registry_id ON public.profiles(student_registry_id);
CREATE INDEX IF NOT EXISTS idx_profiles_roll_number ON public.profiles(roll_number);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);

CREATE TABLE IF NOT EXISTS public.education_details (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  degree text,
  program text,
  semester text,
  start_year integer,
  expected_graduation_year integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_education_details_user_id ON public.education_details(user_id);

-- -----------------------------------------------------------------------------
-- 2. Student Profile Enrichment & Social Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.student_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  issuing_organization text,
  achieved_on date,
  evidence_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_achievements_student_id ON public.student_achievements(student_id);

CREATE TABLE IF NOT EXISTS public.student_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  certificate_name text NOT NULL,
  issuing_organization text,
  issue_date date,
  expiry_date date,
  certificate_url text,
  verification_status text NOT NULL DEFAULT 'unverified',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_certifications_student_id ON public.student_certifications(student_id);

CREATE TABLE IF NOT EXISTS public.student_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (follower_id, following_id)
);

CREATE INDEX IF NOT EXISTS idx_student_follows_follower_id ON public.student_follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_student_follows_following_id ON public.student_follows(following_id);

CREATE TABLE IF NOT EXISTS public.student_interests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  interest_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_interests_student_id ON public.student_interests(student_id);

CREATE TABLE IF NOT EXISTS public.student_professional_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform text NOT NULL,
  url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_professional_links_student_id ON public.student_professional_links(student_id);

CREATE TABLE IF NOT EXISTS public.student_profile_settings (
  student_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  visibility text NOT NULL DEFAULT 'campus',
  show_email boolean NOT NULL DEFAULT false,
  show_phone boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_name text NOT NULL,
  proficiency text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_skills_student_id ON public.student_skills(student_id);

-- -----------------------------------------------------------------------------
-- 3. Projects & Review Workflow Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  submission_type text NOT NULL DEFAULT 'student_project',
  category text,
  technologies text[] NOT NULL DEFAULT '{}'::text[],
  github_url text,
  demo_url text,
  cover_image_path text,
  cover_media_asset_id uuid REFERENCES public.buildx_media_assets(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending',
  submitted_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_notes text,
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_submitted_by ON public.projects(submitted_by);
CREATE INDEX IF NOT EXISTS idx_projects_reviewed_by ON public.projects(reviewed_by);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);

CREATE TABLE IF NOT EXISTS public.project_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role text NOT NULL DEFAULT 'member',
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON public.project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_student_id ON public.project_members(student_id);

CREATE TABLE IF NOT EXISTS public.project_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action text NOT NULL,
  previous_status text,
  new_status text,
  comments text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_review_events_project_id ON public.project_review_events(project_id);
CREATE INDEX IF NOT EXISTS idx_project_review_events_reviewer_id ON public.project_review_events(reviewer_id);

CREATE TABLE IF NOT EXISTS public.project_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_details text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  requested_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_project_change_requests_project_id ON public.project_change_requests(project_id);
CREATE INDEX IF NOT EXISTS idx_project_change_requests_requested_by ON public.project_change_requests(requested_by);

CREATE TABLE IF NOT EXISTS public.project_change_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.project_change_requests(id) ON DELETE CASCADE,
  submitted_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  response_text text NOT NULL,
  attachment_paths text[] NOT NULL DEFAULT '{}'::text[],
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_change_responses_request_id ON public.project_change_responses(request_id);
CREATE INDEX IF NOT EXISTS idx_project_change_responses_submitted_by ON public.project_change_responses(submitted_by);

-- -----------------------------------------------------------------------------
-- 4. Organizations, Teams & Announcements Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.buildx_organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  organization_type text NOT NULL DEFAULT 'club',
  description text,
  slug text UNIQUE,
  status text NOT NULL DEFAULT 'active',
  logo_asset_id uuid REFERENCES public.buildx_media_assets(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_organizations_created_by ON public.buildx_organizations(created_by);

CREATE TABLE IF NOT EXISTS public.buildx_organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.buildx_organizations(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  position text,
  membership_status text NOT NULL DEFAULT 'active',
  joined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_buildx_org_members_org_id ON public.buildx_organization_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_buildx_org_members_student_id ON public.buildx_organization_members(student_id);

CREATE TABLE IF NOT EXISTS public.buildx_organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.buildx_organizations(id) ON DELETE CASCADE,
  invited_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_org_inv_org_id ON public.buildx_organization_invitations(organization_id);
CREATE INDEX IF NOT EXISTS idx_buildx_org_inv_student_id ON public.buildx_organization_invitations(invited_student_id);

CREATE TABLE IF NOT EXISTS public.buildx_teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  team_type text NOT NULL DEFAULT 'project',
  status text NOT NULL DEFAULT 'active',
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_teams_project_id ON public.buildx_teams(project_id);
CREATE INDEX IF NOT EXISTS idx_buildx_teams_created_by ON public.buildx_teams(created_by);

CREATE TABLE IF NOT EXISTS public.buildx_team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.buildx_teams(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  position text NOT NULL DEFAULT 'member',
  membership_status text NOT NULL DEFAULT 'active',
  joined_at timestamptz,
  UNIQUE (team_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_buildx_team_members_team_id ON public.buildx_team_members(team_id);
CREATE INDEX IF NOT EXISTS idx_buildx_team_members_student_id ON public.buildx_team_members(student_id);

CREATE TABLE IF NOT EXISTS public.buildx_team_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.buildx_teams(id) ON DELETE CASCADE,
  invited_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text,
  invitation_status text NOT NULL DEFAULT 'pending',
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_team_inv_team_id ON public.buildx_team_invitations(team_id);
CREATE INDEX IF NOT EXISTS idx_buildx_team_inv_student_id ON public.buildx_team_invitations(invited_student_id);

CREATE TABLE IF NOT EXISTS public.buildx_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  announcement_type text,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  visibility text NOT NULL DEFAULT 'campus',
  status text NOT NULL DEFAULT 'draft',
  published_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  published_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_announcements_department_id ON public.buildx_announcements(department_id);
CREATE INDEX IF NOT EXISTS idx_buildx_announcements_published_by ON public.buildx_announcements(published_by);

-- -----------------------------------------------------------------------------
-- 5. Events, Registrations, Attendance, Feedback & Certificates
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.buildx_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  event_category text,
  event_type text,
  status text NOT NULL DEFAULT 'draft',
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  organizer_id uuid REFERENCES public.buildx_organizations(id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  venue text,
  meeting_url text,
  max_participants integer,
  registration_starts_at timestamptz,
  registration_ends_at timestamptz,
  visibility text NOT NULL DEFAULT 'campus',
  slug text UNIQUE,
  cover_image_path text,
  cover_media_asset_id uuid REFERENCES public.buildx_media_assets(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_events_department_id ON public.buildx_events(department_id);
CREATE INDEX IF NOT EXISTS idx_buildx_events_organizer_id ON public.buildx_events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_buildx_events_created_by ON public.buildx_events(created_by);

CREATE TABLE IF NOT EXISTS public.buildx_event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.buildx_events(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  registration_status text NOT NULL DEFAULT 'registered',
  registered_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  UNIQUE (event_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_buildx_event_regs_event_id ON public.buildx_event_registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_buildx_event_regs_student_id ON public.buildx_event_registrations(student_id);

CREATE TABLE IF NOT EXISTS public.buildx_event_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.buildx_events(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attendance_status text NOT NULL DEFAULT 'present',
  attendance_time timestamptz,
  marked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verification_reference text,
  UNIQUE (event_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_buildx_event_att_event_id ON public.buildx_event_attendance(event_id);
CREATE INDEX IF NOT EXISTS idx_buildx_event_att_student_id ON public.buildx_event_attendance(student_id);

CREATE TABLE IF NOT EXISTS public.buildx_event_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.buildx_events(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_buildx_event_feedback_event_id ON public.buildx_event_feedback(event_id);

CREATE TABLE IF NOT EXISTS public.buildx_certificate_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  template_asset_id uuid REFERENCES public.buildx_media_assets(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.buildx_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_number text NOT NULL UNIQUE,
  certificate_title text NOT NULL,
  description text,
  issuing_organization text,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  related_event_id uuid REFERENCES public.buildx_events(id) ON DELETE SET NULL,
  related_project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  issued_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'issued',
  verification_code text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(8), 'hex'),
  certificate_url text,
  certificate_asset_id uuid REFERENCES public.buildx_media_assets(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  revocation_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_certificates_student_id ON public.buildx_certificates(student_id);
CREATE INDEX IF NOT EXISTS idx_buildx_certificates_event_id ON public.buildx_certificates(related_event_id);
CREATE INDEX IF NOT EXISTS idx_buildx_certificates_project_id ON public.buildx_certificates(related_project_id);

-- -----------------------------------------------------------------------------
-- 6. Support Tickets, Audit Logs, Notifications, Settings & Messaging
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.buildx_support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text NOT NULL UNIQUE,
  subject text NOT NULL,
  description text NOT NULL,
  category text,
  priority text NOT NULL DEFAULT 'normal',
  status text NOT NULL DEFAULT 'open',
  submitted_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_support_tickets_submitted_by ON public.buildx_support_tickets(submitted_by);
CREATE INDEX IF NOT EXISTS idx_buildx_support_tickets_assigned_to ON public.buildx_support_tickets(assigned_to);

CREATE TABLE IF NOT EXISTS public.buildx_support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.buildx_support_tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text NOT NULL,
  attachment_asset_id uuid REFERENCES public.buildx_media_assets(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_support_messages_ticket_id ON public.buildx_support_messages(ticket_id);

CREATE TABLE IF NOT EXISTS public.buildx_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_table text,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_audit_logs_actor_id ON public.buildx_audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_buildx_audit_logs_created_at ON public.buildx_audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS public.buildx_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  notification_type text NOT NULL DEFAULT 'system',
  title text NOT NULL,
  message text,
  related_table text,
  related_record_id text,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildx_notifications_recipient_id ON public.buildx_notifications(recipient_id);

CREATE TABLE IF NOT EXISTS public.buildx_platform_settings (
  setting_key text PRIMARY KEY,
  setting_value jsonb NOT NULL DEFAULT '{}'::jsonb,
  description text,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_sender_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL,
  email_address text NOT NULL UNIQUE,
  is_enabled boolean NOT NULL DEFAULT true,
  is_system boolean NOT NULL DEFAULT false,
  owner_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key text NOT NULL UNIQUE,
  subject_template text NOT NULL,
  html_template text,
  text_template text,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_thread_id text,
  subject text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_identity_id uuid NOT NULL REFERENCES public.email_sender_identities(id) ON DELETE RESTRICT,
  to_email text NOT NULL,
  cc_emails text[] NOT NULL DEFAULT '{}'::text[],
  bcc_emails text[] NOT NULL DEFAULT '{}'::text[],
  reply_to text,
  subject text NOT NULL,
  html_body text,
  text_body text,
  template_id uuid REFERENCES public.email_templates(id) ON DELETE SET NULL,
  thread_id uuid REFERENCES public.email_threads(id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_outbox_status ON public.email_outbox(status);
CREATE INDEX IF NOT EXISTS idx_email_outbox_created_by ON public.email_outbox(created_by);

-- -----------------------------------------------------------------------------
-- 7. Media Accounting, Background Jobs & Webhooks
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.buildx_storage_quota (
  id integer PRIMARY KEY DEFAULT 1,
  max_bytes bigint NOT NULL DEFAULT 10737418240,
  used_bytes bigint NOT NULL DEFAULT 0,
  reserved_bytes bigint NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.buildx_media_upload_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  object_key text,
  asset_id uuid REFERENCES public.buildx_media_assets(id) ON DELETE SET NULL,
  file_size_bytes bigint NOT NULL,
  status text NOT NULL DEFAULT 'reserved',
  expires_at timestamptz DEFAULT (now() + interval '1 hour'),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.buildx_media_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.buildx_media_assets(id) ON DELETE CASCADE,
  accessed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.buildx_background_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.buildx_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_type text NOT NULL,
  external_event_id text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  processing_status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

-- -----------------------------------------------------------------------------
-- 8. View: buildx_email_delivery_stats (security_invoker = true)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.buildx_email_delivery_stats
WITH (security_invoker = true) AS
SELECT
  to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
  count(*) FILTER (WHERE status = 'sent')::integer AS sent_count,
  count(*) FILTER (WHERE status IN ('queued', 'pending'))::integer AS pending_count,
  count(*) FILTER (WHERE status = 'failed')::integer AS failed_count
FROM public.email_outbox
GROUP BY 1
ORDER BY 1 DESC;

-- -----------------------------------------------------------------------------
-- 9. Helper Role & Membership Functions (SECURITY DEFINER + search_path = '')
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.has_buildx_role(allowed_roles text[])
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_expanded text[];
BEGIN
  IF v_uid IS NULL OR allowed_roles IS NULL THEN
    RETURN false;
  END IF;

  v_expanded := allowed_roles;
  IF 'admin' = ANY(allowed_roles) AND NOT ('buildx_admin' = ANY(v_expanded)) THEN
    v_expanded := array_append(v_expanded, 'buildx_admin');
  END IF;
  IF 'buildx_admin' = ANY(allowed_roles) AND NOT ('admin' = ANY(v_expanded)) THEN
    v_expanded := array_append(v_expanded, 'admin');
  END IF;
  IF 'organization_lead' = ANY(allowed_roles) AND NOT ('club_lead' = ANY(v_expanded)) THEN
    v_expanded := array_append(v_expanded, 'club_lead');
  END IF;
  IF 'club_lead' = ANY(allowed_roles) AND NOT ('organization_lead' = ANY(v_expanded)) THEN
    v_expanded := array_append(v_expanded, 'organization_lead');
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = v_uid
      AND ur.role = ANY(v_expanded)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.has_buildx_role(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_buildx_role(text[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_buildx_org_member(p_organization_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.buildx_organization_members m
    WHERE m.organization_id = p_organization_id
      AND m.student_id = (SELECT auth.uid())
      AND lower(m.membership_status) = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_buildx_org_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_buildx_org_member(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_buildx_team_member(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.buildx_team_members m
    WHERE m.team_id = p_team_id
      AND m.student_id = (SELECT auth.uid())
      AND lower(m.membership_status) = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_buildx_team_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_buildx_team_member(uuid) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 10. Enable RLS on ALL 45 Public Tables + Least-Privilege Policies
-- -----------------------------------------------------------------------------

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.education_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_professional_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profile_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_change_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_organization_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_team_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_event_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_event_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_certificate_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_sender_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_media_upload_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_media_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_storage_quota ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_background_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildx_webhook_events ENABLE ROW LEVEL SECURITY;

-- Policies note: every policy explicitly uses TO authenticated / TO anon
-- and keeps UPDATE policies complete with USING + WITH CHECK.

  DROP POLICY IF EXISTS bx_departments_read ON public.departments;
  CREATE POLICY bx_departments_read ON public.departments FOR SELECT TO authenticated USING (true);
  DROP POLICY IF EXISTS bx_departments_admin ON public.departments;
  CREATE POLICY bx_departments_admin ON public.departments FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_registry_read ON public.student_registry;
  CREATE POLICY bx_registry_read ON public.student_registry FOR SELECT TO authenticated
    USING (
      public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead'])
      OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.student_registry_id = student_registry.id)
    );
  DROP POLICY IF EXISTS bx_registry_admin ON public.student_registry;
  CREATE POLICY bx_registry_admin ON public.student_registry FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_profiles_read ON public.profiles;
  CREATE POLICY bx_profiles_read ON public.profiles FOR SELECT TO authenticated USING (true);
  DROP POLICY IF EXISTS bx_profiles_insert ON public.profiles;
  CREATE POLICY bx_profiles_insert ON public.profiles FOR INSERT TO authenticated
    WITH CHECK (id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));
  DROP POLICY IF EXISTS bx_profiles_update ON public.profiles;
  CREATE POLICY bx_profiles_update ON public.profiles FOR UPDATE TO authenticated
    USING (id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_user_roles_read ON public.user_roles;
  CREATE POLICY bx_user_roles_read ON public.user_roles FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));
  DROP POLICY IF EXISTS bx_user_roles_admin ON public.user_roles;
  CREATE POLICY bx_user_roles_admin ON public.user_roles FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_edu_read ON public.education_details;
  CREATE POLICY bx_edu_read ON public.education_details FOR SELECT TO authenticated USING (true);
  DROP POLICY IF EXISTS bx_edu_write ON public.education_details;
  CREATE POLICY bx_edu_write ON public.education_details FOR ALL TO authenticated
    USING (user_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (user_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_stu_ach_all ON public.student_achievements;
  CREATE POLICY bx_stu_ach_all ON public.student_achievements FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));
  DROP POLICY IF EXISTS bx_stu_cert_all ON public.student_certifications;
  CREATE POLICY bx_stu_cert_all ON public.student_certifications FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));
  DROP POLICY IF EXISTS bx_stu_follows_all ON public.student_follows;
  CREATE POLICY bx_stu_follows_all ON public.student_follows FOR ALL TO authenticated
    USING (follower_id = (SELECT auth.uid()) OR following_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (follower_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));
  DROP POLICY IF EXISTS bx_stu_int_all ON public.student_interests;
  CREATE POLICY bx_stu_int_all ON public.student_interests FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));
  DROP POLICY IF EXISTS bx_stu_links_all ON public.student_professional_links;
  CREATE POLICY bx_stu_links_all ON public.student_professional_links FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));
  DROP POLICY IF EXISTS bx_stu_pset_all ON public.student_profile_settings;
  CREATE POLICY bx_stu_pset_all ON public.student_profile_settings FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));
  DROP POLICY IF EXISTS bx_stu_skills_all ON public.student_skills;
  CREATE POLICY bx_stu_skills_all ON public.student_skills FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_projects_read ON public.projects;
  CREATE POLICY bx_projects_read ON public.projects FOR SELECT TO authenticated
    USING (
      submitted_by = (SELECT auth.uid())
      OR status = 'approved'
      OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead'])
      OR EXISTS (SELECT 1 FROM public.project_members pm WHERE pm.project_id = projects.id AND pm.student_id = (SELECT auth.uid()))
    );
  DROP POLICY IF EXISTS bx_projects_insert ON public.projects;
  CREATE POLICY bx_projects_insert ON public.projects FOR INSERT TO authenticated
    WITH CHECK (submitted_by = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));
  DROP POLICY IF EXISTS bx_projects_update ON public.projects;
  CREATE POLICY bx_projects_update ON public.projects FOR UPDATE TO authenticated
    USING (submitted_by = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (submitted_by = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_project_members_all ON public.project_members;
  CREATE POLICY bx_project_members_all ON public.project_members FOR ALL TO authenticated
    USING (true)
    WITH CHECK (
      public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin'])
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_members.project_id AND p.submitted_by = (SELECT auth.uid()))
    );

  DROP POLICY IF EXISTS bx_review_events_all ON public.project_review_events;
  CREATE POLICY bx_review_events_all ON public.project_review_events FOR ALL TO authenticated
    USING (
      public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead'])
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_review_events.project_id AND p.submitted_by = (SELECT auth.uid()))
    )
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_change_req_all ON public.project_change_requests;
  CREATE POLICY bx_change_req_all ON public.project_change_requests FOR ALL TO authenticated
    USING (
      public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead'])
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_change_requests.project_id AND p.submitted_by = (SELECT auth.uid()))
    )
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_change_resp_all ON public.project_change_responses;
  CREATE POLICY bx_change_resp_all ON public.project_change_responses FOR ALL TO authenticated
    USING (
      submitted_by = (SELECT auth.uid())
      OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead'])
    )
    WITH CHECK (submitted_by = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_orgs_read ON public.buildx_organizations;
  CREATE POLICY bx_orgs_read ON public.buildx_organizations FOR SELECT TO authenticated USING (true);
  DROP POLICY IF EXISTS bx_orgs_write ON public.buildx_organizations;
  CREATE POLICY bx_orgs_write ON public.buildx_organizations FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']) OR public.is_buildx_org_member(id))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_org_members_read ON public.buildx_organization_members;
  CREATE POLICY bx_org_members_read ON public.buildx_organization_members FOR SELECT TO authenticated USING (true);
  DROP POLICY IF EXISTS bx_org_members_write ON public.buildx_organization_members;
  CREATE POLICY bx_org_members_write ON public.buildx_organization_members FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']) OR student_id = (SELECT auth.uid()))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_org_inv_all ON public.buildx_organization_invitations;
  CREATE POLICY bx_org_inv_all ON public.buildx_organization_invitations FOR ALL TO authenticated
    USING (invited_student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (invited_student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_teams_read ON public.buildx_teams;
  CREATE POLICY bx_teams_read ON public.buildx_teams FOR SELECT TO authenticated USING (true);
  DROP POLICY IF EXISTS bx_teams_write ON public.buildx_teams;
  CREATE POLICY bx_teams_write ON public.buildx_teams FOR ALL TO authenticated
    USING (created_by = (SELECT auth.uid()) OR public.is_buildx_team_member(id) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (created_by = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_team_members_all ON public.buildx_team_members;
  CREATE POLICY bx_team_members_all ON public.buildx_team_members FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.is_buildx_team_member(team_id) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (public.is_buildx_team_member(team_id) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_team_inv_all ON public.buildx_team_invitations;
  CREATE POLICY bx_team_inv_all ON public.buildx_team_invitations FOR ALL TO authenticated
    USING (invited_student_id = (SELECT auth.uid()) OR invited_by = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (invited_student_id = (SELECT auth.uid()) OR public.is_buildx_team_member(team_id) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_announcements_read ON public.buildx_announcements;
  CREATE POLICY bx_announcements_read ON public.buildx_announcements FOR SELECT TO authenticated
    USING (status = 'published' OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));
  DROP POLICY IF EXISTS bx_announcements_write ON public.buildx_announcements;
  CREATE POLICY bx_announcements_write ON public.buildx_announcements FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_events_read ON public.buildx_events;
  CREATE POLICY bx_events_read ON public.buildx_events FOR SELECT TO authenticated
    USING (status <> 'draft' OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']) OR created_by = (SELECT auth.uid()));
  DROP POLICY IF EXISTS bx_events_write ON public.buildx_events;
  CREATE POLICY bx_events_write ON public.buildx_events FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']) OR created_by = (SELECT auth.uid()))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_event_regs_all ON public.buildx_event_registrations;
  CREATE POLICY bx_event_regs_all ON public.buildx_event_registrations FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_event_att_all ON public.buildx_event_attendance;
  CREATE POLICY bx_event_att_all ON public.buildx_event_attendance FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_event_fb_all ON public.buildx_event_feedback;
  CREATE POLICY bx_event_fb_all ON public.buildx_event_feedback FOR ALL TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (student_id = (SELECT auth.uid()));

  DROP POLICY IF EXISTS bx_cert_tpl_all ON public.buildx_certificate_templates;
  CREATE POLICY bx_cert_tpl_all ON public.buildx_certificate_templates FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_certs_read ON public.buildx_certificates;
  CREATE POLICY bx_certs_read ON public.buildx_certificates FOR SELECT TO authenticated
    USING (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));
  DROP POLICY IF EXISTS bx_certs_write ON public.buildx_certificates;
  CREATE POLICY bx_certs_write ON public.buildx_certificates FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_tickets_all ON public.buildx_support_tickets;
  CREATE POLICY bx_tickets_all ON public.buildx_support_tickets FOR ALL TO authenticated
    USING (submitted_by = (SELECT auth.uid()) OR assigned_to = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (submitted_by = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_ticket_msgs_all ON public.buildx_support_messages;
  CREATE POLICY bx_ticket_msgs_all ON public.buildx_support_messages FOR ALL TO authenticated
    USING (
      public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead'])
      OR EXISTS (SELECT 1 FROM public.buildx_support_tickets t WHERE t.id = buildx_support_messages.ticket_id AND t.submitted_by = (SELECT auth.uid()))
    )
    WITH CHECK (sender_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_audit_read ON public.buildx_audit_logs;
  CREATE POLICY bx_audit_read ON public.buildx_audit_logs FOR SELECT TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));
  DROP POLICY IF EXISTS bx_audit_insert ON public.buildx_audit_logs;
  CREATE POLICY bx_audit_insert ON public.buildx_audit_logs FOR INSERT TO authenticated
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']) OR actor_id = (SELECT auth.uid()));

  DROP POLICY IF EXISTS bx_notifs_all ON public.buildx_notifications;
  CREATE POLICY bx_notifs_all ON public.buildx_notifications FOR ALL TO authenticated
    USING (recipient_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (recipient_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_settings_read ON public.buildx_platform_settings;
  CREATE POLICY bx_settings_read ON public.buildx_platform_settings FOR SELECT TO authenticated USING (true);
  DROP POLICY IF EXISTS bx_settings_anon_general ON public.buildx_platform_settings;
  CREATE POLICY bx_settings_anon_general ON public.buildx_platform_settings FOR SELECT TO anon
    USING (setting_key = 'general');
  DROP POLICY IF EXISTS bx_settings_write ON public.buildx_platform_settings;
  CREATE POLICY bx_settings_write ON public.buildx_platform_settings FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_email_id_all ON public.email_sender_identities;
  CREATE POLICY bx_email_id_all ON public.email_sender_identities FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_email_tpl_all ON public.email_templates;
  CREATE POLICY bx_email_tpl_all ON public.email_templates FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_email_thr_all ON public.email_threads;
  CREATE POLICY bx_email_thr_all ON public.email_threads FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_email_outbox_all ON public.email_outbox;
  CREATE POLICY bx_email_outbox_all ON public.email_outbox FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']) OR created_by = (SELECT auth.uid()))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_media_assets_all ON public.buildx_media_assets;
  CREATE POLICY bx_media_assets_all ON public.buildx_media_assets FOR ALL TO authenticated
    USING (visibility = 'public' OR owner_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']))
    WITH CHECK (owner_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));

  DROP POLICY IF EXISTS bx_media_res_all ON public.buildx_media_upload_reservations;
  CREATE POLICY bx_media_res_all ON public.buildx_media_upload_reservations FOR ALL TO authenticated
    USING (owner_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (owner_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_media_logs_all ON public.buildx_media_access_logs;
  CREATE POLICY bx_media_logs_all ON public.buildx_media_access_logs FOR ALL TO authenticated
    USING (accessed_by = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (accessed_by = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_storage_quota_read ON public.buildx_storage_quota;
  CREATE POLICY bx_storage_quota_read ON public.buildx_storage_quota FOR SELECT TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']));
  DROP POLICY IF EXISTS bx_storage_quota_write ON public.buildx_storage_quota;
  CREATE POLICY bx_storage_quota_write ON public.buildx_storage_quota FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_jobs_all ON public.buildx_background_jobs;
  CREATE POLICY bx_jobs_all ON public.buildx_background_jobs FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

  DROP POLICY IF EXISTS bx_webhooks_all ON public.buildx_webhook_events;
  CREATE POLICY bx_webhooks_all ON public.buildx_webhook_events FOR ALL TO authenticated
    USING (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']))
    WITH CHECK (public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));

-- -----------------------------------------------------------------------------
-- 11. Storage Buckets & Storage Object RLS Policies
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('buildx-media', 'buildx-media', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('buildx-private', 'buildx-private', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS bx_storage_staff_all ON storage.objects;
CREATE POLICY bx_storage_staff_all ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id IN ('buildx-media', 'buildx-private')
    AND public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead'])
  )
  WITH CHECK (
    bucket_id IN ('buildx-media', 'buildx-private')
    AND public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead'])
  );

-- -----------------------------------------------------------------------------
-- 12. Auth Signup Sync Trigger + All Application RPCs
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_registry_id uuid;
  v_roll text;
  v_name text;
BEGIN
  SELECT sr.id, sr.roll_number
  INTO v_registry_id, v_roll
  FROM public.student_registry sr
  WHERE lower(sr.college_email) = lower(coalesce(new.email, ''))
  LIMIT 1;

  v_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, 'User'), '@', 1)
  );

  INSERT INTO public.profiles (id, full_name, roll_number, student_registry_id)
  VALUES (new.id, v_name, coalesce(v_roll, new.raw_user_meta_data ->> 'roll_number'), v_registry_id)
  ON CONFLICT (id) DO UPDATE
    SET full_name = coalesce(public.profiles.full_name, EXCLUDED.full_name),
        student_registry_id = coalesce(public.profiles.student_registry_id, EXCLUDED.student_registry_id),
        updated_at = now();

  INSERT INTO public.user_roles (user_id, role)
  VALUES (new.id, 'student')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

CREATE OR REPLACE FUNCTION public.buildx_restrict_signup_domain(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN event;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_buildx_admin_projects()
RETURNS TABLE (
  project_id uuid,
  title text,
  description text,
  submission_type text,
  category text,
  technologies text[],
  github_url text,
  demo_url text,
  status text,
  submitted_at timestamptz,
  submitter_name text,
  submitter_roll_number text,
  team_members jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    p.id AS project_id,
    p.title,
    p.description,
    p.submission_type,
    coalesce(p.category, 'General') AS category,
    p.technologies,
    coalesce(p.github_url, '') AS github_url,
    coalesce(p.demo_url, '') AS demo_url,
    p.status,
    p.submitted_at,
    coalesce(prof.full_name, 'BuildX Student') AS submitter_name,
    coalesce(prof.roll_number, '') AS submitter_roll_number,
    coalesce(
      (
        SELECT jsonb_agg(jsonb_build_object('student_id', pm.student_id, 'role', pm.member_role, 'full_name', mp.full_name))
        FROM public.project_members pm
        LEFT JOIN public.profiles mp ON mp.id = pm.student_id
        WHERE pm.project_id = p.id
      ),
      '[]'::jsonb
    ) AS team_members
  FROM public.projects p
  LEFT JOIN public.profiles prof ON prof.id = p.submitted_by
  WHERE public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod'])
     OR p.submitted_by = (SELECT auth.uid())
  ORDER BY p.submitted_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_buildx_admin_projects() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_buildx_admin_projects() TO authenticated, service_role;

DROP FUNCTION IF EXISTS public.review_buildx_project(uuid, text, text, jsonb);
DROP FUNCTION IF EXISTS public.review_buildx_project(uuid, text, text);
CREATE OR REPLACE FUNCTION public.review_buildx_project(
  p_project_id uuid,
  p_action text,
  p_comments text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_prev text;
BEGIN
  IF NOT public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod']) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  SELECT status INTO v_prev FROM public.projects WHERE id = p_project_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found';
  END IF;

  UPDATE public.projects
  SET status = p_action,
      reviewed_by = v_uid,
      review_notes = p_comments,
      published_at = CASE WHEN p_action = 'approved' THEN now() ELSE published_at END,
      updated_at = now()
  WHERE id = p_project_id;

  INSERT INTO public.project_review_events (project_id, reviewer_id, action, previous_status, new_status, comments)
  VALUES (p_project_id, v_uid, p_action, v_prev, p_action, p_comments);

  RETURN p_action;
END;
$$;

REVOKE ALL ON FUNCTION public.review_buildx_project(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_buildx_project(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.issue_buildx_certificate(
  p_certificate_number text,
  p_certificate_title text,
  p_student_id uuid,
  p_certificate_asset_id uuid DEFAULT NULL,
  p_certificate_url text DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_issuing_organization text DEFAULT NULL,
  p_related_event_id uuid DEFAULT NULL,
  p_related_project_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_id uuid;
BEGIN
  IF NOT public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']) THEN
    RAISE EXCEPTION 'Permission denied to issue certificates';
  END IF;

  INSERT INTO public.buildx_certificates (
    certificate_number,
    certificate_title,
    description,
    issuing_organization,
    student_id,
    related_event_id,
    related_project_id,
    issued_by,
    certificate_url,
    certificate_asset_id,
    verification_code
  ) VALUES (
    p_certificate_number,
    p_certificate_title,
    p_description,
    coalesce(p_issuing_organization, 'BuildX SVCE'),
    p_student_id,
    p_related_event_id,
    p_related_project_id,
    v_uid,
    p_certificate_url,
    p_certificate_asset_id,
    p_certificate_number
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.issue_buildx_certificate(text, text, uuid, uuid, text, text, text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_buildx_certificate(text, text, uuid, uuid, text, text, text, uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.revoke_buildx_certificate(
  p_certificate_id uuid,
  p_reason text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead']) THEN
    RAISE EXCEPTION 'Permission denied to revoke certificates';
  END IF;

  UPDATE public.buildx_certificates
  SET status = 'revoked',
      revoked_at = now(),
      revocation_reason = p_reason
  WHERE id = p_certificate_id;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_buildx_certificate(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_buildx_certificate(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.verify_buildx_certificate(p_verification_code text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'valid', c.status <> 'revoked' AND c.revoked_at IS NULL,
    'status', c.status,
    'certificate_number', c.certificate_number,
    'certificate_title', c.certificate_title,
    'issuing_organization', c.issuing_organization,
    'student_name', coalesce(p.full_name, 'Verified Student'),
    'roll_number', p.roll_number,
    'issued_at', c.issued_at,
    'revoked_at', c.revoked_at,
    'revocation_reason', c.revocation_reason
  )
  FROM public.buildx_certificates c
  LEFT JOIN public.profiles p ON p.id = c.student_id
  WHERE lower(c.verification_code) = lower(trim(p_verification_code))
     OR lower(c.certificate_number) = lower(trim(p_verification_code))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.verify_buildx_certificate(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.register_buildx_event(p_event_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.buildx_event_registrations (event_id, student_id, registration_status)
  VALUES (p_event_id, v_uid, 'registered')
  ON CONFLICT (event_id, student_id) DO UPDATE
    SET registration_status = 'registered',
        cancelled_at = NULL
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_buildx_event(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_buildx_event(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cancel_buildx_event_registration(p_registration_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.buildx_event_registrations
  SET registration_status = 'cancelled',
      cancelled_at = now()
  WHERE id = p_registration_id
    AND (student_id = (SELECT auth.uid()) OR public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin']));
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_buildx_event_registration(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_buildx_event_registration(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mark_buildx_event_attendance(
  p_event_id uuid,
  p_student_id uuid,
  p_verification_reference text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_id uuid;
BEGIN
  IF NOT public.has_buildx_role(ARRAY['super_admin','admin','buildx_admin','principal','hod','organization_lead','club_lead','domain_lead']) THEN
    RAISE EXCEPTION 'Permission denied to mark attendance';
  END IF;

  INSERT INTO public.buildx_event_attendance (
    event_id, student_id, attendance_status, attendance_time, marked_by, verification_reference
  ) VALUES (
    p_event_id, p_student_id, 'present', now(), v_uid, p_verification_reference
  )
  ON CONFLICT (event_id, student_id) DO UPDATE
    SET attendance_status = 'present',
        attendance_time = now(),
        marked_by = v_uid,
        verification_reference = coalesce(EXCLUDED.verification_reference, public.buildx_event_attendance.verification_reference)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_buildx_event_attendance(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_buildx_event_attendance(uuid, uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.search_buildx_students(search_text text DEFAULT '')
RETURNS TABLE (student_id uuid, full_name text, roll_number text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id AS student_id, coalesce(p.full_name, '') AS full_name, coalesce(p.roll_number, '') AS roll_number
  FROM public.profiles p
  WHERE p.roll_number IS NOT NULL
    AND (
      coalesce(search_text, '') = ''
      OR p.full_name ILIKE '%' || search_text || '%'
      OR p.roll_number ILIKE '%' || search_text || '%'
    )
  ORDER BY p.full_name
  LIMIT 25;
$$;

REVOKE ALL ON FUNCTION public.search_buildx_students(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_buildx_students(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_buildx_project(
  p_title text,
  p_description text,
  p_submission_type text,
  p_category text,
  p_technologies text[],
  p_github_url text,
  p_demo_url text,
  p_cover_image_path text,
  p_leader_id uuid,
  p_member_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
  v_member uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.projects (
    title, description, submission_type, category, technologies, github_url, demo_url, cover_image_path, submitted_by, status
  ) VALUES (
    p_title, p_description, p_submission_type, p_category, coalesce(p_technologies, '{}'::text[]),
    p_github_url, p_demo_url, p_cover_image_path, coalesce(p_leader_id, (SELECT auth.uid())), 'pending'
  )
  RETURNING id INTO v_id;

  INSERT INTO public.project_members (project_id, student_id, member_role)
  VALUES (v_id, coalesce(p_leader_id, (SELECT auth.uid())), 'leader')
  ON CONFLICT (project_id, student_id) DO NOTHING;

  FOREACH v_member IN ARRAY coalesce(p_member_ids, '{}'::uuid[]) LOOP
    INSERT INTO public.project_members (project_id, student_id, member_role)
    VALUES (v_id, v_member, 'member')
    ON CONFLICT (project_id, student_id) DO NOTHING;
  END LOOP;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_buildx_project(text, text, text, text, text[], text, text, text, uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_buildx_project(text, text, text, text, text[], text, text, text, uuid, uuid[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.respond_to_project_change_request(
  p_request_id uuid,
  p_response_text text,
  p_attachment_paths text[] DEFAULT '{}'::text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_id uuid;
BEGIN
  INSERT INTO public.project_change_responses (request_id, submitted_by, response_text, attachment_paths)
  VALUES (p_request_id, v_uid, p_response_text, coalesce(p_attachment_paths, '{}'::text[]))
  RETURNING id INTO v_id;

  UPDATE public.project_change_requests
  SET status = 'responded', responded_at = now()
  WHERE id = p_request_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.respond_to_project_change_request(uuid, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_project_change_request(uuid, text, text[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.invite_buildx_team_member(
  p_team_id uuid,
  p_student_id uuid,
  p_message text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  INSERT INTO public.buildx_team_invitations (team_id, invited_by, invited_student_id, message)
  VALUES (p_team_id, (SELECT auth.uid()), p_student_id, p_message)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_buildx_team_invitation(p_invitation_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inv public.buildx_team_invitations;
BEGIN
  SELECT * INTO v_inv FROM public.buildx_team_invitations
  WHERE id = p_invitation_id AND invited_student_id = (SELECT auth.uid());
  IF NOT FOUND THEN RETURN false; END IF;

  UPDATE public.buildx_team_invitations SET invitation_status = 'accepted', responded_at = now() WHERE id = p_invitation_id;
  INSERT INTO public.buildx_team_members (team_id, student_id, position, membership_status, joined_at)
  VALUES (v_inv.team_id, v_inv.invited_student_id, 'member', 'active', now())
  ON CONFLICT (team_id, student_id) DO UPDATE SET membership_status = 'active', joined_at = now();
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.decline_buildx_team_invitation(p_invitation_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.buildx_team_invitations SET invitation_status = 'declined', responded_at = now()
  WHERE id = p_invitation_id AND invited_student_id = (SELECT auth.uid());
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_buildx_media_upload(p_owner_id uuid, p_object_key text, p_file_size bigint)
RETURNS TABLE (reservation_id uuid, allowed boolean, available_bytes bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_res_id uuid;
  v_avail bigint;
BEGIN
  SELECT (max_bytes - used_bytes - reserved_bytes) INTO v_avail FROM public.buildx_storage_quota WHERE id = 1;
  v_avail := coalesce(v_avail, 10737418240);
  IF v_avail < p_file_size THEN
    RETURN QUERY SELECT NULL::uuid, false, v_avail;
    RETURN;
  END IF;

  INSERT INTO public.buildx_media_upload_reservations (owner_id, object_key, file_size_bytes)
  VALUES (p_owner_id, p_object_key, p_file_size)
  RETURNING id INTO v_res_id;

  UPDATE public.buildx_storage_quota SET reserved_bytes = reserved_bytes + p_file_size, updated_at = now() WHERE id = 1;
  RETURN QUERY SELECT v_res_id, true, v_avail - p_file_size;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_buildx_media_upload(p_reservation_id uuid, p_actual_bytes bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_res public.buildx_media_upload_reservations;
BEGIN
  SELECT * INTO v_res FROM public.buildx_media_upload_reservations WHERE id = p_reservation_id;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.buildx_media_upload_reservations SET status = 'completed' WHERE id = p_reservation_id;
  UPDATE public.buildx_storage_quota
  SET reserved_bytes = greatest(0, reserved_bytes - v_res.file_size_bytes),
      used_bytes = used_bytes + p_actual_bytes,
      updated_at = now()
  WHERE id = 1;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_buildx_media_upload(
  p_reservation_id uuid, p_owner_id uuid, p_asset_id uuid, p_object_key text, p_file_size bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.buildx_media_upload_reservations
  SET asset_id = p_asset_id, object_key = p_object_key, file_size_bytes = p_file_size, status = 'consumed'
  WHERE id = p_reservation_id AND owner_id = p_owner_id;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_buildx_media_upload(p_reservation_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_res public.buildx_media_upload_reservations;
BEGIN
  SELECT * INTO v_res FROM public.buildx_media_upload_reservations WHERE id = p_reservation_id;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.buildx_media_upload_reservations SET status = 'released' WHERE id = p_reservation_id;
  UPDATE public.buildx_storage_quota
  SET reserved_bytes = greatest(0, reserved_bytes - v_res.file_size_bytes), updated_at = now()
  WHERE id = 1;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_buildx_media_usage(p_reservation_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN public.release_buildx_media_upload(p_reservation_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_buildx_media_asset_accounting(p_asset_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bytes bigint;
BEGIN
  SELECT coalesce(file_size_bytes, 0) INTO v_bytes FROM public.buildx_media_assets WHERE id = p_asset_id;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.buildx_storage_quota SET used_bytes = greatest(0, used_bytes - v_bytes), updated_at = now() WHERE id = 1;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.link_buildx_media_asset(p_asset_id uuid, p_target_type text, p_target_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.buildx_media_assets
  SET related_table = p_target_type, related_record_id = p_target_id::text, updated_at = now()
  WHERE id = p_asset_id;
  RETURN FOUND;
END;
$$;

-- -----------------------------------------------------------------------------
-- 13. Seed Baseline Reference Rows Idempotently
-- -----------------------------------------------------------------------------

INSERT INTO public.buildx_storage_quota (id, max_bytes, used_bytes, reserved_bytes)
VALUES (1, 10737418240, 0, 0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.email_sender_identities (display_name, email_address, is_enabled, is_system)
VALUES ('BuildX Official', 'noreply@buildxsvce.me', true, true)
ON CONFLICT (email_address) DO NOTHING;

INSERT INTO public.departments (department_code, department_name) VALUES
  ('CSE', 'Computer Science & Engineering'),
  ('ECE', 'Electronics & Communication Engineering'),
  ('EEE', 'Electrical & Electronics Engineering'),
  ('MECH', 'Mechanical Engineering'),
  ('CIVIL', 'Civil Engineering'),
  ('AIDS', 'Artificial Intelligence & Data Science'),
  ('IT', 'Information Technology')
ON CONFLICT (department_code) DO NOTHING;
