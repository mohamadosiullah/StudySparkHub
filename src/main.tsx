import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import "./index.css";

interface RuntimePublicConfig {
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

async function loadRuntimeConfigIfNeeded(): Promise<void> {
  const hasBuildTimeKey = Boolean(
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      import.meta.env.VITE_SUPABASE_ANON_KEY
  );
  if (hasBuildTimeKey) return;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch("/api/config", {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return;
    const data = (await res.json()) as RuntimePublicConfig;
    if (data && typeof data === "object") {
      (
        window as unknown as { __STUDYSPARK_CONFIG__?: RuntimePublicConfig }
      ).__STUDYSPARK_CONFIG__ = {
        supabaseUrl: typeof data.supabaseUrl === "string" ? data.supabaseUrl : "",
        supabasePublishableKey:
          typeof data.supabasePublishableKey === "string"
            ? data.supabasePublishableKey
            : "",
      };
    }
  } catch {
    // Non-fatal: app still renders and shows configuration guidance if auth is invoked
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function bootstrap() {
  await loadRuntimeConfigIfNeeded();
  const { default: App } = await import("./App.tsx");
  createRoot(document.getElementById("root")!).render(
    <HelmetProvider>
      <App />
    </HelmetProvider>
  );
}

void bootstrap();
