export default function MovieDetailLoading() {
  return (
    <div className="w-full min-h-screen bg-transparent pb-24 text-[#EDEAE3] relative z-1 animate-pulse">
      {/* 1. Cinematic Hero Backdrop Skeleton */}
      <div className="relative w-full h-[65vh] sm:h-[75vh] overflow-hidden bg-[#17171B]/60">
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/90 via-transparent to-transparent" />
      </div>

      {/* 2. Main Details Grid Skeleton */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-44 sm:-mt-56 relative z-10">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start">
          {/* Left: Poster Skeleton */}
          <div className="w-56 sm:w-64 md:w-72 lg:w-80 shrink-0 mx-auto md:mx-0">
            <div className="aspect-[2/3] w-full rounded-2xl bg-[#17171B] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden flex items-center justify-center">
              <div className="w-12 h-12 rounded-xl bg-white/5 border border-[#C5A46D]/20 animate-pulse" />
            </div>
            {/* Action buttons skeleton */}
            <div className="mt-4 space-y-2.5">
              <div className="h-11 w-full rounded-xl bg-[#17171B] border border-white/8" />
              <div className="h-11 w-full rounded-xl bg-[#17171B] border border-white/8" />
            </div>
          </div>

          {/* Right: Metadata Skeleton */}
          <div className="flex-1 space-y-6 w-full pt-4 md:pt-0">
            {/* Title & Tagline Skeleton */}
            <div className="space-y-3">
              <div className="h-4 w-28 rounded-full bg-[#C5A46D]/20" />
              <div className="h-10 sm:h-14 w-3/4 rounded-xl bg-[#17171B] border border-white/5" />
              <div className="h-4 w-1/2 rounded bg-white/5" />
            </div>

            {/* Badges & Meta pills */}
            <div className="flex flex-wrap gap-2 pt-1">
              <div className="h-7 w-20 rounded-full bg-[#17171B] border border-white/8" />
              <div className="h-7 w-16 rounded-full bg-[#17171B] border border-white/8" />
              <div className="h-7 w-24 rounded-full bg-[#17171B] border border-white/8" />
              <div className="h-7 w-28 rounded-full bg-[#17171B] border border-white/8" />
            </div>

            {/* Synopsis Skeleton */}
            <div className="space-y-2.5 pt-4">
              <div className="h-4 w-full rounded bg-white/5" />
              <div className="h-4 w-11/12 rounded bg-white/5" />
              <div className="h-4 w-4/5 rounded bg-white/5" />
            </div>

            {/* Key Personnel Skeleton */}
            <div className="pt-6 grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-white/8">
              <div className="space-y-2">
                <div className="h-3 w-16 rounded bg-white/5" />
                <div className="h-4 w-28 rounded bg-[#17171B]" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-16 rounded bg-white/5" />
                <div className="h-4 w-28 rounded bg-[#17171B]" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-16 rounded bg-white/5" />
                <div className="h-4 w-28 rounded bg-[#17171B]" />
              </div>
            </div>

            {/* Watch Providers Section Skeleton */}
            <div className="mt-8 pt-6 border-t border-white/8 space-y-3">
              <div className="h-5 w-48 rounded bg-[#17171B]" />
              <div className="h-14 w-full rounded-2xl bg-[#17171B]/60 border border-white/5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
