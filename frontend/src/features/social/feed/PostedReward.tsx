import { Zap } from "../../../components/icons";
import Avatar from "../../../components/Avatar";
import { useAuth } from "../../../lib/auth";
import { flairRef } from "../../../lib/flairs";
import { useEquipFlair } from "../../progress/useProgress";
import type { PostReward } from "../../../types";

export default function PostedReward({ reward }: { reward: PostReward }) {
  const { user } = useAuth();
  const equip = useEquipFlair();
  const flair = reward.delta.newFlairs[0];

  return (
    <div className="rounded-lg bg-surface-hi px-3 py-2.5 text-[13px] text-fg">
      <p className="flex items-center gap-2">
        <Zap size={15} className="shrink-0 text-accent" fill="currentColor" aria-hidden />
        <span className="min-w-0 flex-1">{reward.day === 1 ? "Your first day posting" : `${reward.day} days posted`}</span>
        {reward.xp > 0 && <span className="shrink-0 font-semibold tabular-nums">+{reward.xp} XP</span>}
      </p>
      {flair && (
        <div className="mt-3 flex items-center gap-3">
          <Avatar name={user?.name} username={user?.username} avatarUrl={user?.avatarUrl} size={56} flair={flairRef(flair)} />
          <span className="min-w-0 flex-1 font-medium">You unlocked the {flair.title} flair</span>
          <button
            type="button"
            onClick={() => equip.mutate(flair.code)}
            disabled={equip.isPending || equip.isSuccess}
            className="btn btn-ghost shrink-0"
            style={{ minHeight: 44 }}
          >
            {equip.isSuccess ? "Wearing it" : "Wear it"}
          </button>
        </div>
      )}
    </div>
  );
}
