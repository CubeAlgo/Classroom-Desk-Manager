import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Ellipsis, GripVertical, Plus, Settings2, Trash2, Users } from "lucide-react";
import { fetchClasses, fetchStudentCount, createClass, deleteClass, type ClassRow, type LayoutType, type TeacherDeskPosition } from "../db";
import type { Page } from "../App";
import { SiteHeader } from "./Tools";
import { LAYOUTS, layoutLabel, layoutSize } from "../lib";
import { teacherStorageKey } from "../supabase";
import { TeacherClasses } from "./TeacherClasses";

const CLASS_ORDER_KEY = "deskly-class-order";

function restoreClassOrder(classes: ClassRow[]): ClassRow[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(teacherStorageKey(CLASS_ORDER_KEY)) ?? "[]");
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

function closeClassOptions(options: HTMLDetailsElement | null) {
  if (!options) return;
  options.querySelector("summary")?.focus();
  options.open = false;
}

function classIndexAtPointer(list: HTMLDivElement, y: number, from: number) {
  for (let index = 0; index < list.children.length; index += 1) {
    const { top, bottom } = list.children[index].getBoundingClientRect();
    if (y < bottom) return y < top && from < index ? index - 1 : index;
  }
  return list.children.length - 1;
}

function ClassCard({ cls, index, count, classCount, onNavigate, onDelete, onMove, dragProps, className }: {
  cls: ClassRow;
  index: number;
  count?: number;
  classCount: number;
  onNavigate: (page: Page, classId?: string) => void;
  onDelete: () => void;
  onMove: (to: number) => void;
  dragProps?: HTMLAttributes<HTMLElement>;
  className: string;
}) {
  const seats = layoutSize(cls.layout);

  return (
    <article {...dragProps} className={className} data-testid={`class-row-${index}`}>
      <div
        className="class-thumbnail"
        data-seats={seats}
        data-teacher-desk={cls.teacher_desk_position}
        aria-hidden="true"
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
        </div>
      </div>
      <div className="class-row-options">
        <details className="class-options"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && event.currentTarget.open) closeClassOptions(event.currentTarget);
          }}
        >
          <summary aria-label={`Options for ${cls.name}`}><Ellipsis size={20} aria-hidden="true" /></summary>
          <div className="deskly-menu-panel">
            <button data-testid={`class-edit-btn-${index}`} onClick={() => onNavigate("setup", cls.id)}><Settings2 aria-hidden="true" /> Edit setup</button>
            <button onClick={() => onNavigate("groupmaker", cls.id)}><Users aria-hidden="true" /> Group Maker</button>
            {classCount > 1 && [
              { label: "Move up", to: index - 1, Icon: ChevronUp },
              { label: "Move down", to: index + 1, Icon: ChevronDown },
            ].map(({ label, to, Icon }) => {
              const canMove = to >= 0 && to < classCount;
              return (
                <button key={label} type="button" disabled={!canMove} onClick={(event) => {
                  closeClassOptions(event.currentTarget.closest("details"));
                  onMove(to);
                }}><Icon aria-hidden="true" /> {label}</button>
              );
            })}
            <button className="class-options-delete" data-testid={`class-delete-btn-${index}`} onClick={(event) => {
              closeClassOptions(event.currentTarget.closest("details"));
              if (window.confirm(`Delete “${cls.name}”?`)) onDelete();
            }}><Trash2 aria-hidden="true" /> Delete class</button>
          </div>
        </details>
      </div>
    </article>
  );
}

