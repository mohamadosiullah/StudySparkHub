import { describe, expect, it } from "vitest";
import {
  computeAnnualAwardWinner,
  computeStudentMetrics,
  formatSsid,
  generateNextSsidFromList,
  generateReferralCode,
  getLeaderboardByCategory,
  getNoteEffectiveAiStatus,
  getTopContributorOfMonth,
  normalizePointsConfig,
  parseSsidNumber,
} from "@/utils/rewards";
import { computeTextSimilarity } from "@/utils/noteAnalysis";
import { MAX_FOUNDER_PHOTO_BYTES } from "@/utils/fileStorage";
import {
  DEFAULT_POINTS_CONFIG,
  type NoteItem,
  type PointTransactionItem,
  type ReferralRecordItem,
  type UserProfile,
} from "@/integrations/supabase/domainTypes";

describe("Student SSID & Referral Code generation", () => {
  it("generates sequential 6-digit SSIDs starting from SS-000001", () => {
    expect(generateNextSsidFromList([])).toBe("SS-000001");
    expect(generateNextSsidFromList([undefined, "invalid", "SS-000007"])).toBe("SS-000008");

    const existing = Array.from({ length: 15 }, (_, i) => formatSsid(i + 1));
    expect(existing[0]).toBe("SS-000001");
    expect(existing[14]).toBe("SS-000015");
    expect(generateNextSsidFromList(existing)).toBe("SS-000016");
    expect(parseSsidNumber("SS-000123")).toBe(123);
  });

  it("generates deterministic unique referral codes", () => {
    const codeA = generateReferralCode("uid_alpha_1", "Aashu Sharma");
    const codeB = generateReferralCode("uid_beta_2", "Aashu Sharma");
    expect(codeA).toMatch(/^SPARK-[A-Z0-9]+$/);
    expect(codeA).not.toBe(codeB);
    expect(generateReferralCode("uid_alpha_1", "Aashu Sharma")).toBe(codeA);
  });
});

describe("Points configuration & normalization", () => {
  it("uses smart defaults and safely clamps admin point overrides", () => {
    expect(normalizePointsConfig()).toEqual(DEFAULT_POINTS_CONFIG);
    expect(
      normalizePointsConfig({
        registration_points: 75,
        note_upload_points: -10,
        referral_points: 9999,
        note_download_points: 12,
      })
    ).toEqual({
      registration_points: 75,
      note_upload_points: DEFAULT_POINTS_CONFIG.note_upload_points,
      referral_points: 500,
      note_download_points: 12,
    });
  });
});

