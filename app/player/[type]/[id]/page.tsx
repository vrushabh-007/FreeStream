"use client";

import React, { use, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import Hls from "hls.js";
import { Play, Pause, RotateCcw, Volume2, VolumeX, Maximize, ArrowLeft, Settings, Activity } from "lucide-react";

interface PlayerPageProps {
  params: Promise<{ type: string; id: string }>;
}

export default function VideoPlayer({ params }: PlayerPageProps) {
  const { type, id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  // Stream properties passed via queries
  const streamUrl = searchParams.get("url");
  const magnetHash = searchParams.get("magnet");
  const streamName = searchParams.get("name") || "Video Stream";
  const streamTitle = searchParams.get("title") || "FreeStream Source";

  // Watch history metadata
  const metaId = searchParams.get("metaId") || id;
  const metaType = searchParams.get("metaType") || type;
  const metaName = searchParams.get("metaName") || "Unknown Media";
  const metaPoster = searchParams.get("metaPoster") || "";
  const episodeId = searchParams.get("episodeId");
  const season = searchParams.get("season") ? parseInt(searchParams.get("season")!, 10) : undefined;
  const episode = searchParams.get("episode") ? parseInt(searchParams.get("episode")!, 10) : undefined;

  const { authenticated } = useAuth();
  
  // Element Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  // Player Control States
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showControls, setShowControls] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [error, setError] = useState("");

  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Determine actual source URL (remote HLS/MP4 or local torrent helper proxy)
  let videoSource = streamUrl || "";
  if (magnetHash) {
    videoSource = `http://127.0.0.1:11470/stream?torrent=${encodeURIComponent(magnetHash)}`;
  }

  // Handle Controls visibility fade out
  const resetControlsTimeout = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
        setShowSettings(false);
      }
    }, 4000);
  };

  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [isPlaying]);

  // Load stream source
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoSource) {
      setError("No streamable video source URL provided.");
      setBuffering(false);
      return;
    }

    setBuffering(true);
    setError("");

    // Setup HLS.js or native HLS/MP4 playback
    if (videoSource.endsWith(".m3u8") || videoSource.includes("m3u8")) {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
        });
        hlsRef.current = hls;
        hls.loadSource(videoSource);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          // Attempt to load resume point
          loadResumePointAndPlay();
        });

        hls.on(Hls.Events.ERROR, (event, data) => {
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                console.error("HLS fatal network error, trying to recover...");
                hls.startLoad();
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                console.error("HLS fatal media error, trying to recover...");
                hls.recoverMediaError();
                break;
              default:
                setError("HLS playback crashed. Fatal error occurred.");
                hls.destroy();
                break;
            }
          }
        });
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        // Fallback for Safari/Native HLS support
        video.src = videoSource;
        video.addEventListener("loadedmetadata", () => {
          loadResumePointAndPlay();
        });
      } else {
        setError("Your browser does not support HLS streaming.");
      }
    } else {
      // Normal direct MP4/WebM stream
      video.src = videoSource;
      video.addEventListener("loadedmetadata", () => {
        loadResumePointAndPlay();
      });
    }

    async function loadResumePointAndPlay() {
      if (!video) return;
      
      // Fetch continue-watching progress from database
      if (authenticated) {
        try {
          const res = await fetch("/api/watch-history");
          if (res.ok) {
            const data = await res.json();
            const item = (data.history || []).find(
              (h: any) => h.mediaId === metaId && h.episodeId === (episodeId || "")
            );
            if (item && item.progress > 5 && item.progress < item.duration - 20) {
              video.currentTime = item.progress;
            }
          }
        } catch (err) {
          console.error("Failed to load progress checkpoint:", err);
        }
      }
      
      video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      setBuffering(false);
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
    };
  }, [videoSource, authenticated, metaId, episodeId]);

  // Sync progress back to API periodically
  useEffect(() => {
    if (!authenticated || !isPlaying || duration <= 0) return;

    const interval = setInterval(async () => {
      if (!videoRef.current) return;
      const progress = videoRef.current.currentTime;

      try {
        await fetch("/api/watch-history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaType: metaType,
            mediaId: metaId,
            title: metaName,
            poster: metaPoster,
            progress,
            duration,
            episodeId: episodeId || "",
            season,
            episode,
            streamUrl: videoSource,
          }),
        });
      } catch (err) {
        console.error("Failed syncing watch progress:", err);
      }
    }, 10000); // Post updates every 10 seconds

    return () => clearInterval(interval);
  }, [isPlaying, duration, authenticated, metaType, metaId, metaName, metaPoster, episodeId, season, episode, videoSource]);

  // Keyboard controls listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      resetControlsTimeout();
      const video = videoRef.current;
      if (!video) return;

      switch (e.code) {
        case "Space":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowRight":
          e.preventDefault();
          video.currentTime = Math.min(video.currentTime + 10, video.duration);
          break;
        case "ArrowLeft":
          e.preventDefault();
          video.currentTime = Math.max(video.currentTime - 10, 0);
          break;
        case "ArrowUp":
          e.preventDefault();
          changeVolume(Math.min(volume + 0.1, 1));
          break;
        case "ArrowDown":
          e.preventDefault();
          changeVolume(Math.max(volume - 0.1, 0));
          break;
        case "KeyF":
          e.preventDefault();
          toggleFullScreen();
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [volume]);

  // Player controls interaction helpers
  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      video.play().then(() => setIsPlaying(true));
    }
    resetControlsTimeout();
  };

  const changeVolume = (newVol: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = newVol;
    setVolume(newVol);
    setIsMuted(newVol === 0);
    resetControlsTimeout();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    resetControlsTimeout();
  };

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const time = parseFloat(e.target.value);
    video.currentTime = time;
    setCurrentTime(time);
    resetControlsTimeout();
  };

  const changePlaybackSpeed = (speed: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = speed;
    setPlaybackSpeed(speed);
    setShowSettings(false);
    resetControlsTimeout();
  };

  const toggleFullScreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => {
        console.error("Fullscreen request rejected:", err);
      });
    } else {
      document.exitFullscreen();
    }
    resetControlsTimeout();
  };

  const formatTime = (timeInSeconds: number) => {
    if (isNaN(timeInSeconds)) return "00:00";
    const hours = Math.floor(timeInSeconds / 3600);
    const minutes = Math.floor((timeInSeconds % 3600) / 60);
    const seconds = Math.floor(timeInSeconds % 60);

    const pad = (n: number) => (n < 10 ? `0${n}` : n);
    if (hours > 0) {
      return `${hours}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(minutes)}:${pad(seconds)}`;
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={resetControlsTimeout}
      onClick={resetControlsTimeout}
      className="fixed inset-0 bg-black flex items-center justify-center z-50 overflow-hidden select-none"
    >
      {/* Loading & Buffering Status */}
      {buffering && !error && (
        <div className="absolute flex flex-col items-center gap-3 z-30">
          <div className="w-12 h-12 rounded-full border-4 border-t-primary border-white/20 animate-spin" />
          <p className="text-sm font-semibold text-white tracking-wider uppercase">Loading Stream...</p>
        </div>
      )}

      {/* Error Overlay */}
      {error && (
        <div className="absolute flex flex-col items-center gap-4 z-30 p-8 max-w-md text-center">
          <Activity className="w-12 h-12 text-red-500 animate-pulse" />
          <h3 className="text-lg font-bold text-white">Stream Playback Error</h3>
          <p className="text-sm text-muted-foreground">{error}</p>
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 bg-primary hover:bg-accent text-white px-6 py-2.5 rounded-full font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Go Back</span>
          </button>
        </div>
      )}

      {/* Video Element */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        ref={videoRef}
        onClick={togglePlay}
        onTimeUpdate={() => videoRef.current && setCurrentTime(videoRef.current.currentTime)}
        onDurationChange={() => videoRef.current && setDuration(videoRef.current.duration)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        className="w-full h-full object-contain cursor-pointer"
      />

      {/* Custom Video Controls Panel (Overlay) */}
      <div
        className={`absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/60 flex flex-col justify-between p-6 transition-all duration-300 ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Top Control Bar */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-xl border border-white/10 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Back</span>
          </button>

          <div className="text-center overflow-hidden">
            <h1 className="text-sm font-bold text-white truncate max-w-sm">{metaName}</h1>
            <p className="text-[10px] text-muted-foreground truncate">{streamName} • {streamTitle}</p>
          </div>

          <div className="w-20" /> {/* Spacer */}
        </div>

        {/* Bottom Control Bar */}
        <div className="space-y-4">
          {/* Progress Timeline Slider */}
          <div className="flex items-center gap-4">
            <span className="text-xs font-semibold text-white/90">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={currentTime}
              onChange={handleSeekChange}
              className="flex-1 accent-primary h-1 rounded-lg outline-none cursor-pointer bg-white/20"
            />
            <span className="text-xs font-semibold text-white/90">-{formatTime(duration - currentTime)}</span>
          </div>

          <div className="flex items-center justify-between">
            {/* Playback Controls & Volume */}
            <div className="flex items-center gap-4">
              <button
                onClick={togglePlay}
                className="text-white hover:text-primary transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="w-6 h-6 fill-white" /> : <Play className="w-6 h-6 fill-white" />}
              </button>

              <button
                onClick={() => {
                  if (videoRef.current) videoRef.current.currentTime = Math.max(videoRef.current.currentTime - 10, 0);
                }}
                className="text-white hover:text-primary transition-colors cursor-pointer"
                title="Rewind 10s"
              >
                <RotateCcw className="w-5 h-5" />
              </button>

              {/* Volume Slider Container */}
              <div className="flex items-center gap-2 group/volume">
                <button
                  onClick={toggleMute}
                  className="text-white hover:text-primary transition-colors cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => changeVolume(parseFloat(e.target.value))}
                  className="w-0 group-hover/volume:w-20 transition-all duration-300 accent-primary h-1 bg-white/20 rounded-lg cursor-pointer"
                />
              </div>
            </div>

            {/* Playback Settings & Fullscreen */}
            <div className="flex items-center gap-4 relative">
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="text-white hover:text-primary transition-colors cursor-pointer"
              >
                <Settings className="w-5 h-5" />
              </button>

              {/* Settings Dropdown Popover */}
              {showSettings && (
                <div className="absolute bottom-10 right-0 bg-[#0f172a] border border-white/10 rounded-xl p-3 shadow-2xl w-40 flex flex-col gap-2 z-40">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase border-b border-white/5 pb-1">Speed</p>
                  {[0.5, 1, 1.25, 1.5, 2].map((speed) => (
                    <button
                      key={speed}
                      onClick={() => changePlaybackSpeed(speed)}
                      className={`text-left text-xs px-2 py-1 rounded transition-colors ${
                        playbackSpeed === speed ? "bg-primary text-white" : "text-gray-300 hover:bg-white/5"
                      }`}
                    >
                      {speed === 1 ? "Normal" : `${speed}x`}
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={toggleFullScreen}
                className="text-white hover:text-primary transition-colors cursor-pointer"
              >
                <Maximize className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
