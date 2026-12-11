import { useEffect, useRef, useState } from "react";
import { feedbackAvailable, feedbackLinks, prepareFeedback, publishFeedback, type FeedbackDraft } from "../shareFeedback";

type CachedShare = { draft: FeedbackDraft; published: boolean };

function readCache(key: string): CachedShare | null {
  try { return JSON.parse(sessionStorage.getItem(key) ?? "null") as CachedShare | null; } catch { return null; }
}

function CopyLink({ label, link }: { label: string; link: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  return (
    <div className="feedback-link">
      <label>{label}<input ref={input} className="text-input" readOnly value={link}
        onFocus={(event) => event.currentTarget.select()} /></label>
      <button type="button" className="text-button outlined" aria-label={`Copy ${label.toLowerCase()}`} onClick={async () => {
        try {
          await navigator.clipboard.writeText(link);
          setCopied(true);
        } catch {
          input.current?.focus();
          input.current?.select();
        }
      }}>{copied ? "Copied" : "Copy"}</button>
    </div>
  );
}

export function FeedbackLinks({ snapshotLink }: { snapshotLink: string }) {
  const cacheKey = `deskly-feedback:${new URL(snapshotLink).hash}`;
  const [cached] = useState(() => readCache(cacheKey));
  const [available, setAvailable] = useState<boolean | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [links, setLinks] = useState(() => cached?.published ? feedbackLinks(cached.draft) : null);
  const [error, setError] = useState("");
  const draft = useRef<FeedbackDraft | null>(cached?.draft ?? null);

  useEffect(() => {
    let active = true;
    feedbackAvailable().then((ready) => { if (active) setAvailable(ready); });
    return () => { active = false; };
  }, []);

  const publish = async () => {
    setPublishing(true);
    setError("");
    try {
      draft.current ??= prepareFeedback(snapshotLink);
      remember(draft.current, false);
      setLinks(await publishFeedback(draft.current));
      remember(draft.current, true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t create links for guest notes.");
    } finally {
      setPublishing(false);
    }
  };

  const remember = (pending: FeedbackDraft, published: boolean) => {
    try { sessionStorage.setItem(cacheKey, JSON.stringify({ draft: pending, published })); } catch { /* The active panel still holds the draft. */ }
  };

  if (available === null) return null;
  if (!available) return <p>Guest notes are unavailable. You can still share a view-only link below.</p>;
  return (
    <section className="feedback-links" aria-label="Guest notes">
      {links ? (
        <>
          <CopyLink label="Guest link with notes" link={links.guest} />
          <CopyLink label="Private teacher link" link={links.owner} />
          <p>Save the private link to read incoming notes. Share the guest link with other teachers.</p>
          <a className="text-button outlined" href={links.owner} target="_blank" rel="noreferrer">Open private notes</a>
        </>
      ) : (
        <button type="button" className="text-button filled" onClick={() => void publish()} disabled={publishing}>
          {publishing ? "Creating links…" : "Create link with guest notes"}
        </button>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
    </section>
  );
}
