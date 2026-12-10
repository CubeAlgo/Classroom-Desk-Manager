import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Ellipsis, GripVertical, Plus, Settings2, Trash2, Users } from "lucide-react";
import { fetchClasses, fetchStudentCount, createClass, deleteClass, type ClassRow, type LayoutType, type TeacherDeskPosition } from "../db";
import type { Page } from "../App";
import { SiteHeader } from "./Tools";
import { LAYOUTS, layoutLabel, layoutSize } from "../lib";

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
  const [error, setError] = useState("");

  const submit = async () => {
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      onCreated(await createClass(name.trim(), layout, desk));
    } catch (error) {
      console.error(error);
      setSubmitting(false);
      setError("Couldn’t create the class. Try again.");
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
        {error && <p className="field-error" role="alert">{error}</p>}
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

function ClassCard({ cls, index, count, onNavigate, onDelete, dragProps, dropProps, reorderControls }: {
  cls: ClassRow;
  index: number;
  count?: number;
  onNavigate: (page: Page, classId?: string) => void;
  onDelete: () => void;
  dragProps?: HTMLAttributes<HTMLDivElement>;
  dropProps: HTMLAttributes<HTMLElement>;
  reorderControls?: ReactNode;
}) {
  const seats = layoutSize(cls.layout);

  return (
    <article {...dropProps} data-testid={`class-row-${index}`}>
      <div
        className={`class-thumbnail${dragProps ? " class-drag-handle" : ""}`}
        data-seats={seats}
        data-teacher-desk={cls.teacher_desk_position}
        aria-hidden="true"
        {...dragProps}
      >
        {dragProps && <GripVertical className="class-grip" size={15} />}
        <span className="class-thumbnail-board" />
        <span className="class-thumbnail-teacher" />
        <span className="class-thumbnail-desks">
          {Array.from({ length: seats > 2 ? 4 : 9 }, (_, desk) => (
            <span key={desk}>{Array.from({ length: seats === 2 ? 2 : 1 }, (_, seat) => <i key={seat} />)}</span>
          ))}
        </span>
      </div>
      <div className="class-row-copy">
        <h2>{cls.name}</h2>
        <p>{count !== undefined && `${count} ${count === 1 ? "student" : "students"} · `}{layoutLabel(cls.layout)} · {cls.teacher_desk_position === "back" ? "Desk at back" : "Desk at front"}</p>
        <div className="class-row-actions">
          <button className="text-button filled" data-testid={`class-arrange-btn-${index}`} onClick={() => onNavigate("planner", cls.id)}>
            Arrange room <ArrowRight size={16} aria-hidden="true" />
          </button>
          <details className="class-options"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && event.currentTarget.open) {
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary aria-label={`Options for ${cls.name}`}><Ellipsis size={20} aria-hidden="true" /></summary>
            <div className="deskly-menu-panel">
              <button data-testid={`class-edit-btn-${index}`} onClick={() => onNavigate("setup", cls.id)}><Settings2 aria-hidden="true" /> Edit setup</button>
              <button onClick={() => onNavigate("groupmaker", cls.id)}><Users aria-hidden="true" /> Group Maker</button>
              <button className="class-options-delete" data-testid={`class-delete-btn-${index}`} onClick={(event) => {
                const options = event.currentTarget.closest("details");
                if (options) {
                  options.open = false;
                  options.querySelector("summary")?.focus();
                }
                if (window.confirm(`Delete “${cls.name}”?`)) onDelete();
              }}><Trash2 aria-hidden="true" /> Delete class</button>
            </div>
          </details>
          {reorderControls}
        </div>
      </div>
    </article>
  );
}

export function Hub({ onNavigate }: { onNavigate: (page: Page, classId?: string) => void }) {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const returnFocus = useRef(false);
  const newClassTile = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    fetchClasses().then((rows) => {
      if (!active) return;
      setClasses(restoreClassOrder(rows));
      setLoading(false);
      for (const { id } of rows) {
        fetchStudentCount(id).then((count) => {
          if (active) setCounts((current) => ({ ...current, [id]: count }));
        }).catch(console.error);
      }
    }).catch((error) => {
      console.error(error);
      if (active) setLoading(false);
    });
    return () => { active = false; };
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
    <div className="site-shell workspace-shell workspace-scene classes-scene">
      <SiteHeader active="classes" onNavigate={onNavigate} />
      <main className="classes-main workspace-main">
        <section className="workspace-heading">
          <h1>Your classes.</h1>
          <p>Choose a classroom to arrange, manage, and organize.</p>
        </section>
        {creating && (
          <CreateClassCard
            onCancel={() => { returnFocus.current = true; setCreating(false); }}
            onCreated={(cls) => onNavigate("setup", cls.id)}
          />
        )}
        {loading ? <div className="hub-loading" role="status">Loading your classes…</div> : (
          <div className="class-list">
            {classes.map((cls, index) => (
              <ClassCard
                key={cls.id}
                cls={cls}
                index={index}
                count={counts[cls.id]}
                onNavigate={onNavigate}
                onDelete={() => handleDelete(cls.id)}
                dropProps={{
                  className: `class-list-row ${draggedId === cls.id ? "is-dragging" : ""} ${dropTarget === cls.id ? "is-drop-target" : ""}`,
                  onDragOver: (event) => {
                    if (!draggedId || draggedId === cls.id) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDropTarget(cls.id);
                  },
                  onDragLeave: (event) => {
                    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
                    setDropTarget((target) => target === cls.id ? null : target);
                  },
                  onDrop: (event) => {
                    if (!draggedId) return;
                    event.preventDefault();
                    moveClass(draggedId, index);
                    clearDrag();
                  },
                }}
                dragProps={classes.length > 1 ? {
                  draggable: true,
                  title: "Drag to reorder",
                  onDragStart: (event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", cls.id);
                    setDraggedId(cls.id);
                  },
                  onDragEnd: clearDrag,
                } : undefined}
                reorderControls={classes.length > 1 && (
                  <div className="class-reorder" role="group" aria-label={`Reorder ${cls.name}`}>
                    <button type="button" aria-label={`Move ${cls.name} earlier`} aria-disabled={index === 0} onClick={() => moveClass(cls.id, index - 1)}>
                      <ChevronUp size={16} aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={`Move ${cls.name} later`} aria-disabled={index === classes.length - 1} onClick={() => moveClass(cls.id, index + 1)}>
                      <ChevronDown size={16} aria-hidden="true" />
                    </button>
                  </div>
                )}
              />
            ))}
            {!creating && (
              <button ref={newClassTile} className="class-add-card" data-testid="new-class-btn" onClick={() => setCreating(true)}>
                <span className="class-add-icon"><Plus size={22} aria-hidden="true" /></span>
                <strong>New class</strong>
                <span>{classes.length ? "Add another classroom" : "Add your first classroom"}</span>
              </button>
            )}
          </div>
        )}
        <div className="class-order-status" role="status">{announcement}</div>
      </main>
    </div>
  );
}
