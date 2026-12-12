const fs = require("fs");
const http = require("http");
const path = require("path");
const { WebSocketServer } = require("ws");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".tflite": "application/octet-stream",
  ".binarypb": "application/octet-stream",
  ".txt": "text/plain; charset=utf-8",
};

function createAppServer(rootDir) {
  const root = path.resolve(rootDir);

  const server = http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end("Method not allowed");
      return;
    }
    let url;
    try { url = new URL(req.url, "http://127.0.0.1"); }
    catch {
      res.writeHead(400);
      res.end("Bad request");
      return;
    }
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.includes("\0")) {
      res.writeHead(400);
      res.end("Bad request");
      return;
    }
    if (pathname === "/live") {
      res.writeHead(302, { Location: `/live/${url.search}` });
      res.end();
      return;
    }
    if (pathname !== "/live" && !pathname.startsWith("/live/")) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const liveRoot = path.resolve(root, "live");
    let inside = pathname.slice("/live".length);
    if (inside === "" || inside === "/") inside = "/index.html";
    const filePath = path.resolve(liveRoot, `.${inside}`);
    if (filePath !== liveRoot && !filePath.startsWith(liveRoot + path.sep)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    fs.stat(filePath, (statErr, stat) => {
      if (statErr) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const finalPath = stat.isDirectory() ? path.join(filePath, "index.html") : filePath;
      if (finalPath !== liveRoot && !finalPath.startsWith(liveRoot + path.sep)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      fs.readFile(finalPath, (readErr, data) => {
        if (readErr) {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const type = MIME[path.extname(finalPath).toLowerCase()] || "application/octet-stream";
        res.writeHead(200, {
          "Content-Type": type,
          "Content-Length": data.length,
          "Cache-Control": "no-cache",
        });
        res.end(req.method === "HEAD" ? undefined : data);
      });
    });
  });

  const sockets = new WebSocketServer({ server, path: "/got-signal" });
  sockets.on("connection", (socket) => {
    socket.on("message", (data, isBinary) => {
      if (isBinary) return;
      const text = typeof data === "string" ? data : data.toString("utf8");
      for (const client of sockets.clients) {
        if (client !== socket && client.readyState === 1) client.send(text);
      }
    });
  });

  return { server, sockets };
}

function listen(server, preferred) {
  const start = preferred || 47831;
  return new Promise((resolve, reject) => {
    const tryPort = (port) => {
      const onError = (err) => {
        server.off("error", onError);
        if (err && err.code === "EADDRINUSE" && port < start + 20) tryPort(port + 1);
        else reject(err);
      };
      server.once("error", onError);
      server.listen(port, "127.0.0.1", () => {
        server.off("error", onError);
        resolve(port);
      });
    };
    tryPort(start);
  });
}

module.exports = { createAppServer, listen };
