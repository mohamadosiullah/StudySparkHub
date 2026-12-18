export interface PublicClientConfig {
  supabaseUrl: string;
  supabasePublishableKey: string;
}

export interface PublicConfigEnv {
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

function decodeBase64Url(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    if (typeof atob === "function") {
      return atob(padded);
    }
    return null;
  } catch {
    return null;
  }
}

export function isSafePublicSupabaseKey(
  candidate: string | undefined,
  serviceRoleKey?: string
): boolean {
  const key = (candidate || "").trim();
  if (!key) return false;
  if (serviceRoleKey && key === serviceRoleKey.trim()) return false;
  if (key.startsWith("sb_secret_")) return false;
  if (key.startsWith("sb_publishable_")) return true;

  const parts = key.split(".");
  if (parts.length === 3) {
    const decoded = decodeBase64Url(parts[1]);
    if (!decoded) return false;
    try {
      const payload = JSON.parse(decoded) as { role?: string };
      if (payload.role === "service_role") return false;
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

export function getPublicClientConfig(env: PublicConfigEnv): PublicClientConfig {
  const rawUrl = (env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const supabaseUrl =
    rawUrl.startsWith("https://") || rawUrl.startsWith("http://localhost")
      ? rawUrl
      : "";
  const rawKey = (env.SUPABASE_PUBLISHABLE_KEY || "").trim();
  const supabasePublishableKey = isSafePublicSupabaseKey(
    rawKey,
    env.SUPABASE_SERVICE_ROLE_KEY
  )
    ? rawKey
    : "";

  return { supabaseUrl, supabasePublishableKey };
}
