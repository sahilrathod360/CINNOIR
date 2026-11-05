export default function ProfileLoading() {
  return (
    <div className="w-full min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 relative z-1 animate-pulse">
      {/* 1. Hero Profile Card Skeleton */}
      <div className="p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-[#17171B] via-[#141418] to-[#09090B] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {/* Avatar skeleton */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#222228] border-2 border-[#C5A46D]/30 shrink-0" />
            <div className="space-y-2">
              <div className="h-8 w-48 rounded-lg bg-white/10" />
              <div className="h-4 w-32 rounded bg-[#C5A46D]/20" />
              <div className="h-4 w-64 rounded bg-white/5" />
            </div>
          </div>
          <div className="flex gap-3">
            <div className="h-10 w-28 rounded-xl bg-white/10" />
            <div className="h-10 w-10 rounded-xl bg-white/10" />
          </div>
        </div>

        {/* Quick stats pills */}
        <div className="mt-8 pt-6 border-t border-white/8 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="h-14 rounded-xl bg-white/5" />
          <div className="h-14 rounded-xl bg-white/5" />
          <div className="h-14 rounded-xl bg-white/5" />
          <div className="h-14 rounded-xl bg-white/5" />
        </div>
      </div>

      {/* 2. Navigation Tabs Bar Skeleton */}
      <div className="flex gap-2 border-b border-white/8 pb-4">
        <div className="h-10 w-28 rounded-xl bg-[#C5A46D]/20 border border-[#C5A46D]/40" />
        <div className="h-10 w-28 rounded-xl bg-[#17171B] border border-white/8" />
        <div className="h-10 w-28 rounded-xl bg-[#17171B] border border-white/8" />
        <div className="h-10 w-28 rounded-xl bg-[#17171B] border border-white/8" />
      </div>

      {/* 3. Content Grid Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="aspect-[2/3] rounded-xl bg-[#17171B] border border-white/5" />
        ))}
      </div>
    </div>
  );
}
