import { useEffect, useRef, useState, type ReactNode } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Camera, Check, ChevronDown, Copy, Download, Globe, PencilLine } from "../../components/icons";
import { INSTALL_BENEFITS, markInstallPrompted } from "../../components/InstallPrompt";
import Modal from "../../components/Modal";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { takeNext } from "../../lib/next";
import { isTouch } from "../../lib/isTouch";
import { applyDelta } from "../../lib/progressDelta";
import { isIos, isIosSafari, isStandalone, useInstallPrompt } from "../../lib/pwa";
import { toast } from "../../lib/toast";
import { welcomeTour } from "../../lib/welcomeTour";
import CanvasImportForm from "../canvas/CanvasImportForm";
import LmsLinkGuide from "../canvas/LmsLinkGuide";
import CourseForm from "../courses/CourseForm";
import ParseDropzone from "../courses/ParseDropzone";
import ScheduleDraftReview from "../courses/ScheduleDraftReview";
import { currentTerm } from "../onboarding/OnboardingPage";
import ProfileForm from "../profile/ProfileForm";
import ChestIcon from "../progress/ChestIcon";
import ProgressHost from "../progress/ProgressHost";
import IosInstallGuide from "../static/IosInstallGuide";
import type { Course, CourseRequest, ProgressDelta, ScheduleDraft, Semester, SemesterTerm } from "../../types";

type Slide = "app" | "profile" | "semester" | "courses" | "finish";

const ORDER: Slide[] = ["profile", "semester", "courses", "finish"];
const APP_ORDER: Slide[] = ["app", ...ORDER];
const APP_PROMPT_KEY = "studily.install.welcomePrompt";

// Phone browsers that aren't already running Studily as an installed app see the
// "Download the app!" slide once, before the rest of the welcome flow.
function wantsAppSlide(): boolean {
  if (typeof window === "undefined" || !isTouch || isStandalone()) return false;
  try {
    return localStorage.getItem(APP_PROMPT_KEY) !== "1";
  } catch {
    return false;
  }
}

function rememberAppSlide() {
  try {
    localStorage.setItem(APP_PROMPT_KEY, "1");
  } catch {
  }
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const TERMS: { value: SemesterTerm; label: string; months: [number, number] }[] = [
  { value: "FALL", label: "Fall", months: [8, 11] },
  { value: "WINTER", label: "Winter", months: [0, 3] },
  { value: "SPRING", label: "Spring", months: [0, 3] },
  { value: "SUMMER", label: "Summer", months: [4, 7] },
];

export default function WelcomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get("step");
  const [order] = useState(() => (wantsAppSlide() ? APP_ORDER : ORDER));
  const slide: Slide = welcomeTour.finishPending()
    ? "finish"
    : order.includes(raw as Slide)
      ? (raw as Slide)
      : order[0];
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (welcomeTour.finishPending() && raw !== "finish") setParams({ step: "finish" }, { replace: true });
  }, [raw, setParams]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [slide]);

  if (!user) return <Navigate to="/login" replace />;

  const go = (next: Slide) => setParams({ step: next }, { replace: false });
  // Leaving the app slide replaces its history entry, so Back from the profile
  // slide doesn't bring the "Download the app!" prompt back.
  const leaveApp = () => setParams({ step: "profile" }, { replace: true });
  const startTour = () => {
    welcomeTour.start();
    navigate("/study");
  };

  return (
    <div
      ref={scroller}
      className="fixed inset-0 overflow-y-auto"
      style={{ background: "var(--bg)", height: "var(--app-height)", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch" }}
    >
      <div
        className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 sm:px-6"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 24px)" }}
      >
        <div className="mb-5 flex items-center justify-center gap-2">
          <img src="/studily-3a.svg" alt="" className="h-7 w-7" />
          <span className="font-mono text-[15px] font-bold text-fg">Studily</span>
        </div>
        <Dots order={order} position={order.indexOf(slide)} />
        <div key={slide} className="mt-6 flex flex-1 flex-col animate-in">
          {slide === "app" && <AppSlide onNext={leaveApp} />}
          {slide === "profile" && <ProfileSlide onNext={() => go("semester")} />}
          {slide === "semester" && <SemesterSlide onBack={() => go("profile")} onNext={() => go("courses")} />}
          {slide === "courses" && <CoursesSlide onBack={() => go("semester")} onNext={startTour} />}
          {slide === "finish" && <FinishSlide />}
        </div>
      </div>
      <ProgressHost />
    </div>
  );
}

