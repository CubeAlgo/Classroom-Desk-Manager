import { supabase } from "./supabase";

export type ClassTeacher = {
  id: string;
  role: "owner" | "teacher";
  name?: string | null;
  avatarUrl?: string | null;
};
export type TeacherInvite = { id: string; className: string };
export type JoinedClass = { id: string; name: string };

async function rpc<T>(name: string, args?: Record<string, string>): Promise<T> {
  if (!supabase) throw new Error("Teacher accounts aren’t configured.");
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function getClassTeachers(classId: string) {
  const teachers = await rpc<ClassTeacher[]>("deskly_class_teachers", { class_id_input: classId });
  const session = await supabase?.auth.getSession();
  const user = session?.data.session?.user;
  if (!user) return teachers;

  const profile = user.user_metadata;
  const name = [profile.full_name, profile.name].find((value) => typeof value === "string" && value.trim());
  const avatarUrl = [profile.avatar_url, profile.picture].find((value) => typeof value === "string" && value.trim());
  return teachers.map((teacher) => teacher.id === user.id
    ? { ...teacher, name: teacher.name || name, avatarUrl: teacher.avatarUrl || avatarUrl }
    : teacher);
}
export const inviteTeacher = (classId: string, email: string) =>
  rpc<void>("deskly_invite_teacher", { class_id_input: classId, email_input: email });
export const createClassCode = (classId: string) =>
  rpc<string>("deskly_create_class_code", { class_id_input: classId });
export async function joinClass(code: string) {
  const id = await rpc<string | null>("deskly_join_class", { code_input: code });
  if (!id) throw new Error("This class code couldn’t be used. Check the code or ask the main teacher for a new one.");
  return id;
}
export const getTeacherInvites = () => rpc<TeacherInvite[]>("deskly_teacher_invites");
export const acceptTeacherInvite = (id: string) => rpc<string>("deskly_accept_teacher_invite", { invite_id: id });
export const getJoinedClasses = () => rpc<JoinedClass[]>("deskly_joined_classes");
