export default function GlobalLoading() {
  return (
    <div className="w-full min-h-[70vh] flex flex-col items-center justify-center relative z-10 px-4">
      <div className="flex flex-col items-center gap-4 animate-pulse">
        {/* Monogram Box Skeleton */}
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#17171B] to-[#09090B] border border-[#C5A46D]/40 flex items-center justify-center shadow-[0_0_20px_rgba(197,164,109,0.2)]">
          <span className="font-cinzel text-xl font-bold text-[#C5A46D]">C</span>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <span className="font-cinzel text-sm tracking-[0.25em] text-[#EDEAE3]/80 uppercase">
            CINNOIR
          </span>
          <div className="h-0.5 w-16 bg-[#C5A46D]/40 rounded-full animate-pulse" />
        </div>
      </div>
    </div>
  );
}
