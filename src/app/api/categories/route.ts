import { NextRequest } from "next/server";
import { scrapeCategories } from "@/lib/scraper";
import { successResponse, errorResponse } from "@/lib/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/categories
 *
 * Returns all navigational categories from the site.
 */
export async function GET(_request: NextRequest) {
  const startTime = Date.now();

  try {
    const result = await scrapeCategories({
      cache: true,
      cacheTtl: 30 * 60 * 1000, // 30 min for categories
    });

    return successResponse(
      { categories: result.data },
      {
        cached: result.fromCache,
        duration: Date.now() - startTime,
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/categories] Error:", message);
    return errorResponse("SCRAPE_ERROR", message, 500);
  }
}
