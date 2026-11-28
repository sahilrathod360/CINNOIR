import Cinematic3DHero from "@/components/home/Cinematic3DHero";
import MediaHorizontalRow from "@/components/media/MediaHorizontalRow";
import HomeUpcomingTheatrical from "@/components/home/HomeUpcomingTheatrical";
import GenreGridSection from "@/components/home/GenreGridSection";
import HomeCommunityReviews from "@/components/home/HomeCommunityReviews";
import HomePersonalizedDiscovery from "@/components/home/HomePersonalizedDiscovery";
import HomeIndiaOTTDiscovery from "@/components/home/HomeIndiaOTTDiscovery";
import { MediaDataService } from "@/services/tmdb";

export const revalidate = 1800;

export default async function HomePage() {
  // Fetch core TMDB datasets concurrently (streamlined for fast load & 0-lag scroll)
  const [
    trendingMovies,
    trendingTV,
    upcomingMovies,
    popularMovies,
    popularTV,
  ] = await Promise.all([
    MediaDataService.getTrendingMovies(10),
    MediaDataService.getTrendingTV(10),
    MediaDataService.getUpcomingTheatrical(6),
    MediaDataService.getPopularMovies(10),
    MediaDataService.getPopularTV(10),
  ]);

  const spotlightItems = [
    ...trendingMovies.filter((m) => !!m.backdropUrl).slice(0, 3),
    ...trendingTV.filter((t) => !!t.backdropUrl).slice(0, 3),
  ];

  return (
    <div className="flex flex-col w-full min-w-0 max-w-full overflow-x-clip pb-12 sm:pb-16 space-y-1 sm:space-y-3 relative z-1">
      {/* 1. Cinematic Featured Slideshow Hero */}
      <Cinematic3DHero featuredItems={spotlightItems} />

      {/* 2. Trending Movies */}
      <MediaHorizontalRow
        title="Trending Feature Films"
        subtitle="The most reverberating cinematic works across global theatres and festivals"
        items={trendingMovies}
        badge="Popular Now"
        viewAllLink="/discover?type=movie&filter=trending"
      />

      {/* 3. Trending TV Shows */}
      <MediaHorizontalRow
        title="Trending Television Series"
        subtitle="Sprawling episodic sagas with unmatched character progression"
        items={trendingTV}
        badge="Top Series"
        viewAllLink="/discover?type=tv&filter=trending"
      />

      {/* 4. Upcoming Theatrical Releases */}
      <HomeUpcomingTheatrical items={upcomingMovies} />

      {/* 5. Popular Movies */}
      <MediaHorizontalRow
        title="Popular Movies"
        subtitle="Titles experiencing high community velocity, ratings, and active discussions"
        items={popularMovies}
        viewAllLink="/discover?type=movie&filter=popular_movies"
      />

      {/* 6. Popular Television Series */}
      <MediaHorizontalRow
        title="Popular Television Series"
        subtitle="Binge-worthy shows dominating community conversations worldwide"
        items={popularTV}
        badge="Must Watch"
        viewAllLink="/discover?type=tv&filter=popular_tv"
      />

      {/* 7. Verified Indian OTT Streaming Discovery */}
      <HomeIndiaOTTDiscovery />

      {/* 8. Explore Genres */}
      <GenreGridSection />

      {/* 9. Personalized Discovery based on Taste AI */}
      <HomePersonalizedDiscovery />

      {/* 10. Community Reviews */}
      <HomeCommunityReviews />
    </div>
  );
}
