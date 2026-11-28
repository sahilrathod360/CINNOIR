export default function WatchlistLoading() {
  return (
    <div className="w-full min-h-screen py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 relative z-1 animate-pulse">
      <div className="space-y-3">
        <div className="h-4 w-36 rounded-full bg-[#C5A46D]/20" />
        <div className="h-10 w-64 rounded-xl bg-white/10" />
        <div className="h-4 w-80 max-w-full rounded bg-white/5" />
      </div>

      <div className="flex gap-2 pb-2">
        <div className="h-10 w-28 rounded-xl bg-[#C5A46D]/20 border border-[#C5A46D]/30" />
        <div className="h-10 w-28 rounded-xl bg-[#17171B] border border-white/5" />
        <div className="h-10 w-28 rounded-xl bg-[#17171B] border border-white/5" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="aspect-[2/3] rounded-xl bg-[#17171B] border border-white/5 overflow-hidden" />
        ))}
      </div>
    </div>
  );
}
