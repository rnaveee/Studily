import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CameraOff, Video } from "../../../components/icons";
import SegmentedToggle from "../../../components/SegmentedToggle";
import CameraPreview from "./CameraPreview";
import {
  cameraProblem,
  findWideLens,
  listCameras,
  openCamera,
  problemText,
  setZoom,
  stopStream,
  trackFacing,
  type CameraChoice,
  type CameraOption,
  type Facing,
  type Lens,
  type WideLens,
} from "./camera";
import { useCameraGranted, WaitingForCamera } from "./permission";
import { checkStorage, discardPrepared, prepareCamera } from "./recorder";

export interface RecordPromptProps {
  onSkip: () => void;
  onReady: () => void;
}

interface LiveCamera {
  stream: MediaStream;
  deviceId: string | null;
  facing: Facing | null;
}

const GRANT_GRACE_MS = 1500;
const STORAGE_PROBLEM = "This browser isn't letting Studily save a recording on this device.";

export default function RecordPrompt({ onSkip, onReady }: RecordPromptProps) {
  const [setup, setSetup] = useState(false);
  const [leaving, setLeaving] = useState(false);

  function skip() {
    setLeaving(true);
    discardPrepared();
    onSkip();
  }

  if (setup) {
    return (
      <CameraSetup
        leaving={leaving}
        onSkip={skip}
        onReady={() => {
          setLeaving(true);
          onReady();
        }}
      />
    );
  }

  return (
    <>
      <div className="flex flex-col items-center gap-3 px-2 py-4 text-center">
        <span
          className="grid h-14 w-14 place-items-center rounded-full text-accent"
          style={{ background: "color-mix(in srgb, var(--accent) 12%, transparent)" }}
        >
          <Video size={24} aria-hidden />
        </span>
        <h3 className="text-[17px] font-semibold text-fg">Record this session?</h3>
        <p className="max-w-xs text-[13px] leading-relaxed text-fg-2">
          Your camera takes pictures while you study and turns them into a short timelapse at the end. No sound is
          recorded, and it stays on this device until you share it.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <button
          type="button"
          onClick={() => setSetup(true)}
          disabled={leaving}
          className="btn btn-primary btn-lg sm:flex-1"
          style={{ minHeight: 44 }}
        >
          Set up camera
        </button>
        <button
          type="button"
          onClick={skip}
          disabled={leaving}
          className="btn btn-ghost btn-lg sm:flex-1"
          style={{ minHeight: 44 }}
        >
          {leaving ? "Starting…" : "Start without recording"}
        </button>
      </div>
    </>
  );
}

