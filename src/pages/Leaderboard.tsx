import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Award,
  BookOpen,
  Calendar,
  Crown,
  Download,
  FileText,
  IdCard,
  Search,
  Sparkles,
  Trophy,
  Upload,
  Users,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import {
  getLeaderboardDataset,
  upsertAnnualAward,
} from "@/integrations/supabase/db";
import {
  computeAnnualAwardWinner,
  computeStudentMetrics,
  getLeaderboardByCategory,
  getYearNumber,
  type LeaderboardCategory,
} from "@/utils/rewards";

const CATEGORY_TABS: Array<{
  id: LeaderboardCategory;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "monthly",
    label: "Monthly Top Contributors",
    shortLabel: "Monthly Top",
    description: "Students earning the highest points and verified contributions in the current month.",
  },
  {
    id: "overall",
    label: "Overall Top Students",
    shortLabel: "Overall Points",
    description: "All-time StudySpark point leaders across registrations, uploads, downloads, and referrals.",
  },
  {
    id: "most_notes",
    label: "Most Notes Uploaded",
    shortLabel: "Most Notes",
    description: "Top authors sharing approved study notes across Science and Management subjects.",
  },
  {
    id: "most_downloads",
    label: "Most Downloaded Notes",
    shortLabel: "Most Downloads",
    description: "Contributors whose notes have helped and been downloaded by the most classmates.",
  },
  {
    id: "most_referrals",
    label: "Most Successful Referrals",
    shortLabel: "Most Referrals",
    description: "Community ambassadors bringing verified new students to StudySpark.",
  },
];

