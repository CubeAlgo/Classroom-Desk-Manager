import { useEffect, useState, type FormEvent } from "react";
import { createClassCode, getClassTeachers, inviteTeacher, type ClassTeacher } from "../teacherAccounts";

function googleAvatar(url?: string | null) {
  if (!url) return;
  try {
    const avatar = new URL(url);
    if (avatar.protocol === "https:" && avatar.hostname.endsWith(".googleusercontent.com")) {
      return avatar.href;
    }
  } catch {
    // Missing or malformed photos use initials.
  }
}

function TeacherIdentity({ teacher }: { teacher: ClassTeacher }) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const name = teacher.name?.trim();
  const initials = name?.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
  const photo = googleAvatar(teacher.avatarUrl);

  return (
    <span className="teacher-identity">
      <span className="teacher-avatar" aria-hidden="true">
        {photo && photo !== failedPhoto
          ? <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setFailedPhoto(photo)} />
          : initials || "T"}
      </span>
      <span className="teacher-name">{name || "Teacher"}</span>
    </span>
  );
}

export function ClassTeachers({ classId, canInvite }: { classId: string; canInvite: boolean }) {
  const [teachers, setTeachers] = useState<ClassTeacher[] | null>(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getClassTeachers(classId).then((list) => { if (active) setTeachers(list); })
      .catch(() => { if (active) setError("Couldn’t load teachers. Close and reopen Teachers to try again."); });
    return () => { active = false; };
  }, [classId]);

  const invite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await inviteTeacher(classId, email.trim());
      setNotice(`${email.trim()} can accept the invitation in My Classes after signing in.`);
      setEmail("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t add the invitation.");
    } finally { setBusy(false); }
  };

  const generate = async () => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      setCode(await createClassCode(classId));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t create a class code.");
    } finally { setBusy(false); }
  };

  return (
    <section className="panel class-teachers" id="class-teachers" aria-labelledby="class-teachers-title">
      <h2 id="class-teachers-title">Teachers</h2>
      {teachers ? (
        <ul className="teacher-list">
          {teachers.map((teacher) => <li key={teacher.id}>
            <TeacherIdentity teacher={teacher} />
            <strong className="teacher-role">{teacher.role === "owner" ? "Main teacher" : "Co-teacher"}</strong>
          </li>)}
        </ul>
      ) : !error && <p role="status">Loading teachers…</p>}
      {canInvite && (
        <>
          <form onSubmit={invite} className="teacher-inline-form">
            <label>Teacher’s Google email
              <input className="text-input" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <button type="submit" className="text-button filled" disabled={busy}>Invite teacher</button>
          </form>
          <div className="teacher-code">
            <button type="button" className="text-button outlined" disabled={busy} onClick={() => void generate()}>Create a class code</button>
            {code && (
              <div className="teacher-inline-form">
                <label>Single-use class code
                  <input className="text-input" readOnly value={code} onFocus={(event) => event.currentTarget.select()} />
                </label>
                <button type="button" className="text-button outlined" onClick={async () => {
                  try { await navigator.clipboard.writeText(code); setNotice("Class code copied."); }
                  catch { setNotice("Select the class code to copy it."); }
                }}>Copy code</button>
              </div>
            )}
          </div>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </section>
  );
}
