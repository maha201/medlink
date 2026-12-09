import { AlertTriangle, Loader2 } from "lucide-react";

interface Props {
  isOpen: boolean;
  title?: string;
  description: React.ReactNode;
  isDeleting?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteConfirmModal({
  isOpen,
  title = "Delete Record?",
  description,
  isDeleting = false,
  onConfirm,
  onCancel,
}: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-[420px] rounded-[20px] shadow-2xl flex flex-col border border-[#e2e8ed] overflow-hidden">
        <div className="p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
            <AlertTriangle size={22} />
          </div>
          <h3 className="text-base font-bold text-[#1a2632]">{title}</h3>
          <p className="text-xs text-[#8b9bae] leading-relaxed">{description}</p>
        </div>
        <div className="px-6 py-4 border-t border-[#f0f4f5] bg-[#f8fafb] flex items-center gap-3">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="w-full py-2.5 bg-white border border-[#dde5e7] hover:bg-[#f0f4f5] text-[#5a6a76] text-xs font-bold rounded-xl transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm shadow-rose-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isDeleting && <Loader2 size={14} className="animate-spin" />}
            Yes, Delete
          </button>
        </div>
      </div>
    </div>
  );
}
