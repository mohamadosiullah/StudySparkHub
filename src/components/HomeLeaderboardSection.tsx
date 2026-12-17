import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Award,
  ArrowRight,
  Crown,
  Download,
  FileText,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getLeaderboardByCategory,
  type StudentMetrics,
} from "@/utils/rewards";
import type { AnnualAwardItem } from "@/integrations/supabase/domainTypes";

interface HomeLeaderboardSectionProps {
  metrics: StudentMetrics[];
  annualAward: AnnualAwardItem | null;
  loading?: boolean;
}

const HomeLeaderboardSection = ({
  metrics,
  annualAward,
  loading = false,
}: HomeLeaderboardSectionProps) => {
  const [previewTab, setPreviewTab] = useState<"monthly" | "overall">("monthly");

  const ranked = getLeaderboardByCategory(metrics, previewTab)
    .filter((m) =>
      previewTab === "monthly"
        ? m.monthly_points > 0 || m.monthly_notes_shared > 0 || m.total_points > 0 || m.notes_shared > 0
        : m.total_points > 0 || m.notes_shared > 0 || m.downloads_received > 0
    )
    .slice(0, 5);

  return (
    <section className="py-16 bg-secondary/20 border-b border-border">
      <div className="section-container">
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent mb-2">
              <Trophy className="h-3.5 w-3.5" /> Student Rewards &amp; Rankings
            </div>
            <h2 className="font-heading text-3xl font-bold text-foreground">
              Student <span className="text-gradient">Leaderboard</span>
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Celebrate top contributors, most shared notes, downloads, referrals, and our annual best student winner.
            </p>
          </div>
          <Link to="/leaderboard">
            <Button variant="outline" className="rounded-xl gap-2 text-xs sm:text-sm">
              Explore All 5 Categories <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 items-stretch">
          {/* Year of the Best Student Award Spotlight */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-5 relative overflow-hidden rounded-3xl border border-amber-500/30 bg-card p-6 md:p-7 shadow-md flex flex-col justify-between"
          >
            <div className="pointer-events-none absolute -top-20 -right-20 h-52 w-52 rounded-full bg-amber-500/15 blur-3xl" />

            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <Crown className="h-3.5 w-3.5" /> Year of the Best Student Award {annualAward?.year || new Date().getFullYear()}
              </div>

              {loading ? (
                <div className="mt-6 space-y-3 animate-pulse">
                  <div className="h-16 w-16 rounded-2xl bg-muted" />
                  <div className="h-6 w-48 rounded-lg bg-muted" />
                  <div className="h-20 w-full rounded-2xl bg-muted" />
                </div>
              ) : annualAward ? (
                <div className="mt-6">
                  <div className="flex items-center gap-4">
                    <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl overflow-hidden border-2 border-amber-500/40 bg-secondary shrink-0 flex items-center justify-center shadow-sm">
                      {annualAward.avatar_url ? (
                        <img
                          src={annualAward.avatar_url}
                          alt={annualAward.full_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="font-heading text-2xl font-bold text-amber-600 dark:text-amber-400">
                          {annualAward.full_name?.charAt(0)?.toUpperCase() || "S"}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading text-xl font-bold text-foreground truncate">
                        {annualAward.full_name}
                      </h3>
                      <p className="font-mono text-xs font-semibold text-muted-foreground tabular-nums mt-0.5">
                        {annualAward.ssid || "Verified Student"}
                      </p>
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                        <Award className="h-3.5 w-3.5" />
                        {annualAward.total_points.toLocaleString()} Annual Points
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-3 gap-2.5">
                    <div className="rounded-2xl border border-border bg-background/80 p-3 text-center">
                      <p className="font-heading text-lg font-bold text-foreground tabular-nums">
                        {annualAward.notes_uploaded}
                      </p>
                      <p className="text-[11px] text-muted-foreground">Notes</p>
                    </div>
                    <div className="rounded-2xl border border-border bg-background/80 p-3 text-center">
                      <p className="font-heading text-lg font-bold text-foreground tabular-nums">
                        {annualAward.downloads_received}
                      </p>
                      <p className="text-[11px] text-muted-foreground">Downloads</p>
                    </div>
                    <div className="rounded-2xl border border-border bg-background/80 p-3 text-center">
                      <p className="font-heading text-lg font-bold text-foreground tabular-nums">
                        {annualAward.referrals_count}
                      </p>
                      <p className="text-[11px] text-muted-foreground">Referrals</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-dashed border-border p-5 text-center">
                  <p className="text-sm font-semibold text-foreground">
                    Annual Title Race Underway
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Upload quality study materials and refer classmates to lead this year&apos;s Best Student standings.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-border/70 flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                Honoring yearly academic impact
              </span>
              <Link to="/leaderboard">
                <Button size="sm" variant="ghost" className="text-xs font-semibold text-accent hover:text-accent gap-1 px-2">
                  Award Archive <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Leaderboard Top 5 Preview */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="lg:col-span-7 rounded-3xl border border-border bg-card p-6 md:p-7 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <h3 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-accent" />
                  Top Ranked Students
                </h3>
                <div className="inline-flex rounded-xl bg-secondary/70 p-1 border border-border">
                  <button
                    type="button"
                    onClick={() => setPreviewTab("monthly")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      previewTab === "monthly"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    This Month
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab("overall")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      previewTab === "overall"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    All-Time
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-14 rounded-2xl bg-muted" />
                  ))}
                </div>
              ) : ranked.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-8 text-center">
                  <p className="text-sm font-medium text-muted-foreground">
                    Rankings will appear automatically as students earn reward points.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {ranked.map((student, index) => {
                    const displayPoints =
                      previewTab === "monthly"
                        ? student.monthly_points || student.total_points
                        : student.total_points;
                    return (
                      <div
                        key={student.user_id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/60 px-4 py-3 transition-colors hover:border-accent/35"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold tabular-nums shrink-0 ${
                              index === 0
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                : index === 1
                                ? "bg-slate-400/15 text-slate-600 dark:text-slate-300"
                                : index === 2
                                ? "bg-orange-500/15 text-orange-600 dark:text-orange-400"
                                : "bg-secondary text-muted-foreground"
                            }`}
                          >
                            #{index + 1}
                          </span>
                          <div className="h-9 w-9 rounded-full overflow-hidden bg-secondary border border-border shrink-0 flex items-center justify-center">
                            {student.avatar_url ? (
                              <img
                                src={student.avatar_url}
                                alt={student.full_name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="font-bold text-xs text-accent">
                                {student.full_name.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-foreground truncate">
                              {student.full_name}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                              {student.ssid}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0 text-xs">
                          <div className="hidden sm:flex items-center gap-3 text-muted-foreground tabular-nums">
                            <span className="flex items-center gap-1" title="Approved Notes">
                              <FileText className="h-3.5 w-3.5" />
                              {student.notes_shared}
                            </span>
                            <span className="flex items-center gap-1" title="Downloads">
                              <Download className="h-3.5 w-3.5" />
                              {student.downloads_received}
                            </span>
                            <span className="flex items-center gap-1" title="Referrals">
                              <Users className="h-3.5 w-3.5" />
                              {student.referrals_count}
                            </span>
                          </div>
                          <span className="rounded-xl bg-accent/10 px-2.5 py-1 font-bold text-accent tabular-nums">
                            {displayPoints.toLocaleString()} pts
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Categories: Monthly • Overall • Most Notes • Most Downloads • Referrals</span>
              <Link to="/leaderboard" className="font-semibold text-accent hover:underline">
                View Full Rankings →
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default HomeLeaderboardSection;
