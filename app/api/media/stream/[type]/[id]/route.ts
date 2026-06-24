import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { executePlugin, StreamItem } from "@/lib/plugin/runner";

// Mock streaming links for beautiful preview experience
const MOCK_STREAMS: Record<string, StreamItem[]> = {
  "bbb-movie": [
    {
      name: "FreeStream HLS (1080p)",
      title: "Adaptive Streaming - High Quality",
      url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    },
    {
      name: "Google GCS Mirror (720p)",
      title: "Direct MP4 Download Stream",
      url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    },
    {
      name: "Torrent Magnet (720p)",
      title: "P2P Stream - Requires FreeStream Local Service",
      infoHash: "dd8255ecdc7ca55fb0bbf81323d87062db1f6d1c", // Standard Big Buck Bunny magnet hash
    },
  ],
  "sintel-movie": [
    {
      name: "FreeStream Mirror (720p)",
      title: "Direct MP4 - Blender Foundation",
      url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    },
  ],
  "tears-movie": [
    {
      name: "FreeStream Mirror (1080p)",
      title: "Direct MP4 - Sci-Fi CGI",
      url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    },
  ],
  "cosmos-ep1": [
    {
      name: "Blender Cloud (1080p)",
      title: "Episode 1 - Direct HLS",
      url: "https://multimedia-test-streams.s3.amazonaws.com/hls/cosmos/cosmos.m3u8",
    },
    {
      name: "Google Mirror (720p)",
      title: "Direct MP4 Stream",
      url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
    },
  ],
  "cosmos-ep2": [
    {
      name: "Google Mirror (720p)",
      title: "Episode 2 - Direct MP4 Stream",
      url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    },
  ],
};

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ type: string; id: string }> }
) {
  try {
    const { type, id } = await params;

    // Check mock database first
    if (MOCK_STREAMS[id]) {
      return NextResponse.json({ streams: MOCK_STREAMS[id] });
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

    const streams: StreamItem[] = [];

    // Query active plugins in parallel for streaming options
    const streamPromises = plugins.map(async (plugin) => {
      try {
        const data = await executePlugin(plugin.id, "stream", type, id);
        if (data && data.streams && Array.isArray(data.streams)) {
          return data.streams.map((s: any) => ({
            name: s.name || plugin.name,
            title: s.title || "External Stream Source",
            url: s.url,
            ytId: s.ytId,
            infoHash: s.infoHash,
            fileIndex: s.fileIndex,
            behaviorHints: s.behaviorHints,
          }));
        }
      } catch (err) {
        console.error(`Stream fetch error for plugin ${plugin.id}:`, err);
      }
      return [];
    });

    const results = await Promise.all(streamPromises);
    streams.push(...results.flat());

    return NextResponse.json({ streams });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
