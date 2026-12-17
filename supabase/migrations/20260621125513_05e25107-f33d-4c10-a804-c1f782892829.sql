
-- 1) admin_notifications: only authenticated can insert
DROP POLICY IF EXISTS "Anyone can insert notifications" ON public.admin_notifications;
CREATE POLICY "Authenticated can insert notifications"
  ON public.admin_notifications FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- 2) Public Q&A and contact: replace WITH CHECK (true) with length validation (still anonymous-friendly)
DROP POLICY IF EXISTS "Anyone can post answers" ON public.public_answers;
CREATE POLICY "Anyone can post answers"
  ON public.public_answers FOR INSERT TO anon, authenticated
  WITH CHECK (length(answer) BETWEEN 1 AND 5000 AND length(name) BETWEEN 1 AND 100);

DROP POLICY IF EXISTS "Anyone can post questions" ON public.public_questions;
CREATE POLICY "Anyone can post questions"
  ON public.public_questions FOR INSERT TO anon, authenticated
  WITH CHECK (length(question) BETWEEN 1 AND 5000 AND length(name) BETWEEN 1 AND 100);

DROP POLICY IF EXISTS "Anyone can submit contact" ON public.contact_messages;
CREATE POLICY "Anyone can submit contact"
  ON public.contact_messages FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(name) BETWEEN 1 AND 100
    AND length(email) BETWEEN 3 AND 200
    AND length(subject) BETWEEN 1 AND 200
    AND length(message) BETWEEN 1 AND 5000
  );

-- 3) user_warnings: remove user UPDATE policy; expose narrow RPC to mark as read
DROP POLICY IF EXISTS "Users can update own warnings" ON public.user_warnings;

CREATE OR REPLACE FUNCTION public.mark_warning_read(_warning_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.user_warnings
     SET is_read = true
   WHERE id = _warning_id
     AND user_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.mark_warning_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_warning_read(uuid) TO authenticated;

-- 4) Storage notes bucket: user-folder enforcement + remove broad listing
DROP POLICY IF EXISTS "Auth users can upload notes files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can read notes files" ON storage.objects;

CREATE POLICY "Users upload notes to own folder"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'notes'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users update own note files"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'notes'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users delete own note files"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'notes'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- 5) Realtime: restrict channel subscription so users can only join their own chat topics
-- Topic pattern used in app: "chat-{otherUserId}-{ownUserId}"
CREATE POLICY "Authenticated can subscribe to own chat topics"
  ON realtime.messages FOR SELECT TO authenticated
  USING (
    realtime.topic() LIKE 'chat-%-' || auth.uid()::text
    OR realtime.topic() LIKE 'chat-' || auth.uid()::text || '-%'
  );

-- 6) SECURITY DEFINER function exposure: only authenticated needs has_role/is_blocked; nobody else
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_blocked(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_blocked(uuid) TO authenticated;

-- handle_new_user and update_updated_at_column are trigger-only; revoke from all callers
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
