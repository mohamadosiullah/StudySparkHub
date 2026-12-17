import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Search,
  Menu,
  X,
  User,
  LogOut,
  Upload,
  LayoutDashboard,
  Shield,
  Star,
  Phone,
  Home,
  HelpCircle,
  ChevronRight,
  Sun,
  Moon,
  Sparkles,
  Layers,
  MessageSquare,
  Trophy
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { searchApprovedNotes } from "@/integrations/supabase/db";
import type { NoteItem } from "@/integrations/supabase/domainTypes";
import logo from "@/assets/logo.jpeg";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "next-themes";

const navLinks = [
  { name: "Home", path: "/", icon: Home },
  { name: "Leaderboard", path: "/leaderboard", icon: Trophy },
  { name: "Important Questions", path: "/important-questions", icon: HelpCircle },
  { name: "Reviews", path: "/reviews", icon: Star },
  { name: "Community Chat", path: "/chat", icon: MessageSquare },
  { name: "Contact", path: "/contact", icon: Phone },
];

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<NoteItem[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAdmin, loading, signOut, profile } = useAuth();
  const { theme, setTheme } = useTheme();

  // Hide generic navbar on dedicated dashboard pages
  const isDashboardRoute = location.pathname === "/admin" || location.pathname === "/dashboard";

  useEffect(() => {
    setIsOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  // Handle escape key to close menus
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Outside click handler
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setShowResults(false);
      return;
    }
    const timeout = setTimeout(async () => {
      const results = await searchApprovedNotes(searchQuery);
      setSearchResults(results.slice(0, 8));
      setShowResults(true);
    }, 250);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  if (isDashboardRoute) {
    return null;
  }

  return (
    <nav className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 shadow-xs">
      <div className="section-container">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Logo & Name */}
          <Link to="/" className="group flex items-center gap-2.5 shrink-0">
            <img
              src={logo}
              alt="StudySpark"
              className="h-10 w-10 rounded-full object-cover ring-2 ring-accent/30 transition-transform duration-300 group-hover:scale-110 group-hover:ring-accent/60 shadow-xs"
            />
            <span className="font-heading text-xl font-bold text-foreground">
              Study<span className="text-gradient">Spark</span>
            </span>
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden items-center gap-1 lg:flex">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`story-link rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  location.pathname === link.path
                    ? "text-accent font-semibold bg-accent/5"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                }`}
              >
                {link.name}
              </Link>
            ))}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Desktop Search Bar */}
            <div className="relative hidden sm:block" ref={searchRef}>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search notes & chapters..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchResults.length > 0 && setShowResults(true)}
                className="h-9 w-44 md:w-56 rounded-xl border border-input bg-secondary/60 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:bg-background transition-all"
              />
              {showResults && searchResults.length > 0 && (
                <div className="absolute top-full mt-1.5 right-0 w-80 rounded-2xl border border-border bg-card shadow-xl z-50 max-h-72 overflow-y-auto p-2">
                  {searchResults.map((note) => (
                    <button
                      key={note.id}
                      onClick={() => {
                        navigate(`/subjects/${encodeURIComponent(note.subject.toLowerCase())}`);
                        setShowResults(false);
                      }}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-secondary transition-colors"
                    >
                      <p className="text-xs font-bold text-foreground truncate">{note.title}</p>
                      <p className="text-[11px] text-muted-foreground">{note.subject} • {note.chapter}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Upload Note Button (Desktop) */}
            <Button
              onClick={() => navigate("/upload-notes")}
              size="sm"
              className="hidden sm:inline-flex gradient-spark text-spark-foreground border-0 text-xs gap-1.5 h-9 rounded-xl shadow-xs"
            >
              <Upload className="h-3.5 w-3.5" /> Upload Note
            </Button>

            {/* Logged in Desktop Profile Button */}
            {user && (
              <div className="relative hidden lg:block" ref={profileRef}>
                <button
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="flex h-10 w-10 items-center justify-center rounded-full ring-2 ring-accent/40 hover:ring-accent bg-secondary/80 overflow-hidden transition-all shadow-xs cursor-pointer"
                  title="My Profile & Settings"
                >
                  {profile?.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={profile.full_name || "Profile"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="font-heading font-bold text-accent text-xs">
                      {isAdmin ? "👑" : profile?.full_name?.charAt(0) || user.email?.charAt(0)?.toUpperCase() || "U"}
                    </div>
                  )}
                </button>

                {/* Profile Dropdown */}
                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-white/20 dark:border-white/10 bg-background/80 dark:bg-zinc-900/80 backdrop-blur-2xl p-2 shadow-2xl z-50"
                    >
                      <div className="flex items-center gap-3 p-2.5 border-b border-border/70 mb-1">
                        <div className="h-10 w-10 rounded-full overflow-hidden bg-secondary ring-1 ring-border shrink-0 flex items-center justify-center">
                          {profile?.avatar_url ? (
                            <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <span className="font-bold text-accent text-xs">
                              {isAdmin ? "👑" : profile?.full_name?.charAt(0) || "U"}
                            </span>
                          )}
                        </div>
                        <div className="truncate">
                          <p className="font-heading font-bold text-foreground text-xs truncate">
                            {profile?.full_name || (isAdmin ? "Administrator" : "Student")}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
                          <span className="text-[10px] font-semibold text-accent capitalize">
                            ● {isAdmin ? "Super Admin" : profile?.grade || "Class 11/12"}
                          </span>
                        </div>
                      </div>

                      {isAdmin ? (
                        <Link
                          to="/admin"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-purple-600 bg-purple-500/10 hover:bg-purple-500/20 mb-1 transition-colors"
                          onClick={() => setProfileOpen(false)}
                        >
                          <Shield className="h-3.5 w-3.5" /> 👑 Admin Dashboard
                        </Link>
                      ) : (
                        <Link
                          to="/dashboard"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-accent bg-accent/10 hover:bg-accent/20 mb-1 transition-colors"
                          onClick={() => setProfileOpen(false)}
                        >
                          <LayoutDashboard className="h-3.5 w-3.5" /> 📊 User Dashboard
                        </Link>
                      )}

                      <Link
                        to="/dashboard"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary/70 transition-colors"
                        onClick={() => setProfileOpen(false)}
                      >
                        <User className="h-3.5 w-3.5 text-accent" /> Profile & Account Settings
                      </Link>

                      <div className="my-1 border-t border-border/70" />

                      <button
                        onClick={async () => {
                          setProfileOpen(false);
                          await signOut();
                          navigate("/");
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Sign Out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* =========================================================================
                THREE-LINE HAMBURGER BUTTON & LIQUID GLASS POPUP MENU
               ========================================================================= */}
            <div className="relative" ref={menuRef}>
              {/* Three-line Menu Button with liquid glass styling and bounce */}
              <button
                onClick={() => setIsOpen(!isOpen)}
                className={`relative flex items-center justify-center rounded-2xl p-2.5 text-foreground transition-all duration-300 active:scale-90 border shadow-sm ${
                  isOpen
                    ? "bg-accent/20 border-accent/40 text-accent ring-2 ring-accent/30 shadow-accent/20"
                    : "bg-secondary/60 hover:bg-secondary/90 border-white/20 dark:border-white/10 backdrop-blur-md hover:scale-105"
                }`}
                title={isOpen ? "Close Menu" : "Open Liquid Menu"}
                aria-label="Toggle menu"
              >
                {isOpen ? (
                  <X className="h-5 w-5 transition-transform duration-300 rotate-90" />
                ) : (
                  <Menu className="h-5 w-5 transition-transform duration-300" />
                )}
              </button>

              {/* Liquid Glass Effect Popup Menu Emerging Directly from the 3 lines */}
              <AnimatePresence>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85, y: -12, filter: "blur(10px)" }}
                    animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.85, y: -12, filter: "blur(10px)" }}
                    transition={{
                      type: "spring",
                      stiffness: 420,
                      damping: 30,
                      mass: 0.8
                    }}
                    style={{ transformOrigin: "top right" }}
                    className="absolute right-0 top-full mt-3 w-[290px] sm:w-[320px] rounded-3xl border border-white/40 dark:border-white/15 bg-background/80 dark:bg-zinc-950/80 backdrop-blur-2xl p-4 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.4),0_0_20px_rgba(255,255,255,0.15)_inset] z-50 overflow-hidden"
                  >
                    {/* Liquid decorative background blurs / glows */}
                    <div className="pointer-events-none absolute -top-12 -left-12 h-36 w-36 rounded-full bg-accent/25 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-12 -right-12 h-36 w-36 rounded-full bg-purple-500/20 blur-2xl" />

                    <div className="relative z-10 space-y-3">
                      {/* Top Header inside Liquid Card */}
                      <div className="flex items-center justify-between border-b border-white/20 dark:border-white/10 pb-2.5">
                        <div className="flex items-center gap-2">
                          <img
                            src={logo}
                            alt="StudySpark"
                            className="h-7 w-7 rounded-full object-cover ring-1 ring-accent/50"
                          />
                          <span className="font-heading text-sm font-bold text-foreground">
                            Study<span className="text-gradient">Spark</span>
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-accent bg-accent/10 border border-accent/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Sparkles className="h-2.5 w-2.5" /> Quick Menu
                        </span>
                      </div>

                      {/* User Snapshot / Auth in Liquid Menu */}
                      {user ? (
                        <div className="rounded-2xl border border-white/25 dark:border-white/10 bg-white/40 dark:bg-white/5 p-2.5 backdrop-blur-md shadow-xs">
                          <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-full overflow-hidden bg-secondary ring-1 ring-accent/40 shrink-0 flex items-center justify-center">
                              {profile?.avatar_url ? (
                                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <span className="font-bold text-accent text-xs">
                                  {isAdmin ? "👑" : profile?.full_name?.charAt(0) || "U"}
                                </span>
                              )}
                            </div>
                            <div className="truncate flex-1">
                              <p className="font-heading font-bold text-foreground text-xs truncate">
                                {profile?.full_name || (isAdmin ? "Admin User" : "Student Member")}
                              </p>
                              <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
                            </div>
                          </div>

                          <div className="mt-2 grid grid-cols-2 gap-1.5">
                            <Link
                              to={isAdmin ? "/admin" : "/dashboard"}
                              onClick={() => setIsOpen(false)}
                              className="flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-bold bg-accent text-accent-foreground shadow-xs hover:opacity-90 transition-opacity"
                            >
                              {isAdmin ? <Shield className="h-3 w-3" /> : <LayoutDashboard className="h-3 w-3" />}
                              {isAdmin ? "Admin Panel" : "Dashboard"}
                            </Link>
                            <Link
                              to="/upload-notes"
                              onClick={() => setIsOpen(false)}
                              className="flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold bg-white/60 dark:bg-white/10 text-foreground hover:bg-white/80 dark:hover:bg-white/20 transition-colors"
                            >
                              <Upload className="h-3 w-3 text-accent" /> Upload
                            </Link>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-white/20 dark:border-white/10 bg-white/30 dark:bg-white/5 p-3 text-center backdrop-blur-md">
                          <p className="text-xs font-bold text-foreground mb-0.5">Welcome to StudySpark</p>
                          <p className="text-[10px] text-muted-foreground mb-2">Free notes, quizzes & answers</p>
                          <Button
                            onClick={() => {
                              setIsOpen(false);
                              navigate("/auth");
                            }}
                            className="w-full gradient-spark text-spark-foreground font-semibold border-0 text-xs h-8 rounded-xl"
                          >
                            Log In / Sign Up
                          </Button>
                        </div>
                      )}

                      {/* Navigation Links with smooth liquid hover */}
                      <div className="space-y-0.5">
                        {navLinks.map((link) => {
                          const Icon = link.icon;
                          const isActive = location.pathname === link.path;
                          return (
                            <Link
                              key={link.path}
                              to={link.path}
                              onClick={() => setIsOpen(false)}
                              className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all ${
                                isActive
                                  ? "bg-accent text-accent-foreground font-bold shadow-xs"
                                  : "text-foreground hover:bg-white/50 dark:hover:bg-white/10"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <Icon className={`h-3.5 w-3.5 ${isActive ? "text-accent-foreground" : "text-accent"}`} />
                                <span>{link.name}</span>
                              </div>
                              <ChevronRight className={`h-3 w-3 opacity-60 ${isActive ? "text-accent-foreground" : "text-muted-foreground"}`} />
                            </Link>
                          );
                        })}
                      </div>

                      {/* Extra Upload Button for mobile */}
                      <div className="sm:hidden pt-1">
                        <Link
                          to="/upload-notes"
                          onClick={() => setIsOpen(false)}
                          className="flex items-center justify-between rounded-xl p-2.5 gradient-spark text-spark-foreground font-bold text-xs shadow-xs"
                        >
                          <div className="flex items-center gap-2">
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload Subject Notes</span>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      {/* Liquid Glass Bottom Controls: Theme & Logout */}
                      <div className="border-t border-white/20 dark:border-white/10 pt-2.5 flex items-center justify-between">
                        {/* Theme pill */}
                        <div className="flex items-center gap-1 rounded-xl bg-white/40 dark:bg-white/5 p-1 border border-white/20 dark:border-white/10">
                          <button
                            onClick={() => setTheme("light")}
                            className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 transition-all ${
                              theme === "light" ? "bg-white text-zinc-900 shadow-xs" : "text-muted-foreground hover:text-foreground"
                            }`}
                            title="Light mode"
                          >
                            <Sun className="h-3 w-3" /> Light
                          </button>
                          <button
                            onClick={() => setTheme("dark")}
                            className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 transition-all ${
                              theme === "dark" ? "bg-zinc-800 text-white shadow-xs" : "text-muted-foreground hover:text-foreground"
                            }`}
                            title="Dark mode"
                          >
                            <Moon className="h-3 w-3" /> Dark
                          </button>
                        </div>

                        {user ? (
                          <button
                            onClick={async () => {
                              setIsOpen(false);
                              await signOut();
                              navigate("/");
                            }}
                            className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-destructive hover:bg-destructive/15 transition-colors"
                          >
                            <LogOut className="h-3 w-3" /> Sign Out
                          </button>
                        ) : (
                          <Link
                            to="/auth"
                            onClick={() => setIsOpen(false)}
                            className="text-[11px] font-semibold text-accent hover:underline px-2"
                          >
                            Account →
                          </Link>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
