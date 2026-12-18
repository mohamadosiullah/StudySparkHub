import { supabase, ADMIN_EMAILS } from "./client";
import {
  DEFAULT_POINTS_CONFIG,
  type UserProfile,
  type NoteItem,
  type ImportantQuestionItem,
  type ReviewItem,
  type ContactMessageItem,
  type NoticeItem,
  type UserWarningItem,
  type AdminNotificationItem,
  type ChatMessageItem,
  type ChatRequestItem,
  type SiteSettingsItem,
  type PublicQuestionItem,
  type PublicAnswerItem,
  type PointTransactionItem,
  type PointsConfig,
  type ReferralRecordItem,
  type AnnualAwardItem,
  type NoteAiStatus,
} from "./domainTypes";
import {
  generateNextSsidFromList,
  generateReferralCode,
  normalizePointsConfig,
} from "@/utils/rewards";

export function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  const message = (err as { message?: unknown }).message;
  return (
    code === "42501" ||
    code === "PGRST301" ||
    (typeof message === "string" &&
      (message.toLowerCase().includes("permission denied") ||
        message.toLowerCase().includes("row-level security")))
  );
}

export const formatDate = (ts: unknown): string => {
  if (!ts) return new Date().toISOString();
  if (typeof ts === "string") return ts;
  if (ts instanceof Date) return ts.toISOString();
  return new Date().toISOString();
};

function mapProfileRow(
  row: any,
  roleOverride?: "admin" | "student"
): UserProfile {
  const email = (row.email || "").toLowerCase();
  const isAdminEmail = ADMIN_EMAILS.some((e) => e.toLowerCase() === email);
  return {
    id: row.id || row.user_id,
    user_id: row.user_id,
    ssid: row.ssid || undefined,
    referral_code: row.referral_code || undefined,
    referred_by: row.referred_by ?? null,
    total_points: Number(row.total_points || 0),
    referrals_count: Number(row.referrals_count || 0),
    email: row.email || "",
    full_name: row.full_name || row.email?.split("@")[0] || "Student",
    role: roleOverride || (isAdminEmail ? "admin" : "student"),
    avatar_url: row.avatar_url ?? null,
    is_blocked: Boolean(row.is_blocked),
    phone: row.phone || "",
    grade: row.grade || "",
    favorite_subject: row.favorite_subject || "",
    bio: row.bio || "",
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || undefined,
  };
}

function mapNoteRow(row: any): NoteItem {
  return {
    id: row.id,
    title: row.title || "",
    subject: row.subject || "Other",
    chapter: row.chapter || "",
    class_level: row.class_level || undefined,
    description: row.description || "",
    file_url: row.file_url || "",
    file_name: row.file_name || undefined,
    file_size: row.file_size ? Number(row.file_size) : undefined,
    file_id: row.file_id ?? null,
    storage_key: row.storage_key ?? null,
    visibility: (row.visibility === "private" ? "private" : "public") as "private" | "public",
    user_id: row.user_id,
    uploader_name: row.uploader_name || undefined,
    is_approved: Boolean(row.is_approved),
    ai_status: (row.ai_status as NoteAiStatus) || undefined,
    file_hash: row.file_hash || undefined,
    text_fingerprint: row.text_fingerprint || undefined,
    extracted_summary: row.extracted_summary || undefined,
    detected_subject: row.detected_subject || undefined,
    detected_topic: row.detected_topic || undefined,
    ai_review_reason: row.ai_review_reason || undefined,
    matched_note_id: row.matched_note_id ?? null,
    matched_note_title: row.matched_note_title ?? null,
    similarity_score:
      row.similarity_score !== null && row.similarity_score !== undefined
        ? Number(row.similarity_score)
        : undefined,
    quality_score:
      row.quality_score !== null && row.quality_score !== undefined
        ? Number(row.quality_score)
        : undefined,
    ocr_preview: row.ocr_preview || undefined,
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || undefined,
    views_count: Number(row.view_count || 0),
    downloads_count: Number(row.download_count || 0),
  };
}

/* =========================================================================
   USER PROFILES & ROLES
   ========================================================================= */

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  try {
    const [{ data, error }, { data: rolesData }] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
    ]);
    if (error || !data) return null;
    const hasAdminRole = Array.isArray(rolesData) && rolesData.some((r) => r.role === "admin");
    return mapProfileRow(data, hasAdminRole ? "admin" : undefined);
  } catch (err) {
    console.error("Error fetching user profile:", err);
    return null;
  }
}

export async function checkProfileExistsByEmail(email: string): Promise<boolean> {
  const clean = email.trim().toLowerCase();
  if (!clean || !clean.includes("@")) return false;
  try {
    const escaped = clean.replace(/[\\%_]/g, "\\$&");
    const { data, error } = await supabase
      .from("profiles")
      .select("email")
      .ilike("email", escaped)
      .limit(5);
    if (error || !Array.isArray(data)) return false;
    return data.some((row) => (row.email || "").trim().toLowerCase() === clean);
  } catch {
    return false;
  }
}

export async function generateNextUniqueSsid(): Promise<string> {
  try {
    const { data } = await supabase.from("profiles").select("ssid");
    const ssids = Array.isArray(data) ? data.map((d) => d.ssid ?? undefined) : [];
    return generateNextSsidFromList(ssids);
  } catch (err) {
    console.warn("Could not scan existing SSIDs, using timestamp fallback:", err);
    const num = Math.floor(100000 + (Date.now() % 899999));
    return `SS-${num}`;
  }
}

