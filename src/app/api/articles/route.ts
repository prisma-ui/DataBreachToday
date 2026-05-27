import { NextRequest } from "next/server";
import { scrapeArticles, scrapeResources } from "@/lib/scraper";
import { successResponse, errorResponse, paginateArray, parseIntParam } from "@/lib/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/articles
 *
 * Scrapes article listings from:
 *   - /latest-news        (default, all content)
 *   - /news               (news only)
 *   - /<category-slug>    (any category)
 *   - resources           (whitepapers, webinars — uses ?section=resources)
 *
 * Query params:
 *   page     - page number (default: 1)
 *   limit    - client-side slice (default: 20, max: 50)
 *   category - category slug OR "latest-news" OR "news" (default: "latest-news")
 *   section  - "resources" to hit /resources page instead
 */
export async function GET(request: NextRequest) {
  const startTime = Date.now();

  try {
    const { searchParams } = request.nextUrl;
    const page = parseIntParam(searchParams.get("page"), 1);
    const limit = Math.min(parseIntParam(searchParams.get("limit"), 20), 50);
    const section = searchParams.get("section");
    const category = searchParams.get("category") || undefined;

    if (page < 1) {
      return errorResponse("INVALID_PAGE", "Page must be >= 1", 400);
    }

    // Resources endpoint
    if (section === "resources") {
      const result = await scrapeResources({ cache: true, cacheTtl: 15 * 60 * 1000 });
      const { items, pagination } = paginateArray(result.data, page, limit);
      return successResponse(
        { articles: items, pagination },
        { cached: result.fromCache, duration: Date.now() - startTime }
      );
    }

    // News / category listing
    const result = await scrapeArticles(page, category, {
      cache: true,
      cacheTtl: 3 * 60 * 1000,
    });

    const totalPages = (result.data as Article[] & { totalPages?: number }).totalPages;
    const { items, pagination } = paginateArray(result.data, 1, limit);

    // Merge server-detected totalPages into pagination
    const mergedPagination = {
      ...pagination,
      total: totalPages ? totalPages * limit : pagination.total,
      totalPages: totalPages ?? pagination.totalPages,
      hasNext: page < (totalPages ?? pagination.totalPages),
    };

    return successResponse(
      { articles: items, pagination: mergedPagination, sourceSection: category || "latest-news" },
      { cached: result.fromCache, duration: Date.now() - startTime }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/articles] Error:", message);

    if (message.includes("429")) {
      return errorResponse("RATE_LIMITED", "Source is rate limiting requests — try again shortly", 429);
    }
    if (message.includes("abort") || message.includes("timeout")) {
      return errorResponse("TIMEOUT", "Request to source timed out", 504);
    }
    return errorResponse("SCRAPE_ERROR", message, 500);
  }
}

// Local type for the extended array
type Article = import("@/types").Article;
