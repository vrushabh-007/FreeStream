"use client";

import React, { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Play, Bookmark, BookmarkCheck, Server, AlertTriangle, ChevronRight, Film } from "lucide-react";
import Link from "next/link";

interface PageProps {
  params: Promise<{ type: string; id: string }>;
}

export default function MediaDetails({ params }: PageProps) {
  const { type, id } = use(params);
  const router = useRouter();
  const { authenticated } = useAuth();

  // Data States
  const [meta, setMeta] = useState<any>(null);
  const [streams, setStreams] = useState<any[]>([]);
  const [selectedEpisode, setSelectedEpisode] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Connection & Watchlist States
  const [serviceOnline, setServiceOnline] = useState(false);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [watchlistLoading, setWatchlistLoading] = useState(false);

  // Fetch Media details and Streams
  useEffect(() => {
    async function loadData() {
      try {
        // Fetch metadata
        const metaRes = await fetch(`/api/media/meta/${type}/${id}`);
        if (!metaRes.ok) throw new Error("Metadata failed to load");
        const metaData = await metaRes.json();
        setMeta(metaData.meta);

        // If series, default to first episode
        if (type === "series" && metaData.meta.videos && metaData.meta.videos.length > 0) {
          setSelectedEpisode(metaData.meta.videos[0]);
        }

        // Check if companion desktop service is running
        try {
          const serviceRes = await fetch("http://127.0.0.1:11470/status", { signal: AbortSignal.timeout(1500) });
          if (serviceRes.ok) {
            setServiceOnline(true);
          }
        } catch {
          setServiceOnline(false);
        }

        // Check watchlist status if authenticated
        if (authenticated) {
          const watchlistRes = await fetch("/api/watchlist");
          if (watchlistRes.ok) {
            const wlData = await watchlistRes.json();
            const exists = (wlData.watchlist || []).some(
              (w: any) => w.mediaId === id && w.mediaType === type
            );
            setInWatchlist(exists);
          }
        }
      } catch (err) {
        console.error("Details page failed to load:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [type, id, authenticated]);

  // Fetch streams when media ID or selected episode changes
  useEffect(() => {
    if (!meta) return;

    async function loadStreams() {
      try {
        // For series, query streams using episode ID
        const streamId = type === "series" && selectedEpisode ? selectedEpisode.id : id;
        const res = await fetch(`/api/media/stream/${type}/${streamId}`);
        if (res.ok) {
          const data = await res.json();
          setStreams(data.streams || []);
        }
      } catch (err) {
        console.error("Failed to load stream list:", err);
      }
    }

    loadStreams();
  }, [meta, selectedEpisode, type, id]);

  const toggleWatchlist = async () => {
    if (!authenticated) {
      alert("Please sign in to manage your library!");
      return;
    }

    setWatchlistLoading(true);
    try {
      if (inWatchlist) {
        const res = await fetch(`/api/watchlist?mediaType=${type}&mediaId=${id}`, {
          method: "DELETE",
        });
        if (res.ok) setInWatchlist(false);
      } else {
        const res = await fetch("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaType: type,
            mediaId: id,
            title: meta.name,
            poster: meta.poster,
          }),
        });
        if (res.ok) setInWatchlist(true);
      }
    } catch (err) {
      console.error("Watchlist modification failed:", err);
    } finally {
      setWatchlistLoading(false);
    }
  };

  const startPlayback = (stream: any) => {
    // Navigate to full-screen theater video player
    const query = new URLSearchParams();
    if (stream.url) query.append("url", stream.url);
    if (stream.infoHash) query.append("magnet", stream.infoHash);
    query.append("name", stream.name);
    query.append("title", stream.title);
    
    // Add history metadata
    query.append("metaId", id);
    query.append("metaType", type);
    query.append("metaName", meta.name);
    query.append("metaPoster", meta.poster || "");

    if (type === "series" && selectedEpisode) {
      query.append("episodeId", selectedEpisode.id);
      query.append("season", selectedEpisode.season.toString());
      query.append("episode", selectedEpisode.episode.toString());
    }

    router.push(`/player/${type}/${id}?${query.toString()}`);
  };

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse pt-6">
        <div className="flex flex-col lg:flex-row gap-8">
          <div className="w-64 aspect-[2/3] bg-white/[0.03] rounded-2xl flex-shrink-0" />
          <div className="flex-1 space-y-4 py-2">
            <div className="h-10 w-96 bg-white/[0.05] rounded-lg" />
            <div className="h-4 w-48 bg-white/[0.03] rounded-md" />
            <div className="space-y-2 pt-4">
              <div className="h-4 w-full bg-white/[0.03] rounded-md" />
              <div className="h-4 w-full bg-white/[0.03] rounded-md" />
              <div className="h-4 w-3/4 bg-white/[0.03] rounded-md" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!meta) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
        <Film className="w-12 h-12 text-red-500" />
        <h3 className="text-xl font-bold text-white">Media Details Unavailable</h3>
        <p className="text-sm text-muted-foreground">This content could not be located on any active plugins.</p>
        <Link href="/discover" className="text-primary hover:underline text-sm font-semibold">
          Return to Discover
        </Link>
      </div>
    );
  }

  return (
    <div className="relative pt-6">
      {/* Blurred Backdrop Poster */}
      <div
        className="absolute -top-16 left-0 right-0 h-[50vh] bg-cover bg-center filter blur-3xl opacity-15 pointer-events-none z-0"
        style={{ backgroundImage: `url(${meta.background || meta.poster})` }}
      />

      <div className="relative z-10 flex flex-col lg:flex-row gap-10">
        {/* Left Side: Poster & Library Buttons */}
        <div className="w-full lg:w-64 flex-shrink-0 space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={meta.poster}
            alt={meta.name}
            className="w-full aspect-[2/3] object-cover rounded-2xl border border-white/[0.08] shadow-2xl"
          />

          {/* Library / Favorite Toggle */}
          <button
            onClick={toggleWatchlist}
            disabled={watchlistLoading}
            className="w-full cursor-pointer flex items-center justify-center gap-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-white py-3 rounded-xl font-semibold text-sm transition-colors"
          >
            {inWatchlist ? (
              <>
                <BookmarkCheck className="w-4 h-4 text-primary fill-primary" />
                <span>In Library</span>
              </>
            ) : (
              <>
                <Bookmark className="w-4 h-4 text-muted-foreground" />
                <span>Add to Library</span>
              </>
            )}
          </button>
        </div>

        {/* Right Side: Metadata Description & Streams */}
        <div className="flex-1 space-y-8">
          <div className="space-y-3">
            {/* Title / Year / Rating */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[10px] bg-primary/20 text-primary border border-primary/30 px-3 py-1 rounded-full uppercase font-bold tracking-wider">
                {meta.type}
              </span>
              {meta.imdbRating && (
                <span className="text-xs bg-yellow-500/10 text-yellow-500 border border-yellow-500/20 px-2 py-0.5 rounded-lg font-bold">
                  ★ {meta.imdbRating}
                </span>
              )}
              {meta.releaseInfo && <span className="text-xs text-muted-foreground">{meta.releaseInfo}</span>}
            </div>

            <h1 className="text-4xl font-extrabold text-white leading-tight text-glow">{meta.name}</h1>

            {meta.genres && meta.genres.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {meta.genres.map((g: string) => (
                  <span key={g} className="text-xs bg-white/[0.04] text-gray-300 border border-white/[0.05] px-2.5 py-1 rounded-lg">
                    {g}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Description */}
          <p className="text-sm text-gray-300 leading-relaxed max-w-3xl">{meta.description}</p>

          {/* Cast / Director */}
          {(meta.director?.length > 0 || meta.cast?.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-white/[0.02] border border-white/[0.04] p-4 rounded-xl max-w-3xl">
              {meta.director?.length > 0 && (
                <div>
                  <span className="text-muted-foreground font-semibold block mb-1">DIRECTOR</span>
                  <span className="text-white font-medium">{meta.director.join(", ")}</span>
                </div>
              )}
              {meta.cast?.length > 0 && (
                <div>
                  <span className="text-muted-foreground font-semibold block mb-1">STARRING CAST</span>
                  <span className="text-white font-medium">{meta.cast.join(", ")}</span>
                </div>
              )}
            </div>
          )}

          {/* Local Service Status Banner */}
          <div className="max-w-3xl">
            {serviceOnline ? (
              <div className="flex items-center gap-2 text-xs bg-green-500/10 text-green-400 border border-green-500/20 p-3 rounded-xl">
                <Server className="w-4 h-4 text-green-400 animate-pulse" />
                <span>FreeStream Local Service is Connected. Torrent streams are enabled.</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 p-3 rounded-xl">
                <AlertTriangle className="w-4 h-4 text-yellow-400" />
                <span>FreeStream Local Service Helper is offline. Torrent streaming is unavailable. Run FreeStreamService.exe to enable.</span>
              </div>
            )}
          </div>

          {/* Series Episode Selector Shelf */}
          {type === "series" && meta.videos && meta.videos.length > 0 && (
            <div className="space-y-3 max-w-3xl">
              <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Select Episode</h3>
              <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar" style={{ scrollbarWidth: "none" }}>
                {meta.videos.map((vid: any) => (
                  <button
                    key={vid.id}
                    onClick={() => setSelectedEpisode(vid)}
                    className={`flex-shrink-0 text-left p-3 rounded-xl border transition-all w-48 cursor-pointer ${
                      selectedEpisode?.id === vid.id
                        ? "bg-primary/20 border-primary text-white"
                        : "bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04] text-muted-foreground hover:text-white"
                    }`}
                  >
                    <p className="text-[10px] uppercase font-bold tracking-wider text-accent mb-0.5">
                      S{vid.season} • E{vid.episode}
                    </p>
                    <p className="text-xs font-semibold truncate">{vid.title}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Streaming Options List */}
          <div className="space-y-4 max-w-3xl">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Select Stream Source
            </h3>
            
            {streams.length > 0 ? (
              <div className="space-y-2.5">
                {streams.map((stream, idx) => {
                  const isTorrent = !!stream.infoHash;
                  const isPlayable = !isTorrent || serviceOnline;

                  return (
                    <button
                      key={idx}
                      onClick={() => startPlayback(stream)}
                      disabled={!isPlayable}
                      className={`w-full flex items-center justify-between p-4 rounded-xl border text-left transition-all ${
                        isPlayable
                          ? "bg-card border-white/[0.06] hover:border-primary/50 hover:bg-white/[0.02] hover:-translate-y-0.5 cursor-pointer"
                          : "bg-white/[0.01] border-white/[0.03] opacity-40 cursor-not-allowed"
                      }`}
                    >
                      <div className="overflow-hidden pr-4">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white truncate">{stream.name}</span>
                          {isTorrent && (
                            <span className="text-[8px] bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-1.5 py-0.5 rounded font-bold uppercase">
                              Torrent
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{stream.title}</p>
                      </div>
                      
                      <div className="flex-shrink-0 flex items-center gap-2 text-primary font-semibold text-xs uppercase tracking-wider">
                        <span>Play</span>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 bg-white/[0.01] border border-dashed border-white/[0.05] rounded-xl">
                <p className="text-sm text-muted-foreground">
                  No streams available for this item. Try installing plugins.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
