import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Send, MessageSquare, Users, UserPlus, Check, X, Search, Image as ImageIcon, Sparkles } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAllUsers,
  getChatMessagesBetween,
  sendChatMessage,
  getChatRequestsForUser,
  sendChatRequest,
  updateChatRequestStatus
} from "@/integrations/firebase/db";
import { storage } from "@/integrations/firebase/config";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import type { UserProfile, ChatMessageItem } from "@/integrations/firebase/types";

const Chat = () => {
  const { user, profile, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeSection, setActiveSection] = useState<"admin" | "users">("admin");
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState("");
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const lastThreadKeyRef = useRef<string>("");
  const lastMsgCountRef = useRef<number>(0);
  const [userSearch, setUserSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
    }
  }, [user, navigate]);

  // Fetch all users
  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-chat"],
    enabled: !!user,
    queryFn: () => getAllUsers(),
  });

  // Admin user
  const adminProfile = allUsers.find(
    (u) => u.role === "admin" || u.email === "mdasiullah195@gmail.com" || u.email === "mohamadosiullah@gmail.com"
  );

  // Deep linking with ?with=userId
  useEffect(() => {
    const chatWith = searchParams.get("with");
    if (chatWith && allUsers.length > 0) {
      const found = allUsers.find((u) => u.user_id === chatWith || u.id === chatWith);
      if (found) {
        setSelectedUser(found);
        if (found.role === "admin") {
          setActiveSection("admin");
        } else {
          setActiveSection("users");
        }
      }
    } else if (!selectedUser && adminProfile && activeSection === "admin" && user?.uid !== adminProfile.user_id) {
      setSelectedUser(adminProfile);
    }
  }, [searchParams, allUsers, adminProfile]);

  // Chat requests
  const { data: chatRequests = [] } = useQuery({
    queryKey: ["chat-requests", user?.uid],
    enabled: !!user,
    queryFn: () => (user ? getChatRequestsForUser(user.uid) : []),
    refetchInterval: 5000,
  });

  const pendingForMe = chatRequests.filter(
    (r) => r.receiver_id === user?.uid && r.status === "pending"
  );

  // Polling / fetching active messages without triggering page-level scrolls
  const fetchActiveMessages = async () => {
    if (!user || !selectedUser) return;
    const otherId = selectedUser.user_id || selectedUser.id || "";
    const msgs = await getChatMessagesBetween(user.uid, otherId);
    setMessages((prev) => {
      if (
        prev.length === msgs.length &&
        prev[prev.length - 1]?.id === msgs[msgs.length - 1]?.id
      ) {
        return prev;
      }
      return msgs;
    });
  };

  useEffect(() => {
    void fetchActiveMessages();
    const interval = setInterval(() => void fetchActiveMessages(), 3000);
    return () => clearInterval(interval);
  }, [selectedUser, user]);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const threadKey = selectedUser?.user_id || selectedUser?.id || "";
    const threadChanged = threadKey !== lastThreadKeyRef.current;
    const hasNewMessages = messages.length > lastMsgCountRef.current;

    if (threadChanged || hasNewMessages) {
      el.scrollTop = el.scrollHeight;
    }
    lastThreadKeyRef.current = threadKey;
    lastMsgCountRef.current = messages.length;
  }, [messages, selectedUser]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedUser || !input.trim()) return;

    const otherId = selectedUser.user_id || selectedUser.id || "";
    const text = input.trim();
    setInput("");

    try {
      await sendChatMessage({
        sender_id: user.uid,
        receiver_id: otherId,
        message: text,
        created_at: new Date().toISOString(),
      });
      await fetchActiveMessages();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Message failed", description: err.message });
    }
  };

  const handleImageUpload = async (file: File) => {
    if (!user || !selectedUser) return;
    setUploading(true);
    try {
      let imageUrl = "";
      try {
        const fileRef = ref(storage, `chat_media/${user.uid}_${Date.now()}_${file.name}`);
        const snap = await uploadBytes(fileRef, file);
        imageUrl = await getDownloadURL(snap.ref);
      } catch {
        imageUrl = await new Promise((res) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result as string);
          reader.readAsDataURL(file);
        });
      }

      await sendChatMessage({
        sender_id: user.uid,
        receiver_id: selectedUser.user_id || selectedUser.id || "",
        message: "Shared an image",
        image_url: imageUrl,
        created_at: new Date().toISOString(),
      });
      await fetchActiveMessages();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Image upload failed", description: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleSendRequest = async (targetUserId: string) => {
    if (!user) return;
    try {
      await sendChatRequest(user.uid, targetUserId);
      toast({ title: "Chat request sent!" });
      queryClient.invalidateQueries({ queryKey: ["chat-requests"] });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Request failed", description: err.message });
    }
  };

  const handleAcceptRequest = async (requestId: string, senderId: string) => {
    await updateChatRequestStatus(requestId, "accepted");
    toast({ title: "Request accepted!" });
    queryClient.invalidateQueries({ queryKey: ["chat-requests"] });
    const u = allUsers.find((x) => x.user_id === senderId || x.id === senderId);
    if (u) setSelectedUser(u);
  };

  const filteredUsers = allUsers.filter(
    (u) =>
      u.user_id !== user?.uid &&
      u.id !== user?.uid &&
      ((u.full_name || "").toLowerCase().includes(userSearch.toLowerCase()) ||
        (u.email || "").toLowerCase().includes(userSearch.toLowerCase()))
  );

  return (
    <div className="min-h-screen py-8">
      <div className="section-container">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-semibold mb-2">
              <Sparkles className="h-3.5 w-3.5" /> Peer Study & Direct Admin Chat
            </div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-foreground">
              StudySpark <span className="text-gradient">Messenger</span>
            </h1>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 h-[calc(100dvh-11rem)] min-h-[540px] max-h-[680px] rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
          {/* Left panel: Contacts and Requests */}
          <div className="border-b lg:border-b-0 lg:border-r border-border p-4 flex flex-col justify-between bg-card min-h-0 overflow-hidden max-h-[240px] lg:max-h-none">
            <div>
              {/* Section Toggle */}
              <div className="flex gap-2 p-1 bg-secondary rounded-xl mb-4">
                <button
                  onClick={() => {
                    setActiveSection("admin");
                    if (adminProfile) setSelectedUser(adminProfile);
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    activeSection === "admin"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Admin Support
                </button>
                <button
                  onClick={() => setActiveSection("users")}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    activeSection === "users"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Student Peers
                </button>
              </div>

              {/* Pending Requests */}
              {pendingForMe.length > 0 && (
                <div className="mb-4 space-y-2">
                  <p className="text-[11px] font-bold text-accent uppercase tracking-wider">Pending Requests</p>
                  {pendingForMe.map((r) => {
                    const sender = allUsers.find((x) => x.user_id === r.sender_id || x.id === r.sender_id);
                    return (
                      <div key={r.id} className="flex items-center justify-between p-2 rounded-xl bg-accent/5 border border-accent/20 text-xs">
                        <span className="font-medium truncate">{sender?.full_name || "Student"}</span>
                        <Button size="sm" className="h-6 text-[10px] gradient-spark text-spark-foreground border-0" onClick={() => handleAcceptRequest(r.id, r.sender_id)}>
                          Accept
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* User search when on peer tab */}
              {activeSection === "users" && (
                <div className="relative mb-3">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search peers..."
                    className="h-8 w-full rounded-lg border border-input bg-background pl-8 pr-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              )}

              {/* Contacts list */}
              <div className="space-y-1 overflow-y-auto max-h-[420px]">
                {activeSection === "admin" ? (
                  adminProfile ? (
                    <button
                      onClick={() => setSelectedUser(adminProfile)}
                      className={`w-full text-left p-3 rounded-xl text-xs flex items-center gap-3 transition-colors ${
                        selectedUser?.user_id === adminProfile.user_id
                          ? "bg-accent/10 text-accent font-bold"
                          : "hover:bg-secondary text-foreground"
                      }`}
                    >
                      <div className="h-9 w-9 rounded-xl bg-accent/20 text-accent flex items-center justify-center font-bold text-sm">
                        👑
                      </div>
                      <div>
                        <p className="font-bold">{adminProfile.full_name || "Mohammad Osiullah (Admin)"}</p>
                        <p className="text-[11px] text-muted-foreground">Official Admin Support</p>
                      </div>
                    </button>
                  ) : (
                    <p className="text-xs text-muted-foreground text-center py-6">Admin support online.</p>
                  )
                ) : (
                  filteredUsers.map((u) => {
                    const isSelected = selectedUser?.user_id === (u.user_id || u.id);
                    return (
                      <button
                        key={u.user_id || u.id}
                        onClick={() => setSelectedUser(u)}
                        className={`w-full text-left p-2.5 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors ${
                          isSelected ? "bg-accent/10 text-accent font-bold" : "hover:bg-secondary text-foreground"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <div className="h-7 w-7 rounded-full bg-secondary flex items-center justify-center font-bold text-xs shrink-0">
                            {u.full_name?.charAt(0) || "S"}
                          </div>
                          <div className="truncate">
                            <p className="truncate font-semibold">{u.full_name || "Student"}</p>
                            <p className="truncate text-[10px] text-muted-foreground">{u.grade || u.email}</p>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-border text-[11px] text-muted-foreground">
              Connected as: <strong className="text-foreground">{profile?.full_name || user?.email}</strong>
            </div>
          </div>

          {/* Right panel: Active Chat Thread */}
          <div className="lg:col-span-2 flex flex-col justify-between bg-card/40 min-h-0 overflow-hidden">
            {selectedUser ? (
              <>
                {/* Header */}
                <div className="p-4 border-b border-border bg-card flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-accent/10 text-accent flex items-center justify-center font-bold text-sm">
                      {selectedUser.full_name?.charAt(0) || "S"}
                    </div>
                    <div>
                      <h3 className="font-heading font-bold text-foreground text-sm">
                        {selectedUser.full_name || "Student"}
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        {selectedUser.role === "admin" ? "Verified Administrator" : selectedUser.grade || selectedUser.email}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Messages Body */}
                <div ref={messagesContainerRef} className="flex-1 min-h-0 p-5 overflow-y-auto space-y-3 overscroll-contain">
                  {messages.map((m) => {
                    const isMe = m.sender_id === user?.uid;
                    return (
                      <div key={m.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl p-3.5 text-xs leading-relaxed shadow-sm ${
                            isMe ? "gradient-spark text-spark-foreground" : "bg-secondary text-foreground"
                          }`}
                        >
                          {m.image_url && (
                            <img
                              src={m.image_url}
                              alt="Attachment"
                              className="mb-2 max-h-48 rounded-lg object-contain cursor-pointer"
                              onClick={() => window.open(m.image_url!, "_blank")}
                            />
                          )}
                          <p>{m.message}</p>
                          <span className={`block text-[10px] mt-1 text-right ${isMe ? "text-spark-foreground/75" : "text-muted-foreground"}`}>
                            {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  {messages.length === 0 && (
                    <div className="text-center py-16 text-muted-foreground text-xs">
                      <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      Say hello to {selectedUser.full_name || "Student"} and discuss your coursework!
                    </div>
                  )}
                </div>

                {/* Input form */}
                <form onSubmit={handleSend} className="p-4 border-t border-border bg-card flex items-center gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleImageUpload(e.target.files[0]);
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-10 w-10 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                  >
                    <ImageIcon className="h-4 w-4" />
                  </Button>

                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type your message..."
                    className="flex-1 h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />

                  <Button type="submit" size="sm" className="h-10 px-4 gradient-spark text-spark-foreground border-0 font-semibold">
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-6 text-muted-foreground text-xs">
                <MessageSquare className="h-10 w-10 mb-2 opacity-40" />
                Select a student or administrator to start messaging.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Chat;
