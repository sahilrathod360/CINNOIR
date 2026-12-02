import { fetchFromTMDB } from "@/services/tmdb";
import { OmdbService, type OmdbNormalizedRatings } from "@/services/omdb";
import { TVmazeService } from "@/services/tvmaze";
import { getVerifiedAwards, type AwardsSummaryResponse } from "@/lib/awards";
import type { TVmazeShowInfo } from "@/types";

export interface UnifiedExternalMetadata {
  tmdbId: number | null;
  imdbId: string | null;
  omdb: OmdbNormalizedRatings;
  awards: AwardsSummaryResponse | null;
  tvmaze: { source: "TVmaze"; showInfo: TVmazeShowInfo | null } | null;
}

/**
 * Resolves verified external IDs (IMDb ID, TVDB ID) from TMDB when missing,
 * ensuring supplementary providers never rely on ambiguous title-only lookups
 * when reliable identifiers exist.
 */
async function resolveExternalIdsFromTmdb(
  type: "movie" | "tv",
  tmdbId: number
): Promise<{ imdbId: string | null; tvdbId: number | null }> {
  try {
    const ext = await fetchFromTMDB<{
      imdb_id?: string | null;
      tvdb_id?: number | null;
    }>(`/${type}/${tmdbId}/external_ids`, {}, 86400);
    return {
      imdbId: ext?.imdb_id || null,
      tvdbId: typeof ext?.tvdb_id === "number" ? ext.tvdb_id : null,
    };
  } catch {
    return { imdbId: null, tvdbId: null };
  }
}

/**
 * Common Provider Integration Layer:
 * - TMDB remains primary catalogue & identity provider
 * - OMDb supplies IMDb, Rotten Tomatoes, Metacritic ratings & external IDs
 * - TVmaze supplies supplementary TV show/episode schedules & metadata
 * - Wikidata supplies verified awards & festival honours
 */
export const ExternalProviders = {
  async getExternalRatings(params: {
    type: "movie" | "tv";
    tmdbId?: number | null;
    imdbId?: string | null;
    title?: string | null;
    year?: number | null;
  }): Promise<OmdbNormalizedRatings> {
    let resolvedImdbId = params.imdbId || null;

    if (!resolvedImdbId && params.tmdbId && Number.isFinite(params.tmdbId)) {
      const ids = await resolveExternalIdsFromTmdb(params.type, params.tmdbId);
      resolvedImdbId = ids.imdbId;
    }

    return OmdbService.getRatings({
      imdbId: resolvedImdbId,
      title: params.title,
      year: params.year,
      type: params.type,
    });
  },

  async getTVSupplementary(params: {
    tmdbId?: number | null;
    imdbId?: string | null;
    tvdbId?: number | null;
    title?: string | null;
    year?: number | null;
  }): Promise<{ source: "TVmaze"; showInfo: TVmazeShowInfo | null }> {
    let imdbId = params.imdbId || undefined;
    let tvdbId = params.tvdbId || undefined;

    if ((!imdbId || !tvdbId) && params.tmdbId && Number.isFinite(params.tmdbId)) {
      const ids = await resolveExternalIdsFromTmdb("tv", params.tmdbId);
      imdbId = imdbId || ids.imdbId || undefined;
      tvdbId = tvdbId || ids.tvdbId || undefined;
    }

    const showInfo = await TVmazeService.findShow({
      imdbId,
      tvdbId,
      title: params.title || undefined,
      year: params.year || undefined,
    });

    return { source: "TVmaze", showInfo };
  },

  async getAwards(entityType: "movie" | "tv" | "person", tmdbId: string | number) {
    return getVerifiedAwards(entityType, String(tmdbId));
  },

  async getEnrichedTitleMetadata(params: {
    type: "movie" | "tv";
    tmdbId: number;
    imdbId?: string | null;
    tvdbId?: number | null;
    title?: string | null;
    year?: number | null;
  }): Promise<UnifiedExternalMetadata> {
    let imdbId = params.imdbId || null;
    let tvdbId = params.tvdbId || null;

    if (!imdbId || (params.type === "tv" && !tvdbId)) {
      const ids = await resolveExternalIdsFromTmdb(params.type, params.tmdbId);
      imdbId = imdbId || ids.imdbId;
      tvdbId = tvdbId || ids.tvdbId;
    }

    const [omdbRes, awardsRes, tvmazeRes] = await Promise.allSettled([
      OmdbService.getRatings({
        imdbId,
        title: params.title,
        year: params.year,
        type: params.type,
      }),
      getVerifiedAwards(params.type, String(params.tmdbId)),
      params.type === "tv"
        ? TVmazeService.findShow({
            imdbId: imdbId || undefined,
            tvdbId: tvdbId || undefined,
            title: params.title || undefined,
            year: params.year || undefined,
          })
        : Promise.resolve(null),
    ]);

    const omdb: OmdbNormalizedRatings =
      omdbRes.status === "fulfilled"
        ? omdbRes.value
        : {
            available: false,
            source: "OMDb",
            imdbId,
            imdbRating: null,
            imdbVotes: null,
            rottenTomatoes: null,
            metacritic: null,
            rated: null,
            awardsSummary: null,
            boxOffice: null,
          };

    return {
      tmdbId: params.tmdbId,
      imdbId: omdb.imdbId || imdbId,
      omdb,
      awards: awardsRes.status === "fulfilled" ? awardsRes.value : null,
      tvmaze:
        params.type === "tv"
          ? {
              source: "TVmaze",
              showInfo: tvmazeRes.status === "fulfilled" ? tvmazeRes.value : null,
            }
          : null,
    };
  },
};
