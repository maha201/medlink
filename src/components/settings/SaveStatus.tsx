import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/apiJson";
import { saveSettingsSection, type SettingsSection } from "./settingsApi";

/** Saves one settings section and tracks saving / saved / error feedback. */
export function useSettingsSave<T>(
  section: SettingsSection,
  successMessage: string,
  onSaved: (data: T) => void,
) {
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const save = useCallback(
    async (payload: T) => {
      setState({ kind: "saving" });
      try {
        const data = await saveSettingsSection<T>(section, payload);
        onSaved(data);
        setState({ kind: "saved", message: successMessage });
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setState({ kind: "idle" }), 3000);
      } catch (err) {
        setState({
          kind: "error",
          message: err instanceof ApiError ? err.detail : "Failed to save settings.",
        });
      }
    },
    [section, successMessage, onSaved],
  );

  return { state, save };
}

export type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; message: string }
  | { kind: "error"; message: string };

/** Save feedback + submit button shared by the settings tabs. */
export default function SaveStatus({
  state,
  label,
  onSave,
  type = "button",
}: {
  state: SaveState;
  label: string;
  onSave?: () => void;
  type?: "button" | "submit";
}) {
  const saving = state.kind === "saving";

  return (
    <div className="flex items-center justify-between gap-4 pt-2">
      {state.kind === "saved" ? (
        <span className="text-xs font-bold text-emerald-600 flex items-center gap-1.5">
          <CheckCircle2 size={16} /> {state.message}
        </span>
      ) : state.kind === "error" ? (
        <span className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
          <AlertCircle size={16} /> {state.message}
        </span>
      ) : (
        <span />
      )}
      <button
        type={type}
        onClick={type === "button" ? onSave : undefined}
        disabled={saving}
        className="px-6 py-2.5 bg-[#3a9898] hover:bg-[#2b6e6e] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 shrink-0"
      >
        {saving && <Loader2 size={14} className="animate-spin" />}
        {saving ? "Saving..." : label}
      </button>
    </div>
  );
}
