import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  increment
} from "firebase/firestore";
import { db, ADMIN_EMAILS } from "./config";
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
  type ReferralRecordItem,
  type AnnualAwardItem,
  type NoteAiStatus,
} from "./types";
import {
  generateNextSsidFromList,
  generateReferralCode,
  normalizePointsConfig,
} from "@/utils/rewards";

// Helper to convert Firestore timestamp or string to ISO string
export const formatDate = (ts: any): string => {
  if (!ts) return new Date().toISOString();
  if (typeof ts === "string") return ts;
  if (ts.toDate && typeof ts.toDate === "function") return ts.toDate().toISOString();
  if (ts.seconds) return new Date(ts.seconds * 1000).toISOString();
  return new Date().toISOString();
};

/* =========================================================================
   USER PROFILES & ROLES
   ========================================================================= */

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  try {
    const userDoc = await getDoc(doc(db, "users", userId));
    if (userDoc.exists()) {
      return { id: userDoc.id, ...userDoc.data() } as UserProfile;
    }
    return null;
  } catch (err) {
    console.error("Error fetching user profile:", err);
    return null;
  }
}

export async function generateNextUniqueSsid(): Promise<string> {
  try {
    const snap = await getDocs(collection(db, "users"));
    const ssids: Array<string | undefined> = [];
    snap.forEach((d) => {
      const data = d.data() as UserProfile;
      if (data.ssid) ssids.push(data.ssid);
    });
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
  const isAdmin = data.email ? ADMIN_EMAILS.includes(data.email.toLowerCase()) : false;
  const role = isAdmin ? "admin" : (data.role || "student");

  const existing = await getUserProfile(userId);
  let matchedByEmail: UserProfile | null = null;
  if (!existing && data.email) {
    try {
      const emailSnap = await getDocs(
        query(collection(db, "users"), where("email", "==", data.email.trim()))
      );
      if (!emailSnap.empty) {
        const d = emailSnap.docs[0];
        matchedByEmail = { id: d.id, ...d.data() } as UserProfile;
      }
    } catch {
      // ignore fallback lookup failure
    }
  }
  const source = existing || matchedByEmail;
  const now = new Date().toISOString();

  // Preserve immutable SSID or assign next unique sequential SS-XXXXXX
  let resolvedSsid = source?.ssid || data.ssid;
  if (!resolvedSsid) {
    resolvedSsid = await generateNextUniqueSsid();
  }

  const resolvedName =
    data.full_name || source?.full_name || data.email?.split("@")[0] || "Student";
  const resolvedReferralCode =
    source?.referral_code || data.referral_code || generateReferralCode(userId, resolvedName);

  const profileData: UserProfile = {
    user_id: userId,
    ssid: resolvedSsid,
    referral_code: resolvedReferralCode,
    ...(source?.referred_by !== undefined
      ? { referred_by: source.referred_by }
      : data.referred_by !== undefined
      ? { referred_by: data.referred_by }
      : {}),
    email: data.email || source?.email || "",
    full_name: resolvedName,
    role: (isAdmin ? "admin" : (source?.role || role)) as "admin" | "student",
    avatar_url: data.avatar_url ?? source?.avatar_url ?? null,
    is_blocked: source?.is_blocked ?? false,
    phone: data.phone ?? source?.phone ?? "",
    grade: data.grade ?? source?.grade ?? "",
    favorite_subject: data.favorite_subject ?? source?.favorite_subject ?? "",
    bio: data.bio ?? source?.bio ?? "",
    created_at: source?.created_at || now,
    updated_at: now
  };

  if (existing) {
    // Only update mutable profile fields (never overwrite immutable ssid / referral_code / role / referred_by from client edits)
    const mutableUpdates: Record<string, unknown> = {
      email: profileData.email,
      full_name: profileData.full_name,
      avatar_url: profileData.avatar_url,
      phone: profileData.phone,
      grade: profileData.grade,
      favorite_subject: profileData.favorite_subject,
      bio: profileData.bio,
      updated_at: now,
    };
    if (!existing.ssid && resolvedSsid) mutableUpdates.ssid = resolvedSsid;
    if (!existing.referral_code && resolvedReferralCode) {
      mutableUpdates.referral_code = resolvedReferralCode;
    }
    await updateDoc(doc(db, "users", userId), mutableUpdates);
    return { ...existing, ...mutableUpdates, id: userId } as UserProfile;
  }

  await setDoc(doc(db, "users", userId), profileData, { merge: true });
  return { id: userId, ...profileData };
}

export async function getAllUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, "users"));
    const snap = await getDocs(q);
    const rawUsers: UserProfile[] = [];
    snap.forEach((d) => {
      rawUsers.push({ id: d.id, ...d.data() } as UserProfile);
    });

    // Deduplicate by lowercase email so migrated backup docs and Firebase Auth UID docs merge cleanly
    const byEmail = new Map<string, UserProfile>();
    const isUuid = (id?: string) => !!id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    for (const u of rawUsers) {
      const key = (u.email || u.id || "").toLowerCase().trim();
      const prev = byEmail.get(key);
      if (!prev) {
        byEmail.set(key, u);
      } else {
        const prevIsBackupUuid = isUuid(prev.id);
        const currIsBackupUuid = isUuid(u.id);
        const primary = prevIsBackupUuid && !currIsBackupUuid ? u : prev;
        const secondary = primary === u ? prev : u;
        byEmail.set(key, {
          ...secondary,
          ...primary,
          ssid: primary.ssid || secondary.ssid,
          avatar_url: primary.avatar_url || secondary.avatar_url || null,
          role: primary.role === "admin" || secondary.role === "admin" ? "admin" : primary.role,
          is_blocked: primary.is_blocked ?? secondary.is_blocked ?? false,
        });
      }
    }

    return Array.from(byEmail.values()).sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
  } catch (err) {
    console.error("Error getting users:", err);
    return [];
  }
}