const Leaderboard = () => {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [category, setCategory] = useState<LeaderboardCategory>("monthly");
  const [searchTerm, setSearchTerm] = useState("");
  const [lockingAward, setLockingAward] = useState(false);

  const currentYear = getYearNumber();

  const { data, isLoading } = useQuery({
    queryKey: ["leaderboard-dataset"],
    queryFn: () => getLeaderboardDataset(),
  });

  const metrics = useMemo(() => {
    if (!data) return [];
    return computeStudentMetrics({
      users: data.users,
      notes: data.notes,
      transactions: data.transactions,
      referrals: data.referrals,
      pointsConfig: data.pointsConfig,
    });
  }, [data]);

  const storedCurrentAward = useMemo(
    () => (data?.annualAwards || []).find((a) => Number(a.year) === currentYear) || null,
    [data?.annualAwards, currentYear]
  );

  const currentYearWinner = useMemo(
    () => computeAnnualAwardWinner(metrics, currentYear, storedCurrentAward),
    [metrics, currentYear, storedCurrentAward]
  );

  const archivedAwards = useMemo(() => {
    const map = new Map<number, typeof currentYearWinner>();
    if (currentYearWinner) {
      map.set(currentYearWinner.year, currentYearWinner);
    }
    for (const a of data?.annualAwards || []) {
      map.set(Number(a.year), a);
    }
    return Array.from(map.values())
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .sort((a, b) => Number(b.year) - Number(a.year));
  }, [data?.annualAwards, currentYearWinner]);

  const rankedList = useMemo(() => {
    const sorted = getLeaderboardByCategory(metrics, category);
    const term = searchTerm.trim().toLowerCase();
    if (!term) return sorted;
    return sorted.filter(
      (s) =>
        s.full_name.toLowerCase().includes(term) ||
        s.ssid.toLowerCase().includes(term)
    );
  }, [metrics, category, searchTerm]);

  const topThree = rankedList.slice(0, 3);
  const activeTabMeta = CATEGORY_TABS.find((t) => t.id === category) || CATEGORY_TABS[0];

  const handlePublishAnnualAward = async () => {
    if (!isAdmin || !currentYearWinner) return;
    setLockingAward(true);
    try {
      await upsertAnnualAward({
        ...currentYearWinner,
        is_auto_calculated: false,
        published_at: new Date().toISOString(),
      });
      await queryClient.invalidateQueries({ queryKey: ["leaderboard-dataset"] });
      toast({
        title: `Year of the Best Student Award ${currentYear} saved!`,
        description: `${currentYearWinner.full_name} (${currentYearWinner.ssid}) has been recorded in the permanent archive.`,
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Could not save award record",
        description: err?.message || "Check admin permissions and try again.",
      });
    } finally {
      setLockingAward(false);
    }
  };

  return (
    <div className="min-h-screen py-12">
      <Helmet>
        <title>Student Leaderboard &amp; Best Student Award — StudySpark</title>
        <meta
          name="description"
          content="Explore StudySpark's live 5-category student leaderboard, monthly top contributors, referral leaders, and Year of the Best Student Award."
        />
        <link rel="canonical" href="https://studyspark.mohamadosiullah.com.np/leaderboard" />
      </Helmet>

      <div className="section-container space-y-10">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent mb-3">
              <Trophy className="h-3.5 w-3.5" /> StudySpark Rewards &amp; Recognition
            </div>
            <h1 className="font-heading text-3xl md:text-4xl font-bold text-foreground">
              Student <span className="text-gradient">Leaderboard</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
              Live rankings verified from approved notes, downloads, referrals, and point ledger records.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/upload-notes">
              <Button className="gradient-spark text-spark-foreground border-0 rounded-xl gap-2 text-xs sm:text-sm">
                <Upload className="h-4 w-4" /> Upload Notes &amp; Earn Points
              </Button>
            </Link>
          </div>
        </div>

        {/* Year of the Best Student Award Hero + Archive */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="relative overflow-hidden rounded-3xl border border-amber-500/35 bg-card p-6 md:p-8 shadow-lg"
        >
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-amber-500/15 blur-3xl" />
          <div className="relative z-10 grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  <Crown className="h-4 w-4" /> Year of the Best Student Award {currentYear}
                </span>
                {storedCurrentAward && !storedCurrentAward.is_auto_calculated && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Official Annual Record
                  </span>
                )}
              </div>

              {isLoading ? (
                <div className="space-y-3 animate-pulse py-4">
                  <div className="h-8 w-60 rounded-lg bg-muted" />
                  <div className="h-4 w-40 rounded-lg bg-muted" />
                </div>
              ) : currentYearWinner ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 pt-2">
                  <div className="h-24 w-24 rounded-3xl overflow-hidden border-2 border-amber-500/40 bg-secondary flex items-center justify-center shrink-0 shadow-md">
                    {currentYearWinner.avatar_url ? (
                      <img
                        src={currentYearWinner.avatar_url}
                        alt={currentYearWinner.full_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="font-heading text-3xl font-bold text-amber-600 dark:text-amber-400">
                        {currentYearWinner.full_name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="space-y-2 min-w-0">
                    <h2 className="font-heading text-2xl md:text-3xl font-bold text-foreground truncate">
                      {currentYearWinner.full_name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-xs font-semibold tabular-nums">
                        <IdCard className="h-3.5 w-3.5 text-accent" />
                        {currentYearWinner.ssid || "SS-VERIFIED"}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                        <Sparkles className="h-3.5 w-3.5" />
                        {currentYearWinner.total_points.toLocaleString()} Yearly Points
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Leading {currentYear} contributor across approved study notes, peer downloads, and verified student referrals.
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground py-3">
                  No annual winner recorded yet — upload notes and earn points to take the lead for {currentYear}.
                </p>
              )}

              {isAdmin && currentYearWinner && (
                <div className="pt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={lockingAward}
                    onClick={handlePublishAnnualAward}
                    className="rounded-xl text-xs gap-1.5 border-amber-500/40 hover:bg-amber-500/10"
                  >
                    <Award className="h-3.5 w-3.5" />
                    {lockingAward
                      ? "Saving Official Winner..."
                      : `Certify ${currentYear} Best Student Award`}
                  </Button>
                </div>
              )}
            </div>

            {/* Historical Archive Column */}
            <div className="lg:col-span-5 rounded-2xl border border-border bg-background/70 p-4 md:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-foreground flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-accent" /> Annual Award Archive
                </h3>
                <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                  {archivedAwards.length} {archivedAwards.length === 1 ? "Year" : "Years"}
                </span>
              </div>

              {archivedAwards.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  Annual honorees will be archived here at the end of each academic year.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {archivedAwards.map((award) => (
                    <div
                      key={award.year}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="rounded-lg bg-amber-500/10 px-2 py-0.5 font-mono text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                          {award.year}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">
                            {award.full_name}
                          </p>
                          <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                            {award.ssid}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-foreground tabular-nums shrink-0">
                        {award.total_points.toLocaleString()} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.section>

        {/* 5-Category Tabs + Search */}
        <section className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {CATEGORY_TABS.map((tab) => {
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all border ${
                      active
                        ? "gradient-spark text-spark-foreground border-transparent shadow-sm"
                        : "bg-card text-muted-foreground border-border hover:text-foreground hover:border-accent/40"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by student name or SSID..."
                className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">{activeTabMeta.description}</p>

          {/* Top 3 Podium Cards */}
          {!isLoading && topThree.length > 0 && (
            <div className="grid gap-4 md:grid-cols-3">
              {topThree.map((student, idx) => {
                const rankColors = [
                  "border-amber-500/40 bg-amber-500/5",
                  "border-slate-400/40 bg-slate-500/5",
                  "border-orange-500/40 bg-orange-500/5",
                ];
                const primaryMetric =
                  category === "monthly"
                    ? `${student.monthly_points.toLocaleString()} Monthly pts`
                    : category === "overall"
                    ? `${student.total_points.toLocaleString()} Total pts`
                    : category === "most_notes"
                    ? `${student.notes_shared} Approved Notes`
                    : category === "most_downloads"
                    ? `${student.downloads_received.toLocaleString()} Downloads`
                    : `${student.referrals_count} Referrals`;

                return (
                  <div
                    key={student.user_id}
                    className={`rounded-2xl border p-5 shadow-xs ${rankColors[idx] || "border-border bg-card"}`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-heading text-sm font-bold text-foreground tabular-nums">
                        Rank #{idx + 1}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                        {student.ssid}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 rounded-2xl overflow-hidden bg-secondary border border-border flex items-center justify-center shrink-0">
                        {student.avatar_url ? (
                          <img
                            src={student.avatar_url}
                            alt={student.full_name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="font-bold text-sm text-accent">
                            {student.full_name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-heading text-base font-bold text-foreground truncate">
                          {student.full_name}
                        </p>
                        <p className="text-xs font-bold text-accent tabular-nums">
                          {primaryMetric}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Complete Ranked Table */}
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
            {isLoading ? (
              <div className="p-6 space-y-3 animate-pulse">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-14 rounded-2xl bg-muted" />
                ))}
              </div>
            ) : rankedList.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-medium text-muted-foreground">
                  No students match your current filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-border bg-secondary/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3.5 font-semibold">Rank</th>
                      <th className="px-4 py-3.5 font-semibold">Student</th>
                      <th className="px-4 py-3.5 font-semibold">SSID</th>
                      <th className="px-4 py-3.5 font-semibold text-right">
                        {category === "monthly" ? "Monthly Pts" : "Total Pts"}
                      </th>
                      <th className="px-4 py-3.5 font-semibold text-right">Notes</th>
                      <th className="px-4 py-3.5 font-semibold text-right">Downloads</th>
                      <th className="px-4 py-3.5 font-semibold text-right">Referrals</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {rankedList.map((student, index) => (
                      <tr
                        key={student.user_id}
                        className="transition-colors hover:bg-secondary/30"
                      >
                        <td className="px-4 py-3.5 font-heading font-bold tabular-nums text-foreground">
                          #{index + 1}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3 min-w-[160px]">
                            <div className="h-9 w-9 rounded-full overflow-hidden bg-secondary border border-border flex items-center justify-center shrink-0">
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
                            <span className="font-semibold text-foreground truncate max-w-[200px]">
                              {student.full_name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground tabular-nums">
                          {student.ssid}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-accent tabular-nums">
                          {(category === "monthly"
                            ? student.monthly_points
                            : student.total_points
                          ).toLocaleString()}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                          <span className="inline-flex items-center justify-end gap-1">
                            <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                            {student.notes_shared}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                          <span className="inline-flex items-center justify-end gap-1">
                            <Download className="h-3.5 w-3.5 text-muted-foreground" />
                            {student.downloads_received.toLocaleString()}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                          <span className="inline-flex items-center justify-end gap-1">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" />
                            {student.referrals_count}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Leaderboard;
