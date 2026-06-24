# FreeStream - Self-Hosted Media Aggregation & Streaming Center

FreeStream is a self-hosted media aggregation and streaming platform inspired by modern media center systems (like Stremio and Netflix). It leverages a modular plugin/add-on architecture to aggregate movie, series, anime, and live stream catalogs and metadata from various source indexes.

To bypass browser constraints (sandboxing and P2P restrictions), FreeStream features a companion local service (**FreeStream Service**) compiled as a standalone Windows executable. This service handles torrent-to-HTTP sequential streaming and CORS proxying.

---

## Key Features

- **Netflix-Style UI:** Responsive, premium dark theme by default using HSL curated colors, Framer Motion transitions, and blur backdrops.
- **Unified Catalog Aggregator:** Concurrent querying over installed Stremio-compatible HTTP addon endpoints or custom sandboxed JavaScript scripts.
- **Premium Streaming Player:** Fully integrated HLS player (`hls.js`) supporting subtitles, playback speed selection, and continue-watching tracking.
- **Cross-Device Progress Syncing:** Progress updates are synchronized to the host database to resume exactly where you left off on any client.
- **Windows Companion Service:** Standalone background helper (`FreeStreamService.exe`) that sequentially downloads torrents and pipes them as HTTP streams to the player.
- **Admin Dashboard:** Control panels for role promotions, user management, and health tracking (checking Postgres latency and Redis cache hit state).

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Framer Motion, Radix UI.
- **Backend:** Node.js/Next.js API Route Handlers, PostgreSQL, Prisma ORM, Redis.
- **Desktop Companion Service:** Express.js, WebTorrent, Vercel Pkg compiler.
- **Orchestration:** Docker, Docker Compose.

---

## Getting Started

### 1. Requirements

- Node.js v18+ and npm.
- PostgreSQL database.
- Redis server (optional, for caching addon requests).

### 2. Environment Setup

Create a `.env` file in the root directory (based on `.env.example`):

```bash
# Database connection
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/freestream?schema=public"

# Redis caching connection string
REDIS_URL="redis://localhost:6379"

# Token security
JWT_SECRET="generate-a-secure-secret-key"

# Local streaming service endpoint (FreeStream Service)
NEXT_PUBLIC_SERVICE_URL="http://localhost:11470"
```

### 3. Local Installation & Database Push

```bash
# Install core dependencies
npm install

# Push database schema
npx prisma db push

# Seed default admin user & Cinemeta addon
npx prisma db seed
```
- **Default Admin Account:** Email: `admin@freestream.com` | Password: `adminpassword`

### 4. Running the Web Application

To run the Next.js development server:

```bash
npm run dev
```

Open `http://localhost:3000` to browse.

---

## Desktop Companion Service (Torrent Stream Helper)

The desktop companion service runs locally on Windows (listening on port `11470`). To compile and package the service:

```bash
# Navigate to service directory
# Cwd: service/
npm install

# Compile TypeScript and package to Windows binary
npm run build
npm run package
```

This compiles the code into `FreeStreamService.exe` located in the root workspace folder. Double-click to run it. It will listen on `127.0.0.1:11470` to handle magnet links and proxy requests.

---

## Production Deployment via Docker Compose

To deploy the entire stack in production:

```bash
# Run containers
docker-compose up -d
```

This starts:
1. `freestream-web` on port `3000`.
2. `freestream-db` on port `5432` (PostgreSQL).
3. `freestream-cache` on port `6379` (Redis).

You can run `npx prisma db push` inside the `web` container or configure migrations to run on start.
# FreeStream