export async function toggleBlockUser(userId: string, blocked: boolean): Promise<void> {
  await updateDoc(doc(db, "users", userId), { is_blocked: blocked, updated_at: new Date().toISOString() });
}

export async function deleteUserRecord(userId: string): Promise<void> {
  await deleteDoc(doc(db, "users", userId));
}

/* =========================================================================
   SUBJECT NOTES STORE
   ========================================================================= */

export async function getApprovedNotes(subjectName?: string): Promise<NoteItem[]> {
  try {
    const q = query(
      collection(db, "notes"),
      where("is_approved", "==", true)
    );
    const snap = await getDocs(q);
    let notes: NoteItem[] = [];
    snap.forEach((d) => {
      notes.push({ id: d.id, ...d.data() } as NoteItem);
    });

    if (subjectName && subjectName !== "All") {
      const targetSub = subjectName.toLowerCase().trim();
      if (subjectName === "Other") {
        const known = ["physics", "computer science", "computer", "english", "mathematics", "math", "chemistry", "nepali", "biology", "botany", "zoology", "chemistry lab", "physics lab"];
        notes = notes.filter((n) => !known.includes((n.subject || "").toLowerCase().trim()));
      } else {
        notes = notes.filter((n) => {
          const sub = (n.subject || "").toLowerCase().trim();
          return sub === targetSub || sub.includes(targetSub) || targetSub.includes(sub);
        });
      }
    }

    // Sort by chapter or created_at
    return notes.sort((a, b) => (a.chapter || "").localeCompare(b.chapter || "") || (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
  } catch (err) {
    console.error("Error getting approved notes:", err);
    return [];
  }
}

export async function cleanDummyNotes(): Promise<number> {
  try {
    const snap = await getDocs(collection(db, "notes"));
    let deletedCount = 0;
    for (const d of snap.docs) {
      const data = d.data();
      if (
        data.user_id === "admin-seed" ||
        data.file_url?.includes("dummy.pdf") ||
        data.file_url?.includes("w3.org")
      ) {
        await deleteDoc(d.ref);
        deletedCount++;
      }
    }
    return deletedCount;
  } catch (err) {
    console.warn("Could not clean dummy notes:", err);
    return 0;
  }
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
    const snap = await getDocs(collection(db, "notes"));
    const notes: NoteItem[] = [];
    snap.forEach((d) => {
      notes.push({ id: d.id, ...d.data() } as NoteItem);
    });
    return notes.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting all notes:", err);
    return [];
  }
}

export async function getUserNotes(userId: string): Promise<NoteItem[]> {
  try {
    const q = query(collection(db, "notes"), where("user_id", "==", userId));
    const snap = await getDocs(q);
    const notes: NoteItem[] = [];
    snap.forEach((d) => {
      notes.push({ id: d.id, ...d.data() } as NoteItem);
    });
    return notes.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting user notes:", err);
    return [];
  }
}

export async function addNote(noteData: Omit<NoteItem, "id">): Promise<string> {
  const docRef = await addDoc(collection(db, "notes"), {
    ...noteData,
    created_at: noteData.created_at || new Date().toISOString(),
    views_count: 0,
    downloads_count: 0
  });
  return docRef.id;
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
  await updateDoc(doc(db, "notes", noteId), {
    is_approved: isApproved,
    ai_status: resolvedStatus,
    ...(reviewReason ? { ai_review_reason: reviewReason } : {}),
    updated_at: new Date().toISOString(),
  });

  if (isApproved) {
    try {
      const snap = await getDoc(doc(db, "notes", noteId));
      if (snap.exists()) {
        const note = { id: snap.id, ...snap.data() } as NoteItem;
        await awardNoteApprovedPoints(note);
      }
    } catch (err) {
      console.warn("Approved note points award skipped:", err);
    }
  }
}

export async function updateNote(noteId: string, updates: Partial<NoteItem>): Promise<void> {
  await updateDoc(doc(db, "notes", noteId), {
    ...updates,
    updated_at: new Date().toISOString()
  });
}

export async function deleteNote(noteId: string): Promise<void> {
  await deleteDoc(doc(db, "notes", noteId));
}

/* =========================================================================
   IMPORTANT QUESTIONS STORE
   ========================================================================= */

export async function getApprovedQuestions(): Promise<ImportantQuestionItem[]> {
  try {
    const q = query(
      collection(db, "important_questions"),
      where("is_approved", "==", true)
    );
    const snap = await getDocs(q);
    const list: ImportantQuestionItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ImportantQuestionItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting questions:", err);
    return [];
  }
}

export async function getAllQuestions(): Promise<ImportantQuestionItem[]> {
  try {
    const snap = await getDocs(collection(db, "important_questions"));
    const list: ImportantQuestionItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ImportantQuestionItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting all questions:", err);
    return [];
  }
}

export async function addImportantQuestion(data: Omit<ImportantQuestionItem, "id">): Promise<string> {
  const docRef = await addDoc(collection(db, "important_questions"), {
    ...data,
    created_at: data.created_at || new Date().toISOString()
  });
  return docRef.id;
}

export async function approveImportantQuestion(id: string, isApproved = true): Promise<void> {
  await updateDoc(doc(db, "important_questions", id), { is_approved: isApproved });
}

export async function deleteImportantQuestion(id: string): Promise<void> {
  await deleteDoc(doc(db, "important_questions", id));
}

/* =========================================================================
   REVIEWS & TESTIMONIALS
   ========================================================================= */

export async function getReviews(): Promise<ReviewItem[]> {
  try {
    const snap = await getDocs(collection(db, "reviews"));
    const list: ReviewItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ReviewItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting reviews:", err);
    return [];
  }
}

export async function addReview(data: Omit<ReviewItem, "id">): Promise<string> {
  const docRef = await addDoc(collection(db, "reviews"), {
    ...data,
    created_at: data.created_at || new Date().toISOString()
  });
  return docRef.id;
}

export async function deleteReview(id: string): Promise<void> {
  await deleteDoc(doc(db, "reviews", id));
}

/* =========================================================================
   NOTICES & ANNOUNCEMENTS
   ========================================================================= */

export async function getActiveNotices(): Promise<NoticeItem[]> {
  try {
    const q = query(
      collection(db, "notices"),
      where("is_active", "==", true)
    );
    const snap = await getDocs(q);
    const list: NoticeItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as NoticeItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting active notices:", err);
    return [];
  }
}

export async function getAllNotices(): Promise<NoticeItem[]> {
  try {
    const snap = await getDocs(collection(db, "notices"));
    const list: NoticeItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as NoticeItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting notices:", err);
    return [];
  }
}

export async function addNotice(data: Omit<NoticeItem, "id">): Promise<string> {
  const docRef = await addDoc(collection(db, "notices"), {
    ...data,
    created_at: data.created_at || new Date().toISOString()
  });
  return docRef.id;
}

export async function deleteNotice(id: string): Promise<void> {
  await deleteDoc(doc(db, "notices", id));
}

/* =========================================================================
   CONTACT MESSAGES
   ========================================================================= */

export async function getContactMessages(): Promise<ContactMessageItem[]> {
  try {
    const snap = await getDocs(collection(db, "contact_messages"));
    const list: ContactMessageItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ContactMessageItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting contact messages:", err);
    return [];
  }
}

export async function addContactMessage(data: Omit<ContactMessageItem, "id">): Promise<string> {
  const docRef = await addDoc(collection(db, "contact_messages"), {
    ...data,
    is_read: false,
    created_at: data.created_at || new Date().toISOString()
  });
  return docRef.id;
}

export async function markContactRead(id: string): Promise<void> {
  await updateDoc(doc(db, "contact_messages", id), { is_read: true });
}

export async function deleteContactMessage(id: string): Promise<void> {
  await deleteDoc(doc(db, "contact_messages", id));
}

/* =========================================================================
   FAVORITES
   ========================================================================= */

export async function getUserFavorites(userId: string): Promise<string[]> {
  try {
    const q = query(collection(db, "favorites"), where("user_id", "==", userId));
    const snap = await getDocs(q);
    const list: string[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (data.note_id) list.push(data.note_id);
    });
    return list;
  } catch (err) {
    console.error("Error getting favorites:", err);
    return [];
  }
}

