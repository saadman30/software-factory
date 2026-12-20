export const paths = {
  home: "/",
  requests: "/requests",
  request: (id: string) => `/requests/${id}`,
  queue: "/queue",
  incoming: "/incoming",
  knowledge: "/knowledge",
  knowledgeArticle: (id: string) => `/knowledge/${id}`,
  newRequest: "/new",
  requirements: "/new/requirements",
  releases: "/releases",
  rules: "/rules",
  instructions: "/prompts",
  evals: "/evals",
  performance: "/performance",
  traces: "/traces",
  trace: (id: string) => `/traces/${id}`,
  governance: "/governance",
} as const;

export function requestHref(id: string, search?: Record<string, string | undefined>) {
  if (!search) return paths.request(id);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `${paths.request(id)}?${query}` : paths.request(id);
}
