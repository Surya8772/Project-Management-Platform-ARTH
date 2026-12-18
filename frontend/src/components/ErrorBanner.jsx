import { AlertCircle } from "lucide-react";

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-lg border border-[#dc2626]/20 bg-[#dc2626]/5 px-4 py-3 text-sm text-[#dc2626]"
    >
      <div className="flex items-start gap-2">
        <AlertCircle size={16} strokeWidth={1.5} className="mt-1 shrink-0" />
        <p className="leading-5">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-[#dc2626] hover:underline shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]/40"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
