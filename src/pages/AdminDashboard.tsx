import { useState, useEffect, useRef } from "react";
import CloudUserManagement from "@/components/CloudUserManagement";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  FileText,
  Trash2,
  Ban,
  CheckCircle,
  CheckCircle2,
  XCircle,
  Upload,
  Shield,
  Star,
  UserPlus,
  MessageSquare,
  Bell,
  HelpCircle,
  Eye,
  LayoutDashboard,
  AlertTriangle,
  Settings,
  Search,
  ArrowUpDown,
  Send,
  Menu,
  X,
  Sparkles,
  Check,
  Home,
  LogOut,
  ExternalLink,
  BookOpen,
  Edit,
  Download,
  Filter,
  RefreshCw,
  Copy,
  HardDrive
} from "lucide-react";
import {
  getAllUsers,
  toggleBlockUser,
  deleteUserRecord,
  getAllNotes,
  approveNote,
  updateNote,
  deleteNote,
  addNote,
  getAllQuestions,
  approveImportantQuestion,
  deleteImportantQuestion,
  addImportantQuestion,
  getReviews,
  deleteReview,
  getContactMessages,
  markContactRead,
  deleteContactMessage,
  getAllNotices,
  addNotice,
  deleteNotice,
  addWarning,
  getAdminNotifications,
  markNotificationRead,
  getChatMessagesBetween,
  sendChatMessage as sendChatMessageDb,
  getSiteSettings,
  updateSiteSettings,
  searchApprovedNotes,
  cleanDummyNotes
} from "@/integrations/supabase/db";
import {
  importBackupCsvToSupabase,
  BUNDLED_BACKUP_CSV
} from "@/integrations/supabase/backupImport";
import logo from "@/assets/logo.jpeg";
import { downloadNoteDocument } from "@/utils/fileUtils";
import {
  uploadDocumentToStorage,
  uploadFounderPhotoToStorage,
  MAX_FOUNDER_PHOTO_BYTES,
} from "@/utils/fileStorage";
import { DocumentViewerModal } from "@/components/DocumentViewerModal";
import { AdminStorageConsole } from "@/components/AdminStorageConsole";
import {
  DEFAULT_POINTS_CONFIG,
  EDUCATION_CLASSES,
  type UserProfile,
  type NoteItem,
  type NoteAiStatus,
  type PointsConfig,
  type ImportantQuestionItem,
  type ReviewItem,
  type ContactMessageItem,
  type NoticeItem,
  type AdminNotificationItem,
  type ChatMessageItem
} from "@/integrations/supabase/domainTypes";
import { getNoteEffectiveAiStatus, normalizePointsConfig } from "@/utils/rewards";
import {
  DashboardOverviewSkeleton,
  DashboardCardsSkeleton,
  DashboardTableSkeleton,
  DashboardListSkeleton
} from "@/components/DashboardSkeletons";

const SUBJECTS = [
  "Physics", "Computer Science", "English", "Mathematics", "Chemistry",
  "Nepali", "Chemistry Lab", "Physics Lab", "Biology", "Botany", "Zoology", "Other"
];

type TabKey =
  | "dashboard"
  | "notes"
  | "upload"
  | "r2-storage"
  | "questions"
  | "users"
  | "create-user"
  | "reviews"
  | "contacts"
  | "notices"
  | "warnings"
  | "chat"
  | "notifications"
  | "settings";

