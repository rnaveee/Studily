const KEY = "studily.next";
const UNTIL_KEY = "studily.next.until";
const ROOM_KEY = "studily.next.room";
const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const ROOM_PATH = /^\/rooms\/[A-Za-z0-9-]+\/?$/;

function isSafe(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\");
}

export function rememberNext(path: string) {
  if (!isSafe(path)) return;
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
  }
}

export function peekNext(): string | null {
  try {
    const path = sessionStorage.getItem(KEY);
    if (!path || !isSafe(path)) return null;
    if (ROOM_PATH.test(path) && !(Number(sessionStorage.getItem(UNTIL_KEY)) > Date.now())) return null;
    return path;
  } catch {
    return null;
  }
}

export function takeNext(): string | null {
  const path = peekNext();
  try {
    sessionStorage.removeItem(KEY);
    sessionStorage.removeItem(UNTIL_KEY);
  } catch {
  }
  return path;
}

export function rememberRoom(path: string, userId?: number) {
  if (!ROOM_PATH.test(path)) return;
  const until = Date.now() + ROOM_TTL_MS;
  rememberNext(path);
  try {
    sessionStorage.setItem(UNTIL_KEY, String(until));
    if (userId !== undefined) localStorage.setItem(ROOM_KEY, JSON.stringify({ path, until, userId }));
  } catch {
  }
}

export function keepRoomFor(userId: number) {
  const path = peekNext();
  if (path) rememberRoom(path, userId);
}

export function roomFor(userId: number): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(ROOM_KEY) ?? "null");
    return saved?.userId === userId && saved.until > Date.now() && ROOM_PATH.test(saved.path) ? saved.path : null;
  } catch {
    return null;
  }
}

export function forgetRoom() {
  try {
    localStorage.removeItem(ROOM_KEY);
    if (ROOM_PATH.test(sessionStorage.getItem(KEY) ?? "")) takeNext();
  } catch {
  }
}
