"use client";

import { useRef } from "react";
import { Download } from "lucide-react";
import { MediaItem, TasteProfile, UserProfile } from "@/types";

interface ShareableTasteCardProps {
  profile: UserProfile;
  taste: TasteProfile | null;
  movies: MediaItem[];
  shows: MediaItem[];
}

export default function ShareableTasteCard({ profile, taste, movies, shows }: ShareableTasteCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#09090B";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#C5A46D";
    context.font = "700 30px Georgia";
    context.fillText("CINNOIR", 48, 65);
    context.fillStyle = "#EDEAE3";
    context.font = "700 42px Georgia";
    context.fillText(profile.displayName, 48, 125);
    context.font = "18px Arial";
    context.fillStyle = "#B5B2AB";
    context.fillText(taste?.archetype.title || "Cinematic identity in progress", 48, 165);
    context.font = "16px Arial";
    context.fillStyle = "#C5A46D";
    context.fillText(`Top movies: ${movies.slice(0, 3).map((movie) => movie.title).join(" · ") || "Not selected"}`, 48, 225);
    context.fillText(`Top TV: ${shows.slice(0, 3).map((show) => show.title).join(" · ") || "Not selected"}`, 48, 260);
    context.fillStyle = "#77777F";
    context.fillText(`Genres: ${taste?.topGenres.slice(0, 3).map((genre) => genre.name).join(", ") || (profile.favoriteGenres || []).slice(0, 3).join(", ") || "Building signal"}`, 48, 315);
    context.fillText(`Confidence: ${taste?.confidenceScore || 0}%`, 48, 350);
    const link = document.createElement("a");
    link.download = `${profile.username}-cinematic-card.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  return <div className="rounded-2xl border border-white/8 bg-[#17171B]/70 p-4"><canvas ref={canvasRef} width={900} height={420} className="hidden" /><button type="button" onClick={download} className="inline-flex items-center gap-2 rounded-xl border border-[#C5A46D]/40 px-4 py-2 text-xs text-[#C5A46D] transition hover:bg-[#C5A46D]/10"><Download className="h-3.5 w-3.5" /> Download cinematic taste card</button></div>;
}