function Dots({ order, position }: { order: Slide[]; position: number }) {
  return (
    <div className="flex justify-center gap-1.5" aria-hidden>
      {order.map((s, i) => (
        <span
          key={s}
          className="h-1.5 rounded-full transition-all"
          style={{ width: i === position ? 20 : 6, background: i <= position ? "var(--accent)" : "var(--surface-hi)" }}
        />
      ))}
    </div>
  );
}

function SlideHeader({ title, body }: { title: string; body: string }) {
  return (
    <div className="mb-5 text-center">
      <h1 className="display text-[24px] font-bold leading-tight text-fg sm:text-[26px]">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-fg-2">{body}</p>
    </div>
  );
}

function SlideFooter({ children }: { children: ReactNode }) {
  return (
    <div
      className="sticky bottom-0 z-10 -mx-4 mt-auto flex items-center gap-2 bg-bg px-4 pt-3 sm:static sm:mx-0 sm:mt-6 sm:bg-transparent sm:px-0"
      style={{
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)",
        boxShadow: "0 -12px 16px -4px var(--bg)",
      }}
    >
      {children}
    </div>
  );
}

function LaterButton({ onClick, label = "Set up later" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="ml-auto whitespace-nowrap px-2 py-2 text-[12.5px] font-medium text-fg-3 hover:text-fg">
      {label}
    </button>
  );
}

function AppSlide({ onNext }: { onNext: () => void }) {
  const { prompt, installed, install } = useInstallPrompt();
  const ios = isIos();
  const safari = isIosSafari();
  // With the step-by-step guide on screen, its Next button is the one primary
  // action, so the benefits and the footer step back to keep it above the fold.
  const guide = !installed && ios && safari;

  useEffect(() => markInstallPrompted(), []);

  const next = () => {
    rememberAppSlide();
    onNext();
  };

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      toast.success("Link copied. Paste it into Safari.");
    } catch {
      toast.error("Couldn't copy. Type studily.ca into Safari instead.");
    }
  }

  return (
    <>
      <SlideHeader
        title="Download the app! 📲"
        body="Studily works best from your home screen. It's free and takes about 20 seconds."
      />
      {!guide && (
        <div className="grid grid-cols-2 gap-2 pb-5">
          {INSTALL_BENEFITS.map((b) => (
            <div key={b.title} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2" style={{ background: "var(--surface)" }}>
              <span className="shrink-0 text-accent">{b.icon}</span>
              <span className="text-[12.5px] font-semibold text-fg">{b.title}</span>
            </div>
          ))}
        </div>
      )}

      <div className="pb-4">
        {installed ? (
          <ReadyRow title="Studily is installed" body="Open it from your home screen any time." />
        ) : guide ? (
          <IosInstallGuide
            onDone={next}
            doneLabel="I've added it"
            frameHeight="clamp(200px, calc(var(--app-height, 100dvh) - 470px), 360px)"
          />
        ) : ios ? (
          <div className="card space-y-3 p-4 text-[13px] leading-relaxed text-fg-2">
            <p className="text-[14px] font-semibold text-fg">Open Studily in Safari first</p>
            <p>
              On iPhone, apps like Studily are added to the home screen from Safari. Open{" "}
              <span className="font-medium text-fg">studily.ca</span> in Safari, sign in, and we'll show you how in a few
              taps.
            </p>
            <button type="button" onClick={() => void copyLink()} className="btn btn-ghost">
              <Copy size={13} />
              Copy link
            </button>
          </div>
        ) : prompt ? (
          <div className="card p-4 text-center">
            <p className="text-[13px] leading-relaxed text-fg-2">Your browser can install Studily in one tap.</p>
            <button type="button" onClick={() => void install()} className="btn btn-primary btn-lg mt-3 w-full" style={{ minHeight: 48 }}>
              <Download size={15} />
              Install Studily
            </button>
          </div>
        ) : (
          <div className="card p-4">
            <ol className="list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-fg-2">
              <li>
                Tap the <span className="font-medium text-fg">⋮ menu</span> in the top-right corner of your browser.
              </li>
              <li>
                Tap <span className="font-medium text-fg">Add to Home screen</span> or{" "}
                <span className="font-medium text-fg">Install app</span>.
              </li>
              <li>Confirm, and Studily lands on your home screen.</li>
            </ol>
          </div>
        )}
      </div>

      {guide ? (
        <SlideFooter>
          <button type="button" onClick={next} className="btn btn-ghost mx-auto">
            I'll do it later
          </button>
        </SlideFooter>
      ) : (
        <SlideFooter>
          <LaterButton onClick={next} label="Skip for now" />
          <button type="button" onClick={next} className="btn btn-primary">
            Continue
            <ArrowRight size={14} />
          </button>
        </SlideFooter>
      )}
    </>
  );
}

