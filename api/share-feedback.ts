import { createHash } from "node:crypto";
import { inflateSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SECRET = /^[0-9a-f]{64}$/;
const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");
const response = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const unavailable = () => response({ error: "Guest notes are unavailable right now." }, 503);
const invalid = () => response({ error: "This feedback request is invalid." }, 400);
const missing = () => response({ error: "This feedback link couldn’t be opened." }, 404);

function validSnapshot(snapshot: string) {
  if (snapshot.length > 12000 || !/^[\w-]+$/.test(snapshot)) return false;
  try {
    const inflated = inflateSync(Buffer.from(snapshot, "base64url"), { maxOutputLength: 192000 });
    const { version, room } = JSON.parse(inflated.toString("utf8"));
    return version === 1 && !!room && Array.isArray(room.tables) && room.tables.length > 0;
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request) {
    const url = process.env.DESKLY_SHARE_SUPABASE_URL;
    const secret = process.env.DESKLY_SHARE_SERVICE_ROLE_KEY;
    if (!url || !secret) return unavailable();

    try {
      const storage = createClient(url, secret, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      if (request.method === "GET") {
        const { error } = await storage.from("deskly_feedback_shares").select("id", { head: true }).limit(1);
        return error ? unavailable() : response({ available: true });
      }
      if (request.method !== "POST") return response({ error: "Method not allowed." }, 405);
      const text = await request.text();
      if (text.length > 20000) return invalid();
      const input: unknown = JSON.parse(text);
      if (typeof input !== "object" || input === null || Array.isArray(input)) return invalid();
      const { action, id, snapshot, owner, guest, noteId, note, author } = input as Record<string, unknown>;
      if (typeof id !== "string" || !ID.test(id)) return invalid();

      if (action === "create") {
        if (typeof snapshot !== "string" || typeof owner !== "string" || typeof guest !== "string" ||
          !SECRET.test(owner) || !SECRET.test(guest) || owner === guest) return invalid();
        if (!validSnapshot(snapshot)) return invalid();
        const { data, error } = await storage.rpc("deskly_create_feedback_share", {
          share_id: id, room_snapshot: snapshot, owner_hash: hash(owner), guest_hash: hash(guest),
        });
        if (error) return unavailable();
        return data ? response({ saved: true }) : response({ error: "This share already exists." }, 409);
      }

      const credential = request.headers.get("Authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
      if (!credential) return missing();
      const credentialHash = hash(credential);
      if (action === "open") {
        const { data, error } = await storage.rpc("deskly_read_feedback_share", {
          share_id: id, credential_hash: credentialHash,
        });
        if (error) return unavailable();
        return data ? response(data) : missing();
      }
      if (action === "comment") {
        if (typeof noteId !== "string" || !ID.test(noteId) || typeof note !== "string" ||
          !note.trim() || note.trim().length > 2000 || typeof author !== "string" || author.trim().length > 80) return invalid();
        const { data, error } = await storage.rpc("deskly_post_feedback_note", {
          target_id: id, credential_hash: credentialHash, note_id: noteId, author_name: author.trim(), note_text: note.trim(),
        });
        if (error) return unavailable();
        if (data === "saved") return response({ saved: true });
        if (data === "limited") return response({ error: "Too many notes at once. Try again in a minute." }, 429);
        if (data === "full") return response({ error: "This arrangement has reached its note limit." }, 409);
        if (data === "conflict") return response({ error: "This note was already sent. Start a new note." }, 409);
        return missing();
      }
      return invalid();
    } catch (error) {
      return error instanceof SyntaxError ? invalid() : unavailable();
    }
  },
};
