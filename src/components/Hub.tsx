import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronDown, ChevronUp, GripVertical, Plus } from "lucide-react";
import { fetchClasses, createClass, deleteClass, type ClassRow, type LayoutType, type TeacherDeskPosition } from "../db";
import type { Page } from "../App";
import { SiteHeader } from "./Tools";
import { LAYOUTS, layoutLabel } from "../lib";

const CLASS_ORDER_KEY = "deskly-class-order";

function restoreClassOrder(classes: ClassRow[]): ClassRow[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(CLASS_ORDER_KEY) ?? "[]");
    if (!Array.isArray(saved)) return classes;
    const positions = new Map(saved.map((id: unknown, index) => [id, index]));
    // Keep new classes at the front in the order returned by fetchClasses.
    return classes.sort((a, b) => (positions.get(a.id) ?? -1) - (positions.get(b.id) ?? -1));
  } catch {
    return classes;
  }
}

function OptionCard({ selected, title, desc, onClick, testid }: { selected: boolean; title: string; desc: string; onClick: () => void; testid: string }) {
  return (
    <button type="button" className={`option-card ${selected ? "selected" : ""}`} aria-pressed={selected} onClick={onClick} data-testid={testid}>
      <i className="option-radio" />
      <span><b>{title}</b><small>{desc}</small></span>
    </button>
  );
}

function CreateClassCard({ onCancel, onCreated }: { onCancel: () => void; onCreated: (cls: ClassRow) => void }) {
  const [name, setName] = useState("");
  const [layout, setLayout] = useState<LayoutType>("pairs");
  const [desk, setDesk] = useState<TeacherDeskPosition>("front");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      onCreated(await createClass(name.trim(), layout, desk));
    } catch (error) {
      console.error(error);
      setError("Couldn’t create the class. Try again.");
      setSaving(false);
    }
  };
  return (
    <form className="create-card" data-testid="create-class-card" aria-labelledby="create-class-title" onSubmit={submit}>
      <div className="create-card-intro">
        <h2 id="create-class-title">Create a classroom</h2>
        <p>Start with the basics. You can add students and fine-tune the room next.</p>
      </div>
      <div className="create-card-fields">
        <div>
          <label className="field-label" htmlFor="new-class-name">Class name</label>
          <input id="new-class-name" className="text-input" data-testid="new-class-name-input" placeholder="e.g. Period 3 — Algebra II" value={name}
            onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <div>
          <label className="field-label">Starting layout</label>
          <div className="option-grid five">
            {LAYOUTS.map((l) => (
              <OptionCard key={l.id} testid={`new-class-layout-${l.id}`} selected={layout === l.id} title={l.title} desc={l.desc} onClick={() => setLayout(l.id)} />
            ))}
          </div>
        </div>
        <div>
          <label className="field-label">Teacher's desk</label>
          <div className="option-grid">
            <OptionCard testid="new-class-desk-front" selected={desk === "front"} title="Front of room" desc="Next to the whiteboard" onClick={() => setDesk("front")} />
            <OptionCard testid="new-class-desk-back" selected={desk === "back"} title="Back of room" desc="Facing the students' backs" onClick={() => setDesk("back")} />
          </div>
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="create-card-foot">
          <button type="button" className="ghost-pill" data-testid="new-class-cancel-btn" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="submit" className="text-button filled" data-testid="new-class-continue-btn" disabled={!name.trim() || saving}>{saving ? "Creating…" : "Continue to setup →"}</button>
        </div>
      </div>
    </form>
  );
}

