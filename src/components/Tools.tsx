import { useState, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { musicController } from "../music";
import { supabase } from "../supabase";
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, GraduationCap, House, Mail, Menu, X, School, UserPlus, Settings2, LayoutGrid, Move, Save, Users, Copy, Pause, Play } from "lucide-react";
import type { Page } from "../App";
import "../home.css";

const TABLES = [
  ["Mia", "Leo", "Ava", "Sam"],
  ["Zoe", "Max", "Nia", "Jude"],
  ["Ivy", "Ben", "Ella", "Omar"],
  ["Kai", "Lily", "Noah", "Tess"],
  ["Ruby", "Eli", "Nora", "Finn"],
];
const COLORS = ["coral", "sun", "mint", "sky", "grape"];

function HeroPreview() {
  return (
    <figure className="hero-preview" role="img" aria-label="Example seating chart for Ms. Rivera’s second-grade class, with five colorful tables and four students at each table">
      <div className="hp-window" aria-hidden="true">
        <div className="hp-bar"><i /><i /><i /><span>Room 12 · Ms. Rivera’s 2nd Grade</span></div>
        <div className="hp-room">
          <div className="hp-board">Whiteboard</div>
          <div className="hp-teacher">Teacher</div>
          <div className="hp-tables">
            {TABLES.map((seats, i) => (
              <div key={seats[0]} className="hp-table">
                <div className="hp-seats">{seats.slice(0, 2).map((name, j) => <b key={name} className={COLORS[(i + j) % COLORS.length]}>{name}</b>)}</div>
                <div className={`hp-surface ${COLORS[(i + 2) % COLORS.length]}`} />
                <div className="hp-seats">{seats.slice(2).map((name, j) => <b key={name} className={COLORS[(i + j + 2) % COLORS.length]}>{name}</b>)}</div>
              </div>
            ))}
          </div>
          <span className="hp-sticker star">★</span>
          <span className="hp-sticker apple" />
        </div>
      </div>
    </figure>
  );
}

const TEACHER_QUOTES = [
  { text: "Keeps my seating organized while truly taking each student's needs into account.", name: "Ms. Creighton", role: "Grade 7/8 Teacher" },
  { text: "Remarkably user-friendly — it saves me valuable planning time every week.", name: "Ms. Schnell", role: "ESL Teacher" },
  { text: "So many group and seating options — it's easy to experiment until the room feels just right.", name: "Ms. Hardiman", role: "Grade 8 Music Teacher" },
];

