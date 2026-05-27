// ============================================================
// Core Article Types
// ============================================================

export interface Article {
  id: string;
  title: string;
  url: string;
  slug: string;
  excerpt: string;
  content?: string;
  author: Author;
  publishedAt: string;
  updatedAt?: string;
  category: string;
  subcategory?: string;
  tags: string[];
  imageUrl?: string;
  imageAlt?: string;
  readingTime?: number;
  sourceUrl: string;
}

export interface Author {
  name: string;
  url?: string;
  bio?: string;
  avatar?: string;
}

export interface Category {
  name: string;
  slug: string;
  url: string;
  articleCount?: number;
  description?: string;
}

// ============================================================
// API Response Types
// ============================================================

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta: ResponseMeta;
  error?: ApiError;
}

export interface ResponseMeta {
  timestamp: string;
  cached: boolean;
  cacheAge?: number;
  source: string;
  requestId: string;
  duration?: number;
}

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: Pagination;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// ============================================================
// Scraper Types
// ============================================================

export interface ScrapeOptions {
  useProxy?: boolean;
  timeout?: number;
  userAgent?: string;
  cache?: boolean;
  cacheTtl?: number;
}

export interface ScrapeResult<T> {
  data: T;
  fromCache: boolean;
  scrapedAt: string;
  duration: number;
}

// ============================================================
// Search Types
// ============================================================

export interface SearchQuery {
  q: string;
  category?: string;
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
}

export interface SearchResult {
  articles: Article[];
  query: string;
  totalResults: number;
  pagination: Pagination;
}

// ============================================================
// API Route Query Params
// ============================================================

export interface ArticlesQueryParams {
  page?: string;
  limit?: string;
  category?: string;
  tag?: string;
  author?: string;
  q?: string;
  sortBy?: "date" | "relevance";
  order?: "asc" | "desc";
}

export interface ArticleQueryParams {
  slug: string;
  url?: string;
}
