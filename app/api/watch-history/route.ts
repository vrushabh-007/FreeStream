import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

// GET /api/watch-history - Get watch history for continue watching
export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      // For guest users, return empty watch history or standard response
      return NextResponse.json({ history: [] });
    }

    const history = await prisma.watchHistory.findMany({
      where: { userId: user.userId },
      orderBy: { lastWatchedAt: "desc" },
      take: 12,
    });

    return NextResponse.json({ history });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/watch-history - Update watch history progress
export async function POST(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { mediaType, mediaId, title, poster, progress, duration, episodeId, season, episode, streamUrl, pluginId } = body;

    if (!mediaType || !mediaId || !title || progress === undefined || !duration) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Upsert watch history progress
    const historyItem = await prisma.watchHistory.upsert({
      where: {
        userId_mediaType_mediaId_episodeId: {
          userId: user.userId,
          mediaType,
          mediaId,
          episodeId: episodeId || "",
        },
      },
      update: {
        progress,
        duration,
        streamUrl,
        pluginId,
        lastWatchedAt: new Date(),
      },
      create: {
        userId: user.userId,
        mediaType,
        mediaId,
        title,
        poster,
        progress,
        duration,
        episodeId: episodeId || "",
        season,
        episode,
        streamUrl,
        pluginId,
      },
    });

    return NextResponse.json({ success: true, historyItem });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
