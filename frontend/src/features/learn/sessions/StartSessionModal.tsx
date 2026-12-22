import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Play, User, Users } from "../../../components/icons";
import Modal, { useModalClose } from "../../../components/Modal";
import SegmentedToggle from "../../../components/SegmentedToggle";
import { api, ApiError } from "../../../lib/api";
import { useAuth } from "../../../lib/auth";
import { unlockAudio } from "../../../lib/ringtones";
import { progressKeys } from "../../progress/useProgress";
import RecordPrompt from "../../social/recording/RecordPrompt";
import { beginRecording, canRecord, discardPrepared } from "../../social/recording/recorder";
import RoomCodeForm from "../../social/rooms/RoomCodeForm";
import { useEnterRoom } from "../../social/rooms/useRoom";
import SessionPlanFields, { useSessionPlan } from "./SessionPlan";
import type { StartStudySessionRequest, StudySessionDto } from "../../../types";

type Company = "solo" | "together";

const COMPANY = [
  {
    value: "solo" as const,
    label: (
      <span className="inline-flex items-center gap-1.5">
        <User size={14} />
        Solo
      </span>
    ),
  },
  {
    value: "together" as const,
    label: (
      <span className="inline-flex items-center gap-1.5">
        <Users size={14} />
        Together
      </span>
    ),
  },
];

export default function StartSessionModal({
  onClose,
  initialTasks,
}: {
  onClose: () => void;
  initialTasks?: string[];
}) {
  return (
    <Modal onClose={onClose} title="Start a study session" variant="sheet" size="md">
      <StartForm initialTasks={initialTasks} />
    </Modal>
  );
}

function StartForm({ initialTasks }: { initialTasks?: string[] }) {
  const qc = useQueryClient();
  const close = useModalClose();
  const navigate = useNavigate();
  const { user } = useAuth();
  const plan = useSessionPlan({ tasks: initialTasks });
  const [company, setCompany] = useState<Company>("solo");
  const [askRecord, setAskRecord] = useState(false);
  const together = company === "together";
  const locked = together && !user?.emailVerified;

  const start = useMutation({
    mutationFn: ({ req }: { req: StartStudySessionRequest; record: boolean }) =>
      api.post<StudySessionDto>("/study-sessions", req),
    onSuccess: (session, { record }) => {
      if (record) beginRecording(session);
      qc.setQueryData(progressKeys.activeSession, session);
      qc.invalidateQueries({ queryKey: progressKeys.history });
      close();
    },
    onError: (err) => {
      discardPrepared();
      setAskRecord(false);
      if (err instanceof ApiError && err.status === 409) {
        qc.invalidateQueries({ queryKey: progressKeys.activeSession });
        close();
      }
    },
  });

  const create = useEnterRoom(null, openRoom);
  const busy = start.isPending || create.isPending;

  function openRoom(code: string) {
    navigate(`/rooms/${code}`);
    close();
  }

  function submit() {
    unlockAudio();
    if (together) create.mutate(plan.request());
    else if (canRecord()) setAskRecord(true);
    else startNow(false);
  }

  function startNow(record: boolean) {
    start.mutate({ req: plan.request(), record });
  }

  if (askRecord) {
    return <RecordPrompt onSkip={() => startNow(false)} onReady={() => startNow(true)} />;
  }

  return (
    <>
      <section className="space-y-3">
        <SegmentedToggle options={COMPANY} value={company} onChange={setCompany} className="w-full" />
        {together && (
          <>
            <p className="text-[12.5px] leading-snug text-fg-2">
              {locked
                ? "Verify your email in Settings to study with friends."
                : "Create a room and share the link. Everyone keeps their own timer and tasks, and each person studying with you adds 10% XP, up to 40%."}
            </p>
            {!locked && <RoomCodeForm onOpen={openRoom} />}
          </>
        )}
      </section>

      <SessionPlanFields plan={plan} />

      <div className="flex gap-2 pt-1">
        <button type="button" onClick={close} className="btn btn-ghost btn-lg flex-1 sm:flex-none" style={{ minHeight: 44 }}>
          Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={busy || locked}
          className="btn btn-primary btn-lg flex-1"
          style={{ minHeight: 44 }}
        >
          {together ? <Users size={15} /> : <Play size={15} fill="currentColor" strokeWidth={0} />}
          {together ? (busy ? "Creating…" : "Create room") : busy ? "Starting…" : "Start session"}
        </button>
      </div>
    </>
  );
}
