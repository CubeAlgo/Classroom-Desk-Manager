import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

function isPrivateSupabaseKey(key: string) {
  if (key.startsWith("sb_secret_")) return true;

  const [, payload] = key.split(".");
  if (!payload) return false;

  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return claims?.role === "service_role";
  } catch {
    return false;
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ["VITE_SUPABASE_", "VITE_DESKLY_TEACHER_ACCOUNTS"]);
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();

  if (key && isPrivateSupabaseKey(key)) {
    throw new Error("VITE_SUPABASE_ANON_KEY must be a Supabase publishable or anon key. Remove the private key from this browser-facing variable.");
  }

  if (env.VITE_DESKLY_TEACHER_ACCOUNTS === "true" && (!url || !key)) {
    throw new Error("Teacher accounts require both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }

  return {
    plugins: [react()],
    server: { allowedHosts: true },
  };
});
