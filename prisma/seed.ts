import { prisma } from "../lib/prisma";
import bcrypt from "bcryptjs";

async function main() {
  console.log("Seeding database with default settings...");

  // Create default admin user
  const adminEmail = "admin@freestream.com";
  const adminPassword = "adminpassword"; // Change in production
  
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  let adminUser;
  if (!existingAdmin) {
    console.log("Creating default administrator account...");
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    adminUser = await prisma.user.create({
      data: {
        email: adminEmail,
        username: "admin",
        password: passwordHash,
        role: "ADMIN",
        profiles: {
          create: {
            name: "Administrator",
            avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=admin",
            settings: JSON.stringify({ theme: "dark", subtitleSize: "large" }),
          },
        },
      },
    });
    console.log(`Admin account created! Email: ${adminEmail} | Password: ${adminPassword}`);
  } else {
    console.log("Admin account already exists.");
    adminUser = existingAdmin;
  }

  // Delete all existing plugins and user configs first to ensure clean seed and avoid unique constraint crashes
  console.log("Cleaning old plugin configuration records...");
  await prisma.userPluginConfig.deleteMany({});
  await prisma.plugin.deleteMany({});

  // 1. Cinemeta Addon (TMDB & TVDB based index metadata)
  const defaultPluginId = "org.cinemeta";
  console.log("Registering Cinemeta addon...");
  const cinemeta = await prisma.plugin.create({
    data: {
      id: defaultPluginId,
      name: "Cinemeta",
      version: "3.0.4",
      description: "Exposes official movie and series catalogs & metadata backed by TMDB.",
      manifestUrl: "https://v3-cinemeta.strem.io/manifest.json",
      status: "ACTIVE",
    },
  });

  // Auto-install for admin user
  await prisma.userPluginConfig.create({
    data: {
      userId: adminUser.id,
      pluginId: cinemeta.id,
      installed: true,
    },
  });
  console.log("Cinemeta addon registered and enabled successfully!");

  // 2. Lock Torrentio Stream Provider (Only provider allowed)
  const torrentioId = "torrentio";
  const torrentioUrl = "https://torrentio.strem.fun/providers=yts,eztv,rarbg,1337x,thepiratebay,kickasstorrents,torrentgalaxy,magnetdl,horriblesubs,nyaasi,tokyotosho,anidex%7Clanguage=hindi%7Cqualityfilter=scr,cam%7Climit=1/manifest.json";

  console.log("Registering locked Torrentio addon...");
  const torrentio = await prisma.plugin.create({
    data: {
      id: torrentioId,
      name: "Torrentio Streams (Hindi)",
      version: "1.0.0",
      description: "Locked premium torrent streams provider configured for Hindi audio feeds.",
      manifestUrl: torrentioUrl,
      status: "ACTIVE",
    },
  });

  // Auto-install for admin user
  await prisma.userPluginConfig.create({
    data: {
      userId: adminUser.id,
      pluginId: torrentio.id,
      installed: true,
    },
  });
  console.log("Locked Torrentio addon registered and enabled successfully!");

  // 3. Torrent Catalogs Addon (provides movie/series/anime catalogs based on torrent seeders)
  const catalogAddonId = "com.stremio.torrentio.catalog.addon";
  const catalogAddonUrl = "https://torrent-catalogs.strem.fun/manifest.json";

  console.log("Registering Torrent Catalogs addon...");
  const catalogAddon = await prisma.plugin.create({
    data: {
      id: catalogAddonId,
      name: "Torrent Catalogs",
      version: "1.0.2",
      description: "Provides catalogs for movies/series/anime based on top seeded torrents. Requires Kitsu addon for anime.",
      manifestUrl: catalogAddonUrl,
      status: "ACTIVE",
    },
  });

  // Auto-install for admin user
  await prisma.userPluginConfig.create({
    data: {
      userId: adminUser.id,
      pluginId: catalogAddon.id,
      installed: true,
    },
  });
  console.log("Torrent Catalogs addon registered and enabled successfully!");

  // 4. Anime Kitsu Addon (provides metadata resolution for anime)
  const kitsuAddonId = "community.anime.kitsu";
  const kitsuAddonUrl = "https://anime-kitsu.strem.fun/manifest.json";

  console.log("Registering Anime Kitsu addon...");
  const kitsuAddon = await prisma.plugin.create({
    data: {
      id: kitsuAddonId,
      name: "Anime Kitsu",
      version: "0.0.10",
      description: "Provides anime metadata catalog and details backed by Kitsu.io.",
      manifestUrl: kitsuAddonUrl,
      status: "ACTIVE",
    },
  });

  // Auto-install for admin user
  await prisma.userPluginConfig.create({
    data: {
      userId: adminUser.id,
      pluginId: kitsuAddon.id,
      installed: true,
    },
  });
  console.log("Anime Kitsu addon registered and enabled successfully!");

  console.log("Database seeding completed.");
}

main()
  .catch((e) => {
    console.error("Seeding crashed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
