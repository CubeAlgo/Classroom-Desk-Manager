import { useEffect, useState } from "react";
import { readRoomLink } from "../sharedRoomLink";
import { RoomDiagram, ROOM_W, type RoomSnapshot } from "./RoomDiagram";
import { RoomViewport } from "./RoomViewport";

export function SharedRoom() {
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    let active = true;
    const showRoom = () => {
      const hash = window.location.hash;
      setRoom(null);
      setInvalid(false);
      readRoomLink(hash).then((snapshot) => {
        if (active && window.location.hash === hash) setRoom(snapshot);
      }).catch(() => {
        if (active && window.location.hash === hash) setInvalid(true);
      });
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
        {invalid ? <p role="alert">This arrangement link couldn’t be opened. Ask the sender for a new copy.</p> :
          room ? (
            <>
              <p>View-only copy</p>
              <RoomViewport width={ROOM_W} height={room.height}><RoomDiagram room={room} /></RoomViewport>
            </>
          ) : <p role="status">Loading arrangement…</p>}
      </main>
    </div>
  );
}
