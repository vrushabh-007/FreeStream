import vm from "node:vm";
import { cacheGet, cacheSet } from "../redis";
import { prisma } from "../prisma";

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description?: string;
  icon?: string;
  resources: string[]; // e.g. ["catalog", "meta", "stream"]
  types: string[];     // e.g. ["movie", "series", "anime", "live"]
  catalogs: {
    id: string;
    type: string;
    name: string;
    extra?: { name: string; options?: string[]; required?: boolean }[];
  }[];
}

export interface CatalogItem {
  id: string;
  type: string;
  name: string;
  poster?: string;
  background?: string;
  description?: string;
}

export interface MetaItem extends CatalogItem {
  genres?: string[];
  releaseInfo?: string;
  director?: string[];
  cast?: string[];
  imdbRating?: string;
  videos?: {
    id: string;
    title: string;
    released?: string;
    season?: number;
    episode?: number;
    thumbnail?: string;
  }[];
}

export interface StreamItem {
  name: string;      // Name of stream provider/resolution (e.g. "FreeStream 1080p")
  title: string;     // Detailed title/info (e.g. "Direct HLS - Multi Sub")
  url?: string;      // Direct video stream URL (MP4, HLS, Dash)
  ytId?: string;     // YouTube video ID if trailer
  infoHash?: string; // Torrent infohash (requires companion service)
  fileIndex?: number;
  behaviorHints?: Record<string, any>;
}

// Executes a remote HTTP plugin request
export async function executeRemotePlugin(
  manifestUrl: string,
  resource: "catalog" | "meta" | "stream",
  type: string,
  id: string, // catalogId for catalogs, mediaId/episodeId for meta/stream
  extraArgs: Record<string, string> = {}
): Promise<any> {
  const cleanManifestUrl = manifestUrl.replace(/\/manifest\.json$/, "");
  
  // Construct parameters URL
  let extraPath = "";
  if (resource === "catalog") {
    // Append extra parameters like search or genre
    if (extraArgs.search) {
      extraPath = `/search=${encodeURIComponent(extraArgs.search)}`;
    } else {
      const extraParts = Object.entries(extraArgs)
        .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
        .join("&");
      if (extraParts) {
        extraPath = `/${extraParts}`;
      }
    }
  }

  // Format of Stremio endpoint: {url}/{resource}/{type}/{id}{extraPath}.json
  const requestUrl = `${cleanManifestUrl}/${resource}/${type}/${id}${extraPath}.json`;
  
  // Try retrieving from Redis cache first
  const cacheKey = `plugin_req:${requestUrl}`;
  const cached = await cacheGet(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {
      // Ignore parse failure
    }
  }

  try {
    const res = await fetch(requestUrl, {
      headers: { "User-Agent": "FreeStream/1.0.0" },
      signal: AbortSignal.timeout(6000), // Avoid hanging requests
    });

    if (!res.ok) {
      console.warn(`Plugin endpoint returned ${res.status}: ${requestUrl}`);
      return null;
    }

    const data = await res.json();
    
    // Cache successful requests: catalog (30 min), meta (1 hour), stream (5 min)
    let ttl = 300;
    if (resource === "catalog") ttl = 1800;
    if (resource === "meta") ttl = 3600;
    
    await cacheSet(cacheKey, JSON.stringify(data), ttl);
    return data;
  } catch (err: any) {
    console.error(`Error calling remote plugin [${requestUrl}]:`, err.message || err);
    return null;
  }
}

// Sandbox execution context for local JS-based plugins
export async function executeLocalSandboxPlugin(
  pluginCode: string,
  resource: "catalog" | "meta" | "stream",
  type: string,
  id: string,
  extraArgs: Record<string, string> = {}
): Promise<any> {
  let result: any = null;

  // Sandbox setup
  const sandbox = {
    console: {
      log: (...args: any[]) => console.log("[Plugin Sandbox Log]:", ...args),
      error: (...args: any[]) => console.error("[Plugin Sandbox Error]:", ...args),
    },
    fetch: fetch,
    setTimeout: setTimeout,
    Promise: Promise,
    // Methods inside sandbox to return response
    resolve: (val: any) => {
      result = val;
    },
  };

  const context = vm.createContext(sandbox);

  // Wrapped code that executes and resolves the query
  const executionCode = `
    (async () => {
      try {
        ${pluginCode}
        
        // The script must define 'handler' or export catalog/meta/stream functions
        if (typeof handler === 'function') {
          const res = await handler("${resource}", "${type}", "${id}", ${JSON.stringify(extraArgs)});
          resolve(res);
        } else if (typeof getPluginHandler === 'function') {
          const handlerInstance = getPluginHandler();
          const res = await handlerInstance("${resource}", "${type}", "${id}", ${JSON.stringify(extraArgs)});
          resolve(res);
        } else {
          resolve({ error: "Plugin does not expose a standard handler function." });
        }
      } catch (err) {
        resolve({ error: err.message || err.toString() });
      }
    })();
  `;

  try {
    vm.runInContext(executionCode, context, {
      timeout: 2000, // Strict 2 seconds execution timeout
    });
    
    // Simple delay to let asynchronous sandbox code resolve
    let waitAttempts = 0;
    while (result === null && waitAttempts < 20) {
      await new Promise((r) => setTimeout(r, 100));
      waitAttempts++;
    }
    
    return result;
  } catch (err: any) {
    console.error("Local sandbox script crashed:", err.message || err);
    return { error: "Sandbox runtime error: " + err.message };
  }
}

// Fetches plugin details and runs either local or remote executor
export async function executePlugin(
  pluginId: string,
  resource: "catalog" | "meta" | "stream",
  type: string,
  id: string,
  extraArgs: Record<string, string> = {}
): Promise<any> {
  const plugin = await prisma.plugin.findUnique({
    where: { id: pluginId },
  });

  if (!plugin || plugin.status !== "ACTIVE") {
    return null;
  }

  // Check if it is a local plugin (denoted by local script storage instead of standard remote manifest url)
  if (plugin.manifestUrl.startsWith("local://")) {
    // Local script code can be stored in the config / metadata field
    const localPluginConfig = await prisma.userPluginConfig.findFirst({
      where: { pluginId: plugin.id },
    });
    if (!localPluginConfig || !localPluginConfig.config) return null;
    try {
      const parsedConfig = JSON.parse(localPluginConfig.config);
      if (!parsedConfig.code) return null;
      return await executeLocalSandboxPlugin(parsedConfig.code, resource, type, id, extraArgs);
    } catch {
      return null;
    }
  }

  // Default: Execute remote Stremio addon
  return await executeRemotePlugin(plugin.manifestUrl, resource, type, id, extraArgs);
}
