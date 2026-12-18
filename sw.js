/* Serve solo a rendere installabile la web app: non salva nulla, i dati arrivano sempre da Supabase */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
