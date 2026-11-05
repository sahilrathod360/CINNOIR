export default function NoirTrackerLoading() {
  return (
    <div className="w-full min-h-screen py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 relative z-1 animate-pulse">
      {/* Header & Controls Skeleton */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-2">
          <div className="h-4 w-28 rounded-full bg-[#C5A46D]/20" />
          <div className="h-10 w-64 rounded-xl bg-white/10" />
        </div>
        <div className="h-11 w-40 rounded-xl bg-white/10" />
      </div>

      {/* Tabs Skeleton */}
      <div className="flex gap-2 border-b border-white/8 pb-4">
        <div className="h-10 w-32 rounded-xl bg-[#C5A46D]/20 border border-[#C5A46D]/30" />
        <div className="h-10 w-32 rounded-xl bg-[#17171B] border border-white/5" />
      </div>

      {/* Tracker Cards Skeleton */}
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-[#17171B] border border-white/8" />
        ))}
      </div>
    </div>
  );
}
