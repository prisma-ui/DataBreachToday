import { NextResponse } from "next/server";
import type { ApiResponse, ResponseMeta } from "@/types";
import { generateRequestId } from "./scraper";

export function successResponse<T>(
  data: T,
  meta: Partial<ResponseMeta> = {}
): NextResponse<ApiResponse<T>> {
  const fullMeta: ResponseMeta = {
    timestamp: new Date().toISOString(),
    cached: false,
    source: "databreachtoday.com",
    requestId: generateRequestId(),
    ...meta,
  };

  return NextResponse.json(
    { success: true, data, meta: fullMeta },
    {
      status: 200,
      headers: {
        "X-Request-ID": fullMeta.requestId,
        "X-Cache": fullMeta.cached ? "HIT" : "MISS",
        "X-Source": fullMeta.source,
      },
    }
  );
}

export function errorResponse(
  code: string,
  message: string,
  status = 500,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      data: null,
      meta: {
        timestamp: new Date().toISOString(),
        cached: false,
        source: "databreachtoday.com",
        requestId: generateRequestId(),
      },
      error: { code, message, details },
    },
    { status }
  );
}

export function paginateArray<T>(
  items: T[],
  page: number,
  limit: number
) {
  const total = items.length;
  const totalPages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const paginatedItems = items.slice(start, start + limit);

  return {
    items: paginatedItems,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

export function parseIntParam(value: string | null | undefined, defaultVal: number): number {
  if (!value) return defaultVal;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultVal : parsed;
}
