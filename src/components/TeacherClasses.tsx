import { useEffect, useState, type FormEvent } from "react";
import { acceptTeacherInvite, getJoinedClasses, getTeacherInvites, joinClass, type JoinedClass, type TeacherInvite } from "../teacherAccounts";
import { ClassTeachers } from "./ClassTeachers";

export function TeacherClasses({ showCodeEntry }: { showCodeEntry: boolean }) {
  const [joined, setJoined] = useState<JoinedClass[]>([]);
  const [invites, setInvites] = useState<TeacherInvite[]>([]);
  const [openClass, setOpenClass] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getJoinedClasses(), getTeacherInvites()]).then(([classes, pending]) => {
      if (active) { setJoined(classes); setInvites(pending); }
    }).catch(() => { if (active) setError("Couldn’t load your shared classes or invitations."); });
    return () => { active = false; };
  }, []);

  const completeJoin = async (action: () => Promise<string>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const classId = await action();
      const [classes, pending] = await Promise.all([getJoinedClasses(), getTeacherInvites()]);
      setJoined(classes);
      setInvites(pending);
      setOpenClass(classId);
      setCode("");
      setNotice("You joined the classroom.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t join the classroom.");
    } finally { setBusy(false); }
  };

  const submitCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void completeJoin(() => joinClass(code.trim()));
  };

  return (
    <div className="teacher-classes">
      {showCodeEntry && (
        <section className="panel class-teachers" aria-labelledby="join-class-title">
          <h2 id="join-class-title">Have a class code?</h2>
          <form className="teacher-inline-form" onSubmit={submitCode}>
            <label>Class code<input className="text-input" autoCapitalize="characters" spellCheck={false}
              value={code} onChange={(event) => setCode(event.target.value)} required /></label>
            <button type="submit" className="text-button outlined" disabled={busy || !code.trim()}>Join class</button>
          </form>
        </section>
      )}
      {invites.length > 0 && (
        <section className="panel class-teachers">
          <h2>Class invitations</h2>
          <ul className="teacher-list">{invites.map((invite) => <li key={invite.id}>
            <span>{invite.className}</span>
            <button type="button" className="text-button outlined" disabled={busy}
              onClick={() => void completeJoin(() => acceptTeacherInvite(invite.id))}>Accept invitation</button>
          </li>)}</ul>
        </section>
      )}
      {joined.length > 0 && (
        <section className="panel class-teachers">
          <h2>Classes you’ve joined</h2>
          <ul className="teacher-list">{joined.map((classroom) => <li key={classroom.id}>
            <span>{classroom.name}</span>
            <button type="button" className="text-button outlined" aria-expanded={openClass === classroom.id}
              onClick={() => setOpenClass((id) => id === classroom.id ? null : classroom.id)}>Teachers</button>
            {openClass === classroom.id && <ClassTeachers key={classroom.id} classId={classroom.id} canInvite={false} />}
          </li>)}</ul>
        </section>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
