import type { RoomSnapshot } from "./components/RoomDiagram";

const MAX_LINK_LENGTH = 12000;
const MAX_ROOM_BYTES = 192000;

export async function makeRoomLink(room: RoomSnapshot, includeNames: boolean) {
  let seatNumber = 0;
  const snapshot = {
    size: room.size,
    height: room.height,
    teacher: { x: room.teacher.x, y: room.teacher.y },
    tables: room.tables.map(({ position, rotation, seats }) => ({
      position: { x: position.x, y: position.y },
      rotation,
      seats: seats.map((name) => {
        seatNumber += 1;
        return includeNames ? name : `Seat ${seatNumber}`;
      }),
    })),
  };
  if (!isRoomSnapshot(snapshot)) throw new Error("This arrangement is too large to share as a link.");
  const json = new Blob([JSON.stringify({ version: 1, room: snapshot })]);
  if (json.size > MAX_ROOM_BYTES) throw new Error("This arrangement is too large to share as a link.");
  const compressed = json.stream().pipeThrough(new CompressionStream("deflate"));
  const bytes = new Uint8Array(await new Response(compressed).arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const fragment = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const url = new URL("/share", window.location.origin);
  url.hash = fragment;
  if (url.href.length > MAX_LINK_LENGTH) throw new Error("This arrangement is too large to share as a link.");
  return url.href;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNumberBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function isPoint(value: unknown) {
  return isRecord(value) && isNumberBetween(value.x, 0, 100) && isNumberBetween(value.y, 0, 100);
}

function isRoomSnapshot(value: unknown): value is RoomSnapshot {
  return isRecord(value) &&
    isNumberBetween(value.size, 1, 5) && Number.isInteger(value.size) &&
    isNumberBetween(value.height, 100, 20000) && isPoint(value.teacher) &&
    Array.isArray(value.tables) && value.tables.length > 0 && value.tables.length <= 300 &&
    value.tables.every((table: unknown) => isRecord(table) && isPoint(table.position) &&
      isNumberBetween(table.rotation, -36000, 36000) &&
      Array.isArray(table.seats) && table.seats.length <= 20 &&
      table.seats.every((seat: unknown) => typeof seat === "string" && seat.length > 0 && seat.length <= 250));
}

export async function readRoomLink(hash: string): Promise<RoomSnapshot> {
  const fragment = hash.slice(1);
  if (!/^[\w-]+$/.test(fragment) || fragment.length > MAX_LINK_LENGTH) throw new Error("Invalid link");
  const binary = atob(fragment.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let json = "";
  let size = 0;
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength;
      if (size > MAX_ROOM_BYTES) throw new Error("Invalid link");
      json += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
  const value: unknown = JSON.parse(json + decoder.decode());
  if (!isRecord(value) || value.version !== 1 || !isRoomSnapshot(value.room)) throw new Error("Invalid link");
  return value.room;
}
