export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      admin_notifications: {
        Row: {
          created_at: string | null;
          id: string;
          is_read: boolean | null;
          message: string;
          type: string;
          user_id: string | null;
          user_name: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          is_read?: boolean | null;
          message: string;
          type: string;
          user_id?: string | null;
          user_name?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          is_read?: boolean | null;
          message?: string;
          type?: string;
          user_id?: string | null;
          user_name?: string | null;
        };
        Relationships: [];
      };
      annual_awards: {
        Row: {
          avatar_url: string | null;
          badge_title: string;
          downloads_received: number;
          full_name: string;
          id: string;
          is_auto_calculated: boolean | null;
          notes_uploaded: number;
          published_at: string;
          referrals_count: number;
          ssid: string | null;
          total_points: number;
          user_id: string;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          badge_title: string;
          downloads_received?: number;
          full_name: string;
          id: string;
          is_auto_calculated?: boolean | null;
          notes_uploaded?: number;
          published_at?: string;
          referrals_count?: number;
          ssid?: string | null;
          total_points?: number;
          user_id: string;
          year: number;
        };
        Update: {
          avatar_url?: string | null;
          badge_title?: string;
          downloads_received?: number;
          full_name?: string;
          id?: string;
          is_auto_calculated?: boolean | null;
          notes_uploaded?: number;
          published_at?: string;
          referrals_count?: number;
          ssid?: string | null;
          total_points?: number;
          user_id?: string;
          year?: number;
        };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          created_at: string | null;
          id: string;
          image_url: string | null;
          is_flagged: boolean | null;
          message: string;
          receiver_id: string;
          sender_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          image_url?: string | null;
          is_flagged?: boolean | null;
          message: string;
          receiver_id: string;
          sender_id: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          image_url?: string | null;
          is_flagged?: boolean | null;
          message?: string;
          receiver_id?: string;
          sender_id?: string;
        };
        Relationships: [];
      };
      chat_requests: {
        Row: {
          created_at: string | null;
          id: string;
          receiver_id: string;
          sender_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          receiver_id: string;
          sender_id: string;
          status?: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          receiver_id?: string;
          sender_id?: string;
          status?: string;
        };
        Relationships: [];
      };
      contact_messages: {
        Row: {
          created_at: string | null;
          email: string;
          id: string;
          is_read: boolean | null;
          message: string;
          name: string;
          subject: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          email: string;
          id?: string;
          is_read?: boolean | null;
          message: string;
          name: string;
          subject: string;
        };
        Update: {
          created_at?: string | null;
          email?: string;
          id?: string;
          is_read?: boolean | null;
          message?: string;
          name?: string;
          subject?: string;
        };
        Relationships: [];
      };
      favorites: {
        Row: {
          created_at: string | null;
          id: string;
          note_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          note_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          note_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      important_questions: {
        Row: {
          answer: string;
          author_name: string | null;
          chapter: string;
          class: string;
          created_at: string | null;
          id: string;
          is_approved: boolean | null;
          question: string;
          subject: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer?: string;
          author_name?: string | null;
          chapter?: string;
          class?: string;
          created_at?: string | null;
          id?: string;
          is_approved?: boolean | null;
          question: string;
          subject: string;
          user_id: string;
        };
        Update: {
          answer?: string;
          author_name?: string | null;
          chapter?: string;
          class?: string;
          created_at?: string | null;
          id?: string;
          is_approved?: boolean | null;
          question?: string;
          subject?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      note_downloads: {
        Row: {
          created_at: string;
          downloader_id: string;
          id: string;
          note_id: string;
          points_awarded: number;
          uploader_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          downloader_id: string;
          id: string;
          note_id: string;
          points_awarded?: number;
          uploader_id: string;
        };
        Update: {
          created_at?: string;
          downloader_id?: string;
          id?: string;
          note_id?: string;
          points_awarded?: number;
          uploader_id?: string;
        };
        Relationships: [];
      };
      notes: {
        Row: {
          ai_review_reason: string | null;
          ai_status: string | null;
          chapter: string;
          class_level: string | null;
          created_at: string | null;
          description: string | null;
          detected_subject: string | null;
          detected_topic: string | null;
          download_count: number | null;
          extracted_summary: string | null;
          file_hash: string | null;
          file_id: string | null;
          file_name: string | null;
          file_size: number | null;
          file_url: string | null;
          id: string;
          is_approved: boolean | null;
          matched_note_id: string | null;
          matched_note_title: string | null;
          ocr_preview: string | null;
          quality_score: number | null;
          similarity_score: number | null;
          storage_key: string | null;
          subject: string;
          text_fingerprint: string | null;
          title: string;
          updated_at: string | null;
          uploader_name: string | null;
          user_id: string;
          view_count: number | null;
          visibility: string | null;
        };
        ComputedFields: never;
        Insert: {
          ai_review_reason?: string | null;
          ai_status?: string | null;
          chapter: string;
          class_level?: string | null;
          created_at?: string | null;
          description?: string | null;
          detected_subject?: string | null;
          detected_topic?: string | null;
          download_count?: number | null;
          extracted_summary?: string | null;
          file_hash?: string | null;
          file_id?: string | null;
          file_name?: string | null;
          file_size?: number | null;
          file_url?: string | null;
          id?: string;
          is_approved?: boolean | null;
          matched_note_id?: string | null;
          matched_note_title?: string | null;
          ocr_preview?: string | null;
          quality_score?: number | null;
          similarity_score?: number | null;
          storage_key?: string | null;
          subject: string;
          text_fingerprint?: string | null;
          title: string;
          updated_at?: string | null;
          uploader_name?: string | null;
          user_id: string;
          view_count?: number | null;
          visibility?: string | null;
        };
        Update: {
          ai_review_reason?: string | null;
          ai_status?: string | null;
          chapter?: string;
          class_level?: string | null;
          created_at?: string | null;
          description?: string | null;
          detected_subject?: string | null;
          detected_topic?: string | null;
          download_count?: number | null;
          extracted_summary?: string | null;
          file_hash?: string | null;
          file_id?: string | null;
          file_name?: string | null;
          file_size?: number | null;
          file_url?: string | null;
          id?: string;
          is_approved?: boolean | null;
          matched_note_id?: string | null;
          matched_note_title?: string | null;
          ocr_preview?: string | null;
          quality_score?: number | null;
          similarity_score?: number | null;
          storage_key?: string | null;
          subject?: string;
          text_fingerprint?: string | null;
          title?: string;
          updated_at?: string | null;
          uploader_name?: string | null;
          user_id?: string;
          view_count?: number | null;
          visibility?: string | null;
        };
        Relationships: [];
      };
      notices: {
        Row: {
          content: string;
          created_at: string | null;
          created_by: string | null;
          id: string;
          is_active: boolean | null;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          is_active?: boolean | null;
          title: string;
          user_id: string;
        };
        Update: {
          content?: string;
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          is_active?: boolean | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      point_transactions: {
        Row: {
          action_type: string;
          created_at: string;
          description: string;
          id: string;
          points: number;
          reference_id: string | null;
          related_user_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action_type: string;
          created_at?: string;
          description?: string;
          id: string;
          points: number;
          reference_id?: string | null;
          related_user_id?: string | null;
          user_id: string;
        };
        Update: {
          action_type?: string;
          created_at?: string;
          description?: string;
          id?: string;
          points?: number;
          reference_id?: string | null;
          related_user_id?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          bio: string | null;
          created_at: string | null;
          email: string | null;
          favorite_subject: string | null;
          full_name: string | null;
          grade: string | null;
          id: string;
          is_blocked: boolean | null;
          phone: string | null;
          referral_code: string | null;
          referrals_count: number | null;
          referred_by: string | null;
          ssid: string | null;
          total_points: number | null;
          updated_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string | null;
          email?: string | null;
          favorite_subject?: string | null;
          full_name?: string | null;
          grade?: string | null;
          id?: string;
          is_blocked?: boolean | null;
          phone?: string | null;
          referral_code?: string | null;
          referrals_count?: number | null;
          referred_by?: string | null;
          ssid?: string | null;
          total_points?: number | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string | null;
          email?: string | null;
          favorite_subject?: string | null;
          full_name?: string | null;
          grade?: string | null;
          id?: string;
          is_blocked?: boolean | null;
          phone?: string | null;
          referral_code?: string | null;
          referrals_count?: number | null;
          referred_by?: string | null;
          ssid?: string | null;
          total_points?: number | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      public_answers: {
        Row: {
          answer: string;
          created_at: string | null;
          id: string;
          name: string;
          question_id: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          answer: string;
          created_at?: string | null;
          id?: string;
          name: string;
          question_id: string;
          user_id?: string | null;
        };
        Update: {
          answer?: string;
          created_at?: string | null;
          id?: string;
          name?: string;
          question_id?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      public_questions: {
        Row: {
          created_at: string | null;
          id: string;
          name: string;
          question: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          name: string;
          question: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          name?: string;
          question?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      referrals: {
        Row: {
          created_at: string;
          id: string;
          points_awarded: number;
          referral_code: string;
          referred_email: string | null;
          referred_id: string;
          referred_name: string | null;
          referrer_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: string;
          points_awarded?: number;
          referral_code: string;
          referred_email?: string | null;
          referred_id: string;
          referred_name?: string | null;
          referrer_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          points_awarded?: number;
          referral_code?: string;
          referred_email?: string | null;
          referred_id?: string;
          referred_name?: string | null;
          referrer_id?: string;
          status?: string;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          created_at: string | null;
          id: string;
          message: string | null;
          rating: number;
          reviewer_name: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          message?: string | null;
          rating: number;
          reviewer_name?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          message?: string | null;
          rating?: number;
          reviewer_name?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          certified_annual_awards: Json | null;
          copyright_text: string | null;
          copyright_year: string | null;
          created_at: string;
          founder_address: string;
          founder_class: string;
          founder_email: string;
          founder_institution: string;
          founder_name: string;
          founder_photo_url: string | null;
          id: string;
          points_config: Json | null;
          updated_at: string;
          website_name: string | null;
        };
        ComputedFields: never;
        Insert: {
          certified_annual_awards?: Json | null;
          copyright_text?: string | null;
          copyright_year?: string | null;
          created_at?: string;
          founder_address?: string;
          founder_class?: string;
          founder_email?: string;
          founder_institution?: string;
          founder_name?: string;
          founder_photo_url?: string | null;
          id?: string;
          points_config?: Json | null;
          updated_at?: string;
          website_name?: string | null;
        };
        Update: {
          certified_annual_awards?: Json | null;
          copyright_text?: string | null;
          copyright_year?: string | null;
          created_at?: string;
          founder_address?: string;
          founder_class?: string;
          founder_email?: string;
          founder_institution?: string;
          founder_name?: string;
          founder_photo_url?: string | null;
          id?: string;
          points_config?: Json | null;
          updated_at?: string;
          website_name?: string | null;
        };
        Relationships: [];
      };
      solved_questions: {
        Row: {
          created_at: string | null;
          id: string;
          question_key: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          question_key: string;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          question_key?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      storage_audit_logs: {
        Row: {
          action: string;
          actor_user_id: string | null;
          created_at: string;
          details: Json;
          file_id: string | null;
          id: string;
          storage_key: string | null;
          target_user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_user_id?: string | null;
          created_at?: string;
          details?: Json;
          file_id?: string | null;
          id?: string;
          storage_key?: string | null;
          target_user_id?: string | null;
        };
        Update: {
          action?: string;
          actor_user_id?: string | null;
          created_at?: string;
          details?: Json;
          file_id?: string | null;
          id?: string;
          storage_key?: string | null;
          target_user_id?: string | null;
        };
        Relationships: [];
      };
      storage_settings: {
        Row: {
          allowed_extensions: string[];
          default_user_quota_bytes: number;
          id: string;
          max_file_size_bytes: number;
          platform_quota_bytes: number;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          allowed_extensions?: string[];
          default_user_quota_bytes?: number;
          id?: string;
          max_file_size_bytes?: number;
          platform_quota_bytes?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          allowed_extensions?: string[];
          default_user_quota_bytes?: number;
          id?: string;
          max_file_size_bytes?: number;
          platform_quota_bytes?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      study_files: {
        Row: {
          category: string;
          checksum_sha256: string | null;
          created_at: string;
          description: string | null;
          display_name: string;
          file_extension: string;
          folder_name: string;
          id: string;
          mime_type: string;
          original_filename: string;
          size_bytes: number;
          storage_key: string;
          subject: string;
          updated_at: string;
          user_id: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          checksum_sha256?: string | null;
          created_at?: string;
          description?: string | null;
          display_name: string;
          file_extension: string;
          folder_name?: string;
          id?: string;
          mime_type: string;
          original_filename: string;
          size_bytes: number;
          storage_key: string;
          subject?: string;
          updated_at?: string;
          user_id: string;
          visibility?: string;
        };
        Update: {
          category?: string;
          checksum_sha256?: string | null;
          created_at?: string;
          description?: string | null;
          display_name?: string;
          file_extension?: string;
          folder_name?: string;
          id?: string;
          mime_type?: string;
          original_filename?: string;
          size_bytes?: number;
          storage_key?: string;
          subject?: string;
          updated_at?: string;
          user_id?: string;
          visibility?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      user_storage_quotas: {
        Row: {
          quota_bytes: number;
          updated_at: string;
          updated_by: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          quota_bytes: number;
          updated_at?: string;
          updated_by?: string | null;
          user_id: string;
        };
        Update: {
          quota_bytes?: number;
          updated_at?: string;
          updated_by?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      user_warnings: {
        Row: {
          created_at: string | null;
          created_by: string | null;
          id: string;
          is_read: boolean | null;
          message: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          is_read?: boolean | null;
          message: string;
          type: string;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          created_by?: string | null;
          id?: string;
          is_read?: boolean | null;
          message?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_user_points: {
        Args: {
          _increment_referrals?: boolean;
          _points: number;
          _target_user_id: string;
        };
        Returns: undefined;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      increment_note_download_count: {
        Args: { p_note_id: string };
        Returns: undefined;
      };
      increment_note_view_count: {
        Args: { p_note_id: string };
        Returns: undefined;
      };
      is_admin_user: { Args: { _user_id: string }; Returns: boolean };
      is_blocked: { Args: { _user_id: string }; Returns: boolean };
      mark_warning_read: { Args: { _warning_id: string }; Returns: undefined };
    };
    Enums: {
      app_role: "admin" | "user";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;
type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const;
