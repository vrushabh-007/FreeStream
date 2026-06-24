import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { executePlugin } from "@/lib/plugin/runner";

// MOCK DATA for robust out-of-the-box Netflix-like WOW user experience
const FALLBACK_CATALOG = [
  {
    name: "Featured Movies (Public Domain)",
    items: [
      {
        id: "bbb-movie",
        type: "movie",
        name: "Big Buck Bunny",
        poster: "https://upload.wikimedia.org/wikipedia/commons/c/c5/Big_Buck_Bunny_Main_Poster.jpg",
        background: "https://peach.blender.org/wp-content/uploads/title_anouncement.jpg",
        description: "A large and lovable rabbit deals with three mischievous rodents.",
      },
      {
        id: "sintel-movie",
        type: "movie",
        name: "Sintel",
        poster: "https://durian.blender.org/wp-content/uploads/2010/10/sintel_poster_v2_small.jpg",
        background: "https://durian.blender.org/wp-content/uploads/2010/05/banner.jpg",
        description: "A young woman searches for her pet dragon, Sintel.",
      },
      {
        id: "tears-movie",
        type: "movie",
        name: "Tears of Steel",
        poster: "https://mango.blender.org/wp-content/uploads/2012/09/poster_tears_of_steel_600.jpg",
        background: "https://mango.blender.org/wp-content/uploads/2012/03/flight_082.jpg",
        description: "A science-fiction movie set in an alternate Amsterdam.",
      },
    ],
  },
  {
    name: "Trending Series (Fallbacks)",
    items: [
      {
        id: "cosmos-series",
        type: "series",
        name: "Cosmos Laundromat",
        poster: "https://cloud.blender.org/p/cosmos-laundromat/56c70b44c3756e18f2d59cf0/keyart-medium.jpg",
        background: "https://cloud.blender.org/p/cosmos-laundromat/56c70b44c3756e18f2d59cf0/keyart-large.jpg",
        description: "Franck, a depressed sheep, meets a salesman who offers him a fresh start.",
      },
    ],
  },
];

export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    
    // Get all active plugins
    let plugins = await prisma.plugin.findMany({
      where: { status: "ACTIVE" },
    });

    // If user is authenticated, filter plugins by user settings
    if (user) {
      const userConfigs = await prisma.userPluginConfig.findMany({
        where: { userId: user.userId, installed: true },
      });
      const installedPluginIds = new Set(userConfigs.map((c) => c.pluginId));
      // Standard plugins installed by default
      plugins = plugins.filter((p) => installedPluginIds.has(p.id));
    }

    if (plugins.length === 0) {
      // Fall back to clean mockup catalogs for immediate aesthetic wow factor
      return NextResponse.json({ shelves: FALLBACK_CATALOG });
    }

    const shelves: { name: string; items: any[] }[] = [];

    // Query active plugins in parallel for both movies and series
    const catalogPromises = plugins.flatMap((plugin) => {
      if (plugin.id === "com.stremio.torrentio.catalog.addon") {
        // 1. Fetch Top Seeded Movies
        const moviePromise = executePlugin(plugin.id, "catalog", "movie", "top-movies")
          .then((data) => {
            if (data && data.metas && data.metas.length > 0) {
              return {
                shelfName: "Top Seeded Movies",
                items: data.metas.slice(0, 40).map((m: any) => ({
                  id: m.id,
                  type: m.type || "movie",
                  name: m.name,
                  poster: m.poster,
                  background: m.background,
                  description: m.description,
                })),
              };
            }
            return null;
          })
          .catch(() => null);

        // 2. Fetch Top Seeded TV Series
        const seriesPromise = executePlugin(plugin.id, "catalog", "series", "top-series")
          .then((data) => {
            if (data && data.metas && data.metas.length > 0) {
              return {
                shelfName: "Top Seeded TV Series",
                items: data.metas.slice(0, 40).map((m: any) => ({
                  id: m.id,
                  type: m.type || "series",
                  name: m.name,
                  poster: m.poster,
                  background: m.background,
                  description: m.description,
                })),
              };
            }
            return null;
          })
          .catch(() => null);

        // 3. Fetch Top Seeded Anime
        const animePromise = executePlugin(plugin.id, "catalog", "anime", "top-anime")
          .then((data) => {
            if (data && data.metas && data.metas.length > 0) {
              return {
                shelfName: "Top Seeded Anime",
                items: data.metas.slice(0, 40).map((m: any) => ({
                  id: m.id,
                  type: m.type || "series", // Map to series format so details page routes properly
                  name: m.name,
                  poster: m.poster,
                  background: m.background,
                  description: m.description,
                })),
              };
            }
            return null;
          })
          .catch(() => null);

        return [moviePromise, seriesPromise, animePromise];
      }

      if (plugin.id === "community.anime.kitsu") {
        // Fetch Kitsu Trending Anime
        const kitsuAnimePromise = executePlugin(plugin.id, "catalog", "anime", "kitsu-anime-trending")
          .then((data) => {
            if (data && data.metas && data.metas.length > 0) {
              return {
                shelfName: "Trending Anime",
                items: data.metas.slice(0, 40).map((m: any) => ({
                  id: m.id,
                  type: m.type || "series", // Map to series
                  name: m.name,
                  poster: m.poster,
                  background: m.background,
                  description: m.description,
                })),
              };
            }
            return null;
          })
          .catch(() => null);

        return [kitsuAnimePromise];
      }

      // Default plugins (e.g. Cinemeta)
      // 1. Fetch Movies catalog
      const moviePromise = executePlugin(plugin.id, "catalog", "movie", "top")
        .then((data) => {
          if (data && data.metas && data.metas.length > 0) {
            return {
              shelfName: plugin.id === "org.cinemeta" ? "Popular Movies" : `${plugin.name} - Movies`,
              items: data.metas.slice(0, 40).map((m: any) => ({
                id: m.id,
                type: m.type || "movie",
                name: m.name,
                poster: m.poster,
                background: m.background,
                description: m.description,
              })),
            };
          }
          return null;
        })
        .catch(() => null);

      // 2. Fetch Series catalog
      const seriesPromise = executePlugin(plugin.id, "catalog", "series", "top")
        .then((data) => {
          if (data && data.metas && data.metas.length > 0) {
            return {
              shelfName: plugin.id === "org.cinemeta" ? "Popular TV Series" : `${plugin.name} - TV Series`,
              items: data.metas.slice(0, 40).map((m: any) => ({
                id: m.id,
                type: m.type || "series",
                name: m.name,
                poster: m.poster,
                background: m.background,
                description: m.description,
              })),
            };
          }
          return null;
        })
        .catch(() => null);

      return [moviePromise, seriesPromise];
    });

    const results = await Promise.all(catalogPromises);
    const validShelves = results.filter((s) => s !== null) as { shelfName: string; items: any[] }[];

    validShelves.forEach((vs) => {
      shelves.push({ name: vs.shelfName, items: vs.items });
    });

    // If active plugins returned nothing, add fallbacks to prevent empty view
    if (shelves.length === 0) {
      shelves.push(...FALLBACK_CATALOG);
    }

    return NextResponse.json({ shelves });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
