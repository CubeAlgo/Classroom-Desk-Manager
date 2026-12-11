import { useEffect, useRef, useState, type FormEvent } from "react";
import { openFeedback, sendFeedback, type FeedbackAccess, type FeedbackShare } from "../shareFeedback";

export function FeedbackNotes({ access, share }: { access: FeedbackAccess; share: FeedbackShare }) {
  const [notes, setNotes] = useState(share.notes);
  const [author, setAuthor] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const requestId = useRef<string | null>(null);

  useEffect(() => {
    if (share.role !== "owner") return;
    let active = true;
    const refresh = async () => {
      try {
        const updated = await openFeedback(access);
        if (active) { setNotes(updated.notes); setError(""); }
      } catch {
        if (active) setError("Couldn’t refresh notes. Deskly will try again.");
      }
    };
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 12000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [access, share.role]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending || !note.trim()) return;
    setSending(true);
    setError("");
    setStatus("");
    try {
      requestId.current ??= crypto.randomUUID();
      await sendFeedback(access, requestId.current, author, note);
      requestId.current = null;
      setNote("");
      setStatus("Note sent to the teacher.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t send your note. Try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="share-arrangement feedback-notes" aria-labelledby="feedback-notes-title">
      <h2 id="feedback-notes-title">{share.role === "owner" ? "Guest notes" : "Leave a note for the teacher"}</h2>
      {share.role === "owner" ? (
        notes.length ? <ul>
          {notes.map((item) => <li key={item.id}>
            <strong>{item.author || "Guest teacher"}</strong>
            <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
            <p>{item.note}</p>
          </li>)}
        </ul> : <p>No guest notes yet.</p>
      ) : (
        <form onSubmit={submit}>
          <label>Your name (optional)
            <input className="text-input" maxLength={80} value={author} disabled={sending}
              onChange={(event) => { requestId.current = null; setAuthor(event.target.value); }} />
          </label>
          <label>Note
            <textarea className="text-input" rows={4} maxLength={2000} required value={note} disabled={sending}
              onChange={(event) => { requestId.current = null; setNote(event.target.value); }} />
          </label>
          <button type="submit" className="text-button filled" disabled={sending || !note.trim()}>
            {sending ? "Sending…" : "Send note"}
          </button>
        </form>
      )}
      {status && <p role="status">{status}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </section>
  );
}
