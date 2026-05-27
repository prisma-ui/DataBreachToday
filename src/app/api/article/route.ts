import { NextRequest } from "next/server";
import { scrapeArticle } from "@/lib/scraper";
import { successResponse, errorResponse } from "@/lib/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/article
 *
 * Query params:
 *   url  - full article URL to scrape (required if slug not given)
 *   slug - article slug (will construct URL)
 */
export async function GET(request: NextRequest) {
  const startTime = Date.now();

  try {
    const { searchParams } = request.nextUrl;
    const url = searchParams.get("url");
    const slug = searchParams.get("slug");

    if (!url && !slug) {
      return errorResponse(
        "MISSING_PARAM",
        "Either 'url' or 'slug' query parameter is required",
        400
      );
    }

    const articleUrl = url || `https://www.databreachtoday.com/${slug}`;

    // Validate URL is from the allowed domain
    try {
      const parsed = new URL(articleUrl);
      if (!parsed.hostname.includes("databreachtoday.com")) {
        return errorResponse(
          "INVALID_URL",
          "URL must be from databreachtoday.com",
          400
        );
      }
    } catch {
      return errorResponse("INVALID_URL", "Invalid URL format", 400);
    }

    const result = await scrapeArticle(articleUrl, {
      cache: true,
      cacheTtl: 10 * 60 * 1000, // 10 min for full articles
    });

    return successResponse(result.data, {
      cached: result.fromCache,
      duration: Date.now() - startTime,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/article] Error:", message);

    if (message.includes("404") || message.includes("Not Found")) {
      return errorResponse("NOT_FOUND", "Article not found", 404);
    }

    if (message.includes("abort") || message.includes("timeout")) {
      return errorResponse("TIMEOUT", "Request to source timed out", 504);
    }

    return errorResponse("SCRAPE_ERROR", message, 500);
  }
}
