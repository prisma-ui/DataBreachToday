import * as cheerio from "cheerio";
import type { Article, Author, Category, ScrapeOptions, ScrapeResult } from "@/types";

// ============================================================
// Constants — verified against live HTML 2026-05
// ============================================================

const BASE_URL = "https://www.databreachtoday.com";
const CDN_BASE = "https://ismg-cdn.nyc3.cdn.digitaloceanspaces.com";
const PROXY_URL = process.env.CLOUDFLARE_WORKER_URL || "";
const DEFAULT_TIMEOUT = 15000;

// Rotate UAs to reduce 429s
const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Safari/605.1.15",
];

const cache = new Map<string, { data: unknown; expiresAt: number }>();

// ============================================================
// Helpers
// ============================================================

function randomUA(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

/** Normalize relative URLs to absolute. Handle // protocol-relative too. */
function absUrl(href: string): string {
  if (!href) return "";
  if (href.startsWith("//")) return `https:${href}`;
  if (href.startsWith("http")) return href;
  return `${BASE_URL}${href.startsWith("/") ? href : `/${href}`}`;
}

/** Extract article slug from a URL like /some-article-slug-a-31708 */
function slugFromUrl(href: string): string {
  return href.split("?")[0].split("/").filter(Boolean).pop() || "";
}

/** Generate a stable ID from slug or URL */
function makeId(slug: string, url: string): string {
  return slug || Buffer.from(url).toString("base64").slice(0, 16);
}

// ============================================================
// Fetch with proxy + cache + retry
// ============================================================

async function fetchWithProxy(
  url: string,
  options: ScrapeOptions = {}
): Promise<{ html: string; fromCache: boolean; duration: number }> {
  const {
    useProxy = !!PROXY_URL,
    timeout = DEFAULT_TIMEOUT,
    cache: useCache = true,
    cacheTtl = 300_000,
  } = options;

  const cacheKey = `fetch:${url}`;
  if (useCache) {
    const hit = cache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) {
      return { html: hit.data as string, fromCache: true, duration: 0 };
    }
  }

  const start = Date.now();
  const targetUrl =
    useProxy && PROXY_URL
      ? `${PROXY_URL}?url=${encodeURIComponent(url)}`
      : url;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": randomUA(),
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate, br",
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
        Referer: "https://www.google.com/",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "cross-site",
        "Upgrade-Insecure-Requests": "1",
        ...(useProxy && process.env.PROXY_SECRET
          ? { "X-Proxy-Secret": process.env.PROXY_SECRET }
          : {}),
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const html = await response.text();
    const duration = Date.now() - start;

    if (useCache) {
      cache.set(cacheKey, { data: html, expiresAt: Date.now() + cacheTtl });
    }

    return { html, fromCache: false, duration };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================
// Article list card parser
// Actual site structure (verified from /latest-news):
//
//   <a href="/article-slug-a-XXXXX">
//     <img src="https://ismg-cdn.nyc3.cdn...jpg" />
//   </a>
//   <a href="/category-name-c-XXX">Category Name</a>
//   <h2><a href="/article-slug-a-XXXXX">Title Text</a></h2>
//   <a href="/authors/author-name-i-XXXX">Author Name</a> • May 15, 2026
//   <p>Excerpt text...</p>
//
// These groups are siblings inside a <div> wrapper — not wrapped in <article>.
// We parse the whole page by finding all h2 > a pointing to articles.
// ============================================================

function parseListPage($: cheerio.CheerioAPI, sourceUrl: string): Article[] {
  const articles: Article[] = [];
  const seen = new Set<string>();

  // Every article title on list pages is an <h2><a href="/slug-a-NNNNN">
  $("h2 a[href], h3 a[href]").each((_, titleAnchor) => {
    const $a = $(titleAnchor);
    const href = $a.attr("href") || "";
    const title = $a.text().trim();

    // Only article URLs match pattern *-a-NNNNN or *-p-NNNNN (blog posts)
    if (!href || !title) return;
    const isArticle = /-(a|p|w)-\d+$/.test(href.split("?")[0]);
    if (!isArticle) return;

    const url = absUrl(href);
    if (seen.has(url)) return;
    seen.add(url);

    const slug = slugFromUrl(href);

    // The anchor's parent <h2>, then look at surrounding siblings for metadata.
    // The DOM order around the h2 is:
    //   prev sibling: author/date line  (or category link)
    //   prev-prev:    category link
    //   next sibling: excerpt <p>
    //   preceding img: wrapped in <a> before the category link
    const $h2 = $a.parent(); // <h2> or <h3>
    const $container = $h2.parent(); // wrapper div

    // Category — find the closest <a href="*-c-*"> before the h2
    let category = "";
    let categoryUrl = "";
    $container.find("a[href]").each((_, el) => {
      const catHref = $(el).attr("href") || "";
      if (/-c-\d+$/.test(catHref)) {
        category = $(el).text().trim();
        categoryUrl = absUrl(catHref);
      }
    });

    // Author — find <a href="/authors/...">
    let authorName = "DataBreachToday Staff";
    let authorUrl: string | undefined;
    $container.find("a[href*='/authors/']").each((_, el) => {
      const name = $(el).text().trim();
      if (name) {
        authorName = name;
        authorUrl = absUrl($(el).attr("href") || "");
      }
    });

    // Date — text node near author that matches "Month DD, YYYY"
    let publishedAt = "";
    const containerText = $container.text();
    const dateMatch = containerText.match(
      /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4}/
    );
    if (dateMatch) {
      publishedAt = new Date(dateMatch[0]).toISOString();
    }
    if (!publishedAt) publishedAt = new Date().toISOString();

    // Excerpt — first <p> in container that is NOT inside a heading
    let excerpt = "";
    $container.find("p").each((_, p) => {
      const text = $(p).text().trim();
      if (text.length > 30 && !excerpt) excerpt = text;
    });

    // Image — first <img> in container, CDN URL
    let imageUrl: string | undefined;
    const imgSrc =
      $container.find("img").first().attr("src") ||
      $container.find("img").first().attr("data-src");
    if (imgSrc) {
      imageUrl = absUrl(imgSrc);
    }

    // Has video indicator (►)
    const hasVideo = $container.text().includes("►") ||
      $container.find("[class*='video'], [class*='play']").length > 0;

    const author: Author = { name: authorName, url: authorUrl };
    const id = makeId(slug, url);

    articles.push({
      id,
      title,
      url,
      slug,
      excerpt,
      author,
      publishedAt,
      category: category || "Security",
      subcategory: categoryUrl ? undefined : undefined,
      tags: category ? [category] : [],
      imageUrl,
      imageAlt: title,
      sourceUrl,
      ...(hasVideo ? { readingTime: 0 } : {}),
    });
  });

  return articles;
}

