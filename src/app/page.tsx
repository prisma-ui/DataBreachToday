import Link from "next/link";

const endpoints = [
  {
    method: "GET",
    path: "/api/articles",
    description: "Fetch paginated article list from /latest-news, /news, or any category slug",
    params: [
      { name: "page", type: "number", default: "1", desc: "Page number — site uses /p-N pattern (1697 pages total)" },
      { name: "limit", type: "number", default: "20", desc: "Client-side slice limit (max: 50)" },
      { name: "category", type: "string", default: "latest-news", desc: "Section slug: latest-news · news · ransomware · cybercrime · etc." },
      { name: "section", type: "string", default: "-", desc: "Pass 'resources' to scrape /resources (whitepapers, webinars)" },
    ],
    examples: [
      "/api/articles",
      "/api/articles?category=news&page=2",
      "/api/articles?category=ransomware",
      "/api/articles?section=resources",
    ],
    color: "emerald",
    badge: "LIST",
  },
  {
    method: "GET",
    path: "/api/article",
    description: "Scrape full article detail: body text, author bio, tags, reading time",
    params: [
      { name: "url", type: "string", default: "-", desc: "Full article URL — required if no slug" },
      { name: "slug", type: "string", default: "-", desc: "Article slug, e.g. how-to-secure-ai-agents-before-they-breach-your-stack-a-31790" },
    ],
    examples: [
      "/api/article?slug=how-to-secure-ai-agents-before-they-breach-your-stack-a-31790",
      "/api/article?url=https://www.databreachtoday.com/new-cisco-sd-wan-zero-day-grants-admin-access-a-31708",
    ],
    color: "blue",
    badge: "DETAIL",
  },
  {
    method: "GET",
    path: "/api/categories",
    description: "All category links from homepage — URLs match pattern /<name>-c-<id>",
    params: [],
    examples: ["/api/categories"],
    color: "violet",
    badge: "META",
  },
  {
    method: "GET",
    path: "/api/search",
    description: "Full-text search via /search-results?q=&SearchType=articles",
    params: [
      { name: "q", type: "string", default: "-", desc: "Search query (required, min 2 chars)" },
      { name: "page", type: "number", default: "1", desc: "Page number" },
      { name: "limit", type: "number", default: "20", desc: "Results per page" },
    ],
    examples: [
      "/api/search?q=ransomware+attack",
      "/api/search?q=zero+day&page=2",
    ],
    color: "amber",
    badge: "SEARCH",
  },
];

const colorMap: Record<string, { card: string; badge: string; accent: string }> = {
  emerald: {
    card: "border-emerald-500/20 bg-emerald-500/[0.03]",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    accent: "text-emerald-400",
  },
  blue: {
    card: "border-blue-500/20 bg-blue-500/[0.03]",
    badge: "bg-blue-500/15 text-blue-300 border-blue-500/30",
    accent: "text-blue-400",
  },
  violet: {
    card: "border-violet-500/20 bg-violet-500/[0.03]",
    badge: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    accent: "text-violet-400",
  },
  amber: {
    card: "border-amber-500/20 bg-amber-500/[0.03]",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    accent: "text-amber-400",
  },
};

const urlPatterns = [
  { pattern: "/latest-news/p-{N}", desc: "All content, newest first — 1,697 pages", example: "/latest-news/p-2" },
  { pattern: "/news", desc: "News articles only", example: "/news" },
  { pattern: "/resources", desc: "Whitepapers, webinars, case studies", example: "/resources" },
  { pattern: "/{slug}-a-{id}", desc: "Article detail page", example: "/new-cisco-sd-wan-zero-day-grants-admin-access-a-31708" },
  { pattern: "/{slug}-p-{id}", desc: "Blog post detail page", example: "/blogs/upscale-vs-upskill-real-cybersecurity-gap-p-4119" },
  { pattern: "/{slug}-w-{id}", desc: "Whitepaper detail page", example: "/whitepapers/sase-zero-trust-backbone-integrated-security-ebook-w-15136" },
  { pattern: "/{slug}-c-{id}", desc: "Category listing", example: "/artificial-intelligence-machine-learning-c-469" },
  { pattern: "/authors/{name}-i-{id}", desc: "Author profile", example: "/authors/mathew-j-schwartz-i-892" },
  { pattern: "/search-results?q={q}&SearchType=articles", desc: "Full-text search", example: "/search-results?q=ransomware&SearchType=articles" },
];