function CameraSetup({ leaving, onSkip, onReady }: { leaving: boolean; onSkip: () => void; onReady: () => void }) {
  const [camera, setCamera] = useState<LiveCamera | null>(null);
  const [cameras, setCameras] = useState<CameraOption[]>([]);
  const [wide, setWide] = useState<WideLens>({ kind: "effect" });
  const [lens, setLens] = useState<Lens>("normal");
  const [problem, setProblem] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(true);
  const run = useRef(0);
  const handedOver = useRef(false);
  const waiting = useRef(true);
  waiting.current = busy && !camera && !leaving;
  const normalId = useRef<string | null>(null);
  const selectId = useId();

  const open = useCallback(async (choice: CameraChoice, nextLens: Lens) => {
    const turn = ++run.current;
    setBusy(true);
    setProblem(null);
    setBlocked(false);
    discardPrepared();
    setCamera(null);
    try {
      await checkStorage().catch(() => {
        throw new Error(STORAGE_PROBLEM);
      });
      if (turn !== run.current) return;
      const stream = await openCamera(choice);
      if (turn !== run.current) {
        stopStream(stream);
        return;
      }
      const track = stream.getVideoTracks()[0];
      const live = {
        stream,
        deviceId: track.getSettings().deviceId ?? choice.deviceId ?? null,
        facing: trackFacing(track),
      };
      prepareCamera({ ...live, lens: nextLens });
      track.addEventListener("ended", () => {
        if (turn !== run.current || handedOver.current) return;
        discardPrepared();
        setCamera(null);
        setProblem("Your camera turned off.");
      });
      setCamera(live);
      setLens(nextLens);
      const [options, found] = await Promise.all([listCameras(), findWideLens(track)]);
      if (turn !== run.current) return;
      setCameras(options);
      if (nextLens !== "wide") {
        normalId.current = live.deviceId;
        setWide(found);
      }
    } catch (error) {
      if (turn !== run.current) return;
      discardPrepared();
      setCamera(null);
      setBlocked(cameraProblem(error) === "denied");
      const storage = error instanceof Error && error.message === STORAGE_PROBLEM;
      setProblem(storage ? STORAGE_PROBLEM : problemText(cameraProblem(error)));
    } finally {
      if (turn === run.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    void open({}, "normal");
    return () => {
      run.current++;
      if (!handedOver.current) discardPrepared();
    };
  }, [open]);

  useCameraGranted(() => {
    if (leaving || handedOver.current) return;
    if (blocked) {
      void open({}, "normal");
      return;
    }
    const turn = run.current;
    window.setTimeout(() => {
      if (turn === run.current && waiting.current) void open({}, "normal");
    }, GRANT_GRACE_MS);
  });

  async function pickLens(next: Lens) {
    if (!camera || next === lens) return;
    const track = camera.stream.getVideoTracks()[0];
    if (next === "wide" && wide.kind === "device") return open({ deviceId: wide.deviceId }, "wide");
    if (next === "normal" && lens === "wide" && wide.kind === "device") {
      return open({ deviceId: normalId.current }, "normal");
    }
    try {
      if (wide.kind === "zoom") await setZoom(track, next === "wide" ? wide.zoom : 1);
      setLens(next);
      prepareCamera({ ...camera, lens: next });
    } catch {
      setWide({ kind: "effect" });
    }
  }

  const other: Lens = wide.kind === "effect" ? "fisheye" : "wide";

  return (
    <>
      {problem ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl bg-surface-hi px-5 py-8 text-center">
          <CameraOff size={26} className="text-fg-3" aria-hidden />
          <p className="max-w-xs text-[13px] leading-relaxed text-fg-2">{problem}</p>
          <button
            type="button"
            onClick={() => open({}, "normal")}
            disabled={leaving}
            className="btn btn-ghost"
            style={{ minHeight: 44 }}
          >
            Try again
          </button>
        </div>
      ) : (
        <div
          className="relative grid h-[min(46vh,320px)] place-items-center overflow-hidden rounded-xl bg-black"
          aria-busy={busy}
        >
          {camera ? (
            <CameraPreview stream={camera.stream} lens={lens} label="Camera preview" />
          ) : (
            <WaitingForCamera />
          )}
        </div>
      )}

      {camera && (
        <div className="space-y-3">
          {cameras.length > 1 && (
            <div>
              <label htmlFor={selectId} className="mb-1.5 block text-[12.5px] font-medium text-fg-2">
                Camera
              </label>
              <select
                id={selectId}
                className="input"
                style={{ minHeight: 44 }}
                value={(lens === "wide" && wide.kind === "device" ? normalId.current : camera.deviceId) ?? ""}
                onChange={(e) => open({ deviceId: e.target.value }, "normal")}
              >
                {cameras.map((option) => (
                  <option key={option.deviceId} value={option.deviceId}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <SegmentedToggle<Lens>
              options={[
                { value: "normal", label: <span className="block py-1">1x</span> },
                { value: other, label: <span className="block py-1">{other === "wide" ? "0.5x" : "Fisheye effect"}</span> },
              ]}
              value={lens}
              onChange={pickLens}
              disabled={busy || leaving}
              className="w-full"
            />
            {other === "fisheye" && (
              <p className="mt-1.5 text-[11.5px] text-fg-3">
                This camera has no 0.5x lens, so fisheye is an effect added to the picture.
              </p>
            )}
          </div>
        </div>
      )}

      <p className="text-[12px] leading-snug text-fg-2">
        No sound is recorded. By recording you accept our{" "}
        <Link
          to="/terms#recording"
          target="_blank"
          rel="noopener"
          className="font-medium text-accent transition-colors hover:text-accent-2"
        >
          Terms
        </Link>
        : you're responsible for who and where you record.
      </p>

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        {!problem && (
          <button
            type="button"
            onClick={() => {
              handedOver.current = true;
              onReady();
            }}
            disabled={!camera || busy || leaving}
            className="btn btn-primary btn-lg sm:flex-1"
            style={{ minHeight: 44 }}
          >
            {leaving ? "Starting…" : "Start recording"}
          </button>
        )}
        <button
          type="button"
          onClick={onSkip}
          disabled={leaving}
          className={`btn btn-lg sm:flex-1 ${problem ? "btn-primary" : "btn-ghost"}`}
          style={{ minHeight: 44 }}
        >
          Start without recording
        </button>
      </div>
    </>
  );
}