// ============================================================
// Article detail parser  
// Verified selectors for /article-slug-a-NNNNN pages
// ============================================================

function parseArticleDetail($: cheerio.CheerioAPI, url: string): Article {
  const slug = slugFromUrl(url);

  // Title — <h1> on article pages
  const title =
    $("h1").first().text().trim() ||
    $("meta[property='og:title']").attr("content")?.replace(/\s*[|\-]\s*DataBreachToday.*$/, "").trim() ||
    $("title").text().replace(/\s*[|\-]\s*DataBreachToday.*$/, "").trim() ||
    "Untitled";

  // Meta description / excerpt
  const excerpt =
    $("meta[name='description']").attr("content") ||
    $("meta[property='og:description']").attr("content") ||
    "";

  // Main article content body
  // The site wraps article body in a div with class containing "article" or "content"
  const $body = $(
    ".articleBody, .article-body, [itemprop='articleBody'], " +
    ".content-body, .article-content, .story-body, " +
    "article .body, .main-content .body"
  ).first();

  const content = $body.length
    ? $body
        .find("p, h2, h3, h4, blockquote, li")
        .map((_, el) => $(el).text().trim())
        .get()
        .filter((t) => t.length > 0)
        .join("\n\n")
    : // Fallback: grab all <p> inside <main> that have substantial text
      $("main p, #main p")
        .map((_, el) => $(el).text().trim())
        .get()
        .filter((t) => t.length > 40)
        .join("\n\n");

  // Author — <a href="/authors/..."> on article page
  const $authorLink = $("a[href*='/authors/']").first();
  const authorName =
    $authorLink.text().trim() ||
    $("meta[name='author']").attr("content") ||
    "DataBreachToday Staff";
  const authorHref = $authorLink.attr("href") || "";
  const authorBio = $("[class*='author-bio'], [class*='authorBio']").first().text().trim();
  const authorAvatar =
    $("[class*='author'] img, [class*='byline'] img").first().attr("src") || undefined;

  const author: Author = {
    name: authorName,
    url: authorHref ? absUrl(authorHref) : undefined,
    bio: authorBio || undefined,
    avatar: authorAvatar ? absUrl(authorAvatar) : undefined,
  };

  // Dates — try structured data first, then <time>, then meta
  const publishedAt =
    $("time[itemprop='datePublished']").attr("datetime") ||
    $("meta[property='article:published_time']").attr("content") ||
    $("time").first().attr("datetime") ||
    (() => {
      const m = $("body").text().match(
        /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4}/
      );
      return m ? new Date(m[0]).toISOString() : new Date().toISOString();
    })();

  const updatedAt =
    $("time[itemprop='dateModified']").attr("datetime") ||
    $("meta[property='article:modified_time']").attr("content") ||
    undefined;

  // Category — breadcrumb link matching -c-NNNNN pattern
  let category = "";
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    if (/-c-\d+$/.test(href) && !category) {
      category = $(el).text().trim();
    }
  });
  if (!category) {
    category =
      $("meta[property='article:section']").attr("content") || "Security";
  }

  // Tags — meta keywords + any tag links
  const tags: string[] = [];
  const keywords = $("meta[name='keywords']").attr("content") || "";
  keywords
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .forEach((k) => { if (!tags.includes(k)) tags.push(k); });

  $("a[href*='/tag/'], a[href*='/tags/'], [class*='tag'] a").each((_, el) => {
    const tag = $(el).text().trim();
    if (tag && !tags.includes(tag)) tags.push(tag);
  });

  // If we have a category, add it as a tag too
  if (category && !tags.includes(category)) tags.unshift(category);

  // Hero image — og:image is most reliable
  const imageUrl =
    $("meta[property='og:image']").attr("content") ||
    $("meta[name='twitter:image']").attr("content") ||
    $(`img[src*='${CDN_BASE}']`).first().attr("src") ||
    $("article img, .article-hero img").first().attr("src") ||
    undefined;
  const imageAlt =
    $("meta[property='og:image:alt']").attr("content") ||
    $("article img").first().attr("alt") ||
    title;

  // Reading time estimate
  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  const id = makeId(slug, url);

  return {
    id,
    title,
    url,
    slug,
    excerpt,
    content,
    author,
    publishedAt,
    updatedAt,
    category,
    tags,
    imageUrl: imageUrl ? absUrl(imageUrl) : undefined,
    imageAlt,
    readingTime,
    sourceUrl: url,
  };
}