export function Hub({ onNavigate }: { onNavigate: (page: Page, classId?: string) => void }) {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const returnFocus = useRef(false);
  const newClassTile = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    fetchClasses()
      .then((rows) => setClasses(restoreClassOrder(rows)))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (creating || !returnFocus.current) return;
    newClassTile.current?.focus();
    returnFocus.current = false;
  }, [creating]);

  const moveClass = (id: string, to: number) => {
    const from = classes.findIndex((cls) => cls.id === id);
    if (from < 0 || from === to || to < 0 || to >= classes.length) return;
    const reordered = [...classes];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    let message = `${moved.name} moved to position ${to + 1} of ${classes.length}.`;
    try {
      localStorage.setItem(CLASS_ORDER_KEY, JSON.stringify(reordered.map((cls) => cls.id)));
    } catch {
      message += " The new order couldn’t be saved.";
    }
    setClasses(reordered);
    setAnnouncement(message);
  };

  const clearDrag = () => {
    setDraggedId(null);
    setDropTarget(null);
  };

  const handleDelete = async (id: string) => { try { await deleteClass(id); setClasses((current) => current.filter((item) => item.id !== id)); } catch (error) { console.error(error); } };
  return (
    <div className="site-shell classes-shell">
      <SiteHeader active="classes" onNavigate={onNavigate} />
      <main className="classes-main">
        <section className="classes-heading">
          <h1>Your classes.</h1>
          <p>Choose a classroom to arrange, manage, and organize.</p>
        </section>
        {creating && (
          <CreateClassCard
            onCancel={() => { returnFocus.current = true; setCreating(false); }}
            onCreated={(cls) => onNavigate("setup", cls.id)}
          />
        )}
        {loading ? <div className="hub-loading">Loading your classes…</div> : (
          <div className="class-list">
            {classes.map((cls, index) => (
              <article
                className={`class-list-row ${draggedId === cls.id ? "is-dragging" : ""} ${dropTarget === cls.id ? "is-drop-target" : ""}`}
                key={cls.id}
                data-testid={`class-row-${index}`}
                onDragOver={(event) => {
                  if (!draggedId || draggedId === cls.id) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDropTarget(cls.id);
                }}
                onDragLeave={(event) => {
                  if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
                  setDropTarget((target) => target === cls.id ? null : target);
                }}
                onDrop={(event) => {
                  if (!draggedId) return;
                  event.preventDefault();
                  moveClass(draggedId, index);
                  clearDrag();
                }}
              >
                <div className="class-row-copy">
                  <span className="row-kicker">{layoutLabel(cls.layout)}</span>
                  <h2>{cls.name}</h2>
                </div>
                {classes.length > 1 && (
                  <div className="class-reorder" role="group" aria-label={`Reorder ${cls.name}`}>
                    <span
                      className="class-drag-handle"
                      draggable
                      aria-hidden="true"
                      title="Drag to reorder"
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", cls.id);
                        setDraggedId(cls.id);
                      }}
                      onDragEnd={clearDrag}
                    >
                      <GripVertical size={18} />
                    </span>
                    <button type="button" aria-label={`Move ${cls.name} earlier`} aria-disabled={index === 0} onClick={() => moveClass(cls.id, index - 1)}>
                      <ChevronUp size={16} aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={`Move ${cls.name} later`} aria-disabled={index === classes.length - 1} onClick={() => moveClass(cls.id, index + 1)}>
                      <ChevronDown size={16} aria-hidden="true" />
                    </button>
                  </div>
                )}
                <div className="class-row-actions">
                  <button className="text-button filled" data-testid={`class-arrange-btn-${index}`} onClick={() => onNavigate("planner", cls.id)}>Arrange room <span>→</span></button>
                  <button className="text-button outlined" data-testid={`class-edit-btn-${index}`} onClick={() => onNavigate("setup", cls.id)}>Edit setup</button>
                  <button className="row-link" onClick={() => onNavigate("groupmaker", cls.id)}>Group Maker</button>
                  <button className="delete-inline" data-testid={`class-delete-btn-${index}`} onClick={() => handleDelete(cls.id)} aria-label={`Delete ${cls.name}`}>×</button>
                </div>
              </article>
            ))}
            {!creating && (
              <button ref={newClassTile} className="new-class-tile" data-testid="new-class-btn" onClick={() => setCreating(true)}>
                <span className="new-class-icon"><Plus size={19} aria-hidden="true" /></span>
                <strong>New class</strong>
                <span>{classes.length ? "Add another classroom" : "Create your first classroom"}</span>
              </button>
            )}
          </div>
        )}
        <div className="class-order-status" role="status">{announcement}</div>
      </main>
    </div>
  );
}