function ProfileSlide({ onNext }: { onNext: () => void }) {
  return (
    <>
      <SlideHeader
        title="Welcome to Studily! 👋"
        body="Set up your profile so classmates can find you. Adding your school connects you with other students there."
      />
      <div className="pb-6">
        <ProfileForm
          submitLabel="Save and continue"
          savingLabel="Saving…"
          onSaved={onNext}
          highlightSchool
          secondaryAction={
            <button type="button" onClick={onNext} className="btn btn-ghost">
              Set up later
            </button>
          }
        />
      </div>
      <div style={{ height: "env(safe-area-inset-bottom, 0px)" }} />
    </>
  );
}

function lastDay(year: number, month: number): string {
  const d = new Date(year, month + 1, 0);
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function SemesterSlide({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const qc = useQueryClient();
  const semesters = useQuery({ queryKey: ["semesters"], queryFn: () => api.get<Semester[]>("/semesters") });
  const initialTerm = currentTerm();
  const [term, setTerm] = useState<SemesterTerm>(initialTerm.term);
  const [year, setYear] = useState(initialTerm.year);
  const [startMonth, setStartMonth] = useState(TERMS.find((t) => t.value === initialTerm.term)!.months[0]);
  const [endMonth, setEndMonth] = useState(TERMS.find((t) => t.value === initialTerm.term)!.months[1]);

  const semester = semesters.data?.[0] ?? null;

  const create = useMutation({
    mutationFn: () => {
      const endYear = endMonth < startMonth ? year + 1 : year;
      return api.post<Semester>("/semesters", {
        term,
        year,
        startDate: `${year}-${String(startMonth + 1).padStart(2, "0")}-01`,
        endDate: lastDay(endYear, endMonth),
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["semesters"] });
      qc.invalidateQueries({ queryKey: ["onboarding"] });
      onNext();
    },
  });

  function pickTerm(next: SemesterTerm) {
    setTerm(next);
    const months = TERMS.find((t) => t.value === next)!.months;
    setStartMonth(months[0]);
    setEndMonth(months[1]);
  }

  return (
    <>
      <SlideHeader title="When does your semester run?" body="We use this to place your classes and deadlines on the right weeks." />

      {semesters.isLoading ? (
        <div className="card h-40 animate-pulse" />
      ) : semester ? (
        <ReadyRow title={`${semester.label} is ready`} body="You can change its dates any time from Courses." />
      ) : (
        <form
          id="semester-form"
          className="card space-y-3 p-4 sm:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="sem-term">Season</label>
              <select id="sem-term" className="input" value={term} onChange={(e) => pickTerm(e.target.value as SemesterTerm)}>
                {TERMS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="sem-year">Year</label>
              <input
                id="sem-year"
                className="input"
                type="number"
                inputMode="numeric"
                min={2000}
                max={2100}
                value={year}
                onChange={(e) => setYear(Number(e.target.value) || initialTerm.year)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sem-start">Start month</label>
              <select id="sem-start" className="input" value={startMonth} onChange={(e) => setStartMonth(Number(e.target.value))}>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="sem-end">End month</label>
              <select id="sem-end" className="input" value={endMonth} onChange={(e) => setEndMonth(Number(e.target.value))}>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i}>{m}</option>
                ))}
              </select>
            </div>
          </div>
          {create.isError && (
            <p className="text-xs text-red">{create.error instanceof Error ? create.error.message : "Couldn't save that."}</p>
          )}
        </form>
      )}

      <SlideFooter>
        <button type="button" onClick={onBack} className="btn btn-ghost">
          Back
        </button>
        {semester ? (
          <button type="button" onClick={onNext} className="btn btn-primary ml-auto">
            Next
            <ArrowRight size={14} />
          </button>
        ) : (
          <>
            <LaterButton onClick={onNext} />
            <button type="submit" form="semester-form" disabled={create.isPending || semesters.isLoading} className="btn btn-primary">
              <CalendarDays size={14} />
              {create.isPending ? "Saving…" : "Create semester"}
            </button>
          </>
        )}
      </SlideFooter>
    </>
  );
}