// ============================================================
// Resources page parser
// /resources — whitepapers, webinars, reports
// ============================================================

function parseResourcesPage($: cheerio.CheerioAPI): Article[] {
  const articles: Article[] = [];
  const seen = new Set<string>();

  // Resources use <a href="/whitepapers/..."> and <a href="/*-a-NNNNN?rf=...">
  $("a[href]").each((_, el) => {
    const $a = $(el);
    const href = ($a.attr("href") || "").split("?")[0]; // strip ?rf= tracking
    const title = $a.attr("title") || $a.find("img").attr("alt") || $a.text().trim();

    if (!title || title.length < 10) return;
    const isResource =
      /-(a|w|p)-\d+$/.test(href) ||
      href.includes("/whitepapers/") ||
      href.includes("/webinars/") ||
      href.includes("/case-studies/");
    if (!isResource) return;

    const url = absUrl(href);
    if (seen.has(url)) return;
    seen.add(url);

    const slug = slugFromUrl(href);

    // Determine resource type from URL
    let category = "Resources";
    if (href.includes("/whitepapers/")) category = "Whitepaper";
    else if (href.includes("/webinars/")) category = "Webinar";
    else if (href.includes("/case-studies/")) category = "Case Study";

    // Image — sibling or child img
    const $parent = $a.parent();
    const imgSrc =
      $a.find("img").first().attr("src") ||
      $parent.find("img").first().attr("src");
    const imageUrl = imgSrc ? absUrl(imgSrc) : undefined;

    articles.push({
      id: makeId(slug, url),
      title,
      url,
      slug,
      excerpt: "",
      author: { name: "DataBreachToday" },
      publishedAt: new Date().toISOString(),
      category,
      tags: [category],
      imageUrl,
      sourceUrl: url,
    });
  });

  return articles;
}

// ============================================================
// Pagination helper — extract total pages from pagination links
// Pattern: /latest-news/p-1697  →  totalPages = 1697
// ============================================================

function parseTotalPages($: cheerio.CheerioAPI): number {
  let max = 1;
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    const m = href.match(/\/p-(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > max) max = n;
    }
  });
  return max;
}

// ============================================================
// Public API
// ============================================================

/**
 * Scrape paginated article list.
 * Supports:
 *   - /latest-news          (all content, chronological)
 *   - /news                 (news articles only)
 *   - /<category-slug>      (category filtered)
 *
 * Pagination URL pattern:  /<section>/p-<N>
 */
