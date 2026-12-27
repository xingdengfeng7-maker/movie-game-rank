export interface SearchResult {
  source: "steam" | "tmdb" | "bangumi";
  externalId: string;
  title: string;
  subtitle?: string;
  year?: number;
  portrait: string[];
  landscape: string[];
}

export interface SearchResponse {
  results: SearchResult[];
  code?: "PARTIAL_RESULTS" | "TMDB_NOT_CONFIGURED" | "INVALID_QUERY" | "UPSTREAM_ERROR";
  message?: string;
}
