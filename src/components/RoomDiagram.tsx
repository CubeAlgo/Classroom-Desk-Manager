import type { HTMLAttributes, ReactNode, Ref } from "react";
import type { DeskPosition } from "../plans";

export const ROOM_W = 1200;

export interface RoomSnapshot {
  size: number;
  height: number;
  teacher: DeskPosition;
  tables: { position: DeskPosition; rotation: number; seats: string[] }[];
}

export function RoomDiagram({ room }: { room: RoomSnapshot }) {
  return (
    <>
      <div className="board-strip">WHITEBOARD</div>
      <div className="classroom-canvas" style={{ height: room.height, minHeight: 0 }}>
        <div className="teacher-desk" style={{ left: `${room.teacher.x}%`, top: `${room.teacher.y}%` }}>Teacher's Desk</div>
        {room.tables.map(({ position, rotation, seats }, index) => (
          <div key={index} className="table-group" style={{
            left: `${position.x}%`,
            top: `${position.y}%`,
            transform: `rotate(${rotation}deg)`,
          }}>
            <div className="table-group-header"><span className="unit-label">{tableLabel(room.size, index)}</span></div>
            <TableFurniture size={room.size} seats={seats.map((name, seat) => (
              <div key={seat} className="seat">
                <div className="seat-inner"><span className="seat-name">{name}</span></div>
              </div>
            ))} />
          </div>
        ))}
      </div>
    </>
  );
}

export const tableLabel = (size: number, index: number) => `${size <= 2 ? "Desk" : "Group"} ${index + 1}`;

export function TableFurniture({ size, seats, tableRef, ...props }: HTMLAttributes<HTMLDivElement> & {
  size: number;
  seats: ReactNode[];
  tableRef?: Ref<HTMLDivElement>;
}) {
  const isPair = size <= 2;
  const leftCount = Math.ceil(seats.length / 2);
  return (
    <div className={`table-container ${isPair ? "pair-container" : "group-container"}`} ref={tableRef} {...props}>
      {isPair ? (
        <>
          <div className={`table-surface pair-surface ${size === 1 ? "single-surface" : ""}`} />
          <div className="seats-container pair-seats">{seats}</div>
        </>
      ) : (
        <>
          <div className="seats-container group-col">{seats.slice(0, leftCount)}</div>
          <div className="table-surface group-surface vertical" />
          <div className="seats-container group-col">{seats.slice(leftCount)}</div>
        </>
      )}
    </div>
  );
}
