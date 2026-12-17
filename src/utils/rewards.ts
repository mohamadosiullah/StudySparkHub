import {
  DEFAULT_POINTS_CONFIG,
  type AnnualAwardItem,
  type NoteAiStatus,
  type NoteItem,
  type PointTransactionItem,
  type PointsConfig,
  type ReferralRecordItem,
  type UserProfile,
} from "@/integrations/supabase/domainTypes";

export type LeaderboardCategory =
  | "monthly"
  | "overall"
  | "most_notes"
  | "most_downloads"
  | "most_referrals";

export interface StudentMetrics {
  user_id: string;
  full_name: string;
  ssid: string;
  avatar_url: string | null;
  role: "admin" | "student";
  referral_code: string;
  total_points: number;
  monthly_points: number;
  yearly_points: number;
  notes_uploaded: number;
  notes_shared: number;
  monthly_notes_uploaded: number;
  monthly_notes_shared: number;
  yearly_notes_shared: number;
  downloads_received: number;
  monthly_downloads_points: number;
  referrals_count: number;
  monthly_referrals_count: number;
  referral_points_earned: number;
  created_at: string;
}

export function normalizePointsConfig(config?: Partial<PointsConfig> | null): PointsConfig {
  const safeNum = (val: unknown, fallback: number) => {
    const num = Number(val);
    return Number.isFinite(num) && num >= 0 ? Math.min(Math.round(num), 500) : fallback;
  };
  return {
    registration_points: safeNum(config?.registration_points, DEFAULT_POINTS_CONFIG.registration_points),
    note_upload_points: safeNum(config?.note_upload_points, DEFAULT_POINTS_CONFIG.note_upload_points),
    referral_points: safeNum(config?.referral_points, DEFAULT_POINTS_CONFIG.referral_points),
    note_download_points: safeNum(config?.note_download_points, DEFAULT_POINTS_CONFIG.note_download_points),
  };
}

export function parseSsidNumber(ssid?: string | null): number {
  if (!ssid) return 0;
  const match = String(ssid).trim().match(/^SS-(\d+)$/i);
  if (!match) return 0;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatSsid(num: number): string {
  const safe = Math.max(1, Math.floor(num));
  return `SS-${String(safe).padStart(6, "0")}`;
}

export function generateNextSsidFromList(existingSsids: Array<string | undefined | null>): string {
  let maxNum = 0;
  for (const s of existingSsids) {
    const n = parseSsidNumber(s);
    if (n > maxNum) maxNum = n;
  }
  return formatSsid(maxNum + 1);
}

export function generateReferralCode(userId: string, fullName?: string): string {
  const cleanName = (fullName || "USER")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4)
    .padEnd(2, "S");
  let hash = 2166136261;
  for (let i = 0; i < userId.length; i++) {
    hash ^= userId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36).toUpperCase().padStart(5, "0").slice(0, 5);
  return `SPARK-${cleanName}${suffix}`;
}

export function getMonthKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getYearNumber(date: Date = new Date()): number {
  return date.getUTCFullYear();
}

export function getIsoMonthKey(isoDate?: string): string {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "";
  return getMonthKey(d);
}

export function getIsoYear(isoDate?: string): number {
  if (!isoDate) return 0;
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 0;
  return d.getUTCFullYear();
}

export function getNoteEffectiveAiStatus(note: Pick<NoteItem, "ai_status" | "is_approved">): NoteAiStatus {
  if (note.ai_status) return note.ai_status;
  return note.is_approved ? "Approved" : "Under AI Review";
}

