import GpaScalePicker from "../../components/GpaScalePicker";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, setToken } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import BackButton from "../../components/BackButton";
import { useConfirm } from "../../lib/confirm";
import { useTheme } from "../../lib/theme";
import { toast } from "../../lib/toast";
import {
  disablePush,
  enablePush,
  getSubscription,
  pushPermission,
  pushSupported,
} from "../../lib/push";
import Toggle from "../../components/Toggle";
import SegmentedToggle from "../../components/SegmentedToggle";
import InstallRow from "../../components/InstallRow";
import DeleteAccountForm from "../../components/DeleteAccountForm";
import CanvasImportForm from "../canvas/CanvasImportForm";
import SchoolFeedsList from "../canvas/SchoolFeedsList";
import type {
  AuthResponse,
  NotificationPrefs,
  PrivacyPrefs,
  ScheduleVisibility,
  SurveyDto,
} from "../../types";

const PREF_ROWS: { key: keyof NotificationPrefs; label: string; hint: string }[] = [
  { key: "messages", label: "DMs + group chats", hint: "New messages from friends and groups" },
  { key: "socialFeed", label: "Social feed", hint: "Likes and comments on your posts" },
  { key: "classReminders", label: "Class reminders", hint: "1 hour before each class" },
  { key: "eventDayOf", label: "Day of events", hint: "The morning of a calendar event" },
  { key: "itemWeekAhead", label: "Assignments and exams", hint: "7 days before a due date" },
  { key: "examDayOf", label: "Day of exams", hint: "The morning of an exam" },
  { key: "examCountdown", label: "Exam countdowns", hint: "7, 3 and 1 days before" },
];

const SCHEDULE_VISIBILITY_OPTIONS: { value: ScheduleVisibility; label: string }[] = [
  { value: "PUBLIC", label: "Everyone" },
  { value: "FRIENDS", label: "Friends" },
  { value: "PRIVATE", label: "Only me" },
];

const SCHEDULE_VISIBILITY_HINT: Record<ScheduleVisibility, string> = {
  PUBLIC: "Any signed-in Studily user can see it.",
  FRIENDS: "Only accepted friends can see it.",
  PRIVATE: "Nobody else can see it.",
};

type SharingKey = "shareOnlineStatus" | "shareSessionStatus" | "shareSessionView";

const SHARING_ROWS: { key: SharingKey; label: string; hint: string }[] = [
  {
    key: "shareOnlineStatus",
    label: "Show friends when I'm online",
    hint: "Turn this off to look offline to your friends.",
  },
  {
    key: "shareSessionStatus",
    label: "Show friends when I'm studying",
    hint: "Friends can see that you're in a study session.",
  },
  {
    key: "shareSessionView",
    label: "Let friends view my sessions",
    hint: "Friends can open your timer, and see when and how long you studied on your profile. They never see what your tasks say.",
  },
];