export async function toggleFavorite(userId: string, noteId: string): Promise<boolean> {
  const favDocId = `${userId}_${noteId}`;
  const favRef = doc(db, "favorites", favDocId);
  const snap = await getDoc(favRef);
  if (snap.exists()) {
    await deleteDoc(favRef);
    return false; // Removed
  } else {
    await setDoc(favRef, {
      user_id: userId,
      note_id: noteId,
      created_at: new Date().toISOString()
    });
    return true; // Added
  }
}

/* =========================================================================
   USER WARNINGS & NOTICES
   ========================================================================= */

export async function getUserWarnings(userId: string): Promise<UserWarningItem[]> {
  try {
    const q = query(collection(db, "user_warnings"), where("user_id", "==", userId));
    const snap = await getDocs(q);
    const list: UserWarningItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as UserWarningItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting warnings:", err);
    return [];
  }
}

export async function addWarning(data: Omit<UserWarningItem, "id">): Promise<string> {
  const docRef = await addDoc(collection(db, "user_warnings"), {
    ...data,
    created_at: data.created_at || new Date().toISOString()
  });
  return docRef.id;
}

export async function deleteWarning(id: string): Promise<void> {
  await deleteDoc(doc(db, "user_warnings", id));
}

/* =========================================================================
   ADMIN NOTIFICATIONS
   ========================================================================= */

