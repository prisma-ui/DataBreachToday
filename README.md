# DataBreachToday Scraper API

Production-grade web scraping API for [DataBreachToday.com](https://www.databreachtoday.com) — cybersecurity news, breach reports, and threat intelligence.

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Scraping | Cheerio + native `fetch()` |
| Proxy | Cloudflare Workers (free tier) |
| Styling | Tailwind CSS |
| Analytics | Vercel Analytics + Speed Insights |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/articles` | Paginated article list |
| `GET` | `/api/article` | Full article content |
| `GET` | `/api/categories` | Site categories |
| `GET` | `/api/search` | Search articles |

### `/api/articles`

```
GET /api/articles?page=1&limit=20&category=ransomware
```

**Params:**
- `page` — page number (default: `1`)
- `limit` — items per page (default: `20`, max: `50`)
- `category` — category slug filter (optional)

### `/api/article`

```
GET /api/article?url=https://www.databreachtoday.com/some-article-slug
GET /api/article?slug=some-article-slug
```

**Params:**
- `url` — full article URL (required if no `slug`)
- `slug` — article path slug (alternative)

### `/api/categories`

```
GET /api/categories
```

No params. Returns all top-level navigation categories.

### `/api/search`

```
GET /api/search?q=ransomware+attack&page=1&limit=20
```

**Params:**
- `q` — search query string (required, min 2 chars)
- `page` — page number (default: `1`)
- `limit` — results per page (default: `20`)

## Response Format

All endpoints return a consistent envelope:

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2025-01-15T09:30:00.000Z",
    "cached": false,
    "source": "databreachtoday.com",
    "requestId": "req_1705312200_abc123",
    "duration": 842
  }
}
```

### Article Schema

```typescript
{
  id: string
  title: string
  url: string
  slug: string
  excerpt: string
  content?: string      // only from /api/article
  author: {
    name: string
    url?: string
    bio?: string
  }
  publishedAt: string   // ISO 8601
  updatedAt?: string
  category: string
  tags: string[]
  imageUrl?: string
  readingTime?: number  // minutes
}
```

## Setup

### 1. Clone & install

```bash
git clone https://github.com/you/databreachtoday-scraper
cd databreachtoday-scraper
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
# Edit .env.local with your values
```

### 3. Deploy Cloudflare Worker (recommended)

```bash
cd cloudflare-worker
npm install -g wrangler

# Login
wrangler login

# Set the shared secret
wrangler secret put PROXY_SECRET

# Edit wrangler.toml — update ALLOWED_ORIGINS with your Vercel URL
# Then deploy:
wrangler deploy

# Copy the worker URL to CLOUDFLARE_WORKER_URL in .env.local
```

### 4. Run locally

```bash
npm run dev
# → http://localhost:3000
```

### 5. Deploy to Vercel

```bash
npx vercel --prod
# Set env vars in Vercel dashboard:
# - CLOUDFLARE_WORKER_URL
# - PROXY_SECRET
```

## Caching Strategy

| Endpoint | Cache TTL |
|----------|-----------|
| `/api/articles` | 5 minutes |
| `/api/article` | 10 minutes |
| `/api/categories` | 30 minutes |
| `/api/search` | 5 minutes |
| Cloudflare edge cache | 5 minutes |

Cache is stored in-memory (Next.js process). For production scale, swap for Redis or Vercel KV.

## Error Codes

| Code | HTTP | Description |
|------|------|-------------|
| `INVALID_PARAM` | 400 | Missing or invalid query parameter |
| `INVALID_URL` | 400 | URL not from allowed domain |
| `INVALID_QUERY` | 400 | Search query too short |
| `NOT_FOUND` | 404 | Article not found |
| `TIMEOUT` | 504 | Source request exceeded 15s |
| `SCRAPE_ERROR` | 500 | General scraping failure |

## Architecture

```
Client Request
     ↓
Next.js API Route (/api/*)
     ↓
In-Memory Cache Check
     ↓ (miss)
Cloudflare Worker (proxy)
     ↓
DataBreachToday.com
     ↓
Cheerio HTML Parser
     ↓
Typed JSON Response
```

## Legal Notice

This tool is for **educational and research purposes only**. Always respect:
- `robots.txt` of target sites
- Rate limits and server load
- Terms of service of scraped websites
- Copyright of scraped content

Do not use for commercial data aggregation without permission.
