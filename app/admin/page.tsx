"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { ShieldAlert, Users, Cpu, Database, RefreshCw, Trash2, ArrowUp, ArrowDown, ServerCrash } from "lucide-react";
import Link from "next/link";

export default function Admin() {
  const { user, authenticated, loading: authLoading } = useAuth();
  
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const loadStats = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/stats");
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
      }
    } catch (err) {
      console.error("Failed to load admin statistics:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authenticated && user?.role === "ADMIN") {
      loadStats();
    } else {
      setLoading(false);
    }
  }, [authenticated, user]);

  const handleUserAction = async (targetUserId: string, action: "promote" | "demote" | "delete") => {
    if (!confirm(`Are you sure you want to perform action: ${action} on this user?`)) return;

    setActionLoading(true);
    try {
      const res = await fetch("/api/admin/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId, action }),
      });
      
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Action failed");
      } else {
        loadStats();
      }
    } catch (err) {
      console.error("Admin action failed:", err);
    } finally {
      setActionLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="space-y-6 animate-pulse pt-6">
        <div className="h-8 w-48 bg-white/[0.05] rounded-md" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white/[0.03] border border-white/[0.05] rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  // Security Check: Enforce administrator access only
  if (!authenticated || user?.role !== "ADMIN") {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center max-w-md mx-auto space-y-4">
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-full">
          <ShieldAlert className="w-8 h-8 text-red-400" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white">Access Denied</h2>
          <p className="text-sm text-muted-foreground">
            This dashboard contains sensitive operations and is restricted to system administrators.
          </p>
        </div>
        <Link href="/" className="text-primary hover:underline text-sm font-semibold">
          Return to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 pt-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-wide text-glow">
            Admin Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitor self-hosted nodes, cache latency, user profiles, and active addons.
          </p>
        </div>

        <button
          onClick={loadStats}
          disabled={actionLoading}
          className="p-2.5 bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-white rounded-xl transition-all cursor-pointer"
          title="Refresh Statistics"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Grid Dashboard Cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Total Users */}
          <div className="bg-card border border-white/[0.05] p-5 rounded-2xl flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-xl border border-primary/20">
              <Users className="w-6 h-6 text-primary" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase">Total Users</span>
              <p className="text-2xl font-black text-white">{stats.users.length}</p>
            </div>
          </div>

          {/* Installed Plugins */}
          <div className="bg-card border border-white/[0.05] p-5 rounded-2xl flex items-center gap-4">
            <div className="p-3 bg-accent/10 rounded-xl border border-accent/20">
              <Cpu className="w-6 h-6 text-accent" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase">Addons Installed</span>
              <p className="text-2xl font-black text-white">{stats.pluginsCount}</p>
            </div>
          </div>

          {/* Database Health */}
          <div className="bg-card border border-white/[0.05] p-5 rounded-2xl flex items-center gap-4">
            <div className="p-3 bg-green-500/10 rounded-xl border border-green-500/20">
              <Database className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase">Postgres Status</span>
              <p className="text-sm font-bold text-green-400 uppercase tracking-wider mt-1">Connected</p>
            </div>
          </div>

          {/* Redis Health */}
          <div className="bg-card border border-white/[0.05] p-5 rounded-2xl flex items-center gap-4">
            <div className={`p-3 rounded-xl border ${stats.redisStatus === "online" ? "bg-green-500/10 border-green-500/20" : "bg-yellow-500/10 border-yellow-500/20"}`}>
              <ServerCrash className={`w-6 h-6 ${stats.redisStatus === "online" ? "text-green-400" : "text-yellow-400"}`} />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase">Redis Cache</span>
              <p className={`text-sm font-bold uppercase tracking-wider mt-1 ${stats.redisStatus === "online" ? "text-green-400" : "text-yellow-400"}`}>
                {stats.redisStatus === "online" ? "Online" : "Offline"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* User Management Section */}
      {stats && (
        <div className="bg-card border border-white/[0.05] rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-white/[0.05]">
            <h3 className="text-md font-bold text-white">Registered User Profiles</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-300">
              <thead className="text-[10px] font-bold text-muted-foreground uppercase bg-white/[0.01] border-b border-white/[0.05]">
                <tr>
                  <th className="px-6 py-4">Username</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Joined Date</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.03]">
                {stats.users.map((u: any) => (
                  <tr key={u.id} className="hover:bg-white/[0.01]">
                    <td className="px-6 py-4 font-bold text-white">{u.username}</td>
                    <td className="px-6 py-4 text-muted-foreground">{u.email}</td>
                    <td className="px-6 py-4">
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border uppercase ${
                        u.role === "ADMIN" ? "bg-red-500/10 border-red-500/20 text-red-400" : "bg-primary/10 border-primary/20 text-primary"
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      {u.role === "USER" ? (
                        <button
                          onClick={() => handleUserAction(u.id, "promote")}
                          disabled={actionLoading}
                          className="text-xs bg-primary/15 hover:bg-primary/25 border border-primary/20 text-primary px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5 inline mr-1" />
                          <span>Admin</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handleUserAction(u.id, "demote")}
                          disabled={actionLoading}
                          className="text-xs bg-yellow-500/15 hover:bg-yellow-500/25 border border-yellow-500/20 text-yellow-500 px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5 inline mr-1" />
                          <span>Demote</span>
                        </button>
                      )}
                      
                      <button
                        onClick={() => handleUserAction(u.id, "delete")}
                        disabled={actionLoading}
                        className="text-xs bg-red-500/15 hover:bg-red-500/25 border border-red-500/20 text-red-400 p-2 rounded-lg transition-colors cursor-pointer"
                        title="Delete User"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