export async function createOrUpdateUserProfile(
  userId: string,
  data: Partial<UserProfile>
): Promise<UserProfile> {
  const existing = await getUserProfile(userId);
  const now = new Date().toISOString();
  const resolvedEmail = data.email || existing?.email || "";
  const isAdminEmail = resolvedEmail
    ? ADMIN_EMAILS.some((e) => e.toLowerCase() === resolvedEmail.toLowerCase())
    : false;

  let resolvedSsid = existing?.ssid || data.ssid;
  if (!resolvedSsid) {
    resolvedSsid = await generateNextUniqueSsid();
  }

  const resolvedName =
    data.full_name || existing?.full_name || resolvedEmail.split("@")[0] || "Student";
  const resolvedReferralCode =
    existing?.referral_code || data.referral_code || generateReferralCode(userId, resolvedName);

  const upsertPayload = {
    user_id: userId,
    email: resolvedEmail,
    full_name: resolvedName,
    avatar_url: data.avatar_url !== undefined ? data.avatar_url : existing?.avatar_url ?? null,
    ssid: resolvedSsid,
    referral_code: resolvedReferralCode,
    referred_by: existing?.referred_by ?? data.referred_by ?? null,
    is_blocked: existing?.is_blocked ?? data.is_blocked ?? false,
    phone: data.phone ?? existing?.phone ?? "",
    grade: data.grade ?? existing?.grade ?? "",
    favorite_subject: data.favorite_subject ?? existing?.favorite_subject ?? "",
    bio: data.bio ?? existing?.bio ?? "",
    updated_at: now,
  };

  if (existing) {
    const { data: updated, error } = await supabase
      .from("profiles")
      .update({
        email: upsertPayload.email,
        full_name: upsertPayload.full_name,
        avatar_url: upsertPayload.avatar_url,
        ssid: upsertPayload.ssid,
        referral_code: upsertPayload.referral_code,
        phone: upsertPayload.phone,
        grade: upsertPayload.grade,
        favorite_subject: upsertPayload.favorite_subject,
        bio: upsertPayload.bio,
        updated_at: now,
      })
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error) {
      throw new Error(error.message);
    }
    return mapProfileRow(updated, isAdminEmail ? "admin" : existing.role);
  }

  const { data: inserted, error } = await supabase
    .from("profiles")
    .upsert(
      {
        ...upsertPayload,
        created_at: now,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapProfileRow(inserted, isAdminEmail ? "admin" : data.role || "student");
}

export async function getAllUsers(): Promise<UserProfile[]> {
  try {
    const [{ data: profilesData, error }, { data: rolesData }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
    ]);

    if (error || !Array.isArray(profilesData)) return [];

    const roleMap = new Map<string, "admin" | "student">();
    if (Array.isArray(rolesData)) {
      for (const r of rolesData) {
        if (r.role === "admin") roleMap.set(r.user_id, "admin");
        else if (!roleMap.has(r.user_id)) roleMap.set(r.user_id, "student");
      }
    }

    return profilesData.map((row) => mapProfileRow(row, roleMap.get(row.user_id)));
  } catch (err) {
    console.error("Error getting users:", err);
    return [];
  }
}

export async function toggleBlockUser(userId: string, blocked: boolean): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ is_blocked: blocked, updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function deleteUserRecord(userId: string): Promise<void> {
  const { error } = await supabase.from("profiles").delete().eq("user_id", userId);
  if (error) throw new Error(error.message);
}

/* =========================================================================
   SUBJECT NOTES STORE
   ========================================================================= */

