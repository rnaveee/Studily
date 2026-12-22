import { Link } from "react-router-dom";
import { Users } from "../../../components/icons";
import { unlockAudio } from "../../../lib/ringtones";
import SessionPlanFields, { useSessionPlan, type SessionPlanDefaults } from "../../learn/sessions/SessionPlan";
import { useActiveSession } from "../../progress/useProgress";
import { useEnterRoom } from "./useRoom";

export default function JoinRoomForm({
  code,
  defaults,
  label = "Join room",
}: {
  code: string;
  defaults?: SessionPlanDefaults;
  label?: string;
}) {
  const active = useActiveSession();
  const plan = useSessionPlan(defaults);
  const join = useEnterRoom(code);

  if (active.data && active.data.roomCode !== code) {
    const other = active.data.roomCode;
    return (
      <div className="space-y-3">
        <p className="text-[13px] leading-snug text-fg-2">
          You already have a study session running. End it first, then come back to join.
        </p>
        <Link to={other ? `/rooms/${other}` : "/study"} className="btn btn-primary btn-lg w-full" style={{ minHeight: 44 }}>
          {other ? "Go to your other room" : "Go to your session"}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <SessionPlanFields plan={plan} />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          unlockAudio();
          join.mutate(plan.request());
        }}
        disabled={join.isPending || active.isLoading}
        className="btn btn-primary btn-lg w-full"
        style={{ minHeight: 48 }}
      >
        <Users size={16} />
        {join.isPending ? "Joining…" : label}
      </button>
    </div>
  );
}
