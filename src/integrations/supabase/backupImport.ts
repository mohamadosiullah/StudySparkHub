import { supabase, ADMIN_EMAILS } from "./client";
import type { SiteSettingsItem } from "./domainTypes";

export const BUNDLED_BACKUP_CSV = `id;founder_name;founder_photo_url;founder_institution;founder_class;founder_address;founder_email;created_at;updated_at
57a65aa0-0bf2-4536-9f1d-fac34be9b77e;Mohamad Osiullah;;Class 12 — NSS (NIST), Lainchaur;Class 12;Kathmandu, Nepal;mdasiullah195@gmail.com;2026-06-21 16:36:33.967594+00;2026-06-21 16:48:04.123207+00
id;user_id;role
71aee044-c929-419e-bf78-fa71fafa288e;06330351-93c1-429f-882f-d4ab887b7041;user
a59676b9-5cab-486c-8d3e-910604af690a;cc458412-ed7c-4dae-a3ff-8192bb6ca267;admin
582cf7db-d92d-4950-8678-57d44d81f87e;b4c91065-5204-4a77-abc0-1ddc33b27b06;user
312b21a3-c5a4-423f-b339-051e5b6bcde6;d0daae18-b9e6-4bc8-9b25-6ebf5bcd59a9;user
f535620b-c6c7-4dcc-8f2c-619715fc0bf2;932ec04e-1dfe-483a-b152-83ddbcc2c85e;user
535764c8-9cb3-4e5a-a613-b40cdf7c0d15;ec2a7c03-949d-4ab1-8cba-008e17e6b940;user
7eba302b-4df6-4e67-9ef3-e259e5b1fb54;7d44fcb1-23f6-4d7a-a740-51d9e085bfb9;user
ed2c32ea-2dd7-480c-9198-1d39b83a9a7a;6052578f-595a-413b-8452-249cccda805b;user
b5d5b258-378a-4ff3-ae2b-216e4f38eb5e;8b7e1d4c-b1ca-414a-890e-e14069f22956;user
285763d9-a2a3-4c89-b347-f51ed9e64e26;3bb57fb7-8b9f-46db-b6f9-d1975046e2df;user
74b9b520-3e09-4f6c-b126-7127fb065c97;57111286-812a-40d8-b696-816e2badce2b;user
373474aa-6412-4325-9e91-ae2f9ff8cb5a;9a8eef21-ab28-431a-97d9-f643f45af91a;user
645fa5a0-026f-4d54-8575-af59092c3ae8;9bc5ee7f-38a4-464e-a035-2b27fed0ec1e;user
id;user_id;full_name;email;avatar_url;is_blocked;created_at;updated_at;ssid
7b953622-8b6f-44be-ace9-a03eff540c78;06330351-93c1-429f-882f-d4ab887b7041;Jamal;shaheentravel202@gmail.com;;false;2026-03-28 06:49:21.253379+00;2026-12-17 04:39:59.994762+00;SS-000001
661656a7-529b-4d70-bcaf-a5ce5499261e;cc458412-ed7c-4dae-a3ff-8192bb6ca267;Mohamad Osiullah;mohamadosiullah@gmail.com;https://bzladgegpcllgvqmaclr.supabase.co/storage/v1/object/public/notes/avatars/cc458412-ed7c-4dae-a3ff-8192bb6ca267.jpg;false;2026-03-28 06:55:56.234707+00;2026-12-17 04:39:59.994762+00;SS-000002
5a783d62-417d-4820-9aa5-64a424930135;b4c91065-5204-4a77-abc0-1ddc33b27b06;Ranjit Sah;ranjitsah9818@gmail.com;;false;2026-03-28 07:33:03.160189+00;2026-12-17 04:39:59.994762+00;SS-000003
7f2f6d79-43af-485c-af93-e8afebcaf2f6;d0daae18-b9e6-4bc8-9b25-6ebf5bcd59a9;SAJID Alam;mohamadosiullah839@gmail.com;;false;2026-03-28 08:01:11.733746+00;2026-12-17 04:39:59.994762+00;SS-000004
4145e6ed-d8be-41e8-bd25-afb80f208e95;932ec04e-1dfe-483a-b152-83ddbcc2c85e;Farhan manrul haque;farhanhaque@2026gmail.com;;false;2026-03-28 08:25:25.239533+00;2026-12-17 04:39:59.994762+00;SS-000005
acbpf330-4f87-4f82-8705-4892bfebd8b8;ec2a7c03-949d-4ab1-8cba-008e17e6b940;Remember Name;remembern428@gmail.com;;false;2026-03-29 12:46:27.222792+00;2026-12-17 04:39:59.994762+00;SS-000006
4864507d-8ffe-4641-b931-bb3d0407cfcd;bc84a144-a27c-4475-97ad-2a13d3bd85aa;abc;abc@gmail.com;https://bzladgegpcllgvqmaclr.supabase.co/storage/v1/object/public/notes/avatars/bc84a144-a27c-4475-97ad-2a13d3bd85aa.jpeg;false;2026-03-29 16:29:46.139711+00;2026-12-17 04:39:59.994762+00;SS-000007
afc08c78-65c9-4be0-9bb3-186a55f8dde4;10b92240-f6db-4533-8950-3a97df09d2b4;abcd;abcd@gmail.com;;false;2026-03-29 17:31:58.765785+00;2026-12-17 04:39:59.994762+00;SS-000008
ae38bd9d-5427-42e6-9a5f-8c858cf7c0a7;7d44fcb1-23f6-4d7a-a740-51d9e085bfb9;Naushad Zehen;naushadzehen674@gmail.com;;false;2026-03-30 04:24:53.698755+00;2026-12-17 04:39:59.994762+00;SS-000009
2a278111-bf60-4452-8f30-678e6971f200;6052578f-595a-413b-8452-249cccda805b;Mohamad Asiullah;mohamadasiullah@gmail.com;;false;2026-04-01 17:32:49.123323+00;2026-12-17 04:39:59.994762+00;SS-000010
fb174c55-1c87-4af2-9142-68f4260c3e77;8b7e1d4c-b1ca-414a-890e-e14069f22956;absde;abcde@gmail.com;https://bzladgegpcllgvqmaclr.supabase.co/storage/v1/object/public/notes/avatars/8b7e1d4c-b1ca-414a-890e-e14069f22956.png;false;2026-04-02 07:46:10.760529+00;2026-12-17 04:39:59.994762+00;SS-000011
58f03fa8-6ec4-4ee6-ae50-5eef768befaf;3bb57fb7-8b9f-46db-b6f9-d1975046e2df;md osiullah;mdasiullah195@gmail.com;;false;2026-04-14 07:58:08.542716+00;2026-12-17 04:39:59.994762+00;SS-000012
3df97c4a-547f-4eca-b098-da27b8f3ccf1;57111286-812a-40d8-b696-816e2badce2b;md;mdjamalalam2080@gmail.com;;false;2026-08-15 09:09:50.729776+00;2026-12-17 04:39:59.994762+00;SS-000013
19a3ddac-966b-495a-9b66-5f1ba891b88a;9a8eef21-ab28-431a-97d9-f643f45af91a;Milán Santoro;msantoropacheco@gmail.com;;false;2026-10-03 16:08:37.685395+00;2026-12-17 04:39:59.994762+00;SS-000014
77ef11a0-b6d2-4b45-b4f8-17f650fa0da9;9bc5ee7f-38a4-464e-a035-2b27fed0ec1e;Dipaunsh;dipaunsh@gmail.com;;false;2026-11-26 08:59:41.663811+00;2026-12-17 04:39:59.994762+00;SS-000015
id;user_id;subject;chapter;title;description;file_url;file_name;is_approved;created_at;updated_at;view_count;download_count
498db98e-0ea7-4f97-9d5e-542ec214733b;cc458412-ed7c-4dae-a3ff-8192bb6ca267;Chemistry;Soap and Detergent;Soap and Detergent project work;"Soap and Detergent project work by Mohamad Osiullah 
National School Of Sciences (NIST)";https://bzladgegpcllgvqmaclr.supabase.co/storage/v1/object/public/notes/1774681834609-lrgfql.pdf;Chem Project Work.pdf;true;2026-03-28 07:10:41.820163+00;2026-03-28 07:13:24.505558+00;0;0
a1669d5c-e969-4813-8a09-07047135e347;cc458412-ed7c-4dae-a3ff-8192bb6ca267;Computer Science;Computer System;#Microprocessor., #Bus System. , # Components of Computer System. ;;https://bzladgegpcllgvqmaclr.supabase.co/storage/v1/object/public/notes/1774683732464-hb7sct.pdf;Test Preparation.pdf;true;2026-03-28 07:43:00.411047+00;2026-03-28 07:43:00.411047+00;0;0
657ea74f-07e8-4573-ae1b-4d305fcde3f0;cc458412-ed7c-4dae-a3ff-8192bb6ca267;Computer Science;C-Programming ;Programming language ;C-programming, Programming Language, flow charts, algorithms,  | Class: 11  | Uploaded by: Mohamad Osiullah (admin);https://bzladgegpcllgvqmaclr.supabase.co/storage/v1/object/public/notes/1774889577457-6grcts.pdf;C-programming chap-5.pdf;true;2026-03-30 16:53:06.492733+00;2026-03-30 16:54:21.240798+00;0;0
74bc3eb9-7f76-46b4-9fdd-fbf9356eb769;8b7e1d4c-b1ca-414a-890e-e14069f22956;Chemistry;mole Consept;mole;What is mole? | Class: 11 | Uploaded by: user;https://bzladgegpcllgvqmaclr.supabase.co/storage/v1/object/public/notes/1775116914127-0xbtp.jpg;What-is-a-Mole.jpg;true;2026-04-02 08:01:54.612345+00;2026-04-02 08:02:12.087449+00;0;0
58230341-29b3-4dba-9228-4d479cebd30a;3bb57fb7-8b9f-46db-b6f9-d1975046e2df;Computer Science;unit-4;Application Package;Computer Science, class 11 unit 4 note | Class: 11;https://bzladgegpcllgvqmaclr.supabase.co/storage/v1/object/public/notes/1776153585509-aw7hoc.pdf;Unit-4-Application-Package-1.pdf;true;2026-04-14 07:59:46.301497+00;2026-04-14 08:00:20.519315+00;0;0
55e759d0-ed23-4f20-a7f6-01553698e358;d0daae18-b9e6-4bc8-9b25-6ebf5bcd59a9;Physics;Modern Physics ;Motion of electric beam ;Motion of electric beam In electric field  | Class: 12 | Uploaded by: Mohamad Osiullah ;https://bzladgegpcllgvqmaclr.supabase.co/storage/v1/object/public/notes/d0daae18-b9e6-4bc8-9b25-6ebf5bcd59a9/1782656619489-6iu7j.jpg;image.jpg;false;2026-06-28 14:23:42.316667+00;2026-06-28 14:23:42.316667+00;0;0
id;title;content;is_active;created_at;user_id
0bbf8ba0-155a-4388-87ad-ff348fa2ae9d;Important Notice!;"This is to inform all of you. you can upload all subject notes and important question and + Answer for your future use and help to other students. 
-THANK YOU-
•MOHAMAD OSIULLAH•";true;2026-03-29 19:03:03.911309+00;cc458412-ed7c-4dae-a3ff-8192bb6ca267
id;user_id;rating;message;created_at
b45c3273-15c0-47a4-a789-0d4d2e6725c2;d0daae18-b9e6-4bc8-9b25-6ebf5bcd59a9;5;Its Helpful ;2026-03-28 08:02:37.452487+00
84ba4106-ffd7-4033-adfe-0ba141f08a87;cc458412-ed7c-4dae-a3ff-8192bb6ca267;5;Good!;2026-03-30 16:37:56.289154+00
id;name;question;user_id;created_at
f120a88c-3218-49b9-9171-6bd090eba0b8;md;;06330351-93c1-429f-882f-d4ab887b7041;2026-04-01 03:38:34.728153+00
id;question_id;name;answer;user_id;created_at
c71304e2-8629-49eb-bdcd-7c0c2c8df448;f120a88c-3218-49b9-9171-6bd090eba0b8;U;Uuh;cc458412-ed7c-4dae-a3ff-8192bb6ca267;2026-04-01 17:25:22.582387+00
id;name;email;subject;message;is_read;created_at
66325612-9311-4792-adf8-39e504a6d1a4;Md jamal;abd@gmail.com;Feedback ;In my opinion if add a new feture in this website ;true;2026-03-29 17:18:04.815768+00
97e1e434-1894-43ae-ae44-156cd917c7f1;Simmaran Adhikari ;lalbabuyadav4208@gmail.com;English ;Hlo;false;2026-04-01 17:38:42.448833+00
id;user_id;type;message;is_read;created_at
b1c9689a-7ece-4902-b533-98d14316a670;bc84a144-a27c-4475-97ad-2a13d3bd85aa;warning;aa;true;2026-03-31 03:10:59.044149+00
a336bc58-a33d-4d64-b931-549748910ca1;bc84a144-a27c-4475-97ad-2a13d3bd85aa;warning;You are restricted  ;false;2026-04-01 17:27:14.48511+00
id;sender_id;receiver_id;status;created_at
f56f20c8-6f39-4ff6-ac3d-ae53d2e46242;cc458412-ed7c-4dae-a3ff-8192bb6ca267;3bb57fb7-8b9f-46db-b6f9-d1975046e2df;accepted;2026-04-14 08:00:35.936402+00
748d2c84-c1b9-4937-9b51-875bb4490b7b;d0daae18-b9e6-4bc8-9b25-6ebf5bcd59a9;cc458412-ed7c-4dae-a3ff-8192bb6ca267;pending;2026-06-21 16:19:30.594942+00
id;sender_id;receiver_id;message;is_flagged;created_at
f712b34a-0b5f-4fad-8a15-8174e76b7a2a;cc458412-ed7c-4dae-a3ff-8192bb6ca267;06330351-93c1-429f-882f-d4ab887b7041;hi;false;2026-04-01 04:00:52.125822+00
7003d807-4514-4815-ba99-692474c17fb0;cc458412-ed7c-4dae-a3ff-8192bb6ca267;6052578f-595a-413b-8452-249cccda805b;Hi;false;2026-04-01 17:34:13.311067+00
ad2d1597-780e-427c-a5d8-b72241c663a1;cc458412-ed7c-4dae-a3ff-8192bb6ca267;cc458412-ed7c-4dae-a3ff-8192bb6ca267;h;false;2026-04-14 08:01:00.081214+00`;