export async function getAdminNotifications(): Promise<AdminNotificationItem[]> {
  try {
    const snap = await getDocs(collection(db, "admin_notifications"));
    const list: AdminNotificationItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as AdminNotificationItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting notifications:", err);
    return [];
  }
}

export async function addAdminNotification(data: Omit<AdminNotificationItem, "id" | "is_read" | "created_at"> & Partial<Pick<AdminNotificationItem, "is_read" | "created_at">>): Promise<string> {
  const docRef = await addDoc(collection(db, "admin_notifications"), {
    ...data,
    is_read: false,
    created_at: data.created_at || new Date().toISOString()
  });
  return docRef.id;
}

export async function markNotificationRead(id: string): Promise<void> {
  await updateDoc(doc(db, "admin_notifications", id), { is_read: true });
}

/* =========================================================================
   CHAT & MESSAGING
   ========================================================================= */

export async function getChatMessagesBetween(userA: string, userB: string): Promise<ChatMessageItem[]> {
  try {
    const [sentSnap, receivedSnap] = await Promise.all([
      getDocs(query(collection(db, "chat_messages"), where("sender_id", "==", userA))),
      getDocs(query(collection(db, "chat_messages"), where("receiver_id", "==", userA))),
    ]);

    const byId = new Map<string, ChatMessageItem>();
    const addIfMatch = (d: any) => {
      const data = d.data() as ChatMessageItem;
      if (
        (data.sender_id === userA && data.receiver_id === userB) ||
        (data.sender_id === userB && data.receiver_id === userA)
      ) {
        byId.set(d.id, { id: d.id, ...data });
      }
    };

    sentSnap.forEach(addIfMatch);
    receivedSnap.forEach(addIfMatch);

    return Array.from(byId.values()).sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  } catch (err) {
    console.error("Error getting chat messages:", err);
    return [];
  }
}

export async function sendChatMessage(data: Omit<ChatMessageItem, "id">): Promise<string> {
  const docRef = await addDoc(collection(db, "chat_messages"), {
    ...data,
    created_at: data.created_at || new Date().toISOString()
  });
  return docRef.id;
}

