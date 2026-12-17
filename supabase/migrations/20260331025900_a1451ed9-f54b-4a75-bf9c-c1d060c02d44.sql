
-- Chat messages (user-to-admin and user-to-user)
CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL,
  receiver_id uuid NOT NULL,
  message text NOT NULL,
  is_flagged boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own messages" ON public.chat_messages
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can send messages" ON public.chat_messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can delete own sent messages" ON public.chat_messages
  FOR DELETE USING (auth.uid() = sender_id);

CREATE POLICY "Admins can read all messages" ON public.chat_messages
  FOR SELECT USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete any message" ON public.chat_messages
  FOR DELETE USING (has_role(auth.uid(), 'admin'));

ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;

-- Chat requests (user-to-user)
CREATE TABLE public.chat_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL,
  receiver_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.chat_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see own requests" ON public.chat_requests
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can send requests" ON public.chat_requests
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Receiver can update request" ON public.chat_requests
  FOR UPDATE USING (auth.uid() = receiver_id);

-- Public questions (anyone can post)
CREATE TABLE public.public_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  question text NOT NULL,
  user_id uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.public_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read questions" ON public.public_questions
  FOR SELECT USING (true);

CREATE POLICY "Anyone can post questions" ON public.public_questions
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can delete own questions" ON public.public_questions
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can update own questions" ON public.public_questions
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Admins can delete any question" ON public.public_questions
  FOR DELETE USING (has_role(auth.uid(), 'admin'));

-- Public answers
CREATE TABLE public.public_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid REFERENCES public.public_questions(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  answer text NOT NULL,
  user_id uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.public_answers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read answers" ON public.public_answers
  FOR SELECT USING (true);

CREATE POLICY "Anyone can post answers" ON public.public_answers
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can delete own answers" ON public.public_answers
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Admins can delete any answer" ON public.public_answers
  FOR DELETE USING (has_role(auth.uid(), 'admin'));

-- User warnings/notices from admin
CREATE TABLE public.user_warnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('warning', 'notice')),
  message text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.user_warnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own warnings" ON public.user_warnings
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update own warnings" ON public.user_warnings
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Admins can insert warnings" ON public.user_warnings
  FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can read all warnings" ON public.user_warnings
  FOR SELECT USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete warnings" ON public.user_warnings
  FOR DELETE USING (has_role(auth.uid(), 'admin'));

-- Notifications for admin
CREATE TABLE public.admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  message text NOT NULL,
  user_name text,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read notifications" ON public.admin_notifications
  FOR SELECT USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update notifications" ON public.admin_notifications
  FOR UPDATE USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete notifications" ON public.admin_notifications
  FOR DELETE USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can insert notifications" ON public.admin_notifications
  FOR INSERT WITH CHECK (true);

-- Add note_views counter to notes table
ALTER TABLE public.notes ADD COLUMN IF NOT EXISTS view_count integer DEFAULT 0;
ALTER TABLE public.notes ADD COLUMN IF NOT EXISTS download_count integer DEFAULT 0;
