#!/usr/bin/env node
/**
 * One-time migration script to restore StudySpark backup users into Supabase Auth (auth.users)
 * while preserving their exact original UUIDs, emails, full names, SSIDs, and roles.
 *
 * Security:
 * - Never hardcode SUPABASE_SERVICE_ROLE_KEY in this file or commit it to Git.
 * - Pass it via environment variable when running locally.
 * - Each created account receives a cryptographically random temporary password (never logged)
 *   so users must set their own password via Forgot Password (or pass --send-reset).
 *
 * Usage:
 *   # 1. Preview accounts without modifying Supabase:
 *   node scripts/migrate-auth-users.mjs --dry-run
 *
 *   # 2. Create missing accounts in Supabase Authentication (auth.users) + sync profiles/roles:
 *   SUPABASE_SERVICE_ROLE_KEY="your_service_role_key" node scripts/migrate-auth-users.mjs
 *
 *   # 3. Also send password reset links to newly created users (requires working SMTP):
 *   SUPABASE_SERVICE_ROLE_KEY="your_service_role_key" node scripts/migrate-auth-users.mjs --send-reset
 *
 *   # 4. Optional custom backup CSV file:
 *   SUPABASE_SERVICE_ROLE_KEY="your_service_role_key" node scripts/migrate-auth-users.mjs --csv ./backup.csv
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const sendReset = args.includes("--send-reset");
const skipProfileSync = args.includes("--skip-profile-sync");
const csvFlagIdx = args.indexOf("--csv");
const customCsvPath = csvFlagIdx !== -1 && args[csvFlagIdx + 1] ? args[csvFlagIdx + 1] : null;

const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  "https://bzladgegpcllgvqmaclr.supabase.co"
).replace(/\/$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SITE_URL = (process.env.SITE_URL || "https://studyspark.mohamadosiullah.com.np").replace(/\/$/, "");

const ADMIN_EMAILS = new Set([
  "mdasiullah195@gmail.com",
  "mohamadosiullah@gmail.com",
  "shaheentravel202@gmail.com",
]);

function parseSemicolonRows(rawText) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < rawText.length; i++) {
    const ch = rawText[i];
    const next = rawText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ";") {
      row.push(field);
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

function loadBackupCsvText() {
  if (customCsvPath) {
    const resolved = path.resolve(process.cwd(), customCsvPath);
    return fs.readFileSync(resolved, "utf8");
  }
  const backupTsPath = path.join(ROOT_DIR, "src", "integrations", "supabase", "backupImport.ts");
  const content = fs.readFileSync(backupTsPath, "utf8");
  const match = content.match(/export const BUNDLED_BACKUP_CSV = `([\s\S]*?)`;/);
  if (!match) {
    throw new Error(`Could not extract BUNDLED_BACKUP_CSV from ${backupTsPath}`);
  }
  return match[1];
}

function extractUsersAndRoles(csvText) {
  const rows = parseSemicolonRows(csvText);
  let section = null;
  const rolesByUserId = new Map();
  const profiles = [];

  for (const cols of rows) {
    const joined = cols.map((c) => c.trim()).join(";");
    if (joined === "id;user_id;role") {
      section = "user_roles";
      continue;
    }
    if (joined.startsWith("id;user_id;full_name;email;avatar_url;is_blocked;created_at;updated_at")) {
      section = "profiles";
      continue;
    }
    if (
      joined.startsWith("id;founder_name;") ||
      joined.startsWith("id;user_id;subject;chapter;") ||
      joined.startsWith("id;title;content;") ||
      joined.startsWith("id;user_id;rating;") ||
      joined.startsWith("id;name;question;") ||
      joined.startsWith("id;question_id;name;") ||
      joined.startsWith("id;name;email;subject;") ||
      joined.startsWith("id;user_id;type;message;") ||
      joined.startsWith("id;sender_id;receiver_id;")
    ) {
      section = "other";
      continue;
    }

    if (section === "user_roles" && cols.length >= 3) {
      const userId = cols[1]?.trim();
      const role = cols[2]?.trim().toLowerCase() === "admin" ? "admin" : "user";
      if (userId) rolesByUserId.set(userId, role);
    } else if (section === "profiles" && cols.length >= 6) {
      const userId = cols[1]?.trim();
      const fullName = cols[2]?.trim() || "";
      const email = cols[3]?.trim().toLowerCase() || "";
      const avatarUrl = cols[4]?.trim() || null;
      const isBlocked = cols[5]?.trim().toLowerCase() === "true";
      const ssid = cols[8]?.trim() || null;
      if (userId && email && email.includes("@")) {
        profiles.push({
          user_id: userId,
          email,
          full_name: fullName || email.split("@")[0],
          avatar_url: avatarUrl,
          is_blocked: isBlocked,
          ssid,
          role:
            rolesByUserId.get(userId) === "admin" || ADMIN_EMAILS.has(email) ? "admin" : "user",
        });
      }
    }
  }

  return profiles;
}

async function listAllExistingAuthUsers(supabase) {
  const byId = new Map();
  const byEmail = new Map();
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`Failed to list existing Supabase Auth users: ${error.message}`);
    }
    const users = data?.users || [];
    for (const u of users) {
      byId.set(u.id, u);
      if (u.email) byEmail.set(u.email.toLowerCase(), u);
    }
    if (users.length < perPage) break;
    page += 1;
  }

  return { byId, byEmail };
}

async function main() {
  const csvText = loadBackupCsvText();
  const users = extractUsersAndRoles(csvText);

  if (users.length === 0) {
    console.error("No valid user rows found in backup CSV.");
    process.exit(1);
  }

  console.log(`Loaded ${users.length} backup user(s) from ${customCsvPath || "BUNDLED_BACKUP_CSV"}.`);
  console.log(`Target Supabase URL: ${SUPABASE_URL}`);

  if (dryRun) {
    console.log("\n[DRY RUN] Users that would be checked / created in Supabase Auth:");
    for (const u of users) {
      console.log(`  - ${u.ssid || "NO-SSID"} | ${u.email} | ${u.full_name} | role=${u.role} | id=${u.user_id}`);
    }
    console.log("\nNo changes were made. Re-run with SUPABASE_SERVICE_ROLE_KEY set to apply.");
    return;
  }

  if (!SUPABASE_SERVICE_ROLE_KEY) {
    console.error(
      "Missing SUPABASE_SERVICE_ROLE_KEY environment variable.\n" +
        "Run:\n" +
        '  SUPABASE_SERVICE_ROLE_KEY="your_service_role_key" node scripts/migrate-auth-users.mjs'
    );
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { byId, byEmail } = await listAllExistingAuthUsers(supabase);
  console.log(`Found ${byId.size} existing user(s) in Supabase Authentication.`);

  let created = 0;
  let skipped = 0;
  let failed = 0;
  let resetSent = 0;

  for (const u of users) {
    const existingById = byId.get(u.user_id);
    const existingByEmail = byEmail.get(u.email);

    if (existingById || existingByEmail) {
      const match = existingById || existingByEmail;
      const note =
        match.id !== u.user_id
          ? `email already exists with different id (${match.id})`
          : "already exists";
      console.log(`  [SKIP] ${u.email} (${note})`);
      skipped += 1;
      continue;
    }

    const tempPassword = crypto.randomBytes(24).toString("base64url");
    const { data, error } = await supabase.auth.admin.createUser({
      id: u.user_id,
      email: u.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: u.full_name,
        avatar_url: u.avatar_url || undefined,
        ssid: u.ssid || undefined,
      },
    });

    if (error) {
      console.error(`  [FAIL] ${u.email}: ${error.message}`);
      failed += 1;
      continue;
    }

    created += 1;
    console.log(`  [CREATED] ${u.email} (id=${data.user?.id || u.user_id}, ssid=${u.ssid || "n/a"}, role=${u.role})`);

    if (!skipProfileSync) {
      const referralCode = `SPARK-${u.user_id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
      const { error: profErr } = await supabase.from("profiles").upsert(
        {
          user_id: u.user_id,
          email: u.email,
          full_name: u.full_name,
          avatar_url: u.avatar_url,
          is_blocked: u.is_blocked,
          ssid: u.ssid,
          referral_code: referralCode,
        },
        { onConflict: "user_id" }
      );
      if (profErr) {
        console.warn(`    [WARN] Could not sync profile for ${u.email}: ${profErr.message}`);
      }

      const { error: roleErr } = await supabase.from("user_roles").upsert(
        {
          user_id: u.user_id,
          role: u.role,
        },
        { onConflict: "user_id,role" }
      );
      if (roleErr) {
        console.warn(`    [WARN] Could not sync role for ${u.email}: ${roleErr.message}`);
      }
    }

    if (sendReset) {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(u.email, {
        redirectTo: `${SITE_URL}/auth?type=recovery`,
      });
      if (resetErr) {
        console.warn(`    [WARN] Could not send reset email to ${u.email}: ${resetErr.message}`);
      } else {
        resetSent += 1;
      }
    }
  }

  console.log("\nMigration complete:");
  console.log(`  Created: ${created}`);
  console.log(`  Skipped: ${skipped}`);
  console.log(`  Failed:  ${failed}`);
  if (sendReset) {
    console.log(`  Reset emails sent: ${resetSent}`);
  }
  console.log("\nNext step: Users can now click Forgot Password on the login page to set their own password.");
}

main().catch((err) => {
  console.error("Migration failed:", err.message || err);
  process.exit(1);
});
