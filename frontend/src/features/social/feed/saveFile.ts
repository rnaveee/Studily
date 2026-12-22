import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { isTouch } from "../../../lib/isTouch";
import { isIos } from "../../../lib/pwa";
import { downloadImage } from "../../../lib/shareImage";
import { toast } from "../../../lib/toast";
import type { ShareFormat } from "./FormatPicker";

const EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "image/jpeg": "jpg",
  "image/png": "png",
};
const IOS_PHOTOS_TYPES = ["video/mp4", "image/jpeg", "image/png"];

export type SheetAction = "send" | "save";

// One File per blob, shared by Download, Share and Save. Weak, so it goes when the blob does.
const files = new WeakMap<Blob, File>();

/** The File to download or share for a blob: `studily-<format>-<day the session started>.<ext>`. */
export function shareFile(blob: Blob, format: ShareFormat, startedAt: string | number): File {
  const started = new Date(startedAt);
  const day = (Number.isNaN(started.getTime()) ? new Date() : started).toLocaleDateString("en-CA");
  const name = `studily-${format}-${day}.${EXTENSIONS[blob.type] ?? (format === "photo" ? "jpg" : "mp4")}`;
  let file = files.get(blob);
  if (file?.name !== name) {
    file = new File([blob], name, { type: blob.type });
    files.set(blob, file);
  }
  return file;
}

function canSendFiles(): boolean {
  if (typeof navigator.share !== "function") return false;
  return navigator.canShare?.({ files: [new File(["0"], "clip.mp4", { type: "video/mp4" })] }) === true;
}

/**
 * Download, or on iOS save through the share sheet, the chosen format. When getting the file takes long
 * enough (a story render) that the browser refuses the sheet, `ready` holds it for the next tap.
 */
export function useSaveFile({
  chosenFile,
  format,
  onSaved,
}: {
  chosenFile: () => Promise<File | null>;
  format: ShareFormat;
  onSaved?: () => void;
}) {
  const [sendsFiles, setSendsFiles] = useState(false);
  const [savesFromSheet, setSavesFromSheet] = useState(false);
  const [ready, setReady] = useState<{ file: File; action: SheetAction } | null>(null);
  useEffect(() => {
    const files = canSendFiles();
    setSendsFiles(files);
    setSavesFromSheet(files && isIos());
  }, []);

  async function openSheet(file: File, action: SheetAction) {
    if (!navigator.canShare({ files: [file] })) {
      toast.error("This device can't send that file to other apps. Try downloading it.");
      return;
    }
    try {
      await navigator.share({ files: [file] });
      setReady(null);
      onSaved?.();
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError") setReady({ file, action });
      else if (name !== "AbortError") toast.error("Sharing didn't work. Try downloading instead.");
    }
  }

  const download = useMutation({
    mutationFn: async () => {
      const file = await chosenFile();
      if (!file) return;
      if (savesFromSheet && IOS_PHOTOS_TYPES.includes(file.type)) {
        // Not awaited: iOS can leave share() pending after "Save Video", which would keep the buttons disabled.
        void openSheet(file, "save");
        return;
      }
      downloadImage(file, file.name);
      onSaved?.();
      toast.success(isTouch && !isIos() ? "Downloaded. Find it in your gallery under Downloads." : "Saved to your downloads");
    },
    onError: () =>
      toast.error(format === "story" ? "Couldn't make the story video. Try the original instead." : "Couldn't download that. Try again."),
  });

  // Set on the tap itself, before React re-renders the buttons as disabled, so a double tap can't start two jobs.
  const starting = useRef(false);
  function once(run: () => Promise<unknown>) {
    if (starting.current) return;
    starting.current = true;
    void run()
      .catch(() => {})
      .finally(() => (starting.current = false));
  }

  function save() {
    if (ready?.action === "save") void openSheet(ready.file, "save");
    else once(() => download.mutateAsync());
  }

  return { sendsFiles, savesFromSheet, ready, setReady, openSheet, once, save, saving: download.isPending };
}
