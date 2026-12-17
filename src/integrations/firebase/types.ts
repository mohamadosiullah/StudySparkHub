export type NoteAiStatus =
  | "Pending Analysis"
  | "Under AI Review"
  | "Approved"
  | "Rejected"
  | "Duplicate Detected";

export interface PointsConfig {
  registration_points: number;
  note_upload_points: number;
  referral_points: number;
  note_download_points: number;
}

export const DEFAULT_POINTS_CONFIG: PointsConfig = {
  registration_points: 50,
  note_upload_points: 30,
  referral_points: 40,
  note_download_points: 5,
};

export interface UserProfile {
  id?: string;
  user_id: string;
  ssid?: string;
  referral_code?: string;
  referred_by?: string | null;
  total_points?: number;
  referrals_count?: number;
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
  file_size?: number;
  user_id: string;
  uploader_name?: string;
  is_approved: boolean;
  ai_status?: NoteAiStatus;
  file_hash?: string;
  text_fingerprint?: string;
  extracted_summary?: string;
  detected_subject?: string;
  detected_topic?: string;
  ai_review_reason?: string;
  matched_note_id?: string | null;
  matched_note_title?: string | null;
  similarity_score?: number;
  quality_score?: number;
  ocr_preview?: string;
  created_at: string;
  updated_at?: string;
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
  website_name?: string;
  copyright_year?: string;
  copyright_text?: string;
  points_config?: PointsConfig;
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

export type PointActionType =
  | "registration"
  | "note_upload"
  | "referral"
  | "note_download"
  | "admin_adjustment";

export interface PointTransactionItem {
  id: string;
  user_id: string;
  action_type: PointActionType;
  points: number;
  description: string;
  reference_id?: string;
  related_user_id?: string;
  created_at: string;
}

export interface ReferralRecordItem {
  id: string;
  referrer_id: string;
  referred_id: string;
  referred_name?: string;
  referred_email?: string;
  referral_code: string;
  points_awarded: number;
  status: "completed";
  created_at: string;
}

export interface NoteDownloadItem {
  id: string;
  note_id: string;
  downloader_id: string;
  uploader_id: string;
  points_awarded: number;
  created_at: string;
}

export interface AnnualAwardItem {
  id: string;
  year: number;
  user_id: string;
  full_name: string;
  ssid?: string;
  avatar_url?: string | null;
  total_points: number;
  notes_uploaded: number;
  downloads_received: number;
  referrals_count: number;
  badge_title: string;
  published_at: string;
  is_auto_calculated?: boolean;
}
