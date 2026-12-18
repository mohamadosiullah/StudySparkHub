// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  getPublicClientConfig,
  isSafePublicSupabaseKey,
} from "../../worker/publicConfig";

function makeFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.signature`;
}

describe("publicConfig helper", () => {
  it("allows sb_publishable_ keys and anon JWTs", () => {
    expect(isSafePublicSupabaseKey("sb_publishable_abc123")).toBe(true);
    expect(isSafePublicSupabaseKey(makeFakeJwt({ role: "anon" }))).toBe(true);
  });

  it("blocks sb_secret_, service_role JWTs, and keys matching SUPABASE_SERVICE_ROLE_KEY", () => {
    const serviceJwt = makeFakeJwt({ role: "service_role" });
    expect(isSafePublicSupabaseKey("sb_secret_xyz")).toBe(false);
    expect(isSafePublicSupabaseKey(serviceJwt)).toBe(false);
    expect(isSafePublicSupabaseKey("sb_publishable_same", "sb_publishable_same")).toBe(false);
    expect(isSafePublicSupabaseKey("")).toBe(false);
  });

  it("returns only validated https URL and safe publishable key", () => {
    const anonJwt = makeFakeJwt({ role: "anon" });
    expect(
      getPublicClientConfig({
        SUPABASE_URL: "https://bzladgegpcllgvqmaclr.supabase.co/",
        SUPABASE_PUBLISHABLE_KEY: anonJwt,
        SUPABASE_SERVICE_ROLE_KEY: "sb_secret_private",
      })
    ).toEqual({
      supabaseUrl: "https://bzladgegpcllgvqmaclr.supabase.co",
      supabasePublishableKey: anonJwt,
    });

    expect(
      getPublicClientConfig({
        SUPABASE_URL: "javascript:alert(1)",
        SUPABASE_PUBLISHABLE_KEY: makeFakeJwt({ role: "service_role" }),
      })
    ).toEqual({
      supabaseUrl: "",
      supabasePublishableKey: "",
    });
  });
});
