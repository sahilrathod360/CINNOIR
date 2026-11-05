export default function DiscoverLoading() {
  return (
    <div className="w-full min-h-screen py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 relative z-1 animate-pulse">
      {/* Header Skeleton */}
      <div className="space-y-3">
        <div className="h-4 w-32 rounded-full bg-[#C5A46D]/20" />
        <div className="h-10 w-72 rounded-xl bg-white/10" />
        <div className="h-4 w-96 max-w-full rounded bg-white/5" />
      </div>

      {/* Filter / Preset Chips Skeleton */}
      <div className="flex gap-2.5 overflow-x-auto pb-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className={`h-10 rounded-xl shrink-0 ${
              i === 0 ? "w-28 bg-[#C5A46D]/20 border border-[#C5A46D]/30" : "w-32 bg-[#17171B] border border-white/5"
            }`}
          />
        ))}
      </div>

      {/* Media Grid Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="aspect-[2/3] rounded-xl bg-[#17171B] border border-white/5 overflow-hidden" />
        ))}
      </div>
    </div>
  );
}
