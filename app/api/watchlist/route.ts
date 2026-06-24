import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

// GET /api/watchlist - Get user's bookmarked favorites
export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ watchlist: [] });
    }

    const watchlist = await prisma.watchlist.findMany({
      where: { userId: user.userId },
      orderBy: { addedAt: "desc" },
    });

    return NextResponse.json({ watchlist });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/watchlist - Add item to watchlist
export async function POST(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { mediaType, mediaId, title, poster } = await req.json();

    if (!mediaType || !mediaId || !title) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const watchlistItem = await prisma.watchlist.upsert({
      where: {
        userId_mediaType_mediaId: {
          userId: user.userId,
          mediaType,
          mediaId,
        },
      },
      update: {},
      create: {
        userId: user.userId,
        mediaType,
        mediaId,
        title,
        poster,
      },
    });

    return NextResponse.json({ success: true, watchlistItem });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE /api/watchlist - Remove item from watchlist
export async function DELETE(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const mediaType = searchParams.get("mediaType");
    const mediaId = searchParams.get("mediaId");

    if (!mediaType || !mediaId) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    await prisma.watchlist.delete({
      where: {
        userId_mediaType_mediaId: {
          userId: user.userId,
          mediaType,
          mediaId,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
