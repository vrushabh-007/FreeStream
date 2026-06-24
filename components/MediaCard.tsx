"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { motion } from "framer-motion";

interface MediaCardProps {
  id: string;
  name: string;
  poster?: string;
  type: string;
  progress?: number;
  duration?: number;
}

export default function MediaCard({ id, name, poster, type, progress, duration }: MediaCardProps) {
  const defaultPoster = "https://images.unsplash.com/photo-1594909122845-11baa439b7bf?q=80&w=400&auto=format&fit=crop";
  const posterUrl = poster && poster.startsWith("http") ? poster : defaultPoster;

  const percentComplete = progress && duration ? Math.min((progress / duration) * 100, 100) : 0;

  return (
    <Link href={`/media/${type}/${id}`} className="group block relative w-40 flex-shrink-0 cursor-pointer">
      <motion.div
        whileHover={{ scale: 1.05 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="relative w-full aspect-[2/3] rounded-xl overflow-hidden border border-white/[0.05] shadow-lg group-hover:shadow-primary/20 group-hover:border-primary/30 transition-all duration-300"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={posterUrl}
          alt={name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
          <div className="flex items-center justify-center p-2 rounded-full bg-primary/95 text-white w-10 h-10 mx-auto mb-3 shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
            <Play className="w-5 h-5 fill-white text-white ml-0.5" />
          </div>
          
          <h4 className="text-xs font-bold text-white truncate text-center mb-1">{name}</h4>
          <div className="flex items-center justify-center">
            <span className="text-[9px] bg-white/20 px-2 py-0.5 rounded-full uppercase font-semibold text-white tracking-wider">
              {type}
            </span>
          </div>
        </div>

        {/* Continue watching progress bar */}
        {percentComplete > 0 && (
          <div className="absolute bottom-0 left-0 w-full h-1 bg-white/20">
            <div className="h-full bg-primary" style={{ width: `${percentComplete}%` }} />
          </div>
        )}
      </motion.div>
      
      {/* Title Below Poster (for visibility outside hover) */}
      <h3 className="text-xs font-medium mt-2 text-muted-foreground group-hover:text-white truncate transition-colors duration-200">
        {name}
      </h3>
    </Link>
  );
}
