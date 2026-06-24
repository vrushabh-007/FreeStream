"use client";

import React, { useEffect, useState } from "react";
import MediaCard from "@/components/MediaCard";
import { Grid, SlidersHorizontal, Search } from "lucide-react";

export default function Discover() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [mediaType, setMediaType] = useState("movie");
  const [filterGenre, setFilterGenre] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const genres = [
    { value: "all", label: "All Genres" },
    { value: "animation", label: "Animation" },
    { value: "action", label: "Action" },
    { value: "sci-fi", label: "Sci-Fi" },
    { value: "comedy", label: "Comedy" },
    { value: "fantasy", label: "Fantasy" },
  ];

  useEffect(() => {
    async function loadCatalog() {
      setLoading(true);
      try {
        const res = await fetch("/api/media/catalog");
        if (res.ok) {
          const data = await res.json();
          // Extract all items from all shelves
          const allItems = (data.shelves || []).flatMap((shelf: any) => shelf.items);
          // De-duplicate
          const uniqueItems = Array.from(
            new Map(allItems.map((item: any) => [item.id, item])).values()
          );
          setItems(uniqueItems);
        }
      } catch (err) {
        console.error("Discover failed to load catalogs:", err);
      } finally {
        setLoading(false);
      }
    }
    loadCatalog();
  }, []);

  // Client-side filtering logic based on state
  const filteredItems = items.filter((item) => {
    // 1. Filter by mediaType / Kitsu ID
    if (mediaType === "anime") {
      const isAnime = item.id.startsWith("kitsu:") || item.type === "anime";
      if (!isAnime) return false;
    } else if (mediaType === "series") {
      const isNormalSeries = item.type === "series" && !item.id.startsWith("kitsu:");
      if (!isNormalSeries) return false;
    } else if (mediaType === "movie") {
      const isNormalMovie = item.type === "movie" && !item.id.startsWith("kitsu:");
      if (!isNormalMovie) return false;
    }

    // 2. Filter by search query
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchDesc = item.description?.toLowerCase().includes(q) || false;
      if (!matchName && !matchDesc) return false;
    }

    // 3. Filter by genre
    if (filterGenre !== "all") {
      // Mock items have genres, check if present
      const mockGenres: Record<string, string[]> = {
        "bbb-movie": ["animation", "comedy"],
        "sintel-movie": ["animation", "fantasy"],
        "tears-movie": ["sci-fi", "action", "animation"],
        "cosmos-series": ["animation", "comedy", "sci-fi"],
      };
      const genresList = mockGenres[item.id] || [];
      if (!genresList.includes(filterGenre)) return false;
    }

    return true;
  });

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-wide text-glow">
            Discover Media
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse through unified catalogs aggregated from active plugins.
          </p>
        </div>

        {/* Media Type Toggles */}
        <div className="flex items-center bg-white/[0.03] border border-white/[0.05] p-1 rounded-full self-start">
          <button
            onClick={() => setMediaType("movie")}
            className={`px-6 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
              mediaType === "movie"
                ? "bg-primary text-white shadow-md shadow-primary/20"
                : "text-muted-foreground hover:text-white"
            }`}
          >
            Movies
          </button>
          <button
            onClick={() => setMediaType("series")}
            className={`px-6 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
              mediaType === "series"
                ? "bg-primary text-white shadow-md shadow-primary/20"
                : "text-muted-foreground hover:text-white"
            }`}
          >
            TV Series
          </button>
          <button
            onClick={() => setMediaType("anime")}
            className={`px-6 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
              mediaType === "anime"
                ? "bg-primary text-white shadow-md shadow-primary/20"
                : "text-muted-foreground hover:text-white"
            }`}
          >
            Anime
          </button>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/[0.02] border border-white/[0.04] p-4 rounded-2xl">
        <div className="flex items-center gap-2 text-sm font-semibold text-white mr-2 flex-shrink-0">
          <SlidersHorizontal className="w-4 h-4 text-primary" />
          <span>Filters:</span>
        </div>

        {/* Genre Selector */}
        <select
          value={filterGenre}
          onChange={(e) => setFilterGenre(e.target.value)}
          className="bg-card border border-white/[0.08] hover:border-white/[0.15] text-sm text-white px-4 py-2 rounded-xl outline-none transition-all cursor-pointer w-full md:w-48"
        >
          {genres.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>

        {/* Dynamic Discover Search Bar */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search in catalogs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-card border border-white/[0.08] focus:border-primary/50 text-sm pl-10 pr-4 py-2 rounded-xl text-white outline-none placeholder-muted-foreground transition-all"
          />
        </div>

        <div className="ml-auto text-xs text-muted-foreground">
          Showing <span className="text-white font-bold">{filteredItems.length}</span> items
        </div>
      </div>

      {/* Discover Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
            <div key={i} className="aspect-[2/3] w-full bg-white/[0.03] border border-white/[0.05] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredItems.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {filteredItems.map((item) => (
            <MediaCard
              key={item.id}
              id={item.id}
              name={item.name}
              poster={item.poster}
              type={item.type}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4 border border-dashed border-white/[0.05] rounded-2xl">
          <Grid className="w-12 h-12 text-muted-foreground/30" />
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">No items found</h3>
            <p className="text-sm text-muted-foreground">
              Try adjusting your filter settings or search query.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
