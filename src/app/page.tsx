import Link from "next/link";
import { MediaDataService } from "@/services/tmdb";
import HomeStage from "@/components/home/HomeStage";
import "./home.css";

export const revalidate = 900;

export default async function HomePage() {
  const [movies, shows, upcoming] = await Promise.all([
    MediaDataService.getTrendingMovies(8),
    MediaDataService.getTrendingTV(6),
    MediaDataService.getUpcomingTheatrical(4),
  ]);
  const featured = [...movies.slice(0, 3), ...shows.slice(0, 2)].filter((item) => item.backdropUrl);
  return <div className="home-cinema">
    <HomeStage items={featured} />
    <section className="home-section"><div className="home-heading"><div><span>01 / THE CURRENT PROGRAMME</span><h2>In the picture</h2></div><Link href="/discover?type=movie&filter=trending">All films <span aria-hidden="true">↗</span></Link></div>
      <div className="home-film-grid">{movies.slice(0, 6).map((item, i) => <Link className={i === 0 ? "home-film-feature" : ""} href={`/movie/${item.slug}`} key={item.id}><div className="home-image"><img src={i === 0 && item.backdropUrl ? item.backdropUrl : item.posterUrl} alt="" loading="lazy" /></div><div className="home-film-meta"><span>FILM {item.releaseYear ? `/ ${item.releaseYear}` : ""}</span><h3>{item.title}</h3></div></Link>)}</div>
      {!movies.length && <p className="home-empty">The catalogue is temporarily unavailable. Please try again later.</p>}
    </section>
    <section className="home-television"><div className="home-tv-intro"><span>02 / TELEVISION</span><h2>Stories worth<br /><em>staying for.</em></h2><p>Find a series to return to, one episode at a time.</p><Link href="/discover?type=tv&filter=trending">Explore series ↗</Link></div><div className="home-tv-grid">{shows.slice(0, 3).map(item => <Link href={`/tv/${item.slug}`} key={item.id}><div className="home-image"><img src={item.posterUrl} alt="" loading="lazy" /></div><h3>{item.title}</h3><span>{item.releaseYear || "TV SERIES"}</span></Link>)}</div></section>
    <section className="home-section home-coming"><div className="home-heading"><div><span>03 / ON THE HORIZON</span><h2>Coming to cinemas</h2></div><Link href="/calendar">Release calendar ↗</Link></div><div className="home-coming-list">{upcoming.slice(0, 4).map((item, i) => <Link key={item.id} href={`/movie/${item.slug}`}><span className="home-number">0{i + 1}</span><span className="home-coming-title">{item.title}</span><span>{item.releaseYear || "DATE TBA"}</span><span aria-hidden="true">↗</span></Link>)}</div></section>
    <section className="home-paths"><div><span>04 / FOLLOW A THREAD</span><h2>Where to next?</h2></div><div className="home-path-list"><Link href="/discover?type=movie&genres=80,18,53"><span>01</span><strong>Crime, drama &amp; thriller</strong><span>↗</span></Link><Link href="/discover?type=movie&filter=hidden_gems"><span>02</span><strong>Find a hidden gem</strong><span>↗</span></Link><Link href="/moods"><span>03</span><strong>Explore by mood</strong><span>↗</span></Link></div></section>
    <section className="home-personal"><span>05 / YOUR CINEMA</span><h2>The stories you love<br /><em>are only the beginning.</em></h2><p>Keep track of what you watch, find your next favourite and meet people who see cinema your way.</p><div><Link href="/find-my-type">Find My Type ↗</Link><Link href="/friends">Explore the community ↗</Link></div></section>
  </div>;
}
