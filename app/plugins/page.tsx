"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Cpu, Download, Plus, Trash2, ShieldAlert, Sparkles, HelpCircle, FileCode } from "lucide-react";

export default function Plugins() {
  const { authenticated, loading: authLoading } = useAuth();
  
  const [plugins, setPlugins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Form States
  const [manifestUrl, setManifestUrl] = useState("");
  const [installError, setInstallError] = useState("");
  const [installSuccess, setInstallSuccess] = useState("");
  const [installLoading, setInstallLoading] = useState(false);

  // Local Plugin Script States
  const [localName, setLocalName] = useState("");
  const [localId, setLocalId] = useState("");
  const [localCode, setLocalCode] = useState(
    `// FreeStream Sandboxed Local Plugin\n` +
    `// Exposes standard catalog, metadata, or stream results.\n\n` +
    `function getPluginHandler() {\n` +
    `  return async function(resource, type, id, extra) {\n` +
    `    console.log("Handling local request:", resource, type, id);\n` +
    `    \n` +
    `    if (resource === "catalog") {\n` +
    `      return {\n` +
    `        metas: [\n` +
    `          {\n` +
    `            id: "local-vid-1",\n` +
    `            name: "Local Test Video",\n` +
    `            type: "movie",\n` +
    `            poster: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?q=80&w=400"\n` +
    `          }\n` +
    `        ]\n` +
    `      };\n` +
    `    }\n` +
    `    \n` +
    `    if (resource === "stream") {\n` +
    `      return {\n` +
    `        streams: [\n` +
    `          {\n` +
    `            name: "Local HLS Stream",\n` +
    `            title: "Direct link",\n` +
    `            url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"\n` +
    `          }\n` +
    `        ]\n` +
    `      };\n` +
    `    }\n` +
    `    \n` +
    `    return null;\n` +
    `  };\n` +
    `}`
  );
  const [activeTab, setActiveTab] = useState<"installed" | "install" | "sandbox">("installed");

  const loadPlugins = async () => {
    try {
      const res = await fetch("/api/plugins");
      if (res.ok) {
        const data = await res.json();
        setPlugins(data.plugins || []);
      }
    } catch (err) {
      console.error("Failed to load plugins:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlugins();
  }, []);

  const handleInstallRemote = async (e: React.FormEvent) => {
    e.preventDefault();
    setInstallError("");
    setInstallSuccess("");
    setInstallLoading(true);

    try {
      const res = await fetch("/api/plugins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manifestUrl }),
      });

      const data = await res.json();
      if (!res.ok) {
        setInstallError(data.error || "Failed to install plugin");
      } else {
        setInstallSuccess(`Successfully installed: ${data.plugin.name}`);
        setManifestUrl("");
        loadPlugins();
      }
    } catch {
      setInstallError("Failed to communicate with the addon server");
    } finally {
      setInstallLoading(false);
    }
  };

  const handleInstallLocal = async (e: React.FormEvent) => {
    e.preventDefault();
    setInstallError("");
    setInstallSuccess("");
    setInstallLoading(true);

    if (!localName || !localId) {
      setInstallError("Please specify plugin name and identifier");
      setInstallLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/plugins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isLocal: true,
          localManifest: {
            id: localId,
            name: localName,
            version: "1.0.0",
          },
          localCode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setInstallError(data.error || "Failed to install local plugin");
      } else {
        setInstallSuccess(`Deployed Sandboxed Plugin: ${data.plugin.name}`);
        setLocalName("");
        setLocalId("");
        loadPlugins();
        setActiveTab("installed");
      }
    } catch {
      setInstallError("Failed to deploy script");
    } finally {
      setInstallLoading(false);
    }
  };

  const handleUninstall = async (pluginId: string) => {
    if (!confirm("Are you sure you want to deactivate this plugin?")) return;

    try {
      const res = await fetch(`/api/plugins?pluginId=${pluginId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        loadPlugins();
      }
    } catch (err) {
      console.error("Failed to uninstall plugin:", err);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="space-y-6 animate-pulse pt-6">
        <div className="h-8 w-48 bg-white/[0.05] rounded-md" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-white/[0.03] border border-white/[0.05] rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center max-w-md mx-auto space-y-4">
        <div className="p-4 bg-white/[0.03] border border-white/[0.05] rounded-full">
          <ShieldAlert className="w-8 h-8 text-primary" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white">Plugin Access Restricted</h2>
          <p className="text-sm text-muted-foreground">
            Sign in to install, write, and manage streaming source channels or plugins for your profile.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pt-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-wide text-glow">
          Plugins Manager
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Extend catalog shelves and stream options using sandboxed JS scripts or Stremio manifest endpoints.
        </p>
      </div>

      {/* Locked System Addons List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plugins.length > 0 ? (
          plugins
            .filter((p) => p.installed)
            .map((plugin) => {
              const isSystemAddon = plugin.id === "org.cinemeta" || plugin.id === "torrentio" || plugin.id === "com.stremio.torrentio.catalog.addon" || plugin.id === "community.anime.kitsu";
              return (
                <div
                  key={plugin.id}
                  className="bg-card border border-white/[0.06] p-5 rounded-2xl flex flex-col justify-between hover:border-primary/40 transition-all group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-white group-hover:text-primary transition-colors">
                        {plugin.name}
                      </h3>
                      <span className="text-[10px] bg-white/[0.06] border border-white/[0.08] text-gray-300 px-2 py-0.5 rounded-full font-medium">
                        v{plugin.version}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed font-medium">
                      {plugin.description || "No description provided."}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-white/[0.04] mt-4">
                    <span className="text-[9px] text-muted-foreground truncate max-w-[150px]">
                      Source: {plugin.id === "org.cinemeta" ? "TMDB Catalog" : "Stream Provider"}
                    </span>
                    {!isSystemAddon ? (
                      <button
                        onClick={() => handleUninstall(plugin.id)}
                        className="text-red-400 hover:text-red-300 hover:bg-red-500/10 p-2 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Uninstall</span>
                      </button>
                    ) : (
                      <span className="text-[9px] text-primary/95 border border-primary/20 bg-primary/5 px-3 py-1 rounded-full font-bold uppercase tracking-wider">
                        Locked Addon
                      </span>
                    )}
                  </div>
                </div>
              );
            })
        ) : (
          <div className="col-span-full py-16 flex flex-col items-center justify-center text-center space-y-4 border border-dashed border-white/[0.05] rounded-2xl">
            <Cpu className="w-12 h-12 text-muted-foreground/30" />
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white">No active plugins</h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                System addons are loading...
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
