import { useEffect, useRef, useState } from "react";
import { cameraPermission, waitingHint } from "./camera";

const HINT_AFTER_MS = 4000;

export function useCameraGranted(onGranted: () => void) {
  const callback = useRef(onGranted);
  callback.current = onGranted;

  useEffect(() => {
    let gone = false;
    let status: PermissionStatus | null = null;
    const onChange = () => {
      if (status?.state === "granted") callback.current();
    };
    void cameraPermission().then((found) => {
      if (gone || !found) return;
      status = found;
      status.addEventListener("change", onChange);
    });
    return () => {
      gone = true;
      status?.removeEventListener("change", onChange);
    };
  }, []);
}

export function WaitingForCamera() {
  const [hint, setHint] = useState(false);

  useEffect(() => {
    let gone = false;
    const id = window.setTimeout(async () => {
      const permission = await cameraPermission();
      if (!gone && permission?.state !== "granted") setHint(true);
    }, HINT_AFTER_MS);
    return () => {
      gone = true;
      window.clearTimeout(id);
    };
  }, []);

  return (
    <div role="status" className="max-w-xs px-6 text-center">
      <p className="text-[13px] text-white/80">Waiting for your camera…</p>
      {hint && <p className="mt-2 text-[12.5px] leading-relaxed text-white/80 animate-fade">{waitingHint()}</p>}
    </div>
  );
}
