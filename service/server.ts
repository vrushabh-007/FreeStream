import express from "express";
import cors from "cors";
import WebTorrent from "webtorrent";

const app = express();
const PORT = 11470;

app.use(cors());
app.use(express.json());

// Initialize WebTorrent client
const client = new WebTorrent();

// Keep track of added torrents to avoid duplicate loading errors
const torrentMap = new Map<string, any>();

// Handle global WebTorrent errors to prevent crashes
client.on("error", (err: any) => {
  console.error("WebTorrent Global Error:", err.message || err);
});

app.get("/status", (req, res) => {
  res.json({
    status: "online",
    name: "FreeStream Local Service",
    version: "1.0.0",
    torrentsActive: client.torrents.length,
  });
});

app.get("/stream", (req, res) => {
  const torrentQuery = req.query.torrent as string;
  const fileIndexQuery = req.query.fileIndex as string;

  if (!torrentQuery) {
    res.status(400).json({ error: "Missing torrent (magnet or torrent URL) parameter." });
    return;
  }

  // Focus bandwidth: Pause/remove all other active torrents in WebTorrent client to focus on this requested stream
  for (const t of client.torrents) {
    const isTarget = t.magnetURI === torrentQuery || t.infoHash === torrentQuery || t.torrentFile === torrentQuery;
    if (!isTarget) {
      console.log(`[Service] Pausing/Removing inactive torrent to focus bandwidth: ${t.name || t.infoHash}`);
      client.remove(t.infoHash);
      // Remove from our torrentMap cache
      for (const [key, val] of torrentMap.entries()) {
        if (val.infoHash === t.infoHash) {
          torrentMap.delete(key);
        }
      }
    }
  }

  console.log(`\n[Service] Incoming stream request for torrent: ${torrentQuery.substring(0, 60)}...`);

  const fileIndex = fileIndexQuery ? parseInt(fileIndexQuery, 10) : -1;

  const handleTorrent = (torrent: any) => {
    let file: any;

    if (fileIndex >= 0 && fileIndex < torrent.files.length) {
      file = torrent.files[fileIndex];
    } else {
      const videoExtensions = [".mp4", ".mkv", ".avi", ".mov", ".webm", ".m4v"];
      const videoFiles = torrent.files.filter((f: any) =>
        videoExtensions.some((ext) => f.name.toLowerCase().endsWith(ext))
      );

      if (videoFiles.length > 0) {
        videoFiles.sort((a: any, b: any) => b.length - a.length);
        file = videoFiles[0];
      } else {
        const filesSorted = [...torrent.files].sort((a: any, b: any) => b.length - a.length);
        file = filesSorted[0];
      }
    }

    if (!file) {
      console.error("[Service] Error: No streamable files found in this torrent.");
      res.status(404).json({ error: "No streamable files found in this torrent." });
      return;
    }

    const rangeHeader = req.headers.range;
    const fileSize = file.length;

    console.log(`[Service] Target file selected: "${file.name}" (${Math.round(fileSize / (1024 * 1024))} MB)`);

    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Type", getMimeType(file.name));

    if (rangeHeader) {
      const parts = rangeHeader.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      if (start >= fileSize || end >= fileSize) {
        res.status(416).setHeader("Content-Range", `bytes */${fileSize}`);
        res.end();
        return;
      }

      const chunksize = end - start + 1;
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Content-Length": chunksize,
      });

      const stream = file.createReadStream({ start, end });
      
      // Handle stream errors (like premature close when user seeks) to prevent server crash
      stream.on("error", (err: any) => {
        console.log(`[Service] Info: Range stream closed (${err.message || err})`);
      });

      stream.pipe(res);

      req.on("close", () => {
        stream.destroy();
      });
    } else {
      res.writeHead(200, {
        "Content-Length": fileSize,
      });

      const stream = file.createReadStream();
      
      // Handle stream errors (like premature close) to prevent server crash
      stream.on("error", (err: any) => {
        console.log(`[Service] Info: Stream closed (${err.message || err})`);
      });

      stream.pipe(res);

      req.on("close", () => {
        stream.destroy();
      });
    }
  };

  if (torrentMap.has(torrentQuery)) {
    const existing = torrentMap.get(torrentQuery)!;
    console.log("[Service] Torrent already cached in memory. Serving stream...");
    if (existing.ready) {
      handleTorrent(existing);
    } else {
      existing.once("ready", () => handleTorrent(existing));
    }
    return;
  }

  try {
    console.log("[Service] Adding new torrent to client with default public trackers...");
    const announceList = [
      "udp://tracker.opentrackr.org:1337/announce",
      "udp://open.stealth.si:80/announce",
      "udp://exodus.desync.com:6969/announce",
      "udp://tracker.torrent.eu.org:451/announce",
      "udp://tracker.moack.co.kr:80/announce",
      "udp://tracker.tiny-vps.com:6969/announce",
      "http://open.acgnxtracker.com:80/announce"
    ];
    const newTorrent = client.add(torrentQuery, { announce: announceList });
    torrentMap.set(torrentQuery, newTorrent);

    // Setup periodic logging for download stats
    const logInterval = setInterval(() => {
      if (!client.get(newTorrent.infoHash)) {
        clearInterval(logInterval);
        return;
      }
      console.log(`[Service] Torrent status: ${Math.round(newTorrent.downloadSpeed / 1024)} KB/s | Peers: ${newTorrent.numPeers} | Progress: ${(newTorrent.progress * 100).toFixed(1)}%`);
    }, 4000);

    newTorrent.on("error", (err: any) => {
      console.error(`[Service] Torrent error:`, err.message || err);
      clearInterval(logInterval);
      torrentMap.delete(torrentQuery);
    });

    if (newTorrent.ready) {
      handleTorrent(newTorrent);
    } else {
      console.log("[Service] Waiting for torrent metadata...");
      newTorrent.once("ready", () => {
        console.log("[Service] Torrent metadata received!");
        handleTorrent(newTorrent);
      });
    }
  } catch (err: any) {
    console.error("[Service] Error adding torrent:", err);
    res.status(500).json({ error: "Failed to initialize torrent: " + err.message });
  }
});

