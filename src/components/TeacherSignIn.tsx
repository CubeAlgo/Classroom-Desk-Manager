import { useState } from "react";
import { supabase } from "../supabase";
import type { Page } from "../App";
import { SiteHeader } from "./Tools";

export function TeacherSignIn({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signIn = async () => {
    if (!supabase) {
      setError("Google sign-in is unavailable right now.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const redirectTo = new URL("/?my-classes=1", window.location.origin).href;
      const { error: authError } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
      if (authError) throw authError;
    } catch {
      setError("Couldn’t open Google sign-in. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="site-shell workspace-shell classes-scene">
      <SiteHeader active="classes" onNavigate={onNavigate} />
      <main className="workspace-main classes-main">
        <section className="panel teacher-sign-in">
          <h1>Sign in to My Classes</h1>
          <p>Use your Google account to create a classroom or join one you’ve been invited to.</p>
          <button type="button" className="text-button filled" disabled={busy} onClick={() => void signIn()}>
            {busy ? "Opening Google…" : "Continue with Google"}
          </button>
          {error && <p className="field-error" role="alert">{error}</p>}
        </section>
      </main>
    </div>
  );
}
