import { createHash } from 'node:crypto'
import { readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Every file under a folder, as paths relative to that folder with forward slashes. */
function listFiles(dir: string): string[] {
  const out: string[] = []
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const full = join(d, name)
      if (statSync(full).isDirectory()) walk(full)
      else out.push(relative(dir, full).split('\\').join('/'))
    }
  }
  walk(dir)
  return out
}

/**
 * Emits sw.js with the list of built files, so the installed app opens offline.
 * Its version changes whenever a file name (content hash) changes, which makes
 * browsers install the new worker and drop the old cache.
 */
function serviceWorker(): Plugin {
  return {
    name: 'roomplanner-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map'))
      const pub = listFiles('public').filter((f) => !f.startsWith('screenshots/'))
      const precache = ['./', ...new Set([...built, ...pub])].sort()
      const stamp = pub.map((f) => `${f}:${statSync(join('public', f)).size}`)
      const version = createHash('sha256').update([...built, ...stamp].join('|')).digest('hex').slice(0, 12)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: swSource(version, precache) })
    },
  }
}

function swSource(version: string, precache: string[]) {
  return `// Generated at build time by vite.config.ts. Do not edit.
const VERSION = ${JSON.stringify(version)}
const CACHE = 'roomplanner-' + VERSION
const FONT_CACHE = 'roomplanner-fonts'
const PRECACHE = ${JSON.stringify(precache)}
const INDEX = new URL('index.html', self.registration.scope).href
// Some servers answer with "Vary: Origin"; module scripts and plain fetches differ in
// that header, which must not stop the cached copy from being used offline.
const MATCH = { ignoreVary: true }

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('roomplanner-') && k !== CACHE && k !== FONT_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // Pages: try the network for the newest version, fall back to the cached app.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((cache) => cache.put(INDEX, copy))
          }
          return res
        })
        .catch(() =>
          caches
            .match(INDEX, MATCH)
            .then((hit) => hit || caches.match(new URL('./', self.registration.scope).href, MATCH)),
        ),
    )
    return
  }

  // Web fonts: serve the cached copy, refresh it in the background.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then((cache) =>
        cache.match(req).then((hit) => {
          const fresh = fetch(req)
            .then((res) => {
              if (res.ok || res.type === 'opaque') cache.put(req, res.clone())
              return res
            })
            .catch(() => hit)
          return hit || fresh
        }),
      ),
    )
    return
  }

  // App files: names carry a content hash, so a cached copy is always right.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req, MATCH).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && url.pathname.startsWith(new URL(self.registration.scope).pathname)) {
              const copy = res.clone()
              caches.open(CACHE).then((cache) => cache.put(req, copy))
            }
            return res
          }),
      ),
    )
  }
})
`
}

// Relative base so the build works on GitHub Pages (/RoomPlanner/) and any other path.
export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
})
