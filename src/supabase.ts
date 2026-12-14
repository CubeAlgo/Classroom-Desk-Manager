import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL || "";
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const teacherAccountsEnabled = import.meta.env.VITE_DESKLY_TEACHER_ACCOUNTS === "true";

export const supabase = url && anonKey ? createClient(url, anonKey, { auth: { persistSession: teacherAccountsEnabled, detectSessionInUrl: teacherAccountsEnabled, flowType: "pkce" } }) : null;

let storageTeacherId: string | null = null;

export function setTeacherStorageOwner(id: string | null) {
  storageTeacherId = id;
}

export function teacherStorageKey(key: string) {
  return teacherAccountsEnabled ? `${key}:teacher:${storageTeacherId ?? "signed-out"}` : key;
}
