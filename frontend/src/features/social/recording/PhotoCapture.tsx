import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, RefreshCw, X } from "../../../components/icons";
import { downscalePhoto, isImageFile } from "../../studilybot/photo";
import CameraPreview from "./CameraPreview";
import {
  cameraProblem,
  cameraSupported,
  listCameras,
  openCamera,
  problemText,
  stopStream,
  trackFacing,
  type CameraChoice,
  type CameraProblem,
} from "./camera";
import { FramePainter, toJpeg } from "./frame";
import { useCameraGranted, WaitingForCamera } from "./permission";

type CloseReason = CameraProblem | "stopped" | "photo";

const PHOTO_LIMIT = { short: 1200, long: 1600 };
const PHOTO_QUALITY = 0.88;

function closeText(reason: CloseReason): string {
  if (reason === "stopped") return "Your camera turned off.";
  if (reason === "photo") return "We couldn't take that photo. Try again.";
  return problemText(reason);
}

export default function PhotoCapture({ onPhoto }: { onPhoto: (photo: Blob) => void }) {
  const [shooting, setShooting] = useState(false);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useCameraGranted(() => {
    if (!blocked) return;
    setBlocked(false);
    setProblem(null);
    setShooting(true);
  });

  async function pickFile(file: File | undefined) {
    if (!file) return;
    setBlocked(false);
    setProblem(null);
    if (!isImageFile(file)) {
      setProblem("That file isn't a picture.");
      return;
    }
    setReading(true);
    try {
      onPhoto(await downscalePhoto(file));
    } catch {
      setProblem("We couldn't open that picture. Try a JPEG or PNG.");
    } finally {
      setReading(false);
    }
  }

  if (shooting) {
    return (
      <PhotoBooth
        onPhoto={(photo) => {
          setShooting(false);
          onPhoto(photo);
        }}
        onClose={(reason) => {
          setShooting(false);
          setBlocked(reason === "denied");
          setProblem(reason ? closeText(reason) : null);
        }}
      />
    );
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {cameraSupported() && (
          <button
            type="button"
            onClick={() => {
              setBlocked(false);
              setProblem(null);
              setShooting(true);
            }}
            disabled={reading}
            className="btn btn-ghost"
            style={{ minHeight: 44 }}
          >
            <Camera size={15} aria-hidden />
            Take a photo
          </button>
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={reading}
          className="btn btn-ghost"
          style={{ minHeight: 44 }}
        >
          <ImagePlus size={15} aria-hidden />
          {reading ? "Opening…" : "Choose a file"}
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label="Choose a photo"
        className="hidden"
        onChange={(e) => {
          void pickFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {problem && (
        <p role="alert" className="mt-2 text-[12px] text-red">
          {problem}
        </p>
      )}
    </div>
  );
}

function PhotoBooth({ onPhoto, onClose }: { onPhoto: (photo: Blob) => void; onClose: (reason?: CloseReason) => void }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [canFlip, setCanFlip] = useState(false);
  const [busy, setBusy] = useState(true);
  const run = useRef(0);
  const live = useRef<MediaStream | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  const release = useCallback(() => {
    stopStream(live.current);
    live.current = null;
  }, []);

  const open = useCallback(
    async (choice: CameraChoice) => {
      const turn = ++run.current;
      setBusy(true);
      release();
      setStream(null);
      try {
        const next = await openCamera(choice, "photo");
        if (turn !== run.current) {
          stopStream(next);
          return;
        }
        live.current = next;
        next.getVideoTracks()[0].addEventListener("ended", () => {
          if (live.current === next) close.current("stopped");
        });
        setStream(next);
        setBusy(false);
        const cameras = await listCameras();
        if (turn === run.current) setCanFlip(cameras.length > 1);
      } catch (error) {
        if (turn === run.current) close.current(cameraProblem(error));
      }
    },
    [release],
  );

  useEffect(() => {
    void open({});
    const onHidden = () => {
      if (document.hidden) close.current();
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      run.current++;
      release();
    };
  }, [open, release]);

  async function flip() {
    const track = stream?.getVideoTracks()[0];
    if (!track) return;
    const facing = trackFacing(track);
    if (facing) return open({ facing: facing === "user" ? "environment" : "user" });
    const cameras = await listCameras();
    const at = cameras.findIndex((camera) => camera.deviceId === track.getSettings().deviceId);
    return open({ deviceId: cameras[(at + 1) % cameras.length]?.deviceId });
  }

  async function shoot() {
    const video = boxRef.current?.querySelector("video");
    if (!video || video.videoWidth < 2) return;
    setBusy(true);
    try {
      const painter = new FramePainter("normal", undefined, PHOTO_LIMIT);
      painter.paint(video, video.videoWidth, video.videoHeight);
      onPhoto(await toJpeg(painter.canvas, PHOTO_QUALITY));
    } catch {
      close.current("photo");
    }
  }

  return (
    <div
      ref={boxRef}
      className="relative grid h-[min(46vh,320px)] place-items-center overflow-hidden rounded-xl bg-black"
      aria-busy={busy}
    >
      {stream ? (
        <CameraPreview stream={stream} lens="normal" label="Photo preview" />
      ) : (
        <WaitingForCamera />
      )}
      <button
        type="button"
        onClick={() => onClose()}
        aria-label="Close camera"
        className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full text-white"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-black/60">
          <X size={16} aria-hidden />
        </span>
      </button>
      <button
        type="button"
        onClick={() => void shoot()}
        disabled={busy}
        aria-label="Take photo"
        className="absolute bottom-3 left-1/2 grid h-14 w-14 -translate-x-1/2 place-items-center rounded-full border-4 border-white bg-black/30 disabled:opacity-50"
      >
        <span className="h-9 w-9 rounded-full bg-white" />
      </button>
      {canFlip && (
        <button
          type="button"
          onClick={() => void flip()}
          disabled={busy}
          aria-label="Switch camera"
          className="absolute bottom-4 right-3 grid h-11 w-11 place-items-center rounded-full bg-black/60 text-white disabled:opacity-50"
        >
          <RefreshCw size={17} aria-hidden />
        </button>
      )}
    </div>
  );
}
