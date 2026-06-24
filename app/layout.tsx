import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "FreeStream - Self-Hosted Media Aggregation",
  description: "Discover, organize, and stream movies, TV shows, anime, and live feeds from modular plugins.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full dark selection:bg-primary selection:text-white">
      <body className={`${inter.className} min-h-full bg-[#090d16] text-[#f8fafc] flex antialiased`}>
        <AuthProvider>
          {/* Main layout grid */}
          <Sidebar />
          
          <div className="flex-1 flex flex-col pl-64 min-h-screen">
            <Navbar />
            <main className="flex-1 pt-16 px-8 pb-12 overflow-y-auto">
              {children}
            </main>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
