"use client";

import { useRef } from "react";
import MediaCard from "./MediaCard";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface MediaRowProps {
  title: string;
  items: {
    id: string;
    type: string;
    name: string;
    poster?: string;
    progress?: number;
    duration?: number;
  }[];
}

export default function MediaRow({ title, items }: MediaRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (rowRef.current) {
      const { scrollLeft, clientWidth } = rowRef.current;
      const scrollTo =
        direction === "left"
          ? scrollLeft - clientWidth * 0.75
          : scrollLeft + clientWidth * 0.75;
          
      rowRef.current.scrollTo({ left: scrollTo, behavior: "smooth" });
    }
  };

  if (!items || items.length === 0) return null;

  return (
    <div className="relative group/row space-y-3">
      {/* Row Header */}
      <h2 className="text-lg font-bold text-white tracking-wide border-l-2 border-primary pl-3">
        {title}
      </h2>

      {/* Row Wrapper */}
      <div className="relative">
        {/* Left Arrow */}
        <button
          onClick={() => scroll("left")}
          className="absolute -left-4 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/90 text-white p-2 rounded-full cursor-pointer z-10 opacity-0 group-hover/row:opacity-100 transition-opacity border border-white/[0.05]"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Scrolling Items Area */}
        <div
          ref={rowRef}
          className="flex gap-5 overflow-x-auto py-2 scroll-smooth no-scrollbar"
          style={{ scrollbarWidth: "none" }}
        >
          {items.map((item) => (
            <MediaCard
              key={item.id}
              id={item.id}
              name={item.name}
              poster={item.poster}
              type={item.type}
              progress={item.progress}
              duration={item.duration}
            />
          ))}
        </div>

        {/* Right Arrow */}
        <button
          onClick={() => scroll("right")}
          className="absolute -right-4 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/90 text-white p-2 rounded-full cursor-pointer z-10 opacity-0 group-hover/row:opacity-100 transition-opacity border border-white/[0.05]"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