export async function getApprovedNotes(subjectName?: string): Promise<NoteItem[]> {
  try {
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .eq("is_approved", true)
      .order("created_at", { ascending: false });

    if (error || !Array.isArray(data)) return [];
    let notes = data.map(mapNoteRow);

    if (subjectName && subjectName !== "All") {
      const targetSub = subjectName.toLowerCase().trim();
      if (subjectName === "Other") {
        const known = [
          "physics",
          "computer science",
          "computer",
          "english",
          "mathematics",
          "math",
          "chemistry",
          "nepali",
          "biology",
          "botany",
          "zoology",
          "chemistry lab",
          "physics lab",
        ];
        notes = notes.filter((n) => !known.includes((n.subject || "").toLowerCase().trim()));
      } else {
        notes = notes.filter((n) => {
          const sub = (n.subject || "").toLowerCase().trim();
          return sub === targetSub || sub.includes(targetSub) || targetSub.includes(sub);
        });
      }
    }

    return notes.sort(
      (a, b) =>
        (a.chapter || "").localeCompare(b.chapter || "") ||
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  } catch (err) {
    console.error("Error getting approved notes:", err);
    return [];
  }
}

export async function cleanDummyNotes(): Promise<number> {
  return 0;
}

export async function searchApprovedNotes(keyword: string): Promise<NoteItem[]> {
  try {
    const all = await getApprovedNotes();
    const term = keyword.toLowerCase().trim();
    if (!term) return all;
    return all.filter(
      (n) =>
        (n.title || "").toLowerCase().includes(term) ||
        (n.subject || "").toLowerCase().includes(term) ||
        (n.chapter || "").toLowerCase().includes(term) ||
        (n.description || "").toLowerCase().includes(term)
    );
  } catch (err) {
    console.error("Error searching notes:", err);
    return [];
  }
}

export async function getAllNotes(): Promise<NoteItem[]> {
  try {
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map(mapNoteRow);
  } catch (err) {
    console.error("Error getting all notes:", err);
    return [];
  }
}

export async function getUserNotes(userId: string): Promise<NoteItem[]> {
  try {
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map(mapNoteRow);
  } catch (err) {
    console.error("Error getting user notes:", err);
    return [];
  }
}

export async function addNote(noteData: Omit<NoteItem, "id">): Promise<string> {
  const { data, error } = await supabase
    .from("notes")
    .insert({
      title: noteData.title,
      subject: noteData.subject,
      chapter: noteData.chapter,
      class_level: noteData.class_level || "",
      description: noteData.description || "",
      file_url: noteData.file_url || "",
      file_name: noteData.file_name || null,
      file_size: noteData.file_size || 0,
      file_id: noteData.file_id || null,
      storage_key: noteData.storage_key || null,
      visibility: noteData.visibility || "public",
      user_id: noteData.user_id,
      uploader_name: noteData.uploader_name || "Student",
      is_approved: Boolean(noteData.is_approved),
      ai_status: noteData.ai_status || null,
      file_hash: noteData.file_hash || null,
      text_fingerprint: noteData.text_fingerprint || null,
      extracted_summary: noteData.extracted_summary || null,
      detected_subject: noteData.detected_subject || null,
      detected_topic: noteData.detected_topic || null,
      ai_review_reason: noteData.ai_review_reason || null,
      matched_note_id: noteData.matched_note_id || null,
      matched_note_title: noteData.matched_note_title || null,
      similarity_score: noteData.similarity_score ?? null,
      quality_score: noteData.quality_score ?? null,
      ocr_preview: noteData.ocr_preview || null,
      view_count: 0,
      download_count: 0,
      created_at: noteData.created_at || new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to save note.");
  return data.id;
}

export async function getNotesForDuplicateCheck(currentUserId?: string): Promise<NoteItem[]> {
  const byId = new Map<string, NoteItem>();
  try {
    const approved = await getApprovedNotes();
    for (const n of approved) byId.set(n.id, n);
  } catch (err) {
    console.warn("Could not read approved notes for duplicate check:", err);
  }
  if (currentUserId) {
    try {
      const own = await getUserNotes(currentUserId);
      for (const n of own) byId.set(n.id, n);
    } catch (err) {
      console.warn("Could not read own notes for duplicate check:", err);
    }
  }
  return Array.from(byId.values());
}

export async function approveNote(
  noteId: string,
  isApproved = true,
  aiStatus?: NoteAiStatus,
  reviewReason?: string
): Promise<void> {
  const resolvedStatus: NoteAiStatus = aiStatus || (isApproved ? "Approved" : "Rejected");
  const { data, error } = await supabase
    .from("notes")
    .update({
      is_approved: isApproved,
      ai_status: resolvedStatus,
      ...(reviewReason ? { ai_review_reason: reviewReason } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", noteId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  if (isApproved && data) {
    try {
      await awardNoteApprovedPoints(mapNoteRow(data));
    } catch (err) {
      console.warn("Approved note points award skipped:", err);
    }
  }
}

export async function updateNote(noteId: string, updates: Partial<NoteItem>): Promise<void> {
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.subject !== undefined) payload.subject = updates.subject;
  if (updates.chapter !== undefined) payload.chapter = updates.chapter;
  if (updates.class_level !== undefined) payload.class_level = updates.class_level;
  if (updates.description !== undefined) payload.description = updates.description;
  if (updates.file_url !== undefined) payload.file_url = updates.file_url;
  if (updates.file_name !== undefined) payload.file_name = updates.file_name;
  if (updates.is_approved !== undefined) payload.is_approved = updates.is_approved;
  if (updates.ai_status !== undefined) payload.ai_status = updates.ai_status;
  if (updates.visibility !== undefined) payload.visibility = updates.visibility;
  if (updates.views_count !== undefined) payload.view_count = updates.views_count;
  if (updates.downloads_count !== undefined) payload.download_count = updates.downloads_count;

  const { error } = await supabase.from("notes").update(payload).eq("id", noteId);
  if (error) throw new Error(error.message);
}

export async function deleteNote(noteId: string): Promise<void> {
  const { error } = await supabase.from("notes").delete().eq("id", noteId);
  if (error) throw new Error(error.message);
}

/* =========================================================================
   IMPORTANT QUESTIONS STORE
   ========================================================================= */

function mapImportantQuestionRow(row: any): ImportantQuestionItem {
  return {
    id: row.id,
    subject: row.subject,
    class: row.class || "",
    chapter: row.chapter || "",
    question: row.question,
    answer: row.answer || "",
    user_id: row.user_id,
    author_name: row.author_name || "Student",
    is_approved: Boolean(row.is_approved),
    created_at: row.created_at || new Date().toISOString(),
  };
}

export async function getApprovedQuestions(): Promise<ImportantQuestionItem[]> {
  try {
    const { data, error } = await supabase
      .from("important_questions")
      .select("*")
      .eq("is_approved", true)
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map(mapImportantQuestionRow);
  } catch (err) {
    console.error("Error getting questions:", err);
    return [];
  }
}

export async function getAllQuestions(): Promise<ImportantQuestionItem[]> {
  try {
    const { data, error } = await supabase
      .from("important_questions")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map(mapImportantQuestionRow);
  } catch (err) {
    console.error("Error getting all questions:", err);
    return [];
  }
}

export async function addImportantQuestion(data: Omit<ImportantQuestionItem, "id">): Promise<string> {
  const { data: inserted, error } = await supabase
    .from("important_questions")
    .insert({
      user_id: data.user_id,
      subject: data.subject,
      class: data.class || "",
      chapter: data.chapter || "",
      question: data.question,
      answer: data.answer || "",
      author_name: data.author_name || "Student",
      is_approved: Boolean(data.is_approved),
      created_at: data.created_at || new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !inserted) throw new Error(error?.message || "Failed to submit question.");
  return inserted.id;
}

export async function approveImportantQuestion(id: string, isApproved = true): Promise<void> {
  const { error } = await supabase
    .from("important_questions")
    .update({ is_approved: isApproved })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteImportantQuestion(id: string): Promise<void> {
  const { error } = await supabase.from("important_questions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* =========================================================================
   REVIEWS & TESTIMONIALS
   ========================================================================= */

export async function getReviews(): Promise<ReviewItem[]> {
  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      reviewer_name: r.reviewer_name || "Student",
      rating: Number(r.rating),
      message: r.message || "",
      created_at: r.created_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.error("Error getting reviews:", err);
    return [];
  }
}

export async function addReview(data: Omit<ReviewItem, "id">): Promise<string> {
  const { data: inserted, error } = await supabase
    .from("reviews")
    .insert({
      user_id: data.user_id,
      reviewer_name: data.reviewer_name || "Student",
      rating: data.rating,
      message: data.message,
      created_at: data.created_at || new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !inserted) throw new Error(error?.message || "Failed to submit review.");
  return inserted.id;
}

export async function deleteReview(id: string): Promise<void> {
  const { error } = await supabase.from("reviews").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* =========================================================================
   NOTICES & ANNOUNCEMENTS
   ========================================================================= */

export async function getActiveNotices(): Promise<NoticeItem[]> {
  try {
    const { data, error } = await supabase
      .from("notices")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      is_active: Boolean(n.is_active),
      created_at: n.created_at || new Date().toISOString(),
      created_by: n.created_by || "Admin",
    }));
  } catch (err) {
    console.error("Error getting active notices:", err);
    return [];
  }
}

export async function getAllNotices(): Promise<NoticeItem[]> {
  try {
    const { data, error } = await supabase
      .from("notices")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      is_active: Boolean(n.is_active),
      created_at: n.created_at || new Date().toISOString(),
      created_by: n.created_by || "Admin",
    }));
  } catch (err) {
    console.error("Error getting notices:", err);
    return [];
  }
}

export async function addNotice(data: Omit<NoticeItem, "id">): Promise<string> {
  const { data: userRes } = await supabase.auth.getUser();
  const uid = userRes.user?.id || "00000000-0000-0000-0000-000000000000";
  const { data: inserted, error } = await supabase
    .from("notices")
    .insert({
      title: data.title,
      content: data.content,
      is_active: data.is_active,
      created_by: data.created_by || "Admin",
      user_id: uid,
      created_at: data.created_at || new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !inserted) throw new Error(error?.message || "Failed to add notice.");
  return inserted.id;
}

export async function deleteNotice(id: string): Promise<void> {
  const { error } = await supabase.from("notices").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* =========================================================================
   CONTACT MESSAGES
   ========================================================================= */

export async function getContactMessages(): Promise<ContactMessageItem[]> {
  try {
    const { data, error } = await supabase
      .from("contact_messages")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      subject: c.subject,
      message: c.message,
      is_read: Boolean(c.is_read),
      created_at: c.created_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.error("Error getting contact messages:", err);
    return [];
  }
}

export async function addContactMessage(data: Omit<ContactMessageItem, "id">): Promise<string> {
  const id = crypto.randomUUID();
  const { error } = await supabase.from("contact_messages").insert({
    id,
    name: data.name,
    email: data.email,
    subject: data.subject,
    message: data.message,
    is_read: false,
    created_at: data.created_at || new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return id;
}

export async function markContactRead(id: string): Promise<void> {
  const { error } = await supabase
    .from("contact_messages")
    .update({ is_read: true })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteContactMessage(id: string): Promise<void> {
  const { error } = await supabase.from("contact_messages").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* =========================================================================
   FAVORITES
   ========================================================================= */

export async function getUserFavorites(userId: string): Promise<string[]> {
  try {
    const { data, error } = await supabase
      .from("favorites")
      .select("note_id")
      .eq("user_id", userId);
    if (error || !Array.isArray(data)) return [];
    return data.map((f) => f.note_id).filter(Boolean);
  } catch (err) {
    console.error("Error getting favorites:", err);
    return [];
  }
}

export async function toggleFavorite(userId: string, noteId: string): Promise<boolean> {
  const { data: existing } = await supabase
    .from("favorites")
    .select("id")
    .eq("user_id", userId)
    .eq("note_id", noteId)
    .maybeSingle();

  if (existing) {
    await supabase.from("favorites").delete().eq("id", existing.id);
    return false;
  }

  await supabase.from("favorites").insert({
    user_id: userId,
    note_id: noteId,
    created_at: new Date().toISOString(),
  });
  return true;
}

/* =========================================================================
   USER WARNINGS & NOTICES
   ========================================================================= */

export async function getUserWarnings(userId: string): Promise<UserWarningItem[]> {
  try {
    const { data, error } = await supabase
      .from("user_warnings")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((w) => ({
      id: w.id,
      user_id: w.user_id,
      type: w.type === "notice" ? "notice" : "warning",
      message: w.message,
      created_at: w.created_at || new Date().toISOString(),
      created_by: w.created_by || "Admin",
    }));
  } catch (err) {
    console.error("Error getting warnings:", err);
    return [];
  }
}

export async function addWarning(data: Omit<UserWarningItem, "id">): Promise<string> {
  const { data: inserted, error } = await supabase
    .from("user_warnings")
    .insert({
      user_id: data.user_id,
      type: data.type,
      message: data.message,
      created_by: data.created_by || "Admin",
      created_at: data.created_at || new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !inserted) throw new Error(error?.message || "Failed to send warning.");
  return inserted.id;
}

export async function deleteWarning(id: string): Promise<void> {
  const { error } = await supabase.from("user_warnings").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* =========================================================================
   ADMIN NOTIFICATIONS
   ========================================================================= */

export async function getAdminNotifications(): Promise<AdminNotificationItem[]> {
  try {
    const { data, error } = await supabase
      .from("admin_notifications")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((n) => ({
      id: n.id,
      type: (n.type as AdminNotificationItem["type"]) || "message",
      message: n.message,
      user_name: n.user_name || undefined,
      user_id: n.user_id || undefined,
      is_read: Boolean(n.is_read),
      created_at: n.created_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.error("Error getting notifications:", err);
    return [];
  }
}

export async function addAdminNotification(
  data: Omit<AdminNotificationItem, "id" | "is_read" | "created_at"> &
    Partial<Pick<AdminNotificationItem, "is_read" | "created_at">>
): Promise<string> {
  const id = crypto.randomUUID();
  try {
    await supabase.from("admin_notifications").insert({
      id,
      type: data.type,
      message: data.message,
      user_name: data.user_name || null,
      user_id: data.user_id || null,
      is_read: data.is_read ?? false,
      created_at: data.created_at || new Date().toISOString(),
    });
  } catch (err) {
    console.warn("Admin notification insert skipped:", err);
  }
  return id;
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase
    .from("admin_notifications")
    .update({ is_read: true })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/* =========================================================================
   CHAT & MESSAGING
   ========================================================================= */

export async function getChatMessagesBetween(userA: string, userB: string): Promise<ChatMessageItem[]> {
  try {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("*")
      .or(
        `and(sender_id.eq.${userA},receiver_id.eq.${userB}),and(sender_id.eq.${userB},receiver_id.eq.${userA})`
      )
      .order("created_at", { ascending: true });

    if (error || !Array.isArray(data)) return [];
    return data.map((m) => ({
      id: m.id,
      sender_id: m.sender_id,
      receiver_id: m.receiver_id,
      message: m.message,
      image_url: m.image_url ?? null,
      created_at: m.created_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.error("Error getting chat messages:", err);
    return [];
  }
}

export async function sendChatMessage(data: Omit<ChatMessageItem, "id">): Promise<string> {
  const { data: inserted, error } = await supabase
    .from("chat_messages")
    .insert({
      sender_id: data.sender_id,
      receiver_id: data.receiver_id,
      message: data.message,
      image_url: data.image_url ?? null,
      created_at: data.created_at || new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !inserted) throw new Error(error?.message || "Failed to send message.");
  return inserted.id;
}

export async function getChatRequestsForUser(userId: string): Promise<ChatRequestItem[]> {
  try {
    const { data, error } = await supabase
      .from("chat_requests")
      .select("*")
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order("created_at", { ascending: false });

    if (error || !Array.isArray(data)) return [];
    return data.map((r) => ({
      id: r.id,
      sender_id: r.sender_id,
      receiver_id: r.receiver_id,
      status: (r.status as ChatRequestItem["status"]) || "pending",
      created_at: r.created_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.error("Error getting chat requests:", err);
    return [];
  }
}

export async function sendChatRequest(senderId: string, receiverId: string): Promise<string> {
  const { data: inserted, error } = await supabase
    .from("chat_requests")
    .insert({
      sender_id: senderId,
      receiver_id: receiverId,
      status: "pending",
      created_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !inserted) throw new Error(error?.message || "Failed to send chat request.");
  return inserted.id;
}

export async function updateChatRequestStatus(
  id: string,
  status: "accepted" | "rejected"
): Promise<void> {
  const { error } = await supabase
    .from("chat_requests")
    .update({ status })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/* =========================================================================
   PUBLIC QUESTIONS & ANSWERS (COMMUNITY BOARD)
   ========================================================================= */

export async function getPublicQuestions(): Promise<PublicQuestionItem[]> {
  try {
    const { data, error } = await supabase
      .from("public_questions")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((q) => ({
      id: q.id,
      user_id: q.user_id || "",
      question: q.question,
      author_name: q.name,
      created_at: q.created_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.error("Error getting public questions:", err);
    return [];
  }
}

export async function addPublicQuestion(data: Omit<PublicQuestionItem, "id">): Promise<string> {
  const id = crypto.randomUUID();
  const isUuid = /^[0-9a-f-]{36}$/i.test(data.user_id || "");
  const { error } = await supabase.from("public_questions").insert({
    id,
    name: data.author_name || "Anonymous",
    question: data.question,
    user_id: isUuid ? data.user_id : null,
    created_at: data.created_at || new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return id;
}

export async function getPublicAnswers(questionId?: string): Promise<PublicAnswerItem[]> {
  try {
    let q = supabase.from("public_answers").select("*").order("created_at", { ascending: true });
    if (questionId) {
      q = q.eq("question_id", questionId);
    }
    const { data, error } = await q;
    if (error || !Array.isArray(data)) return [];
    return data.map((a) => ({
      id: a.id,
      question_id: a.question_id,
      user_id: a.user_id || "",
      author_name: a.name,
      answer: a.answer,
      created_at: a.created_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.error("Error getting public answers:", err);
    return [];
  }
}

export async function addPublicAnswer(data: Omit<PublicAnswerItem, "id">): Promise<string> {
  const id = crypto.randomUUID();
  const isUuid = /^[0-9a-f-]{36}$/i.test(data.user_id || "");
  const { error } = await supabase.from("public_answers").insert({
    id,
    question_id: data.question_id,
    name: data.author_name || "Student",
    answer: data.answer,
    user_id: isUuid ? data.user_id : null,
    created_at: data.created_at || new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return id;
}

/* =========================================================================
   SITE SETTINGS & FOUNDER INFO
   ========================================================================= */

export async function getSiteSettings(): Promise<SiteSettingsItem> {
  const currentYear = String(new Date().getFullYear());
  const defaults: SiteSettingsItem = {
    website_name: "StudySpark",
    copyright_year: currentYear,
    copyright_text: "All rights reserved.",
    points_config: DEFAULT_POINTS_CONFIG,
    founder_name: "Mohamad Osiullah",
    founder_photo_url: null,
    founder_institution: "Class 12 — NSS (NIST), Lainchaur",
    founder_class: "Class 12",
    founder_address: "Kathmandu, Nepal",
    founder_email: "mdasiullah195@gmail.com",
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      return {
        ...defaults,
        id: data.id,
        website_name: data.website_name || defaults.website_name,
        copyright_year: data.copyright_year || defaults.copyright_year,
        copyright_text: data.copyright_text || defaults.copyright_text,
        points_config: normalizePointsConfig(data.points_config as Partial<PointsConfig>),
        certified_annual_awards:
          (data.certified_annual_awards as unknown as Record<string, AnnualAwardItem>) || undefined,
        founder_name: data.founder_name || defaults.founder_name,
        founder_photo_url: data.founder_photo_url ?? null,
        founder_institution: data.founder_institution || defaults.founder_institution,
        founder_class: data.founder_class || defaults.founder_class,
        founder_address: data.founder_address || defaults.founder_address,
        founder_email: data.founder_email || defaults.founder_email,
        updated_at: data.updated_at || defaults.updated_at,
      };
    }
  } catch (err) {
    console.warn("Using default site settings fallback:", err);
  }

  return defaults;
}

export async function updateSiteSettings(settings: Partial<SiteSettingsItem>): Promise<void> {
  const existing = await getSiteSettings();
  const payload = {
    website_name: settings.website_name ?? existing.website_name ?? "StudySpark",
    copyright_year: settings.copyright_year ?? existing.copyright_year ?? String(new Date().getFullYear()),
    copyright_text: settings.copyright_text ?? existing.copyright_text ?? "All rights reserved.",
    points_config: normalizePointsConfig(settings.points_config ?? existing.points_config) as any,
    certified_annual_awards:
      (settings.certified_annual_awards ?? existing.certified_annual_awards ?? {}) as any,
    founder_name: settings.founder_name ?? existing.founder_name,
    founder_photo_url:
      settings.founder_photo_url !== undefined
        ? settings.founder_photo_url
        : existing.founder_photo_url,
    founder_institution: settings.founder_institution ?? existing.founder_institution,
    founder_class: settings.founder_class ?? existing.founder_class,
    founder_address: settings.founder_address ?? existing.founder_address,
    founder_email: settings.founder_email ?? existing.founder_email,
    updated_at: new Date().toISOString(),
  };

  if (existing.id) {
    const { error } = await supabase
      .from("site_settings")
      .update(payload)
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("site_settings").insert(payload);
    if (error) throw new Error(error.message);
  }
}

/* =========================================================================
   REWARDS, POINTS LEDGER, REFERRALS, DOWNLOADS & ANNUAL AWARDS
   ========================================================================= */

export async function getAllPointTransactions(): Promise<PointTransactionItem[]> {
  try {
    const { data, error } = await supabase
      .from("point_transactions")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((t) => ({
      id: t.id,
      user_id: t.user_id,
      action_type: t.action_type as PointTransactionItem["action_type"],
      points: Number(t.points),
      description: t.description || "",
      reference_id: t.reference_id || undefined,
      related_user_id: t.related_user_id || undefined,
      created_at: t.created_at,
    }));
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.error("Error getting point transactions:", err);
    }
    return [];
  }
}

export async function getUserPointTransactions(userId: string): Promise<PointTransactionItem[]> {
  try {
    const { data, error } = await supabase
      .from("point_transactions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((t) => ({
      id: t.id,
      user_id: t.user_id,
      action_type: t.action_type as PointTransactionItem["action_type"],
      points: Number(t.points),
      description: t.description || "",
      reference_id: t.reference_id || undefined,
      related_user_id: t.related_user_id || undefined,
      created_at: t.created_at,
    }));
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.error("Error getting user point transactions:", err);
    }
    return [];
  }
}

export async function getAllReferrals(): Promise<ReferralRecordItem[]> {
  try {
    const { data, error } = await supabase
      .from("referrals")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((r) => ({
      id: r.id,
      referrer_id: r.referrer_id,
      referred_id: r.referred_id,
      referred_name: r.referred_name || undefined,
      referred_email: r.referred_email || undefined,
      referral_code: r.referral_code,
      points_awarded: Number(r.points_awarded),
      status: "completed",
      created_at: r.created_at,
    }));
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.error("Error getting referrals:", err);
    }
    return [];
  }
}

export async function getUserReferrals(userId: string): Promise<ReferralRecordItem[]> {
  try {
    const { data, error } = await supabase
      .from("referrals")
      .select("*")
      .eq("referrer_id", userId)
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((r) => ({
      id: r.id,
      referrer_id: r.referrer_id,
      referred_id: r.referred_id,
      referred_name: r.referred_name || undefined,
      referred_email: r.referred_email || undefined,
      referral_code: r.referral_code,
      points_awarded: Number(r.points_awarded),
      status: "completed",
      created_at: r.created_at,
    }));
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.error("Error getting user referrals:", err);
    }
    return [];
  }
}

export async function awardRegistrationPoints(userId: string): Promise<boolean> {
  if (!userId) return false;
  try {
    const txId = `reg_${userId}`;
    const { data: existing } = await supabase
      .from("point_transactions")
      .select("id")
      .eq("id", txId)
      .maybeSingle();
    if (existing) return false;

    const settings = await getSiteSettings();
    const pts = normalizePointsConfig(settings.points_config).registration_points;
    if (pts <= 0) return false;

    const { error } = await supabase.from("point_transactions").insert({
      id: txId,
      user_id: userId,
      action_type: "registration",
      points: pts,
      description: "Welcome bonus for registering on StudySpark",
      reference_id: userId,
      created_at: new Date().toISOString(),
    });
    if (error) return false;

    await supabase.rpc("add_user_points", {
      _target_user_id: userId,
      _points: pts,
      _increment_referrals: false,
    });
    return true;
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.warn("Registration point award skipped:", err);
    }
    return false;
  }
}

export async function findReferrerByCodeOrUid(codeOrUid: string): Promise<UserProfile | null> {
  const normalized = codeOrUid.trim();
  if (!normalized) return null;

  try {
    const upper = normalized.toUpperCase();
    const { data: byCode } = await supabase
      .from("profiles")
      .select("*")
      .eq("referral_code", upper)
      .maybeSingle();
    if (byCode) return mapProfileRow(byCode);

    const { data: bySsid } = await supabase
      .from("profiles")
      .select("*")
      .eq("ssid", upper)
      .maybeSingle();
    if (bySsid) return mapProfileRow(bySsid);

    if (/^[0-9a-f-]{36}$/i.test(normalized)) {
      const byUid = await getUserProfile(normalized);
      if (byUid) return byUid;
    }
  } catch (err) {
    console.warn("Referral lookup error:", err);
  }
  return null;
}

export async function processReferralSignup(params: {
  newUserId: string;
  newUserName?: string;
  newUserEmail?: string;
  referralCodeOrUid: string;
}): Promise<boolean> {
  const { newUserId, newUserName, newUserEmail, referralCodeOrUid } = params;
  const cleaned = referralCodeOrUid.trim();
  if (!newUserId || !cleaned) return false;

  try {
    const { data: existingRef } = await supabase
      .from("referrals")
      .select("id")
      .eq("referred_id", newUserId)
      .maybeSingle();
    if (existingRef) return false;

    const referrer = await findReferrerByCodeOrUid(cleaned);
    if (!referrer) return false;

    const referrerId = referrer.user_id || referrer.id || "";
    if (!referrerId || referrerId === newUserId) return false;
    if (
      newUserEmail &&
      referrer.email &&
      referrer.email.toLowerCase().trim() === newUserEmail.toLowerCase().trim()
    ) {
      return false;
    }

    const settings = await getSiteSettings();
    const pts = normalizePointsConfig(settings.points_config).referral_points;
    const now = new Date().toISOString();

    const { error: refError } = await supabase.from("referrals").insert({
      id: newUserId,
      referrer_id: referrerId,
      referred_id: newUserId,
      referred_name: newUserName || "New Student",
      referred_email: newUserEmail || "",
      referral_code: referrer.referral_code || cleaned.toUpperCase(),
      points_awarded: pts,
      status: "completed",
      created_at: now,
    });
    if (refError) return false;

    await supabase
      .from("profiles")
      .update({ referred_by: referrerId })
      .eq("user_id", newUserId);

    if (pts > 0) {
      const txId = `ref_${newUserId}`;
      const { data: existingTx } = await supabase
        .from("point_transactions")
        .select("id")
        .eq("id", txId)
        .maybeSingle();
      if (!existingTx) {
        await supabase.from("point_transactions").insert({
          id: txId,
          user_id: referrerId,
          action_type: "referral",
          points: pts,
          description: `Successful referral: ${newUserName || "New student"} joined StudySpark`,
          reference_id: newUserId,
          related_user_id: newUserId,
          created_at: now,
        });
        await supabase.rpc("add_user_points", {
          _target_user_id: referrerId,
          _points: pts,
          _increment_referrals: true,
        });
      }
    }

    return true;
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.warn("Referral processing skipped:", err);
    }
    return false;
  }
}

export async function awardNoteApprovedPoints(note: NoteItem): Promise<boolean> {
  if (!note?.id || !note?.user_id) return false;
  if (!note.is_approved && note.ai_status !== "Approved") return false;

  try {
    const txId = `note_${note.id}`;
    const { data: existing } = await supabase
      .from("point_transactions")
      .select("id")
      .eq("id", txId)
      .maybeSingle();
    if (existing) return false;

    const settings = await getSiteSettings();
    const pts = normalizePointsConfig(settings.points_config).note_upload_points;
    if (pts <= 0) return false;

    const { error } = await supabase.from("point_transactions").insert({
      id: txId,
      user_id: note.user_id,
      action_type: "note_upload",
      points: pts,
      description: `Approved note uploaded: ${note.title}`,
      reference_id: note.id,
      created_at: new Date().toISOString(),
    });
    if (error) return false;

    await supabase.rpc("add_user_points", {
      _target_user_id: note.user_id,
      _points: pts,
      _increment_referrals: false,
    });
    return true;
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.warn("Note approval point award skipped:", err);
    }
    return false;
  }
}

export async function recordNoteDownload(note: NoteItem, downloaderUid?: string): Promise<void> {
  if (!note?.id || !downloaderUid) return;
  try {
    const dlId = `${note.id}_${downloaderUid}`;
    const isSelfDownload = note.user_id === downloaderUid;
    if (isSelfDownload) return;

    const { data: existingDl } = await supabase
      .from("note_downloads")
      .select("id")
      .eq("id", dlId)
      .maybeSingle();
    if (existingDl) return;

    const settings = await getSiteSettings();
    const pts = normalizePointsConfig(settings.points_config).note_download_points;
    const now = new Date().toISOString();

    const { error: dlErr } = await supabase.from("note_downloads").insert({
      id: dlId,
      note_id: note.id,
      downloader_id: downloaderUid,
      uploader_id: note.user_id,
      points_awarded: pts,
      created_at: now,
    });
    if (dlErr) return;

    await supabase.rpc("increment_note_download_count", { p_note_id: note.id });

    if (pts > 0 && note.user_id) {
      const txId = `dl_${note.id}_${downloaderUid}`;
      const { data: existingTx } = await supabase
        .from("point_transactions")
        .select("id")
        .eq("id", txId)
        .maybeSingle();
      if (!existingTx) {
        await supabase.from("point_transactions").insert({
          id: txId,
          user_id: note.user_id,
          action_type: "note_download",
          points: pts,
          description: `Note downloaded by a student: ${note.title}`,
          reference_id: note.id,
          related_user_id: downloaderUid,
          created_at: now,
        });
        await supabase.rpc("add_user_points", {
          _target_user_id: note.user_id,
          _points: pts,
          _increment_referrals: false,
        });
      }
    }
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.warn("Download tracking skipped:", err);
    }
  }
}

export async function incrementNoteView(noteId: string): Promise<void> {
  if (!noteId) return;
  try {
    await supabase.rpc("increment_note_view_count", { p_note_id: noteId });
  } catch {
    // Non-blocking best effort
  }
}

export async function getAnnualAwards(): Promise<AnnualAwardItem[]> {
  try {
    const { data, error } = await supabase
      .from("annual_awards")
      .select("*")
      .order("year", { ascending: false });
    if (error || !Array.isArray(data)) return [];
    return data.map((a) => ({
      id: a.id,
      year: Number(a.year),
      user_id: a.user_id,
      full_name: a.full_name,
      ssid: a.ssid || undefined,
      avatar_url: a.avatar_url ?? null,
      total_points: Number(a.total_points),
      notes_uploaded: Number(a.notes_uploaded),
      downloads_received: Number(a.downloads_received),
      referrals_count: Number(a.referrals_count),
      badge_title: a.badge_title,
      published_at: a.published_at,
      is_auto_calculated: Boolean(a.is_auto_calculated),
    }));
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.error("Error getting annual awards:", err);
    }
    return [];
  }
}

export async function upsertAnnualAward(award: AnnualAwardItem): Promise<void> {
  const docId = String(award.year);
  const payload = {
    id: docId,
    year: Number(award.year),
    user_id: award.user_id,
    full_name: award.full_name,
    ssid: award.ssid || null,
    avatar_url: award.avatar_url ?? null,
    total_points: Number(award.total_points || 0),
    notes_uploaded: Number(award.notes_uploaded || 0),
    downloads_received: Number(award.downloads_received || 0),
    referrals_count: Number(award.referrals_count || 0),
    badge_title: award.badge_title,
    published_at: award.published_at || new Date().toISOString(),
    is_auto_calculated: Boolean(award.is_auto_calculated),
  };

  const { error } = await supabase
    .from("annual_awards")
    .upsert(payload, { onConflict: "year" });

  if (error) {
    // Fallback mirror in site_settings
    const settings = await getSiteSettings();
    await updateSiteSettings({
      certified_annual_awards: {
        ...(settings.certified_annual_awards || {}),
        [docId]: { ...award, id: docId, published_at: payload.published_at },
      },
    });
  }
}

export async function getLeaderboardDataset(): Promise<{
  users: UserProfile[];
  notes: NoteItem[];
  transactions: PointTransactionItem[];
  referrals: ReferralRecordItem[];
  annualAwards: AnnualAwardItem[];
  pointsConfig: PointsConfig;
}> {
  const [users, notes, transactions, referrals, annualAwards, siteSettings] = await Promise.all([
    getAllUsers(),
    getApprovedNotes(),
    getAllPointTransactions(),
    getAllReferrals(),
    getAnnualAwards(),
    getSiteSettings(),
  ]);

  const awardMap = new Map<number, AnnualAwardItem>();
  if (siteSettings.certified_annual_awards) {
    for (const item of Object.values(siteSettings.certified_annual_awards)) {
      if (item && Number(item.year)) {
        awardMap.set(Number(item.year), item);
      }
    }
  }
  for (const item of annualAwards) {
    if (item && Number(item.year)) {
      awardMap.set(Number(item.year), item);
    }
  }

  const mergedAwards = Array.from(awardMap.values()).sort(
    (a, b) => Number(b.year) - Number(a.year)
  );

  return {
    users,
    notes,
    transactions,
    referrals,
    annualAwards: mergedAwards,
    pointsConfig: normalizePointsConfig(siteSettings.points_config),
  };
}

/* =========================================================================
   INITIAL DATA SEEDING (Admin-only safe check)
   ========================================================================= */

export async function seedInitialDataIfEmpty(isAdmin = false): Promise<void> {
  if (!isAdmin) return;
  try {
    const { data: qData } = await supabase.from("important_questions").select("id").limit(1);
    if (!qData || qData.length === 0) {
      const { data: userRes } = await supabase.auth.getUser();
      const adminUid = userRes.user?.id;
      if (adminUid) {
        const sampleQuestions: Omit<ImportantQuestionItem, "id">[] = [
          {
            subject: "Physics",
            class: "11",
            chapter: "Work, Energy and Power",
            question:
              "State and prove the principle of conservation of mechanical energy for a freely falling body.",
            answer:
              "In an isolated conservative system, total mechanical energy (K.E. + P.E.) remains constant throughout motion (mgh).",
            user_id: adminUid,
            author_name: "Mohamad Osiullah (Admin)",
            is_approved: true,
            created_at: new Date().toISOString(),
          },
          {
            subject: "Chemistry",
            class: "11",
            chapter: "Periodic Table & Chemical Bonding",
            question:
              "Explain why the first ionization energy of Nitrogen is greater than that of Oxygen.",
            answer:
              "Nitrogen (1s² 2s² 2p³) has a half-filled 2p subshell with extra exchange energy stability compared to Oxygen (1s² 2s² 2p⁴).",
            user_id: adminUid,
            author_name: "Mohamad Osiullah (Admin)",
            is_approved: true,
            created_at: new Date().toISOString(),
          },
        ];
        for (const q of sampleQuestions) {
          await addImportantQuestion(q);
        }
      }
    }

    await getSiteSettings();
  } catch (err) {
    console.warn("Initial seeding check completed with note:", err);
  }
}