type TableMode =
  | "site_settings"
  | "user_roles"
  | "profiles"
  | "notes"
  | "notices"
  | "reviews"
  | "public_questions"
  | "public_answers"
  | "contact_messages"
  | "user_warnings"
  | "chat_requests"
  | "chat_messages";

export interface ParsedBackup {
  siteSettings: Partial<SiteSettingsItem> | null;
  rolesByUserId: Record<string, "admin" | "student">;
  profiles: Array<{
    user_id: string;
    full_name: string;
    email: string;
    avatar_url: string | null;
    is_blocked: boolean;
    created_at: string;
    updated_at: string;
    ssid?: string;
  }>;
  notes: Array<{
    id: string;
    user_id: string;
    subject: string;
    chapter: string;
    title: string;
    description: string;
    file_url: string;
    file_name: string;
    is_approved: boolean;
    created_at: string;
    updated_at: string;
    views_count: number;
    downloads_count: number;
  }>;
  notices: Array<{
    id: string;
    title: string;
    content: string;
    is_active: boolean;
    created_at: string;
    user_id: string;
  }>;
  reviews: Array<{
    id: string;
    user_id: string;
    rating: number;
    message: string;
    created_at: string;
  }>;
  publicQuestions: Array<{
    id: string;
    author_name: string;
    question: string;
    user_id: string;
    created_at: string;
  }>;
  publicAnswers: Array<{
    id: string;
    question_id: string;
    author_name: string;
    answer: string;
    user_id: string;
    created_at: string;
  }>;
  contactMessages: Array<{
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    is_read: boolean;
    created_at: string;
  }>;
  userWarnings: Array<{
    id: string;
    user_id: string;
    type: "warning" | "notice";
    message: string;
    is_read: boolean;
    created_at: string;
  }>;
  chatRequests: Array<{
    id: string;
    sender_id: string;
    receiver_id: string;
    status: "pending" | "accepted" | "rejected";
    created_at: string;
  }>;
  chatMessages: Array<{
    id: string;
    sender_id: string;
    receiver_id: string;
    message: string;
    is_flagged: boolean;
    created_at: string;
  }>;
}