export default function SettingsPage() {
  const { dark, toggle, classic, setClassic } = useTheme();
  const qc = useQueryClient();
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const supported = pushSupported();
  const denied = pushPermission() === "denied";

  useEffect(() => {
    getSubscription().then((sub) => setSubscribed(!!sub));
  }, []);

  const prefsQ = useQuery({
    queryKey: ["settings", "notifications"],
    queryFn: () => api.get<NotificationPrefs>("/settings/notifications"),
  });

  const save = useMutation({
    mutationFn: (next: NotificationPrefs) => api.put<NotificationPrefs>("/settings/notifications", next),
    onMutate: async (next) => {
      await qc.cancelQueries({ queryKey: ["settings", "notifications"] });
      const prev = qc.getQueryData<NotificationPrefs>(["settings", "notifications"]);
      qc.setQueryData(["settings", "notifications"], next);
      return { prev };
    },
    onError: (_e, _next, ctx) => {
      if (ctx?.prev) qc.setQueryData(["settings", "notifications"], ctx.prev);
      toast.error("Couldn't save settings");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["settings", "notifications"] }),
  });

  async function handleDeviceToggle(next: boolean) {
    setBusy(true);
    try {
      if (next) {
        const result = await enablePush();
        if (result === "ok") {
          setSubscribed(true);
        } else if (result === "denied") {
          toast.error("Notifications are blocked. Allow them in iOS Settings → Studily.");
        } else if (result === "unavailable") {
          toast.error("Push isn't configured on the server yet");
        } else {
          toast.error("Push isn't supported here. Install the app first");
        }
      } else {
        await disablePush();
        setSubscribed(false);
      }
    } catch {
      toast.error("Something went wrong enabling notifications");
    } finally {
      setBusy(false);
    }
  }

  function setPref(key: keyof NotificationPrefs, value: boolean) {
    if (!prefsQ.data) return;
    save.mutate({ ...prefsQ.data, [key]: value });
    if (value && subscribed === false && supported && !denied) {
      handleDeviceToggle(true);
    }
  }

  return (
    <div className="animate-in">
      <div className="flex items-center gap-3">
        <BackButton />
        <h1 className="text-xl font-semibold text-fg">Settings</h1>
      </div>

      <InstallRow />

      <h2 className="mt-6 text-[13px] font-semibold uppercase tracking-wider text-fg-3">
        Notifications
      </h2>

      {!supported && (
        <div className="card mt-3 p-4 text-[13px] text-fg-2">
          Push notifications work in the installed app.{" "}
          <Link to="/install" className="font-medium text-accent">
            Install Studily
          </Link>{" "}
          from Safari to enable them.
        </div>
      )}

      {supported && (
        <div className="card mt-3 divide-y" style={{ borderColor: "var(--line)" }}>
          <div className="flex items-center justify-between gap-4 p-4">
            <div>
              <div className="text-[14px] font-medium text-fg">Notifications on this device</div>
              <div className="mt-0.5 text-[12px] text-fg-3">
                {denied
                  ? "Blocked. Allow notifications in iOS Settings → Studily"
                  : "Allow Studily to send push notifications here"}
              </div>
            </div>
            <Toggle
              checked={!!subscribed}
              onChange={handleDeviceToggle}
              disabled={busy || denied || subscribed === null}
            />
          </div>
        </div>
      )}

      <div className="card mt-3 divide-y" style={{ borderColor: "var(--line)" }}>
        {PREF_ROWS.map(({ key, label, hint }) => (
          <div key={key} className="flex items-center justify-between gap-4 p-4">
            <div>
              <div className="text-[14px] font-medium text-fg">{label}</div>
              <div className="mt-0.5 text-[12px] text-fg-3">{hint}</div>
            </div>
            <Toggle
              checked={prefsQ.data?.[key] ?? true}
              onChange={(v) => setPref(key, v)}
              disabled={prefsQ.isLoading}
            />
          </div>
        ))}
      </div>

      <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-wider text-fg-3">
        Privacy
      </h2>

      <PrivacySection />

      <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-wider text-fg-3">
        Grades
      </h2>

      <div className="card mt-3 space-y-3 p-4">
        <div>
          <div className="text-[14px] font-medium text-fg">GPA scale</div>
          <div className="mt-0.5 text-[12px] text-fg-3">
            How your course grades turn into a GPA. Match my school picks it from your school. If your
            school grades differently, make a custom scale.
          </div>
        </div>
        <GpaScalePicker variant="labelled" />
      </div>

      <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-wider text-fg-3">
        Preferences
      </h2>

      <div className="card mt-3 divide-y divide-line">
        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="text-[14px] font-medium text-fg">Dark mode</div>
            <div className="mt-0.5 text-[12px] text-fg-3">Switch between light and dark themes</div>
          </div>
          <Toggle checked={dark} onChange={() => toggle()} />
        </div>
        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="text-[14px] font-medium text-fg">Classic look</div>
            <div className="mt-0.5 text-[12px] text-fg-3">
              Go back to the older design
            </div>
          </div>
          <Toggle checked={classic} onChange={(v) => setClassic(v)} />
        </div>
      </div>

      <FeedbackSection />

      <IntegrationsSection />

      <AccountSection />

      <AdminSection />
    </div>
  );
}

function FeedbackSection() {
  const { guest } = useAuth();
  const surveyQ = useQuery({
    queryKey: ["survey"],
    queryFn: () => api.get<SurveyDto>("/survey"),
    enabled: !guest,
  });
  const survey = surveyQ.data;
  if (guest || !survey || (!survey.open && !survey.completed)) return null;

  return (
    <>
      <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-wider text-fg-3">
        Feedback
      </h2>

      <div className="card mt-3">
        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="text-[14px] font-medium text-fg">
              {survey.completed ? "Thanks for your feedback" : "Give feedback"}
            </div>
            <div className="mt-0.5 text-[12px] text-fg-3">
              {survey.completed
                ? "You answered the survey and earned the Feedback badge"
                : "A 3 minute survey that earns a diamond chest and a badge"}
            </div>
          </div>
          {!survey.completed && (
            <Link to="/survey" className="btn btn-ghost shrink-0">
              Start
            </Link>
          )}
        </div>
      </div>
    </>
  );
}

