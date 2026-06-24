import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { PluginManifest } from "@/lib/plugin/runner";

// GET /api/plugins - List all plugins
export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    
    // Fetch all active system plugins
    const allPlugins = await prisma.plugin.findMany({
      where: { status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
    });

    if (!user) {
      // Return list of plugins without user-specific configuration
      return NextResponse.json({
        plugins: allPlugins.map((p) => ({
          ...p,
          installed: true, // Default to true for anonymous preview
        })),
      });
    }

    // Fetch user plugin configurations
    const userConfigs = await prisma.userPluginConfig.findMany({
      where: { userId: user.userId },
    });

    const userConfigsMap = new Map(
      userConfigs.map((c) => [c.pluginId, c.installed])
    );

    const mergedPlugins = allPlugins.map((plugin) => {
      // If the user config exists, use its installation state.
      // Otherwise, default to true (if standard plugin) or false.
      const userInstalled = userConfigsMap.has(plugin.id)
        ? userConfigsMap.get(plugin.id)
        : true; // Automatically install existing active plugins for new users
        
      return {
        ...plugin,
        installed: userInstalled,
      };
    });

    return NextResponse.json({ plugins: mergedPlugins });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/plugins - Install/Register a plugin (Locked by System Policy)
export async function POST(req: NextRequest) {
  return NextResponse.json(
    { error: "Plugin installation is locked by system policy. Only pre-registered system plugins are allowed." },
    { status: 403 }
  );
}

// DELETE /api/plugins - Uninstall/Toggle plugin
export async function DELETE(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const pluginId = searchParams.get("pluginId");

    if (!pluginId) {
      return NextResponse.json({ error: "Missing pluginId parameter" }, { status: 400 });
    }

    // Prevent uninstalling Cinemeta, Torrentio, Torrent Catalogs, or Anime Kitsu
    if (pluginId === "org.cinemeta" || pluginId === "torrentio" || pluginId === "com.stremio.torrentio.catalog.addon" || pluginId === "community.anime.kitsu") {
      return NextResponse.json(
        { error: "System addons are locked and cannot be uninstalled." },
        { status: 403 }
      );
    }

    // Deactivate user-specific config instead of deleting the plugin globally
    await prisma.userPluginConfig.upsert({
      where: {
        userId_pluginId: {
          userId: user.userId,
          pluginId,
        },
      },
      update: { installed: false },
      create: {
        userId: user.userId,
        pluginId,
        installed: false,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
