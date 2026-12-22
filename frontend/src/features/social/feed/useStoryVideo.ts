import { useEffect, useRef, useState } from "react";
import { isCancelledError, skipToken, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";

// A story video is several MB and slow to encode, so keep it while anything shows it and for
// five minutes after, long enough to reopen and share again without letting old ones pile up.
export const STORY_KEEP_MS = 5 * 60_000;

export type StoryVideo =
  | { status: "idle" }
  | { status: "making"; fraction: number }
  | { status: "ready"; video: Blob };

/**
 * Turns a clip into a vertical story video once per `key` and keeps it in the query cache, so making it
 * again (here or in another window for the same clip) reuses the finished video or joins the one in progress.
 * Unmounting while this instance is making it cancels the work, and nothing partial is kept.
 */
export function useStoryVideo(load: () => Promise<Blob>, key: QueryKey) {
  const qc = useQueryClient();
  // Only watches the cache, so the finished video isn't dropped while this is mounted. make() does the work.
  const cached = useQuery({ queryKey: key, queryFn: skipToken, staleTime: Infinity, gcTime: STORY_KEEP_MS });
  const [fraction, setFraction] = useState<number | null>(null);
  const started = useRef<QueryKey | null>(null);

  useEffect(
    () => () => {
      if (started.current) void qc.cancelQueries({ queryKey: started.current, exact: true });
    },
    [qc],
  );

  async function make(): Promise<Blob | null> {
    const done = qc.getQueryData<Blob>(key);
    if (done) return done;
    setFraction(0);
    try {
      // Joins a render already running for this key instead of starting a second one.
      return await qc.fetchQuery({
        queryKey: key,
        staleTime: Infinity,
        gcTime: STORY_KEEP_MS,
        retry: false,
        queryFn: async ({ signal }) => {
          // Only the instance that starts the render cancels it, so one that joined can't stop it for the other.
          started.current = key;
          const [clip, { renderStory }] = await Promise.all([load(), import("../recording/story")]);
          signal.throwIfAborted();
          return renderStory(clip, (next) => !signal.aborted && setFraction(next), signal);
        },
      });
    } catch (error) {
      if (isCancelledError(error)) return null;
      throw error;
    } finally {
      started.current = null;
      setFraction(null);
    }
  }

  const story: StoryVideo =
    fraction !== null
      ? { status: "making", fraction }
      : cached.data
        ? { status: "ready", video: cached.data as Blob }
        : { status: "idle" };

  return { story, make };
}
