/*
 * Service worker de LWScout — juste ce qu'il faut pour que le site s'installe comme une appli.
 *
 * Deux règles, et pas une de plus :
 *  1. On ne touche QU'AUX fichiers du site lui-même (même origine, GET). Firestore, l'auth
 *     Firebase et tout autre domaine passent sans jamais être mis en cache : les données
 *     restent toujours celles de la base, en direct.
 *  2. Réseau d'abord. Le cache ne sert que hors ligne, pour que l'appli s'ouvre quand même
 *     (en mode lecture de ce qui a déjà été chargé). Une nouvelle version publiée sur
 *     GitHub Pages est donc prise dès la prochaine ouverture, sans rien vider à la main.
 */
const CACHE = 'lwscout-v1'

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(['./', './manifest.webmanifest', './icons/icon-192.png']))
      .catch(() => undefined),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  e.respondWith(
    fetch(req)
      .then((rep) => {
        if (rep.ok && rep.type === 'basic') {
          const copie = rep.clone()
          caches.open(CACHE).then((c) => c.put(req, copie))
        }
        return rep
      })
      .catch(() =>
        caches
          .match(req)
          .then((r) => r || (req.mode === 'navigate' ? caches.match('./') : undefined))
          .then((r) => r || Response.error()),
      ),
  )
})
