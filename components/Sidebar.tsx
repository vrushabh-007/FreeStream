"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { Film, Compass, Bookmark, Cpu, Settings, LogOut, Shield } from "lucide-react";

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const links = [
    { name: "Discover", href: "/discover", icon: Compass },
    { name: "Watchlist", href: "/watchlist", icon: Bookmark, requiresAuth: true },
    { name: "Plugins", href: "/plugins", icon: Cpu, requiresAuth: true },
    { name: "Admin Panel", href: "/admin", icon: Shield, requiresAuth: true, adminOnly: true },
  ];

  return (
    <aside className="w-64 glass h-screen fixed left-0 top-0 flex flex-col z-20 transition-all duration-300">
      {/* Brand Logo */}
      <div className="h-16 flex items-center px-6 border-b border-white/[0.05]">
        <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-wider text-glow text-primary">
          <Film className="w-6 h-6 text-accent animate-pulse" />
          <span>FREE<span className="text-white">STREAM</span></span>
        </Link>
      </div>

      {/* Nav Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-2">
        {links.map((link) => {
          if (link.requiresAuth && !user) return null;
          if (link.adminOnly && user?.role !== "ADMIN") return null;

          const Icon = link.icon;
          const isActive = pathname === link.href;

          return (
            <Link
              key={link.name}
              href={link.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "bg-primary text-white shadow-lg shadow-primary/30"
                  : "text-muted-foreground hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? "text-white" : "text-muted-foreground group-hover:text-white"}`} />
              <span>{link.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* User Session Footer */}
      {user && (
        <div className="p-4 border-t border-white/[0.05]">
          <div className="flex items-center justify-between gap-2 px-2">
            <div className="flex items-center gap-2 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={user.avatar || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.username}`}
                alt={user.username}
                className="w-8 h-8 rounded-full border border-primary/40 bg-card"
              />
              <div className="text-left overflow-hidden">
                <p className="text-xs font-semibold text-white truncate">{user.username}</p>
                <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="p-2 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
