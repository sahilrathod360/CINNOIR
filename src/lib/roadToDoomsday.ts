import { MediaDataService } from "@/services/tmdb";
import type { MediaItem } from "@/types";

export type DoomsdayPriority = "mandatory" | "recommended" | "optional";
export type DoomsdayUniverseGroup = "mcu" | "multiverse_legacy";

export interface DoomsdayCatalogSeed {
  itemKey: string;
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  priority: DoomsdayPriority;
  universeGroup: DoomsdayUniverseGroup;
  mcuStoryOrder: number;
  releaseDate: string;
  seasonNumber?: number;
  isSpecialEdition?: boolean;
  editionNote?: string;
  whyItMatters: string;
  defaultRecapNote?: string;
}

export interface EnrichedDoomsdayItem extends DoomsdayCatalogSeed {
  slug: string;
  posterUrl: string;
  backdropUrl: string;
  overview: string;
  releaseYear: number;
  runtimeMinutes?: number | null;
  episodeCount?: number | null;
  seasonCount?: number | null;
  genres: string[];
  communityRating: number;
}

export const INDIA_RELEASE_ISO = "2026-12-17T00:00:00+05:30";
export const EVENT_ARCHIVE_ISO = "2026-12-17T23:59:59+05:30";

export const DOOMSDAY_CATALOG_SEED: DoomsdayCatalogSeed[] = [
  // ================= MANDATORY (21 items) =================
  {
    itemKey: "x-men-2000",
    tmdbId: 36657,
    mediaType: "movie",
    title: "X-Men",
    priority: "mandatory",
    universeGroup: "multiverse_legacy",
    mcuStoryOrder: 101,
    releaseDate: "2000-07-14",
    whyItMatters: "Establishes the original Fox X-Men mutant roster returning for Avengers: Doomsday.",
  },
  {
    itemKey: "x2-2003",
    tmdbId: 36658,
    mediaType: "movie",
    title: "X2: X-Men United",
    priority: "mandatory",
    universeGroup: "multiverse_legacy",
    mcuStoryOrder: 102,
    releaseDate: "2003-05-02",
    whyItMatters: "Deepens the core Professor X, Magneto, Cyclops, and Nightcrawler dynamics.",
  },
  {
    itemKey: "captain-america-first-avenger",
    tmdbId: 1771,
    mediaType: "movie",
    title: "Captain America: The First Avenger",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 1,
    releaseDate: "2011-07-22",
    whyItMatters: "Origin of Steve Rogers, the Tesseract, and the foundational Avengers ethos.",
  },
  {
    itemKey: "the-avengers-2012",
    tmdbId: 24428,
    mediaType: "movie",
    title: "The Avengers",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 2,
    releaseDate: "2012-05-04",
    whyItMatters: "First assembly of Earth's Mightiest Heroes and the Battle of New York.",
  },
  {
    itemKey: "avengers-age-of-ultron",
    tmdbId: 99861,
    mediaType: "movie",
    title: "Avengers: Age of Ultron",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 3,
    releaseDate: "2015-05-01",
    whyItMatters: "Introduces Wanda, Vision, and Ultron — essential context for the VisionQuest trilogy.",
  },
  {
    itemKey: "avengers-infinity-war",
    tmdbId: 299536,
    mediaType: "movie",
    title: "Avengers: Infinity War",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 4,
    releaseDate: "2018-04-27",
    whyItMatters: "The Avengers' darkest defeat and the fracturing of the team before Endgame.",
  },
  {
    itemKey: "avengers-endgame",
    tmdbId: 299534,
    mediaType: "movie",
    title: "Avengers: Endgame",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 5,
    releaseDate: "2019-04-26",
    whyItMatters: "Time Heist, Tony Stark's sacrifice, and the branching timeline that sparks the Multiverse Saga.",
  },
  {
    itemKey: "avengers-endgame-encore",
    tmdbId: 299534,
    mediaType: "movie",
    title: "Avengers: Endgame — Encore Additional Scenes",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 6,
    releaseDate: "2019-06-28",
    isSpecialEdition: true,
    editionNote: "Special re-release edition linked to Endgame (2019): watch the Stan Lee tribute, unfinished Hulk deleted scene, and post-credit teaser.",
    whyItMatters: "Completes the Endgame theatrical farewell and bonus Hulk/Earth-199999 beats.",
  },
  {
    itemKey: "wandavision-s1",
    tmdbId: 85271,
    mediaType: "tv",
    title: "WandaVision",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 7,
    releaseDate: "2021-01-15",
    seasonNumber: 1,
    whyItMatters: "Chapter 1 of the Vision trilogy: creates White Vision and sets up Wanda's Darkhold arc.",
  },
  {
    itemKey: "loki-s1",
    tmdbId: 84958,
    mediaType: "tv",
    title: "Loki — Season 1",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 8,
    releaseDate: "2021-06-09",
    seasonNumber: 1,
    whyItMatters: "Introduces the TVA, Sacred Timeline, and multiverse branching.",
    defaultRecapNote: "Recommended to review a Season 1 recap before Season 2 & Doomsday.",
  },
  {
    itemKey: "shang-chi-2021",
    tmdbId: 566525,
    mediaType: "movie",
    title: "Shang-Chi and the Legend of the Ten Rings",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 9,
    releaseDate: "2021-09-03",
    whyItMatters: "Introduces Shang-Chi and the Ten Rings beacon signal into the Avengers fold.",
  },
  {
    itemKey: "spider-man-no-way-home",
    tmdbId: 634649,
    mediaType: "movie",
    title: "Spider-Man: No Way Home",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 10,
    releaseDate: "2021-12-17",
    whyItMatters: "Demonstrates cross-universe fractures and resets Peter Parker's MCU status.",
  },
  {
    itemKey: "doctor-strange-mom",
    tmdbId: 453395,
    mediaType: "movie",
    title: "Doctor Strange in the Multiverse of Madness",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 11,
    releaseDate: "2022-05-06",
    whyItMatters: "Explores incursions, Earth-838, and Clea's warning about collapsing universes.",
  },
  {
    itemKey: "black-panther-wakanda-forever",
    tmdbId: 505642,
    mediaType: "movie",
    title: "Black Panther: Wakanda Forever",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 12,
    releaseDate: "2022-11-11",
    whyItMatters: "Establishes Shuri as Black Panther, Namor, and Wakanda's geopolitical stance.",
  },
  {
    itemKey: "loki-s2",
    tmdbId: 84958,
    mediaType: "tv",
    title: "Loki — Season 2",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 13,
    releaseDate: "2023-10-05",
    seasonNumber: 2,
    whyItMatters: "Loki becomes the God of Stories holding the multiversal timeline tree together.",
  },
  {
    itemKey: "deadpool-and-wolverine",
    tmdbId: 533535,
    mediaType: "movie",
    title: "Deadpool & Wolverine",
    priority: "mandatory",
    universeGroup: "multiverse_legacy",
    mcuStoryOrder: 105,
    releaseDate: "2024-07-26",
    whyItMatters: "Bridges the Fox X-Men universe, Anchor Beings, and the TVA Void directly into the MCU.",
  },
  {
    itemKey: "agatha-all-along-s1",
    tmdbId: 138501,
    mediaType: "tv",
    title: "Agatha All Along",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 14,
    releaseDate: "2024-09-18",
    seasonNumber: 1,
    whyItMatters: "Chapter 2 of the WandaVision trilogy: restores Billy Maximoff (Wiccan) ahead of VisionQuest.",
  },
  {
    itemKey: "captain-america-brave-new-world",
    tmdbId: 822119,
    mediaType: "movie",
    title: "Captain America: Brave New World",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 15,
    releaseDate: "2025-02-14",
    whyItMatters: "Sam Wilson begins rebuilding the Avengers alongside Adamantium revelations.",
  },
  {
    itemKey: "thunderbolts-2025",
    tmdbId: 986056,
    mediaType: "movie",
    title: "Thunderbolts*",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 16,
    releaseDate: "2025-05-02",
    whyItMatters: "Forms the New Avengers roster and introduces Sentry directly before Doomsday.",
  },
  {
    itemKey: "fantastic-four-first-steps",
    tmdbId: 617126,
    mediaType: "movie",
    title: "The Fantastic Four: First Steps",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 17,
    releaseDate: "2025-07-25",
    whyItMatters: "Introduces Marvel's First Family and Doctor Doom's arrival into Earth-616.",
  },
  {
    itemKey: "visionquest-s1",
    tmdbId: 213375,
    mediaType: "tv",
    title: "VisionQuest",
    priority: "mandatory",
    universeGroup: "mcu",
    mcuStoryOrder: 18,
    releaseDate: "2026-10-13",
    seasonNumber: 1,
    whyItMatters: "Chapter 3 of the Vision trilogy: White Vision's identity and Ultron's return.",
  },

  // ================= RECOMMENDED (6 items) =================
  {
    itemKey: "x-men-last-stand",
    tmdbId: 36668,
    mediaType: "movie",
    title: "X-Men: The Last Stand",
    priority: "recommended",
    universeGroup: "multiverse_legacy",
    mcuStoryOrder: 103,
    releaseDate: "2006-05-26",
    whyItMatters: "Legacy context for Beast, Jean Grey, and the original X-Men trilogy.",
  },
  {
    itemKey: "x-men-first-class",
    tmdbId: 49538,
    mediaType: "movie",
    title: "X-Men: First Class",
    priority: "recommended",
    universeGroup: "multiverse_legacy",
    mcuStoryOrder: 104,
    releaseDate: "2011-06-03",
    whyItMatters: "Deepens Charles Xavier & Erik Lehnsherr's foundational dynamic.",
  },
  {
    itemKey: "x-men-days-of-future-past",
    tmdbId: 127585,
    mediaType: "movie",
    title: "X-Men: Days of Future Past",
    priority: "recommended",
    universeGroup: "multiverse_legacy",
    mcuStoryOrder: 104.5,
    releaseDate: "2014-05-23",
    whyItMatters: "Unites both X-Men generations and explores timeline-altering stakes.",
  },
  {
    itemKey: "falcon-and-winter-soldier",
    tmdbId: 88396,
    mediaType: "tv",
    title: "The Falcon and the Winter Soldier",
    priority: "recommended",
    universeGroup: "mcu",
    mcuStoryOrder: 6.5,
    releaseDate: "2021-03-19",
    seasonNumber: 1,
    whyItMatters: "Sam Wilson claims the shield and introduces Joaquin Torres & U.S. Agent.",
  },
  {
    itemKey: "black-widow-2021",
    tmdbId: 497698,
    mediaType: "movie",
    title: "Black Widow",
    priority: "recommended",
    universeGroup: "mcu",
    mcuStoryOrder: 6.7,
    releaseDate: "2021-07-09",
    whyItMatters: "Origin of Yelena Belova, Red Guardian, and Taskmaster prior to Thunderbolts*.",
  },
  {
    itemKey: "hawkeye-s1",
    tmdbId: 88329,
    mediaType: "tv",
    title: "Hawkeye",
    priority: "recommended",
    universeGroup: "mcu",
    mcuStoryOrder: 9.5,
    releaseDate: "2021-11-24",
    seasonNumber: 1,
    whyItMatters: "Introduces Kate Bishop and continues Yelena Belova's post-Endgame arc.",
  },

  // ================= OPTIONAL (7 items, incl. Quantumania for library reconciliation) =================
  {
    itemKey: "captain-marvel-2019",
    tmdbId: 299537,
    mediaType: "movie",
    title: "Captain Marvel",
    priority: "optional",
    universeGroup: "mcu",
    mcuStoryOrder: 1.5,
    releaseDate: "2019-03-08",
    whyItMatters: "Background for Carol Danvers and Monica Rambeau.",
  },
  {
    itemKey: "eternals-2021",
    tmdbId: 524434,
    mediaType: "movie",
    title: "Eternals",
    priority: "optional",
    universeGroup: "mcu",
    mcuStoryOrder: 10.2,
    releaseDate: "2021-11-05",
    whyItMatters: "Origin of Tiamut Island (referenced in Brave New World) and cosmic lore.",
  },
  {
    itemKey: "ms-marvel-s1",
    tmdbId: 92782,
    mediaType: "tv",
    title: "Ms. Marvel",
    priority: "optional",
    universeGroup: "mcu",
    mcuStoryOrder: 11.2,
    releaseDate: "2022-06-08",
    seasonNumber: 1,
    whyItMatters: "Introduces Kamala Khan and the Quantum Bands.",
  },
  {
    itemKey: "thor-love-and-thunder",
    tmdbId: 616037,
    mediaType: "movie",
    title: "Thor: Love and Thunder",
    priority: "optional",
    universeGroup: "mcu",
    mcuStoryOrder: 11.5,
    releaseDate: "2022-07-08",
    whyItMatters: "Optional Thor solo chapter showing Thor & Love ahead of Avengers: Doomsday.",
  },
  {
    itemKey: "ant-man-quantumania",
    tmdbId: 640146,
    mediaType: "movie",
    title: "Ant-Man and the Wasp: Quantumania",
    priority: "optional",
    universeGroup: "mcu",
    mcuStoryOrder: 12.2,
    releaseDate: "2023-02-17",
    whyItMatters: "Optional Quantum Realm chapter featuring Scott Lang and Cassie.",
  },
  {
    itemKey: "secret-invasion-s1",
    tmdbId: 114472,
    mediaType: "tv",
    title: "Secret Invasion",
    priority: "optional",
    universeGroup: "mcu",
    mcuStoryOrder: 12.5,
    releaseDate: "2023-06-21",
    seasonNumber: 1,
    whyItMatters: "Optional espionage chapter for Nick Fury and Rhodey.",
  },
  {
    itemKey: "the-marvels-2023",
    tmdbId: 609681,
    mediaType: "movie",
    title: "The Marvels",
    priority: "optional",
    universeGroup: "mcu",
    mcuStoryOrder: 13.5,
    releaseDate: "2023-11-10",
    whyItMatters: "Post-credits scene strands Monica Rambeau in an alternate X-Men universe.",
  },
];

