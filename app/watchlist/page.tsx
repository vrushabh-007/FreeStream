"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import MediaCard from "@/components/MediaCard";
import { Bookmark, Lock } from "lucide-react";
import Link from "next/link";

export default function Watchlist() {
  const { authenticated, loading: authLoading } = useAuth();
  
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authenticated) {
      setLoading(false);
      return;
    }

    async function loadWatchlist() {
      setLoading(true);
      try {
        const res = await fetch("/api/watchlist");
        if (res.ok) {
          const data = await res.json();
          setItems(data.watchlist || []);
        }
      } catch (err) {
        console.error("Watchlist fetch failed:", err);
      } finally {
        setLoading(false);
      }
    }

    loadWatchlist();
  }, [authenticated]);

  if (authLoading || loading) {
    return (
      <div className="space-y-6 animate-pulse pt-6">
        <div className="h-8 w-48 bg-white/[0.05] rounded-md" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="aspect-[2/3] w-full bg-white/[0.03] rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center max-w-md mx-auto space-y-4">
        <div className="p-4 bg-white/[0.03] border border-white/[0.05] rounded-full">
          <Lock className="w-8 h-8 text-primary" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white">Library Locked</h2>
          <p className="text-sm text-muted-foreground">
            Sign in or create an account to start adding content to your library and syncing your progress.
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
          My Library
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Your bookmarked favorites aggregated across all source channels.
        </p>
      </div>

      {/* Watchlist Grid */}
      {items.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {items.map((item) => (
            <MediaCard
              key={item.id}
              id={item.mediaId}
              name={item.title}
              poster={item.poster}
              type={item.mediaType}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center space-y-4 border border-dashed border-white/[0.05] rounded-2xl">
          <Bookmark className="w-12 h-12 text-muted-foreground/30" />
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">Your library is empty</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              Explore the catalogs and click &quot;Add to Library&quot; on items you want to track here.
            </p>
          </div>
          <Link
            href="/discover"
            className="bg-primary hover:bg-accent text-white px-5 py-2.5 rounded-full font-semibold text-xs uppercase tracking-wider shadow-md transition-all cursor-pointer"
          >
            Browse Discover
          </Link>
        </div>
      )}
    </div>
  );
}