describe("Leaderboard, Top Contributor of the Month & Annual Best Student", () => {
  const now = new Date("2026-06-15T10:00:00Z");

  const users: UserProfile[] = [
    {
      user_id: "u1",
      ssid: "SS-000001",
      full_name: "Ananya Koirala",
      email: "ananya@example.com",
      role: "student",
      is_blocked: false,
      created_at: "2026-01-10T00:00:00Z",
    },
    {
      user_id: "u2",
      ssid: "SS-000002",
      full_name: "Bikash Thapa",
      email: "bikash@example.com",
      role: "student",
      is_blocked: false,
      created_at: "2026-02-05T00:00:00Z",
    },
    {
      user_id: "u3",
      ssid: "SS-000003",
      full_name: "Sita Gurung",
      email: "sita@example.com",
      role: "student",
      is_blocked: false,
      created_at: "2026-03-01T00:00:00Z",
    },
    {
      user_id: "u_blocked",
      ssid: "SS-000004",
      full_name: "Blocked Account",
      email: "blocked@example.com",
      role: "student",
      is_blocked: true,
      created_at: "2026-03-01T00:00:00Z",
    },
  ];

  const notes: NoteItem[] = [
    {
      id: "n1",
      user_id: "u1",
      title: "Electrostatics Notes",
      subject: "Physics",
      chapter: "Ch 1",
      file_url: "https://example.com/1.pdf",
      is_approved: true,
      downloads_count: 40,
      created_at: "2026-02-12T00:00:00Z",
    },
    {
      id: "n2",
      user_id: "u2",
      title: "Organic Mechanisms",
      subject: "Chemistry",
      chapter: "Ch 4",
      file_url: "https://example.com/2.pdf",
      is_approved: true,
      downloads_count: 15,
      created_at: "2026-06-05T00:00:00Z",
    },
    {
      id: "n3",
      user_id: "u2",
      title: "Thermodynamics Formula Sheet",
      subject: "Physics",
      chapter: "Ch 2",
      file_url: "https://example.com/3.pdf",
      is_approved: true,
      downloads_count: 10,
      created_at: "2026-06-08T00:00:00Z",
    },
    {
      id: "n4",
      user_id: "u_blocked",
      title: "Should Be Excluded",
      subject: "Physics",
      chapter: "Ch 9",
      file_url: "https://example.com/4.pdf",
      is_approved: true,
      downloads_count: 999,
      created_at: "2026-06-08T00:00:00Z",
    },
  ];

  const transactions: PointTransactionItem[] = [
    { id: "t1", user_id: "u1", action_type: "note_download", points: 200, description: "Downloads", created_at: "2026-03-01T00:00:00Z" },
    { id: "t2", user_id: "u2", action_type: "note_upload", points: 90, description: "Uploads", created_at: "2026-06-09T00:00:00Z" },
    { id: "t3", user_id: "u3", action_type: "referral", points: 120, description: "Referrals", created_at: "2026-06-10T00:00:00Z" },
    { id: "t4", user_id: "u_blocked", action_type: "registration", points: 500, description: "Blocked", created_at: "2026-06-10T00:00:00Z" },
  ];

  const referrals: ReferralRecordItem[] = [
    { id: "r1", referrer_id: "u3", referred_id: "x1", referral_code: "SPARK-S1", points_awarded: 40, status: "completed", created_at: "2026-06-10T00:00:00Z" },
    { id: "r2", referrer_id: "u3", referred_id: "x2", referral_code: "SPARK-S1", points_awarded: 40, status: "completed", created_at: "2026-06-11T00:00:00Z" },
    // Duplicate referral & self-referral should both be ignored
    { id: "r3", referrer_id: "u3", referred_id: "x2", referral_code: "SPARK-S1", points_awarded: 40, status: "completed", created_at: "2026-06-11T00:00:00Z" },
    { id: "r4", referrer_id: "u1", referred_id: "u1", referral_code: "SPARK-A1", points_awarded: 40, status: "completed", created_at: "2026-06-11T00:00:00Z" },
  ];

  it("ranks all 5 categories, monthly contributor, and annual award accurately while excluding blocked accounts", () => {
    const metrics = computeStudentMetrics({ users, notes, transactions, referrals, now });

    expect(metrics.some((m) => m.user_id === "u_blocked")).toBe(false);

    // Monthly leader: u3 (120 pts in June) > u2 (90 pts in June) > u1 (0 pts in June)
    const monthly = getLeaderboardByCategory(metrics, "monthly");
    expect(monthly[0].user_id).toBe("u3");
    expect(getTopContributorOfMonth(metrics)?.user_id).toBe("u3");

    // Overall leader: u1 (200 total pts)
    expect(getLeaderboardByCategory(metrics, "overall")[0].user_id).toBe("u1");

    // Most Notes Uploaded: u2 (2 shared notes)
    expect(getLeaderboardByCategory(metrics, "most_notes")[0].user_id).toBe("u2");

    // Most Downloaded Notes: u1 (40 downloads)
    expect(getLeaderboardByCategory(metrics, "most_downloads")[0].user_id).toBe("u1");

    // Most Successful Referrals: u3 (2 unique referrals; duplicate and self-referral ignored)
    const refBoard = getLeaderboardByCategory(metrics, "most_referrals");
    expect(refBoard[0].user_id).toBe("u3");
    expect(refBoard[0].referrals_count).toBe(2);

    // Annual Best Student: u1 (200 yearly points)
    const annual = computeAnnualAwardWinner(metrics, 2026);
    expect(annual?.user_id).toBe("u1");
    expect(annual?.ssid).toBe("SS-000001");
  });

  it("synthesizes accurate baseline points and rankings from users and notes when transactions ledger is empty", () => {
    const fallbackMetrics = computeStudentMetrics({
      users,
      notes,
      transactions: [],
      referrals,
      pointsConfig: {
        registration_points: 50,
        note_upload_points: 30,
        referral_points: 40,
        note_download_points: 5,
      },
      now,
    });

    // u1: 50 (reg) + 30 (1 approved note) + 40*5 (downloads) = 280 total
    const u1 = fallbackMetrics.find((m) => m.user_id === "u1");
    expect(u1?.total_points).toBe(280);

    // u2: 50 (Feb reg) + 60 (2 June notes) + (15+10)*5 (June downloads) = 235 total, 185 monthly
    const u2 = fallbackMetrics.find((m) => m.user_id === "u2");
    expect(u2?.total_points).toBe(235);
    expect(u2?.monthly_points).toBe(185);

    // Top contributor of June should be u2 (185 June pts > u3 80 June referral pts)
    expect(getTopContributorOfMonth(fallbackMetrics)?.user_id).toBe("u2");
    expect(computeAnnualAwardWinner(fallbackMetrics, 2026)?.user_id).toBe("u1");
  });
});

describe("AI note verification & duplicate similarity helpers", () => {
  it("flags high overlap for renamed/copied academic text and keeps distinct subjects low", () => {
    const original =
      "Principle of Conservation of Mechanical Energy. Consider a body of mass m held at height h above the ground. Kinetic energy is zero and potential energy is mgh.";
    const renamedCopy =
      "Principle of Conservation of Mechanical Energy. Consider a body of mass m held at height h above the ground. Kinetic energy is zero and potential energy equals mgh.";
    const unrelatedBiology =
      "Mitochondria are double-membrane bound organelles responsible for oxidative phosphorylation and ATP synthesis in eukaryotic cells.";

    expect(computeTextSimilarity(original, renamedCopy)).toBeGreaterThan(0.65);
    expect(computeTextSimilarity(original, unrelatedBiology)).toBeLessThan(0.2);
  });

  it("resolves all 5 AI status states cleanly", () => {
    expect(getNoteEffectiveAiStatus({ is_approved: true })).toBe("Approved");
    expect(getNoteEffectiveAiStatus({ is_approved: false })).toBe("Under AI Review");
    expect(getNoteEffectiveAiStatus({ is_approved: false, ai_status: "Duplicate Detected" })).toBe(
      "Duplicate Detected"
    );
    expect(getNoteEffectiveAiStatus({ is_approved: false, ai_status: "Rejected" })).toBe("Rejected");
    expect(getNoteEffectiveAiStatus({ is_approved: false, ai_status: "Pending Analysis" })).toBe(
      "Pending Analysis"
    );
  });

  it("enforces exact 200 MB founder photo upload limit constant", () => {
    expect(MAX_FOUNDER_PHOTO_BYTES).toBe(200 * 1024 * 1024);
  });
});
