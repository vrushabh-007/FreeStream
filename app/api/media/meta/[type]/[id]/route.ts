import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { executePlugin } from "@/lib/plugin/runner";

// Mock metadata detailed information
const MOCK_DETAILS: Record<string, any> = {
  "bbb-movie": {
    id: "bbb-movie",
    type: "movie",
    name: "Big Buck Bunny",
    poster: "https://upload.wikimedia.org/wikipedia/commons/c/c5/Big_Buck_Bunny_Main_Poster.jpg",
    background: "https://peach.blender.org/wp-content/uploads/title_anouncement.jpg",
    description: "A large and lovable rabbit deals with three mischievous rodents. When they damage his beloved garden, he decides to teach them a lesson they will never forget.",
    genres: ["Animation", "Comedy", "Short"],
    releaseInfo: "2008",
    director: ["Sacha Goedegebure"],
    cast: ["Bunny", "Frank the Flying Squirrel", "Rinky the Red Squirrel"],
    imdbRating: "8.1",
  },
  "sintel-movie": {
    id: "sintel-movie",
    type: "movie",
    name: "Sintel",
    poster: "https://durian.blender.org/wp-content/uploads/2010/10/sintel_poster_v2_small.jpg",
    background: "https://durian.blender.org/wp-content/uploads/2010/05/banner.jpg",
    description: "Sintel is an independently produced short film, initiated by the Blender Foundation. Sintel's quest to rescue her baby dragon pet takes her on a long, arduous journey.",
    genres: ["Animation", "Fantasy", "Short"],
    releaseInfo: "2010",
    director: ["Colin Levy"],
    cast: ["Sintel", "Scales the Dragon"],
    imdbRating: "7.7",
  },
  "tears-movie": {
    id: "tears-movie",
    type: "movie",
    name: "Tears of Steel",
    poster: "https://mango.blender.org/wp-content/uploads/2012/09/poster_tears_of_steel_600.jpg",
    background: "https://mango.blender.org/wp-content/uploads/2012/03/flight_082.jpg",
    description: "A sci-fi short film set in an alternate futuristic Amsterdam where a group of scientists try to save the world from destructive giant robots using a giant laser array.",
    genres: ["Sci-Fi", "Action", "Animation"],
    releaseInfo: "2012",
    director: ["Ian Hubert"],
    cast: ["Derek de Lint", "Rogier Schippers"],
    imdbRating: "7.2",
  },
  "cosmos-series": {
    id: "cosmos-series",
    type: "series",
    name: "Cosmos Laundromat",
    poster: "https://cloud.blender.org/p/cosmos-laundromat/56c70b44c3756e18f2d59cf0/keyart-medium.jpg",
    background: "https://cloud.blender.org/p/cosmos-laundromat/56c70b44c3756e18f2d59cf0/keyart-large.jpg",
    description: "On a desolate island, a suicidal sheep named Franck meets a quirky salesman, who offers him the deal of a lifetime: to travel through different worlds in search of a soul.",
    genres: ["Animation", "Comedy", "Short", "Sci-Fi"],
    releaseInfo: "2015",
    director: ["Mathieu Auvray"],
    cast: ["Franck the Sheep", "Victor"],
    imdbRating: "8.0",
    videos: [
      {
        id: "cosmos-ep1",
        title: "First Cycle - Franck's Sheep Form",
        released: "2015-08-10",
        season: 1,
        episode: 1,
        thumbnail: "https://cloud.blender.org/p/cosmos-laundromat/56c70b44c3756e18f2d59cf0/keyart-medium.jpg",
      },
      {
        id: "cosmos-ep2",
        title: "Second Cycle - Franck the Dragonfly",
        released: "2015-08-12",
        season: 1,
        episode: 2,
        thumbnail: "https://cloud.blender.org/p/cosmos-laundromat/56c70b44c3756e18f2d59cf0/keyart-medium.jpg",
      },
    ],
  },
};

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ type: string; id: string }> }
) {
  try {
    const { type, id } = await params;
    
    // Check local mock database first
    if (MOCK_DETAILS[id]) {
      return NextResponse.json({ meta: MOCK_DETAILS[id] });
    }

    const user = await getUserFromRequest(req);
    
    // Query active plugins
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

    // Query active plugins for metadata
    for (const plugin of plugins) {
      try {
        const data = await executePlugin(plugin.id, "meta", type, id);
        if (data && data.meta) {
          // Add default fields if missing
          return NextResponse.json({
            meta: {
              id: data.meta.id,
              type: data.meta.type || type,
              name: data.meta.name,
              poster: data.meta.poster,
              background: data.meta.background,
              description: data.meta.description || "",
              genres: data.meta.genres || [],
              releaseInfo: data.meta.releaseInfo || "",
              director: data.meta.director || [],
              cast: data.meta.cast || [],
              imdbRating: data.meta.imdbRating || "",
              videos: data.meta.videos || [],
            },
          });
        }
      } catch (err) {
        console.error(`Error fetching meta from plugin ${plugin.id}:`, err);
      }
    }

    return NextResponse.json({ error: "Metadata not found" }, { status: 404 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