app.get("/proxy", async (req, res) => {
  const url = req.query.url as string;
  if (!url) {
    res.status(400).json({ error: "Missing url parameter" });
    return;
  }

  try {
    const response = await fetch(url);
    if (!response.ok) {
      res.status(response.status).json({ error: `Failed fetching proxied url: ${response.statusText}` });
      return;
    }

    const contentType = response.headers.get("content-type");
    if (contentType) {
      res.setHeader("Content-Type", contentType);
    }

    res.setHeader("Access-Control-Allow-Origin", "*");

    const body = response.body;
    if (body) {
      const reader = body.getReader();
      const pump = async () => {
        const { done, value } = await reader.read();
        if (done) {
          res.end();
          return;
        }
        res.write(value);
        await pump();
      };
      await pump();
    } else {
      res.end();
    }
  } catch (err: any) {
    res.status(500).json({ error: "Proxy request failed: " + err.message });
  }
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`FreeStream local companion service is running on http://127.0.0.1:${PORT}`);
});

function getMimeType(fileName: string): string {
  const ext = fileName.substring(fileName.lastIndexOf(".")).toLowerCase();
  switch (ext) {
    case ".mp4":
      return "video/mp4";
    case ".mkv":
      return "video/x-matroska";
    case ".avi":
      return "video/x-msvideo";
    case ".mov":
      return "video/quicktime";
    case ".webm":
      return "video/webm";
    case ".mp3":
      return "audio/mpeg";
    case ".m4a":
      return "audio/mp4";
    case ".vtt":
      return "text/vtt";
    case ".srt":
      return "text/plain";
    default:
      return "application/octet-stream";
  }
}
