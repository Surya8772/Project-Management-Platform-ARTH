import { PRIORITY_TEXT_COLOR, STATUS_DOT_COLOR } from "../utils/formatters";

export function StatusBadge({ status }) {
  const dotClass = STATUS_DOT_COLOR[status] || "bg-[#6b7487]";
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border border-[#111827]/8 bg-[#f5f7fa] px-2 py-1 text-xs font-medium text-[#111827]">
      <span className={`h-1.5 w-1.5 rounded-sm ${dotClass}`} />
      <span>{status}</span>
    </span>
  );
}

export function PriorityTag({ priority }) {
  const textClass = PRIORITY_TEXT_COLOR[priority] || "text-[#4b5565]";
  return (
    <span className={`font-mono text-xs font-medium tabular-nums ${textClass}`}>
      {priority}
    </span>
  );
}
