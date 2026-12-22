import { useState, type FormEvent } from "react";
import { ArrowRight } from "../../../components/icons";
import { cleanRoomCode, ROOM_CODE_LENGTH, roomCodeFrom } from "./roomCode";

export default function RoomCodeForm({ onOpen }: { onOpen: (code: string) => void }) {
  const [value, setValue] = useState("");
  const ready = value.length === ROOM_CODE_LENGTH;

  function open(e: FormEvent) {
    e.preventDefault();
    if (ready) onOpen(value);
  }

  return (
    <form onSubmit={open} className="flex items-center gap-2">
      <input
        className="input min-w-0 flex-1 font-mono tracking-[0.12em]"
        value={value}
        onChange={(e) => setValue((roomCodeFrom(e.target.value) ?? cleanRoomCode(e.target.value)).slice(0, ROOM_CODE_LENGTH))}
        placeholder="Have a code?"
        aria-label="Room code"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="go"
        style={{ minHeight: 44 }}
      />
      <button type="submit" disabled={!ready} className="btn btn-ghost shrink-0" style={{ minHeight: 44 }}>
        Open room
        <ArrowRight size={14} />
      </button>
    </form>
  );
}