const normalizePgTimestamp = (ts?: string): string => {
  if (!ts) return new Date().toISOString();
  const cleaned = ts.trim().replace(" ", "T").replace(/\+00(:00)?$/, "Z");
  const parsed = new Date(cleaned);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
};

function parseSemicolonRows(rawText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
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

function detectHeaderMode(cols: string[]): TableMode | null {
  const joined = cols.map((c) => c.trim()).join(";");
  if (
    joined ===
    "id;founder_name;founder_photo_url;founder_institution;founder_class;founder_address;founder_email;created_at;updated_at"
  )
    return "site_settings";
  if (joined === "id;user_id;role") return "user_roles";
  if (joined === "id;user_id;full_name;email;avatar_url;is_blocked;created_at;updated_at;ssid")
    return "profiles";
  if (
    joined ===
    "id;user_id;subject;chapter;title;description;file_url;file_name;is_approved;created_at;updated_at;view_count;download_count"
  )
    return "notes";
  if (joined === "id;title;content;is_active;created_at;user_id") return "notices";
  if (joined === "id;user_id;rating;message;created_at") return "reviews";
  if (joined === "id;name;question;user_id;created_at") return "public_questions";
  if (joined === "id;question_id;name;answer;user_id;created_at") return "public_answers";
  if (joined === "id;name;email;subject;message;is_read;created_at") return "contact_messages";
  if (joined === "id;user_id;type;message;is_read;created_at") return "user_warnings";
  if (joined === "id;sender_id;receiver_id;status;created_at") return "chat_requests";
  if (joined === "id;sender_id;receiver_id;message;is_flagged;created_at") return "chat_messages";
  return null;
}

export function parseBackupCsv(rawText: string): ParsedBackup {
  const rows = parseSemicolonRows(rawText);

  let mode: TableMode | null = null;
  let siteSettings: Partial<SiteSettingsItem> | null = null;
  const rolesByUserId: Record<string, "admin" | "student"> = {};
  const profiles: ParsedBackup["profiles"] = [];
  const notes: ParsedBackup["notes"] = [];
  const notices: ParsedBackup["notices"] = [];
  const reviews: ParsedBackup["reviews"] = [];
  const publicQuestions: ParsedBackup["publicQuestions"] = [];
  const publicAnswers: ParsedBackup["publicAnswers"] = [];
  const contactMessages: ParsedBackup["contactMessages"] = [];
  const userWarnings: ParsedBackup["userWarnings"] = [];
  const chatRequests: ParsedBackup["chatRequests"] = [];
  const chatMessages: ParsedBackup["chatMessages"] = [];

  for (const cols of rows) {
    const headerMode = detectHeaderMode(cols);
    if (headerMode) {
      mode = headerMode;
      continue;
    }

    if (mode === "site_settings" && cols.length >= 7) {
      siteSettings = {
        founder_name: cols[1]?.trim() || "Mohamad Osiullah",
        founder_photo_url: cols[2]?.trim() ? cols[2].trim() : null,
        founder_institution: cols[3]?.trim() || "Class 12 — NSS (NIST), Lainchaur",
        founder_class: cols[4]?.trim() || "Class 12",
        founder_address: cols[5]?.trim() || "Kathmandu, Nepal",
        founder_email: cols[6]?.trim() || "mdasiullah195@gmail.com",
        updated_at: normalizePgTimestamp(cols[8] || cols[7]),
      };
    } else if (mode === "user_roles" && cols.length >= 3) {
      const uid = cols[1]?.trim();
      const rawRole = cols[2]?.trim().toLowerCase();
      if (uid) rolesByUserId[uid] = rawRole === "admin" ? "admin" : "student";
    } else if (mode === "profiles" && cols.length >= 8) {
      const userId = cols[1]?.trim();
      const email = cols[3]?.trim() || "";
      if (!userId || !email) continue;
      profiles.push({
        user_id: userId,
        full_name: cols[2]?.trim() || email.split("@")[0] || "Student",
        email,
        avatar_url: cols[4]?.trim() ? cols[4].trim() : null,
        is_blocked: cols[5]?.trim().toLowerCase() === "true",
        created_at: normalizePgTimestamp(cols[6]),
        updated_at: normalizePgTimestamp(cols[7]),
        ssid: cols[8]?.trim() || undefined,
      });
    } else if (mode === "notes" && cols.length >= 9) {
      const id = cols[0]?.trim();
      if (!id) continue;
      notes.push({
        id,
        user_id: cols[1]?.trim() || "admin",
        subject: cols[2]?.trim() || "Other",
        chapter: cols[3]?.trim() || "",
        title: cols[4]?.trim() || "Study Note",
        description: cols[5]?.trim() || "",
        file_url: cols[6]?.trim() || "",
        file_name: cols[7]?.trim() || "document.pdf",
        is_approved: cols[8]?.trim().toLowerCase() === "true",
        created_at: normalizePgTimestamp(cols[9]),
        updated_at: normalizePgTimestamp(cols[10] || cols[9]),
        views_count: Number(cols[11] || 0) || 0,
        downloads_count: Number(cols[12] || 0) || 0,
      });
    } else if (mode === "notices" && cols.length >= 5) {
      const id = cols[0]?.trim();
      if (!id) continue;
      notices.push({
        id,
        title: cols[1]?.trim() || "Notice",
        content: cols[2]?.trim() || "",
        is_active: cols[3]?.trim().toLowerCase() !== "false",
        created_at: normalizePgTimestamp(cols[4]),
        user_id: cols[5]?.trim() || "",
      });
    } else if (mode === "reviews" && cols.length >= 5) {
      const id = cols[0]?.trim();
      if (!id) continue;
      reviews.push({
        id,
        user_id: cols[1]?.trim() || "",
        rating: Number(cols[2] || 5) || 5,
        message: cols[3]?.trim() || "",
        created_at: normalizePgTimestamp(cols[4]),
      });
    } else if (mode === "public_questions" && cols.length >= 5) {
      const id = cols[0]?.trim();
      if (!id) continue;
      publicQuestions.push({
        id,
        author_name: cols[1]?.trim() || "Student",
        question: cols[2]?.trim() || "",
        user_id: cols[3]?.trim() || "",
        created_at: normalizePgTimestamp(cols[4]),
      });
    } else if (mode === "public_answers" && cols.length >= 6) {
      const id = cols[0]?.trim();
      if (!id) continue;
      publicAnswers.push({
        id,
        question_id: cols[1]?.trim() || "",
        author_name: cols[2]?.trim() || "Student",
        answer: cols[3]?.trim() || "",
        user_id: cols[4]?.trim() || "",
        created_at: normalizePgTimestamp(cols[5]),
      });
    } else if (mode === "contact_messages" && cols.length >= 7) {
      const id = cols[0]?.trim();
      if (!id) continue;
      contactMessages.push({
        id,
        name: cols[1]?.trim() || "User",
        email: cols[2]?.trim() || "",
        subject: cols[3]?.trim() || "Message",
        message: cols[4]?.trim() || "",
        is_read: cols[5]?.trim().toLowerCase() === "true",
        created_at: normalizePgTimestamp(cols[6]),
      });
    } else if (mode === "user_warnings" && cols.length >= 6) {
      const id = cols[0]?.trim();
      if (!id) continue;
      userWarnings.push({
        id,
        user_id: cols[1]?.trim() || "",
        type: cols[2]?.trim().toLowerCase() === "notice" ? "notice" : "warning",
        message: cols[3]?.trim() || "",
        is_read: cols[4]?.trim().toLowerCase() === "true",
        created_at: normalizePgTimestamp(cols[5]),
      });
    } else if (mode === "chat_requests" && cols.length >= 5) {
      const id = cols[0]?.trim();
      if (!id) continue;
      const st = cols[3]?.trim().toLowerCase();
      chatRequests.push({
        id,
        sender_id: cols[1]?.trim() || "",
        receiver_id: cols[2]?.trim() || "",
        status: st === "accepted" ? "accepted" : st === "rejected" ? "rejected" : "pending",
        created_at: normalizePgTimestamp(cols[4]),
      });
    } else if (mode === "chat_messages" && cols.length >= 6) {
      const id = cols[0]?.trim();
      if (!id) continue;
      chatMessages.push({
        id,
        sender_id: cols[1]?.trim() || "",
        receiver_id: cols[2]?.trim() || "",
        message: cols[3]?.trim() || "",
        is_flagged: cols[4]?.trim().toLowerCase() === "true",
        created_at: normalizePgTimestamp(cols[5]),
      });
    }
  }

  return {
    siteSettings,
    rolesByUserId,
    profiles,
    notes,
    notices,
    reviews,
    publicQuestions,
    publicAnswers,
    contactMessages,
    userWarnings,
    chatRequests,
    chatMessages,
  };
}

export interface BackupImportResult {
  profilesImported: number;
  profilesUpdated: number;
  notesImported: number;
  noticesImported: number;
  reviewsImported: number;
  questionsImported: number;
  answersImported: number;
  contactsImported: number;
  warningsImported: number;
  chatRequestsImported: number;
  chatMessagesImported: number;
  siteSettingsUpdated: boolean;
  skippedDueToFkCount: number;
}

const inferClassLevel = (description: string): string | undefined => {
  if (/class:\s*11\b/i.test(description)) return "Class 11 (+2 / Intermediate)";
  if (/class:\s*12\b/i.test(description)) return "Class 12 (+2 / Higher Secondary)";
  return undefined;
};

export async function importBackupCsvToSupabase(
  csvText = BUNDLED_BACKUP_CSV
): Promise<BackupImportResult> {
  const parsed = parseBackupCsv(csvText);

  const { data: existingProfiles } = await supabase.from("profiles").select("*");
  const existingByEmail = new Map<string, any>();
  const existingUserIds = new Set<string>();
  const nameByUserId = new Map<string, string>();
  const liveUidByEmailUid = new Map<string, string>();

  if (Array.isArray(existingProfiles)) {
    for (const p of existingProfiles) {
      existingUserIds.add(p.user_id);
      if (p.full_name) nameByUserId.set(p.user_id, p.full_name);
      if (p.email) existingByEmail.set(p.email.toLowerCase().trim(), p);
    }
  }

  for (const p of parsed.profiles) {
    nameByUserId.set(p.user_id, p.full_name);
    const matched = existingByEmail.get(p.email.toLowerCase().trim());
    if (matched) {
      liveUidByEmailUid.set(p.user_id, matched.user_id);
    }
  }

  const resolveUid = (uid: string) => liveUidByEmailUid.get(uid) || uid;

  let profilesImported = 0;
  let profilesUpdated = 0;
  let skippedDueToFkCount = 0;

  for (const p of parsed.profiles) {
    const existing = existingByEmail.get(p.email.toLowerCase().trim());
    const targetUid = existing?.user_id || p.user_id;
    const { error } = await supabase.from("profiles").upsert(
      {
        user_id: targetUid,
        email: p.email,
        full_name: existing?.full_name || p.full_name,
        avatar_url: existing?.avatar_url || p.avatar_url || null,
        is_blocked: existing?.is_blocked ?? p.is_blocked,
        ssid: existing?.ssid || p.ssid || null,
        created_at: existing?.created_at || p.created_at,
        updated_at: p.updated_at,
      },
      { onConflict: "user_id" }
    );

    if (error) {
      skippedDueToFkCount += 1;
      continue;
    }

    if (existing) profilesUpdated += 1;
    else profilesImported += 1;

    const isAdminEmail = ADMIN_EMAILS.some((e) => e.toLowerCase() === p.email.toLowerCase());
    if (isAdminEmail || parsed.rolesByUserId[p.user_id] === "admin") {
      await supabase
        .from("user_roles")
        .upsert({ user_id: targetUid, role: "admin" }, { onConflict: "user_id,role" });
    }
  }

  let notesImported = 0;
  for (const n of parsed.notes) {
    const ownerUid = resolveUid(n.user_id);
    if (!existingUserIds.has(ownerUid) && !existingByEmail.size) continue;
    const { error } = await supabase.from("notes").upsert(
      {
        id: n.id,
        user_id: ownerUid,
        uploader_name: nameByUserId.get(n.user_id) || "Mohamad Osiullah",
        subject: n.subject,
        chapter: n.chapter,
        title: n.title,
        description: n.description,
        class_level: inferClassLevel(n.description) || "",
        file_url: n.file_url,
        file_name: n.file_name,
        is_approved: n.is_approved,
        created_at: n.created_at,
        updated_at: n.updated_at,
        view_count: n.views_count,
        download_count: n.downloads_count,
      },
      { onConflict: "id" }
    );
    if (!error) notesImported += 1;
    else skippedDueToFkCount += 1;
  }

  let noticesImported = 0;
  for (const notice of parsed.notices) {
    const { error } = await supabase.from("notices").upsert(
      {
        id: notice.id,
        title: notice.title,
        content: notice.content,
        is_active: notice.is_active,
        created_at: notice.created_at,
        user_id: resolveUid(notice.user_id),
        created_by: nameByUserId.get(notice.user_id) || "Mohamad Osiullah",
      },
      { onConflict: "id" }
    );
    if (!error) noticesImported += 1;
  }

  let reviewsImported = 0;
  for (const rev of parsed.reviews) {
    const { error } = await supabase.from("reviews").upsert(
      {
        id: rev.id,
        user_id: resolveUid(rev.user_id),
        reviewer_name: nameByUserId.get(rev.user_id) || "Student",
        rating: rev.rating,
        message: rev.message,
        created_at: rev.created_at,
      },
      { onConflict: "id" }
    );
    if (!error) reviewsImported += 1;
  }

  let questionsImported = 0;
  for (const pq of parsed.publicQuestions) {
    const { error } = await supabase.from("public_questions").upsert(
      {
        id: pq.id,
        name: pq.author_name || "Student",
        question: pq.question,
        user_id: /^[0-9a-f-]{36}$/i.test(pq.user_id) ? resolveUid(pq.user_id) : null,
        created_at: pq.created_at,
      },
      { onConflict: "id" }
    );
    if (!error) questionsImported += 1;
  }

  let answersImported = 0;
  for (const pa of parsed.publicAnswers) {
    const { error } = await supabase.from("public_answers").upsert(
      {
        id: pa.id,
        question_id: pa.question_id,
        name: pa.author_name || "Student",
        answer: pa.answer,
        user_id: /^[0-9a-f-]{36}$/i.test(pa.user_id) ? resolveUid(pa.user_id) : null,
        created_at: pa.created_at,
      },
      { onConflict: "id" }
    );
    if (!error) answersImported += 1;
  }

  let contactsImported = 0;
  for (const cm of parsed.contactMessages) {
    const { error } = await supabase.from("contact_messages").upsert(
      {
        id: cm.id,
        name: cm.name,
        email: cm.email,
        subject: cm.subject,
        message: cm.message,
        is_read: cm.is_read,
        created_at: cm.created_at,
      },
      { onConflict: "id" }
    );
    if (!error) contactsImported += 1;
  }

  let warningsImported = 0;
  for (const uw of parsed.userWarnings) {
    const { error } = await supabase.from("user_warnings").upsert(
      {
        id: uw.id,
        user_id: resolveUid(uw.user_id),
        type: uw.type,
        message: uw.message,
        is_read: uw.is_read,
        created_at: uw.created_at,
        created_by: "Admin",
      },
      { onConflict: "id" }
    );
    if (!error) warningsImported += 1;
  }

  let chatRequestsImported = 0;
  for (const cr of parsed.chatRequests) {
    const { error } = await supabase.from("chat_requests").upsert(
      {
        id: cr.id,
        sender_id: resolveUid(cr.sender_id),
        receiver_id: resolveUid(cr.receiver_id),
        status: cr.status,
        created_at: cr.created_at,
      },
      { onConflict: "id" }
    );
    if (!error) chatRequestsImported += 1;
  }

  let chatMessagesImported = 0;
  for (const msg of parsed.chatMessages) {
    const { error } = await supabase.from("chat_messages").upsert(
      {
        id: msg.id,
        sender_id: resolveUid(msg.sender_id),
        receiver_id: resolveUid(msg.receiver_id),
        message: msg.message,
        is_flagged: msg.is_flagged,
        created_at: msg.created_at,
      },
      { onConflict: "id" }
    );
    if (!error) chatMessagesImported += 1;
  }

  let siteSettingsUpdated = false;
  if (parsed.siteSettings) {
    const { data: existingSettings } = await supabase
      .from("site_settings")
      .select("id, founder_photo_url")
      .limit(1)
      .maybeSingle();

    if (existingSettings?.id) {
      await supabase
        .from("site_settings")
        .update({
          founder_name: parsed.siteSettings.founder_name,
          founder_institution: parsed.siteSettings.founder_institution,
          founder_class: parsed.siteSettings.founder_class,
          founder_address: parsed.siteSettings.founder_address,
          founder_email: parsed.siteSettings.founder_email,
          founder_photo_url:
            existingSettings.founder_photo_url ?? parsed.siteSettings.founder_photo_url ?? null,
        })
        .eq("id", existingSettings.id);
      siteSettingsUpdated = true;
    }
  }

  return {
    profilesImported,
    profilesUpdated,
    notesImported,
    noticesImported,
    reviewsImported,
    questionsImported,
    answersImported,
    contactsImported,
    warningsImported,
    chatRequestsImported,
    chatMessagesImported,
    siteSettingsUpdated,
    skippedDueToFkCount,
  };
}
