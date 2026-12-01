import { PRIORITY_TEXT_COLOR, STATUS_DOT_COLOR } from "../utils/formatters";

export function StatusBadge({ status }) {
  const dotClass = STATUS_DOT_COLOR[status] || "bg-[#737373]";
  return (
    <span className="inline-flex items-center gap-2 rounded-md border border-[#171717]/8 bg-[#fafafa] px-2 py-1 text-xs font-medium text-[#171717]">
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      <span>{status}</span>
    </span>
  );
}

export function PriorityTag({ priority }) {
  const textClass = PRIORITY_TEXT_COLOR[priority] || "text-[#525252]";
  return (
    <span className={`font-mono text-xs font-medium tabular-nums ${textClass}`}>
      {priority}
    </span>
  );
}
