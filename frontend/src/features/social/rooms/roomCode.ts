export const ROOM_CODE_LENGTH = 8;

export function cleanRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function roomCodeFrom(text: string): string | null {
  const match = text.trim().match(/(?:^|\/rooms\/)([A-Za-z0-9]{8})(?:[/?#]|$)/);
  return match ? match[1].toUpperCase() : null;
}

export function roomLink(code: string): string {
  return `${window.location.origin}/rooms/${code}`;
}
