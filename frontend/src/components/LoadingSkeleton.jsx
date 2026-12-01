export function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-14 rounded-xl border border-[#171717]/8 bg-white p-4 flex items-center justify-between"
        >
          <div className="h-3.5 w-48 rounded bg-[#f4f4f5]" />
          <div className="h-3.5 w-20 rounded bg-[#f4f4f5]" />
        </div>
      ))}
    </div>
  );
}