export function Hub({ onNavigate, onSignOut }: { onNavigate: (page: Page, classId?: string) => void; onSignOut?: () => Promise<void> }) {
  const [signOutError, setSignOutError] = useState("");
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const activeDrag = useRef<string | null>(null);
  const dragStartedOnControl = useRef(false);
  const [announcement, setAnnouncement] = useState("");
  const returnFocus = useRef(false);
  const newClassButton = useRef<HTMLButtonElement>(null);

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
    newClassButton.current?.focus();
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
      localStorage.setItem(teacherStorageKey(CLASS_ORDER_KEY), JSON.stringify(reordered.map((cls) => cls.id)));
    } catch {
      message += " The new order couldn’t be saved.";
    }
    setClasses(reordered);
    setAnnouncement(message);
  };

  const clearDrag = () => {
    activeDrag.current = null;
    setDraggedId(null);
    setDropIndex(null);
  };

  const draggedIndex = classes.findIndex((cls) => cls.id === draggedId);
  const handleDelete = async (id: string) => { try { await deleteClass(id); setClasses((current) => current.filter((item) => item.id !== id)); } catch (error) { console.error(error); } };

  return (
    <div className="site-shell workspace-shell classes-scene">
      <SiteHeader active="classes" onNavigate={onNavigate} />
      <main className="classes-main workspace-main">
        <section className="workspace-heading">
          <div>
            <h1>Your classes.</h1>
            <p>Manage your classrooms and seating arrangements.</p>
          </div>
          <div className="teacher-heading-actions">
            {onSignOut && <button type="button" className="text-button outlined" onClick={() => {
              setSignOutError("");
              void onSignOut().catch(() => setSignOutError("Couldn’t sign out. Try again."));
            }}>Sign out</button>}
            {!creating && (
              <button ref={newClassButton} className="text-button filled new-class-button" data-testid="new-class-btn" onClick={() => setCreating(true)}>
                <Plus size={18} aria-hidden="true" /> New class
              </button>
            )}
          </div>
        </section>
        {creating && (
          <CreateClassCard
            onCancel={() => { returnFocus.current = true; setCreating(false); }}
            onCreated={(cls) => onNavigate("setup", cls.id)}
          />
        )}
        {signOutError && <p className="field-error" role="alert">{signOutError}</p>}
        {onSignOut && <TeacherClasses showCodeEntry={creating} />}
        {loading ? <div className="hub-loading" role="status">Loading your classes…</div> : (
          classes.length > 0 ? <div
            className="class-list"
            onDragOver={(event) => {
              if (!activeDrag.current) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              const from = classes.findIndex((cls) => cls.id === activeDrag.current);
              setDropIndex(classIndexAtPointer(event.currentTarget, event.clientY, from));
            }}
            onDragLeave={(event) => {
              const { relatedTarget, clientX, clientY, currentTarget } = event;
              if (relatedTarget instanceof Node && currentTarget.contains(relatedTarget)) return;
              const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
              if (relatedTarget === null && clientX >= left && clientX < right && clientY >= top && clientY < bottom) return;
              setDropIndex(null);
            }}
            onDrop={(event) => {
              if (!activeDrag.current) return;
              event.preventDefault();
              const from = classes.findIndex((cls) => cls.id === activeDrag.current);
              moveClass(activeDrag.current, classIndexAtPointer(event.currentTarget, event.clientY, from));
              clearDrag();
            }}
          >
            {classes.map((cls, index) => (
              <ClassCard
                key={cls.id}
                cls={cls}
                index={index}
                count={counts[cls.id]}
                classCount={classes.length}
                onNavigate={onNavigate}
                onDelete={() => handleDelete(cls.id)}
                onMove={(to) => moveClass(cls.id, to)}
                className={`class-list-row${draggedIndex === index ? " is-dragging" : ""}${dropIndex === index && draggedIndex >= 0 && draggedIndex !== index ? (index < draggedIndex ? " drop-before" : " drop-after") : ""}`}
                dragProps={classes.length > 1 ? {
                  draggable: true,
                  onPointerDownCapture: (event) => {
                    dragStartedOnControl.current = event.target instanceof Element && Boolean(event.target.closest("button, summary"));
                  },
                  onDragStart: (event) => {
                    if (dragStartedOnControl.current) {
                      event.preventDefault();
                      return;
                    }
                    const row = event.currentTarget;
                    const { left, top } = row.getBoundingClientRect();
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", cls.id);
                    event.dataTransfer.setDragImage(row, event.clientX - left, event.clientY - top);
                    activeDrag.current = cls.id;
                    setDraggedId(cls.id);
                  },
                  onDragEnd: clearDrag,
                } : undefined}
              />
            ))}
          </div> : !creating && <p className="hub-loading">{onSignOut ? "No classrooms you own yet." : "No classes yet."}</p>
        )}
        <div className="class-order-status" role="status">{announcement}</div>
      </main>
    </div>
  );
}
