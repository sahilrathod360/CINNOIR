export default function CalendarLoading() {
  return (
    <div className="w-full min-h-screen py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 relative z-1 animate-pulse">
      <div className="space-y-3">
        <div className="h-4 w-32 rounded-full bg-[#C5A46D]/20" />
        <div className="h-10 w-72 rounded-xl bg-white/10" />
        <div className="h-4 w-96 max-w-full rounded bg-white/5" />
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="h-10 w-36 rounded-xl bg-[#17171B] border border-white/8" />
        <div className="h-10 w-44 rounded-xl bg-[#17171B] border border-white/8" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-32 rounded-2xl bg-[#17171B] border border-white/5 p-4 space-y-3" />
        ))}
      </div>
    </div>
  );
}
