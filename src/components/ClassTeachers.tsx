import { useEffect, useState, type FormEvent } from "react";
import { createClassCode, getClassTeachers, inviteTeacher, type ClassTeacher } from "../teacherAccounts";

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
            <span>{teacher.email}</span><strong>{teacher.role === "owner" ? "Main teacher" : "Co-teacher"}</strong>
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