function AdminSection() {
  const { user } = useAuth();
  if (!user?.admin) return null;

  return (
    <>
      <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-wider text-fg-3">
        Admin
      </h2>

      <div className="card mt-3">
        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="text-[14px] font-medium text-fg">Admin dashboard</div>
            <div className="mt-0.5 text-[12px] text-fg-3">
              Analytics, user support and direct database access
            </div>
          </div>
          <Link to="/admin" className="btn btn-ghost shrink-0">
            Open
          </Link>
        </div>
      </div>
    </>
  );
}

function PrivacySection() {
  const qc = useQueryClient();

  const privacyQ = useQuery({
    queryKey: ["settings", "privacy"],
    queryFn: () => api.get<PrivacyPrefs>("/settings/privacy"),
  });

  const save = useMutation({
    mutationFn: (next: PrivacyPrefs) => api.put<PrivacyPrefs>("/settings/privacy", next),
    onMutate: async (next) => {
      await qc.cancelQueries({ queryKey: ["settings", "privacy"] });
      const prev = qc.getQueryData<PrivacyPrefs>(["settings", "privacy"]);
      qc.setQueryData(["settings", "privacy"], next);
      return { prev };
    },
    onError: (_e, _next, ctx) => {
      if (ctx?.prev) qc.setQueryData(["settings", "privacy"], ctx.prev);
      toast.error("Couldn't save settings");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["settings", "privacy"] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["schedule"] });
    },
  });

  const current: PrivacyPrefs = {
    readReceipts: privacyQ.data?.readReceipts ?? true,
    scheduleVisibility: privacyQ.data?.scheduleVisibility ?? "FRIENDS",
    shareOnlineStatus: privacyQ.data?.shareOnlineStatus,
    shareSessionStatus: privacyQ.data?.shareSessionStatus,
    shareSessionView: privacyQ.data?.shareSessionView,
  };
  const sharesSession = current.shareSessionStatus ?? true;

  function update(patch: Partial<PrivacyPrefs>) {
    save.mutate({ ...current, ...patch });
  }

  return (
    <div className="card mt-3 divide-y" style={{ borderColor: "var(--line)" }}>
      <div className="flex items-center justify-between gap-4 p-4">
        <div>
          <div className="text-[14px] font-medium text-fg">Read receipts</div>
          <div className="mt-0.5 text-[12px] text-fg-3">
            Let friends see when you've read their messages. Turning this off also hides their Seen
            labels from you.
          </div>
        </div>
        <Toggle
          checked={current.readReceipts}
          onChange={(v) => update({ readReceipts: v })}
          disabled={privacyQ.isLoading}
        />
      </div>

      <div className="p-4">
        <div className="text-[14px] font-medium text-fg">Schedule visibility</div>
        <div className="mt-0.5 text-[12px] text-fg-3">
          Who can see your semester schedule on your profile.
        </div>
        <SegmentedToggle
          className="mt-3 w-full"
          options={SCHEDULE_VISIBILITY_OPTIONS}
          value={current.scheduleVisibility}
          onChange={(v) => update({ scheduleVisibility: v })}
          disabled={privacyQ.isLoading}
        />
        <div className="mt-2 text-[12px] text-fg-3">
          {SCHEDULE_VISIBILITY_HINT[current.scheduleVisibility]}
        </div>
      </div>

      {SHARING_ROWS.map(({ key, label, hint }) => {
        const locked = key === "shareSessionView" && !sharesSession;
        return (
          <label key={key} className="flex items-center justify-between gap-4 p-4">
            <span>
              <span className="block text-[14px] font-medium text-fg">{label}</span>
              <span className="mt-0.5 block text-[12px] text-fg-3">
                {locked ? "Turn on \"Show friends when I'm studying\" to use this." : hint}
              </span>
            </span>
            <Toggle
              checked={!locked && (current[key] ?? true)}
              onChange={(v) => update({ [key]: v })}
              disabled={!privacyQ.data || locked}
            />
          </label>
        );
      })}
    </div>
  );
}

