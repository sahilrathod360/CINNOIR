import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-xs tracking-[0.3em] text-[#C5A46D]">404 / ARCHIVE GAP</p>
      <h1 className="mt-3 font-cinzel text-3xl font-bold text-[#EDEAE3]">That title is off the reel.</h1>
      <p className="mt-2 max-w-md text-sm text-[#77777F]">
        The requested page does not exist or is not available in the current catalogue.
      </p>
      <Link href="/discover" className="mt-6 rounded-xl bg-[#C5A46D] px-4 py-2 text-xs font-semibold text-[#09090B]">
        Return to discovery
      </Link>
    </main>
  );
}
