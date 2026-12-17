import Avatar from "../../../components/Avatar";
import Modal from "../../../components/Modal";
import { useAuth } from "../../../lib/auth";
import { RARITY_COLOR, RARITY_LABEL } from "../../../lib/flairs";

export default function FlairPreview({ code, daysLeft, onClose }: { code: string; daysLeft: number; onClose: () => void }) {
  const { user } = useAuth();

  return (
    <Modal onClose={onClose} size="sm" label="On Air flair" dismissOnBackdrop>
      <div className="flex flex-col items-center px-1 pb-2 text-center">
        <div className="grid h-[232px] place-items-center text-[64px]">
          <Avatar
            name={user?.name}
            username={user?.username}
            avatarUrl={user?.avatarUrl}
            size={176}
            flair={{ code, imageUrl: null }}
          />
        </div>
        <h2 className="mt-2 text-[18px] font-semibold text-fg">On Air</h2>
        <p className="mt-0.5 text-[12.5px] font-semibold" style={{ color: RARITY_COLOR.LEGENDARY }}>
          {RARITY_LABEL.LEGENDARY} flair
        </p>
        <p className="mt-2 max-w-xs text-[13px] leading-snug text-fg-2">
          A ring for your profile picture that everyone can see. Post on {daysLeft} more {daysLeft === 1 ? "day" : "days"} to
          unlock it.
        </p>
      </div>
    </Modal>
  );
}
