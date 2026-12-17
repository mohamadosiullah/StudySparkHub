export interface UserProfile {
  id?: string;
  user_id: string;
  ssid?: string;
  email: string;
  full_name: string;
  role: "admin" | "student";
  avatar_url?: string | null;
  is_blocked?: boolean;
  phone?: string;
  grade?: string;
  favorite_subject?: string;
  bio?: string;
  created_at: string;
  updated_at?: string;
}

export const EDUCATION_CLASSES = [
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10 (SEE / Matric)",
  "Class 11 (+2 / Intermediate)",
  "Class 12 (+2 / Higher Secondary)",
  "Bachelor / Undergraduate (B.Tech / B.Sc / B.Com / B.A / BCA / MBBS)",
  "Master / Postgraduate (M.Tech / M.Sc / M.Com / M.A / MBA / MCA)",
  "Competitive Exams (JEE / NEET / UPSC / GATE / IOE / CEE / Loksewa)",
  "Other Higher Education"
];

export interface NoteItem {
  id: string;
  title: string;
  subject: string;
  chapter: string;
  class_level?: string;
  description?: string;
  file_url: string;
  file_name?: string;
  user_id: string;
  uploader_name?: string;
  is_approved: boolean;
  created_at: string;
  views_count?: number;
  downloads_count?: number;
}

export interface ImportantQuestionItem {
  id: string;
  subject: string;
  class?: string;
  chapter?: string;
  question: string;
  answer: string;
  user_id: string;
  author_name?: string;
  is_approved: boolean;
  created_at: string;
}

export interface ReviewItem {
  id: string;
  user_id: string;
  reviewer_name: string;
  rating: number;
  message: string;
  created_at: string;
}

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  content: string;
  is_active: boolean;
  created_at: string;
  created_by?: string;
}

export interface FavoriteItem {
  id: string;
  user_id: string;
  note_id: string;
  created_at: string;
  note?: NoteItem;
}

export interface UserWarningItem {
  id: string;
  user_id: string;
  type: "warning" | "notice";
  message: string;
  created_at: string;
  created_by?: string;
}

export interface AdminNotificationItem {
  id: string;
  type: "login" | "signup" | "note" | "message" | "review" | "question";
  message: string;
  user_name?: string;
  user_id?: string;
  is_read: boolean;
  created_at: string;
}

export interface ChatMessageItem {
  id: string;
  sender_id: string;
  receiver_id: string;
  message: string;
  image_url?: string | null;
  created_at: string;
}

export interface ChatRequestItem {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
}

export interface SiteSettingsItem {
  id?: string;
  founder_name: string;
  founder_photo_url: string | null;
  founder_institution: string;
  founder_class: string;
  founder_address: string;
  founder_email: string;
  updated_at?: string;
}

export interface PublicQuestionItem {
  id: string;
  user_id: string;
  question: string;
  author_name: string;
  created_at: string;
}

export interface PublicAnswerItem {
  id: string;
  question_id: string;
  user_id: string;
  author_name: string;
  answer: string;
  created_at: string;
}
