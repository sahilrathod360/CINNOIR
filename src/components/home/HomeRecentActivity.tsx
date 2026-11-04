import Image from "next/image";
import Link from "next/link";
import { Star, CheckCircle, Bookmark, MessageSquare, Clock } from "lucide-react";

const COMMUNITY_ACTIVITY = [
  {
    id: "act-1",
    user: "Kavya Menon",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
    action: "completed episode",
    title: "Severance S2 E4",
    mediaSlug: "severance",
    mediaType: "tv",
    time: "24 minutes ago",
    badge: "5.0 ★",
  },
  {
    id: "act-2",
    user: "Arjun Verma",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80",
    action: "rated exceptional",
    title: "Oppenheimer",
    mediaSlug: "oppenheimer",
    mediaType: "movie",
    time: "1 hour ago",
    badge: "5.0 ★",
  },
  {
    id: "act-3",
    user: "Maya Sen",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80",
    action: "started tracking",
    title: "The Batman: Part II",
    mediaSlug: "the-batman-part-ii",
    mediaType: "movie",
    time: "3 hours ago",
    badge: "Countdown Set",
  },
  {
    id: "act-4",
    user: "Rohan Deshmukh",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80",
    action: "published review for",
    title: "Andhadhun",
    mediaSlug: "andhadhun",
    mediaType: "movie",
    time: "5 hours ago",
    badge: "Spoiler Protected",
  },
];

export default function HomeRecentActivity() {
  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
            <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
              LIVE NETWORK STREAM
            </span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
            RECENTLY WATCHED COMMUNITY ACTIVITY
          </h2>
        </div>

        <span className="text-xs text-[#77777F] font-mono">Real-time Cinephile Pulses</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {COMMUNITY_ACTIVITY.map((act) => (
          <div
            key={act.id}
            className="p-4 rounded-xl bg-[#17171B] border border-white/6 hover:border-white/15 transition-all flex items-start gap-3"
          >
            <div className="relative w-9 h-9 rounded-full overflow-hidden bg-[#222228] shrink-0 border border-white/10">
              <Image src={act.avatar} alt={act.user} fill className="object-cover" />
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#EDEAE3] truncate">{act.user}</span>
                <span className="text-[10px] text-[#77777F]">{act.time}</span>
              </div>
              <div className="text-xs text-[#77777F]">
                {act.action}{" "}
                <Link
                  href={`/${act.mediaType}/${act.mediaSlug}`}
                  className="text-[#EDEAE3] hover:text-[#C5A46D] font-medium transition-colors"
                >
                  {act.title}
                </Link>
              </div>
              <div className="pt-1">
                <span className="text-[9.5px] font-mono px-2 py-0.5 rounded bg-white/5 text-[#C5A46D] border border-white/5">
                  {act.badge}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
