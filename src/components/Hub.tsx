import { useEffect, useState, useCallback } from "react";
import { ArrowRight, LayoutGrid, Plus, School, Trash2 } from "lucide-react";
import { fetchClasses, createClass, deleteClass, type ClassRow, type LayoutType, type TeacherDeskPosition } from "../db";
import type { Page } from "../App";
import { SiteHeader } from "./Tools";
import { LAYOUTS, layoutLabel } from "../lib";

function OptionCard({ selected, title, desc, seats, onClick, testid }: {
  selected: boolean;
  title: string;
  desc: string;
  seats?: number;
  onClick: () => void;
  testid: string;
}) {
  return (
    <button type="button" className={`option-card ${selected ? "selected" : ""}`} aria-pressed={selected} onClick={onClick} data-testid={testid}>
      {seats ? (
        <span className="layout-sketch" aria-hidden="true">
          <span className="layout-sketch-desk" />
          <span className="layout-sketch-seats">{Array.from({ length: seats }, (_, index) => <i key={index} />)}</span>
        </span>
      ) : <i className="option-radio" aria-hidden="true" />}
      <span><b>{title}</b><small>{desc}</small></span>
    </button>
  );
}

function CreateClassCard({ onCancel, onCreated }: { onCancel: () => void; onCreated: (cls: ClassRow) => void }) {
  const [name, setName] = useState("");
  const [layout, setLayout] = useState<LayoutType>("pairs");
  const [desk, setDesk] = useState<TeacherDeskPosition>("front");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      onCreated(await createClass(name.trim(), layout, desk));
    } catch (error) {
      console.error(error);
      setSubmitting(false);
    }
  };

  return (
    <form className="create-card" data-testid="create-class-card" aria-labelledby="create-class-title"
      onSubmit={(event) => { event.preventDefault(); void submit(); }}
    >
      <div className="create-card-intro">
        <h2 id="create-class-title">Create a classroom</h2>
        <p>Pick a starting layout and decide where the teacher’s desk goes. You can change both during setup.</p>
      </div>
      <div className="create-card-fields">
        <div>
          <label className="field-label" htmlFor="new-class-name">Class name</label>
          <input id="new-class-name" className="text-input" data-testid="new-class-name-input" placeholder="e.g. Period 3 Algebra II"
            value={name} onChange={(event) => setName(event.target.value)} autoFocus />
        </div>
        <fieldset>
          <legend className="field-label">Starting layout</legend>
          <div className="option-grid five">
            {LAYOUTS.map((item) => (
              <OptionCard key={item.id} testid={`new-class-layout-${item.id}`} selected={layout === item.id}
                title={item.title} desc={item.desc} seats={item.size} onClick={() => setLayout(item.id)} />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="field-label">Teacher’s desk</legend>
          <div className="option-grid">
            <OptionCard testid="new-class-desk-front" selected={desk === "front"} title="Front of room" desc="Next to the whiteboard" onClick={() => setDesk("front")} />
            <OptionCard testid="new-class-desk-back" selected={desk === "back"} title="Back of room" desc="Behind the students" onClick={() => setDesk("back")} />
          </div>
        </fieldset>
      </div>
      <div className="create-card-foot">
        <button type="button" className="ghost-pill" data-testid="new-class-cancel-btn" onClick={onCancel} disabled={submitting}>Cancel</button>
        <button type="submit" className="text-button filled" data-testid="new-class-continue-btn" disabled={!name.trim() || submitting}>
          {submitting ? "Creating…" : "Continue to setup"} <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

export function Hub({ onNavigate }: { onNavigate: (page: Page, classId?: string) => void }) {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const load = useCallback(async () => { try { setClasses(await fetchClasses()); } catch (error) { console.error(error); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const handleDelete = async (id: string) => { try { await deleteClass(id); setClasses((current) => current.filter((item) => item.id !== id)); } catch (error) { console.error(error); } };

  return (
    <div className="site-shell workspace-shell">
      <SiteHeader active="classes" onNavigate={onNavigate} />
      <main className="classes-main workspace-main">
        <section className="workspace-heading">
          <div>
            <h1>My classes</h1>
            <p>Manage your rosters, seating plans, and groups.</p>
          </div>
          {!creating && <button className="text-button filled" data-testid="new-class-btn" onClick={() => setCreating(true)}>
            <Plus size={17} aria-hidden="true" /> New class
          </button>}
        </section>

        {creating && <CreateClassCard onCancel={() => setCreating(false)} onCreated={(cls) => { setCreating(false); onNavigate("setup", cls.id); }} />}

        {loading ? <div className="hub-loading" role="status">Loading your classes…</div> : classes.length === 0 ? !creating && (
          <section className="workspace-empty">
            <span className="workspace-icon" aria-hidden="true"><School size={28} strokeWidth={1.6} /></span>
            <div>
              <h2>No classes yet</h2>
              <p>Create a class to add your students and start a seating plan.</p>
            </div>
            <button className="text-button outlined" data-testid="create-first-class-btn" onClick={() => setCreating(true)}>
              Create your first class <ArrowRight size={16} aria-hidden="true" />
            </button>
          </section>
        ) : (
          <div className="class-list">
            {classes.map((cls, index) => (
              <article className="class-list-row" key={cls.id} data-testid={`class-row-${index}`}>
                <span className="workspace-icon" aria-hidden="true"><LayoutGrid size={21} strokeWidth={1.6} /></span>
                <div className="class-row-copy">
                  <h2>{cls.name}</h2>
                  <p>{layoutLabel(cls.layout)} · {cls.teacher_desk_position === "back" ? "Teacher desk at back" : "Teacher desk at front"}</p>
                </div>
                <div className="class-row-actions">
                  <button className="text-button outlined" data-testid={`class-edit-btn-${index}`} onClick={() => onNavigate("setup", cls.id)}>Edit setup</button>
                  <button className="text-button filled" data-testid={`class-arrange-btn-${index}`} onClick={() => onNavigate("planner", cls.id)}>
                    Arrange room <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button className="row-link" onClick={() => onNavigate("groupmaker", cls.id)}>Group Maker</button>
                  <button className="delete-inline" data-testid={`class-delete-btn-${index}`} onClick={() => handleDelete(cls.id)} aria-label={`Delete ${cls.name}`}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
