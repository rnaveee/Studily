import { useEffect, useRef, useState } from "react";

export type StoryVideo =
  | { status: "idle" }
  | { status: "making"; fraction: number }
  | { status: "ready"; video: Blob };

export function useStoryVideo(load: () => Promise<Blob>) {
  const [story, setStory] = useState<StoryVideo>({ status: "idle" });
  const work = useRef<AbortController | null>(null);

  useEffect(() => () => work.current?.abort(), []);

  async function make(): Promise<Blob | null> {
    if (story.status === "ready") return story.video;
    const control = new AbortController();
    work.current?.abort();
    work.current = control;
    setStory({ status: "making", fraction: 0 });
    try {
      const [clip, { renderStory }] = await Promise.all([load(), import("../recording/story")]);
      control.signal.throwIfAborted();
      const video = await renderStory(
        clip,
        (fraction) => {
          if (!control.signal.aborted) setStory({ status: "making", fraction });
        },
        control.signal,
      );
      if (control.signal.aborted) return null;
      setStory({ status: "ready", video });
      return video;
    } catch (error) {
      if (control.signal.aborted) return null;
      setStory({ status: "idle" });
      throw error;
    }
  }

  return { story, make };
}