function IntegrationsSection() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-wider text-fg-3">
        Integrations
      </h2>

      <div className="card mt-3 divide-y" style={{ borderColor: "var(--line)" }}>
        <div className="p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-medium text-fg">Canvas / Brightspace / Moodle</div>
              <div className="mt-0.5 text-[12px] text-fg-3">
                Pull your courses, assignments and quizzes in from your school calendar link
              </div>
              <div className="mt-1 text-[12px] text-fg-3">
                Using Google Calendar?{" "}
                <Link to="/calendar" className="font-medium text-accent hover:text-accent-2">
                  Add its link on the Calendar page
                </Link>
              </div>
            </div>
            <button
              onClick={() => setOpen((v) => !v)}
              className="btn btn-ghost shrink-0"
            >
              {open ? "Cancel" : "Import"}
            </button>
          </div>

          {open && (
            <div className="mt-3 animate-slide">
              <CanvasImportForm autoFocus onImported={() => setOpen(false)} />
            </div>
          )}

          <SchoolFeedsList />
        </div>
      </div>
    </>
  );
}

function AccountSection() {
  const { user, logout, refresh } = useAuth();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [openForm, setOpenForm] = useState<"password" | "delete" | null>(null);

  useEffect(() => {
    if (user && !user.emailVerified) {
      const onFocus = () => refresh().catch(() => {});
      window.addEventListener("focus", onFocus);
      return () => window.removeEventListener("focus", onFocus);
    }
  }, [user, refresh]);

  const resend = useMutation({
    mutationFn: () => api.post<void>("/me/verification-email"),
    onSuccess: () => toast.success(`Verification link sent to ${user?.email}`),
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Couldn't send the email"),
  });

  async function deleteAccount(password: string) {
    const ok = await confirm({
      title: "Delete your account?",
      message:
        "This permanently erases your courses, schedule, messages, friendships, and everything else. There is no undo.",
      confirmLabel: "Delete forever",
      danger: true,
    });
    if (!ok) return;
    await api.post<void>("/me/delete", { password });
    toast.success("Your account has been deleted");
    logout();
    navigate("/signup");
  }

  if (!user) return null;

  return (
    <>
      <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-wider text-fg-3">
        Account
      </h2>

      <div className="card mt-3 divide-y" style={{ borderColor: "var(--line)" }}>
        <div className="flex items-center justify-between gap-4 p-4">
          <div className="min-w-0">
            <div className="truncate text-[14px] font-medium text-fg">{user.email}</div>
            <div className="mt-0.5 text-[12px] text-fg-3">
              {user.emailVerified
                ? "Verified. Messaging and friends are unlocked"
                : "Unverified. Messaging and friends are locked"}
            </div>
          </div>
          {user.emailVerified ? (
            <span className="badge badge-accent shrink-0">Verified</span>
          ) : (
            <button
              onClick={() => resend.mutate()}
              disabled={resend.isPending}
              className="btn btn-primary shrink-0"
            >
              {resend.isPending ? "Sending…" : "Send link"}
            </button>
          )}
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-medium text-fg">Password</div>
              <div className="mt-0.5 text-[12px] text-fg-3">Change your account password</div>
            </div>
            <button
              onClick={() => setOpenForm((f) => (f === "password" ? null : "password"))}
              className="btn btn-ghost shrink-0"
            >
              {openForm === "password" ? "Cancel" : "Change"}
            </button>
          </div>
          {openForm === "password" && (
            <ChangePasswordForm onDone={() => setOpenForm(null)} />
          )}
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-medium text-fg">Delete account</div>
              <div className="mt-0.5 text-[12px] text-fg-3">
                Permanently erase your account and all data
              </div>
            </div>
            <button
              onClick={() => setOpenForm((f) => (f === "delete" ? null : "delete"))}
              className="btn btn-danger shrink-0"
            >
              {openForm === "delete" ? "Cancel" : "Delete"}
            </button>
          </div>
          {openForm === "delete" && <DeleteAccountForm onSubmit={deleteAccount} />}
        </div>
      </div>
    </>
  );
}

function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (next !== confirmPw) {
      setError("New passwords don't match");
      return;
    }
    setBusy(true);
    try {
      const res = await api.put<AuthResponse>("/me/password", {
        currentPassword: current,
        newPassword: next,
      });
      setToken(res.token);
      toast.success("Password updated");
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't update password");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 animate-slide">
      <div>
        <label className="field-label">Current password</label>
        <input
          className="input"
          type="password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          required
          autoFocus
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label">New password</label>
          <input
            className="input"
            type="password"
            placeholder="min 8 characters"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            required
            minLength={8}
          />
        </div>
        <div>
          <label className="field-label">Confirm</label>
          <input
            className="input"
            type="password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            required
            minLength={8}
          />
        </div>
      </div>
      {error && <p className="text-xs text-red animate-fade">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary">
        {busy ? "Saving…" : "Update password"}
      </button>
    </form>
  );
}
