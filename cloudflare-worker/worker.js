/**
 * Cloudflare Worker — Reverse Proxy for DataBreachToday Scraper
 *
 * Deploy: wrangler deploy
 * Free tier: 100,000 requests/day, 10ms CPU time per request
 *
 * This worker:
 * 1. Validates a shared secret so only your Next.js app can use it
 * 2. Forwards fetch requests to the target URL with randomized headers
 * 3. Adds Cloudflare's IP rotation automatically
 * 4. Caches responses via Cache API (per CF edge location)
 */

const ALLOWED_ORIGINS = [
  "https://your-app.vercel.app",        // ← replace with your Vercel URL
  "http://localhost:3000",               // dev
  "http://localhost:3001",
];

const ALLOWED_TARGET_DOMAINS = [
  "databreachtoday.com",
  "www.databreachtoday.com",
  "ismgcdn.com",
];

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_2_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
];

function randomUA() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

function isAllowedDomain(url) {
  try {
    const { hostname } = new URL(url);
    return ALLOWED_TARGET_DOMAINS.some(
      (d) => hostname === d || hostname.endsWith(`.${d}`)
    );
  } catch {
    return false;
  }
}

async function getCachedResponse(cache, cacheKey) {
  try {
    return await cache.match(cacheKey);
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    // CORS pre-flight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, X-Proxy-Secret",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    if (request.method !== "GET") {
      return new Response(JSON.stringify({ error: "Only GET is supported" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ── 1. Validate shared secret ─────────────────────────────────────────
    const secret = request.headers.get("X-Proxy-Secret");
    const expectedSecret = env.PROXY_SECRET;

    if (expectedSecret && secret !== expectedSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ── 2. Parse and validate target URL ─────────────────────────────────
    const { searchParams } = new URL(request.url);
    const targetUrl = searchParams.get("url");

    if (!targetUrl) {
      return new Response(
        JSON.stringify({ error: "Missing 'url' query parameter" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!isAllowedDomain(targetUrl)) {
      return new Response(
        JSON.stringify({ error: "Target domain not allowed" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    // ── 3. Check Cloudflare Cache ─────────────────────────────────────────
    const cache = caches.default;
    const cacheKey = new Request(targetUrl, { method: "GET" });
    const cachedResponse = await getCachedResponse(cache, cacheKey);

    if (cachedResponse) {
      const response = new Response(cachedResponse.body, cachedResponse);
      response.headers.set("X-Cache", "HIT");
      response.headers.set("Access-Control-Allow-Origin", "*");
      return response;
    }

    // ── 4. Fetch from origin ──────────────────────────────────────────────
    const ua = randomUA();

    let originResponse;
    try {
      originResponse = await fetch(targetUrl, {
        headers: {
          "User-Agent": ua,
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
          "Accept-Encoding": "gzip, deflate, br",
          "Cache-Control": "no-cache",
          "Pragma": "no-cache",
          "Sec-Fetch-Dest": "document",
          "Sec-Fetch-Mode": "navigate",
          "Sec-Fetch-Site": "none",
          "Upgrade-Insecure-Requests": "1",
          "Referer": "https://www.google.com/",
        },
        cf: {
          cacheTtl: 300,
          cacheEverything: true,
          cacheTtlByStatus: {
            "200-299": 300,
            "404": 10,
            "500-599": 0,
          },
        },
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch target URL", details: err.message }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!originResponse.ok) {
      return new Response(
        JSON.stringify({
          error: `Origin returned ${originResponse.status}`,
          status: originResponse.status,
        }),
        {
          status: originResponse.status,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // ── 5. Build response with proper headers ─────────────────────────────
    const responseHeaders = new Headers({
      "Content-Type": originResponse.headers.get("Content-Type") || "text/html",
      "Access-Control-Allow-Origin": "*",
      "X-Cache": "MISS",
      "X-Proxied-By": "Cloudflare-Worker",
      "X-Target-URL": targetUrl,
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    });

    const body = await originResponse.arrayBuffer();
    const response = new Response(body, {
      status: 200,
      headers: responseHeaders,
    });

    // Store in cache
    try {
      await cache.put(cacheKey, response.clone());
    } catch {
      // Cache put can fail silently
    }

    return response;
  },
};
