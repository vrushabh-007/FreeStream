"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { Search, User, Lock, Mail, X, LogIn, KeyRound } from "lucide-react";

export default function Navbar() {
  const { user, authenticated, setUser, checkSession } = useAuth();
  const router = useRouter();

  // Search States
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Modal States
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);

  // Form States
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Close search dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setShowSearchDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Handle Instant Search
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      try {
        const res = await fetch(`/api/media/search?q=${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.results || []);
        }
      } catch (err) {
        console.error("Search failed:", err);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  // Handle Authentication Submission
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Login failed");
      } else {
        setUser(data.user);
        setShowLoginModal(false);
        resetForm();
        router.refresh();
      }
    } catch {
      setAuthError("Network error occurred");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Registration failed");
      } else {
        setUser(data.user);
        setShowRegisterModal(false);
        resetForm();
        router.refresh();
      }
    } catch {
      setAuthError("Network error occurred");
    } finally {
      setAuthLoading(false);
    }
  };

  const resetForm = () => {
    setEmail("");
    setUsername("");
    setPassword("");
    setAuthError("");
  };

  return (
    <>
      <header className="h-16 glass-nav fixed top-0 right-0 left-64 flex items-center justify-between px-8 z-10">
        {/* Search Container */}
        <div ref={searchContainerRef} className="w-96 relative">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search movies, TV shows, anime..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSearchDropdown(true);
              }}
              onFocus={() => setShowSearchDropdown(true)}
              className="w-full bg-white/[0.04] hover:bg-white/[0.08] focus:bg-white/[0.1] border border-white/[0.08] focus:border-primary/50 text-sm pl-10 pr-4 py-2 rounded-full text-white placeholder-muted-foreground outline-none transition-all duration-200"
            />
          </div>

          {/* Autocomplete Dropdown List */}
          {showSearchDropdown && searchResults.length > 0 && (
            <div className="absolute top-12 left-0 w-full glass rounded-xl shadow-2xl p-2 overflow-y-auto max-h-80 flex flex-col gap-1 border border-white/[0.05]">
              {searchResults.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setShowSearchDropdown(false);
                    setSearchQuery("");
                    router.push(`/media/${item.type}/${item.id}`);
                  }}
                  className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-white/[0.05] transition-colors text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.poster}
                    alt={item.name}
                    className="w-8 h-12 object-cover rounded-md border border-white/[0.05]"
                  />
                  <div className="overflow-hidden">
                    <p className="text-sm font-semibold text-white truncate">{item.name}</p>
                    <span className="text-[10px] bg-primary/20 text-primary border border-primary/30 px-2 py-0.5 rounded-full capitalize font-medium">
                      {item.type}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Authentication Controls */}
        <div className="flex items-center gap-4">
          {!authenticated ? (
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  resetForm();
                  setShowLoginModal(true);
                }}
                className="text-sm text-white hover:text-primary transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  resetForm();
                  setShowRegisterModal(true);
                }}
                className="text-sm bg-primary hover:bg-accent text-white px-4 py-2 rounded-full font-medium transition-all shadow-md shadow-primary/20 cursor-pointer"
              >
                Sign Up
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">Welcome, {user?.username}</span>
            </div>
          )}
        </div>
      </header>

      {/* Login Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="glass w-full max-w-md rounded-2xl overflow-hidden shadow-2xl relative border border-white/[0.08] animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setShowLoginModal(false)}
              className="absolute right-4 top-4 p-2 text-muted-foreground hover:text-white rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-8">
              <div className="flex items-center justify-center mb-6">
                <div className="p-3 bg-primary/20 rounded-2xl border border-primary/30">
                  <LogIn className="w-6 h-6 text-primary" />
                </div>
              </div>

              <h2 className="text-2xl font-bold text-center text-white mb-2">Welcome Back</h2>
              <p className="text-sm text-muted-foreground text-center mb-6">
                Sign in to synchronize your watchlist & progress
              </p>

              {authError && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs p-3 rounded-lg mb-4 text-center">
                  {authError}
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase block mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="you@example.com"
                      className="w-full bg-white/[0.03] border border-white/[0.08] focus:border-primary/50 text-sm pl-10 pr-4 py-2.5 rounded-lg text-white placeholder-muted-foreground outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase block mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="w-full bg-white/[0.03] border border-white/[0.08] focus:border-primary/50 text-sm pl-10 pr-4 py-2.5 rounded-lg text-white placeholder-muted-foreground outline-none transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-primary hover:bg-accent disabled:bg-primary/50 text-white py-2.5 rounded-lg font-semibold shadow-lg shadow-primary/20 transition-all cursor-pointer"
                >
                  {authLoading ? "Signing In..." : "Sign In"}
                </button>
              </form>

              <div className="mt-6 text-center text-xs text-muted-foreground">
                Don&apos;t have an account?{" "}
                <button
                  onClick={() => {
                    setShowLoginModal(false);
                    setShowRegisterModal(true);
                  }}
                  className="text-primary hover:underline font-semibold"
                >
                  Create one here
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Register Modal */}
      {showRegisterModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="glass w-full max-w-md rounded-2xl overflow-hidden shadow-2xl relative border border-white/[0.08] animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setShowRegisterModal(false)}
              className="absolute right-4 top-4 p-2 text-muted-foreground hover:text-white rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-8">
              <div className="flex items-center justify-center mb-6">
                <div className="p-3 bg-accent/20 rounded-2xl border border-accent/30">
                  <KeyRound className="w-6 h-6 text-accent" />
                </div>
              </div>

              <h2 className="text-2xl font-bold text-center text-white mb-2">Create Account</h2>
              <p className="text-sm text-muted-foreground text-center mb-6">
                Join FreeStream to track watch history and plugins
              </p>

              {authError && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs p-3 rounded-lg mb-4 text-center">
                  {authError}
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase block mb-1">
                    Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                      placeholder="john_doe"
                      className="w-full bg-white/[0.03] border border-white/[0.08] focus:border-primary/50 text-sm pl-10 pr-4 py-2.5 rounded-lg text-white placeholder-muted-foreground outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase block mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="you@example.com"
                      className="w-full bg-white/[0.03] border border-white/[0.08] focus:border-primary/50 text-sm pl-10 pr-4 py-2.5 rounded-lg text-white placeholder-muted-foreground outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase block mb-1">
                    Password (min 6 chars)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="w-full bg-white/[0.03] border border-white/[0.08] focus:border-primary/50 text-sm pl-10 pr-4 py-2.5 rounded-lg text-white placeholder-muted-foreground outline-none transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-accent hover:bg-primary disabled:bg-accent/50 text-white py-2.5 rounded-lg font-semibold shadow-lg shadow-accent/20 transition-all cursor-pointer"
                >
                  {authLoading ? "Creating Account..." : "Create Account"}
                </button>
              </form>

              <div className="mt-6 text-center text-xs text-muted-foreground">
                Already have an account?{" "}
                <button
                  onClick={() => {
                    setShowRegisterModal(false);
                    setShowLoginModal(true);
                  }}
                  className="text-accent hover:underline font-semibold"
                >
                  Sign in instead
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
