const BUILD_VERSION = new URL(self.location.href).searchParams.get("v") || "local";
const scopeKey = new URL(self.registration.scope).pathname.replace(/^\/|\/$/g, "").replace(/[^a-z\d-]/gi, "-") || "root";
const CACHE_PREFIX = `dolca-minimal-${scopeKey}-`;
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_VERSION}`;
const ASSET_VERSIONS = {};
const APP_FILES = [
	"index.html",
	"productos.html",
	"ofertas.html",
	"carrito.html",
	"contacto.html",
	"pages/admin.html",
	"manifest.webmanifest",
	"assets/logo.svg",
	"assets/helado-hero.svg",
	"css/style.css",
	"css/responsive.css",
	"css/minimal.css",
	"css/cart.css",
	"css/admin.css",
	"js/main.js",
	"js/catalog-page.js",
	"js/cart.js",
	"js/contact.js",
	"js/admin.js",
	"js/pwa.js",
	"js/products.js",
	"js/search.js",
	"productos.json",
	"contacto.json",
	"pedidos.json"
];

const appUrl = (path) => {
	const url = new URL(path, self.registration.scope);
	const assetPath = path.replace(/^\.\//, "");
	url.searchParams.set("v", ASSET_VERSIONS[assetPath] || BUILD_VERSION);
	return url.href;
};

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches.open(CACHE_NAME)
			.then((cache) => cache.addAll(APP_FILES.map(appUrl)))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches.keys()
			.then((cacheNames) => Promise.all(
				cacheNames.filter((cacheName) => (cacheName.startsWith(CACHE_PREFIX) || cacheName === "dolca-minimal-v12") && cacheName !== CACHE_NAME).map((cacheName) => caches.delete(cacheName))
			))
			.then(() => self.clients.claim())
	);
});

self.addEventListener("fetch", (event) => {
	const request = event.request;
	if (request.method !== "GET") return;

	const requestUrl = new URL(request.url);
	if (requestUrl.origin !== self.location.origin) return;

	event.respondWith((async () => {
		const cache = await caches.open(CACHE_NAME);
		try {
			const response = await fetch(request, request.mode === "navigate" ? { cache: "no-cache" } : {});
			if (response.ok) await cache.put(request, response.clone());
			return response;
		} catch (error) {
			const cachedResponse = await cache.match(request);
			if (cachedResponse) return cachedResponse;

			if (request.mode === "navigate") {
				const pageUrl = new URL(request.url);
				const scopePath = new URL(self.registration.scope).pathname;
				const relativePagePath = pageUrl.pathname.startsWith(scopePath)
					? pageUrl.pathname.slice(scopePath.length)
					: "";
				const cachedPage = await cache.match(appUrl(relativePagePath || "index.html"));
				if (cachedPage) return cachedPage;
				const homePage = await cache.match(appUrl("index.html"));
				if (homePage) return homePage;
			}

			throw error;
		}
	})());
});
