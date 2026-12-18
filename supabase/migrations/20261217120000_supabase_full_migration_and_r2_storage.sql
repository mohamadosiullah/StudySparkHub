-- Self-contained, idempotent, non-destructive StudySpark PostgreSQL migration
-- Safe to run on BOTH a fresh Supabase project AND an existing StudySpark Supabase database.

-- ============================================================================
-- 0. Prerequisite types, helper trigger function & base tables (safe if existing)
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'app_role' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'user');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL DEFAULT 'user',
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  full_name text,
  email text,
  avatar_url text,
  is_blocked boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  subject text NOT NULL,
  chapter text NOT NULL,
  title text NOT NULL,
  description text,
  file_url text,
  file_name text,
  is_approved boolean DEFAULT false,
  view_count integer DEFAULT 0,
  download_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  note_id uuid REFERENCES public.notes(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, note_id)
);
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.solved_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  question_key text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, question_key)
);
ALTER TABLE public.solved_questions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  message text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  user_id uuid NOT NULL
);
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.important_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  subject text NOT NULL,
  class text NOT NULL DEFAULT '',
  chapter text NOT NULL DEFAULT '',
  question text NOT NULL,
  answer text NOT NULL DEFAULT '',
  is_approved boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.important_questions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL,
  receiver_id uuid NOT NULL,
  message text NOT NULL,
  is_flagged boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.chat_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL,
  receiver_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.chat_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.public_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  question text NOT NULL,
  user_id uuid,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.public_questions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.public_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid REFERENCES public.public_questions(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  answer text NOT NULL,
  user_id uuid,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.public_answers ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.user_warnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('warning', 'notice')),
  message text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.user_warnings ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  message text NOT NULL,
  user_name text,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  founder_name text NOT NULL DEFAULT 'Mohamad Osiullah',
  founder_photo_url text,
  founder_institution text NOT NULL DEFAULT 'Class 12 — NSS (NIST), Lainchaur',
  founder_class text NOT NULL DEFAULT 'Class 12',
  founder_address text NOT NULL DEFAULT 'Kathmandu, Nepal',
  founder_email text NOT NULL DEFAULT 'mdasiullah195@gmail.com',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. Admin email + role helper (SECURITY DEFINER, safe regardless of role column type)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role::text = _role::text
  );
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_admin_user(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT COALESCE(
    EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = _user_id
        AND ur.role::text = 'admin'
    )
    OR EXISTS (
      SELECT 1
      FROM auth.users u
      WHERE u.id = _user_id
        AND lower(COALESCE(u.email, '')) IN (
          'mdasiullah195@gmail.com',
          'mohamadosiullah@gmail.com',
          'shaheentravel202@gmail.com'
        )
    ),
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin_user(uuid) TO authenticated, service_role;

-- ============================================================================
-- 2. Extend existing tables safely (non-destructive)
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS ssid text,
  ADD COLUMN IF NOT EXISTS phone text DEFAULT '',
  ADD COLUMN IF NOT EXISTS grade text DEFAULT '',
  ADD COLUMN IF NOT EXISTS favorite_subject text DEFAULT '',
  ADD COLUMN IF NOT EXISTS bio text DEFAULT '',
  ADD COLUMN IF NOT EXISTS referral_code text,
  ADD COLUMN IF NOT EXISTS referred_by text,
  ADD COLUMN IF NOT EXISTS total_points integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS referrals_count integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_profiles_ssid ON public.profiles(ssid);
CREATE INDEX IF NOT EXISTS idx_profiles_referral_code ON public.profiles(referral_code);

-- Backfill sequential SSIDs for any legacy profiles lacking one
DO $$
DECLARE
  rec RECORD;
  max_num integer := 0;
BEGIN
  SELECT COALESCE(
    MAX(
      CASE
        WHEN ssid ~ '^SS-[0-9]+$' THEN substring(ssid FROM '^SS-([0-9]+)$')::integer
        ELSE 0
      END
    ),
    0
  )
  INTO max_num
  FROM public.profiles;

  FOR rec IN
    SELECT id, user_id
    FROM public.profiles
    WHERE ssid IS NULL OR btrim(ssid) = ''
    ORDER BY created_at ASC NULLS LAST, id ASC
  LOOP
    max_num := max_num + 1;
    UPDATE public.profiles
    SET ssid = 'SS-' || lpad(max_num::text, 6, '0')
    WHERE id = rec.id;
  END LOOP;
END $$;

ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS view_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS download_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_level text DEFAULT '',
  ADD COLUMN IF NOT EXISTS uploader_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS file_size bigint DEFAULT 0,
  ADD COLUMN IF NOT EXISTS file_id uuid,
  ADD COLUMN IF NOT EXISTS storage_key text,
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS ai_status text,
  ADD COLUMN IF NOT EXISTS file_hash text,
  ADD COLUMN IF NOT EXISTS text_fingerprint text,
  ADD COLUMN IF NOT EXISTS extracted_summary text,
  ADD COLUMN IF NOT EXISTS detected_subject text,
  ADD COLUMN IF NOT EXISTS detected_topic text,
  ADD COLUMN IF NOT EXISTS ai_review_reason text,
  ADD COLUMN IF NOT EXISTS matched_note_id text,
  ADD COLUMN IF NOT EXISTS matched_note_title text,
  ADD COLUMN IF NOT EXISTS similarity_score double precision,
  ADD COLUMN IF NOT EXISTS quality_score double precision,
  ADD COLUMN IF NOT EXISTS ocr_preview text;

CREATE INDEX IF NOT EXISTS idx_notes_file_id ON public.notes(file_id);
CREATE INDEX IF NOT EXISTS idx_notes_subject_approved ON public.notes(subject, is_approved);

ALTER TABLE public.important_questions
  ADD COLUMN IF NOT EXISTS author_name text DEFAULT 'Student';

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS reviewer_name text DEFAULT 'Student';

ALTER TABLE public.notices
  ADD COLUMN IF NOT EXISTS created_by text DEFAULT 'Admin';

ALTER TABLE public.user_warnings
  ADD COLUMN IF NOT EXISTS created_by text DEFAULT 'Admin';

ALTER TABLE public.admin_notifications
  ADD COLUMN IF NOT EXISTS user_id uuid;

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS image_url text;

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS website_name text DEFAULT 'StudySpark',
  ADD COLUMN IF NOT EXISTS copyright_year text,
  ADD COLUMN IF NOT EXISTS copyright_text text DEFAULT 'All rights reserved.',
  ADD COLUMN IF NOT EXISTS points_config jsonb DEFAULT '{"registration_points":50,"note_upload_points":30,"referral_points":40,"note_download_points":5}'::jsonb,
  ADD COLUMN IF NOT EXISTS certified_annual_awards jsonb DEFAULT '{}'::jsonb;

INSERT INTO public.site_settings (id)
SELECT gen_random_uuid()
WHERE NOT EXISTS (SELECT 1 FROM public.site_settings);

-- Update timestamps triggers (idempotent)
DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_notes_updated_at ON public.notes;
CREATE TRIGGER update_notes_updated_at
  BEFORE UPDATE ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER update_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 3. Auth signup trigger (sequential SSID, referral_code, admin role detection)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_num integer;
  new_ssid text;
  new_ref text;
  is_super_admin boolean;
  role_value text;
  role_udt text;
BEGIN
  SELECT COALESCE(
    MAX(
      CASE
        WHEN ssid ~ '^SS-[0-9]+$' THEN substring(ssid FROM '^SS-([0-9]+)$')::integer
        ELSE 0
      END
    ),
    0
  ) + 1
  INTO next_num
  FROM public.profiles;

  new_ssid := 'SS-' || lpad(next_num::text, 6, '0');
  new_ref := 'SPARK-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 8));
  is_super_admin := lower(COALESCE(NEW.email, '')) IN (
    'mdasiullah195@gmail.com',
    'mohamadosiullah@gmail.com',
    'shaheentravel202@gmail.com'
  );
  role_value := CASE WHEN is_super_admin THEN 'admin' ELSE 'user' END;

  INSERT INTO public.profiles (user_id, email, full_name, avatar_url, ssid, referral_code)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(COALESCE(NEW.email, 'Student'), '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture'),
    new_ssid,
    new_ref
  )
  ON CONFLICT (user_id) DO NOTHING;

  SELECT c.udt_name
  INTO role_udt
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'user_roles'
    AND c.column_name = 'role';

  IF role_udt = 'app_role' THEN
    EXECUTE 'INSERT INTO public.user_roles (user_id, role) VALUES ($1, $2::public.app_role) ON CONFLICT (user_id, role) DO NOTHING'
    USING NEW.id, role_value;
  ELSE
    EXECUTE 'INSERT INTO public.user_roles (user_id, role) VALUES ($1, $2) ON CONFLICT (user_id, role) DO NOTHING'
    USING NEW.id, role_value;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 4. Cloudflare R2 Object Metadata, Quotas, Settings & Audit Logs
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.study_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_filename text NOT NULL,
  display_name text NOT NULL,
  storage_key text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  file_extension text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  subject text NOT NULL DEFAULT 'General',
  category text NOT NULL DEFAULT 'Notes',
  folder_name text NOT NULL DEFAULT 'Root',
  description text DEFAULT '',
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  checksum_sha256 text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_study_files_user_created ON public.study_files(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_files_visibility_created ON public.study_files(visibility, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_files_subject ON public.study_files(subject);

ALTER TABLE public.study_files ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS update_study_files_updated_at ON public.study_files;
CREATE TRIGGER update_study_files_updated_at
  BEFORE UPDATE ON public.study_files
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Owners read own study files" ON public.study_files;
CREATE POLICY "Owners read own study files"
  ON public.study_files FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated read public study files" ON public.study_files;
CREATE POLICY "Authenticated read public study files"
  ON public.study_files FOR SELECT TO authenticated
  USING (visibility = 'public');

DROP POLICY IF EXISTS "Admins read all study files" ON public.study_files;
CREATE POLICY "Admins read all study files"
  ON public.study_files FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Users insert own study files" ON public.study_files;
CREATE POLICY "Users insert own study files"
  ON public.study_files FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own study files" ON public.study_files;
CREATE POLICY "Users update own study files"
  ON public.study_files FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins update all study files" ON public.study_files;
CREATE POLICY "Admins update all study files"
  ON public.study_files FOR UPDATE TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Users delete own study files" ON public.study_files;
CREATE POLICY "Users delete own study files"
  ON public.study_files FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins delete any study file" ON public.study_files;
CREATE POLICY "Admins delete any study file"
  ON public.study_files FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

CREATE TABLE IF NOT EXISTS public.storage_settings (
  id text PRIMARY KEY DEFAULT 'global',
  max_file_size_bytes bigint NOT NULL DEFAULT 26214400,
  default_user_quota_bytes bigint NOT NULL DEFAULT 524288000,
  platform_quota_bytes bigint NOT NULL DEFAULT 10737418240,
  allowed_extensions text[] NOT NULL DEFAULT ARRAY['pdf','doc','docx','ppt','pptx','jpg','jpeg','png','webp','gif'],
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

INSERT INTO public.storage_settings (id) VALUES ('global') ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.storage_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone authenticated reads storage settings" ON public.storage_settings;
CREATE POLICY "Anyone authenticated reads storage settings"
  ON public.storage_settings FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins manage storage settings" ON public.storage_settings;
CREATE POLICY "Admins manage storage settings"
  ON public.storage_settings FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

CREATE TABLE IF NOT EXISTS public.user_storage_quotas (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  quota_bytes bigint NOT NULL CHECK (quota_bytes > 0),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_storage_quotas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own storage quota" ON public.user_storage_quotas;
CREATE POLICY "Users read own storage quota"
  ON public.user_storage_quotas FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins manage user storage quotas" ON public.user_storage_quotas;
CREATE POLICY "Admins manage user storage quotas"
  ON public.user_storage_quotas FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

CREATE TABLE IF NOT EXISTS public.storage_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid,
  target_user_id uuid,
  file_id uuid,
  storage_key text,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_storage_audit_created ON public.storage_audit_logs(created_at DESC);

ALTER TABLE public.storage_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read storage audit logs" ON public.storage_audit_logs;
CREATE POLICY "Admins read storage audit logs"
  ON public.storage_audit_logs FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Authenticated insert own audit logs" ON public.storage_audit_logs;
CREATE POLICY "Authenticated insert own audit logs"
  ON public.storage_audit_logs FOR INSERT TO authenticated
  WITH CHECK (actor_user_id = auth.uid() OR public.is_admin_user(auth.uid()));

-- ============================================================================
-- 5. Student Rewards, Referrals, Note Downloads & Annual Awards
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.point_transactions (
  id text PRIMARY KEY,
  user_id uuid NOT NULL,
  action_type text NOT NULL,
  points integer NOT NULL,
  description text NOT NULL DEFAULT '',
  reference_id text,
  related_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_point_tx_user_created ON public.point_transactions(user_id, created_at DESC);

ALTER TABLE public.point_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read point transactions for leaderboard" ON public.point_transactions;
CREATE POLICY "Anyone can read point transactions for leaderboard"
  ON public.point_transactions FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated users record point transactions" ON public.point_transactions;
CREATE POLICY "Authenticated users record point transactions"
  ON public.point_transactions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Admins manage point transactions" ON public.point_transactions;
CREATE POLICY "Admins manage point transactions"
  ON public.point_transactions FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

CREATE TABLE IF NOT EXISTS public.referrals (
  id text PRIMARY KEY,
  referrer_id uuid NOT NULL,
  referred_id uuid NOT NULL UNIQUE,
  referred_name text,
  referred_email text,
  referral_code text NOT NULL,
  points_awarded integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'completed',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(referrer_id, created_at DESC);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read referrals for leaderboard" ON public.referrals;
CREATE POLICY "Anyone can read referrals for leaderboard"
  ON public.referrals FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated users insert referrals" ON public.referrals;
CREATE POLICY "Authenticated users insert referrals"
  ON public.referrals FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = referred_id OR public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins manage referrals" ON public.referrals;
CREATE POLICY "Admins manage referrals"
  ON public.referrals FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

CREATE TABLE IF NOT EXISTS public.note_downloads (
  id text PRIMARY KEY,
  note_id text NOT NULL,
  downloader_id uuid NOT NULL,
  uploader_id uuid NOT NULL,
  points_awarded integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.note_downloads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own note downloads" ON public.note_downloads;
CREATE POLICY "Users read own note downloads"
  ON public.note_downloads FOR SELECT TO authenticated
  USING (auth.uid() = downloader_id OR auth.uid() = uploader_id OR public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Authenticated users insert own note downloads" ON public.note_downloads;
CREATE POLICY "Authenticated users insert own note downloads"
  ON public.note_downloads FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = downloader_id);

CREATE TABLE IF NOT EXISTS public.annual_awards (
  id text PRIMARY KEY,
  year integer NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  full_name text NOT NULL,
  ssid text,
  avatar_url text,
  total_points integer NOT NULL DEFAULT 0,
  notes_uploaded integer NOT NULL DEFAULT 0,
  downloads_received integer NOT NULL DEFAULT 0,
  referrals_count integer NOT NULL DEFAULT 0,
  badge_title text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  is_auto_calculated boolean DEFAULT false
);

ALTER TABLE public.annual_awards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read annual awards" ON public.annual_awards;
CREATE POLICY "Anyone can read annual awards"
  ON public.annual_awards FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins manage annual awards" ON public.annual_awards;
CREATE POLICY "Admins manage annual awards"
  ON public.annual_awards FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

-- ============================================================================
-- 6. Strengthen/ensure RLS across all existing & bootstrapped tables
-- ============================================================================

-- Profiles
DROP POLICY IF EXISTS "Public directory read access for profiles" ON public.profiles;
CREATE POLICY "Public directory read access for profiles"
  ON public.profiles FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles"
  ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_admin_user(auth.uid()));

-- User Roles
DROP POLICY IF EXISTS "Users can read own roles" ON public.user_roles;
CREATE POLICY "Users can read own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can read all roles" ON public.user_roles;
CREATE POLICY "Admins can read all roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
CREATE POLICY "Admins can manage roles"
  ON public.user_roles FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()));

-- Notes
DROP POLICY IF EXISTS "Anyone can read approved notes" ON public.notes;
CREATE POLICY "Anyone can read approved notes"
  ON public.notes FOR SELECT TO anon, authenticated
  USING (is_approved = true);

DROP POLICY IF EXISTS "Users can read own notes" ON public.notes;
CREATE POLICY "Users can read own notes"
  ON public.notes FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can upload notes" ON public.notes;
CREATE POLICY "Users can upload notes"
  ON public.notes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Users can delete own notes" ON public.notes;
CREATE POLICY "Users can delete own notes"
  ON public.notes FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can read all notes" ON public.notes;
CREATE POLICY "Admins can read all notes"
  ON public.notes FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can update any note" ON public.notes;
CREATE POLICY "Admins can update any note"
  ON public.notes FOR UPDATE TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete any note" ON public.notes;
CREATE POLICY "Admins can delete any note"
  ON public.notes FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

-- Favorites & Solved Questions
DROP POLICY IF EXISTS "Users can read own favorites" ON public.favorites;
CREATE POLICY "Users can read own favorites"
  ON public.favorites FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can add favorites" ON public.favorites;
CREATE POLICY "Users can add favorites"
  ON public.favorites FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove favorites" ON public.favorites;
CREATE POLICY "Users can remove favorites"
  ON public.favorites FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can read own solved" ON public.solved_questions;
CREATE POLICY "Users can read own solved"
  ON public.solved_questions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can mark solved" ON public.solved_questions;
CREATE POLICY "Users can mark solved"
  ON public.solved_questions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can unmark solved" ON public.solved_questions;
CREATE POLICY "Users can unmark solved"
  ON public.solved_questions FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Contact Messages
DROP POLICY IF EXISTS "Anyone can submit contact" ON public.contact_messages;
CREATE POLICY "Anyone can submit contact"
  ON public.contact_messages FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admins can read contacts" ON public.contact_messages;
CREATE POLICY "Admins can read contacts"
  ON public.contact_messages FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can update contacts" ON public.contact_messages;
CREATE POLICY "Admins can update contacts"
  ON public.contact_messages FOR UPDATE TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete contacts" ON public.contact_messages;
CREATE POLICY "Admins can delete contacts"
  ON public.contact_messages FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

-- Notices
DROP POLICY IF EXISTS "Anyone can read active notices" ON public.notices;
CREATE POLICY "Anyone can read active notices"
  ON public.notices FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Admins can read all notices" ON public.notices;
CREATE POLICY "Admins can read all notices"
  ON public.notices FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can insert notices" ON public.notices;
CREATE POLICY "Admins can insert notices"
  ON public.notices FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can update notices" ON public.notices;
CREATE POLICY "Admins can update notices"
  ON public.notices FOR UPDATE TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete notices" ON public.notices;
CREATE POLICY "Admins can delete notices"
  ON public.notices FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

-- Important Questions
DROP POLICY IF EXISTS "Anyone can read approved questions" ON public.important_questions;
CREATE POLICY "Anyone can read approved questions"
  ON public.important_questions FOR SELECT TO anon, authenticated
  USING (is_approved = true);

DROP POLICY IF EXISTS "Users can read own questions" ON public.important_questions;
CREATE POLICY "Users can read own questions"
  ON public.important_questions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can post questions" ON public.important_questions;
CREATE POLICY "Users can post questions"
  ON public.important_questions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can read all questions" ON public.important_questions;
CREATE POLICY "Admins can read all questions"
  ON public.important_questions FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can update questions" ON public.important_questions;
CREATE POLICY "Admins can update questions"
  ON public.important_questions FOR UPDATE TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete questions" ON public.important_questions;
CREATE POLICY "Admins can delete questions"
  ON public.important_questions FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

-- Reviews
DROP POLICY IF EXISTS "Anyone can read reviews" ON public.reviews;
CREATE POLICY "Anyone can read reviews"
  ON public.reviews FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can create reviews" ON public.reviews;
CREATE POLICY "Users can create reviews"
  ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;
CREATE POLICY "Users can delete own reviews"
  ON public.reviews FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can delete any review" ON public.reviews;
CREATE POLICY "Admins can delete any review"
  ON public.reviews FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

-- Chat Messages & Requests
DROP POLICY IF EXISTS "Users can read own messages" ON public.chat_messages;
CREATE POLICY "Users can read own messages"
  ON public.chat_messages FOR SELECT TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Users can send messages" ON public.chat_messages;
CREATE POLICY "Users can send messages"
  ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = sender_id OR public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Users can delete own sent messages" ON public.chat_messages;
CREATE POLICY "Users can delete own sent messages"
  ON public.chat_messages FOR DELETE TO authenticated
  USING (auth.uid() = sender_id);

DROP POLICY IF EXISTS "Admins can read all messages" ON public.chat_messages;
CREATE POLICY "Admins can read all messages"
  ON public.chat_messages FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete any message" ON public.chat_messages;
CREATE POLICY "Admins can delete any message"
  ON public.chat_messages FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Users can see own requests" ON public.chat_requests;
CREATE POLICY "Users can see own requests"
  ON public.chat_requests FOR SELECT TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id OR public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Users can send requests" ON public.chat_requests;
CREATE POLICY "Users can send requests"
  ON public.chat_requests FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = sender_id OR public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Receiver can update request" ON public.chat_requests;
CREATE POLICY "Receiver can update request"
  ON public.chat_requests FOR UPDATE TO authenticated
  USING (auth.uid() = receiver_id OR public.is_admin_user(auth.uid()));

-- Public Q&A
DROP POLICY IF EXISTS "Anyone can read questions" ON public.public_questions;
CREATE POLICY "Anyone can read questions"
  ON public.public_questions FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Anyone can post questions" ON public.public_questions;
CREATE POLICY "Anyone can post questions"
  ON public.public_questions FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Users can delete own questions" ON public.public_questions;
CREATE POLICY "Users can delete own questions"
  ON public.public_questions FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own questions" ON public.public_questions;
CREATE POLICY "Users can update own questions"
  ON public.public_questions FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can delete any question" ON public.public_questions;
CREATE POLICY "Admins can delete any question"
  ON public.public_questions FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Anyone can read answers" ON public.public_answers;
CREATE POLICY "Anyone can read answers"
  ON public.public_answers FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Anyone can post answers" ON public.public_answers;
CREATE POLICY "Anyone can post answers"
  ON public.public_answers FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Users can delete own answers" ON public.public_answers;
CREATE POLICY "Users can delete own answers"
  ON public.public_answers FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can delete any answer" ON public.public_answers;
CREATE POLICY "Admins can delete any answer"
  ON public.public_answers FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

-- User Warnings
DROP POLICY IF EXISTS "Users can read own warnings" ON public.user_warnings;
CREATE POLICY "Users can read own warnings"
  ON public.user_warnings FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own warnings" ON public.user_warnings;
CREATE POLICY "Users can update own warnings"
  ON public.user_warnings FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can insert warnings" ON public.user_warnings;
CREATE POLICY "Admins can insert warnings"
  ON public.user_warnings FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can read all warnings" ON public.user_warnings;
CREATE POLICY "Admins can read all warnings"
  ON public.user_warnings FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete warnings" ON public.user_warnings;
CREATE POLICY "Admins can delete warnings"
  ON public.user_warnings FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

-- Admin Notifications
DROP POLICY IF EXISTS "Admins can read notifications" ON public.admin_notifications;
CREATE POLICY "Admins can read notifications"
  ON public.admin_notifications FOR SELECT TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can update notifications" ON public.admin_notifications;
CREATE POLICY "Admins can update notifications"
  ON public.admin_notifications FOR UPDATE TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete notifications" ON public.admin_notifications;
CREATE POLICY "Admins can delete notifications"
  ON public.admin_notifications FOR DELETE TO authenticated
  USING (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can insert notifications" ON public.admin_notifications;
DROP POLICY IF EXISTS "Anyone can insert notifications" ON public.admin_notifications;
DROP POLICY IF EXISTS "App events can insert admin notifications" ON public.admin_notifications;
CREATE POLICY "App events can insert admin notifications"
  ON public.admin_notifications FOR INSERT TO anon, authenticated
  WITH CHECK (length(message) BETWEEN 1 AND 1000 AND length(type) BETWEEN 1 AND 64);

-- Site Settings
DROP POLICY IF EXISTS "Anyone can read site settings" ON public.site_settings;
CREATE POLICY "Anyone can read site settings"
  ON public.site_settings FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can insert site settings" ON public.site_settings;
CREATE POLICY "Admins can insert site settings"
  ON public.site_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_user(auth.uid()));

DROP POLICY IF EXISTS "Admins can update site settings" ON public.site_settings;
CREATE POLICY "Admins can update site settings"
  ON public.site_settings FOR UPDATE TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;

-- ============================================================================
-- 7. Atomic counter RPCs for note views and downloads
-- ============================================================================

CREATE OR REPLACE FUNCTION public.increment_note_view_count(p_note_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.notes
  SET view_count = COALESCE(view_count, 0) + 1
  WHERE id = p_note_id;
$$;

GRANT EXECUTE ON FUNCTION public.increment_note_view_count(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.increment_note_download_count(p_note_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.notes
  SET download_count = COALESCE(download_count, 0) + 1
  WHERE id = p_note_id;
$$;

GRANT EXECUTE ON FUNCTION public.increment_note_download_count(uuid) TO anon, authenticated;

-- ============================================================================
-- 8. Safe profile point sync helper for referrals and downloads across users
-- ============================================================================

CREATE OR REPLACE FUNCTION public.add_user_points(_target_user_id uuid, _points integer, _increment_referrals boolean DEFAULT false)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET total_points = COALESCE(total_points, 0) + COALESCE(_points, 0),
      referrals_count = COALESCE(referrals_count, 0) + CASE WHEN _increment_referrals THEN 1 ELSE 0 END,
      updated_at = now()
  WHERE user_id = _target_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.add_user_points(uuid, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_user_points(uuid, integer, boolean) TO authenticated, service_role;

-- ============================================================================
-- 9. Explicit schema & table GRANTs (prevents 42501 "permission denied for table")
--    Row Level Security (RLS) policies above still strictly enforce row access.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Public read tables (RLS filters rows, e.g. only approved notes / active notices)
GRANT SELECT ON TABLE
  public.profiles,
  public.notes,
  public.reviews,
  public.notices,
  public.important_questions,
  public.public_questions,
  public.public_answers,
  public.site_settings,
  public.point_transactions,
  public.referrals,
  public.annual_awards
TO anon;

-- Public submission tables (contact form, public Q&A, app event notifications)
GRANT INSERT ON TABLE
  public.contact_messages,
  public.public_questions,
  public.public_answers,
  public.admin_notifications
TO anon;

-- Authenticated user access (strictly scoped by RLS policies on every table)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.user_roles,
  public.notes,
  public.favorites,
  public.solved_questions,
  public.reviews,
  public.contact_messages,
  public.notices,
  public.important_questions,
  public.chat_messages,
  public.chat_requests,
  public.public_questions,
  public.public_answers,
  public.user_warnings,
  public.admin_notifications,
  public.site_settings,
  public.study_files,
  public.storage_settings,
  public.user_storage_quotas,
  public.storage_audit_logs,
  public.point_transactions,
  public.referrals,
  public.note_downloads,
  public.annual_awards
TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

