import { useState } from "react";
import Modal, { useModalClose } from "../../../components/Modal";
import SegmentedToggle from "../../../components/SegmentedToggle";
import { useSetVisibility } from "./useFeed";
import { VISIBILITY_HINT, VISIBILITY_OPTIONS } from "./visibility";
import type { FeedPost } from "./types";

export default function VisibilityModal({ post, onClose }: { post: FeedPost; onClose: () => void }) {
  return (
    <Modal onClose={onClose} title="Who can see this post">
      <Choice post={post} />
    </Modal>
  );
}

function Choice({ post }: { post: FeedPost }) {
  const close = useModalClose();
  const save = useSetVisibility(post.id);
  const [choice, setChoice] = useState(post.visibility);
  const opensComments = choice === "PUBLIC" && post.visibility === "FRIENDS" && post.commentCount > 0;

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Who can see this post">
        <SegmentedToggle
          className="w-full"
          options={VISIBILITY_OPTIONS}
          value={choice}
          onChange={setChoice}
          disabled={save.isPending}
        />
      </div>
      <p className="text-[12.5px] text-fg-3" aria-live="polite">
        {VISIBILITY_HINT[choice]}
        {opensComments && " The comments already on it, and who wrote them, will be public too."}
      </p>
      <button
        type="button"
        onClick={() => save.mutate(choice, { onSuccess: close })}
        disabled={save.isPending || choice === post.visibility}
        className="btn btn-primary w-full"
        style={{ minHeight: 44 }}
      >
        {save.isPending ? "Saving" : "Save"}
      </button>
    </div>
  );
}
