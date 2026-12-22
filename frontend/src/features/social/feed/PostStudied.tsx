import { Clock } from "../../../components/icons";
import { formatMinutes } from "../../learn/sessions/sessionFormat";
import { slidesOf } from "./PostMedia";
import type { FeedPost } from "./types";

export default function PostStudied({ post, slide }: { post: FeedPost; slide: number }) {
  const slides = slidesOf(post);
  return (
    <span className="flex items-center gap-1.5 px-3 pt-3 text-[13px] font-medium text-fg-2">
      <Clock size={14} className="text-accent" aria-hidden />
      Studied {formatMinutes(post.studiedMinutes)}
      {slides.length > 1 && (
        <span aria-hidden className="ml-auto flex gap-1.5">
          {slides.map((kind, i) => (
            <span
              key={kind}
              className={`h-1.5 w-1.5 rounded-full transition-colors ${i === slide ? "bg-accent" : "bg-fg-3/40"}`}
            />
          ))}
        </span>
      )}
    </span>
  );
}
