import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type CloudProfile = Database["public"]["Tables"]["profiles"]["Row"];

// Follow the actual response length: the server may cap pages below our request.
export async function loadAllCloudProfiles(): Promise<{ profiles: CloudProfile[]; total: number }> {
  const profiles: CloudProfile[] = [];
  let total = 0;
  for (;;) {
    const { data, error, count } = await supabase.from("profiles")
      .select("*", { count: "exact" }).order("id", { ascending: true })
      .range(profiles.length, profiles.length + 199);
    if (error) throw error;
    if (count == null) throw new Error("The account count could not be verified. Please refresh.");
    total = count;
    if (!data?.length) {
      if (profiles.length < total) throw new Error("The account list changed while loading. Please refresh.");
      break;
    }
    profiles.push(...data);
    if (profiles.length >= total) break;
  }
  if (new Set(profiles.map((profile) => profile.id)).size !== profiles.length || profiles.length !== total) {
    throw new Error("The account list changed while loading. Please refresh.");
  }
  return { profiles, total };
}