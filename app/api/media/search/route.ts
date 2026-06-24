import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { executePlugin } from "@/lib/plugin/runner";

// Mock metadata for search fallbacks
const MOCK_ITEMS = [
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
  {
    id: "cosmos-series",
    type: "series",
    name: "Cosmos Laundromat",
    poster: "https://cloud.blender.org/p/cosmos-laundromat/56c70b44c3756e18f2d59cf0/keyart-medium.jpg",
    background: "https://cloud.blender.org/p/cosmos-laundromat/56c70b44c3756e18f2d59cf0/keyart-large.jpg",
    description: "Franck, a depressed sheep, meets a salesman who offers him a fresh start.",
  },
];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q");

    if (!query) {
      return NextResponse.json({ results: [] });
    }

    const user = await getUserFromRequest(req);
    
    // Get all active plugins
    let plugins = await prisma.plugin.findMany({
      where: { status: "ACTIVE" },
    });

    if (user) {
      const userConfigs = await prisma.userPluginConfig.findMany({
        where: { userId: user.userId, installed: true },
      });
      const installedPluginIds = new Set(userConfigs.map((c) => c.pluginId));
      plugins = plugins.filter((p) => installedPluginIds.has(p.id));
    }

    let results: any[] = [];

    if (plugins.length > 0) {
      // Query active plugins in parallel for search
      const searchPromises = plugins.flatMap((plugin) => {
        const promises: Promise<any[]>[] = [];

        if (plugin.id === "org.cinemeta") {
          // Query Cinemeta movie search
          promises.push(
            executePlugin(plugin.id, "catalog", "movie", "top", { search: query })
              .then((data) => (data && data.metas ? data.metas : []))
              .catch(() => [])
          );
          // Query Cinemeta series search
          promises.push(
            executePlugin(plugin.id, "catalog", "series", "top", { search: query })
              .then((data) => (data && data.metas ? data.metas : []))
              .catch(() => [])
          );
        } else if (plugin.id === "community.anime.kitsu") {
          // Query Kitsu anime search
          promises.push(
            executePlugin(plugin.id, "catalog", "anime", "kitsu-anime-list", { search: query })
              .then((data) => {
                if (data && data.metas) {
                  return data.metas.map((m: any) => ({
                    ...m,
                    type: m.type || "series", // Map to series
                  }));
                }
                return [];
              })
              .catch(() => [])
          );
        } else {
          // Fallback search for any other custom plugins
          promises.push(
            executePlugin(plugin.id, "catalog", "movie", "search", { search: query })
              .then((data) => (data && data.metas ? data.metas : []))
              .catch(() => [])
          );
        }

        return promises;
      });

      const pluginResults = await Promise.all(searchPromises);
      results = pluginResults.flat();
    }

    // Perform local search fallback over mock database
    const queryLower = query.toLowerCase();
    const localMatches = MOCK_ITEMS.filter(
      (item) =>
        item.name.toLowerCase().includes(queryLower) ||
        item.description.toLowerCase().includes(queryLower)
    );

    // Merge and de-duplicate by item ID
    const merged = [...results, ...localMatches];
    const seenIds = new Set();
    const uniqueResults = merged.filter((item) => {
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });

    return NextResponse.json({ results: uniqueResults });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
