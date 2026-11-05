"use client";

import { Award, Lock, Trophy } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { calculateAchievements } from "@/lib/achievements";

export default function MilestonesPage() {
  const { userRatings, watchlist, mediaCatalog } = useCinnoirStore();
  const achievements = calculateAchievements(userRatings, watchlist, mediaCatalog);
  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <header className="border-b border-white/8 pb-8">
        <div className="mb-3 inline-flex items-center gap-2 text-[10px] uppercase tracking-widest text-[#C5A46D]"><Trophy className="h-4 w-4" /> Earned in your vault</div>
        <h1 className="font-cinzel text-4xl font-bold text-[#EDEAE3]">Cinematic milestones</h1>
        <p className="mt-2 text-sm text-[#77777F]">Every achievement below is calculated from your real ratings and watched titles.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {achievements.map((achievement) => (
          <article key={achievement.id} className={`rounded-2xl border p-5 ${achievement.unlocked ? "border-[#C5A46D]/40 bg-[#C5A46D]/10" : "border-white/8 bg-[#17171B]/70"}`}>
            <div className="flex items-start justify-between"><Award className={`h-6 w-6 ${achievement.unlocked ? "text-[#C5A46D]" : "text-[#77777F]"}`} />{achievement.unlocked ? <span className="text-[10px] uppercase text-[#C5A46D]">Unlocked</span> : <Lock className="h-4 w-4 text-[#77777F]" />}</div>
            <h2 className="mt-5 font-cinzel text-lg font-bold text-[#EDEAE3]">{achievement.title}</h2>
            <p className="mt-1 text-xs text-[#77777F]">{achievement.description}</p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#09090B]"><div className="h-full bg-[#C5A46D]" style={{ width: `${(achievement.progress / achievement.target) * 100}%` }} /></div>
            <p className="mt-2 text-[10px] text-[#77777F]">{achievement.progress} / {achievement.target}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
