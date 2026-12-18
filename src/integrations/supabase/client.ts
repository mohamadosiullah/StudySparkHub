import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";
import { brokeredPreviewStorage } from "./previewAuthStorage";

interface RuntimePublicConfig {
  supabaseUrl?: string;
  supabasePublishableKey?: string;
  supabaseProjectId?: string;
}

const runtimeConfig: RuntimePublicConfig =
  typeof window !== "undefined"
    ? ((window as unknown as { __STUDYSPARK_CONFIG__?: RuntimePublicConfig })
        .__STUDYSPARK_CONFIG__ ?? {})
    : {};

export const SUPABASE_PROJECT_ID =
  import.meta.env.VITE_SUPABASE_PROJECT_ID ||
  runtimeConfig.supabaseProjectId ||
  "bzladgegpcllgvqmaclr";

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  runtimeConfig.supabaseUrl ||
  `https://${SUPABASE_PROJECT_ID}.supabase.co`;

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  runtimeConfig.supabasePublishableKey ||
  "";

export const ADMIN_EMAILS = [
  "mdasiullah195@gmail.com",
  "mohamadosiullah@gmail.com",
  "shaheentravel202@gmail.com",
];

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";
export const supabase = createClient<Database>(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY || "placeholder-configure-vite-supabase-publishable-key",
  {
    auth: {
      storage: brokeredPreviewStorage(),
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);