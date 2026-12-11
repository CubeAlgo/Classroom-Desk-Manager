import { useEffect, useState } from "react";
import { readRoomLink } from "../sharedRoomLink";
import { feedbackAccess, openFeedback, type FeedbackAccess, type FeedbackShare } from "../shareFeedback";
import { FeedbackNotes } from "./FeedbackNotes";
import { RoomDiagram, ROOM_W, type RoomSnapshot } from "./RoomDiagram";
import { RoomViewport } from "./RoomViewport";

export function SharedRoom() {
  const [view, setView] = useState<{ room: RoomSnapshot; feedback?: { access: FeedbackAccess; share: FeedbackShare } } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const showRoom = async () => {
      const hash = window.location.hash;
      setView(null);
      setError("");
      const access = feedbackAccess(hash);
      try {
        const share = access ? await openFeedback(access) : null;
        const room = await readRoomLink(share ? `#${share.snapshot}` : hash);
        if (active && window.location.hash === hash) setView({ room, feedback: access && share ? { access, share } : undefined });
      } catch (failure) {
        if (active && window.location.hash === hash) setError(access && failure instanceof Error ? failure.message :
          "This arrangement link couldn’t be opened. Ask the sender for a new copy.");
      }
    };
    showRoom();
    window.addEventListener("hashchange", showRoom);
    return () => {
      active = false;
      window.removeEventListener("hashchange", showRoom);
    };
  }, []);

  return (
    <div className="site-shell shared-room-shell">
      <main className="shared-room-main">
        <a className="shared-room-brand" href="/">Deskly</a>
        <h1>Shared seating arrangement</h1>
        {error ? <p role="alert">{error}</p> :
          view ? (
            <>
              <p>{view.feedback?.share.role === "owner" ? "Private teacher view" : "View-only arrangement"}</p>
              <RoomViewport width={ROOM_W} height={view.room.height}><RoomDiagram room={view.room} /></RoomViewport>
              {view.feedback && <FeedbackNotes {...view.feedback} />}
            </>
          ) : <p role="status">Loading arrangement…</p>}
      </main>
    </div>
  );
}
