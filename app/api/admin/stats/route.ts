import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { redis } from "@/lib/redis";

export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    
    // Authorization Check
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }

    // Fetch Stats
    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const pluginsCount = await prisma.plugin.count();
    const historyCount = await prisma.watchHistory.count();
    const watchlistCount = await prisma.watchlist.count();

    // Check Redis Status
    let redisStatus = "offline";
    if (redis) {
      try {
        const ping = await redis.ping();
        if (ping === "PONG") redisStatus = "online";
      } catch {
        redisStatus = "error";
      }
    }

    return NextResponse.json({
      stats: {
        users,
        pluginsCount,
        historyCount,
        watchlistCount,
        redisStatus,
        databaseStatus: "online", // If this route loads, DB connection works
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/admin/stats - Manage user roles
export async function POST(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }

    const { targetUserId, action } = await req.json();

    if (!targetUserId || !action) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (action === "promote") {
      await prisma.user.update({
        where: { id: targetUserId },
        data: { role: "ADMIN" },
      });
    } else if (action === "demote") {
      // Prevent self-demotion
      if (targetUserId === user.userId) {
        return NextResponse.json({ error: "Cannot demote yourself" }, { status: 400 });
      }
      await prisma.user.update({
        where: { id: targetUserId },
        data: { role: "USER" },
      });
    } else if (action === "delete") {
      if (targetUserId === user.userId) {
        return NextResponse.json({ error: "Cannot delete yourself" }, { status: 400 });
      }
      await prisma.user.delete({
        where: { id: targetUserId },
      });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
