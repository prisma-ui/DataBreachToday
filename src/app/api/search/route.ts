import { NextRequest } from "next/server";
import { scrapeSearch } from "@/lib/scraper";
import { successResponse, errorResponse, paginateArray, parseIntParam } from "@/lib/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/search
 *
 * Searches databreachtoday.com using:
 *   /search-results?q=<query>&SearchType=articles
 *
 * Query params:
 *   q     - search query (required, min 2 chars)
 *   page  - page number (default: 1)
 *   limit - results per page (default: 20, max: 50)
 *
 * Example:
 *   /api/search?q=ransomware&page=1&limit=10
 */
export async function GET(request: NextRequest) {
  const startTime = Date.now();

  try {
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q");
    const page = parseIntParam(searchParams.get("page"), 1);
    const limit = Math.min(parseIntParam(searchParams.get("limit"), 20), 50);

    if (!q || q.trim().length < 2) {
      return errorResponse(
        "INVALID_QUERY",
        "Search query 'q' must be at least 2 characters",
        400
      );
    }

    const result = await scrapeSearch(q.trim(), page, {
      cache: true,
      cacheTtl: 5 * 60 * 1000,
    });

    const { items, pagination } = paginateArray(result.data, 1, limit);

    return successResponse(
      { articles: items, query: q.trim(), pagination },
      { cached: result.fromCache, duration: Date.now() - startTime }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/search] Error:", message);

    if (message.includes("429")) {
      return errorResponse("RATE_LIMITED", "Source is rate limiting requests — try again shortly", 429);
    }
    if (message.includes("abort") || message.includes("timeout")) {
      return errorResponse("TIMEOUT", "Request to source timed out", 504);
    }
    return errorResponse("SCRAPE_ERROR", message, 500);
  }
}