export function computeStudentMetrics(params: {
  users: UserProfile[];
  notes: NoteItem[];
  transactions: PointTransactionItem[];
  referrals: ReferralRecordItem[];
  pointsConfig?: Partial<PointsConfig> | null;
  now?: Date;
}): StudentMetrics[] {
  const { users, notes, transactions, referrals, pointsConfig, now = new Date() } = params;
  const currentMonth = getMonthKey(now);
  const currentYear = getYearNumber(now);
  const cfg = normalizePointsConfig(pointsConfig);

  // Build canonical user map & alias resolver (doc.id + doc.user_id -> canonical key)
  const metricsMap = new Map<string, StudentMetrics>();
  const aliasToCanonical = new Map<string, string>();

  for (const u of users) {
    if (u.is_blocked) continue;
    const canonicalId = u.user_id || u.id || "";
    if (!canonicalId) continue;

    if (u.id) aliasToCanonical.set(u.id, canonicalId);
    if (u.user_id) aliasToCanonical.set(u.user_id, canonicalId);

    metricsMap.set(canonicalId, {
      user_id: canonicalId,
      full_name: u.full_name || u.email?.split("@")[0] || "Student",
      ssid: u.ssid || "SS-PENDING",
      avatar_url: u.avatar_url || null,
      role: u.role || "student",
      referral_code: u.referral_code || generateReferralCode(canonicalId, u.full_name),
      total_points: 0,
      monthly_points: 0,
      yearly_points: 0,
      notes_uploaded: 0,
      notes_shared: 0,
      monthly_notes_uploaded: 0,
      monthly_notes_shared: 0,
      yearly_notes_shared: 0,
      downloads_received: 0,
      monthly_downloads_points: 0,
      referrals_count: 0,
      monthly_referrals_count: 0,
      referral_points_earned: 0,
      created_at: u.created_at || "",
    });
  }

  const resolveId = (rawId?: string): string => {
    if (!rawId) return "";
    return aliasToCanonical.get(rawId) || rawId;
  };

  // Aggregate notes uploaded, shared (approved), and downloads received
  for (const note of notes) {
    const uid = resolveId(note.user_id);
    const entry = metricsMap.get(uid);
    if (!entry) continue;

    const noteMonth = getIsoMonthKey(note.created_at);
    const noteYear = getIsoYear(note.created_at);
    const isApproved = note.is_approved === true || note.ai_status === "Approved";

    entry.notes_uploaded += 1;
    if (noteMonth === currentMonth) {
      entry.monthly_notes_uploaded += 1;
    }

    if (isApproved) {
      entry.notes_shared += 1;
      entry.downloads_received += Number(note.downloads_count || 0) || 0;
      if (noteMonth === currentMonth) {
        entry.monthly_notes_shared += 1;
      }
      if (noteYear === currentYear) {
        entry.yearly_notes_shared += 1;
      }
    }
  }

  // Aggregate referrals
  const seenReferralKeys = new Set<string>();
  for (const ref of referrals) {
    const referrerId = resolveId(ref.referrer_id);
    const referredId = resolveId(ref.referred_id);
    if (!referrerId || !referredId || referrerId === referredId) continue;

    const dedupeKey = `${referrerId}:${referredId}`;
    if (seenReferralKeys.has(dedupeKey)) continue;
    seenReferralKeys.add(dedupeKey);

    const entry = metricsMap.get(referrerId);
    if (!entry) continue;

    entry.referrals_count += 1;
    if (getIsoMonthKey(ref.created_at) === currentMonth) {
      entry.monthly_referrals_count += 1;
    }
  }

  // Aggregate immutable point transactions; if ledger is empty/unavailable yet, synthesize baseline points from verified users/notes/referrals
  if (transactions.length > 0) {
    for (const tx of transactions) {
      const uid = resolveId(tx.user_id);
      const entry = metricsMap.get(uid);
      if (!entry) continue;

      const pts = Number(tx.points || 0) || 0;
      if (pts <= 0) continue;

      entry.total_points += pts;
      const txMonth = getIsoMonthKey(tx.created_at);
      const txYear = getIsoYear(tx.created_at);

      if (txMonth === currentMonth) {
        entry.monthly_points += pts;
        if (tx.action_type === "note_download") {
          entry.monthly_downloads_points += pts;
        }
      }
      if (txYear === currentYear) {
        entry.yearly_points += pts;
      }
      if (tx.action_type === "referral") {
        entry.referral_points_earned += pts;
      }
    }
  } else {
    // Baseline registration points per active student
    for (const entry of metricsMap.values()) {
      const regPts = cfg.registration_points;
      if (regPts > 0) {
        entry.total_points += regPts;
        if (getIsoMonthKey(entry.created_at) === currentMonth) {
          entry.monthly_points += regPts;
        }
        if (getIsoYear(entry.created_at) === currentYear) {
          entry.yearly_points += regPts;
        }
      }
    }

    // Approved notes upload & download points
    for (const note of notes) {
      const uid = resolveId(note.user_id);
      const entry = metricsMap.get(uid);
      if (!entry) continue;

      const isApproved = note.is_approved === true || note.ai_status === "Approved";
      if (!isApproved) continue;

      const noteMonth = getIsoMonthKey(note.created_at);
      const noteYear = getIsoYear(note.created_at);
      const uploadPts = cfg.note_upload_points;
      const dlCount = Number(note.downloads_count || 0) || 0;
      const dlPts = dlCount * cfg.note_download_points;

      if (uploadPts > 0) {
        entry.total_points += uploadPts;
        if (noteMonth === currentMonth) {
          entry.monthly_points += uploadPts;
        }
        if (noteYear === currentYear) {
          entry.yearly_points += uploadPts;
        }
      }

      if (dlPts > 0) {
        entry.total_points += dlPts;
        if (noteMonth === currentMonth) {
          entry.monthly_points += dlPts;
          entry.monthly_downloads_points += dlPts;
        }
        if (noteYear === currentYear) {
          entry.yearly_points += dlPts;
        }
      }
    }

    // Referral points
    const countedReferralKeys = new Set<string>();
    for (const ref of referrals) {
      const referrerId = resolveId(ref.referrer_id);
      const referredId = resolveId(ref.referred_id);
      if (!referrerId || !referredId || referrerId === referredId) continue;

      const dedupeKey = `${referrerId}:${referredId}`;
      if (countedReferralKeys.has(dedupeKey)) continue;
      countedReferralKeys.add(dedupeKey);

      const entry = metricsMap.get(referrerId);
      if (!entry) continue;

      const refPts = Number(ref.points_awarded || cfg.referral_points) || 0;
      if (refPts <= 0) continue;

      entry.total_points += refPts;
      entry.referral_points_earned += refPts;
      if (getIsoMonthKey(ref.created_at) === currentMonth) {
        entry.monthly_points += refPts;
      }
      if (getIsoYear(ref.created_at) === currentYear) {
        entry.yearly_points += refPts;
      }
    }
  }

  return Array.from(metricsMap.values());
}

