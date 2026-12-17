import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Award,
  BookOpen,
  Download,
  FileCheck2,
  Sparkles,
  Trophy,
  Upload,
  ArrowRight,
  IdCard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StudentMetrics } from "@/utils/rewards";

interface TopContributorCardProps {
  contributor: StudentMetrics | null;
  loading?: boolean;
  monthLabel?: string;
}

const TopContributorCard = ({
  contributor,
  loading = false,
  monthLabel,
}: TopContributorCardProps) => {
  const displayMonth =
    monthLabel ||
    new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" });

  if (loading) {
    return (
      <section className="py-10 bg-secondary/25 border-b border-border">
        <div className="section-container">
          <div className="rounded-3xl border border-border bg-card p-6 md:p-8 shadow-sm animate-pulse">
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="h-24 w-24 rounded-2xl bg-muted shrink-0" />
              <div className="flex-1 space-y-3 w-full">
                <div className="h-4 w-48 rounded-full bg-muted" />
                <div className="h-7 w-64 rounded-lg bg-muted" />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-16 rounded-2xl bg-muted" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!contributor) {
    return (
      <section className="py-10 bg-secondary/25 border-b border-border">
        <div className="section-container">
          <div className="rounded-3xl border border-border bg-card p-6 md:p-8 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent shrink-0">
                <Trophy className="h-7 w-7" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Top Contributor of the Month — {displayMonth}
                </p>
                <h2 className="font-heading text-lg font-bold text-foreground mt-0.5">
                  Be the first featured contributor this month
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Share verified notes and earn reward points to claim the monthly spotlight.
                </p>
              </div>
            </div>
            <Link to="/upload-notes" className="shrink-0">
              <Button className="gradient-spark text-spark-foreground border-0 gap-2 rounded-xl">
                <Upload className="h-4 w-4" /> Upload Notes
              </Button>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const initials = (contributor.full_name || "S")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const stats = [
    {
      label: "Notes Uploaded",
      value: contributor.notes_uploaded,
      icon: BookOpen,
      tone: "text-blue-600 dark:text-blue-400 bg-blue-500/10",
    },
    {
      label: "Notes Shared",
      value: contributor.notes_shared,
      icon: FileCheck2,
      tone: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
    },
    {
      label: "Downloads Received",
      value: contributor.downloads_received,
      icon: Download,
      tone: "text-violet-600 dark:text-violet-400 bg-violet-500/10",
    },
    {
      label: "Total Points Earned",
      value: contributor.total_points,
      icon: Sparkles,
      tone: "text-amber-600 dark:text-amber-400 bg-amber-500/10",
    },
  ];

  return (
    <section className="py-10 bg-secondary/25 border-b border-border">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="relative overflow-hidden rounded-3xl border border-accent/25 bg-card p-6 md:p-8 shadow-lg"
        >
          {/* Subtle decorative glows */}
          <div className="pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full bg-accent/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 h-60 w-60 rounded-full bg-amber-500/10 blur-3xl" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-8">
            {/* Avatar & Identity */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 lg:w-[38%] shrink-0">
              <div className="relative shrink-0">
                <div className="h-24 w-24 md:h-28 md:w-28 rounded-3xl overflow-hidden border-2 border-accent/40 bg-secondary shadow-md flex items-center justify-center">
                  {contributor.avatar_url ? (
                    <img
                      src={contributor.avatar_url}
                      alt={contributor.full_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="font-heading text-2xl md:text-3xl font-bold text-accent">
                      {initials}
                    </span>
                  )}
                </div>
                <div
                  className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-xl gradient-spark text-spark-foreground shadow-md ring-2 ring-card"
                  title="Top Contributor of the Month"
                >
                  <Trophy className="h-4 w-4" />
                </div>
              </div>

              <div className="text-center sm:text-left min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  <Award className="h-3.5 w-3.5" />
                  Top Contributor of the Month
                </span>
                <h2 className="mt-2.5 font-heading text-2xl md:text-[26px] font-bold text-foreground truncate">
                  {contributor.full_name}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/70 px-2.5 py-1 font-mono text-xs font-semibold text-foreground tabular-nums">
                    <IdCard className="h-3.5 w-3.5 text-accent" />
                    {contributor.ssid}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {displayMonth}
                  </span>
                </div>
                {contributor.monthly_points > 0 && (
                  <p className="mt-2 text-xs font-semibold text-accent tabular-nums">
                    +{contributor.monthly_points.toLocaleString()} pts earned this month
                  </p>
                )}
              </div>
            </div>

            {/* 4 Key Contribution Metrics + CTAs */}
            <div className="flex-1 flex flex-col gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div
                      key={stat.label}
                      className="rounded-2xl border border-border/80 bg-background/70 p-3.5 transition-transform duration-200 hover:-translate-y-0.5 hover:border-accent/30"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${stat.tone}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                      </div>
                      <p className="font-heading text-xl md:text-2xl font-bold text-foreground tabular-nums">
                        {stat.value.toLocaleString()}
                      </p>
                      <p className="text-[11px] font-medium text-muted-foreground leading-tight mt-0.5">
                        {stat.label}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-muted-foreground">
                  Ranked automatically from verified notes, downloads, and community rewards.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link to="/leaderboard">
                    <Button variant="outline" size="sm" className="rounded-xl text-xs gap-1.5">
                      Full Leaderboard <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  <Link to="/upload-notes">
                    <Button
                      size="sm"
                      className="gradient-spark text-spark-foreground border-0 rounded-xl text-xs gap-1.5 shadow-xs"
                    >
                      <Upload className="h-3.5 w-3.5" /> Upload Notes &amp; Compete
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default TopContributorCard;
