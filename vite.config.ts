import { defineConfig } from "vite";
import type { Plugin, ResolvedConfig } from "vite";
import solid from "vite-plugin-solid";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

function listFiles(dir: string, rel = ""): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const r = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      out.push(...listFiles(full, r));
    } else {
      out.push(r.split(path.sep).join("/"));
    }
  }
  return out;
}

function buildServiceWorker(version: string, precache: string[]): string {
  return `// STxCode offline service worker — generated at build time by vite.config.ts
const VERSION = ${JSON.stringify(version)};
const CACHE = "stxcode-" + VERSION;
const PRECACHE = ${JSON.stringify(precache, null, 2)};
const BASE = new URL("./", self.location.href).href;
const precacheUrls = PRECACHE.map((p) => new URL(p, BASE).href);
const SHELL = new URL("./index.html", BASE).href;

self.addEventListener("install", (event) => {
  // Precache the new version. It waits until the page asks for it
  // (message SKIP_WAITING), so kids are never reloaded mid-puzzle.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(precacheUrls)));
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("stxcode-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Page navigations: network first, fall back to the cached app shell offline.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(SHELL, copy));
          }
          return res;
        })
        .catch(() =>
          caches
            .match(SHELL)
            .then((r) => r || caches.match(new URL("./", BASE).href))
            .then((r) => r || new Response("Offline", { status: 503 })),
        ),
    );
    return;
  }

  // Assets: cache first (hashed files are immutable), otherwise fetch and cache.
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    }),
  );
});
`;
}

/** Generates dist/sw.js after the build, precaching every emitted file. */
function pwaServiceWorker(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "stxcode-pwa-sw",
    apply: "build",
    configResolved(resolved) {
      config = resolved;
    },
    closeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir);
      const files = listFiles(outDir).filter((f) => f !== "sw.js");
      const precache = ["./", ...files.filter((f) => f !== "index.html").map((f) => `./${f}`)];
      if (files.includes("index.html")) precache.push("./index.html");

      const hash = crypto.createHash("sha256");
      for (const f of [...files].sort()) {
        hash.update(f);
        hash.update(fs.readFileSync(path.join(outDir, f)));
      }
      const version = hash.digest("hex").slice(0, 12);

      fs.writeFileSync(
        path.join(outDir, "sw.js"),
        buildServiceWorker(version, precache),
      );
      config.logger.info(
        `PWA: wrote sw.js (cache stxcode-${version}, ${precache.length} precached URLs)`,
      );
    },
  };
}

export default defineConfig({
  plugins: [solid(), tailwindcss(), pwaServiceWorker()],
  base: "./",
});
