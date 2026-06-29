"use client";

import { useEffect, useState } from "react";
import {
  api,
  type Project,
  type OptimizeResponse,
} from "@/lib/api";
import SqlEditor from "@/components/SqlEditor";
import MetadataPanel from "@/components/MetadataPanel";
import OptimizeResult from "@/components/OptimizeResult";
import ChatPanel from "@/components/ChatPanel";
import DiffViewer from "@/components/DiffViewer";
import Markdown from "@/components/Markdown";

type Tab = "optimize" | "explain" | "compare" | "chat";

const SAMPLE = `SELECT *
FROM orders o
WHERE o.customer_id IN (
  SELECT customer_id FROM customers WHERE country = 'LK'
)
ORDER BY o.created_at DESC;`;

export default function Workspace({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [tab, setTab] = useState<Tab>("optimize");
  const [groqOk, setGroqOk] = useState<boolean | null>(null);

  // shared editors
  const [sql, setSql] = useState(SAMPLE);
  const [explainOutput, setExplainOutput] = useState("");
  const [title, setTitle] = useState("Untitled query");

  // optimize state
  const [result, setResult] = useState<OptimizeResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // explain state
  const [explanation, setExplanation] = useState("");

  // compare state
  const [leftSql, setLeftSql] = useState(SAMPLE);
  const [rightSql, setRightSql] = useState("");

  useEffect(() => {
    api.getProject(projectId).then(setProject).catch(() => {});
    api.health().then((h) => setGroqOk(h.groq_configured)).catch(() => setGroqOk(false));
  }, [projectId]);

  async function runOptimize() {
    setRunning(true);
    setError(null);
    try {
      const res = await api.optimize(projectId, {
        sql,
        title,
        explain_output: explainOutput,
        use_memory: true,
      });
      setResult(res);
      // Load the comparison with this run: A = the query you submitted,
      // B = the optimized version. Previously A stayed on the old sample.
      setLeftSql(res.original_sql);
      setRightSql(res.optimized_sql);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  }

  async function runExplain() {
    setRunning(true);
    setError(null);
    try {
      const res = await api.explain(projectId, {
        sql,
        explain_output: explainOutput,
      });
      setExplanation(res.explanation);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "optimize", label: "Optimize" },
    { key: "explain", label: "Explain" },
    { key: "compare", label: "Compare" },
    { key: "chat", label: "Chat" },
  ];

  return (
    <main className="mx-auto max-w-7xl px-6 py-6">
      {/* Top bar */}
      <div className="mb-6 flex items-center justify-between border-b border-line-soft pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/15 font-mono text-sm font-700 text-brand">
            SQL
          </span>
          <div>
            <h1 className="text-lg font-600">AI SQL Optimizer</h1>
            <p className="text-xs text-muted">
              {project?.name || "Workspace"} · PostgreSQL
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {groqOk === false && (
            <span className="badge bg-remove-bg text-remove">
              set GROQ_API_KEY
            </span>
          )}
          {groqOk && <span className="badge bg-add-bg text-add">engine ready</span>}
          <span className="badge bg-surface-2 text-faint">no DB connection</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Main column */}
        <div>
          {/* Tabs */}
          <div className="mb-5 flex gap-1 rounded-lg border border-line bg-surface p-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-500 transition-colors ${
                  tab === t.key
                    ? "bg-brand text-ink"
                    : "text-muted hover:text-text"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="card mb-4 border-remove/40 p-3 text-sm text-remove">
              {error}
            </div>
          )}

          {/* OPTIMIZE */}
          {tab === "optimize" && (
            <div className="space-y-5">
              <div className="card p-4">
                <div className="mb-3 flex items-center gap-3">
                  <input
                    className="input"
                    placeholder="Query title (used for versioning)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <button
                    className="btn-primary shrink-0"
                    onClick={runOptimize}
                    disabled={running}
                  >
                    {running ? "Optimizing…" : "Optimize"}
                  </button>
                </div>
                <label className="label mb-2 block">SQL query</label>
                <SqlEditor value={sql} onChange={setSql} height="240px" />
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs text-brand">
                    Add EXPLAIN / EXPLAIN ANALYZE output (optional)
                  </summary>
                  <textarea
                    className="input mt-2 min-h-[120px] resize-y font-mono text-xs"
                    placeholder="Paste EXPLAIN (ANALYZE, BUFFERS) output here…"
                    value={explainOutput}
                    onChange={(e) => setExplainOutput(e.target.value)}
                  />
                </details>
              </div>

              {result && <OptimizeResult projectId={projectId} result={result} />}
            </div>
          )}

          {/* EXPLAIN */}
          {tab === "explain" && (
            <div className="space-y-5">
              <div className="card p-4">
                <div className="mb-3 flex justify-end">
                  <button
                    className="btn-primary"
                    onClick={runExplain}
                    disabled={running}
                  >
                    {running ? "Explaining…" : "Explain query"}
                  </button>
                </div>
                <SqlEditor value={sql} onChange={setSql} height="240px" />
              </div>
              {explanation && (
                <div className="card p-4 text-text/90">
                  <Markdown content={explanation} />
                </div>
              )}
            </div>
          )}

          {/* COMPARE */}
          {tab === "compare" && (
            <div className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="label mb-2 block">Version A</label>
                  <SqlEditor value={leftSql} onChange={setLeftSql} height="200px" />
                </div>
                <div>
                  <label className="label mb-2 block">Version B</label>
                  <SqlEditor value={rightSql} onChange={setRightSql} height="200px" />
                </div>
              </div>
              <div>
                <h3 className="label mb-2">Diff</h3>
                <DiffViewer projectId={projectId} left={leftSql} right={rightSql} />
              </div>
            </div>
          )}

          {/* CHAT */}
          {tab === "chat" && (
            <div className="card h-[600px] p-4">
              <ChatPanel projectId={projectId} />
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-5">
          <MetadataPanel projectId={projectId} />
        </aside>
      </div>
    </main>
  );
}