export async function getChatRequestsForUser(userId: string): Promise<ChatRequestItem[]> {
  try {
    const [sentSnap, receivedSnap] = await Promise.all([
      getDocs(query(collection(db, "chat_requests"), where("sender_id", "==", userId))),
      getDocs(query(collection(db, "chat_requests"), where("receiver_id", "==", userId))),
    ]);

    const byId = new Map<string, ChatRequestItem>();
    sentSnap.forEach((d) => byId.set(d.id, { id: d.id, ...(d.data() as ChatRequestItem) }));
    receivedSnap.forEach((d) => byId.set(d.id, { id: d.id, ...(d.data() as ChatRequestItem) }));

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  } catch (err) {
    console.error("Error getting chat requests:", err);
    return [];
  }
}

export async function sendChatRequest(senderId: string, receiverId: string): Promise<string> {
  const docRef = await addDoc(collection(db, "chat_requests"), {
    sender_id: senderId,
    receiver_id: receiverId,
    status: "pending",
    created_at: new Date().toISOString()
  });
  return docRef.id;
}

export async function updateChatRequestStatus(id: string, status: "accepted" | "rejected"): Promise<void> {
  await updateDoc(doc(db, "chat_requests", id), { status });
}

/* =========================================================================
   PUBLIC QUESTIONS & ANSWERS (COMMUNITY BOARD)
   ========================================================================= */

export async function getPublicQuestions(): Promise<PublicQuestionItem[]> {
  try {
    const snap = await getDocs(collection(db, "public_questions"));
    const list: PublicQuestionItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as PublicQuestionItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting public questions:", err);
    return [];
  }
}

export async function addPublicQuestion(data: Omit<PublicQuestionItem, "id">): Promise<string> {
  const docRef = await addDoc(collection(db, "public_questions"), {
    ...data,
    created_at: data.created_at || new Date().toISOString()
  });
  return docRef.id;
}

export async function getPublicAnswers(questionId?: string): Promise<PublicAnswerItem[]> {
  try {
    const q = questionId
      ? query(collection(db, "public_answers"), where("question_id", "==", questionId))
      : query(collection(db, "public_answers"));
    const snap = await getDocs(q);
    const list: PublicAnswerItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as PublicAnswerItem);
    });
    return list.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  } catch (err) {
    console.error("Error getting public answers:", err);
    return [];
  }
}

export async function addPublicAnswer(data: Omit<PublicAnswerItem, "id">): Promise<string> {
  const docRef = await addDoc(collection(db, "public_answers"), {
    ...data,
    created_at: data.created_at || new Date().toISOString()
  });
  return docRef.id;
}

/* =========================================================================
   SITE SETTINGS & FOUNDER INFO
   ========================================================================= */

const SETTINGS_DOC_ID = "global_settings";

export async function getSiteSettings(): Promise<SiteSettingsItem> {
  const currentYear = String(new Date().getFullYear());
  const defaults: SiteSettingsItem = {
    id: SETTINGS_DOC_ID,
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
    const docSnap = await getDoc(doc(db, "site_settings", SETTINGS_DOC_ID));
    if (docSnap.exists()) {
      const data = docSnap.data() as Partial<SiteSettingsItem>;
      return {
        ...defaults,
        ...data,
        id: docSnap.id,
        website_name: data.website_name || defaults.website_name,
        copyright_year: data.copyright_year || defaults.copyright_year,
        copyright_text: data.copyright_text || defaults.copyright_text,
        points_config: normalizePointsConfig(data.points_config),
      };
    }
  } catch (err) {
    console.warn("Using default site settings fallback:", err);
  }

  return defaults;
}

export async function updateSiteSettings(settings: Partial<SiteSettingsItem>): Promise<void> {
  const payload: Partial<SiteSettingsItem> = {
    ...settings,
    ...(settings.points_config
      ? { points_config: normalizePointsConfig(settings.points_config) }
      : {}),
    updated_at: new Date().toISOString(),
  };
  await setDoc(doc(db, "site_settings", SETTINGS_DOC_ID), payload, { merge: true });
}

/* =========================================================================
   REWARDS, POINTS LEDGER, REFERRALS, DOWNLOADS & ANNUAL AWARDS
   ========================================================================= */

export async function getAllPointTransactions(): Promise<PointTransactionItem[]> {
  try {
    const snap = await getDocs(collection(db, "point_transactions"));
    const list: PointTransactionItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as PointTransactionItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting point transactions:", err);
    return [];
  }
}

