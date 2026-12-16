import { isIos, isStandalone } from "../../../lib/pwa";

export type Facing = "user" | "environment";
export type Lens = "normal" | "wide" | "fisheye";
export type CameraProblem = "denied" | "missing" | "busy" | "failed";

export interface CameraChoice {
  deviceId?: string | null;
  facing?: Facing | null;
}

export interface CameraOption {
  deviceId: string;
  label: string;
}

export type WideLens = { kind: "device"; deviceId: string } | { kind: "zoom"; zoom: number } | { kind: "effect" };

const NORMAL_SIZE = { width: 1280, height: 720 };
const PHOTO_SIZE = { width: 1920, height: 1080 };
const ULTRA = /ultra/i;

type ZoomCapabilities = MediaTrackCapabilities & { zoom?: { min: number; max: number } };

export function cameraSupported(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";
}

export function cameraProblem(error: unknown): CameraProblem {
  const name = error instanceof Error || error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return "failed";
}

function deniedText(): string {
  if (isIos()) {
    if (isStandalone()) {
      return "Camera access is blocked. In your device's Settings, open Safari, then Camera, and allow it. Then reopen Studily.";
    }
    if (/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent)) {
      return "Camera access is blocked. In your device's Settings, open this browser and turn on Camera, then reload the page.";
    }
    return "Camera access is blocked. Open the page menu in the address bar, choose Website Settings and allow Camera, then reload.";
  }
  if (isStandalone()) {
    return "Camera access is blocked. Allow Camera for Studily in the app menu or your device settings, then reopen it.";
  }
  return "Camera access is blocked. Select the icon next to the address bar, allow Camera, then reload the page.";
}

const PROBLEM_TEXT: Record<Exclude<CameraProblem, "denied">, string> = {
  missing: "We couldn't find a camera on this device.",
  busy: "Your camera is being used by another app. Close it there, then try again.",
  failed: "Your camera didn't start.",
};

export function problemText(problem: CameraProblem): string {
  return problem === "denied" ? deniedText() : PROBLEM_TEXT[problem];
}

export function waitingHint(): string {
  return isIos() || isStandalone()
    ? "Look for a message asking to use your camera, and allow it."
    : "Your browser may be asking in the address bar. Look for a camera icon there and allow it.";
}

export async function cameraPermission(): Promise<PermissionStatus | null> {
  try {
    return await navigator.permissions.query({ name: "camera" as PermissionName });
  } catch {
    return null;
  }
}

export function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((track) => track.stop());
}

export async function openCamera(choice: CameraChoice = {}, size: "clip" | "photo" = "clip"): Promise<MediaStream> {
  const { width, height } = size === "photo" ? PHOTO_SIZE : NORMAL_SIZE;
  const base: MediaTrackConstraints & { zoom?: boolean } = {
    width: { ideal: width },
    height: { ideal: height },
    frameRate: { ideal: 24, max: 30 },
  };
  if (/Android/i.test(navigator.userAgent)) base.zoom = true;
  const ask = (extra: MediaTrackConstraints) =>
    navigator.mediaDevices.getUserMedia({ audio: false, video: { ...base, ...extra } });

  if (choice.deviceId) {
    try {
      return await ask({ deviceId: { exact: choice.deviceId } });
    } catch (error) {
      if (cameraProblem(error) !== "missing") throw error;
    }
  }
  return ask({ facingMode: choice.facing ?? "user" });
}

function labelFacing(label: string): Facing | null {
  if (/front|user/i.test(label)) return "user";
  if (/back|rear|environment/i.test(label)) return "environment";
  return null;
}

function deviceFacing(device: MediaDeviceInfo): Facing | null {
  const info = device as MediaDeviceInfo & { getCapabilities?: () => MediaTrackCapabilities };
  const modes = info.getCapabilities?.().facingMode;
  const mode = Array.isArray(modes) ? modes[0] : undefined;
  return mode === "user" || mode === "environment" ? mode : labelFacing(device.label);
}

export function trackFacing(track: MediaStreamTrack): Facing | null {
  const mode = track.getSettings().facingMode;
  return mode === "user" || mode === "environment" ? mode : labelFacing(track.label);
}

function isUltraWide(device: MediaDeviceInfo): boolean {
  return ULTRA.test(device.label) && deviceFacing(device) !== null;
}

async function videoInputs(): Promise<MediaDeviceInfo[]> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((device) => device.kind === "videoinput" && device.deviceId);
  } catch {
    return [];
  }
}

export async function listCameras(): Promise<CameraOption[]> {
  const inputs = await videoInputs();
  const main = inputs.filter((device) => !isUltraWide(device));
  return (main.length > 0 ? main : inputs).map((device, i) => ({
    deviceId: device.deviceId,
    label: device.label || `Camera ${i + 1}`,
  }));
}

export async function findWideLens(track: MediaStreamTrack): Promise<WideLens> {
  const zoom = (track.getCapabilities?.() as ZoomCapabilities | undefined)?.zoom;
  if (zoom && zoom.min < 1) return { kind: "zoom", zoom: Math.max(zoom.min, 0.5) };
  const facing = trackFacing(track);
  const ultra = (await videoInputs()).find((device) => isUltraWide(device) && deviceFacing(device) === facing);
  return ultra ? { kind: "device", deviceId: ultra.deviceId } : { kind: "effect" };
}

export async function setZoom(track: MediaStreamTrack, zoom: number): Promise<void> {
  await track.applyConstraints({ advanced: [{ zoom } as MediaTrackConstraintSet] });
}