function TeacherQuotes() {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPlaying(!preference.matches);
    preference.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= 0.25), { threshold: 0.25 });
    if (section.current) observer.observe(section.current);
    return () => {
      preference.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!playing || !inView) return;
    const timer = window.setTimeout(() => setActive((quote) => (quote + 1) % TEACHER_QUOTES.length), 6200);
    return () => window.clearTimeout(timer);
  }, [active, inView, playing]);

  const rotationLabel = playing ? "Pause quote rotation" : "Play quote rotation";
  return (
    <section ref={section} className="home-quote home-width" aria-labelledby="teacher-quote-title" data-testid="home-testimonial" data-reveal
      onFocusCapture={(event) => { if (event.target.matches(":focus-visible")) setPlaying(false); }}
    >
      <div className="home-quote-heading">
        <h2 id="teacher-quote-title" className="home-label">From the classroom</h2>
        <div className="home-quote-controls">
          <button type="button" className="home-quote-play" aria-label={rotationLabel} title={rotationLabel} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
          </button>
          {TEACHER_QUOTES.map((quote, index) => (
            <button type="button" key={quote.name} className="home-quote-dot" aria-label={`Show quote from ${quote.name}`} aria-pressed={active === index}
              onClick={() => { setActive(index); setPlaying(false); }}
            />
          ))}
        </div>
      </div>
      <div className="home-quote-slides" aria-live={playing ? "off" : "polite"} aria-atomic="true">
        {TEACHER_QUOTES.map((quote, index) => (
          <figure key={quote.name} aria-hidden={active !== index}>
            <blockquote data-testid={active === index ? "testimonial-text" : undefined}>“{quote.text}”</blockquote>
            <figcaption><strong>{quote.name}</strong><span>{quote.role}</span></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

const HOW_TO = [
  { icon: School, color: "mint", title: "Create a class", text: "My classes → New class. Name it, pick 1s, pairs, 3s, 4s or 5s, and where your desk sits." },
  { icon: UserPlus, color: "sky", title: "Add students", text: "Type a name and press Enter, or paste a whole list at once." },
  { icon: Settings2, color: "grape", title: "Set student needs", text: "Tap the gear next to a name: visibility, hearing, behaviour, ESL, near the teacher, keep apart or together." },
  { icon: LayoutGrid, color: "sun", title: "See seating arrangements", text: "Compare five scored options. Each one says in a line why it scored that way." },
  { icon: Move, color: "coral", title: "Fine-tune the room", text: "Drag tables, students and your desk. Click a seat to lock it. Use Full screen for a bigger view." },
  { icon: Save, color: "mint", title: "Save plans & layout", text: "Name and save plans to reopen later. Save room layout to keep your desk setup for every new plan." },
  { icon: Users, color: "sky", title: "Group Maker", text: "Pick a class and group size to get balanced groups. Drag students between groups." },
  { icon: Copy, color: "grape", title: "Split classes", text: "Tick students, press ⌘C / Ctrl+C, open another class and press ⌘V / Ctrl+V." },
];

function HowTo() {
  return (
    <section className="home-how home-width" id="how-to" tabIndex={-1} data-testid="howto-section">
      <h2 data-reveal>How it works</h2>
      <ol className="home-guide">
        {HOW_TO.map((step, index) => (
          <li key={step.title} data-reveal data-testid={`howto-step-${index}`}>
            <span className={`home-guide-icon av-${step.color}`}><step.icon size={20} aria-hidden="true" /></span>
            <div><h3>{step.title}</h3><p>{step.text}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

type Navigate = (page: Page, classId?: string) => void;
type WorkspacePage = "classes" | "groupmaker";

function NavigationHeader({ onNavigate, active }: { onNavigate: Navigate; active?: WorkspacePage }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navigate = (page: Page) => {
    setMenuOpen(false);
    if (active) menuButton.current?.focus();
    onNavigate(page);
  };

  const openHomeSection = (section: "how-to" | "contact") => {
    flushSync(() => navigate("tools"));
    const target = document.getElementById(section);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView();
  };

  return (
    <header className={active ? "workspace-header-inner" : "home-header home-width"}>
      <div className="home-menu"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && menuOpen) {
            setMenuOpen(false);
            menuButton.current?.focus();
          }
        }}
      >
        <button ref={menuButton} className="home-menu-toggle" aria-label={active ? "Menu" : undefined} aria-expanded={menuOpen} aria-controls="deskly-navigation" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}{!active && " Menu"}
        </button>
        <nav className={active ? "home-menu-links workspace-menu-panel" : "home-menu-links"} id="deskly-navigation" aria-label="Main navigation" hidden={!menuOpen}>
          {active ? <>
            <button onClick={() => navigate("tools")}><House aria-hidden="true" /> Home</button>
            <button data-testid="nav-classes-btn" aria-current={active === "classes" ? "page" : undefined} onClick={() => navigate("hub")}><GraduationCap aria-hidden="true" /> My Classes</button>
            <button aria-current={active === "groupmaker" ? "page" : undefined} onClick={() => navigate("groupmaker")}><Users aria-hidden="true" /> Group Maker</button>
            <button onClick={() => openHomeSection("how-to")}><BookOpen aria-hidden="true" /> How It Works</button>
            <button onClick={() => openHomeSection("contact")}><Mail aria-hidden="true" /> Contact</button>
          </> : <>
            <button data-testid="nav-classes-btn" onClick={() => navigate("hub")}>My classes <ArrowRight size={16} aria-hidden="true" /></button>
            <button onClick={() => navigate("groupmaker")}>Group Maker <ArrowRight size={16} aria-hidden="true" /></button>
            <a href="#how-to" onClick={() => setMenuOpen(false)}>How it works <ArrowDown size={16} aria-hidden="true" /></a>
            <a href="#contact" onClick={() => setMenuOpen(false)}>Contact <ArrowDown size={16} aria-hidden="true" /></a>
          </>}
        </nav>
      </div>
      <Brand onClick={() => active ? navigate("tools") : window.scrollTo(0, 0)} />
      <MusicToggle />
    </header>
  );
}

export function Tools({ onNavigate }: { onNavigate: Navigate }) {
  const home = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        (entry.target as HTMLElement).dataset.reveal = "visible";
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -24px" });

    home.current?.querySelectorAll<HTMLElement>("[data-reveal]").forEach((item) => {
      if (item.getBoundingClientRect().top < window.innerHeight) return;
      item.dataset.reveal = "pending";
      observer.observe(item);
    });

    return () => observer.disconnect();
  }, []);

  return (
    <div className="deskly-home" ref={home}>
      <a className="home-skip" href="#home-content">Skip to content</a>
      <NavigationHeader onNavigate={onNavigate} />
      <main id="home-content" tabIndex={-1}>
        <section className="home-scene">
          <div className="classroom-backdrop" aria-hidden="true" />
          <div className="home-hero home-width">
            <div className="home-hero-copy">
              <h1 data-testid="home-headline">Your class.<br /> <em>Perfectly seated.</em></h1>
              <p>Happy tables, calm classrooms. Seating plans in seconds.</p>
              <div className="home-cta">
                <button className="home-primary" data-testid="home-open-planner-btn" onClick={() => onNavigate("hub")}>Open My classes <ArrowRight size={18} aria-hidden="true" /></button>
                <button className="home-secondary" data-testid="home-open-groupmaker-btn" onClick={() => onNavigate("groupmaker")}>Try Group Maker <ArrowUpRight size={16} aria-hidden="true" /></button>
              </div>
            </div>
            <HeroPreview />
            <a className="home-how-link" href="#how-to" data-testid="howto-jump-btn"><ArrowDown size={16} aria-hidden="true" /> How it works</a>
          </div>
        </section>
        <TeacherQuotes />
        <HowTo />
      </main>
      <footer className="home-contact" id="contact" tabIndex={-1}>
        <div className="home-contact-inner home-width" data-reveal>
          <div>
            <h2>Contact</h2>
            {!supabase && <p className="home-storage-note">Your classes and room plans stay in this browser.</p>}
          </div>
          <a href="https://github.com/CubeAlgo/Classroom-Desk-Manager/issues">Send feedback on GitHub <ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
      </footer>
    </div>
  );
}

export function MusicToggle() {
  const [muted, setMuted] = useState(musicController.muted);
  useEffect(() => musicController.subscribe(setMuted), []);
  return (
    <button
      className={`music-toggle ${muted ? "is-muted" : "is-playing"}`}
      data-testid="music-toggle-btn"
      onClick={() => musicController.toggleMute()}
      title={muted ? "Play music" : "Mute music"}
      aria-label={muted ? "Play music" : "Mute music"}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H2v6h4l5 4V5z" />
        {muted ? <><line x1="22" y1="9" x2="16" y2="15" /><line x1="16" y1="9" x2="22" y2="15" /></> : <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M19 5a10 10 0 0 1 0 14" /></>}
      </svg>
      <span className="music-label">{muted ? "Music off" : "Lo-fi on"}</span>
      {!muted && <span className="eq"><i /><i /><i /></span>}
    </button>
  );
}

function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button className="brand-lockup" data-testid="brand-home-btn" onClick={onClick}><span className="brand-mark" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="9" width="18" height="6" rx="2" fill="#f7f4ec" /><circle cx="7.5" cy="5" r="2.2" fill="#f2b632" /><circle cx="16.5" cy="5" r="2.2" fill="#f2785c" /><circle cx="7.5" cy="19" r="2.2" fill="#4a9be8" /><circle cx="16.5" cy="19" r="2.2" fill="#3fb68b" /></svg></span><span className="brand-name">Deskly</span></button>
  );
}

export function SiteHeader({ active, onNavigate }: { active: WorkspacePage; onNavigate: Navigate }) {
  return (
    <div className="workspace-header">
      <NavigationHeader active={active} onNavigate={onNavigate} />
    </div>
  );
}
