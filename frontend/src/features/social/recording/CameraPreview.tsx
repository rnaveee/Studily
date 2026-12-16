import { useEffect, useRef } from "react";
import { trackFacing, type Lens } from "./camera";
import { FramePainter } from "./frame";

const PREVIEW_SIZE = { short: 270, long: 480 };
const PREVIEW_MS = 60;

export default function CameraPreview({
  stream,
  lens,
  label,
  badge = true,
}: {
  stream: MediaStream;
  lens: Lens;
  label: string;
  badge?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bent = lens === "fisheye";
  const track = stream.getVideoTracks()[0];
  const mirrored = !track || trackFacing(track) !== "environment";

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.srcObject = stream;
    video.play().catch(() => {});
    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!bent || !video || !canvas) return;
    const painter = new FramePainter("fisheye", canvas, PREVIEW_SIZE);
    const id = window.setInterval(() => {
      if (document.hidden || video.readyState < 2 || video.videoWidth < 2) return;
      painter.paint(video, video.videoWidth, video.videoHeight);
    }, PREVIEW_MS);
    return () => window.clearInterval(id);
  }, [bent, stream]);

  const flip = mirrored ? "scaleX(-1)" : undefined;

  return (
    <>
      <video
        ref={videoRef}
        playsInline
        muted
        aria-label={label}
        className={`absolute inset-0 h-full w-full object-contain ${bent ? "opacity-0" : ""}`}
        style={{ transform: flip }}
      />
      {bent && (
        <canvas
          ref={canvasRef}
          aria-hidden
          className="absolute inset-0 h-full w-full object-contain"
          style={{ transform: flip }}
        />
      )}
      {badge && (
        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11.5px] font-semibold text-white">
          <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: "var(--red-vivid)" }} />
          Camera on
        </span>
      )}
    </>
  );
}