export async function getUserPointTransactions(userId: string): Promise<PointTransactionItem[]> {
  try {
    const q = query(collection(db, "point_transactions"), where("user_id", "==", userId));
    const snap = await getDocs(q);
    const list: PointTransactionItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as PointTransactionItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting user point transactions:", err);
    return [];
  }
}

export async function getAllReferrals(): Promise<ReferralRecordItem[]> {
  try {
    const snap = await getDocs(collection(db, "referrals"));
    const list: ReferralRecordItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ReferralRecordItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting referrals:", err);
    return [];
  }
}

export async function getUserReferrals(userId: string): Promise<ReferralRecordItem[]> {
  try {
    const q = query(collection(db, "referrals"), where("referrer_id", "==", userId));
    const snap = await getDocs(q);
    const list: ReferralRecordItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ReferralRecordItem);
    });
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (err) {
    console.error("Error getting user referrals:", err);
    return [];
  }
}

export async function awardRegistrationPoints(userId: string): Promise<boolean> {
  if (!userId) return false;
  try {
    const txId = `reg_${userId}`;
    const txRef = doc(db, "point_transactions", txId);
    const existing = await getDoc(txRef);
    if (existing.exists()) return false;

    const settings = await getSiteSettings();
    const pts = normalizePointsConfig(settings.points_config).registration_points;
    if (pts <= 0) return false;

    await setDoc(txRef, {
      user_id: userId,
      action_type: "registration",
      points: pts,
      description: "Welcome bonus for registering on StudySpark",
      reference_id: userId,
      created_at: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn("Registration point award skipped:", err);
    return false;
  }
}

export async function findReferrerByCodeOrUid(codeOrUid: string): Promise<UserProfile | null> {
  const normalized = codeOrUid.trim();
  if (!normalized) return null;

  try {
    const byCodeSnap = await getDocs(
      query(collection(db, "users"), where("referral_code", "==", normalized.toUpperCase()))
    );
    if (!byCodeSnap.empty) {
      const d = byCodeSnap.docs[0];
      return { id: d.id, ...d.data() } as UserProfile;
    }

    const bySsidSnap = await getDocs(
      query(collection(db, "users"), where("ssid", "==", normalized.toUpperCase()))
    );
    if (!bySsidSnap.empty) {
      const d = bySsidSnap.docs[0];
      return { id: d.id, ...d.data() } as UserProfile;
    }

    const byUid = await getUserProfile(normalized);
    if (byUid) return byUid;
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
    const refDocRef = doc(db, "referrals", newUserId);
    const existingRef = await getDoc(refDocRef);
    if (existingRef.exists()) return false;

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

    await setDoc(refDocRef, {
      referrer_id: referrerId,
      referred_id: newUserId,
      referred_name: newUserName || "New Student",
      referred_email: newUserEmail || "",
      referral_code: referrer.referral_code || cleaned.toUpperCase(),
      points_awarded: pts,
      status: "completed",
      created_at: now,
    });

    if (pts > 0) {
      const txRef = doc(db, "point_transactions", `ref_${newUserId}`);
      const existingTx = await getDoc(txRef);
      if (!existingTx.exists()) {
        await setDoc(txRef, {
          user_id: referrerId,
          action_type: "referral",
          points: pts,
          description: `Successful referral: ${newUserName || "New student"} joined StudySpark`,
          reference_id: newUserId,
          related_user_id: newUserId,
          created_at: now,
        });
      }
    }

    return true;
  } catch (err) {
    console.warn("Referral processing skipped:", err);
    return false;
  }
}

export async function awardNoteApprovedPoints(note: NoteItem): Promise<boolean> {
  if (!note?.id || !note?.user_id) return false;
  if (!note.is_approved && note.ai_status !== "Approved") return false;

  try {
    const txId = `note_${note.id}`;
    const txRef = doc(db, "point_transactions", txId);
    const existing = await getDoc(txRef);
    if (existing.exists()) return false;

    const settings = await getSiteSettings();
    const pts = normalizePointsConfig(settings.points_config).note_upload_points;
    if (pts <= 0) return false;

    await setDoc(txRef, {
      user_id: note.user_id,
      action_type: "note_upload",
      points: pts,
      description: `Approved note uploaded: ${note.title}`,
      reference_id: note.id,
      created_at: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn("Note approval point award skipped:", err);
    return false;
  }
}

export async function recordNoteDownload(note: NoteItem, downloaderUid?: string): Promise<void> {
  if (!note?.id) return;
  try {
    // Only authenticated users can update note download count / award points cleanly per Firestore rules
    if (!downloaderUid) return;

    const dlId = `${note.id}_${downloaderUid}`;
    const dlRef = doc(db, "note_downloads", dlId);
    const isSelfDownload = note.user_id === downloaderUid;

    if (!isSelfDownload) {
      const existingDl = await getDoc(dlRef);
      if (existingDl.exists()) {
        return; // Prevent repeated downloads by same user from inflating points/counts
      }

      const settings = await getSiteSettings();
      const pts = normalizePointsConfig(settings.points_config).note_download_points;
      const now = new Date().toISOString();

      await setDoc(dlRef, {
        note_id: note.id,
        downloader_id: downloaderUid,
        uploader_id: note.user_id,
        points_awarded: pts,
        created_at: now,
      });

      await updateDoc(doc(db, "notes", note.id), {
        downloads_count: increment(1),
      });

      if (pts > 0 && note.user_id) {
        const txId = `dl_${note.id}_${downloaderUid}`;
        const txRef = doc(db, "point_transactions", txId);
        const existingTx = await getDoc(txRef);
        if (!existingTx.exists()) {
          await setDoc(txRef, {
            user_id: note.user_id,
            action_type: "note_download",
            points: pts,
            description: `Note downloaded by a student: ${note.title}`,
            reference_id: note.id,
            related_user_id: downloaderUid,
            created_at: now,
          });
        }
      }
    }
  } catch (err) {
    console.warn("Download tracking skipped:", err);
  }
}

export async function incrementNoteView(noteId: string): Promise<void> {
  if (!noteId) return;
  try {
    await updateDoc(doc(db, "notes", noteId), {
      views_count: increment(1),
    });
  } catch {
    // Non-blocking best effort
  }
}

export async function getAnnualAwards(): Promise<AnnualAwardItem[]> {
  try {
    const snap = await getDocs(collection(db, "annual_awards"));
    const list: AnnualAwardItem[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as AnnualAwardItem);
    });
    return list.sort((a, b) => Number(b.year) - Number(a.year));
  } catch (err) {
    console.error("Error getting annual awards:", err);
    return [];
  }
}

export async function upsertAnnualAward(award: AnnualAwardItem): Promise<void> {
  const docId = String(award.year);
  await setDoc(doc(db, "annual_awards", docId), {
    ...award,
    id: docId,
    published_at: award.published_at || new Date().toISOString(),
  }, { merge: true });
}

export async function getLeaderboardDataset(): Promise<{
  users: UserProfile[];
  notes: NoteItem[];
  transactions: PointTransactionItem[];
  referrals: ReferralRecordItem[];
  annualAwards: AnnualAwardItem[];
}> {
  const [users, notes, transactions, referrals, annualAwards] = await Promise.all([
    getAllUsers(),
    getApprovedNotes(),
    getAllPointTransactions(),
    getAllReferrals(),
    getAnnualAwards(),
  ]);

  return { users, notes, transactions, referrals, annualAwards };
}

/* =========================================================================
   INITIAL DATA SEEDING (Admin-only safe check)
   ========================================================================= */

export async function seedInitialDataIfEmpty(isAdmin = false): Promise<void> {
  if (!isAdmin) return;
  try {
    // Clean any previous dummy seeds (admin only)
    await cleanDummyNotes();

    // Seed sample important questions if empty
    const qSnap = await getDocs(query(collection(db, "important_questions"), limit(1)));
    if (qSnap.empty) {
      const sampleQuestions: Omit<ImportantQuestionItem, "id">[] = [
        {
          subject: "Physics",
          class: "11",
          chapter: "Work, Energy and Power",
          question: "State and prove the principle of conservation of mechanical energy for a freely falling body.",
          answer: "Statement: In an isolated conservative system, the total mechanical energy (Kinetic Energy + Potential Energy) remains constant throughout the motion.\n\nProof:\nConsider a body of mass 'm' at rest at height 'h' above the ground (Point A).\n1. At Point A (highest point):\n   - Velocity v = 0 -> K.E. = 0\n   - P.E. = mgh\n   - Total Energy E_A = 0 + mgh = mgh\n\n2. At Point B (after falling distance x):\n   - Velocity v^2 = u^2 + 2gx = 2gx\n   - K.E. = 1/2 m v^2 = 1/2 m (2gx) = mgx\n   - Height above ground = h - x\n   - P.E. = mg(h - x) = mgh - mgx\n   - Total Energy E_B = K.E. + P.E. = mgx + mgh - mgx = mgh\n\n3. At Point C (just touching ground):\n   - Velocity V^2 = 2gh\n   - K.E. = 1/2 m (2gh) = mgh\n   - Height = 0 -> P.E. = 0\n   - Total Energy E_C = mgh + 0 = mgh\n\nSince E_A = E_B = E_C = mgh, mechanical energy is conserved.",
          user_id: "admin-seed",
          author_name: "Mohammad Osiullah (Admin)",
          is_approved: true,
          created_at: new Date().toISOString()
        },
        {
          subject: "Chemistry",
          class: "11",
          chapter: "Periodic Table & Chemical Bonding",
          question: "Explain why the first ionization energy of Nitrogen is greater than that of Oxygen.",
          answer: "Electronic configurations:\n- Nitrogen (Z=7): 1s² 2s² 2p³ (Half-filled 2p orbital)\n- Oxygen (Z=8): 1s² 2s² 2p⁴ (One extra electron in 2p orbital)\n\nReason:\n1. Half-filled subshells (like 2p³ in Nitrogen) have extra electronic stability due to symmetric charge distribution and maximum exchange energy.\n2. In Oxygen (2p⁴), the fourth electron pairs up in one of the 2p orbitals, resulting in strong inter-electronic repulsion which makes it easier to remove compared to Nitrogen.\nTherefore, Nitrogen requires more energy to remove an electron than Oxygen, giving Nitrogen a higher first ionization energy.",
          user_id: "admin-seed",
          author_name: "Mohammad Osiullah (Admin)",
          is_approved: true,
          created_at: new Date().toISOString()
        },
        {
          subject: "Computer Science",
          class: "12",
          chapter: "Object-Oriented Programming (OOP)",
          question: "Explain the four fundamental pillars of Object-Oriented Programming with brief examples.",
          answer: "1. Encapsulation: Bundling data (attributes) and methods that operate on that data into a single unit (class) while restricting direct external access using private/protected access modifiers.\n2. Abstraction: Hiding internal complex implementation details and exposing only the essential features through interfaces or abstract classes.\n3. Inheritance: The mechanism where a child class acquires attributes and behaviors from a parent class, promoting code reusability (e.g. `class Dog extends Animal`).\n4. Polymorphism: The ability for an entity to take multiple forms, achieved via method overloading (compile-time) and method overriding (runtime).",
          user_id: "admin-seed",
          author_name: "Mohammad Osiullah (Admin)",
          is_approved: true,
          created_at: new Date().toISOString()
        },
        {
          subject: "Mathematics",
          class: "11",
          chapter: "Calculus",
          question: "Evaluate: lim (x -> 0) (sin x / x) = 1 and find derivative of sin(x) from first principle.",
          answer: "From First Principle of differentiation:\nLet f(x) = sin(x).\nf'(x) = lim (h -> 0) [f(x+h) - f(x)] / h\n     = lim (h -> 0) [sin(x+h) - sin(x)] / h\nUsing trigonometric identity: sin A - sin B = 2 cos((A+B)/2) sin((A-B)/2):\n     = lim (h -> 0) [2 cos(x + h/2) sin(h/2)] / h\n     = lim (h -> 0) cos(x + h/2) * lim (h -> 0) [sin(h/2) / (h/2)]\n     = cos(x + 0) * 1\n     = cos(x).\nTherefore, d/dx(sin x) = cos x.",
          user_id: "admin-seed",
          author_name: "Mohammad Osiullah (Admin)",
          is_approved: true,
          created_at: new Date().toISOString()
        }
      ];

      for (const q of sampleQuestions) {
        await addImportantQuestion(q);
      }
    }

    // Seed sample notices if empty
    const nSnap = await getDocs(query(collection(db, "notices"), limit(1)));
    if (nSnap.empty) {
      await addNotice({
        title: "Welcome to the New StudySpark Platform!",
        content: "We have upgraded StudySpark with full Firebase integration, user authentication, profile settings, subject note repositories, exam preparation questions, and interactive peer chat. Start exploring and uploading your study materials!",
        is_active: true,
        created_at: new Date().toISOString(),
        created_by: "Admin"
      });
    }

    // Seed site settings if not present
    await getSiteSettings();
  } catch (err) {
    console.warn("Initial seeding check completed with note:", err);
  }
}
