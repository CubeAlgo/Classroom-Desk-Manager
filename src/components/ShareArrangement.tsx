import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";
import { makeRoomLink } from "../sharedRoomLink";
import { FeedbackLinks } from "./FeedbackLinks";
import type { RoomSnapshot } from "./RoomDiagram";

export function ShareArrangement({ room }: { room: RoomSnapshot }) {
  const [includeNames, setIncludeNames] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    makeRoomLink(room, includeNames).then((url) => {
      if (active) setLink(url);
    }).catch((failure) => {
      if (active) setError(failure instanceof RangeError || typeof CompressionStream === "undefined"
        ? "Couldn’t create a link in this browser. Download a PDF instead."
        : "Couldn’t create a link for this arrangement. Download a PDF instead.");
    });
    return () => { active = false; };
  }, [room, includeNames]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopyStatus("Link copied.");
    } catch {
      inputRef.current?.focus();
      inputRef.current?.select();
      setCopyStatus("Copy the selected link to share it.");
    }
  };

  return (
    <section className="share-arrangement" id="share-arrangement" aria-labelledby="share-arrangement-title">
      <h2 id="share-arrangement-title">Share arrangement</h2>
      <p>Anyone with the link can view this copy. Create a new link after making changes.</p>
      <label className="share-names">
        <input type="checkbox" checked={includeNames} onChange={(event) => {
          setLink("");
          setError("");
          setCopyStatus("");
          setIncludeNames(event.target.checked);
        }} /> Include student names
      </label>
      {link && <FeedbackLinks key={link} snapshotLink={link} />}
      {link ? (
        <div className="share-link-controls">
          <input ref={inputRef} className="text-input" data-testid="arrangement-share-link" aria-label="Arrangement link"
            readOnly value={link} onFocus={(event) => event.currentTarget.select()} />
          <button type="button" className="text-button outlined" onClick={() => void copyLink()}>
            <Copy size={16} aria-hidden="true" /> Copy view-only link
          </button>
        </div>
      ) : error ? <p className="field-error" role="alert">{error}</p> : <p role="status">Creating link…</p>}
      {copyStatus && <p role="status">{copyStatus}</p>}
    </section>
  );
}