export function getLeaderboardByCategory(
  metrics: StudentMetrics[],
  category: LeaderboardCategory
): StudentMetrics[] {
  const list = [...metrics];

  switch (category) {
    case "monthly":
      return list.sort(
        (a, b) =>
          b.monthly_points - a.monthly_points ||
          b.monthly_notes_shared - a.monthly_notes_shared ||
          b.monthly_notes_uploaded - a.monthly_notes_uploaded ||
          b.downloads_received - a.downloads_received ||
          b.total_points - a.total_points ||
          a.full_name.localeCompare(b.full_name)
      );
    case "overall":
      return list.sort(
        (a, b) =>
          b.total_points - a.total_points ||
          b.notes_shared - a.notes_shared ||
          b.downloads_received - a.downloads_received ||
          b.referrals_count - a.referrals_count ||
          a.full_name.localeCompare(b.full_name)
      );
    case "most_notes":
      return list.sort(
        (a, b) =>
          b.notes_shared - a.notes_shared ||
          b.notes_uploaded - a.notes_uploaded ||
          b.total_points - a.total_points ||
          b.downloads_received - a.downloads_received ||
          a.full_name.localeCompare(b.full_name)
      );
    case "most_downloads":
      return list.sort(
        (a, b) =>
          b.downloads_received - a.downloads_received ||
          b.notes_shared - a.notes_shared ||
          b.total_points - a.total_points ||
          a.full_name.localeCompare(b.full_name)
      );
    case "most_referrals":
      return list.sort(
        (a, b) =>
          b.referrals_count - a.referrals_count ||
          b.referral_points_earned - a.referral_points_earned ||
          b.total_points - a.total_points ||
          a.full_name.localeCompare(b.full_name)
      );
  }
}

export function getTopContributorOfMonth(metrics: StudentMetrics[]): StudentMetrics | null {
  if (!metrics.length) return null;

  // Prefer users with actual current-month contributions (monthly points, uploads, or referrals)
  const activeThisMonth = metrics.filter(
    (m) =>
      m.monthly_points > 0 ||
      m.monthly_notes_uploaded > 0 ||
      m.monthly_notes_shared > 0 ||
      m.monthly_referrals_count > 0
  );

  if (activeThisMonth.length > 0) {
    return getLeaderboardByCategory(activeThisMonth, "monthly")[0] || null;
  }

  // Fallback to top contributor by overall verified note/download/point activity so card stays meaningful at start of month
  const activeOverall = metrics.filter(
    (m) => m.notes_shared > 0 || m.downloads_received > 0 || m.total_points > 0
  );
  if (activeOverall.length > 0) {
    return (
      [...activeOverall].sort(
        (a, b) =>
          b.notes_shared - a.notes_shared ||
          b.downloads_received - a.downloads_received ||
          b.total_points - a.total_points
      )[0] || null
    );
  }

  return null;
}

export function computeAnnualAwardWinner(
  metrics: StudentMetrics[],
  year: number,
  storedAward?: AnnualAwardItem | null
): AnnualAwardItem | null {
  if (storedAward && storedAward.year === year && !storedAward.is_auto_calculated) {
    return storedAward;
  }

  const eligible = metrics.filter(
    (m) =>
      m.yearly_points > 0 ||
      m.yearly_notes_shared > 0 ||
      m.total_points > 0 ||
      m.notes_shared > 0
  );

  if (!eligible.length) return storedAward || null;

  const winner = [...eligible].sort(
    (a, b) =>
      b.yearly_points - a.yearly_points ||
      b.total_points - a.total_points ||
      b.yearly_notes_shared - a.yearly_notes_shared ||
      b.downloads_received - a.downloads_received ||
      b.referrals_count - a.referrals_count
  )[0];

  if (!winner) return storedAward || null;

  return {
    id: String(year),
    year,
    user_id: winner.user_id,
    full_name: winner.full_name,
    ssid: winner.ssid,
    avatar_url: winner.avatar_url,
    total_points: winner.yearly_points || winner.total_points,
    notes_uploaded: winner.yearly_notes_shared || winner.notes_shared,
    downloads_received: winner.downloads_received,
    referrals_count: winner.referrals_count,
    badge_title: `Year of the Best Student Award ${year}`,
    published_at: new Date().toISOString(),
    is_auto_calculated: true,
  };
}
