export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="rounded-xl border border-[#171717]/8 bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#171717]/8 bg-[#fafafa] text-[#737373]">
          <Icon size={18} strokeWidth={1.5} />
        </div>
      )}
      <h3 className="text-sm font-medium text-[#171717]">{title}</h3>
      {description && (
        <p className="mt-1 text-sm text-[#737373] max-w-md mx-auto">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
