"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { MediaItem } from "@/types";

export default function HomeStage({ items }: { items: MediaItem[] }) {
  const [index, setIndex] = useState(0);
  const stage = useRef<HTMLElement>(null);
  const current = items[index];
  return <section className="home-stage" ref={stage} onPointerMove={(event) => {
    if (event.pointerType !== "mouse" || !stage.current) return;
    const rect = stage.current.getBoundingClientRect();
    stage.current.style.setProperty("--light-x", `${(event.clientX - rect.left) / rect.width * 100}%`);
    stage.current.style.setProperty("--light-y", `${(event.clientY - rect.top) / rect.height * 100}%`);
  }}>
    {current && <div className="home-stage-image" key={current.id} style={{ backgroundImage: `url("${current.backdropUrl}")` }} />}
    <div className="home-stage-light" aria-hidden="true" />
    <div className="home-stage-copy"><p>FILM / TELEVISION / YOUR PERSPECTIVE</p><h1>Cinema,<br /><em>closer.</em></h1><p className="home-stage-description">Discover the stories that stay with you.</p><Link href="/discover">Explore CINNOIR <span aria-hidden="true">↗</span></Link></div>
    {current && <div className="home-stage-caption"><span>IN THE FRAME / {String(index + 1).padStart(2, "0")}</span><Link href={`/${current.type}/${current.slug}`}>{current.title} ↗</Link><div className="home-stage-controls"><button type="button" aria-label="Previous featured title" onClick={() => setIndex((index - 1 + items.length) % items.length)}>←</button><button type="button" aria-label="Next featured title" onClick={() => setIndex((index + 1) % items.length)}>→</button></div></div>}
  </section>;
}