const knownCategories = [
  "artificial-intelligence-machine-learning-c-469",
  "agentic-ai-c-940",
  "cybercrime-c-416",
  "cyberwarfare-nation-state-attacks-c-420",
  "ransomware-c-453",
  "network-firewalls-network-access-control-c-452",
  "3rd-party-risk-management-c-434",
  "governance-risk-management-c-93",
  "hipaahitech-c-282",
];

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-surface-950 grid-bg">
      {/* Header */}
      <header className="border-b border-surface-700 bg-surface-950/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-8 h-8 bg-breach-600 rounded flex items-center justify-center glow-red">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div>
              <h1 className="font-display text-xl tracking-widest text-white">BREACHSCRAPER</h1>
              <p className="text-xs font-mono text-zinc-500 -mt-0.5">v1.1.0 · verified selectors · databreachtoday.com</p>
            </div>
          </div>
          <div className="flex items-center gap-5">
            <div className="hidden md:flex items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="status-dot" />
              <span>API ONLINE</span>
            </div>
            <Link
              href="https://www.databreachtoday.com/latest-news"
              target="_blank"
              className="text-xs font-mono text-zinc-500 hover:text-breach-400 transition-colors border border-surface-600 hover:border-breach-700 px-3 py-1.5 rounded"
            >
              SOURCE →
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-16">
        {/* Hero */}
        <div className="mb-20">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-breach-400 bg-breach-950 border border-breach-800 px-3 py-1.5 rounded mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-breach-500 animate-pulse" />
            REAL-TIME THREAT INTELLIGENCE · SELECTORS VERIFIED MAY 2026
          </div>
          <h2 className="font-display text-6xl md:text-8xl tracking-wider text-white mb-6 leading-none">
            BREACH
            <br />
            <span className="text-breach-500 text-glow">INTEL</span>
            <br />
            <span className="text-zinc-600">API</span>
          </h2>
          <p className="text-zinc-400 max-w-xl text-lg leading-relaxed mb-10">
            Production-grade scraping API for{" "}
            <span className="text-white">DataBreachToday.com</span>.
            Selectors reverse-engineered from live HTML — targeting{" "}
            <code className="text-zinc-300 bg-surface-800 px-1.5 py-0.5 rounded text-sm">h2 &gt; a</code> titles,{" "}
            <code className="text-zinc-300 bg-surface-800 px-1.5 py-0.5 rounded text-sm">/authors/*-i-NNNNN</code>{" "}
            bylines, and CDN images at{" "}
            <code className="text-zinc-300 bg-surface-800 px-1.5 py-0.5 rounded text-sm">ismg-cdn.nyc3.cdn.digitaloceanspaces.com</code>.
          </p>
          <div className="flex flex-wrap gap-3">
            {["Next.js 16", "TypeScript", "Cheerio", "Cloudflare Workers", "Vercel Analytics"].map((tech) => (
              <span key={tech} className="text-xs font-mono text-zinc-400 bg-surface-800 border border-surface-600 px-3 py-1.5 rounded">
                {tech}
              </span>
            ))}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-surface-700 rounded-lg overflow-hidden mb-20">
          {[
            { label: "Endpoints", value: "4" },
            { label: "Total Pages", value: "1,697" },
            { label: "Cache TTL", value: "3–30m" },
            { label: "Timeout", value: "15s" },
            { label: "Max Limit", value: "50" },
          ].map((stat) => (
            <div key={stat.label} className="bg-surface-900 p-5">
              <div className="font-display text-2xl text-white tracking-wider">{stat.value}</div>
              <div className="text-xs font-mono text-zinc-500 mt-0.5">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* URL Patterns */}
        <section className="mb-20">
          <h3 className="font-display text-2xl tracking-widest text-zinc-400 mb-2">SITE URL PATTERNS</h3>
          <p className="text-sm text-zinc-500 font-mono mb-6">Verified from live HTML inspection · May 2026</p>
          <div className="bg-surface-900 rounded-lg border border-surface-700 overflow-hidden divide-y divide-surface-700">
            {urlPatterns.map((p) => (
              <div key={p.pattern} className="flex items-start gap-4 px-5 py-3.5">
                <code className="text-sm font-mono text-emerald-400 shrink-0 min-w-0 w-64 truncate">{p.pattern}</code>
                <span className="text-sm text-zinc-400 flex-1">{p.desc}</span>
                <Link
                  href={`https://www.databreachtoday.com${p.example}`}
                  target="_blank"
                  className="text-xs font-mono text-zinc-600 hover:text-zinc-400 transition-colors shrink-0"
                >
                  OPEN ↗
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Endpoints */}
        <section className="mb-20">
          <h3 className="font-display text-3xl tracking-widest text-zinc-400 mb-8">API ENDPOINTS</h3>
          <div className="space-y-5">
            {endpoints.map((ep) => {
              const c = colorMap[ep.color];
              return (
                <div key={ep.path} className={`border rounded-lg overflow-hidden ${c.card}`}>
                  {/* Header row */}
                  <div className="flex items-start gap-4 p-5 border-b border-white/5">
                    <span className={`text-xs font-mono font-bold px-2 py-1 rounded border shrink-0 ${c.badge}`}>
                      {ep.badge}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-xs font-mono font-semibold text-zinc-500">{ep.method}</span>
                        <code className="text-sm font-mono text-white">{ep.path}</code>
                      </div>
                      <p className="text-sm text-zinc-400 mt-1.5">{ep.description}</p>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    {/* Params */}
                    {ep.params.length > 0 && (
                      <div>
                        <p className="text-xs font-mono text-zinc-500 mb-2.5">PARAMETERS</p>
                        <div className="space-y-2">
                          {ep.params.map((param) => (
                            <div key={param.name} className="flex items-start gap-3 text-sm flex-wrap">
                              <code className={`font-mono shrink-0 w-16 ${c.accent}`}>{param.name}</code>
                              <span className="text-xs font-mono text-zinc-600 bg-surface-800 px-1.5 py-0.5 rounded shrink-0 self-start">
                                {param.type}
                              </span>
                              <span className="text-zinc-400 flex-1 min-w-0">{param.desc}</span>
                              <span className="text-xs font-mono text-zinc-600 shrink-0">default: {param.default}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Examples */}
                    <div>
                      <p className="text-xs font-mono text-zinc-500 mb-2">EXAMPLES</p>
                      <div className="space-y-1.5">
                        {ep.examples.map((ex) => (
                          <div key={ex} className="flex items-center gap-3 bg-surface-900 rounded border border-surface-700 px-3 py-2">
                            <code className="text-xs font-mono text-zinc-300 flex-1 break-all">{ex}</code>
                            <Link
                              href={ex}
                              target="_blank"
                              className={`text-xs font-mono shrink-0 hover:opacity-80 transition-opacity ${c.accent}`}
                            >
                              TRY →
                            </Link>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Known categories */}
        <section className="mb-20">
          <h3 className="font-display text-2xl tracking-widest text-zinc-400 mb-2">KNOWN CATEGORIES</h3>
          <p className="text-sm text-zinc-500 font-mono mb-6">
            Pass the slug portion as <code className="text-zinc-300">?category=</code> — e.g.{" "}
            <code className="text-zinc-300">/api/articles?category=ransomware-c-453</code>
          </p>
          <div className="flex flex-wrap gap-2">
            {knownCategories.map((slug) => (
              <div key={slug} className="flex items-center gap-0 border border-surface-600 rounded overflow-hidden">
                <code className="text-xs font-mono text-zinc-400 bg-surface-800 px-3 py-1.5">{slug}</code>
                <Link
                  href={`https://www.databreachtoday.com/${slug}`}
                  target="_blank"
                  className="text-xs font-mono text-zinc-600 hover:text-zinc-400 bg-surface-700 hover:bg-surface-600 px-2.5 py-1.5 transition-colors"
                >
                  ↗
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Response + Schema */}
        <section className="mb-20 grid md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-display text-xl tracking-widest text-zinc-400 mb-4">RESPONSE ENVELOPE</h3>
            <div className="bg-surface-900 rounded-lg border border-surface-700 overflow-hidden h-full">
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-surface-700 bg-surface-800">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/40" />
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/40" />
                  <div className="w-2.5 h-2.5 rounded-full bg-green-500/40" />
                </div>
                <span className="text-xs font-mono text-zinc-500">JSON · all endpoints</span>
              </div>
              <pre className="p-5 text-xs font-mono text-zinc-300 overflow-x-auto leading-relaxed">{`{
  "success": true,
  "data": {
    "articles": [...],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 33940,
      "totalPages": 1697,
      "hasNext": true,
      "hasPrev": false
    },
    "sourceSection": "latest-news"
  },
  "meta": {
    "timestamp": "2026-05-28T09:30:00Z",
    "cached": false,
    "source": "databreachtoday.com",
    "requestId": "req_1748423400_abc123",
    "duration": 912
  }
}`}</pre>
            </div>
          </div>

          <div>
            <h3 className="font-display text-xl tracking-widest text-zinc-400 mb-4">ARTICLE SCHEMA</h3>
            <div className="bg-surface-900 rounded-lg border border-surface-700 overflow-hidden h-full">
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-surface-700 bg-surface-800">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/40" />
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/40" />
                  <div className="w-2.5 h-2.5 rounded-full bg-green-500/40" />
                </div>
                <span className="text-xs font-mono text-zinc-500">TypeScript</span>
              </div>
              <pre className="p-5 text-xs font-mono text-zinc-300 overflow-x-auto leading-relaxed">{`{
  id: string            // slug or base64(url)
  title: string
  url: string           // absolute URL
  slug: string          // e.g. "article-title-a-31790"
  excerpt: string
  content?: string      // full text — /api/article only
  author: {
    name: string
    url?: string        // /authors/name-i-NNNNN
    bio?: string
    avatar?: string
  }
  publishedAt: string   // ISO 8601
  updatedAt?: string
  category: string      // e.g. "Artificial Intelligence..."
  tags: string[]        // category + meta keywords
  imageUrl?: string     // ismg-cdn.nyc3.cdn.digitaloceanspaces.com
  imageAlt?: string
  readingTime?: number  // minutes (0 = video)
  sourceUrl: string
}`}</pre>
            </div>
          </div>
        </section>

        {/* Error codes */}
        <section className="mb-20">
          <h3 className="font-display text-2xl tracking-widest text-zinc-400 mb-6">ERROR CODES</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-surface-700 rounded-lg overflow-hidden">
            {[
              { code: "INVALID_PARAM", status: "400", desc: "Missing or invalid query parameter" },
              { code: "INVALID_URL", status: "400", desc: "URL not from databreachtoday.com" },
              { code: "INVALID_QUERY", status: "400", desc: "Search query too short (min 2 chars)" },
              { code: "NOT_FOUND", status: "404", desc: "Article not found at given URL" },
              { code: "RATE_LIMITED", status: "429", desc: "Source returned 429 — back off and retry" },
              { code: "TIMEOUT", status: "504", desc: "Source request exceeded 15s timeout" },
              { code: "SCRAPE_ERROR", status: "500", desc: "General scraping or parse failure" },
              { code: "INVALID_PAGE", status: "400", desc: "Page number must be >= 1" },
            ].map((err) => (
              <div key={err.code} className="bg-surface-900 p-4 flex items-start gap-4">
                <span className="text-xs font-mono text-breach-400 bg-breach-950 border border-breach-800 px-2 py-0.5 rounded shrink-0">
                  {err.status}
                </span>
                <div>
                  <code className="text-sm font-mono text-white">{err.code}</code>
                  <p className="text-xs text-zinc-500 mt-0.5">{err.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Env setup */}
        <section className="mb-20">
          <h3 className="font-display text-2xl tracking-widest text-zinc-400 mb-4">ENVIRONMENT</h3>
          <div className="bg-surface-900 rounded-lg border border-surface-700 overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-surface-700 bg-surface-800">
              <span className="text-xs font-mono text-zinc-500">.env.local</span>
            </div>
            <pre className="p-5 text-sm font-mono leading-relaxed">
              <span className="text-zinc-500"># Cloudflare Worker proxy URL — rotate IPs, bypass 429s</span>
              {"\n"}
              <span className="text-emerald-400">CLOUDFLARE_WORKER_URL</span>
              <span className="text-zinc-400">=</span>
              <span className="text-amber-300">https://databreachtoday-proxy.your-account.workers.dev</span>
              {"\n\n"}
              <span className="text-zinc-500"># Shared secret — must match wrangler secret put PROXY_SECRET</span>
              {"\n"}
              <span className="text-emerald-400">PROXY_SECRET</span>
              <span className="text-zinc-400">=</span>
              <span className="text-amber-300">your-long-random-secret</span>
              {"\n\n"}
              <span className="text-zinc-500"># Your deployed URL</span>
              {"\n"}
              <span className="text-emerald-400">NEXT_PUBLIC_APP_URL</span>
              <span className="text-zinc-400">=</span>
              <span className="text-amber-300">https://your-app.vercel.app</span>
            </pre>
          </div>
        </section>
      </main>

      <footer className="border-t border-surface-700 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs font-mono text-zinc-600">
            Next.js 16 · Cheerio · Cloudflare Workers · Vercel Analytics
          </p>
          <p className="text-xs font-mono text-zinc-600">
            Scraping{" "}
            <Link href="https://www.databreachtoday.com" target="_blank" className="text-zinc-500 hover:text-zinc-400">
              databreachtoday.com
            </Link>{" "}
            for research purposes
          </p>
        </div>
      </footer>
    </div>
  );
}
