"use client";

import Link from "next/link";
import { Globe2 } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

export default function CinnoirPassportPage() {
  const { mediaCatalog, userRatings } = useCinnoirStore();
  const rated = Object.keys(userRatings).map((id) => mediaCatalog[id]).filter(Boolean);
  const countries = Array.from(new Set(rated.map((item) => item.country).filter(Boolean))).sort();
  const languages = Array.from(new Set(rated.map((item) => item.language).filter(Boolean))).sort();
  return <main className="mx-auto min-h-screen w-full max-w-6xl space-y-8 px-4 py-12 sm:px-6 lg:px-8"><header className="border-b border-white/8 pb-8"><div className="mb-3 inline-flex items-center gap-2 text-[10px] uppercase tracking-widest text-[#C5A46D]"><Globe2 className="h-4 w-4" /> World cinema</div><h1 className="font-cinzel text-4xl font-bold text-[#EDEAE3]">CINNOIR Passport</h1><p className="mt-2 text-sm text-[#77777F]">Your explored countries and languages are calculated from titles you have genuinely rated.</p></header><section className="grid gap-5 md:grid-cols-2"><div className="rounded-2xl border border-white/8 bg-[#17171B]/70 p-6"><h2 className="font-cinzel text-xl font-bold text-[#EDEAE3]">Countries explored</h2>{countries.length ? <div className="mt-4 flex flex-wrap gap-2">{countries.map((country) => <span key={country} className="rounded-lg bg-[#09090B] px-3 py-2 text-xs text-[#C5A46D]">{country}</span>)}</div> : <p className="mt-4 text-sm text-[#77777F]">Rate international titles to begin your passport.</p>}</div><div className="rounded-2xl border border-white/8 bg-[#17171B]/70 p-6"><h2 className="font-cinzel text-xl font-bold text-[#EDEAE3]">Languages experienced</h2>{languages.length ? <div className="mt-4 flex flex-wrap gap-2">{languages.map((language) => <span key={language} className="rounded-lg bg-[#09090B] px-3 py-2 text-xs text-[#C5A46D]">{language}</span>)}</div> : <p className="mt-4 text-sm text-[#77777F]">Your rated-language map will appear here.</p>}</div></section><Link href="/discover" className="inline-block rounded-xl bg-[#C5A46D] px-4 py-2 text-xs font-semibold text-[#09090B]">Discover world cinema</Link></main>;
}
