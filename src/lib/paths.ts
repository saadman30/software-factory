export const paths = {
  home: "/",
  requirements: "/requirements",
  requirement: (id: string) => `/requirements/${id}`,
  newRequirement: "/requirements/new",
  queue: "/queue",
  queueRun: (id: string) => `/queue/${id}`,
  incoming: "/incoming",
  specs: "/specs",
  spec: (id: string) => `/specs/${id}`,
  knowledge: "/specs",
  knowledgeArticle: (id: string) => `/specs/${id}`,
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
  if (!search) return paths.queueRun(id);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `${paths.queueRun(id)}?${query}` : paths.queueRun(id);
}

export function withSearch(path: string, search?: Record<string, string | undefined>) {
  if (!search) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