const AdminDashboard = () => {
  const { user, profile, isAdmin, loading: authLoading, signUpWithEmail, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Topbar Dropdowns & Slide Search
  const [searchSlideOpen, setSearchSlideOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<NoteItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Data stores
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [cloudUserCount, setCloudUserCount] = useState<number | null>(null);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [contacts, setContacts] = useState<ContactMessageItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [impQuestions, setImpQuestions] = useState<ImportantQuestionItem[]>([]);
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [selectedChatUser, setSelectedChatUser] = useState<UserProfile | null>(null);
  const [chatInput, setChatInput] = useState("");

  // Note management states (Search, Filter, View, Edit, Delete)
  const [noteSearch, setNoteSearch] = useState("");
  const [noteFilterSubject, setNoteFilterSubject] = useState("All");
  const [noteFilterClass, setNoteFilterClass] = useState("All");
  const [noteFilterStatus, setNoteFilterStatus] = useState<"all" | "approved" | "pending">("all");
  const [noteToDelete, setNoteToDelete] = useState<NoteItem | null>(null);
  const [isDeletingNote, setIsDeletingNote] = useState(false);
  const [viewingNote, setViewingNote] = useState<NoteItem | null>(null);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [editNoteTitle, setEditNoteTitle] = useState("");
  const [editNoteSubject, setEditNoteSubject] = useState(SUBJECTS[0]);
  const [editNoteClass, setEditNoteClass] = useState<string>(EDUCATION_CLASSES[10]);
  const [editNoteChapter, setEditNoteChapter] = useState("");
  const [editNoteDesc, setEditNoteDesc] = useState("");
  const [editNoteFileUrl, setEditNoteFileUrl] = useState("");
  const [editNoteFile, setEditNoteFile] = useState<File | null>(null);
  const [savingEditNote, setSavingEditNote] = useState(false);

  // Reliable delete modals for User and Question
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);
  const [qToDelete, setQToDelete] = useState<ImportantQuestionItem | null>(null);
  const [isDeletingQ, setIsDeletingQ] = useState(false);

  // Admin note upload form
  const [uploadSubject, setUploadSubject] = useState(SUBJECTS[0]);
  const [customSubject, setCustomSubject] = useState("");
  const [uploadClass, setUploadClass] = useState<string>(EDUCATION_CLASSES[10]);
  const [customUploadClass, setCustomUploadClass] = useState("");
  const [uploadChapter, setUploadChapter] = useState("");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDesc, setUploadDesc] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadFileUrl, setUploadFileUrl] = useState("");
  const [uploadingNote, setUploadingNote] = useState(false);

  // Important questions form
  const [qSubject, setQSubject] = useState(SUBJECTS[0]);
  const [qChapter, setQChapter] = useState("");
  const [qClass, setQClass] = useState("11");
  const [qQuestion, setQQuestion] = useState("");
  const [qAnswer, setQAnswer] = useState("");
  const [addingQ, setAddingQ] = useState(false);

  // Create user form
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserPhone, setNewUserPhone] = useState("");
  const [newUserGrade, setNewUserGrade] = useState("Class 11");
  const [newUserFavSubject, setNewUserFavSubject] = useState("Physics");
  const [creatingUser, setCreatingUser] = useState(false);

  // Notice form
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeContent, setNoticeContent] = useState("");
  const [postingNotice, setPostingNotice] = useState(false);

  // Warning form
  const [warningType, setWarningType] = useState<"warning" | "notice">("warning");
  const [warningMessage, setWarningMessage] = useState("");
  const [warningUserId, setWarningUserId] = useState("");
  const [sendingWarning, setSendingWarning] = useState(false);

  // Founder, Website, Copyright & Points Settings form
  const [websiteName, setWebsiteName] = useState("StudySpark");
  const [copyrightYear, setCopyrightYear] = useState(String(new Date().getFullYear()));
  const [copyrightText, setCopyrightText] = useState("All rights reserved.");
  const [pointsConfig, setPointsConfig] = useState<PointsConfig>(DEFAULT_POINTS_CONFIG);
  const [founderName, setFounderName] = useState("Mohamad Osiullah");
  const [founderInstitution, setFounderInstitution] = useState("Class 11 — NSS (NIST), Lainchaur");
  const [founderClass, setFounderClass] = useState("Class 11 & 12 Science");
  const [founderAddress, setFounderAddress] = useState("Kathmandu, Nepal");
  const [founderEmail, setFounderEmail] = useState("mdasiullah195@gmail.com");
  const [founderPhotoUrl, setFounderPhotoUrl] = useState<string | null>(null);
  const [founderPhotoFile, setFounderPhotoFile] = useState<File | null>(null);
  const [founderPhotoProgress, setFounderPhotoProgress] = useState(0);
  const [founderPhotoProgressMsg, setFounderPhotoProgressMsg] = useState("");
  const [founderPhotoError, setFounderPhotoError] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [importingBackup, setImportingBackup] = useState(false);
  const [showCustomBackupInput, setShowCustomBackupInput] = useState(false);
  const [customBackupCsv, setCustomBackupCsv] = useState("");

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      navigate("/");
    }
  }, [user, isAdmin, authLoading, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    refreshData();
  }, [isAdmin, activeTab]);

  // Click outside to close dropdowns
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Slide Search Focus
  useEffect(() => {
    if (searchSlideOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 150);
    }
  }, [searchSlideOpen]);

  // Search Notes Effect
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timeout = setTimeout(async () => {
      const results = await searchApprovedNotes(searchQuery);
      setSearchResults(results);
    }, 250);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const refreshData = async () => {
    setLoadingData(true);
    try {
      if (activeTab === "dashboard") {
        const [u, n, q, r, c, notifs] = await Promise.all([
          getAllUsers(),
          getAllNotes(),
          getAllQuestions(),
          getReviews(),
          getContactMessages(),
          getAdminNotifications()
        ]);
        setUsers(u);
        setNotes(n);
        setImpQuestions(q);
        setReviews(r);
        setContacts(c);
        setNotifications(notifs);
      } else if (activeTab === "users" || activeTab === "warnings" || activeTab === "chat") {
        const u = await getAllUsers();
        setUsers(u);
      } else if (activeTab === "notes") {
        const n = await getAllNotes();
        setNotes(n);
      } else if (activeTab === "questions") {
        const q = await getAllQuestions();
        setImpQuestions(q);
      } else if (activeTab === "reviews") {
        const r = await getReviews();
        setReviews(r);
      } else if (activeTab === "contacts") {
        const c = await getContactMessages();
        setContacts(c);
      } else if (activeTab === "notices") {
        const nots = await getAllNotices();
        setNotices(nots);
      } else if (activeTab === "notifications") {
        const notifs = await getAdminNotifications();
        setNotifications(notifs);
      } else if (activeTab === "settings") {
        const s = await getSiteSettings();
        setWebsiteName(s.website_name || "StudySpark");
        setCopyrightYear(s.copyright_year || String(new Date().getFullYear()));
        setCopyrightText(s.copyright_text || "All rights reserved.");
        setPointsConfig(normalizePointsConfig(s.points_config));
        setFounderName(s.founder_name || "Mohamad Osiullah");
        setFounderInstitution(s.founder_institution || "Class 11 — NSS (NIST), Lainchaur");
        setFounderClass(s.founder_class || "Class 11 & 12 Science");
        setFounderAddress(s.founder_address || "Kathmandu, Nepal");
        setFounderEmail(s.founder_email || "mdasiullah195@gmail.com");
        setFounderPhotoUrl(s.founder_photo_url || null);
      }
    } catch (err) {
      console.error("Error fetching admin data:", err);
    } finally {
      setLoadingData(false);
    }
  };

  // User Actions
  const handleToggleBlock = async (userId: string, currentBlocked: boolean) => {
    await toggleBlockUser(userId, !currentBlocked);
    toast({ title: currentBlocked ? "User Unblocked" : "User Blocked" });
    const u = await getAllUsers();
    setUsers(u);
  };

  const handleDeleteUser = (userItem: UserProfile) => {
    setUserToDelete(userItem);
  };

  const handleConfirmDeleteUser = async () => {
    if (!userToDelete) return;
    setIsDeletingUser(true);
    try {
      await deleteUserRecord(userToDelete.id);
      toast({ title: "User removed." });
      setUserToDelete(null);
      const u = await getAllUsers();
      setUsers(u);
    } catch (err: any) {
      toast({ title: "Failed to delete user", description: err.message, variant: "destructive" });
    } finally {
      setIsDeletingUser(false);
    }
  };

  const handleImportBackup = async (csvOverride?: string) => {
    setImportingBackup(true);
    try {
      const result = await importBackupCsvToSupabase(csvOverride || BUNDLED_BACKUP_CSV);
      const [u, n, nots, revs, msgs, s] = await Promise.all([
        getAllUsers(),
        getAllNotes(),
        getAllNotices(),
        getReviews(),
        getContactMessages(),
        getSiteSettings(),
      ]);
      setUsers(u);
      setNotes(n);
      setNotices(nots);
      setReviews(revs);
      setContacts(msgs);
      setWebsiteName(s.website_name || "StudySpark");
      setCopyrightYear(s.copyright_year || String(new Date().getFullYear()));
      setCopyrightText(s.copyright_text || "All rights reserved.");
      setPointsConfig(normalizePointsConfig(s.points_config));
      setFounderName(s.founder_name || "Mohamad Osiullah");
      setFounderInstitution(s.founder_institution || "Class 12 — NSS (NIST), Lainchaur");
      setFounderClass(s.founder_class || "Class 12");
      setFounderAddress(s.founder_address || "Kathmandu, Nepal");
      setFounderEmail(s.founder_email || "mdasiullah195@gmail.com");
      setFounderPhotoUrl(s.founder_photo_url || null);
      toast({
        title: "Full Backup Imported!",
        description: `${result.profilesImported + result.profilesUpdated} users, ${result.notesImported} notes, ${result.noticesImported} notices, ${result.reviewsImported} reviews, ${result.contactsImported} messages, ${result.chatMessagesImported} chats synced.`,
      });
      if (csvOverride) {
        setCustomBackupCsv("");
        setShowCustomBackupInput(false);
      }
    } catch (err: any) {
      toast({
        title: "Backup Import Failed",
        description: err.message || "Could not import backup data.",
        variant: "destructive",
      });
    } finally {
      setImportingBackup(false);
    }
  };

  // Note Actions
  const handleApproveNote = async (
    noteId: string,
    approveState = true,
    aiStatusOverride?: NoteAiStatus,
    reviewReason?: string
  ) => {
    const resolvedStatus: NoteAiStatus =
      aiStatusOverride || (approveState ? "Approved" : "Under AI Review");
    try {
      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? {
                ...n,
                is_approved: approveState,
                ai_status: resolvedStatus,
                ...(reviewReason ? { ai_review_reason: reviewReason } : {}),
              }
            : n
        )
      );
      await approveNote(noteId, approveState, resolvedStatus, reviewReason);
      toast({
        title:
          resolvedStatus === "Approved"
            ? "Note Approved & Published!"
            : resolvedStatus === "Rejected"
            ? "Note Marked as Rejected"
            : "Note Moved to Review Queue",
      });
      const n = await getAllNotes();
      setNotes(n);
      if (viewingNote?.id === noteId) {
        setViewingNote((prev) =>
          prev ? { ...prev, is_approved: approveState, ai_status: resolvedStatus } : null
        );
      }
    } catch (err: any) {
      console.error("Error updating approval:", err);
      toast({ title: "Error updating approval", description: err.message, variant: "destructive" });
      const n = await getAllNotes();
      setNotes(n);
    }
  };

  const handleDeleteNote = (note: NoteItem) => {
    setNoteToDelete(note);
  };

  const handleConfirmDeleteNote = async () => {
    if (!noteToDelete) return;
    const targetId = noteToDelete.id;
    const targetTitle = noteToDelete.title;
    setIsDeletingNote(true);
    try {
      // 1. Optimistic removal from UI state immediately
      setNotes(prev => prev.filter(n => n.id !== targetId));
      if (viewingNote?.id === targetId) {
        setViewingNote(null);
      }
      setNoteToDelete(null);

      // 2. Delete document from Supabase
      await deleteNote(targetId);
      toast({ title: "Note Deleted", description: `"${targetTitle}" has been permanently removed.` });

      // 3. Re-sync from database
      const n = await getAllNotes();
      setNotes(n);
    } catch (err: any) {
      console.error("Failed to delete note:", err);
      toast({ title: "Failed to delete note", description: err.message || "An error occurred while deleting.", variant: "destructive" });
      const n = await getAllNotes();
      setNotes(n);
    } finally {
      setIsDeletingNote(false);
    }
  };

  const handleOpenEditNote = (note: NoteItem) => {
    setEditingNote(note);
    setEditNoteTitle(note.title || "");
    setEditNoteSubject(note.subject || SUBJECTS[0]);
    setEditNoteClass(note.class_level || EDUCATION_CLASSES[10]);
    setEditNoteChapter(note.chapter || "");
    setEditNoteDesc(note.description || "");
    setEditNoteFileUrl(note.file_url || "");
    setEditNoteFile(null);
  };

  const handleSaveNoteEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNote) return;
    setSavingEditNote(true);
    try {
      let finalFileUrl = editNoteFileUrl.trim();
      let extraFileFields: Partial<NoteItem> = {};
      if (editNoteFile) {
        const uploaded = await uploadDocumentToStorage(
          editNoteFile,
          user?.id || "admin",
          undefined,
          {
            displayName: editNoteTitle.trim() || editNoteFile.name,
            subject: editNoteSubject,
            visibility: "public",
          }
        );
        finalFileUrl = uploaded.fileUrl;
        extraFileFields = {
          file_id: uploaded.fileId,
          storage_key: uploaded.storageKey,
          file_name: editNoteFile.name,
          file_size: editNoteFile.size,
          visibility: "public",
        };
      }
      await updateNote(editingNote.id, {
        title: editNoteTitle.trim(),
        subject: editNoteSubject,
        class_level: editNoteClass,
        chapter: editNoteChapter.trim(),
        description: editNoteDesc.trim(),
        file_url: finalFileUrl,
        ...extraFileFields,
      });
      toast({ title: "Note updated successfully!" });
      setEditingNote(null);
      if (viewingNote?.id === editingNote.id) {
        setViewingNote(prev => prev ? {
          ...prev,
          title: editNoteTitle.trim(),
          subject: editNoteSubject,
          class_level: editNoteClass,
          chapter: editNoteChapter.trim(),
          description: editNoteDesc.trim(),
          file_url: finalFileUrl
        } : null);
      }
      const updatedNotes = await getAllNotes();
      setNotes(updatedNotes);
    } catch (err: any) {
      console.error(err);
      toast({ title: "Failed to update note", description: err.message, variant: "destructive" });
    } finally {
      setSavingEditNote(false);
    }
  };

  const handleApproveAllPendingNotes = async () => {
    const pending = notes.filter(n => !n.is_approved);
    if (pending.length === 0) return;
    try {
      setNotes(prev => prev.map(n => ({ ...n, is_approved: true })));
      await Promise.all(pending.map(n => approveNote(n.id, true)));
      toast({ title: `All ${pending.length} pending notes approved & published!` });
      const updatedNotes = await getAllNotes();
      setNotes(updatedNotes);
    } catch (err: any) {
      toast({ title: "Error approving notes", description: err.message, variant: "destructive" });
      const updatedNotes = await getAllNotes();
      setNotes(updatedNotes);
    }
  };

  // Question Actions
  const handleApproveQuestion = async (qId: string, approveState = true) => {
    await approveImportantQuestion(qId, approveState);
    toast({ title: approveState ? "Question Approved!" : "Question Unapproved" });
    const q = await getAllQuestions();
    setImpQuestions(q);
  };

  const handleDeleteQuestion = (qItem: ImportantQuestionItem) => {
    setQToDelete(qItem);
  };

  const handleConfirmDeleteQuestion = async () => {
    if (!qToDelete) return;
    setIsDeletingQ(true);
    try {
      await deleteImportantQuestion(qToDelete.id);
      toast({ title: "Question deleted." });
      setQToDelete(null);
      const q = await getAllQuestions();
      setImpQuestions(q);
    } catch (err: any) {
      toast({ title: "Failed to delete question", description: err.message, variant: "destructive" });
    } finally {
      setIsDeletingQ(false);
    }
  };

  // Review & Contact Actions
  const handleDeleteReview = async (rId: string) => {
    await deleteReview(rId);
    toast({ title: "Review deleted." });
    const r = await getReviews();
    setReviews(r);
  };

  const handleMarkContactRead = async (cId: string) => {
    await markContactRead(cId);
    const c = await getContactMessages();
    setContacts(c);
  };

  const handleDeleteContact = async (cId: string) => {
    await deleteContactMessage(cId);
    toast({ title: "Contact message deleted." });
    const c = await getContactMessages();
    setContacts(c);
  };

  // Notice Actions
  const handlePostNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeContent.trim()) return;
    setPostingNotice(true);
    await addNotice({
      title: noticeTitle.trim(),
      content: noticeContent.trim(),
      is_active: true,
      created_at: new Date().toISOString(),
      created_by: "Admin"
    });
    toast({ title: "Notice published to announcement board!" });
    setNoticeTitle("");
    setNoticeContent("");
    setPostingNotice(false);
    const nots = await getAllNotices();
    setNotices(nots);
  };

  const handleDeleteNotice = async (nId: string) => {
    await deleteNotice(nId);
    toast({ title: "Notice deleted." });
    const nots = await getAllNotices();
    setNotices(nots);
  };

  // Warning Dispatcher
  const handleSendWarning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warningUserId || !warningMessage.trim()) {
      toast({ variant: "destructive", title: "Select a user and provide message" });
      return;
    }
    setSendingWarning(true);
    await addWarning({
      user_id: warningUserId,
      type: warningType,
      message: warningMessage.trim(),
      created_at: new Date().toISOString(),
      created_by: "Admin"
    });
    toast({ title: `${warningType === "warning" ? "Warning" : "Notice"} dispatched to user.` });
    setWarningMessage("");
    setSendingWarning(false);
  };

  // Admin Direct Note Upload
  const handleAdminNoteUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalSub = uploadSubject === "Other" ? customSubject : uploadSubject;
    if (!finalSub.trim() || !uploadTitle.trim()) {
      toast({ variant: "destructive", title: "Missing details", description: "Please enter both subject and title." });
      return;
    }

    if (!uploadFile && !uploadFileUrl.trim()) {
      toast({ variant: "destructive", title: "File required", description: "Please select a PDF document to upload." });
      return;
    }

    setUploadingNote(true);
    try {
      let fileUrl = uploadFileUrl.trim();
      let fileId: string | undefined;
      let storageKey: string | undefined;
      const fileName = uploadFile ? uploadFile.name : "Curated_Document.pdf";

      if (uploadFile) {
        const uploaded = await uploadDocumentToStorage(
          uploadFile,
          user?.id || "admin",
          undefined,
          {
            displayName: uploadTitle.trim() || uploadFile.name,
            subject: finalSub,
            category: "Notes",
            folderName: "Admin Curated",
            description: uploadDesc.trim(),
            visibility: "public",
          }
        );
        fileUrl = uploaded.fileUrl;
        fileId = uploaded.fileId;
        storageKey = uploaded.storageKey;
      }

      const finalClass = uploadClass === "Other Higher Education" && customUploadClass.trim() ? customUploadClass.trim() : uploadClass;
      const uploaderDisplayName =
        profile?.full_name ||
        (typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "") ||
        user?.email?.split("@")[0] ||
        "Mohammad Osiullah (Admin)";

      await addNote({
        user_id: user?.id || "admin",
        subject: finalSub,
        class_level: finalClass,
        chapter: uploadChapter.trim() || "General",
        title: uploadTitle.trim(),
        description: uploadDesc.trim(),
        file_url: fileUrl,
        ...(fileId ? { file_id: fileId } : {}),
        ...(storageKey ? { storage_key: storageKey } : {}),
        visibility: "public",
        file_name: fileName,
        ...(uploadFile ? { file_size: uploadFile.size } : {}),
        uploader_name: uploaderDisplayName,
        is_approved: true,
        ai_status: "Approved",
        created_at: new Date().toISOString()
      });

      // Clear form inputs
      setUploadTitle("");
      setUploadChapter("");
      setUploadDesc("");
      setCustomUploadClass("");
      setUploadFile(null);
      setUploadFileUrl("");
      setCustomSubject("");

      toast({
        title: "Admin Note Published!",
        description: `"${uploadTitle.trim()}" is now live in the notes store for ${finalClass}.`
      });

      // Fetch fresh data immediately and transition to notes tab
      const n = await getAllNotes();
      setNotes(n);
      setActiveTab("notes");
    } catch (err: any) {
      console.error("Admin upload note error:", err);
      toast({ variant: "destructive", title: "Upload Failed", description: err.message || "Failed to save note." });
    } finally {
      setUploadingNote(false);
    }
  };

  const handleCleanDummyNotes = async () => {
    try {
      const removed = await cleanDummyNotes();
      toast({
        title: "Database Cleaned",
        description: `Cleaned ${removed} sample dummy placeholder notes.`
      });
      const n = await getAllNotes();
      setNotes(n);
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error cleaning notes", description: err.message });
    }
  };

  // Admin Direct Important Question Add
  const handleAdminAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qQuestion.trim() || !qAnswer.trim()) return;
    setAddingQ(true);
    try {
      await addImportantQuestion({
        user_id: user?.id || "admin",
        subject: qSubject,
        chapter: qChapter.trim() || "General",
        class: qClass.trim() || "11",
        question: qQuestion.trim(),
        answer: qAnswer.trim(),
        author_name: "Mohammad Osiullah (Admin)",
        is_approved: true,
        created_at: new Date().toISOString()
      });
      toast({ title: "Question & Answer Added!" });
      setQQuestion("");
      setQAnswer("");
      setQChapter("");
      setActiveTab("questions");
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: err.message });
    } finally {
      setAddingQ(false);
    }
  };

  // Create User
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail.trim() || !newUserPassword.trim()) return;
    setCreatingUser(true);
    try {
      await signUpWithEmail(newUserEmail.trim(), newUserPassword.trim(), newUserName.trim(), {
        phone: newUserPhone.trim(),
        grade: newUserGrade,
        favorite_subject: newUserFavSubject
      });
      toast({ title: "Student Account Created!", description: `Email: ${newUserEmail}` });
      setNewUserEmail("");
      setNewUserPassword("");
      setNewUserName("");
      setNewUserPhone("");
      setNewUserGrade("Class 11");
      setNewUserFavSubject("Physics");
      setActiveTab("users");
    } catch (err: any) {
      toast({ variant: "destructive", title: "Create Failed", description: err.message });
    } finally {
      setCreatingUser(false);
    }
  };

  // Save Site, Copyright, Points & Founder Settings
  const handleFounderPhotoSelect = (file: File | null) => {
    setFounderPhotoError("");
    setFounderPhotoProgress(0);
    setFounderPhotoProgressMsg("");
    if (!file) {
      setFounderPhotoFile(null);
      return;
    }
    if (file.size > MAX_FOUNDER_PHOTO_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setFounderPhotoError(`Selected photo (${sizeMb} MB) exceeds the 200 MB limit.`);
      setFounderPhotoFile(null);
      return;
    }
    setFounderPhotoFile(file);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setFounderPhotoError("");
    try {
      let photoUrl = founderPhotoUrl;
      if (founderPhotoFile) {
        photoUrl = await uploadFounderPhotoToStorage(founderPhotoFile, (pct, msg) => {
          setFounderPhotoProgress(pct);
          setFounderPhotoProgressMsg(msg);
        });
      }

      const cleanPoints = normalizePointsConfig(pointsConfig);

      await updateSiteSettings({
        website_name: websiteName.trim() || "StudySpark",
        copyright_year: copyrightYear.trim() || String(new Date().getFullYear()),
        copyright_text: copyrightText.trim() || "All rights reserved.",
        points_config: cleanPoints,
        founder_name: founderName.trim(),
        founder_institution: founderInstitution.trim(),
        founder_class: founderClass.trim(),
        founder_address: founderAddress.trim(),
        founder_email: founderEmail.trim(),
        founder_photo_url: photoUrl,
      });

      setFounderPhotoUrl(photoUrl);
      setFounderPhotoFile(null);
      setFounderPhotoProgress(0);
      setFounderPhotoProgressMsg("");
      toast({
        title: "Site Settings Saved!",
        description: "Copyright footer, reward point rules, and founder profile updated live.",
      });
    } catch (err: any) {
      const message = err?.message || "Failed to upload photo or save site settings.";
      setFounderPhotoError(message);
      toast({ variant: "destructive", title: "Failed to save settings", description: message });
    } finally {
      setSavingSettings(false);
    }
  };

  // Chat center
  const loadChatWith = async (targetUser: UserProfile) => {
    setSelectedChatUser(targetUser);
    if (user) {
      const msgs = await getChatMessagesBetween(user.id, targetUser.user_id || targetUser.id || "");
      setChatMessages(msgs);
    }
  };

  const handleSendAdminChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedChatUser || !chatInput.trim()) return;
    const receiverId = selectedChatUser.user_id || selectedChatUser.id || "";
    await sendChatMessageDb({
      sender_id: user.id,
      receiver_id: receiverId,
      message: chatInput.trim(),
      created_at: new Date().toISOString()
    });
    setChatInput("");
    const msgs = await getChatMessagesBetween(user.id, receiverId);
    setChatMessages(msgs);
  };

  const pendingNotesCount = notes.filter((n) => !n.is_approved).length;
  const pendingQuestionsCount = impQuestions.filter((q) => !q.is_approved).length;
  const unreadNotifsCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* =========================================================================
          TOP NAVBAR (Admin Dashboard Navbar requested by User)
          Left: 3-Line Menu + Logo + Name + Search Icon (slides search box)
          Right: Return to Website + Notification icon + Profile in Circle
         ========================================================================= */}
      <header className="sticky top-0 z-40 h-16 border-b border-border bg-card/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shadow-xs">
        {/* Left Side: Brand Logo, Name, Badge & Slide Search */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => {
              setSidebarOpen(!sidebarOpen);
              setMobileSidebarOpen(!mobileSidebarOpen);
            }}
            className="p-2 rounded-xl text-foreground hover:bg-secondary border border-border/60 transition-colors cursor-pointer"
            title="Toggle Sidebar Navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/" className="flex items-center gap-2.5 group">
            <img
              src={logo}
              alt="StudySpark"
              className="h-9 w-9 rounded-full object-cover ring-2 ring-accent/40 transition-transform group-hover:scale-105 shadow-xs"
            />
            <div className="hidden sm:block">
              <span className="font-heading text-lg font-bold text-foreground">
                Study<span className="text-gradient">Spark</span>
              </span>
              <span className="ml-2 inline-flex items-center gap-1 rounded-md bg-purple-500/10 px-2 py-0.5 text-[10px] font-bold text-purple-600">
                <Shield className="h-3 w-3" /> Admin Portal
              </span>
            </div>
          </Link>

          {/* Search Trigger Button */}
          <button
            onClick={() => setSearchSlideOpen(true)}
            className="flex items-center gap-2 ml-1 sm:ml-4 rounded-xl border border-input bg-secondary/60 hover:bg-secondary px-3 py-1.5 text-xs text-muted-foreground transition-all hover:text-foreground shadow-xs cursor-pointer"
            title="Search Notes & Database"
          >
            <Search className="h-3.5 w-3.5 text-accent" />
            <span className="hidden md:inline">Search database & notes...</span>
            <kbd className="hidden lg:inline-block rounded bg-background px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground border border-border">
              /
            </kbd>
          </button>
        </div>

        {/* Right Side: Return to Website, Notification Icon, Circular Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Return to Website Button */}
          <Button
            onClick={() => navigate("/")}
            variant="outline"
            size="sm"
            className="h-9 rounded-xl text-xs font-semibold gap-1.5 text-foreground hover:bg-secondary border-border"
            title="Return to Main Website"
          >
            <Home className="h-3.5 w-3.5 text-accent" />
            <span className="hidden sm:inline">Return to Website</span>
          </Button>

          {/* Notification Icon & Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-secondary/50 text-foreground hover:bg-secondary transition-colors"
              title="Admin Alerts & Activity"
            >
              <Bell className="h-4 w-4 text-foreground" />
              {(unreadNotifsCount > 0 || pendingNotesCount > 0) && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-accent-foreground animate-pulse">
                  {unreadNotifsCount + pendingNotesCount}
                </span>
              )}
            </button>

            {/* Notification Dropdown Panel */}
            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-border bg-card p-4 shadow-2xl z-50 max-h-96 overflow-y-auto"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-border">
                    <h4 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                      <Bell className="h-4 w-4 text-accent" /> Admin Alerts
                    </h4>
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      {notifications.length} Total
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {pendingNotesCount > 0 && (
                      <div
                        onClick={() => {
                          setActiveTab("notes");
                          setNotifOpen(false);
                        }}
                        className="p-3 rounded-xl border border-amber-500/20 bg-amber-500/10 text-xs cursor-pointer hover:bg-amber-500/20 transition-colors"
                      >
                        <p className="font-bold text-amber-700">⏳ {pendingNotesCount} Note(s) Pending Approval</p>
                        <p className="text-muted-foreground text-[11px] mt-0.5">Click to review and publish to subject store.</p>
                      </div>
                    )}

                    {notifications.slice(0, 6).map((notif) => (
                      <div
                        key={notif.id}
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                          notif.is_read ? "border-border bg-secondary/20" : "border-accent/20 bg-accent/5 font-semibold"
                        }`}
                      >
                        <div>
                          <p className="text-foreground">{notif.message}</p>
                          <p className="text-[10px] text-muted-foreground">{new Date(notif.created_at).toLocaleTimeString()}</p>
                        </div>
                        {!notif.is_read && (
                          <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => markNotificationRead(notif.id)}>
                            Mark
                          </Button>
                        )}
                      </div>
                    ))}

                    {notifications.length === 0 && pendingNotesCount === 0 && (
                      <div className="py-8 text-center text-xs text-muted-foreground">
                        <Check className="h-6 w-6 mx-auto mb-1 text-green-500" />
                        No unread admin alerts.
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Profile Circle Avatar with Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className="flex h-9 w-9 items-center justify-center rounded-full ring-2 ring-purple-500/40 hover:ring-purple-500 bg-purple-500/10 overflow-hidden transition-all shadow-xs"
              title="Admin Account"
            >
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="font-heading font-bold text-purple-600 text-xs">
                  👑
                </div>
              )}
            </button>

            {/* Profile Dropdown */}
            <AnimatePresence>
              {profileDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-60 rounded-2xl border border-border bg-card p-2 shadow-2xl z-50"
                >
                  <div className="p-2 border-b border-border mb-1">
                    <p className="font-heading font-bold text-foreground text-xs truncate">
                      Mohammad Osiullah (Admin)
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">{user?.email}</p>
                    <span className="inline-block mt-1 text-[10px] font-semibold text-purple-600">
                      ● Super Administrator
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      setActiveTab("settings");
                      setProfileDropdownOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                  >
                    <Settings className="h-3.5 w-3.5 text-accent" /> Site & Founder Settings
                  </button>

                  <button
                    onClick={() => {
                      navigate("/dashboard");
                      setProfileDropdownOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                  >
                    <Users className="h-3.5 w-3.5 text-accent" /> Student View Dashboard
                  </button>

                  <div className="my-1 border-t border-border" />

                  <button
                    onClick={async () => {
                      setProfileDropdownOpen(false);
                      await signOut();
                      navigate("/");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* =========================================================================
          SLIDE-OUT SEARCH DRAWER
         ========================================================================= */}
      <AnimatePresence>
        {searchSlideOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSearchSlideOpen(false)}
              className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 z-50 w-full sm:w-[420px] bg-card border-r border-border shadow-2xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Search className="h-5 w-5 text-accent" />
                    <h3 className="font-heading font-bold text-base text-foreground">Admin Store Search</h3>
                  </div>
                  <button
                    onClick={() => setSearchSlideOpen(false)}
                    className="p-1 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    ref={searchInputRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search all notes, titles, chapters, descriptions..."
                    className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs"
                  />
                </div>

                <div className="mt-4 overflow-y-auto max-h-[calc(100vh-220px)] space-y-2">
                  {searchResults.map((note) => (
                    <div
                      key={note.id}
                      onClick={() => {
                        setSearchSlideOpen(false);
                        setActiveTab("notes");
                      }}
                      className="p-3 rounded-xl border border-border bg-secondary/30 hover:bg-secondary hover:border-accent/30 cursor-pointer transition-all"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">
                          {note.subject}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{note.chapter}</span>
                      </div>
                      <h4 className="font-heading font-bold text-xs text-foreground">{note.title}</h4>
                      {note.description && (
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{note.description}</p>
                      )}
                    </div>
                  ))}

                  {searchQuery && searchResults.length === 0 && (
                    <div className="py-12 text-center text-xs text-muted-foreground">
                      No matching items found for "{searchQuery}".
                    </div>
                  )}

                  {!searchQuery && (
                    <div className="py-8 text-center text-xs text-muted-foreground space-y-2">
                      <BookOpen className="h-8 w-8 mx-auto text-accent opacity-40" />
                      <p>Type to search across all uploaded notes and study materials in real-time.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-border text-center">
                <Button
                  size="sm"
                  className="w-full text-xs gradient-spark text-spark-foreground border-0"
                  onClick={() => {
                    setSearchSlideOpen(false);
                    setActiveTab("upload");
                  }}
                >
                  <Upload className="h-3.5 w-3.5 mr-1.5" /> Upload Curated Note
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* =========================================================================
          MAIN ADMIN BODY: Left Sidebar + Content Area
         ========================================================================= */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Mobile Sidebar Overlay Backdrop */}
        <AnimatePresence>
          {mobileSidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 z-30 bg-black/40 backdrop-blur-xs md:hidden"
            />
          )}
        </AnimatePresence>

        {/* Left Sidebar (All pages in sidebar as requested) */}
        <aside
          className={`
            fixed inset-y-0 left-0 z-50
            h-screen max-h-screen w-72 max-w-[85vw] bg-card border-r border-border p-4
            flex flex-col justify-between overflow-y-auto pt-4 pb-8 shadow-2xl transition-all duration-300 ease-in-out
            ${mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"}
            md:static md:h-[calc(100vh-64px)] md:translate-x-0 md:shadow-none md:pb-4
            ${sidebarOpen ? "md:w-64" : "md:w-20"}
          `}
        >
          <div>
            <div className="flex items-center justify-between px-3 py-2 mb-3 rounded-xl bg-purple-500/10 border border-purple-500/20">
              <p className={`text-[11px] font-bold text-purple-700 uppercase tracking-wider flex items-center gap-1.5 ${!sidebarOpen ? "md:hidden" : "inline-flex"}`}>
                <Shield className="h-3.5 w-3.5" /> Management Modules
              </p>
              <button
                onClick={() => setMobileSidebarOpen(false)}
                className="md:hidden p-1 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                title="Close Navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="space-y-1 text-xs">
              <button
                onClick={() => {
                  setActiveTab("dashboard");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "dashboard"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Overview Dashboard"
              >
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Overview Dashboard</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("notes");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "notes"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Notes Store"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Notes Store ({notes.length})</span>
                </div>
                {pendingNotesCount > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full bg-amber-500 text-white font-bold text-[10px] ${!sidebarOpen ? "md:hidden" : "inline-block"}`}>
                    {pendingNotesCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab("upload");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "upload"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Direct Upload Note"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Direct Upload Note</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("r2-storage");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "r2-storage"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Cloudflare R2 Storage Console"
              >
                <HardDrive className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>R2 Storage Console</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("questions");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "questions"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Important Questions Store"
              >
                <div className="flex items-center gap-2.5">
                  <HelpCircle className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Questions Store ({impQuestions.length})</span>
                </div>
                {pendingQuestionsCount > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full bg-amber-500 text-white font-bold text-[10px] ${!sidebarOpen ? "md:hidden" : "inline-block"}`}>
                    {pendingQuestionsCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab("users");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "users"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="User Management"
              >
                <Users className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>User Management ({users.length || cloudUserCount || 0})</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("create-user");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "create-user"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Register Student"
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Register Student</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("reviews");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "reviews"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Student Reviews"
              >
                <Star className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Student Reviews ({reviews.length})</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("contacts");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "contacts"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Contact Inquiries"
              >
                <MessageSquare className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Contact Inquiries ({contacts.length})</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("notices");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "notices"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Announcement Board"
              >
                <Bell className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Announcement Board</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("warnings");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "warnings"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Dispatch Warnings"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Dispatch Warnings</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("chat");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "chat"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Chat with Students"
              >
                <MessageSquare className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Chat with Students</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("notifications");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "notifications"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="System Alerts"
              >
                <div className="flex items-center gap-2.5">
                  <Bell className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>System Alerts</span>
                </div>
                {unreadNotifsCount > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full bg-accent text-accent-foreground text-[10px] font-bold ${!sidebarOpen ? "md:hidden" : "inline-block"}`}>
                    {unreadNotifsCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab("settings");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-2.5 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "settings"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Site & Founder Settings"
              >
                <Settings className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Site & Founder Settings</span>
              </button>
            </nav>
          </div>

          <div className={`pt-4 border-t border-border text-[11px] text-muted-foreground px-2 space-y-1 ${!sidebarOpen ? "md:hidden" : "block"}`}>
            <p className="truncate">Admin: <strong>{user?.email}</strong></p>
            <span className="inline-block text-green-600 font-semibold">● Supabase + R2 Synced</span>
          </div>
        </aside>

        {/* Content Area */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto max-h-[calc(100vh-64px)]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              {/* Tab: Overview Dashboard */}
              {activeTab === "dashboard" && (
                loadingData ? (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
                      <div>
                        <h1 className="font-heading text-2xl font-bold text-foreground">Admin Control Dashboard</h1>
                        <p className="text-xs text-muted-foreground">StudySpark Supabase &amp; Cloudflare R2 Platform Control</p>
                      </div>
                    </div>
                    <DashboardOverviewSkeleton />
                  </div>
                ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
                <div>
                  <h1 className="font-heading text-2xl font-bold text-foreground">Admin Control Dashboard</h1>
                  <p className="text-xs text-muted-foreground">StudySpark Supabase &amp; Cloudflare R2 Platform Control</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setActiveTab("upload")} className="gradient-spark text-spark-foreground border-0 text-xs gap-1.5">
                    <Upload className="h-3.5 w-3.5" /> Upload Note
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setActiveTab("questions")} className="text-xs gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5" /> Add Question
                  </Button>
                </div>
              </div>

              {/* Metrics cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                  <p className="text-xs text-muted-foreground font-semibold">Cloud Accounts</p>
                  <p className="font-heading text-3xl font-bold text-foreground mt-1">{cloudUserCount ?? "—"}</p>
                  <p className="text-[11px] text-accent mt-2">{cloudUserCount === null ? "Sign in through User Management" : "Registered Cloud Accounts"}</p>
                </div>
                <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                  <p className="text-xs text-muted-foreground font-semibold">Subject Notes</p>
                  <p className="font-heading text-3xl font-bold text-foreground mt-1">{notes.length}</p>
                  <p className="text-[11px] text-amber-600 mt-2">{pendingNotesCount} pending review</p>
                </div>
                <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                  <p className="text-xs text-muted-foreground font-semibold">Important Questions</p>
                  <p className="font-heading text-3xl font-bold text-foreground mt-1">{impQuestions.length}</p>
                  <p className="text-[11px] text-green-600 mt-2">{pendingQuestionsCount} pending review</p>
                </div>
                <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                  <p className="text-xs text-muted-foreground font-semibold">Contact Inquiries</p>
                  <p className="font-heading text-3xl font-bold text-foreground mt-1">{contacts.length}</p>
                  <p className="text-[11px] text-accent mt-2">{reviews.length} total reviews</p>
                </div>
              </div>

              {/* Quick Actions & Recent alerts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
                  <h3 className="font-heading font-bold text-foreground text-sm mb-3">Pending Notes Awaiting Approval</h3>
                  {pendingNotesCount === 0 ? (
                    <p className="text-xs text-muted-foreground py-6 text-center">✓ All submitted notes are approved and live.</p>
                  ) : (
                    <div className="space-y-3">
                      {notes.filter((n) => !n.is_approved).slice(0, 4).map((n) => (
                        <div key={n.id} className="flex items-center justify-between p-3 rounded-xl bg-secondary/40 text-xs">
                          <div>
                            <p className="font-bold text-foreground">{n.title}</p>
                            <p className="text-muted-foreground">{n.subject} • By {n.uploader_name || "Student"}</p>
                          </div>
                          <div className="flex gap-1.5">
                            <Button size="sm" className="h-7 text-[11px] gradient-spark text-spark-foreground border-0" onClick={() => handleApproveNote(n.id)}>
                              Approve
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 text-[11px] text-destructive" onClick={() => handleDeleteNote(n)}>
                              Reject
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
                  <h3 className="font-heading font-bold text-foreground text-sm mb-3">Recent System Alerts</h3>
                  <div className="space-y-2">
                    {notifications.slice(0, 5).map((notif) => (
                      <div key={notif.id} className="p-2.5 rounded-xl bg-secondary/30 text-xs flex items-center justify-between">
                        <span className="text-foreground">{notif.message}</span>
                        <span className="text-[10px] text-muted-foreground">{new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    ))}
                    {notifications.length === 0 && (
                      <p className="text-xs text-muted-foreground py-6 text-center">No alerts logged yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
                )
          )}

          {/* Tab: Notes Store Management */}
          {activeTab === "notes" && (() => {
            const pendingCount = notes.filter(n => !n.is_approved).length;
            const approvedCount = notes.filter(n => n.is_approved).length;
            const filteredNotes = notes.filter((note) => {
              const term = noteSearch.toLowerCase().trim();
              const matchesSearch =
                !term ||
                (note.title || "").toLowerCase().includes(term) ||
                (note.subject || "").toLowerCase().includes(term) ||
                (note.chapter || "").toLowerCase().includes(term) ||
                (note.class_level || "").toLowerCase().includes(term) ||
                (note.uploader_name || "").toLowerCase().includes(term) ||
                (note.description || "").toLowerCase().includes(term);

              const matchesSubject = noteFilterSubject === "All" || note.subject === noteFilterSubject;
              const matchesClass = noteFilterClass === "All" || note.class_level === noteFilterClass;
              const matchesStatus =
                noteFilterStatus === "all"
                  ? true
                  : noteFilterStatus === "approved"
                  ? note.is_approved
                  : !note.is_approved;

              return matchesSearch && matchesSubject && matchesClass && matchesStatus;
            });

            return (
              <div className="space-y-5">
                {/* Header & Stats */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
                  <div>
                    <h2 className="font-heading text-xl font-bold text-foreground flex items-center gap-2">
                      <FileText className="h-5 w-5 text-accent" /> Subject Notes Store
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Review, approve, edit, view, and manage all uploaded academic notes and study materials across all classes.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {pendingCount > 0 && (
                      <Button
                        size="sm"
                        onClick={handleApproveAllPendingNotes}
                        className="h-9 text-xs bg-green-600 hover:bg-green-700 text-white gap-1.5 shadow-xs cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve All Pending ({pendingCount})
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => refreshData()}
                      variant="outline"
                      className="h-9 text-xs gap-1.5 cursor-pointer"
                      title="Sync notes from database"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Refresh
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleCleanDummyNotes}
                      variant="outline"
                      className="h-9 text-xs gap-1.5 cursor-pointer text-amber-600 hover:text-amber-700 hover:bg-amber-500/10 border-amber-500/20"
                      title="Clean any remaining placeholder dummy records from database"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Purge Sample Dummies
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => setActiveTab("upload")}
                      className="h-9 gradient-spark text-spark-foreground border-0 text-xs gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" /> Direct Upload Note
                    </Button>
                  </div>
                </div>

                {/* Status Counter Pills */}
                <div className="grid grid-cols-3 gap-3">
                  <button
                    onClick={() => setNoteFilterStatus("all")}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      noteFilterStatus === "all"
                        ? "border-accent bg-accent/10 shadow-xs"
                        : "border-border bg-card hover:bg-secondary/40"
                    }`}
                  >
                    <p className="text-[11px] text-muted-foreground font-semibold uppercase tracking-wider">All Notes</p>
                    <p className="font-heading text-xl font-bold text-foreground mt-0.5">{notes.length}</p>
                  </button>

                  <button
                    onClick={() => setNoteFilterStatus("approved")}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      noteFilterStatus === "approved"
                        ? "border-green-500 bg-green-500/10 shadow-xs"
                        : "border-border bg-card hover:bg-secondary/40"
                    }`}
                  >
                    <p className="text-[11px] text-green-600 font-semibold uppercase tracking-wider">Approved & Live</p>
                    <p className="font-heading text-xl font-bold text-foreground mt-0.5">{approvedCount}</p>
                  </button>

                  <button
                    onClick={() => setNoteFilterStatus("pending")}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      noteFilterStatus === "pending"
                        ? "border-amber-500 bg-amber-500/10 shadow-xs"
                        : "border-border bg-card hover:bg-secondary/40"
                    }`}
                  >
                    <p className="text-[11px] text-amber-600 font-semibold uppercase tracking-wider">Pending Review</p>
                    <p className="font-heading text-xl font-bold text-foreground mt-0.5">{pendingCount}</p>
                  </button>
                </div>

                {/* Search, Subject & Class Filter Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="relative sm:col-span-6">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search by title, chapter, class, subject..."
                      value={noteSearch}
                      onChange={(e) => setNoteSearch(e.target.value)}
                      className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    {noteSearch && (
                      <button
                        onClick={() => setNoteSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="sm:col-span-3">
                    <select
                      value={noteFilterSubject}
                      onChange={(e) => setNoteFilterSubject(e.target.value)}
                      className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="All">All Subjects ({notes.length})</option>
                      {SUBJECTS.map((s) => (
                        <option key={s} value={s}>
                          {s} ({notes.filter((n) => n.subject === s).length})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <select
                      value={noteFilterClass}
                      onChange={(e) => setNoteFilterClass(e.target.value)}
                      className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="All">All Classes / Grades</option>
                      {EDUCATION_CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Notes List */}
                {loadingData ? (
                  <DashboardCardsSkeleton count={4} />
                ) : (
                <div className="space-y-3">
                  {filteredNotes.map((note) => {
                    const aiStatus = getNoteEffectiveAiStatus(note);
                    const statusBadgeClass =
                      aiStatus === "Approved"
                        ? "bg-green-500/10 text-green-600 border-green-500/20"
                        : aiStatus === "Rejected" || aiStatus === "Duplicate Detected"
                        ? "bg-destructive/10 text-destructive border-destructive/20"
                        : "bg-amber-500/10 text-amber-600 border-amber-500/20";

                    return (
                    <div
                      key={note.id}
                      className="group rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs transition-all hover:border-accent/40 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent">
                            {note.subject}
                          </span>
                          {note.class_level && (
                            <span className="rounded-md bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 text-[11px] font-semibold flex items-center gap-1">
                              {note.class_level}
                            </span>
                          )}
                          {note.chapter && (
                            <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                              {note.chapter}
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${statusBadgeClass}`}
                          >
                            {aiStatus === "Approved" ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" /> Approved
                              </>
                            ) : (
                              aiStatus
                            )}
                          </span>
                        </div>

                        <h4 className="font-heading font-bold text-foreground text-sm sm:text-base group-hover:text-accent transition-colors truncate">
                          {note.title}
                        </h4>

                        {note.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                            {note.description}
                          </p>
                        )}

                        {(note.ai_review_reason || note.matched_note_title || note.similarity_score) && (
                          <div className="rounded-xl border border-border/70 bg-secondary/35 px-3 py-2 text-[11px] text-muted-foreground space-y-0.5">
                            {note.similarity_score !== undefined && note.similarity_score > 0 && (
                              <p className="font-semibold text-foreground tabular-nums">
                                Similarity: {Math.round(note.similarity_score * 100)}%
                                {note.matched_note_title ? ` • Matched: "${note.matched_note_title}"` : ""}
                              </p>
                            )}
                            {note.ai_review_reason && <p>{note.ai_review_reason}</p>}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-1">
                          <span>
                            Contributed by: <strong className="text-foreground">{note.uploader_name || "Community Member"}</strong>
                          </span>
                          <span>•</span>
                          <span>{new Date(note.created_at).toLocaleDateString()}</span>
                          {note.views_count !== undefined && (
                            <>
                              <span>•</span>
                              <span className="tabular-nums">{note.views_count} views</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border">
                        {/* View Document Modal Trigger */}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1 cursor-pointer hover:bg-secondary"
                          onClick={() => setViewingNote(note)}
                          title="View PDF Document"
                        >
                          <Eye className="h-3.5 w-3.5 text-accent" /> View Note
                        </Button>

                        {/* Download Document Button */}
                        {note.file_url && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs gap-1 cursor-pointer hover:bg-secondary text-primary"
                            onClick={() => {
                              downloadNoteDocument(note.file_url!, note.file_name || `${note.title}.pdf`);
                              toast({ title: "Downloading document...", description: `${note.title}` });
                            }}
                            title="Direct Download PDF / Document"
                          >
                            <Download className="h-3.5 w-3.5" /> Download
                          </Button>
                        )}

                        {/* Direct File Link */}
                        {note.file_url && (
                          <a
                            href={note.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold border border-input bg-secondary/50 hover:bg-secondary text-foreground transition-colors cursor-pointer"
                            title="Open direct file link in new tab"
                          >
                            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                          </a>
                        )}

                        {/* Approve / Reject / Override Controls */}
                        {!note.is_approved ? (
                          <>
                            <Button
                              size="sm"
                              className="h-8 text-xs gradient-spark text-spark-foreground border-0 gap-1 shadow-xs cursor-pointer"
                              onClick={() =>
                                handleApproveNote(
                                  note.id,
                                  true,
                                  "Approved",
                                  aiStatus === "Duplicate Detected" || aiStatus === "Rejected"
                                    ? "Approved via admin override."
                                    : undefined
                                )
                              }
                              title="Approve note for public store"
                            >
                              <CheckCircle className="h-3.5 w-3.5" />
                              {aiStatus === "Duplicate Detected" || aiStatus === "Rejected" ? "Override & Approve" : "Approve"}
                            </Button>
                            {aiStatus !== "Rejected" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs text-destructive border-destructive/30 hover:bg-destructive/10 cursor-pointer"
                                onClick={() => handleApproveNote(note.id, false, "Rejected", "Rejected by admin moderator.")}
                                title="Reject note"
                              >
                                <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                              </Button>
                            )}
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-8 text-xs text-muted-foreground hover:text-amber-600 gap-1 cursor-pointer"
                            onClick={() => handleApproveNote(note.id, false, "Under AI Review")}
                            title="Set note back to pending review"
                          >
                            Unapprove
                          </Button>
                        )}

                        {/* Edit Note Button */}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1 cursor-pointer hover:bg-secondary"
                          onClick={() => handleOpenEditNote(note)}
                          title="Edit note metadata & file URL"
                        >
                          <Edit className="h-3.5 w-3.5 text-muted-foreground" /> Edit
                        </Button>

                        {/* Delete Note Button (Opens confirmation modal) */}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs text-destructive hover:bg-destructive/10 cursor-pointer"
                          onClick={() => handleDeleteNote(note)}
                          title="Permanently delete this note"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}

                  {filteredNotes.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-border p-10 text-center bg-card/50">
                      <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
                      <p className="font-heading font-bold text-foreground text-sm">No notes match your filters</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {noteSearch || noteFilterSubject !== "All" || noteFilterStatus !== "all"
                          ? "Try clearing your search query or subject filter."
                          : "No notes have been uploaded to the database yet."}
                      </p>
                      {(noteSearch || noteFilterSubject !== "All" || noteFilterStatus !== "all") && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setNoteSearch("");
                            setNoteFilterSubject("All");
                            setNoteFilterStatus("all");
                          }}
                          className="mt-3 text-xs"
                        >
                          Reset Filters
                        </Button>
                      )}
                    </div>
                  )}
                </div>
                )}
              </div>
            );
          })()}

          {/* Tab: Upload Admin Note */}
          {activeTab === "upload" && (
            <div className="max-w-xl space-y-4">
              <h2 className="font-heading text-lg font-bold text-foreground border-b border-border pb-3">
                Upload Official Curated Note
              </h2>
              <form onSubmit={handleAdminNoteUpload} className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Subject *</label>
                  <select
                    value={uploadSubject}
                    onChange={(e) => setUploadSubject(e.target.value)}
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                {uploadSubject === "Other" && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Custom Subject Name *</label>
                    <input
                      required
                      value={customSubject}
                      onChange={(e) => setCustomSubject(e.target.value)}
                      placeholder="e.g. Accountancy, Economics"
                      className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Class / Grade *</label>
                    <select
                      value={uploadClass}
                      onChange={(e) => setUploadClass(e.target.value)}
                      className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <optgroup label="Primary School">
                        <option value="Class 1">Class 1</option>
                        <option value="Class 2">Class 2</option>
                        <option value="Class 3">Class 3</option>
                        <option value="Class 4">Class 4</option>
                        <option value="Class 5">Class 5</option>
                      </optgroup>
                      <optgroup label="Middle School">
                        <option value="Class 6">Class 6</option>
                        <option value="Class 7">Class 7</option>
                        <option value="Class 8">Class 8</option>
                      </optgroup>
                      <optgroup label="Secondary School (SEE / Matric)">
                        <option value="Class 9">Class 9</option>
                        <option value="Class 10 (SEE / Matric)">Class 10 (SEE / Matric)</option>
                      </optgroup>
                      <optgroup label="Higher Secondary (+2 / Intermediate)">
                        <option value="Class 11 (+2 / Intermediate)">Class 11 (+2 / Intermediate)</option>
                        <option value="Class 12 (+2 / Higher Secondary)">Class 12 (+2 / Higher Secondary)</option>
                      </optgroup>
                      <optgroup label="Higher Education & Competitive">
                        <option value="Bachelor / Undergraduate (B.Tech / B.Sc / B.Com / B.A / BCA / MBBS)">Bachelor / Undergraduate</option>
                        <option value="Master / Postgraduate (M.Tech / M.Sc / M.Com / M.A / MBA / MCA)">Master / Postgraduate</option>
                        <option value="Competitive Exams (JEE / NEET / UPSC / GATE / IOE / CEE / Loksewa)">Competitive Exams (JEE / NEET / UPSC / GATE)</option>
                        <option value="Other Higher Education">Other Higher Education / Custom</option>
                      </optgroup>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Chapter / Unit *</label>
                    <input
                      required
                      value={uploadChapter}
                      onChange={(e) => setUploadChapter(e.target.value)}
                      placeholder="e.g. Chapter 1 - Units and Measurements"
                      className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                {uploadClass === "Other Higher Education" && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Specify Degree / Class Name *</label>
                    <input
                      required
                      value={customUploadClass}
                      onChange={(e) => setCustomUploadClass(e.target.value)}
                      placeholder="e.g. CA Inter, BBA 3rd Sem, Diploma"
                      className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Note Title *</label>
                  <input
                    required
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g. Complete Mechanics Derivations & Numerical Sheets"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Description & Key Topics</label>
                  <textarea
                    value={uploadDesc}
                    onChange={(e) => setUploadDesc(e.target.value)}
                    placeholder="Detailed summary of content..."
                    rows={3}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Attach File (PDF / Doc)</label>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png"
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-accent/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-accent cursor-pointer"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Or Direct PDF URL</label>
                  <input
                    type="url"
                    value={uploadFileUrl}
                    onChange={(e) => setUploadFileUrl(e.target.value)}
                    placeholder="https://example.com/notes.pdf"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <Button type="submit" disabled={uploadingNote} className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11">
                  {uploadingNote ? "Publishing Note..." : "Publish Admin Note Immediately"}
                </Button>
              </form>
            </div>
          )}

          {/* Tab: Important Questions Management */}
          {activeTab === "questions" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
                <h2 className="font-heading text-lg font-bold text-foreground">Important Questions Store ({impQuestions.length})</h2>
              </div>

              {/* Direct Add Question Form */}
              <form onSubmit={handleAdminAddQuestion} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-xs">
                <h3 className="font-heading font-bold text-sm text-foreground">Add New Important Question (Admin)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={qSubject}
                    onChange={(e) => setQSubject(e.target.value)}
                    className="h-10 rounded-lg border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <input
                    value={qClass}
                    onChange={(e) => setQClass(e.target.value)}
                    placeholder="Class (e.g. 11)"
                    className="h-10 rounded-lg border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <input
                    value={qChapter}
                    onChange={(e) => setQChapter(e.target.value)}
                    placeholder="Chapter"
                    className="h-10 rounded-lg border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <textarea
                  required
                  value={qQuestion}
                  onChange={(e) => setQQuestion(e.target.value)}
                  placeholder="Question / Problem statement..."
                  rows={2}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
                <textarea
                  required
                  value={qAnswer}
                  onChange={(e) => setQAnswer(e.target.value)}
                  placeholder="Complete solution & step-by-step answer..."
                  rows={4}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none font-mono"
                />
                <Button type="submit" disabled={addingQ} className="gradient-spark text-spark-foreground border-0 text-xs h-9">
                  {addingQ ? "Adding..." : "Add to Question Store"}
                </Button>
              </form>

              {/* Questions List */}
              {loadingData ? (
                <DashboardListSkeleton count={4} />
              ) : (
              <div className="space-y-3">
                {impQuestions.map((q) => (
                  <div key={q.id} className="rounded-2xl border border-border bg-card p-4 shadow-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="rounded-md bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">{q.subject}</span>
                          <span className="text-xs text-muted-foreground">Class {q.class || "11"} • {q.chapter}</span>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            q.is_approved ? "bg-green-500/10 text-green-600" : "bg-amber-500/10 text-amber-600"
                          }`}>
                            {q.is_approved ? "Approved" : "Pending"}
                          </span>
                        </div>
                        <p className="font-bold text-foreground text-sm">{q.question}</p>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{q.answer}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!q.is_approved ? (
                          <Button size="sm" className="h-7 text-xs gradient-spark text-spark-foreground border-0" onClick={() => handleApproveQuestion(q.id)}>
                            Approve
                          </Button>
                        ) : (
                          <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={() => handleApproveQuestion(q.id, false)}>
                            Unapprove
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => handleDeleteQuestion(q)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {activeTab === "users" && (
            <div className="space-y-6 mb-6">
              <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-heading text-lg font-bold text-foreground">
                      Database Users & Backup Import ({users.length})
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Manage Supabase student/admin accounts or import your backup profiles, roles, and site settings into PostgreSQL.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleImportBackup()}
                      disabled={importingBackup}
                      className="gradient-spark text-spark-foreground border-0 text-xs h-9"
                    >
                      {importingBackup ? "Importing..." : "Import Full Backup Data"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowCustomBackupInput((v) => !v)}
                      className="text-xs h-9"
                    >
                      {showCustomBackupInput ? "Hide CSV Box" : "Paste Custom CSV"}
                    </Button>
                  </div>
                </div>

                {showCustomBackupInput && (
                  <div className="space-y-2 rounded-xl border border-border bg-secondary/20 p-4">
                    <label className="block text-xs font-semibold text-foreground">
                      Paste semicolon-separated (;) backup CSV (site_settings / user_roles / profiles)
                    </label>
                    <textarea
                      rows={5}
                      value={customBackupCsv}
                      onChange={(e) => setCustomBackupCsv(e.target.value)}
                      placeholder="id;user_id;full_name;email;avatar_url;is_blocked;created_at;updated_at;ssid"
                      className="w-full rounded-lg border border-input bg-background p-2.5 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <Button
                      size="sm"
                      disabled={importingBackup || !customBackupCsv.trim()}
                      onClick={() => handleImportBackup(customBackupCsv)}
                      className="text-xs"
                    >
                      {importingBackup ? "Importing..." : "Run Custom CSV Import"}
                    </Button>
                  </div>
                )}

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="Search by name, email, SSID (e.g. SS-000001), or role..."
                    className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div className="space-y-2.5">
                  {users
                    .filter((u) => {
                      const q = userSearchQuery.toLowerCase().trim();
                      if (!q) return true;
                      return (
                        (u.full_name || "").toLowerCase().includes(q) ||
                        (u.email || "").toLowerCase().includes(q) ||
                        (u.ssid || "").toLowerCase().includes(q) ||
                        (u.role || "").toLowerCase().includes(q)
                      );
                    })
                    .map((u) => (
                      <div
                        key={u.id || u.user_id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-10 w-10 rounded-full bg-accent/10 border border-border flex items-center justify-center overflow-hidden shrink-0">
                            {u.avatar_url ? (
                              <img src={u.avatar_url} alt={u.full_name} className="h-full w-full object-cover" />
                            ) : (
                              <span className="text-xs font-bold text-accent">
                                {(u.full_name || u.email || "S").charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-sm text-foreground truncate">{u.full_name || "Student"}</span>
                              {u.ssid && (
                                <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                                  {u.ssid}
                                </span>
                              )}
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                  u.role === "admin"
                                    ? "bg-amber-500/15 text-amber-600"
                                    : "bg-accent/10 text-accent"
                                }`}
                              >
                                {u.role}
                              </span>
                              {u.is_blocked && (
                                <span className="rounded-md bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                                  Blocked
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => handleToggleBlock(u.id || u.user_id, !!u.is_blocked)}
                          >
                            <Ban className="h-3.5 w-3.5 mr-1" />
                            {u.is_blocked ? "Unblock" : "Block"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs text-destructive"
                            onClick={() => handleDeleteUser(u)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* Cloud account management stays mounted to keep the count and subscription current. */}
          <CloudUserManagement visible={activeTab === "users"} onCountChange={setCloudUserCount} />

          {/* Tab: Create Student User */}
          {activeTab === "create-user" && (
            <div className="max-w-lg space-y-4">
              <h2 className="font-heading text-lg font-bold text-foreground border-b border-border pb-3">Register Student Account</h2>
              <form onSubmit={handleCreateUser} className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Full Name</label>
                  <input
                    required
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="e.g. Aashu Sharma"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Contact Number</label>
                    <input
                      required
                      type="tel"
                      value={newUserPhone}
                      onChange={(e) => setNewUserPhone(e.target.value)}
                      placeholder="+977 98XXXXXXXX"
                      className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Email Address</label>
                    <input
                      required
                      type="email"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      placeholder="student@example.com"
                      className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Class / Grade</label>
                    <select
                      value={newUserGrade}
                      onChange={(e) => setNewUserGrade(e.target.value)}
                      className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="Class 11">Class 11</option>
                      <option value="Class 12">Class 12</option>
                      <option value="Bachelor / Engineering">Bachelor / Engineering</option>
                      <option value="General Science">General Science</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Favorite Subject</label>
                    <select
                      value={newUserFavSubject}
                      onChange={(e) => setNewUserFavSubject(e.target.value)}
                      className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="Physics">Physics</option>
                      <option value="Chemistry">Chemistry</option>
                      <option value="Mathematics">Mathematics</option>
                      <option value="Biology">Biology</option>
                      <option value="Computer Science">Computer Science</option>
                      <option value="English">English</option>
                      <option value="Nepali">Nepali</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Initial Password</label>
                  <input
                    required
                    type="password"
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    placeholder="••••••••"
                    minLength={6}
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <Button type="submit" disabled={creatingUser} className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11">
                  {creatingUser ? "Creating Account..." : "Create Student Account"}
                </Button>
              </form>
            </div>
          )}

          {/* Tab: Reviews Management */}
          {activeTab === "reviews" && (
            <div className="space-y-4">
              <h2 className="font-heading text-lg font-bold text-foreground border-b border-border pb-3">Student Reviews ({reviews.length})</h2>
              {loadingData ? (
                <DashboardListSkeleton count={4} />
              ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-foreground text-sm">{r.reviewer_name || "Student"}</span>
                        <div className="flex text-amber-500">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`h-3.5 w-3.5 ${i < r.rating ? "fill-amber-400" : "text-muted-foreground/30"}`} />
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">"{r.message}"</p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-border flex items-center justify-between">
                      <span className="text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</span>
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => handleDeleteReview(r.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {/* Tab: Contact Inquiries */}
          {activeTab === "contacts" && (
            <div className="space-y-4">
              <h2 className="font-heading text-lg font-bold text-foreground border-b border-border pb-3">Student Contact Inquiries ({contacts.length})</h2>
              {loadingData ? (
                <DashboardListSkeleton count={4} />
              ) : (
              <div className="space-y-3">
                {contacts.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-foreground text-sm">{c.name}</span>
                        <span className="text-xs text-muted-foreground ml-2">({c.email})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {!c.is_read && (
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleMarkContactRead(c.id)}>
                            Mark Read
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => handleDeleteContact(c.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-accent">{c.subject}</p>
                    <p className="text-xs text-foreground leading-relaxed bg-secondary/30 p-3 rounded-xl">{c.message}</p>
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {/* Tab: Announcement Notice Board */}
          {activeTab === "notices" && (
            <div className="space-y-6">
              <h2 className="font-heading text-lg font-bold text-foreground border-b border-border pb-3">Official Announcement Board</h2>
              <form onSubmit={handlePostNotice} className="max-w-xl space-y-3 rounded-2xl border border-border bg-card p-5 shadow-xs">
                <h3 className="font-bold text-sm text-foreground">Post New Announcement</h3>
                <input
                  required
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="Announcement Title"
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <textarea
                  required
                  value={noticeContent}
                  onChange={(e) => setNoticeContent(e.target.value)}
                  placeholder="Announcement details..."
                  rows={3}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
                <Button type="submit" disabled={postingNotice} className="gradient-spark text-spark-foreground border-0 text-xs h-9">
                  {postingNotice ? "Posting..." : "Post Announcement"}
                </Button>
              </form>

              {loadingData ? (
                <DashboardListSkeleton count={3} />
              ) : (
              <div className="space-y-3">
                {notices.map((n) => (
                  <div key={n.id} className="rounded-2xl border border-border bg-card p-4 shadow-xs flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-foreground text-sm">{n.title}</h4>
                      <p className="text-xs text-muted-foreground mt-1">{n.content}</p>
                      <p className="text-[10px] text-muted-foreground mt-2">{new Date(n.created_at).toLocaleDateString()}</p>
                    </div>
                    <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => handleDeleteNotice(n.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {/* Tab: Dispatch Warning */}
          {activeTab === "warnings" && (
            <div className="max-w-xl space-y-4">
              <h2 className="font-heading text-lg font-bold text-foreground border-b border-border pb-3">Dispatch Warning / Notice to Student</h2>
              <form onSubmit={handleSendWarning} className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Select Recipient Student</label>
                  <select
                    value={warningUserId}
                    onChange={(e) => setWarningUserId(e.target.value)}
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">-- Select Student Account --</option>
                    {users.map((u) => (
                      <option key={u.user_id || u.id} value={u.user_id || u.id}>
                        {u.full_name || "Student"} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Message Type</label>
                  <select
                    value={warningType}
                    onChange={(e) => setWarningType(e.target.value as any)}
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="warning">Account Warning</option>
                    <option value="notice">Official Notice</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Message Content</label>
                  <textarea
                    required
                    value={warningMessage}
                    onChange={(e) => setWarningMessage(e.target.value)}
                    placeholder="Type the message to display on the student's profile..."
                    rows={4}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                </div>

                <Button type="submit" disabled={sendingWarning} className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11">
                  {sendingWarning ? "Dispatching..." : "Send Message to Student"}
                </Button>
              </form>
            </div>
          )}

          {/* Tab: Chat with Students */}
          {activeTab === "chat" && (
            <div className="space-y-4">
              <h2 className="font-heading text-lg font-bold text-foreground border-b border-border pb-3">Admin Peer Chat Support</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[500px]">
                {/* User list */}
                <div className="rounded-2xl border border-border bg-card p-3 overflow-y-auto space-y-1">
                  <p className="text-xs font-bold text-muted-foreground px-2 py-1">Students</p>
                  {users.map((u) => (
                    <button
                      key={u.user_id || u.id}
                      onClick={() => loadChatWith(u)}
                      className={`w-full text-left p-2 rounded-xl text-xs flex items-center gap-2 transition-colors ${
                        selectedChatUser?.user_id === (u.user_id || u.id)
                          ? "bg-accent/10 text-accent font-bold"
                          : "hover:bg-secondary text-foreground"
                      }`}
                    >
                      <div className="h-7 w-7 rounded-full bg-secondary flex items-center justify-center font-bold">
                        {u.full_name?.charAt(0) || "S"}
                      </div>
                      <div className="truncate">
                        <p className="truncate font-semibold">{u.full_name || "Student"}</p>
                        <p className="truncate text-[10px] text-muted-foreground">{u.email}</p>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Chat view */}
                <div className="md:col-span-2 rounded-2xl border border-border bg-card flex flex-col justify-between overflow-hidden">
                  {selectedChatUser ? (
                    <>
                      <div className="p-3 border-b border-border bg-secondary/20 flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-accent/10 text-accent flex items-center justify-center font-bold text-xs">
                          {selectedChatUser.full_name?.charAt(0) || "S"}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-foreground">{selectedChatUser.full_name || "Student"}</p>
                          <p className="text-[10px] text-muted-foreground">{selectedChatUser.email}</p>
                        </div>
                      </div>

                      <div className="flex-1 p-4 overflow-y-auto space-y-2">
                        {chatMessages.map((m) => {
                          const isMe = m.sender_id === user?.id;
                          return (
                            <div key={m.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                              <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                                isMe ? "gradient-spark text-spark-foreground" : "bg-secondary text-foreground"
                              }`}>
                                {m.message}
                              </div>
                            </div>
                          );
                        })}
                        {chatMessages.length === 0 && (
                          <p className="text-xs text-muted-foreground text-center py-10">No messages yet. Send a greeting to start chatting.</p>
                        )}
                      </div>

                      <form onSubmit={handleSendAdminChat} className="p-3 border-t border-border flex gap-2">
                        <input
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Type a message..."
                          className="flex-1 h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <Button type="submit" size="sm" className="gradient-spark text-spark-foreground border-0 h-9">
                          <Send className="h-3.5 w-3.5" />
                        </Button>
                      </form>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-center p-6 text-muted-foreground text-xs">
                      <MessageSquare className="h-8 w-8 mb-2 opacity-50" />
                      Select a student from the left panel to begin chatting.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab: System Alerts */}
          {activeTab === "notifications" && (
            <div className="space-y-4">
              <h2 className="font-heading text-lg font-bold text-foreground border-b border-border pb-3">Admin Activity & Login Alerts ({notifications.length})</h2>
              {loadingData ? (
                <DashboardListSkeleton count={4} />
              ) : (
              <div className="space-y-2">
                {notifications.map((n) => (
                  <div key={n.id} className="p-3 rounded-xl border border-border bg-card text-xs flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-foreground">{n.message}</p>
                      <p className="text-[10px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</p>
                    </div>
                    {!n.is_read && (
                      <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => markNotificationRead(n.id)}>
                        Mark Read
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {/* Tab: Cloudflare R2 Storage Console */}
          {activeTab === "r2-storage" && <AdminStorageConsole />}

          {/* Tab: Site, Copyright, Points & Founder Settings */}
          {activeTab === "settings" && (
            <div className="max-w-2xl space-y-5">
              <div className="border-b border-border pb-3">
                <h2 className="font-heading text-lg font-bold text-foreground">
                  Website, Copyright, Rewards & Founder Settings
                </h2>
                <p className="text-xs text-muted-foreground">
                  Customize global website branding, dynamic footer copyright text, student reward point values, and founder photo (up to 200 MB).
                </p>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xs">
                {/* Website Branding & Dynamic Copyright */}
                <div className="space-y-4">
                  <h3 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-accent" /> Website & Dynamic Copyright Footer
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Website Name</label>
                      <input
                        required
                        value={websiteName}
                        onChange={(e) => setWebsiteName(e.target.value)}
                        placeholder="StudySpark"
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Copyright Year</label>
                      <input
                        required
                        value={copyrightYear}
                        onChange={(e) => setCopyrightYear(e.target.value)}
                        placeholder="2026"
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Copyright Statement</label>
                    <input
                      value={copyrightText}
                      onChange={(e) => setCopyrightText(e.target.value)}
                      placeholder="All rights reserved."
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      Footer preview: © {copyrightYear || new Date().getFullYear()} {websiteName || "StudySpark"}. {copyrightText || "All rights reserved."}
                    </p>
                  </div>
                </div>

                {/* Configurable Student Reward Points */}
                <div className="space-y-4 pt-4 border-t border-border">
                  <h3 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                    <Star className="h-4 w-4 text-amber-500" /> Student Reward Points Configuration
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">New Registration Bonus</label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={pointsConfig.registration_points}
                        onChange={(e) =>
                          setPointsConfig((p) => ({ ...p, registration_points: Number(e.target.value) || 0 }))
                        }
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Approved Note Upload</label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={pointsConfig.note_upload_points}
                        onChange={(e) =>
                          setPointsConfig((p) => ({ ...p, note_upload_points: Number(e.target.value) || 0 }))
                        }
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Successful Referral</label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={pointsConfig.referral_points}
                        onChange={(e) =>
                          setPointsConfig((p) => ({ ...p, referral_points: Number(e.target.value) || 0 }))
                        }
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Unique Note Download</label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={pointsConfig.note_download_points}
                        onChange={(e) =>
                          setPointsConfig((p) => ({ ...p, note_download_points: Number(e.target.value) || 0 }))
                        }
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  </div>
                </div>

                {/* Founder Profile */}
                <div className="space-y-4 pt-4 border-t border-border">
                  <h3 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                    <Shield className="h-4 w-4 text-accent" /> Founder Information & Photo (Up to 200 MB)
                  </h3>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Founder Full Name</label>
                    <input
                      required
                      value={founderName}
                      onChange={(e) => setFounderName(e.target.value)}
                      placeholder="Mohamad Osiullah"
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Founder Institution / College</label>
                    <input
                      value={founderInstitution}
                      onChange={(e) => setFounderInstitution(e.target.value)}
                      placeholder="Class 11 — NSS (NIST), Lainchaur"
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Class / Grade Level</label>
                      <input
                        value={founderClass}
                        onChange={(e) => setFounderClass(e.target.value)}
                        placeholder="Class 11 & 12 Science"
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Address / City</label>
                      <input
                        value={founderAddress}
                        onChange={(e) => setFounderAddress(e.target.value)}
                        placeholder="Kathmandu, Nepal"
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Founder Official Email</label>
                    <input
                      required
                      type="email"
                      value={founderEmail}
                      onChange={(e) => setFounderEmail(e.target.value)}
                      placeholder="mdasiullah195@gmail.com"
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-foreground">
                      Founder Photo (Supports up to 200 MB)
                    </label>
                    {founderPhotoUrl && (
                      <div className="flex items-center gap-3 rounded-xl border border-border bg-secondary/30 p-2.5">
                        <img
                          src={founderPhotoUrl}
                          alt="Current Founder Photo"
                          className="h-12 w-12 rounded-xl object-cover ring-1 ring-border"
                        />
                        <div className="min-w-0 flex-1 text-xs">
                          <p className="font-semibold text-foreground">Current Founder Photo</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {founderPhotoFile
                              ? `Pending replacement: ${founderPhotoFile.name} (${(founderPhotoFile.size / (1024 * 1024)).toFixed(2)} MB)`
                              : founderPhotoUrl.startsWith("data:")
                              ? "Optimized & saved in site settings"
                              : "Saved in Supabase / Cloudflare R2"}
                          </p>
                        </div>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFounderPhotoSelect(e.target.files?.[0] || null)}
                      className="w-full text-xs text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-accent/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-accent cursor-pointer"
                    />
                    {founderPhotoError && (
                      <p className="text-xs text-destructive font-medium">{founderPhotoError}</p>
                    )}
                    {savingSettings && founderPhotoProgress > 0 && (
                      <div className="space-y-1 rounded-xl border border-accent/20 bg-accent/5 p-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-foreground tabular-nums">
                          <span>{founderPhotoProgressMsg || "Uploading founder photo..."}</span>
                          <span>{founderPhotoProgress}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full gradient-spark transition-all duration-200"
                            style={{ width: `${founderPhotoProgress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <Button type="submit" disabled={savingSettings} className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11">
                  {savingSettings ? "Saving & Uploading..." : "Save & Update Site Settings"}
                </Button>
              </form>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* =========================================================================
          VIEW NOTE DOCUMENT MODAL (Integrated Viewer with Zoom, Rotation & Download)
          ========================================================================= */}
      <DocumentViewerModal
        note={viewingNote}
        isOpen={!!viewingNote}
        onClose={() => setViewingNote(null)}
        documentUrl={viewingNote?.file_url}
        documentTitle={viewingNote?.title}
        subject={viewingNote?.subject}
        chapter={viewingNote?.chapter}
        classLevel={viewingNote?.class_level}
        uploaderName={viewingNote?.uploader_name}
        description={viewingNote?.description}
        fileName={viewingNote?.file_name}
      />

      {/* =========================================================================
          EDIT NOTE MODAL
          ========================================================================= */}
      {editingNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs">
          <div className="relative w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl border border-border bg-card shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-border bg-secondary/20">
              <div>
                <h3 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
                  <Edit className="h-4 w-4 text-accent" /> Edit Note Information
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">Update note title, subject, chapter, or replace the attached file.</p>
              </div>
              <button
                onClick={() => setEditingNote(null)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNoteEdit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Subject *</label>
                  <select
                    value={editNoteSubject}
                    onChange={(e) => setEditNoteSubject(e.target.value)}
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Class / Grade *</label>
                  <select
                    value={editNoteClass}
                    onChange={(e) => setEditNoteClass(e.target.value)}
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {EDUCATION_CLASSES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Chapter / Unit *</label>
                <input
                  required
                  value={editNoteChapter}
                  onChange={(e) => setEditNoteChapter(e.target.value)}
                  placeholder="e.g. Chapter 1 - Units and Measurements"
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Note Title *</label>
                <input
                  required
                  value={editNoteTitle}
                  onChange={(e) => setEditNoteTitle(e.target.value)}
                  placeholder="e.g. Complete Mechanics Derivations & Formulas"
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Description & Key Topics</label>
                <textarea
                  value={editNoteDesc}
                  onChange={(e) => setEditNoteDesc(e.target.value)}
                  placeholder="Summary of note content..."
                  rows={3}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Direct File / PDF URL</label>
                <input
                  type="url"
                  value={editNoteFileUrl}
                  onChange={(e) => setEditNoteFileUrl(e.target.value)}
                  placeholder="https://example.com/note.pdf"
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Or Upload New Replacement File</label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png"
                  onChange={(e) => setEditNoteFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-accent/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-accent cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingNote(null)}
                  className="text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingEditNote}
                  className="gradient-spark text-spark-foreground border-0 text-xs font-semibold shadow-xs cursor-pointer"
                >
                  {savingEditNote ? "Saving Changes..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          DELETE NOTE CONFIRMATION MODAL (Reliable, No window.confirm)
          ========================================================================= */}
      {noteToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl border border-destructive/30 bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-destructive mb-3">
              <div className="p-2.5 rounded-full bg-destructive/10">
                <AlertTriangle className="h-6 w-6 text-destructive" />
              </div>
              <div>
                <h3 className="font-heading text-lg font-bold text-foreground">Delete Note Permanently</h3>
                <p className="text-xs text-muted-foreground">This action cannot be undone.</p>
              </div>
            </div>

            <p className="text-xs text-foreground/90 leading-relaxed bg-secondary/30 p-3.5 rounded-xl border border-border/50 mb-4">
              Are you sure you want to permanently delete <strong className="text-foreground">"{noteToDelete.title}"</strong> ({noteToDelete.subject})? It will be removed from the store and student access immediately.
            </p>

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setNoteToDelete(null)}
                disabled={isDeletingNote}
                className="text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmDeleteNote}
                disabled={isDeletingNote}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-semibold gap-1.5 shadow-xs cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isDeletingNote ? "Deleting Note..." : "Yes, Delete Note"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          DELETE USER CONFIRMATION MODAL
          ========================================================================= */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl border border-destructive/30 bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-destructive mb-3">
              <div className="p-2.5 rounded-full bg-destructive/10">
                <AlertTriangle className="h-6 w-6 text-destructive" />
              </div>
              <div>
                <h3 className="font-heading text-lg font-bold text-foreground">Remove User Account</h3>
                <p className="text-xs text-muted-foreground">Delete user profile from database.</p>
              </div>
            </div>

            <p className="text-xs text-foreground/90 leading-relaxed bg-secondary/30 p-3.5 rounded-xl border border-border/50 mb-4">
              Are you sure you want to remove user <strong className="text-foreground">{userToDelete.full_name || userToDelete.email}</strong>?
            </p>

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUserToDelete(null)}
                disabled={isDeletingUser}
                className="text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmDeleteUser}
                disabled={isDeletingUser}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-semibold gap-1.5 shadow-xs cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isDeletingUser ? "Removing..." : "Remove User"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          DELETE QUESTION CONFIRMATION MODAL
          ========================================================================= */}
      {qToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl border border-destructive/30 bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-destructive mb-3">
              <div className="p-2.5 rounded-full bg-destructive/10">
                <AlertTriangle className="h-6 w-6 text-destructive" />
              </div>
              <div>
                <h3 className="font-heading text-lg font-bold text-foreground">Delete Question</h3>
                <p className="text-xs text-muted-foreground">Remove from Important Questions store.</p>
              </div>
            </div>

            <p className="text-xs text-foreground/90 leading-relaxed bg-secondary/30 p-3.5 rounded-xl border border-border/50 mb-4">
              Are you sure you want to delete question <strong className="text-foreground">"{qToDelete.question.slice(0, 60)}..."</strong>?
            </p>

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQToDelete(null)}
                disabled={isDeletingQ}
                className="text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmDeleteQuestion}
                disabled={isDeletingQ}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-semibold gap-1.5 shadow-xs cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isDeletingQ ? "Deleting..." : "Delete Question"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