const CACHE_TTL = 15 * 60 * 1000;
let cachedCatalog: { items: EnrichedDoomsdayItem[]; backdrops: string[]; fetchedAt: number } | null = null;

export async function getEnrichedDoomsdayCatalog(): Promise<{
  items: EnrichedDoomsdayItem[];
  backdrops: string[];
}> {
  if (cachedCatalog && Date.now() - cachedCatalog.fetchedAt < CACHE_TTL) {
    return { items: cachedCatalog.items, backdrops: cachedCatalog.backdrops };
  }

  // Deduplicate TMDB detail fetches by (mediaType, tmdbId)
  const uniqueTargets = new Map<string, { tmdbId: number; mediaType: "movie" | "tv" }>();
  DOOMSDAY_CATALOG_SEED.forEach((seed) => {
    uniqueTargets.set(`${seed.mediaType}-${seed.tmdbId}`, {
      tmdbId: seed.tmdbId,
      mediaType: seed.mediaType,
    });
  });
  // Also fetch Avengers: Doomsday (1003596) for hero backdrop slideshow
  uniqueTargets.set("movie-1003596", { tmdbId: 1003596, mediaType: "movie" });

  const mediaMap = new Map<string, MediaItem>();
  await Promise.all(
    Array.from(uniqueTargets.entries()).map(async ([k, target]) => {
      try {
        if (target.mediaType === "tv") {
          const res = await MediaDataService.getTVDetails(String(target.tmdbId));
          if (res?.show) mediaMap.set(k, res.show);
        } else {
          const res = await MediaDataService.getMovieDetails(String(target.tmdbId));
          if (res?.movie) mediaMap.set(k, res.movie);
        }
      } catch {
        // Fallback to seed metadata cleanly if individual TMDB call fails
      }
    })
  );

  const enriched: EnrichedDoomsdayItem[] = DOOMSDAY_CATALOG_SEED.map((seed) => {
    const media = mediaMap.get(`${seed.mediaType}-${seed.tmdbId}`);

    let episodeCount: number | null = null;
    if (seed.mediaType === "tv" && media?.seasons && seed.seasonNumber) {
      const seasonObj = media.seasons.find((s) => s.seasonNumber === seed.seasonNumber);
      episodeCount = seasonObj?.episodeCount ?? null;
    }

    return {
      ...seed,
      slug: media?.slug || `${seed.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${seed.tmdbId}`,
      posterUrl: media?.posterUrl || "",
      backdropUrl: media?.backdropUrl || "",
      overview: media?.synopsis || seed.whyItMatters,
      releaseYear: media?.releaseYear || Number(seed.releaseDate.slice(0, 4)) || 2026,
      releaseDate: media?.releaseDate || seed.releaseDate,
      runtimeMinutes: seed.mediaType === "movie" ? media?.runtime || null : null,
      episodeCount,
      seasonCount: seed.mediaType === "tv" ? media?.seasons?.length || 1 : null,
      genres: media?.genres || [],
      communityRating: media?.communityRating || 0,
    };
  });

  const backdropSet = new Set<string>();
  const doomsdayMain = mediaMap.get("movie-1003596")?.backdropUrl;
  if (doomsdayMain) backdropSet.add(doomsdayMain);
  for (const it of enriched) {
    if (it.backdropUrl && backdropSet.size < 6) {
      backdropSet.add(it.backdropUrl);
    }
  }

  cachedCatalog = {
    items: enriched,
    backdrops: Array.from(backdropSet),
    fetchedAt: Date.now(),
  };

  return { items: enriched, backdrops: cachedCatalog.backdrops };
}
