"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import MediaRow from "@/components/MediaRow";
import { Play, Info, Sparkles } from "lucide-react";

export default function Home() {
  const { user, authenticated } = useAuth();
  
  const [shelves, setShelves] = useState<any[]>([]);
  const [continueWatching, setContinueWatching] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [heroItem, setHeroItem] = useState<any>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        // Fetch catalogs
        const catalogRes = await fetch("/api/media/catalog");
        if (catalogRes.ok) {
          const catalogData = await catalogRes.json();
          setShelves(catalogData.shelves || []);
          
          // Select a random movie for the hero spotlight from the first shelf
          if (catalogData.shelves && catalogData.shelves[0]?.items?.length > 0) {
            const items = catalogData.shelves[0].items;
            setHeroItem(items[Math.floor(Math.random() * items.length)]);
          }
        }

        // Fetch watch history if logged in
        if (authenticated) {
          const historyRes = await fetch("/api/watch-history");
          if (historyRes.ok) {
            const historyData = await historyRes.json();
            // Format items to fit MediaRow expectation
            const formattedHistory = (historyData.history || []).map((h: any) => ({
              id: h.mediaId,
              type: h.mediaType,
              name: h.title,
              poster: h.poster,
              progress: h.progress,
              duration: h.duration,
            }));
            setContinueWatching(formattedHistory);
          }
        }
      } catch (err) {
        console.error("Failed to load home page catalogs:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [authenticated]);

  if (loading) {
    return (
      <div className="space-y-10 animate-pulse">
        {/* Hero Banner Skeleton */}
        <div className="h-96 w-full bg-white/[0.03] rounded-2xl border border-white/[0.05]" />
        
        {/* Rows Skeletons */}
        {[1, 2].map((i) => (
          <div key={i} className="space-y-3">
            <div className="h-6 w-48 bg-white/[0.05] rounded-md" />
            <div className="flex gap-5 overflow-hidden">
              {[1, 2, 3, 4, 5, 6].map((j) => (
                <div key={j} className="w-40 aspect-[2/3] bg-white/[0.03] rounded-xl flex-shrink-0" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {/* Hero Spotlight Banner */}
      {heroItem && (
        <div className="relative h-96 w-full rounded-2xl overflow-hidden border border-white/[0.05] shadow-2xl">
          {/* Backdrop Image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={heroItem.background || heroItem.poster}
            alt={heroItem.name}
            className="w-full h-full object-cover"
          />
          {/* Dark Overlay Gradient */}
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/50 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090d16] via-transparent to-transparent" />

          {/* Hero Content */}
          <div className="absolute inset-0 flex flex-col justify-end p-8 max-w-xl space-y-4">
            <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
              <Sparkles className="w-4 h-4 text-accent animate-bounce" />
              <span>Spotlight</span>
            </div>
            
            <h1 className="text-4xl font-extrabold text-white text-glow leading-tight">
              {heroItem.name}
            </h1>
            
            <p className="text-sm text-gray-300 line-clamp-3 leading-relaxed">
              {heroItem.description}
            </p>

            <div className="flex items-center gap-3 pt-2">
              <Link
                href={`/media/${heroItem.type}/${heroItem.id}`}
                className="flex items-center gap-2 bg-primary hover:bg-accent text-white px-6 py-2.5 rounded-full font-semibold shadow-lg shadow-primary/20 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white ml-0.5" />
                <span>Watch Now</span>
              </Link>
              <Link
                href={`/media/${heroItem.type}/${heroItem.id}`}
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-6 py-2.5 rounded-full font-semibold border border-white/10 transition-colors cursor-pointer"
              >
                <Info className="w-4 h-4" />
                <span>Details</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Continue Watching Shelf */}
      {continueWatching.length > 0 && (
        <MediaRow title="Continue Watching" items={continueWatching} />
      )}

      {/* Dynamic Catalog Shelves */}
      <div className="space-y-10">
        {shelves.map((shelf, idx) => (
          <MediaRow key={idx} title={shelf.name} items={shelf.items} />
        ))}
      </div>
    </div>
  );
}
