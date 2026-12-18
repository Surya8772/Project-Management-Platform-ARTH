export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="rounded-xl border border-[#111827]/8 bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#111827]/8 bg-[#f5f7fa] text-[#6b7487]">
          <Icon size={18} strokeWidth={1.5} />
        </div>
      )}
      <h3 className="text-sm font-medium text-[#111827]">{title}</h3>
      {description && (
        <p className="mt-1 text-sm text-[#6b7487] max-w-md mx-auto">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
