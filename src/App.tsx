import { useState, useEffect, useCallback, useRef } from "react";
import { fetchClasses, type ClassRow } from "./db";
import { Hub } from "./components/Hub";
import { Setup } from "./components/Setup";
import { Planner } from "./components/Planner";
import { Tools } from "./components/Tools";
import { GroupMaker } from "./components/GroupMaker";
import { musicController } from "./music";
import { supabase, teacherAccountsEnabled, setTeacherStorageOwner } from "./supabase";
import { getJoinedClasses } from "./teacherAccounts";
import { TeacherSignIn } from "./components/TeacherSignIn";

export type Page = "tools" | "hub" | "setup" | "planner" | "groupmaker";

function App() {
  const [page, setPage] = useState<Page>(() =>
    teacherAccountsEnabled && new URLSearchParams(location.search).has("my-classes") ? "hub" : "tools");
  const [classId, setClassId] = useState<string | null>(null);
  const [classData, setClassData] = useState<ClassRow | null>(null);
  const [allClasses, setAllClasses] = useState<ClassRow[]>([]);
  const [userId, setUserId] = useState<string | null | undefined>(teacherAccountsEnabled && supabase ? undefined : null);
  const [verifiedUser, setVerifiedUser] = useState<string | null>(null);
  const [accountError, setAccountError] = useState("");
  const classRequestGeneration = useRef(0);
  const activeUser = useRef<string | null | undefined>(undefined);
  const canRead = !teacherAccountsEnabled || (!!userId && verifiedUser === userId);

  useEffect(() => {
    if (!teacherAccountsEnabled || !supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? null;
      if (next === activeUser.current) return;
      activeUser.current = next;
      classRequestGeneration.current += 1;
      setTeacherStorageOwner(next);
      setClassId(null);
      setClassData(null);
      setAllClasses([]);
      setUserId(next);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    if (!userId) {
      setVerifiedUser(null);
      setAccountError("");
      return;
    }
    setAccountError("");
    getJoinedClasses().then(() => { if (active) setVerifiedUser(userId); })
      .catch(() => { if (active) setAccountError("Teacher classrooms are unavailable right now."); });
    return () => { active = false; };
  }, [userId]);

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setTeacherStorageOwner(null);
    setUserId(null);
    setVerifiedUser(null);
    setAllClasses([]);
    setClassData(null);
    setClassId(null);
    history.replaceState(null, "", "/");
    setPage("tools");
  };

  // Start global music controller once — survives all page navigations
  useEffect(() => {
    musicController.start();
    return () => musicController.stop();
  }, []);

  const refreshClasses = useCallback(async () => {
    try {
      const generation = classRequestGeneration.current;
      const data = await fetchClasses();
      if (generation === classRequestGeneration.current) setAllClasses(data);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { if (canRead) void refreshClasses(); }, [canRead, refreshClasses, userId]);

  const navigate = (p: Page, cid?: string) => {
    if (cid && canRead) {
      setClassId(cid);
      const found = allClasses.find((item) => item.id === cid);
      setClassData(found || null);
      if (!found) {
        const generation = classRequestGeneration.current;
        fetchClasses().then((classes) => {
          if (generation !== classRequestGeneration.current) return;
          setAllClasses(classes);
          setClassData(classes.find((item) => item.id === cid) || null);
        }).catch(console.error);
      }
    }
    setPage(p);
  };

  const handleClassUpdated = (cls: ClassRow) => {
    setClassData(cls);
    setAllClasses((prev) => prev.map((c) => c.id === cls.id ? cls : c));
  };

  useEffect(() => {
    if (classId) {
      const found = allClasses.find((c) => c.id === classId);
      if (found && (!classData || classData.id !== found.id || classData.name !== found.name || classData.layout !== found.layout || classData.teacher_desk_position !== found.teacher_desk_position)) {
        setClassData(found);
      }
    }
  }, [classId, allClasses, classData]);

  if (page === "tools") return <Tools onNavigate={navigate} />;
  if (teacherAccountsEnabled && userId === null) return <TeacherSignIn onNavigate={navigate} />;
  if (!canRead) return <main className="workspace-main classes-main">
    <p role={accountError ? "alert" : "status"}>{accountError || "Opening My Classes…"}</p>
    <button className="text-button outlined" onClick={() => setPage("tools")}>Back to home</button>
  </main>;
  if (page === "hub") return <Hub key={userId ?? "local"} onNavigate={navigate} onSignOut={teacherAccountsEnabled ? signOut : undefined} />;
  if (page === "setup" && classId) return <Setup classId={classId} classData={classData} onNavigate={navigate} onClassUpdated={handleClassUpdated} />;
  if (page === "planner" && classId) return <Planner classId={classId} classData={classData} onNavigate={navigate} onClassUpdated={handleClassUpdated} />;
  if (page === "groupmaker") return <GroupMaker onNavigate={navigate} classId={classId ?? undefined} />;
  return <Tools onNavigate={navigate} />;
}

export default App;
