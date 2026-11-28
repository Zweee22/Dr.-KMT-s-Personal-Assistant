export type CatalogueParams = { q?: string; language?: string; page?: string };

export function catalogueFilters(params: CatalogueParams) {
  return {
    search: typeof params.q === "string" ? params.q.trim().slice(0, 120) : "",
    language: params.language === "en" || params.language === "my" ? params.language : "",
    page: typeof params.page === "string" && /^\d{1,3}$/.test(params.page) ? Number(params.page) : 0,
  };
}

export function catalogueHref(path: "/" | "/learn", search: string, language: string, page = 0) {
  const query = new URLSearchParams();
  if (search) query.set("q", search);
  if (language) query.set("language", language);
  if (page) query.set("page", String(page));
  return `${path}${query.size ? `?${query}` : ""}`;
}