function ReadyRow({ title, body }: { title: string; body: string }) {
  return (
    <div
      className="flex items-center gap-3 rounded-xl px-4 py-3"
      style={{ background: "color-mix(in srgb, var(--green) 10%, var(--surface))" }}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--green)", color: "#fff" }}>
        <Check size={15} strokeWidth={3} />
      </span>
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-fg">{title}</p>
        <p className="text-[12px] text-fg-3">{body}</p>
      </div>
    </div>
  );
}

type CourseMode = "choose" | "photo" | "lms" | "manual";

function CoursesSlide({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const qc = useQueryClient();
  const semesters = useQuery({ queryKey: ["semesters"], queryFn: () => api.get<Semester[]>("/semesters") });
  const courses = useQuery({ queryKey: ["courses", null], queryFn: () => api.get<Course[]>("/courses") });
  const [mode, setMode] = useState<CourseMode>("choose");

  const semester = semesters.data?.[0] ?? null;
  const semesterCourses = (courses.data ?? []).filter((c) => semester && c.semesterId === semester.id);
  const added = semester ? semesterCourses : courses.data ?? [];

  const createCourse = useMutation({
    mutationFn: (req: CourseRequest) => api.post<Course>("/courses", req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["courses"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setMode("choose");
    },
  });

  return (
    <>
      <SlideHeader title="Add your courses" body="Pick whichever is easiest. You can always add more later." />

      <div className="space-y-3 pb-4">
        {added.length > 0 && (
          <ReadyRow
            title={`${added.length} ${added.length === 1 ? "course" : "courses"} added`}
            body={added.map((c) => c.code || c.name).join(", ")}
          />
        )}

        {!semesters.isLoading && !semester && (
          <div className="rounded-xl border border-line px-4 py-3 text-[12.5px] leading-relaxed text-fg-2">
            Photo and manual setup need a semester first.{" "}
            <button type="button" onClick={onBack} className="font-semibold text-accent">
              Create semester
            </button>
          </div>
        )}

        {mode === "photo" && semester ? (
          <AutomaticSchedule semesterId={semester.id} onDone={() => setMode("choose")} />
        ) : (
          <>
            <button
              type="button"
              onClick={() => setMode("photo")}
              disabled={!semester}
              className="card press block w-full p-4 text-left transition-colors hover:bg-surface-hi disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="flex items-center gap-2 text-[14px] font-semibold text-fg">
                <Camera size={15} className="text-accent" />
                Got a photo like this?
                <span className="badge badge-accent text-[10px]">Beta</span>
              </span>
              <span className="mt-1 block text-[12.5px] text-fg-2">
                Upload a screenshot of your class schedule and we'll build all your courses for you.
              </span>
              <span className="mt-3 block overflow-hidden rounded-xl border border-line bg-white p-1 shadow-sm">
                <img
                  src="/onboarding/schedule-example.png"
                  alt="Example of a weekly class schedule"
                  className="block h-28 w-full rounded-lg object-cover sm:h-44"
                  style={{ objectPosition: "50% 48%" }}
                />
              </span>
            </button>

            <div className="card p-4">
              <button
                type="button"
                onClick={() => setMode(mode === "lms" ? "choose" : "lms")}
                aria-expanded={mode === "lms"}
                className="flex w-full items-start gap-2 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[14px] font-semibold text-fg">
                    <Globe size={15} className="text-accent" />
                    Use your school website
                  </span>
                  <span className="mt-1 block text-[12.5px] text-fg-2">Supported: Canvas, Brightspace, Moodle</span>
                </span>
                <ChevronDown
                  size={16}
                  className="mt-0.5 shrink-0 text-fg-3 transition-transform"
                  style={{ transform: mode === "lms" ? "rotate(180deg)" : undefined }}
                />
              </button>
              {mode === "lms" && (
                <div className="mt-4 space-y-3 animate-in">
                  <CanvasImportForm hideHints submitLabel="Import my courses" returnTo="/welcome?step=courses" />
                  <LmsLinkGuide />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMode("manual")}
              disabled={!semester}
              className="card press block w-full p-4 text-left transition-colors hover:bg-surface-hi disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="flex items-center gap-2 text-[14px] font-semibold text-fg">
                <PencilLine size={15} className="text-accent" />
                Manually
              </span>
              <span className="mt-1 block text-[12.5px] text-fg-2">Type in each course, its class times and room.</span>
            </button>
          </>
        )}
      </div>

      <SlideFooter>
        <button type="button" onClick={onBack} className="btn btn-ghost">
          Back
        </button>
        {added.length === 0 && <LaterButton onClick={onNext} />}
        <button type="button" onClick={onNext} className={`btn btn-primary ${added.length > 0 ? "ml-auto" : ""}`}>
          Next
          <ArrowRight size={14} />
        </button>
      </SlideFooter>

      {mode === "manual" && semester && (
        <Modal onClose={() => setMode("choose")} title="New course" size="xl" variant="sheet" padded={false}>
          <div className="p-5 pt-0">
            <CourseForm
              bare
              initial={{ name: "", semesterId: semester.id, meetingBlocks: [] }}
              submitLabel="Add course"
              onSubmit={(req) => createCourse.mutateAsync(req)}
              onCancel={() => setMode("choose")}
              onImported={() => {
                qc.invalidateQueries({ queryKey: ["courses"] });
                setMode("choose");
              }}
            />
          </div>
        </Modal>
      )}
    </>
  );
}

function AutomaticSchedule({ semesterId, onDone }: { semesterId: number; onDone: () => void }) {
  const qc = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ScheduleDraft | null>(null);

  const parse = useMutation({
    mutationFn: () => {
      const form = new FormData();
      files.forEach((file) => form.append("files", file));
      form.append("semesterId", String(semesterId));
      form.append("timeZone", Intl.DateTimeFormat().resolvedOptions().timeZone);
      return api.post<ScheduleDraft>("/courses/parse/schedule", form);
    },
    onSuccess: setDraft,
  });

  if (draft) {
    return (
      <ScheduleDraftReview
        draft={draft}
        semesterId={semesterId}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["courses"] });
          onDone();
        }}
        onCancel={() => setDraft(null)}
      />
    );
  }

  return (
    <div className="card space-y-3 p-4">
      <ParseDropzone files={files} onChange={setFiles} onError={setError} label="Drop a screenshot of your weekly schedule here" />
      {error && <p className="text-xs text-red">{error}</p>}
      {parse.isError && (
        <p className="text-xs text-red">{parse.error instanceof Error ? parse.error.message : "Could not read that."}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => parse.mutate()} disabled={files.length === 0 || parse.isPending} className="btn btn-primary">
          <Camera size={13} />
          {parse.isPending ? "Reading your schedule…" : "Find my courses"}
        </button>
        <button type="button" onClick={onDone} className="btn btn-ghost">
          Other options
        </button>
      </div>
    </div>
  );
}

function FinishSlide() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, setUser } = useAuth();
  const started = useRef(false);

  const finish = useMutation({
    mutationFn: () => api.post<ProgressDelta>("/me/welcome/finish"),
    onSuccess: (delta) => {
      welcomeTour.clearFinish();
      if (user) setUser({ ...user, welcomed: true });
      applyDelta(delta, qc, { toastXp: false });
    },
  });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    finish.mutate();
  }, [finish]);

  return (
    <div className="flex flex-col items-center text-center" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 28px)" }}>
      <ChestIcon tier="DIAMOND" size={132} className="chest-drop" />
      <h1 className="display mt-6 text-[26px] font-bold leading-tight text-fg">Thank you for trying out Studily!</h1>
      <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-fg-2">
        Here's a free Diamond chest, on us. 💎 Open it now, or find it on your profile whenever you like.
      </p>
      <button
        type="button"
        onClick={() => navigate(takeNext() ?? "/dashboard", { replace: true })}
        className="btn btn-primary btn-lg mt-8 w-full sm:w-auto"
        style={{ minHeight: 48 }}
      >
        Continue to Studily
        <ArrowRight size={15} />
      </button>
    </div>
  );
}
