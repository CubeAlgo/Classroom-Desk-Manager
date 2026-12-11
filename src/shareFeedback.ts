const API = "/api/share-feedback";

export interface FeedbackAccess { id: string; credential: string; }
export interface FeedbackNote { id: string; author: string; note: string; createdAt: string; }
export interface FeedbackShare { role: "owner" | "guest"; snapshot: string; notes: FeedbackNote[]; }
export interface FeedbackDraft { id: string; owner: string; guest: string; snapshot: string; }

export async function feedbackAvailable() {
  try {
    const response = await fetch(API, { cache: "no-store" });
    return response.ok && (await response.json()).available === true;
  } catch {
    return false;
  }
}

async function request<T>(body: object, credential?: string): Promise<T> {
  const response = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(credential && { Authorization: `Bearer ${credential}` }) },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error ?? "Guest notes are unavailable right now.");
  return result as T;
}

function secret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function prepareFeedback(snapshotLink: string): FeedbackDraft {
  return { id: crypto.randomUUID(), owner: secret(), guest: secret(), snapshot: new URL(snapshotLink).hash.slice(1) };
}

export function feedbackLinks(draft: FeedbackDraft) {
  const link = (credential: string) => new URL(`/share#notes=${draft.id}.${credential}`, window.location.origin).href;
  return { owner: link(draft.owner), guest: link(draft.guest) };
}

export async function publishFeedback(draft: FeedbackDraft) {
  await request({ action: "create", ...draft });
  return feedbackLinks(draft);
}

export function feedbackAccess(hash: string): FeedbackAccess | null {
  const match = hash.match(/^#notes=([0-9a-f-]{36})\.([0-9a-f]{64})$/);
  return match ? { id: match[1], credential: match[2] } : null;
}

export function openFeedback({ id, credential }: FeedbackAccess) {
  return request<FeedbackShare>({ action: "open", id }, credential);
}

export function sendFeedback({ id, credential }: FeedbackAccess, noteId: string, author: string, note: string) {
  return request({ action: "comment", id, noteId, author, note }, credential);
}
