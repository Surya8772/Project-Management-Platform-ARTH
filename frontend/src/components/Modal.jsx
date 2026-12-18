import { useEffect } from "react";
import { X } from "lucide-react";

export function Modal({ open, onClose, title, children, maxWidth = "max-w-lg" }) {
  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} rounded-2xl border border-[#111827]/10 bg-white p-6 shadow-[0_8px_24px_rgba(17,24,39,0.06)] arth-enter`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#111827]/8">
          <h2 className="text-base font-medium text-[#111827]">{title}</h2>
          <div className="flex items-center gap-2">
            <kbd className="hidden sm:inline-flex items-center rounded border border-[#111827]/12 bg-[#f5f7fa] px-1.5 py-0.5 font-mono text-xs text-[#6b7487]">
              Esc
            </kbd>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-[#6b7487] hover:bg-[#eceff4] hover:text-[#111827] transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}
