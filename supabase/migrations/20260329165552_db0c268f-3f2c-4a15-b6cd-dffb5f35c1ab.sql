
-- Contact messages table
CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can submit contact" ON public.contact_messages FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Admins can read contacts" ON public.contact_messages FOR SELECT TO public USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update contacts" ON public.contact_messages FOR UPDATE TO public USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete contacts" ON public.contact_messages FOR DELETE TO public USING (has_role(auth.uid(), 'admin'));

-- Notices table
CREATE TABLE public.notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  user_id uuid NOT NULL
);
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read active notices" ON public.notices FOR SELECT TO public USING (is_active = true);
CREATE POLICY "Admins can read all notices" ON public.notices FOR SELECT TO public USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert notices" ON public.notices FOR INSERT TO public WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update notices" ON public.notices FOR UPDATE TO public USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete notices" ON public.notices FOR DELETE TO public USING (has_role(auth.uid(), 'admin'));

-- User-posted important questions
CREATE TABLE public.important_questions (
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
CREATE POLICY "Anyone can read approved questions" ON public.important_questions FOR SELECT TO public USING (is_approved = true);
CREATE POLICY "Users can read own questions" ON public.important_questions FOR SELECT TO public USING (auth.uid() = user_id);
CREATE POLICY "Users can post questions" ON public.important_questions FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can read all questions" ON public.important_questions FOR SELECT TO public USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update questions" ON public.important_questions FOR UPDATE TO public USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete questions" ON public.important_questions FOR DELETE TO public USING (has_role(auth.uid(), 'admin'));