export async function scrapeArticles(
  page = 1,
  category?: string,
  options: ScrapeOptions = {}
): Promise<ScrapeResult<Article[] & { totalPages?: number }>> {
  let path: string;
  if (category) {
    path = page > 1 ? `/${category}/p-${page}` : `/${category}`;
  } else {
    path = page > 1 ? `/latest-news/p-${page}` : `/latest-news`;
  }

  const url = `${BASE_URL}${path}`;
  const { html, fromCache, duration } = await fetchWithProxy(url, {
    cacheTtl: 3 * 60 * 1000, // 3 min for news lists
    ...options,
  });

  const $ = cheerio.load(html);
  const articles = parseListPage($, url);
  const totalPages = parseTotalPages($);

  return {
    data: Object.assign(articles, { totalPages }),
    fromCache,
    scrapedAt: new Date().toISOString(),
    duration,
  };
}

/**
 * Scrape full article detail page.
 * Accepts full URL or just the slug (e.g. "article-title-a-31790")
 */
export async function scrapeArticle(
  articleUrl: string,
  options: ScrapeOptions = {}
): Promise<ScrapeResult<Article>> {
  const url = articleUrl.startsWith("http")
    ? articleUrl
    : `${BASE_URL}/${articleUrl}`;

  const { html, fromCache, duration } = await fetchWithProxy(url, {
    cacheTtl: 10 * 60 * 1000,
    ...options,
  });

  const $ = cheerio.load(html);
  const article = parseArticleDetail($, url);

  return {
    data: article,
    fromCache,
    scrapedAt: new Date().toISOString(),
    duration,
  };
}

/**
 * Scrape the /resources page — whitepapers, webinars, reports.
 */
export async function scrapeResources(
  options: ScrapeOptions = {}
): Promise<ScrapeResult<Article[]>> {
  const url = `${BASE_URL}/resources`;
  const { html, fromCache, duration } = await fetchWithProxy(url, {
    cacheTtl: 15 * 60 * 1000,
    ...options,
  });

  const $ = cheerio.load(html);
  const items = parseResourcesPage($);

  return {
    data: items,
    fromCache,
    scrapedAt: new Date().toISOString(),
    duration,
  };
}

/**
 * Scrape top-level navigation categories from the homepage.
 * Category links match pattern: /<name>-c-<id>  OR  /<name>  (nav only)
 */
export async function scrapeCategories(
  options: ScrapeOptions = {}
): Promise<ScrapeResult<Category[]>> {
  const { html, fromCache, duration } = await fetchWithProxy(BASE_URL, {
    cacheTtl: 30 * 60 * 1000,
    ...options,
  });

  const $ = cheerio.load(html);
  const categories: Category[] = [];
  const seen = new Set<string>();

  // Primary: links with -c-NNNNN pattern (confirmed category URLs)
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    const name = $(el).text().trim();
    if (!name || !href || seen.has(href)) return;
    if (/-c-\d+$/.test(href)) {
      const url = absUrl(href);
      const slug = href.split("/").filter(Boolean).pop() || "";
      seen.add(href);
      categories.push({ name, slug, url });
    }
  });

  // Secondary: known top-level nav sections (fallback if no -c- links found)
  if (categories.length === 0) {
    const NAV_SECTIONS = [
      { name: "Latest News", slug: "latest-news", url: `${BASE_URL}/latest-news` },
      { name: "News", slug: "news", url: `${BASE_URL}/news` },
      { name: "Resources", slug: "resources", url: `${BASE_URL}/resources` },
      { name: "Blogs", slug: "blogs", url: `${BASE_URL}/blogs` },
      { name: "Webinars", slug: "webinars", url: `${BASE_URL}/webinars` },
      { name: "Whitepapers", slug: "whitepapers", url: `${BASE_URL}/whitepapers` },
    ];
    categories.push(...NAV_SECTIONS);
  }

  return {
    data: categories,
    fromCache,
    scrapedAt: new Date().toISOString(),
    duration,
  };
}

/**
 * Search articles.
 * Site search URL pattern: /search-results?q=<query>&SearchType=articles
 */
export async function scrapeSearch(
  query: string,
  page = 1,
  options: ScrapeOptions = {}
): Promise<ScrapeResult<Article[]>> {
  // Try both known search URL patterns
  const searchUrl =
    `${BASE_URL}/search-results?q=${encodeURIComponent(query)}&SearchType=articles` +
    (page > 1 ? `&page=${page}` : "");

  const { html, fromCache, duration } = await fetchWithProxy(searchUrl, {
    cacheTtl: 5 * 60 * 1000,
    ...options,
  });

  const $ = cheerio.load(html);

  // Search results use same article card structure
  const articles = parseListPage($, searchUrl);

  return {
    data: articles,
    fromCache,
    scrapedAt: new Date().toISOString(),
    duration,
  };
}

export function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
