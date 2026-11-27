import Cinematic3DHero from "@/components/home/Cinematic3DHero";
import CinnoirOpeningCredits from "@/components/home/CinnoirOpeningCredits";
import MediaHorizontalRow from "@/components/media/MediaHorizontalRow";
import HomeUpcomingTheatrical from "@/components/home/HomeUpcomingTheatrical";
import HomeUpcomingTVEpisodes from "@/components/home/HomeUpcomingTVEpisodes";
import GenreGridSection from "@/components/home/GenreGridSection";
import HomeCommunityReviews from "@/components/home/HomeCommunityReviews";
import HomeRecentActivity from "@/components/home/HomeRecentActivity";
import HomePersonalizedDiscovery from "@/components/home/HomePersonalizedDiscovery";
import HomeIndiaOTTDiscovery from "@/components/home/HomeIndiaOTTDiscovery";
import HomeNoirTrackerShowcase from "@/components/home/HomeNoirTrackerShowcase";
import HomeFeatureTeasers from "@/components/home/HomeFeatureTeasers";
import HomeWatchlistShowcase from "@/components/home/HomeWatchlistShowcase";
import HomeHowItWorks from "@/components/home/HomeHowItWorks";
import HomeCommunitySocial from "@/components/home/HomeCommunitySocial";
import { MediaDataService } from "@/services/tmdb";

export default async function HomePage() {
  // Fetch distinct dynamic TMDB entertainment datasets concurrently
  const [
    trendingMovies,
    trendingTV,
    upcomingMovies,
    upcomingEpisodes,
    popularMovies,
    popularTV,
    topRatedMovies,
    hiddenGemsResult,
    internationalResult,
  ] = await Promise.all([
    MediaDataService.getTrendingMovies(12),
    MediaDataService.getTrendingTV(12),
    MediaDataService.getUpcomingTheatrical(6),
    MediaDataService.getUpcomingTVEpisodes(),
    MediaDataService.getPopularMovies(12),
    MediaDataService.getPopularTV(12),
    MediaDataService.getTopRatedMovies(12),
    MediaDataService.getDiscoverCategory("hidden_gems", "all", 1),
    MediaDataService.getDiscoverCategory("all", "movie", 1, { originCountry: "India" }),
  ]);

  // Curator spotlight combining trending films & prestigious TV
  const spotlightItems = [
    ...trendingMovies.filter((m) => !!m.backdropUrl).slice(0, 3),
    ...trendingTV.filter((t) => !!t.backdropUrl).slice(0, 3),
  ];

  // Hidden gems from genuine TMDB discovery query
  const hiddenGems = hiddenGemsResult?.results?.slice(0, 12) || [];
  const internationalCinema = internationalResult?.results?.slice(0, 12) || [];

  return (
    <div className="flex flex-col w-full min-w-0 max-w-full overflow-x-clip pb-16 sm:pb-20 space-y-2 sm:space-y-4 relative z-1">
      {/* 1. Cinematic Featured Slideshow Hero */}
      <Cinematic3DHero featuredItems={spotlightItems} />

      {/* 2. THE CINNOIR OPENING CREDITS */}
      <CinnoirOpeningCredits items={[...trendingMovies.slice(0, 4), ...trendingTV.slice(0, 2)]} />

      {/* 3. Trending Movies */}
      <MediaHorizontalRow
        title="Trending Feature Films"
        subtitle="The most reverberating cinematic works across global theatres and festivals"
        items={trendingMovies}
        badge="Popular Now"
        viewAllLink="/discover?type=movie&filter=trending"
      />

      {/* 4. Trending TV Shows */}
      <MediaHorizontalRow
        title="Trending Television Series"
        subtitle="Sprawling episodic sagas with unmatched character progression"
        items={trendingTV}
        badge="Top Series"
        viewAllLink="/discover?type=tv&filter=trending"
      />

      {/* 5. Upcoming Theatrical Releases */}
      <HomeUpcomingTheatrical items={upcomingMovies} />

      {/* 6. Upcoming TV Episodes Broadcast Lineup */}
      <HomeUpcomingTVEpisodes items={upcomingEpisodes} />

      {/* 7. Popular Movies */}
      <MediaHorizontalRow
        title="Popular Movies Across The Network"
        subtitle="Titles experiencing high community velocity, ratings, and active discussions"
        items={popularMovies}
        viewAllLink="/discover?type=movie&filter=popular_movies"
      />

      {/* 8. Popular Television Series */}
      <MediaHorizontalRow
        title="Popular Television Series"
        subtitle="Binge-worthy shows dominating community conversations worldwide"
        items={popularTV}
        badge="Must Watch"
        viewAllLink="/discover?type=tv&filter=popular_tv"
      />

      {/* 9. Top-Rated Masterworks */}
      <MediaHorizontalRow
        title="Pantheon of Masterworks (4.8+)"
        subtitle="The highest tier of cinematic acclaim rated by our global community"
        items={topRatedMovies}
        badge="Elite Tier"
        viewAllLink="/discover?filter=top_rated"
      />

      {/* 10. Hidden Gems & Cult Curations */}
      <MediaHorizontalRow
        title="Hidden Gems & Cult Curations"
        subtitle="Sublime cinematic achievements dwelling just beyond the mainstream radar"
        items={hiddenGems}
        badge="Curator Choice"
        viewAllLink="/discover?filter=hidden_gems"
      />

      {/* 11. International Cinema Showcase */}
      {internationalCinema.length > 0 && (
        <MediaHorizontalRow
          title="Spotlight: Indian & World Cinema"
          subtitle="Celebrated regional cinema, rich indie storytelling, and international auteur visions"
          items={internationalCinema}
          badge="World Cinema"
          viewAllLink="/discover?originCountry=India"
        />
      )}

      {/* 12. Explore Genres */}
      <GenreGridSection />

      {/* 11. Community Reviews */}
      <HomeCommunityReviews />

      {/* 12. Recently Watched Community Activity */}
      <HomeRecentActivity />

      {/* 13. Personalized Discovery based on Taste AI */}
      <HomePersonalizedDiscovery />

      {/* 14. Verified Indian OTT Streaming Discovery */}
      <HomeIndiaOTTDiscovery />

      {/* 15. NOIRTRACKER Signature Feature Showcase */}
      <HomeNoirTrackerShowcase />

      {/* 15 & 16. Taste Analysis & This or That Showcases */}
      <HomeFeatureTeasers />

      {/* 17. Personal Watchlist Showcase */}
      <HomeWatchlistShowcase />

      {/* 18. How CINNOIR Works (Editorial Step-by-Step) */}
      <HomeHowItWorks />

      {/* 19. Community & Social Features Introduction */}
      <HomeCommunitySocial />

      {/* 20. Complete Footer is rendered by RootLayout */}
    </div>
  );
}
