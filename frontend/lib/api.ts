const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type Project = {
  id: string;
  name: string;
  description: string;
  database_profile: string;
  created_at: string;
  updated_at: string;
};

export type MetadataItem = {
  id: string;
  kind: "table" | "index" | "statistic" | "note";
  name: string;
  content: string;
  created_at: string;
};

export type SqlChange = {
  summary: string;
  rationale: string;
  impact: "high" | "medium" | "low";
};

export type OptimizeResponse = {
  optimization_id: string;
  title: string;
  original_sql: string;
  optimized_sql: string;
  explanation: string;
  index_suggestions: string[];
  changes: SqlChange[];
  estimated_gain: string;
  version: number;
};

export type DiffLine = {
  type: "add" | "remove" | "context";
  left_no: number | null;
  right_no: number | null;
  text: string;
};

export type DiffResponse = {
  lines: DiffLine[];
  added: number;
  removed: number;
  equivalent: boolean;
};

export type Message = {
  id: string;
  role: string;
  content: string;
  created_at: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    ...init,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  health: () => request<{ status: string; groq_configured: boolean }>("/api/health"),

  listProjects: () => request<Project[]>("/api/projects"),
  getDefaultProject: () => request<Project>("/api/projects/default"),
  createProject: (body: { name: string; description?: string; database_profile?: string }) =>
    request<Project>("/api/projects", { method: "POST", body: JSON.stringify(body) }),
  getProject: (id: string) => request<Project>(`/api/projects/${id}`),
  updateProject: (id: string, body: Partial<Project>) =>
    request<Project>(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteProject: (id: string) =>
    request<void>(`/api/projects/${id}`, { method: "DELETE" }),

  listMetadata: (id: string) => request<MetadataItem[]>(`/api/projects/${id}/metadata`),
  addMetadata: (id: string, body: { kind: string; name: string; content: string }) =>
    request<MetadataItem>(`/api/projects/${id}/metadata`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteMetadata: (id: string, itemId: string) =>
    request<void>(`/api/projects/${id}/metadata/${itemId}`, { method: "DELETE" }),

  optimize: (
    id: string,
    body: {
      sql: string;
      title: string;
      explain_output?: string;
      extra_context?: string;
      use_memory?: boolean;
    }
  ) =>
    request<OptimizeResponse>(`/api/projects/${id}/optimize`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  explain: (id: string, body: { sql: string; explain_output?: string; extra_context?: string }) =>
    request<{ explanation: string }>(`/api/projects/${id}/explain`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  diff: (id: string, body: { left_sql: string; right_sql: string }) =>
    request<DiffResponse>(`/api/projects/${id}/diff`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listOptimizations: (id: string) =>
    request<
      { id: string; title: string; estimated_gain: string; version: number; created_at: string }[]
    >(`/api/projects/${id}/optimizations`),
  getOptimization: (id: string, optId: string) =>
    request<OptimizeResponse>(`/api/projects/${id}/optimizations/${optId}`),

  chatHistory: (id: string) => request<Message[]>(`/api/projects/${id}/chat`),
  sendChat: (id: string, body: { content: string; use_memory?: boolean }) =>
    request<{ reply: Message; recalled_context: string[] }>(`/api/projects/${id}/chat`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
};