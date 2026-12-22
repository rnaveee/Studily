import { Download } from "../../../components/icons";
import type { ShareFormat } from "./FormatPicker";
import type { useSaveFile } from "./saveFile";

const TALL = { minHeight: 44 };

/** The Download (or, on iOS, "Save or copy") button for the chosen format, with the iOS hint under it. */
export default function SaveButton({
  saver,
  format,
  label,
  disabled,
  primary = false,
}: {
  saver: ReturnType<typeof useSaveFile>;
  format: ShareFormat;
  label: string;
  disabled: boolean;
  primary?: boolean;
}) {
  const { ready, savesFromSheet, save } = saver;
  return (
    <>
      <button
        type="button"
        onClick={save}
        disabled={disabled}
        className={`btn w-full ${primary ? "btn-primary" : "btn-ghost"}`}
        style={TALL}
      >
        <Download size={15} aria-hidden />
        {ready?.action === "save"
          ? "Ready. Tap to save or copy"
          : `${savesFromSheet ? "Save or copy" : "Download"} ${label.toLowerCase()}`}
      </button>
      {savesFromSheet && (
        <p className="text-[12px] leading-relaxed text-fg-2">
          In the menu that opens, {format === "photo" ? "Save Image" : "Save Video"} puts it in your camera roll and
          Copy puts it on your clipboard.
        </p>
      )}
    </>
  );
}

export function MakingStory({ fraction }: { fraction: number }) {
  const percent = Math.round(fraction * 100);
  return (
    <div className="rounded-xl bg-surface-hi px-4 py-3">
      <div className="mb-2 flex items-baseline justify-between text-[13px]">
        <span className="font-medium text-fg">Making your story video</span>
        <span className="tabular-nums text-fg-2">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Making your story video"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 overflow-hidden rounded-full bg-surface"
        style={{ boxShadow: "var(--control-inset)" }}
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-[12px] text-fg-2">Keep this page open until it's done.</p>
    </div>
  );
}
